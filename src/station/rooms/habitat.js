import * as F from '../fittings.js';
// Habitat deck. Local fixtures face +Z, heights are measured from their sill.
import * as T from 'three';
import { HUBS, LOCK } from '../plan.js';
import { Bin, round, ballSides, ringSides, tubeSides } from '../kit.js';
import { moving, movingMesh, Moving } from '../moving.js';
import { GLASSY, RUBBER, CLOTH, LEATHER, of } from '../surface.js';
import { extractor } from './research.js';
import { suits, helmets } from '../../outfits.js';

const PI = Math.PI, H = PI / 2, TAU = 2 * PI, { sin, cos } = Math;
const V = (x,y,z) => new T.Vector3(x,y,z), I = new T.Matrix4(), signs = [-1,1];
const pos = m => V().setFromMatrixPosition(m);
function at(m,x=0,y=0,z=0,yaw=0,pitch=0,roll=0) {
  const b = new T.Matrix4();
  if (yaw || pitch || roll) b.makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
  return b.setPosition(x,y,z).premultiply(m);
}
const W = 0xe7e2d5, silver = 0x9caab5, ink = 0x162333, dark = 0x344354, black = 0x0b141e,
  orange = 0xf07136, honey = 0xffb748, aqua = 0x56f5da, sky = 0x74dfff, red = 0xe34542,
  warm = 0xffe6bc, wood = 0x9d5736, maple = 0xe4ac70, blue = 0x3276ba, teal = 0x187d86;
function random(seed) { return () => (seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296; }

// Cache unit primitives and stream transformed vertices directly into the kit.
// This also lets a whole moving assembly use one vertex-coloured draw.
const geo = new Map(), colour = new T.Color(), mat = moving;
function unit(id, make) {
  if (!geo.has(id)) { const g = make(); geo.set(id, (g.index ? g.toNonIndexed() : g).attributes); }
  return geo.get(id);
}
const cube = unit('box',()=>new T.BoxGeometry());
function stamp(k,m,g,x,y,z,w,h,d,c,e=0) {
  const b = k.bin, a=m.elements, p=g.position.array,n=g.normal.array;
  const X=a[12]+a[0]*x+a[4]*y+a[8]*z,Y=a[13]+a[1]*x+a[5]*y+a[9]*z,Z=a[14]+a[2]*x+a[6]*y+a[10]*z;
  colour.set(c);
  for(let i=0;i<p.length;i+=3) {
    const u=p[i]*w,v=p[i+1]*h,t=p[i+2]*d;
    b.p.push(X+a[0]*u+a[4]*v+a[8]*t,Y+a[1]*u+a[5]*v+a[9]*t,Z+a[2]*u+a[6]*v+a[10]*t);
    const l=n[i]/w,j=n[i+1]/h,r=n[i+2]/d, f=1/Math.sqrt(l*l+j*j+r*r);
    b.n.push((a[0]*l+a[4]*j+a[8]*r)*f,(a[1]*l+a[5]*j+a[9]*r)*f,(a[2]*l+a[6]*j+a[10]*r)*f);
    b.c.push(colour.r,colour.g,colour.b); b.k.push(e,0,0,0);
  }
}
function box(k,m,x,y,z,w,h,d,c,e=0) { stamp(k,m,cube,x,y,z,w,h,d,c,e); }
// Rings share normals along a curve, but caps and the sides of a groove
// each get their own. Keep the profile in metres so bevels stay circular.
function skin(rings,closed=true,tip=null){
  const p=[],n=[],count=rings[0].length;
  function vertex(v,cap){
    p.push(v[0],v[1],v[2]);
    if(cap)n.push(0,0,cap);else n.push(v[3],v[4],v[5]);
  }
  for(let j=1;j<rings.length;j++){
    const a=rings[j-1],b=rings[j];
    for(let i=0;i<count;i++){
      const t=(i+1)%count;
      vertex(a[i]);vertex(a[t]);vertex(b[i]);
      vertex(b[i]);vertex(a[t]);vertex(b[t]);
    }
  }
  if(closed)for(const d of signs){
    const a=d<0?rings[0]:rings[rings.length-1];
    for(let i=1;i<count-1;i++){
      vertex(a[0],d);vertex(a[d<0?i+1:i],d);vertex(a[d<0?i:i+1],d);
    }
  }
  if(tip){
    const edge=rings[rings.length-1];
    for(let i=0;i<count;i++){
      vertex(edge[i]);vertex(edge[(i+1)%count]);vertex(tip);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  return g;
}
function pad(k,m,x,y,z,w,h,d,c,e=0) {
  const g=unit('p'+[w,h,d],()=>{
    const r=Math.min(w*.135,h*.135,.115),b=Math.min(r*.65,d*.22),t=d/2;
    const ring=(inset,z,nz)=>{
      const pts=[],steps=r>.075?3:r>.038?2:1;
      for(let j=0;j<4;j++)for(let i=0;i<=steps;i++){
        const a=H*(j+i/steps),u=cos(a),v=sin(a);
        pts.push([(j===0||j===3?1:-1)*(w/2-r)+u*(r-inset),
          (j<2?1:-1)*(h/2-r)+v*(r-inset),z,u,v,nz]);
      }
      return pts;
    };
    const loops=[ring(b,-t,-1),ring(0,-t+b,0)];
    if(t>.043&&r>.028){
      const s=Math.min(.006,b*.45);
      loops.push(ring(0,t-b-2*s,.42),ring(s,t-b-s,-.8));
    }
    loops.push(ring(0,t-b,0));
    if(r>.05)loops.push(ring(b*.29,t-b*.29,1));
    loops.push(ring(b,t,6));
    return skin(loops);
  });
  stamp(k,m,g,x,y,z,1,1,1,c,e);
}
function orb(k,m,x,y,z,w,h,d,c,e=0,n=8){
  n=ballSides(Math.max(w,h,d),n);
  stamp(k,m,unit('o'+n,()=>new T.SphereGeometry(1,n,Math.ceil(n*.6))),x,y,z,w,h,d,c,e);
}
// Revolve a section [height, radius, vertical normal] about Y. Open
// sections are useful for turned lips, hose ferrules and painted bands.
function turned(k,m,x,y,z,section,n,c,e=0,closed=false){
  const g=unit('lathe'+[n,closed,...section],()=>{
    const a=skin(section.map(([y,r,v=0])=>Array.from({length:n},(_,i)=>{
      const u=cos(i*TAU/n),w=sin(i*TAU/n);
      return [u*r,w*r,y,u,w,v];
    })),closed);
    return a.rotateX(-H);
  });
  stamp(k,m,g,x,y,z,1,1,1,c,e);
}
function barrel(k,m,x,y,z,r,h,c,n=12,e=0,top=1){
  stamp(k,m,unit('c'+n+'/'+top,()=>new T.CylinderGeometry(top,1,1,n)),x,y,z,r,h,r,c,e);
}
function cyl(k,m,x,y,z,r,h,c,e=0,n=12,top=1){
  const sides=n<=6?Math.max(n,10):round(r,Math.max(n,10));
  if(r<.05||n<=9||h<.03)return barrel(k,m,x,y,z,r,h,c,sides,e,top);
  const a=h/2,b=Math.min(.009,r*.075,r*top*.075,h*.19),s=(1-top)*r/h;
  turned(k,m,x,y,z,[[-a,r-b,-1.6],[-a+b,r,s],[a-b,r*top,s],[a,r*top-b,1.6]],sides,c,e,true);
}
function disc(k,m,x,y,z,r,d,c,e=0,n=16){cyl(k,at(m,x,y,z,0,H),0,0,0,r,d,c,e,n);}
function rim(k,m,R,r,c,e=0,n=24){
  n=ringSides(R,n);const side=tubeSides(r);
  stamp(k,m,unit('t'+n+'/'+side+'/'+r/R,()=>new T.TorusGeometry(1,r/R,side,n)),0,0,0,R,R,R,c,e);
}
function rod(k,m,a,b,r,c,e=0,n=6,top=1){
  const u=V(...a),v=V(...b),mid=u.clone().lerp(v,.5),h=v.sub(u).length();
  if(h<.001)return;
  const f=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),v.normalize()));
  cyl(k,f.setPosition(mid).premultiply(m),0,0,0,r,h,c,e,n,top);
}
function block(k,m,x,y,z,w,h,d,c,soft=false){
  (soft?pad:box)(k,m,x,y,z,w,h,d,c);
  k.solid(at(m,x,y,z),w/2,h/2,d/2);
}
function live(draw,material=mat) {
  const bin=new Bin();draw({bin},I);
  if(material===mat){const mesh=movingMesh(bin);mesh.userData.what=draw.what;return mesh;}
  const g=new T.BufferGeometry();
  for(const [name,arr] of [['position',bin.p],['normal',bin.n],['color',bin.c]]) g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
  const mesh=new T.Mesh(g,material);mesh.userData.what=draw.what;return mesh;
}
// What a loose thing is called when one looks at it.
const named=(what,draw)=>{draw.what=what;return draw;};
function loose(k,m,r,draw,bounce=.35){return k.loose(live(draw),m,r,bounce);}
function launch(k,ctx,obj,m,r,velocity,life=12,bounce=.45){
  const o=ctx.station.loose.add(obj,pos(m),r,bounce,k.id);
  o.temp=true;o.life=life;o.v.copy(V(...velocity).applyMatrix3(new T.Matrix3().setFromMatrix4(m)));
  return o;
}
const gun=0x4a515d, steel=0x8094a6, brass=0xe7a454, linen=0xc7c5bd;
function screw(k,m,x,y,z,r=.012,c=silver){
  barrel(k,at(m,x,y,z,0,H),0,0,0,r,.012,c,6);
}
function rail(k,m,x,y,z,w,c,vertical=false,reach){
  F.rail(k,at(m,x,y,z,0,0,vertical?H:0),w,c,reach);
}
function grille(k,m,x,y,z,w,h,n=5){
  const edge=Math.min(.032,h*.09),step=(h-2*edge)/n;
  box(k,m,x,y,z-.015,w-.012,h-.012,.02,black);
  for(const d of signs){
    box(k,m,x+d*(w-edge)/2,y,z+.012,edge,h,.062,gun);
    box(k,m,x,y+d*(h-edge)/2,z+.012,w-2*edge,edge,.052,steel);
    screw(k,m,x+d*(w-edge)/2,y+d*(h*.5-edge),z+.045,edge*.36);
  }
  for(let i=0;i<n;i++){
    const a=at(m,x,y+step*(i-(n-1)*.5),z+.015,0,Math.min(.48,.052/step));
    box(k,a,0,0,0,w-edge,step*.57,Math.min(.044,step*.55),silver);
  }
}
function keypad(k,m,x,y,z,c){
  F.keyBlock(k,at(m,x,y,z),.32,c,true);
}
// The compute room's fan, with the room's own colour on the hub.
function fan(k,m,r,c){extractor(k,at(m,0,0,.03,0,H).multiply(new T.Matrix4().makeScale(r/.775,r/.775,r/.775)),t=>t*2.4,c);}
function locker(k,m,w,h,c,accent){
  // Shadow gap, folded door, two pinned knuckles and a recessed finger cup.
  box(k,m,0,0,-.026,w,h,.088,ink);
  box(k,m,0,0,.04,w-.032,h-.028,.06,c);
  const a=Math.min(w*.42,.23),y=-h*.23;
  for(const d of signs){
    const t=d*h*.315;
    box(k,m,-w/2+.033,t,.073,.053,.085,.023,gun);
    barrel(k,m,-w/2+.018,t,.087,.015,.099,silver,8);
  }
  F.recess(k,at(m,0,y,.098),a+.026,.102,.076,silver,steel);
  box(k,m,0,h*.27,.077,w*.48,.066,.028,gun);
  box(k,m,0,h*.27,.092,w*.48-.02,.046,.012,accent);
}
function can(k,m,x,y,z,r,h,c,cap=W){
  const u=at(m,x,y,z),R=r+.011;
  turned(k,u,0,0,0,[[0,r*.89,-2],[.012,r],[h*.76,r],[h*.88,r*.72,1]],18,c,0,true);
  barrel(k,u,0,h*.49,0,R,h*.34,W,18);
  barrel(k,u,0,h*.385,0,R+.005,.012,c,18);
  barrel(k,u,0,h*.86,0,r*.84,.021,gun,12);
  turned(k,u,0,h*.95,0,[[-h*.075,r*.88],[h*.075-.006,r*.88],[h*.075,r*.81,2]],20,cap,0,true);
  barrel(k,at(u,0,h*.526,R-.002,0,H),0,0,0,r*.285,.014,c,12);
  if(k.id==='galley'){
    barrel(k,u,0,.017,0,r+.004,.014,steel,18);
    for(let i=0;i<12;i++)box(k,at(u,0,h*.94,0,i*TAU/12),0,0,r*.878,.009,h*.091,.009,cap);
  }
}
function mug(c){return named('cup',(b,m)=>{
  cyl(b,m,0,0,0,.067,.145,c);cyl(b,m,0,.079,0,.062,.017,wood);
  F.bow(b,at(m,.092,0,0,H,0,H),.111,.029,.062,c);
});}
function fruit(c){return named('fruit',(b,m)=>{
  orb(b,m,0,0,0,.086,.078,.086,c,0,10);
  cyl(b,m,0,.078,0,.012,.05,wood,0,6);
  orb(b,at(m,.036,.087,0,0,0,.32),0,0,0,.046,.014,.026,0x77ae42);
});}
function cross(k,m,x,y,z,r,c){
  for(const a of [0,H])box(k,at(m,x,y,z+a*.012,0,0,a),0,0,0,r,.31*r,.04,c,.6);
}
// Shared service hardware on the chamfers, distinct utility feeds per room.
function services(k,c,style=0) {
  for(const s of [-12.25,-8.17,-4.09,0,4.09,8.17,12.25]){
    const f=k.at(s,2.93,4.78,PI,PI/4);
    box(k,f,0,0,0,4.30,.64,.19,dark);
    for(let j=-1;j<=1;j++){
      const p=at(f,0,j*.18,.13,0,0,H);
      const r=j?.064:.081;
      barrel(k,p,0,0,0,r,4.34,j===1?c:j?W:silver,14);
      // The collar bridges the joint between consecutive lengths.
      barrel(k,p,0,-2.047,0,r+.011,.186,gun,10);
      barrel(k,p,0,-2.047,0,r+.017,.119,steel,12);
    }
    for(const x of [-1.6,1.6]){
      box(k,f,x,0,.159,.094,.61,.151,silver);
      for(const d of signs)screw(k,f,x,d*.269,.24,.021,gun);
    }
    const b=k.at(s,2.96,1.43,PI);
    box(k,b,0,0,-.17,4.28,.19,.38,ink);
    F.bar(k,at(b,0,-.025,.038),4.23,.035,.04,c,.68);
    rail(k,b,0,.05,.125,3.8,c);
  }
  for(const sign of signs){
    const m=k.at(sign*(k.len/2-.157),0,0,-sign*H);
    box(k,m,0,3.18,0,5.88,.84,.13,ink);
    for(const j of signs){
      grille(k,m,j*1.95,3.18,.08,1.45,.49);
      rail(k,m,j*1.56,1.51,.1,1.55,c,true,.19);
      F.bar(k,at(m,j*1.87,2.795,.084),2.12,.06,.04,c,.7);
    }
    // Backlit pictograms, one motif per compartment.
    const g=at(m,0,3.18,.105);
    if(style===3)cross(k,g,0,0,0,.59,c);
    else if(style===6)for(const d of signs)orb(k,at(g,d*.125,0,0,0,0,-d*.62),0,0,0,.1,.29,.035,c,.7);
    else if(style===4){disc(k,g,0,0,0,.3,.04,c,.7);disc(k,g,.12,.08,.04,.26,.04,ink);}
    else if(style===2){box(k,g,0,0,0,.78,.067,.05,c,.7);for(const d of signs)for(let i=0;i<2;i++)box(k,g,d*(.25+i*.12),0,.025,.09,.46-i*.15,.06,c,.7);}
    else if(style===0){pad(k,g,0,-.055,0,.48,.34,.06,c,.7);rim(k,at(g,.245,-.04,0),.107,.023,c,.7,12);for(const x of [-.11,0,.11])box(k,g,x,.218,0,.036,.124,.05,c,.7);}
    else if(style===5){disc(k,g,0,0,0,.31,.05,c,.7);pad(k,g,0,.03,.044,.46,.25,.04,ink);box(k,g,0,-.28,.026,.55,.07,.07,c,.7);}
    else if(style===7){rim(k,g,.247,.057,c,.7,8);for(let i=0;i<8;i++)box(k,at(g,0,0,0,0,0,i*PI/4),.31,0,0,.109,.115,.065,c,.7);}
    else for(let j=-3;j<=3;j++)box(k,g,j*.103,0,0,.068,.36+.25*sin(j*4+1),.05,c,.75);
  }
}
export const habitat = {};

function stool(k,m,c,yaw=0){
  turned(k,m,0,0,0,[[0,.274,-1],[.016,.279],[.044,.279],[.083,.252,1],[.13,.11,3]],28,gun,0,true);
  barrel(k,m,0,.026,0,.285,.029,black,28);
  cyl(k,m,0,.29,0,.075,.46,silver);
  barrel(k,m,0,.184,0,.092,.146,dark,20);
  barrel(k,m,0,.375,0,.085,.033,gun,20);
  barrel(k,m,0,.465,0,.186,.06,steel,24);
  turned(k,m,0,0,0,[[.49,.278,-1],[.508,.31],[.567,.305],[.608,.29,1],[.63,.244,5]],32,of(LEATHER,c),0,true);
  rim(k,at(m,0,.544,0,0,H),.303,.007,ink,0,32);
  for(let j=0;j<40;j++)box(k,at(m,0,.569,0,j*TAU/40),0,0,.303,.023,.005,.009,linen);
  rim(k,at(m,0,.23,0,0,H),.21,.022,silver,0,24);
  for(const a of signs)box(k,m,a*.14,.23,0,.15,.027,.039,steel);
  k.seat(at(m,0,.63,0,yaw));
  k.post(at(m,0,.32,0),.29,.32);
}
function dial(k,m,x,y,z,c){
  F.knob(k,at(m,x,y,z+.035),.09,.14,c,0,true);
}
meal.what='meal';
meal.what='meal';
function meal(b,m){
  cyl(b,m,0,0,0,.112,.049,maple,0,12);
  cyl(b,m,0,.034,0,.108,.028,0xa33322);
  for(let i=0;i<5;i++)cyl(b,m,.067*cos(i*1.257),.057,.067*sin(i*1.257),.029,.022,0xffd877,0,7);
}
function setting(k,m,d){
  const u=at(m,d*.77,0,.074);
  turned(k,u,0,0,0,[[1,.18,-1],[1.013,.244,-1],[1.043,.29],[1.052,.286,2],
    [1.046,.239,4],[1.039,.213,5]],32,W);
  barrel(k,u,0,1.027,0,.219,.027,W,32);
  rim(k,at(u,0,1.044,0,0,H),.233,.007,teal,0,32);
  // Folded napkin and a riveted knife and fork in spring clips.
  box(k,u,0,1.003,.399,.441,.014,.194,linen);
  box(k,u,0,1.011,.461,.429,.012,.051,W);
  for(const a of signs){
    const f=at(u,0,1.027,.399+a*.037,d>0?PI:0);
    F.rung(k,at(f,-.078,0,0),.152,.024,.029,ink);
    box(k,f,.02,0,0,.094,.009,.017,silver);
    for(const x of [-.132,-.04])barrel(k,f,x,.013,0,.005,.009,steel,8);
    if(a<0){
      box(k,f,.073,0,0,.042,.012,.041,silver);
      for(let j=0;j<4;j++)box(k,f,.12,0,(j-1.5)*.012,.063,.009,.006,silver);
    }else{
      box(k,f,.102,0,0,.119,.012,.033,silver);
      box(k,f,.102,.005,.014,.12,.005,.008,W);
    }
    box(k,f,-.088,0,0,.018,.036,.044,steel);
  }
  for(const a of signs){
    const f=at(m,d*1.193,.963,a*.61);
    barrel(k,f,0,0,0,.055,.026,gun,16);
    barrel(k,f,0,.014,0,.038,.013,silver,16);
    box(k,f,0,.021,0,.044,.009,.012,ink);
  }
}
function pendant(k,f){
  const copper=0xb87343;
  barrel(k,f,0,.636,0,.024,.64,black);
  cyl(k,f,0,.938,0,.13,.076,gun);
  cyl(k,f,0,.328,0,.113,.18,steel);
  for(const y of [.278,.324,.37])barrel(k,f,0,y,0,.12,.021,gun,20);
  turned(k,f,0,0,0,[[-.251,.725],[-.211,.727],[-.164,.691,.6],[.149,.407,.8],[.235,.332,1],[.251,.302,4]],40,copper,0,true);
  rim(k,at(f,0,-.238,0,0,H),.709,.018,gun,0,40);
  F.downlight(k,at(f,0,-.269,0,0,H),.665,.07,warm,1.45);
  rim(k,at(f,0,-.294,0,0,H),.597,.013,brass,0,36);
  for(let i=0;i<3;i++){
    const a=at(f,0,0,0,i*TAU/3);
    rod(k,a,[0,.884,.081],[0,.028,.54],.008,steel);
    barrel(k,a,0,.024,.538,.024,.052,gun,10);
  }
}
function worktop(k,m,wet){
  // Cut the counter around the wet well. Both original collision volumes
  // span the opening, including the lip of the basin.
  if(wet){
    box(k,m,0,.54,.442,3.61,1.08,.854,dark);
    box(k,m,0,.419,1.087,3.59,.818,.466,dark);
    box(k,m,0,1.054,.455,3.67,.134,.87,maple);
    box(k,m,0,1.054,1.46,3.67,.134,.08,maple);
    for(const d of signs){
      box(k,m,d*1.084,.938,1.091,1.43,.272,.468,dark);
      box(k,m,d*1.105,1.054,1.155,1.46,.134,.53,maple);
    }
    k.solid(at(m,0,.54,.67),3.61/2,1.08/2,1.31/2);
    k.solid(at(m,0,1.054,.76),3.67/2,.134/2,1.48/2);
    const u=at(m,0,0,1.155);
    box(k,u,0,.898,0,.774,.064,.555,steel);
    for(const d of signs){
      box(k,u,d*.37,1.013,0,.05,.226,.572,silver);
      box(k,u,0,1.006,d*.26,.706,.22,.043,steel);
      box(k,u,d*.38,1.125,0,.069,.026,.594,silver);
      box(k,u,0,1.124,d*.273,.703,.015,.059,silver);
    }
    cyl(k,u,0,.933,-.075,.064,.017,silver);
    barrel(k,u,0,.942,-.075,.045,.009,ink,18);
    for(let i=-1;i<=1;i++)box(k,u,i*.018,.949,-.075,.007,.009,.071,silver);
    // Swivel spout with aerator, two stop valves and paddle levers.
    box(k,u,0,1.119,-.177,.729,.044,.164,steel);
    const a=at(u,0,1.139,-.168);
    cyl(k,a,0,.038,0,.059,.084,silver);
    k.pipe([[0,.059,0],[0,.301,0],[0,.385,.033],[0,.411,.109],[0,.389,.193],[0,.326,.219]].map(p=>at(a,...p)),.022,silver,0,14);
    barrel(k,a,0,.328,.219,.031,.053,steel,16);
    barrel(k,a,0,.306,.219,.027,.024,ink,16);
    for(const d of signs){
      cyl(k,a,d*.173,.037,0,.043,.088,silver);
      F.lever(k,at(a,d*.209,.089,0,0,-H,d*H),.043,.133,.045,d<0?red:blue);
      for(let j=0;j<5;j++)box(k,m,d*(.86+j*.056),1.122,1.221,.019,.012,.372,steel);
    }
  }else{
    block(k,m,0,.54,.67,3.61,1.08,1.31,dark);
    block(k,m,0,1.054,.76,3.67,.134,1.48,maple,true);
  }
  box(k,m,0,1.047,1.499,3.652,.066,.018,steel);
  box(k,m,0,1.086,1.505,3.62,.012,.014,brass);
  box(k,m,0,.109,1.329,3.579,.089,.056,gun);
  box(k,m,0,1.206,.529,3.59,.187,.055,steel);
  box(k,m,0,1.284,.562,3.55,.026,.037,silver);
}
function packet(k,m,x,y,c,i){
  const u=at(m,x,y,.709);
  pad(k,u,0,.197,0,.298,.38,.235,c);
  box(k,u,0,.373,0,.264,.039,.185,ink);
  box(k,u,0,.398,0,.275,.023,.197,i%2?c:linen);
  box(k,u,0,.197,.117,.238,.187,.015,linen);
  box(k,u,0,.134,.125,.217,.023,.011,gun);
  const a=at(u,0,.226,.131,0,0,PI/4);
  box(k,a,0,0,0,.081,.081,.016,c);
  box(k,a,0,0,.009,.038,.038,.011,i%3?wood:teal);
}
function oven(k,f){
  block(k,f,0,0,0,1.62,1.84,.995,silver,true);
  pad(k,f,0,.08,.51,1.39,1.05,.08,black);
  for(const d of signs){
    box(k,f,d*.713,.079,.54,.059,1.174,.118,gun);
    box(k,f,0,.079+d*.544,.556,1.395,.064,.099,steel);
    F.bar(k,at(f,d*.638,.087,.58,0,0,H),.883,.022,.028,warm,1.1);
    box(k,f,d*.536,-.457,.626,.168,.077,.089,gun);
    for(const y of [-.404,.563])screw(k,f,d*.71,y,.604,.014);
  }
  for(let a=-1;a<=1;a++){
    F.bar(k,at(f,0,a*.26+.065,.565),1.19,.031,.046,orange,.48);
    for(const d of signs)box(k,f,d*.654,a*.26+.086,.61,.112,.049,.062,steel);
    box(k,f,0,a*.26+.09,.592,1.216,.026,.113,gun);
    for(let j=-1;j<=1;j++){
      const u=at(f,j*.36,a*.26+.153,.584);
      orb(k,u,0,0,0,.142,.077,.061,maple,0,12);
      for(let l=-1;l<=1;l++)box(k,at(u,l*.06,.023,.052,-.2,l*.25,-.6),0,0,0,.011,.058,.012,0xaf5526);
    }
  }
  rail(k,f,0,.69,.604,1.12,ink);
  box(k,f,0,-.662,.496,1.447,.263,.052,gun);
  for(const x of [-.54,-.27])dial(k,f,x,-.62,.532,honey);
  keypad(k,f,.406,-.622,.522,aqua);
  grille(k,f,.012,-.64,.531,.269,.153,4);
  for(let j=-11;j<=11;j++)box(k,f,j*.057,-.838,.499,.033,.049,.016,ink);
}
function dispenser(k,u,brew){
  const c=brew?W:orange;
  pad(k,u,0,0,0,1.446,1.427,.16,black);
  pad(k,u,0,.487,.298,1.292,.298,.695,c);
  box(k,u,0,.345,.406,1.209,.057,.477,gun);
  box(k,u,0,.36,.646,1.228,.026,.021,brass);
  box(k,u,-.113,.518,.651,.451,.084,.027,ink);
  F.bar(k,at(u,-.113,.519,.667),.407,.031,.019,warm,1.5);
  keypad(k,u,.449,.473,.661,honey);
  // Bourdon gauge with scale and pointer.
  const g=at(u,-.467,.492,.657);
  disc(k,g,0,0,0,.107,.041,gun,0,28);
  disc(k,g,0,0,.019,.087,.019,W,0,24);
  for(let j=-5;j<=5;j++)box(k,at(g,0,0,.033,0,0,j*.426),0,.068,0,.006,.017,.011,j<-3?red:ink);
  box(k,at(g,0,0,.042,0,0,brew?-.48:.86),0,.021,0,.01,.081,.011,red);
  screw(k,g,0,0,.05,.012,ink);
  for(const d of signs){
    screw(k,u,d*.602,.569,.65);
    box(k,u,d*.611,-.159,.088,.042,.901,.043,steel);
    const pipe=at(u,d*.516,0,.226);
    k.pipe([at(pipe,0,.332),at(pipe,0,.017),at(pipe,-d*.074,-.083),at(pipe,-d*.074,-.401),at(pipe,-d*.144,-.502,.104)],.019,silver,0,12);
    barrel(k,pipe,0,.286,0,.038,.073,brass,16);
    barrel(k,pipe,-d*.074,-.24,0,.032,.159,d<0?ink:c,16);
    barrel(k,pipe,-d*.144,-.513,.104,.035,.06,steel,16);
    for(const y of [.14,-.357])box(k,pipe,y>0?0:-d*.074,y,-.066,.054,.039,.191,gun);
    box(k,u,d*.356,-.221,.086,.009,.652,.021,gun);
  }
  // Ribbed stainless back, removable drip tray and waste drawer.
  box(k,u,0,-.142,.078,.571,.905,.036,steel);
  for(let i=-5;i<=5;i++)box(k,u,i*.046,-.158,.099,.009,.826,.014,gun);
  pad(k,u,0,-.741,.29,1.274,.174,.652,gun);
  box(k,u,0,-.661,.308,1.173,.049,.548,black);
  for(let i=-10;i<=10;i++)box(k,u,i*.052,-.638,.302,.027,.025,.541,silver);
  box(k,u,0,-.739,.614,1.214,.107,.028,c);
  F.recess(k,at(u,0,-.728,.647),.331,.056,.059,steel,ink);
  if(brew){
    cyl(k,u,0,.276,.49,.103,.16,silver);
    cyl(k,u,0,.286,.49,.131,.044,gun);
    cyl(k,u,0,.208,.49,.117,.042,brass);
    cyl(k,u,0,.159,.49,.058,.081,steel,0,20,.61);
    for(const d of signs)barrel(k,u,d*.024,.106,.49,.016,.047,gun);
    rod(k,u,[.078,.218,.526],[.201,.218,.59],.021,silver);
    F.grip(k,at(u,.2625,.218,.6195,-.462,0,-H),.036,.205,ink);
    for(const d of signs)dial(k,u,d*.525,.219,.116,gun);
  }else{
    pad(k,u,0,.231,.398,.531,.199,.373,steel);
    box(k,u,0,.216,.584,.459,.093,.027,black);
    for(let j=-3;j<=3;j++)F.key(k,at(u,j*.059,.216,.603),.037,.044,.021,honey,.7);
    for(const d of signs){
      barrel(k,u,d*.191,-.17,.392,.024,.766,silver);
      barrel(k,u,d*.191,-.074,.392,.038,.066,gun);
    }
    cyl(k,u,0,-.524,.391,.216,.043,steel);
    barrel(k,u,0,-.501,.391,.17,.011,orange,24,.5);
  }
}
habitat.galley=k=>{
  services(k,honey);
  const spice=[red,orange,0x93aa4c,0x5ca8ac,honey];
  // Continuous galley, with overhead drying cages and spice shelves.
  for(let i=-3;i<=3;i++){
    const m=k.at(i*4,-3.22,0);
    worktop(k,m,i%2!==0);
    for(let j=-2;j<=2;j++){
      locker(k,at(m,j*.706,.558,1.33),.68,.78,i===0?teal:W,i%2?orange:wood);
      if(i%2!==0&&j!==0){
        const h=.29+((j+i+6)%3)*.08;
        can(k,m,j*.65,1.122,1.137,.124,h,spice[(j+i+5)%5],ink);
      }
    }
    block(k,m,0,3.73,.42,3.66,1.55,1.01,ink);
    F.bar(k,at(m,0,2.935,.73,0,H),3.49,.28,.065,warm,1.7);
    for(let j=-1;j<=1;j++){
      const u=at(m,j*1.177,3.69,.963);
      if((j+2*i)%3){
        locker(k,u,1.13,1.25,i%2?wood:0xf2ce95,honey);
      }else{
        fan(k,u,.46,honey);
      }
    }
    rail(k,m,0,4.36,1.121,3.46,honey,false,.201);
    if(i%2!==0){
      block(k,m,0,2.04,.24,3.56,1.7,.56,wood);
      for(let j=0;j<3;j++){
        box(k,m,0,1.295+j*.531,.689,3.48,.06,.47,silver);
        for(let l=-4;l<=4;l++){
          const x=l*.371,y=1.327+j*.531,c=spice[(l+7+i+j)%5];
          if((l+2*j+i)%4===0)continue;
          if(j===1)can(k,m,x,y,.714,.116,.344,c);
          else packet(k,m,x,y,c,l+j);
        }
        rod(k,m,[-1.71,1.5+j*.531,.901],[1.71,1.5+j*.531,.901],.021,ink);
        box(k,m,0,1.292+j*.531,.924,3.436,.034,.022,gun);
        for(const d of signs){
          box(k,m,d*1.71,1.439+j*.531,.89,.048,.3,.06,ink);
          box(k,m,d*1.673,1.224+j*.531,.695,.051,.081,.38,steel);
          screw(k,m,d*1.71,1.531+j*.531,.926,.013);
        }
      }
      k.solid(at(m,0,2.06,.676),1.75,.79,.24);
    }else if(i!==0){
      for(const d of signs){
        const f=at(m,d*.837,2.04,.494);
        oven(k,f);
      }
    }
    k.light(at(m,0,2.66,1.48),warm,.55,3);
  }
  const m=k.at(0,-3.22,0);
  block(k,m,0,2,.413,3.52,1.73,.886,teal,true);
  for(const d of signs){
    const u=at(m,d*.836,2.06,.89);
    dispenser(k,u,d<0);
  }
  const coffee=live((b,f)=>{orb(b,f,0,0,0,.126,.126,.126,0x783618,0,14);orb(b,f,.033,.076,.048,.06,.05,.06,maple);});
  const drop=live((b,f)=>orb(b,f,0,0,0,.031,.031,.031,wood));
  const splashes=[];
  k.spot('coffee',at(m,-.84,1.34,1.593),1.53,'Pour coffee',ctx=>{
    ctx.tone(185,.31,.18,'triangle',540);
    const o=launch(k,ctx,coffee.clone(),at(m,-.84,2,1.39),.123,[0,-.18,.66],14,.1);
    splashes.push(o);ctx.toast(ctx.heavy?'Mind the splash!':'Catch your espresso');
  });
  k.tick((dt,t,ctx)=>{
    for(let j=splashes.length-1;j>=0;j--){
      const o=splashes[j];if(!o.obj.parent){splashes.splice(j,1);continue;}
      const a=1+.1*sin(t*9);o.obj.scale.set(1/a,a,1);
      if(ctx.heavy&&o.v.y>-.1&&o.life<13.9){
        ctx.station.loose.remove(o);splashes.splice(j,1);
        for(let i=0;i<6;i++)launch(k,ctx,drop.clone(),I.clone().setPosition(o.p),.031,[sin(i*1.05),1.2,cos(i*1.05)],1.8);
      }
    }
  });
  const pie=live(meal);
  k.spot('bake',at(m,.83,1.32,1.62),1.37,'Print flatbread',ctx=>{
    launch(k,ctx,pie.clone(),at(m,.836,1.63,1.442),.111,[0,.64,1.1]);ctx.tone(590,.22,.11,'sine',790);
  });
  // Four mess tables with inset hob, tether points, condiments and paired stools.
  for(let j=0;j<4;j++){
    const a=(j-1.5)*k.len/4,u=k.at(a,2.28,0,PI);
    block(k,u,0,.46,0,.86,.92,.72,ink,true);
    block(k,u,0,.902,0,2.58,.131,1.51,wood,true);
    box(k,u,0,.978,0,2.25,.04,1.305,maple);
    for(const d of signs){
      stool(k,at(u,d*1.72,0,.203),teal,d*H);
      setting(k,u,d);
      box(k,u,d*1.21,.893,0,.145,.045,1.427,gun);
      box(k,u,d*.978,.893,.765,.071,.058,.131,steel);
      box(k,u,d*.411,.439,0,.066,.715,.49,gun);
      can(k,u,d*.107,1,-.38,.074,.219,d===1?red:honey,ink);
    }
    rail(k,u,0,.895,.839,1.96,orange);
    if(j%2)meal(k,at(u,.77,1.072,.074));
    else fruit(red)(k,at(u,-.77,1.124,.074));
    // Suspended copper extractor and heat lamp.
    const f=k.at(a,1.98,4.21);
    pendant(k,f);
    k.post(f,.654,.285);k.light(at(f,0,-.56,0),warm,.55,3.8);
  }
  for(const [x,z,c] of [[-4.1,2.36,teal],[10.49,2.19,orange],[-8,-1.92,W]])loose(k,k.at(x,z,1.52),.105,mug(c));
  loose(k,k.at(1.48,-1.989,1.552),.09,fruit(red));
  loose(k,k.at(-11.1,2.54,1.39),.11,meal);
};

function landscape(g,w,h,t,night=0){
  const grad=g.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,night?'#0c143a':'#303271');grad.addColorStop(.58,night?'#479aab':'#e66678');grad.addColorStop(.77,night?'#acdcbc':'#ffb566');grad.addColorStop(1,'#2f5574');
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  const rnd=random(71);
  for(let i=0;i<126;i++){g.fillStyle='rgba(255,255,255,'+(.6+.31*sin(i+t))+')';g.fillRect(w*rnd(),h*rnd()*.55,1.8,1.8);}
  g.fillStyle=night?'#d7f0ff':'#ffdc96';g.beginPath();g.arc(w*.62,h*.44,h*.29,0,TAU);g.fill();
  for(let j=0;j<4;j++){
    g.fillStyle=['#a06686','#704d75','#38355d','#121b38'][j];g.beginPath();g.moveTo(0,h);
    for(let i=0;i<=w;i+=3)g.lineTo(i,h*(.58+j*.107+.081*sin(i*.018+j*8+t*.024)+.049*sin(i*.033+j*7)+.032*rnd()));
    g.lineTo(w,h);g.fill();
  }
}
function cushion(k,m,c){
  pad(k,m,0,0,0,.62,.56,.27,c);
  for(const a of signs){
    box(k,m,a*.159,0,.138,.049,.43,.024,linen);
    for(let i=-5;i<=5;i++)box(k,m,a*.193,i*.035,.136,.005,.018,.013,warm);
  }
}
function sofa(k,m,n,c){
  c=of(CLOTH,c);
  block(k,m,0,.251,-.11,n*.827+.18,.48,.855,ink,true);
  block(k,m,0,.857,-.521,n*.835,.79,.219,wood,true);
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*.825;
    pad(k,m,x,.481,-.022,.817,.256,.796,c);
    k.seat(at(m,x,.61,.08,PI));
    pad(k,at(m,x,.938,-.368,0,-.17),0,0,0,.811,.7,.293,c);
    for(const a of signs)disc(k,m,x+a*.168,.953,-.208,.026,.031,ink,0,8);
  }
  for(const d of signs)block(k,m,d*(n*.412+.09),.594,-.094,.203,.518,.928,maple,true);
  rail(k,m,0,.235,.418,n*.759,silver);
  cushion(k,at(m,.825*(n-1)*.5-.215,.966,-.008,-.25,-.28,-.35),honey);
}
function starBall(c){return named('ball',(b,m)=>{
  orb(b,m,0,0,0,.123,.123,.123,c,0,12);
  for(const a of [0,H])rim(b,at(m,0,0,0,a,0),.122,.009,W,0,16);
  rim(b,at(m,0,0,0,0,H),.122,.01,ink,0,16);
});}
habitat.lounge=k=>{
  const coral=0xf95577,violet=0x7963e0;
  services(k,coral,1);
  // A slow moving panoramic diorama with walnut loudspeaker baffles.
  const movie=k.at(-7,-3.055,2.52);
  block(k,movie,0,0,0,8.29,3.54,.53,ink,true);
  k.screen(at(movie,0,0,.299),7.657,2.94,((g,w,h,t)=>landscape(g,w,h,t)),{px:704,hz:3});
  for(const d of signs){
    const f=k.at(-7+5.23*d,-2.712,0);
    block(k,f,0,2.44,0,1.08,4.27,1.19,wood,true);
    for(let i=0;i<3;i++){
      const r=[.41,.335,.188][i],y=1.167+i*1.085;
      disc(k,f,0,y,.604,r,.14,black);
      rim(k,at(f,0,y,.676),r,.022,maple);
      orb(k,f,0,y,.672,r*.48,r*.48,.139,dark);
    }
    grille(k,f,0,4,.611,.705,.476);
    box(k,f,0,.19,0,.76,.38,.72,ink);
    F.bar(k,at(f,0,.642,.611),.718,.044,.036,coral,.7);
    sofa(k,k.at(-7+d*2.52,2.471,0,PI),4,d>0?0x84426c:0x375273);
  }
  for(const s of [-10.91,-3.7,3.7,10.91]){
    const f=k.at(s,2.354,.245);
    for(let j=-1;j<=1;j++)box(k,f,0,4.548,j*.14,3.81,.88,.083,j?wood:maple);
    k.solid(at(f,0,4.548,0),1.9,.44,.183);
    k.light(k.at(s,1.456,2.68),s<0?coral:0x9390ff,.67,4);
  }
  // Orbital jukebox. Generate an original arpeggio from a changing chord.
  const m=k.at(.45,-2.311,0);
  block(k,m,0,2.411,-.713,2.97,4.262,.659,ink,true);
  for(const d of signs)for(let i=0;i<5;i++){
    const x=d*(.37+i*.203),h=1.22+.965*sin(.742*i);
    F.bar(k,at(m,x,2.662,-.357,0,0,H),h,.106,.14,i%2?violet:coral,.88);
  }
  cyl(k,m,0,.555,0,.877,1.11,wood,0,24,.795);
  k.post(at(m,0,.58,0),.855,.58);
  cyl(k,m,0,1.127,0,.862,.135,ink,0,32);
  rim(k,at(m,0,1.21,0,0,H),.723,.034,coral,1.6);
  F.carrier(k,at(m,0,.792,.705),.82,.129,.072);
  for(let j=-2;j<=2;j++)F.push(k,at(m,j*.163,.792,.758),.059,.056,j===0?coral:honey,.77);
  let on=false,step=0,wait=0;
  const frame=at(m,0,2.345,0);
  const vinyl=k.live(live((b,f)=>{
    for(let i=0;i<5;i++)rim(b,f,.206+.118*i,.017,i%2?sky:coral,0,40);
    for(let i=0;i<20;i++)box(b,at(f,0,0,0,0,0,i*PI/10),.764,0,0,.103,.028,.018,W);
    disc(b,f,0,0,0,.17,.028,honey);
  },k.glow(W,.81,{vertexColors:true})),frame);
  k.tick((dt,t,ctx)=>{
    vinyl.rotateZ((on?2:.25)*dt);vinyl.position.y=pos(frame).y+.093*sin(t*2);
    if(!on||(wait-=dt)>0)return;
    const root=196*2**([0,5,3,-2][step>>3]/12);
    if(step%8===0)ctx.tone(root/2,.67,.092,'triangle');
    ctx.tone(root*2**([7,14,10,19,3,12,17,10][step%8]/12),.205,.067,'sine');
    step=(step+1)%32;wait=.204;
  });
  k.spot('jukebox',at(m,0,1.25,.84),1.5,'Toggle jukebox',ctx=>{on=!on;ctx.toast(on?'Needle in orbit':'Music paused');});
  // Bank shot. A spring toss sends a ball along the window bench lane.
  const court=k.at(7.823,-2.415,0);
  block(k,court,0,1.985,-.616,9.324,3.967,.663,0x293853);
  for(let i=-4;i<=4;i++){
    const x=i*.949;
    F.bar(k,at(court,x,2.012,-.266,0,0,H),3.28,.046,.044,violet,.73);
    for(let j=0;j<4;j++)F.bar(k,at(court,x,1.13+j*.584,-.241),.208,.039,.037,sky,.62);
  }
  for(const y of [.339,3.76])rail(k,court,0,y,-.138,8.62,sky,false,.154);
  const goal=k.at(12,-2.03,0,-H),gun=k.at(3.784,-2.04,0,H+.091);
  block(k,goal,0,2.06,0,1.65,4.12,.29,ink,true);
  const target=k.live(live((b,f)=>{
    disc(b,f,0,0,0,.711,.069,violet,0,24);
    for(let i=0;i<3;i++)rim(b,at(f,0,0,.068),.17+i*.231,.035,i===0?coral:W);
  }),at(goal,0,2,.185));
  block(k,gun,0,.671,0,.76,1.342,.704,dark,true);
  disc(k,gun,0,1.393,0,.36,.961,coral);
  disc(k,gun,0,1.393,.492,.294,.095,black);
  rail(k,gun,0,.808,.444,.641,honey);
  let ball=null,score=0,tries=0;
  k.spot('toss',at(gun,-.529,1.344,0),1.53,'Time your shot',ctx=>{
    if(ball)return;
    tries++;ball=launch(k,ctx,live(starBall(honey)),at(gun,0,1.432,.753),.129,[0,ctx.heavy?4.57:.84,9.34],7,.74);
    ctx.tone(138,.17,.12,'square',66);
  });
  k.tick((dt,t,ctx)=>{
    target.position.y=k.floor+2.031+1.018*sin(t*1.7);
    if(!ball)return;
    if(ball.p.distanceTo(target.position)<.623){score++;ctx.toast('Hit! '+score+' / '+tries);ctx.tone(560,.34,.12,'triangle',1150);ball=null;}
    else if(ball.life<6||!ball.obj.parent){ctx.toast('Miss! '+score+' / '+tries);ball=null;}
  });
  sofa(k,k.at(6.31,2.442,0,PI),4,0x9d4060);
  sofa(k,k.at(11.62,2.442,0,PI),3,0x365381);
  // Magnetic strategy table.
  const game=k.at(9.137,2.26,0);
  cyl(k,game,0,.414,0,.37,.826,wood);cyl(k,game,0,.825,0,.733,.131,ink,0,24);
  k.post(at(game,0,.457,0),.717,.458);
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    const x=(i-2.5)*.156,z=(j-2.5)*.156;
    box(k,game,x,.9,z,.15,.035,.15,(i+j)%2?teal:W);
    if((i+j)%2&&(i<2||i>3))cyl(k,game,x,.95,z,.06,.062,i<2?coral:honey);
  }
  for(const a of [4.67,9.22,11.154])loose(k,k.at(a,1.689,1.689),.128,starBall(a>10?sky:coral),.88);
  loose(k,k.at(-5.1,1.736,1.46),.1,mug(honey));
};

function bottle(c){return named('bottle',(b,m)=>{
  cyl(b,m,0,-.021,0,.071,.18,c);cyl(b,m,0,.083,0,.067,.039,W,0,10,.63);
  cyl(b,m,0,.119,0,.038,.05,ink);cyl(b,m,0,0,0,.086,.057,ink);
});}
function dumbbell(k,m,r,c){
  F.grip(k,at(m,0,0,0,0,H),.031,.45,silver);
  for(const d of signs){
    disc(k,m,0,0,d*.157,r,.11,c,0,8);
    disc(k,m,0,0,d*.215,r*.446,.037,ink,0,8);
  }
}
habitat.gym=k=>{
  const lime=0xb6f548;
  services(k,lime,2);
  // Tread drum with an open centre, shock mounts and two bearing races.
  const f=k.at(-3.783,-2.14,2.38);
  block(k,f,0,0,-.93,5.04,4.87,.57,ink,true);
  for(const d of signs){
    const p=at(f,d*1.71,-1.876,0);
    block(k,p,0,0,0,.515,1.008,1.46,blue,true);
    disc(k,p,0,.326,.707,.212,.184,silver);
    F.push(k,at(p,0,.326,.829),.125,.107,lime,.55);
    rim(k,at(f,0,0,d*.545),2.13,.113,silver,0,56);
    rim(k,at(f,0,0,d*.636),2.127,.029,lime,.84,56);
    box(k,f,0,d*1.211,-.629,3.54,.114,.08,blue);
  }
  const rotor=k.live(live((b,m)=>{
    for(let i=0;i<52;i++){
      const a=at(m,0,0,0,0,0,TAU*i/52);
      box(b,a,0,2.118,0,.247,.189,1.046,i%4?dark:blue);
      box(b,a,0,2.014,0,.064,.043,.909,i%4?ink:lime);
    }
  }),f);
  for(let i=0;i<20;i++)k.solid(at(at(f,0,0,0,0,0,TAU*i/20),0,2.131,0),.35,.143,.665);
  let speed=0,want=0;
  k.tick(dt=>{speed+=(want-speed)*(1-Math.exp(-dt*1.3));rotor.rotateZ(speed*dt);});
  k.spot('tread',at(f,1.682,-1.09,.779),1.69,'Change tread speed',ctx=>{
    want=(want+1)%4;ctx.tone(236,.36,.13,'triangle',180+want*148);ctx.toast(want?(want*7.2).toFixed(1)+' km/h':'Coasting');
    if(ctx.person&&want)ctx.person.v.addScaledVector(V().setFromMatrixColumn(f,0),want*.74);
  });
  const hud=at(f,0,.129,-.589);
  k.screen(hud,2.11,1.635,(g,w,h,t)=>{
    g.strokeStyle='#304060';g.lineWidth=16;g.beginPath();g.arc(w/2,h*.54,82,2.45,7);g.stroke();
    g.strokeStyle='#b9ff45';g.beginPath();g.arc(w/2,h*.54,82,2.45,2.5+1.49*speed);g.stroke();
    g.fillStyle='white';g.font='bold 44px monospace';g.textAlign='center';g.fillText((speed*7.2).toFixed(1),w/2,h*.6);g.font='16px monospace';g.fillText('km/h',w/2,h*.73);
  },{hz:5});
  // Braked cycle trainers under the portholes.
  for(const s of [-12.1,-8.7,-4.05,3.689]){
    const a=k.at(s,2.067,0);
    block(k,a,0,.088,0,1.851,.176,.786,dark,true);
    for(const d of signs){
      rod(k,a,[d*.72,.148,0],[d*.382,.784,0],.065,silver);
      rod(k,a,[0,.47,0],[d*.481,.869,0],.068,blue);
      rod(k,a,[0,.543,d*.227],[d*.154,.482,d*.227],.03,silver);
      box(k,a,d*.154,.482,d*.307,.161,.064,.198,lime);
    }
    disc(k,a,0,.536,0,.347,.319,ink);
    for(const d of signs)rim(k,at(a,0,.536,d*.172),.263,.037,lime,.36);
    rod(k,a,[-.373,.73,0],[-.509,1.035,0],.05,silver);
    pad(k,a,-.489,1.053,0,.43,.128,.296,ink);
    rod(k,a,[.376,.732,0],[.536,1.243,0],.048,dark);
    F.grip(k,at(a,.536,1.229,0,0,H),.045,.737,ink);
    pad(k,at(a,.557,1.342,0,-H,-.44),0,0,0,.292,.203,.085,blue);
    k.solid(at(a,0,.714,0),.638,.568,.302);
  }
  // Opposed cable towers. The sliding stack follows the yoke.
  const pull=k.at(3.09,-2.29,0);
  block(k,pull,0,.146,0,4.18,.292,1.599,ink,true);
  for(const d of signs){
    const a=at(pull,1.555*d,0,0);
    for(const x of [-.305,.305])cyl(k,a,x,2.021,0,.057,3.67,silver);
    k.solid(at(a,0,1.984,0),.42,1.765,.355);
    disc(k,a,0,3.644,.102,.329,.312,blue);
    F.indicator(k,at(a,0,3.644,.283),.129,.13,lime,.56);
    block(k,a,0,4.429,0,.47,1.54,.459,ink);
    F.carrier(k,at(a,d*.333,1.91,.236,0,0,H),3.29,.061,.041);
    rail(k,a,d*.333,2,.29,2.362,lime,true,.074);
  }
  let phase=0;
  const stack=k.live(live((b,m)=>{
    for(const d of signs)for(let i=0;i<8;i++){
      pad(b,m,1.555*d,.357+i*.146,0,.711,.129,.429,i===6?lime:dark);
      F.recess(b,at(m,1.555*d,.357+i*.146,.224),.175,.057,.048,silver);
    }
  }),pull);
  const yoke=k.live(live((b,m)=>{
    F.rung(b,m,3.262,.1,.1,silver);
    for(const d of signs)F.grip(b,at(m,.8105*d,0,0,0,0,H),.074,.699,blue);
  }),at(pull,0,2.361,.494));
  const cords=k.live(live((b,m)=>{
    for(const d of signs){
      cyl(b,m,d*1.555,-.5,.494,.024,1,lime);
      disc(b,m,d*1.555,0,.376,.129,.25,dark);
    }
  }),at(pull,0,3.64,0));
  const cables=k.live(live((b,m)=>{for(const d of signs)cyl(b,m,d*1.555,-.5,0,.027,1,black);}),at(pull,0,3.64,0));
  k.tick(dt=>{
    phase=Math.max(0,phase-dt*2.35);
    const lift=sin(phase)*1.246;
    yoke.position.y=k.floor+2.361-lift;stack.position.y=k.floor+lift;cords.scale.y=1.28+lift;cables.scale.y=2.28-lift;
  });
  k.spot('pull',at(pull,0,1.278,.828),1.56,'Pull resistance bar',ctx=>{
    if(phase)return;phase=PI;ctx.tone(92,.56,.14,'triangle',250);if(ctx.person)ctx.person.v.y+=ctx.heavy?3.7:1.55;
  });
  // Boxing station and free weights.
  for(const s of [-12.05,-8.47]){
    const m=k.at(s,-2.127,0);
    cyl(k,m,0,.058,0,.834,.11,blue,0,24);
    cyl(k,m,0,1.584,0,.449,1.878,red,0,20);
    k.post(at(m,0,1.58,0),.45,.951);
    for(const y of [.757,1.343,2.405])cyl(k,m,0,y,0,.471,.131,ink,0,20);
    for(const d of signs)rod(k,m,[d*.367,2.477,0],[0,3.268,0],.036,silver);
    cyl(k,m,0,4.22,0,.039,2,ink);cyl(k,m,0,5.088,0,.257,.206,dark);
    disc(k,m,0,1.82,.448,.188,.052,W);
    disc(k,m,0,1.82,.491,.087,.045,red);
  }
  for(const s of [7.851,12]){
    const m=k.at(s,-2.676,0);
    block(k,m,0,2.16,-.338,3.72,4.318,.75,blue);
    for(let j=0;j<4;j++){
      const y=.635+j*.717;
      box(k,m,0,y,.376,3.41,.108,.735,ink);
      for(let i=0;i<6;i++)dumbbell(k,at(m,(i-2.5)*.531,y+.264-j*.026,.41,H),.21-j*.026,[ink,silver,lime,dark][j]);
    }
    k.solid(at(m,0,1.862,.413),1.715,1.331,.325);
    fan(k,at(m,0,3.663,.075),.446,lime);
    for(const d of signs)grille(k,m,d*1.084,3.677,.049,.933,.62);
    rail(k,m,0,.357,.14,3.336,lime);
  }
  for(const s of [7.53,11.67]){
    const a=k.at(s,2.186,0);
    block(k,a,0,.305,0,3.67,.61,1.211,ink,true);
    // Three rubber cushions on the frame, a strap in each gap.
    for(let j=-1;j<2;j++)pad(k,a,j*1.18,.67,0,1.12,.23,1.156,of(RUBBER,0x2b4a74));
    for(const d of signs)k.seat(at(a,d*.85,.785,-.22));
    for(const d of signs){box(k,a,d*.59,.64,0,.05,.2,1.1,black);box(k,a,d*.59,.752,0,.044,.02,1.13,of(CLOTH,lime));}
  }
  loose(k,k.at(1.134,2.1,1.35),.131,bottle(lime));
  loose(k,k.at(9.706,1.879,1.25),.132,bottle(blue));
  for(let i=0;i<3;i++)loose(k,k.at(-10+i,1.35,1.85+i*.25),.13,starBall([lime,red,blue][i]),.86);
};

function vitals(g,w,h,t){
  for(let i=0;i<3;i++){
    const c=['#57ffd4','#fe8171','#84cfff'][i];
    g.strokeStyle=c;g.fillStyle=c;g.lineWidth=2;g.beginPath();
    for(let x=0;x<w*.79;x++){
      const a=(x/w*3+t*1.16)%1;
      const y=i===0?Math.exp(-((a-.393)**2)*630)-.55*Math.exp(-((a-.464)**2)*449):i===1?cos(6.28*a+.69*sin(6.28*a))*.69:sin(a*TAU)*.43;
      g.lineTo(x,h*(i+.54-y*.357)/3);
    }
    g.stroke();g.font='bold 20px monospace';g.fillText([70+Math.round(3*sin(t)),98,16][i],w*.81,h*(i+.69)/3);
  }
}
function patient(b,m){
  orb(b,m,-.826,0,0,.146,.114,.11,aqua,0,12);
  orb(b,m,-.358,0,0,.376,.129,.232,sky,0,12);
  orb(b,m,-.002,0,0,.186,.133,.188,aqua);
  for(const d of signs){
    rod(b,m,[-.624,0,d*.205],[-.256,-.035,d*.316],.072,sky);
    rod(b,m,[-.256,-.035,d*.316],[.092,-.041,d*.286],.058,aqua);
    orb(b,m,.129,-.04,d*.282,.101,.038,.06,aqua);
    rod(b,m,[.064,0,d*.097],[.492,0,d*.11],.099,sky,0,8,.785);
    rod(b,m,[.475,0,d*.11],[.897,-.039,d*.11],.081,aqua,0,8,.62);
    orb(b,m,.913,.029,d*.11,.061,.123,.053,sky);
  }
}
function bed(k,m,c){
  block(k,m,0,.475,0,1.66,.934,.756,silver,true);
  block(k,m,0,.895,0,2.528,.299,1.055,W,true);
  pad(k,m,0,1.049,0,2.449,.191,1.035,of(CLOTH,c));
  pad(k,m,-.948,1.192,0,.449,.163,.783,of(CLOTH,W));
  for(const d of signs){
    locker(k,at(m,d*.396,.465,.394),.72,.437,W,c);
    rail(k,m,d*.565,.944,.608,.918,c);
    box(k,m,d*.804,.168,.384,.167,.198,.064,ink);
  }
}
medkit.what='first-aid kit';
function medkit(b,m){
  pad(b,m,0,0,0,.27,.198,.128,red);
  for(const a of [0,H])box(b,at(m,0,0,.067+.01*a,0,0,a),0,0,0,.121,.04,.019,W);
}
habitat.medical=k=>{
  services(k,0x52d5cc,3);
  const a=k.at(0,-2.286,0), mint=0x5abfb2;
  bed(k,a,teal);k.bunk(a);
  for(const d of signs){
    block(k,a,0,.563,d*.709,3.669,.396,.234,ink,true);
    F.bar(k,at(a,0,.774,d*.709,0,-H),3.47,.112,.049,sky,.96);
    block(k,a,d*1.729,.326,0,.264,.654,1.47,W);
  }
  // Tomography carriage, horizontal light sheet and diagnostic phantom.
  const scan=k.live(live((b,f)=>{
    rim(b,f,.887,.171,W,0,36);
    for(const d of signs){
      rim(b,at(f,0,0,d*.165),.866,.035,teal,0,36);
      box(b,f,d*.713,-.616,0,.211,.706,.375,teal);
      for(let j=0;j<4;j++)box(b,at(f,0,0,0,0,0,d*(.34+j*.32)),0,1.036,0,.135,.089,.129,ink);
    }
  }),at(a,0,1.577,0,H));
  const sheet=k.live(new T.Mesh(new T.CircleGeometry(.732,32),k.glow(0x59fbeb,.156)),at(a,0,1.577,0,H));
  const phantom=k.live(live(patient,k.glow(W,.59,{vertexColors:true,opacity:.46})),at(a,0,1.371,0));
  let elapsed=0;
  k.tick((dt,t,ctx)=>{
    if(elapsed>0){elapsed=Math.max(0,elapsed-dt);if(!elapsed){ctx.tone(760,.21,.08,'sine',910);ctx.toast('Scan complete · 206 bones');}}
    const x=elapsed?1.286*cos(elapsed*PI/3):1.286;
    scan.position.copy(pos(at(a,x,1.577,0)));sheet.position.copy(scan.position);
    phantom.material.opacity=elapsed?.686:.368+.05*sin(2*t);sheet.visible=!!elapsed;
  });
  k.solid(at(a,0,1.753,0),1.53,.783,.965);
  k.spot('scan',at(a,-.42,1.235,.896),1.681,'Run body scan',ctx=>{elapsed=6;ctx.tone(259,.571,.091,'sine',575);});
  block(k,a,0,3.361,-.828,4.35,2.396,.442,teal,true);
  k.screen(at(a,0,3.418,-.568),2.581,1.455,vitals,{hz:7});
  for(const d of signs)cross(k,a,d*1.714,3.373,-.553,.54,W);
  k.light(at(a,0,2.298,1.322),sky,1,4.4);
  for(const s of [-12.07,-7.56,7.56,12.07]){
    const f=k.at(s,-2.192,0);
    bed(k,f,mint);k.bunk(f);
    block(k,f,0,2.423,-.904,3.58,4.672,.54,W,true);
    // Oxygen, suction, telemetry and bedside fluid pumps.
    box(k,f,0,1.669,-.573,3.264,.546,.165,teal);
    for(let i=0;i<5;i++){
      const x=-1.324+i*.435;
      disc(k,f,x,1.69,-.447,.127,.126,ink);
      F.indicator(k,at(f,x,1.69,-.362),.081,.068,i%2?honey:aqua,.484);
      if(i<2)k.pipe([at(f,x,1.69,-.313),at(f,x+.15,1.269,-.24),at(f,x+.208,.961,-.429)],.022,i?sky:orange);
    }
    block(k,f,-.659,2.725,-.51,1.573,1.04,.34,ink,true);
    k.screen(at(f,-.659,2.725,-.31),1.385,.79,vitals,{hz:4});
    for(const x of [.6,1.186]){
      pad(k,f,x,2.606,-.461,.399,.701,.225,0xbbe8ff);
      box(k,f,x,2.667,-.331,.225,.153,.045,teal);
      cyl(k,f,x,2.185,-.47,.049,.162,silver);
      k.pipe([at(f,x,2.19,-.47),at(f,x-.06,1.37,-.184),at(f,x-.34,1.096,-.421)],.017,sky);
    }
    for(let j=-1;j<=1;j++)locker(k,at(f,j*1.11,3.976,-.596),1.065,1.173,j?mint:W,red);
    // Fold down examination lamp.
    rod(k,f,[.942,5.22,0],[.942,4.13,0],.067,silver);
    rod(k,f,[.942,4.13,0],[-.259,3.666,.269],.096,W);
    const l=at(f,-.259,3.494,.269,0,H);
    F.examLamp(k,l,teal,W,1.47);
    k.light(at(f,0,3,.54),0xdfffff,.53,3.26);
    k.solid(at(f,0,3.81,.192),.99,.431,.531);
    const q=k.at(s,2.438,0,PI);
    block(k,q,0,.59,0,3.017,1.17,1.141,W,true);
    for(let i=-1;i<=1;i++)locker(k,at(q,i*.918,.613,.604),.876,.81,teal,W);
    if(Math.abs(s)>10){
      for(let i=-1;i<=1;i++)can(k,q,.301*i,1.181,.085,.112,.274,i?red:mint,sky);
    }else{
      pad(k,q,0,1.218,0,2.808,.197,.942,mint);
    }
  }
  for(const s of [-4.02,4.02]){
    const m=k.at(s,-2.68,0);
    block(k,m,0,2.28,-.091,2.07,4.558,1.103,ink,true);
    cross(k,m,0,3.913,.503,.696,red);
    for(let i=0;i<7;i++){
      const y=.459+i*.42;
      box(k,m,0,y,.622,1.83,.061,.413,silver);
      for(let j=-3;j<=3;j++){
        const c=[mint,sky,orange,red][(i+j+3)%4];
        if(i%2)can(k,m,j*.24,y+.029,.62,.094,.298,c,c);
        else pad(k,m,j*.24,y+.169,.629,.209,.269,.306,c);
      }
    }
    k.solid(at(m,0,1.832,.637),.92,1.569,.23);
    for(const d of signs)rail(k,m,d*.959,1.942,.554,2.845,W,true);
  }
  loose(k,k.at(.7,1.65,1.52),.151,medkit);
  loose(k,k.at(6.75,-2.1,1.629),.13,bottle(mint));
  loose(k,k.at(-12.589,2.347,1.632),.151,medkit);
};

// Personal keepsakes, also used as small loose objects.
bear.what='teddy bear';
function bear(b,m){
  const fur=0xc37742;
  orb(b,m,0,-.038,0,.082,.107,.068,fur);
  orb(b,m,0,.086,0,.093,.083,.073,fur);
  for(const d of signs){
    orb(b,m,d*.067,.149,0,.035,.038,.025,fur);
    orb(b,m,d*.031,.096,.067,.012,.014,.011,black,0,6);
    orb(b,m,d*.089,-.027,0,.031,.067,.033,fur);
    orb(b,m,d*.053,-.122,.023,.043,.046,.061,maple);
  }
  orb(b,m,0,.061,.063,.045,.032,.029,warm);
  orb(b,m,0,.07,.092,.017,.013,.012,ink,0,6);
  cyl(b,m,0,.025,0,.076,.033,red);
}
function novel(c){return named('book',(b,m)=>{
  box(b,m,0,0,0,.195,.25,.053,c);
  box(b,m,.019,0,0,.169,.232,.037,W);
  disc(b,m,0,.03,.036,.061,.021,honey,0,10);
});}
function books(k,m,n){
  for(let i=0;i<n;i++){
    const c=[orange,silver,wood,teal,W,red,blue][i%7],h=.245+.123*(sin(i*4)+1);
    box(k,m,i*.103,h/2,0,.089,h,.234,c);
    box(k,m,i*.103,h*.72,.124,.072,.036,.03,warm);
  }
}
function sprout(k,m,c=0x70b448){
  cyl(k,m,0,.127,0,.134,.251,wood,0,10,1.32);
  cyl(k,m,0,.232,0,.192,.076,maple);
  for(let i=0;i<8;i++){
    const a=at(m,0,.25,0,i*2.4,0,.48+sin(i)*.45);
    orb(k,a,0,.181,0,.068,.207,.037,i%2?c:0x28684c,0,6);
  }
}
function keepsake(k,m,i){
  if(i===0){
    // String instrument.
    const u=at(m,0,.181,0,0,0,-.22);
    orb(k,u,0,0,0,.214,.23,.087,wood);
    orb(k,u,0,.208,0,.169,.158,.076,maple);
    box(k,u,0,.533,0,.097,.634,.061,wood);
    disc(k,u,0,.106,.08,.069,.028,ink);
    for(let j=-1;j<2;j++)box(k,u,j*.023,.311,.106,.007,.876,.012,W);
    for(const d of signs)for(let j=0;j<3;j++)F.knob(k,at(u,d*.062,.705+j*.058,0,d*H),.013,.044,honey);
  }else if(i===1){
    for(let j=-1;j<=1;j++)sprout(k,at(m,j*.404,0,0),j===0?red:0x9aca45);
  }else if(i===2){
    // Orrery.
    cyl(k,m,0,.247,0,.031,.494,honey);
    orb(k,m,0,.489,0,.16,.16,.16,honey,.7);
    for(let j=0;j<3;j++){
      const a=at(m,0,.489,0,.4+j*2,H-.41,.3*j);
      rim(k,a,.266+j*.084,.012,silver,0,22);
      orb(k,a,.266+j*.084,0,0,.058,.058,.058,[red,blue,W][j]);
    }
  }else if(i===3){
    for(let j=-1;j<=1;j++)bear(k,at(m,j*.322,.178,0,j*.447));
    rim(k,at(m,0,.751,-.166),.211,.022,warm,.54);
  }else if(i===4){
    books(k,at(m,-.502,0,0),9);novel(teal)(k,at(m,.51,.134,0,0,0,.22));
  }else{
    // Painter's palette with a thumb-hole and brushes.
    orb(k,m,-.174,.229,0,.344,.229,.052,maple);
    for(let j=0;j<6;j++)disc(k,m,-.174+.221*cos(j),.229+.136*sin(j),.05,.043,.034,[ink,red,teal,blue,W,honey][j],0,9);
    can(k,m,.397,0,0,.107,.226,teal);
    for(let j=-1;j<=1;j++){
      const u=at(m,.397,.136,0,0,0,j*.35);
      cyl(k,u,0,.245,0,.018,.49,wood,0,6);cyl(k,u,0,.527,0,.035,.11,red,0,6,.41);
    }
  }
}
habitat.quarters=k=>{
  const textiles=[0xc95248,0x49845a,0x505489,0xda8052,teal,0x883957];
  services(k,maple,4);
  for(let i=0;i<6;i++){
    const s=(i-2.5)*4.651,c=textiles[i],m=k.at(s,-3.22,0);
    // Private recess. Crew can get between the end partitions and up to the hammock.
    block(k,m,0,2.4,.016,4.283,4.78,.433,wood);
    for(const d of signs){
      block(k,m,2.114*d,2.545,.935,.146,5.094,1.83,maple);
      rail(k,m,d*2.113,1.702,1.938,1.621,c,true);
    }
    block(k,m,0,2.562,1.017,4.118,.17,1.821,ink);
    block(k,m,0,4.949,1.03,4.115,.435,1.788,wood);
    block(k,m,-.679,.367,.982,2.719,.734,1.28,dark);
    for(let j=-1;j<=1;j++){
      locker(k,at(m,-.682+j*.859,.39,1.678),.808,.55,W,c);
      const u=at(m,j*1.286,3.686,.32);
      k.solid(at(u,0,0,.212),.57,.984,.247);
      if(j===(i%3)-1){
        locker(k,at(u,0,-.418,.102),1.196,.986,maple,c);
        fan(k,at(u,0,.497,.053),.408,c);
        continue;
      }
      pad(k,u,0,0,0,1.191,2.012,.309,W);
      pad(k,u,0,.686,.181,.801,.473,.229,warm);
      // Quilted zero-g mummy bags, webbing and pull tab.
      for(let l=0;l<6;l++)pad(k,u,0,.34-l*.236,.251,.902-.036*l,.255,.284,j===1?textiles[(i+2)%6]:c);
      box(k,u,0,-.244,.398,.041,1.397,.033,ink);
      F.lever(k,at(u,0,.365,.429),.073,.118,.041,honey);
      for(const y of [-.541,.132])box(k,u,0,y,.429,1.054,.064,.043,silver);
    }
    pad(k,m,-.679,.777,1.023,2.673,.241,1.174,W);
    pad(k,m,-1.621,.98,1.109,.597,.232,.895,warm);
    for(let j=0;j<7;j++){
      pad(k,m,-1.05+j*.243,.978,1.023,.266,.202,1.153,j===0?maple:c);
    }
    k.solid(at(m,-.672,.875,1.057),1.327,.196,.572);
    block(k,m,1.385,.888,.758,1.221,1.739,.987,ink);
    for(let j=0;j<3;j++)locker(k,at(m,1.387,.438+j*.437,1.298),1.049,.381,c,maple);
    box(k,m,1.392,1.772,.822,1.315,.096,1.166,maple);
    books(k,at(m,1.066,1.829,1.107),i%3+3);
    block(k,m,-.376,1.312,.445,1.435,.087,.58,maple);
    keepsake(k,at(m,-.376,1.36,.546),i);
    for(const x of [-1.485,.497]){
      const a=at(m,x,1.899,.257,0,0,sin(i+x)*.13);
      box(k,a,0,0,0,.294,.443,.071,W);
      box(k,a,0,.035,.052,.247,.302,.044,textiles[(i+1)%6]);
      disc(k,a,-.034,.095,.086,.073,.033,warm,.33,9);
    }
    F.bar(k,at(m,0,2.436,1.19,0,H),3.758,.169,.085,warm,1.3);
    F.bar(k,at(m,0,4.731,1.039,0,H),3.601,.149,.099,warm,1);
    k.light(at(m,0,2.149,1.525),warm,.558,2.606);
    rail(k,m,0,2.6,2.019,3.803,c);
    // Motorised pleats gather on the jamb.
    const drape=k.live(live((b,f)=>{
      for(let j=0;j<22;j++){
        const a=at(f,j*.18,0,(j%2)*.054,j%2?.28:-.28);
        box(b,a,0,0,0,.197,2.158,.048,j%2?c:wood);
        box(b,a,0,-.857,.031,.196,.074,.039,honey);
        box(b,a,0,1.092,0,.058,.11,.053,silver);
      }
    }),at(m,-1.896,1.309,1.808));
    let closed=false;
    drape.scale.x=.126;
    k.spot('curtain'+i,at(m,-1.573,1.29,1.838),1.445,'Draw curtain',ctx=>{
      closed=!closed;ctx.tone(closed?320:123,.376,.05,'triangle',closed?123:320);
    });
    k.tick(dt=>{drape.scale.x+=((closed?1:.126)-drape.scale.x)*(1-Math.exp(-dt*5));});
  }
  for(const s of [-11.14,-3.71,3.71,11.14]){
    const a=k.at(s,2.414,0,PI);
    block(k,a,0,.557,0,4.835,1.11,1.103,wood,true);
    pad(k,a,0,1.158,0,4.536,.238,1.05,textiles[s>0?4:2]);
    for(let j=-2;j<=2;j++)locker(k,at(a,j*.86,.583,.567),.81,.836,maple,wood);
    sprout(k,at(a,2.069,1.258,.254));
    rail(k,a,0,.114,.633,3.7,W);
  }
  loose(k,k.at(1.47,-2.131,1.496),.168,bear);
  loose(k,k.at(-7.617,-1.993,1.619),.159,novel(red));
  loose(k,k.at(7.21,2.385,1.593),.166,novel(teal));
  loose(k,k.at(10.27,-1.956,1.395),.111,mug(W));
};

function helmet(k,m,h){
  orb(k,m,0,0,0,.209,.211,.211,h.shell,0,20);
  // Mould the visor into its gasket along a common elliptical boundary.
  const loop=(w,h,z,nz)=>Array.from({length:28},(_,i)=>{
    const x=cos(TAU*i/28),y=sin(TAU*i/28);
    return [w*x,h*y,z,x,y*1.25,nz];
  });
  const seal=unit('visor seal',()=>skin([loop(.177,.144,.082,0),
    loop(.188,.149,.135,.18),loop(.183,.143,.168,.75),loop(.17,.126,.184,1.3)],false));
  const glass=unit('visor dome',()=>{
    const rings=[loop(.17,.126,.184,1)];
    for(let i=1;i<=5;i++){
      const a=i*H/6;
      rings.push(loop(.17*cos(a),.126*cos(a),.184+.075*sin(a),1+2.25*Math.tan(a)));
    }
    return skin(rings,false,[0,0,.259,0,0,1]);
  });
  stamp(k,m,seal,0,.008,0,1,1,1,h.edge);
  // Preserve the selected tint even on very dark visors, which otherwise
  // get the rubber finish of the surrounding seals.
  const first=k.bin.k.length;
  stamp(k,m,glass,0,.008,0,1,1,1,h.visor);
  for(let i=first+1;i<k.bin.k.length;i+=4)(k.bin.k.a||k.bin.k)[i]=GLASSY;
  for(const d of signs){
    const u=at(m,d*.192,0,0,d*H);
    F.casting(k,at(m,d*.139,.111,.139),.047,.046,.039,h.edge);
    F.bar(k,at(m,d*.139,.115,.162),.027,.018,.02,h.light,.81);
    disc(k,u,0,0,0,.093,.069,h.edge);
    F.indicator(k,at(u,0,0,.046),.055,.03,h.light,.67);
  }
  cyl(k,m,0,-.165,0,.153,.079,ink);
  barrel(k,m,0,-.158,0,.168,.029,silver,24);
}
function suit(k,m,s,h){
  pad(k,m,0,1.228,-.157,.62,.822,.306,s.trim);
  pad(k,m,0,1.193,0,.538,.697,.396,s.shell);
  pad(k,m,0,1.321,.212,.367,.231,.131,s.trim);
  box(k,m,0,1.345,.287,.307,.083,.026,black);
  F.bar(k,at(m,-.031,1.345,.302),.195,.041,.022,s.light,.76);
  for(let i=0;i<3;i++)box(k,m,.088+i*.02,1.345,.306,.01,.03,.013,i<2?W:s.accent);
  for(let i=-2;i<=2;i++)box(k,m,i*.018,1.247,.273,.009,.045,.02,gun);
  F.carrier(k,at(m,0,.955,.231),.162,.08,.063);
  F.latch(k,at(m,0,.955,.283),.168,.084,.059,silver,gun);
  cyl(k,m,0,.935,0,.289,.115,s.cloth);
  cyl(k,m,0,1.538,0,.227,.099,s.accent);
  for(const d of signs){
    const a=at(m,d*.295,1.411,0,0,0,d*.184);
    orb(k,a,0,0,0,.136,.14,.146,s.shell,0,14);
    cyl(k,a,0,-.271,0,.107,.497,s.shell);
    for(const j of [1,3,5])cyl(k,a,0,-.094*j,0,.124,.077,j===3?s.cloth:s.accent);
    barrel(k,a,0,-.207,0,.112,.033,s.cloth,16);
    barrel(k,a,0,-.403,0,.113,.029,steel,16);
    orb(k,a,0,-.574,.023,.084,.113,.103,s.trim);
    orb(k,a,-d*.058,-.593,.093,.037,.07,.041,s.cloth);
    for(let i=-1;i<=1;i++)orb(k,a,i*.039,-.666,.049,.026,.057,.046,s.trim,0,6);
    for(const y of [1.124,1.469])box(k,m,d*.189,y,.186,.051,.157,.038,s.cloth);
    F.latch(k,at(m,d*.19,1.106,.211),.066,.062,.025,silver);
    const hose=at(m,d*.111,1.253,.265);
    disc(k,hose,0,0,.011,.04,.031,silver,0,12);
    k.pipe([at(hose,0,0,.025),at(hose,d*.056,-.083,.024),at(hose,d*.139,-.164,-.044),
      at(hose,d*.152,-.201,-.172),at(hose,d*.096,-.168,-.33)],.019,ink,0,8);
    box(k,m,d*.143,.756,.136,.176,.124,.046,s.cloth);
    box(k,m,d*.143,.796,.161,.182,.047,.026,s.trim);
    for(let j=-1;j<=1;j++)box(k,m,d*.153,.503+j*.033,.167,.124,.012,.014,s.shell);
    box(k,m,d*.154,.027,.063,.273,.055,.423,black);
    for(let j=-1;j<=1;j++)box(k,m,d*.154,.109+j*.025,.275,.143,.01,.014,s.trim);
    pad(k,m,d*.143,.558,0,.252,.737,.279,s.shell);
    pad(k,m,d*.153,.503,.133,.206,.189,.068,s.trim);
    cyl(k,m,d*.144,.256,0,.141,.09,s.accent);
    pad(k,m,d*.154,.109,.063,.277,.224,.433,s.cloth);
  }
  helmet(k,at(m,0,1.768,0),h);
}
habitat.wardrobe=k=>{
  services(k,0xb98dfc,5);
  // One canvas per pair combines the two supplied transparent cut-outs and
  // a swatch strip. Upload once, after both images arrive.
  const loader=new T.ImageLoader();
  for(let i=0;i<suits.length;i++){
    const s=(i-2.5)*4.626,m=k.at(s,-2.496,0),a=suits[i],h=helmets[i],c=a.light;
    block(k,m,0,2.453,-.412,4.125,4.894,.858,dark,true);
    block(k,m,0,.323,.064,4.145,.647,1.638,ink,true);
    for(const d of signs){
      block(k,m,d*1.918,2.521,.235,.237,4.011,.936,a.trim,true);
      F.bar(k,at(m,d*1.921,2.713,.718,0,0,H),3.124,.068,.045,c,1.2);
      rail(k,m,d*1.888,1.514,.835,1.497,silver,true,.14);
      locker(k,at(m,d*.924,4.178,.052),1.713,.953,a.shell,a.accent);
    }
    pad(k,m,-.56,2.055,.052,2.173,2.668,.173,black);
    const canvas=document.createElement('canvas');canvas.width=480;canvas.height=576;
    const g=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
    const color='#'+c.toString(16).padStart(6,'0');
    g.fillStyle='#111f31';g.fillRect(0,0,480,576);
    g.strokeStyle='#25384c';
    for(let j=0;j<24;j++){g.strokeRect(j*24,0,24,576);g.strokeRect(0,j*24,480,24);}
    g.strokeStyle=color;g.lineWidth=3;g.strokeRect(11,11,458,554);
    g.font='bold 22px monospace';g.fillStyle=color;
    g.fillText('0'+(i+1)+' / '+a.name.toUpperCase(),35,49);g.fillText(h.name.toUpperCase(),287,369);
    for(const [j,tint] of [a.shell,a.trim,a.accent,h.visor].entries()){
      g.fillStyle='#'+tint.toString(16).padStart(6,'0');g.fillRect(295+j*36,434,31,42);
    }
    let pending=2;
    for(const [item,x,y,w,l] of [[a,21,75,259,465],[h,269,164,185,168]]){
      loader.load('./wardrobe/'+item.id+'.webp',im=>{g.drawImage(im,x,y,w,l);if(!--pending)texture.needsUpdate=true;});
    }
    k.live(new T.Mesh(new T.PlaneGeometry(1.995,2.394),new T.MeshBasicMaterial({map:texture})),at(m,-.56,2.058,.167));
    const u=at(m,1.148,0,.437);
    cyl(k,u,0,.733,0,.408,.19,a.trim);
    F.downlight(k,at(u,0,.824,0,0,-H),.354,.058,c,.9);
    cyl(k,u,0,.952,0,.094,.209,dark);
    helmet(k,at(u,0,1.224,0),h);
    for(let j=0;j<3;j++){
      const y=1.723+j*.643;
      box(k,u,0,y,-.113,.984,.067,.719,silver);
      for(const d of signs){
        pad(k,u,d*.218,y+.24,-.076,.371,.4,.446,j===1?a.trim:a.shell);
        box(k,u,d*.218,y+.196,.157,.29,.104,.04,j===1?a.shell:a.accent);
      }
    }
    k.solid(at(m,1.122,1.987,.334),.493,1.397,.417);
    block(k,m,0,3.541,.186,3.684,.27,1.03,ink);
    F.bar(k,at(m,0,3.381,.462,0,H),3.449,.233,.067,c,1.27);
    k.light(at(m,0,2.454,1.34),c,.58,3.9);
    k.spot('wardrobe',at(m,-.14,1.27,.915),1.96,'Change suit',null);
    const q=k.at(s,2.362,0,PI);
    block(k,q,0,2.359,-.608,4.719,4.702,.808,ink,true);
    block(k,q,0,.665,.12,4.23,1.329,1.396,silver,true);
    for(let j=-1;j<=1;j++)locker(k,at(q,j*1.311,.687,.84),1.248,.943,a.trim,c);
    suit(k,at(q,-.779,1.321,.216),a,h);
    k.solid(at(q,-.779,2.28,.197),.543,.963,.375);
    for(const d of signs){
      const p=at(q,.932+d*.336,2.437,.211);
      for(const y of [-.65,.65])box(k,p,0,y,-.273,.354,.152,.39,silver);
      cyl(k,p,0,0,0,.238,1.694,a.shell);
      for(const y of [-.65,.65])cyl(k,p,0,y,0,.26,.117,a.accent);
      cyl(k,p,0,.916,0,.13,.166,silver);
      k.pipe([at(p,0,.964),at(p,d*.131,1.106),at(p,d*.394,1.146,-.476)],.042,c);
    }
    k.solid(at(q,.932,2.437,.23),.608,.956,.28);
    block(k,q,0,3.877,.035,4.205,.509,1.38,dark,true);
    grille(k,q,0,3.872,.736,3.841,.29,4);
    rail(k,q,0,1.145,.916,3.567,c);
  }
  loose(k,k.at(.581,-1.412,1.615),.231,named('helmet',(b,f)=>helmet(b,f,helmets[2])));
  loose(k,k.at(-5.671,1.651,1.701),.13,bottle(0xb98dfc));
  loose(k,k.at(7.197,1.494,1.594),.14,(b,f)=>{
    pad(b,f,0,0,0,.186,.181,.082,W);for(let i=-1;i<3;i++)cyl(b,f,(i-.5)*.043,.098,0,.02,.114,silver,0,6);
    cyl(b,f,0,-.089,0,.105,.065,orange);
  });
};

// Folded, double-sided blades. The lighter rib catches the grow lights.
function leaf(k,m,w,l,c,e=.035){
  const g=unit('leaf',()=>{
    const b=new T.BufferGeometry(),p=[];
    const a=[0,0,0],t=[0,1,.05],u=[-.5,.464,.281],v=[.5,.464,.281];
    for(const q of [[a,v,t],[a,t,u]])p.push(...q.flat(),...q.reverse().flat());
    b.setAttribute('position',new T.Float32BufferAttribute(p,3));b.computeVertexNormals();return b;
  });
  stamp(k,m,g,0,0,0,w,l,w,c,e);
}
const greens=[0x235940,0x679a33,0x479845,0x9aca49,0x38855d,0xc0df63];
function bush(k,m,rnd,r,n,colors=greens){
  for(let i=0;i<n;i++){
    const u=at(m,0,0,0,2.4*i,rnd()*1.97-.171,rnd()-.5);
    leaf(k,u,(.22+rnd()*.259)*r,r*(.571+rnd()*.598),colors[i%colors.length]);
  }
}
function tree(k,m,rnd){
  const bark=0x6a3728;
  const branch=(a,b,r,t)=>rod(k,m,a,b,r,bark,0,8,t/r);
  orb(k,m,-.253,1.614,.076,.259,.297,.264,bark);
  orb(k,m,.174,2.61,.034,.176,.187,.178,bark);
  branch([0,.41,0],[-.263,1.653,.076],.325,.221);
  branch([-.263,1.563,.076],[.195,2.651,.034],.245,.164);
  branch([.134,2.554,.034],[-.41,3.54,.34],.172,.108);
  for(let j=0;j<7;j++)branch([0,1.111,0],[.626*sin(j*.91),.625,.627*cos(j*.91)],.171,.087);
  for(let i=0;i<14;i++){
    const d=i%2?1:-1,h=i/14,x=d*(2.762-1.6*h)*(.624+.36*rnd()),z=rnd()*.654-.515;
    const a=h<.43?[-.236,1.606,.076]:h<.77?[.18,2.6,.034]:[-.391,3.42,.34];
    const b=[.59*x,a[1]+.602,z*.6],end=[x,2.69+1.556*h,z];
    branch(a,b,.129,.074);branch(b,end,.081,.043);
    for(let j=0;j<5;j++){
      const p=[end[0]+rnd()*.942-.478,end[1]+rnd()*.589-.319,end[2]+rnd()*.531-.276];
      branch(end,p,.034,.013);
      const u=at(m,...p);
      orb(k,u,0,.048,0,.408,.298,.386,greens[(i+j)%3],.019,6);
      bush(k,u,rnd,.632,20);
      if(j%2){
        orb(k,u,.186,-.247,.247,.089,.092,.092,i%3?orange:honey,.123,7);
        rod(k,u,[.186,-.212,.247],[.164,0,.161],.012,wood);
      }
    }
  }
  k.solid(at(m,-.126,1.562,.04),.334,1.076,.318);
  k.solid(at(m,0,3.514,.071),1.92,.887,.883);
}
function swarm(k,frames,c,r){
  const flies=new T.InstancedMesh(new T.OctahedronGeometry(r),k.glow(c,1.79),frames.length);
  flies.frustumCulled=false;
  k.live(flies,null,(dt,t)=>{
    frames.forEach((f,i)=>{
      const s=.62+.41*sin(3*t+i);
      flies.setMatrixAt(i,at(f,.332*sin(t+i*4),.264*cos(1.33*t+i),.126*sin(2*t+i)).scale(V(s,s,s)));
    });
    flies.instanceMatrix.needsUpdate=true;
  });
}
habitat.garden=k=>{
  services(k,0x9ee764,6);
  const rnd=random(776),pink=0xfb6584;
  const m=k.at(-2.358,-2.253,0);
  cyl(k,m,0,.342,0,.843,.684,wood,0,24,1.109);
  cyl(k,m,0,.68,0,.982,.122,maple,0,24);
  cyl(k,m,0,.754,0,.884,.091,0x462e1c,0,24);
  k.post(at(m,0,.396,0),.94,.398);
  tree(k,m,rnd);
  for(let i=-5;i<=5;i++){
    const u=k.at(-1.949+i*.536,-3.182,2.63);
    box(k,u,0,0,0,.371,4.353,.278,0x684730);
    F.bar(k,at(u,0,0,.16,0,0,H),3.951,.054,.057,warm,.53);
  }
  for(let i=0;i<13;i++)bush(k,at(m,.651*sin(i*.486),.781,.651*cos(i*.486)),rnd,.327,11);
  k.light(at(m,0,4.612,1.237),0xfffac3,1.075,4.337);
  // Vertical felt beds fed by drip lines. Recessed grow lights.
  for(const s of [-12.29,-7.77,3.676,7.991,12.284]){
    const f=k.at(s,-2.913,0);
    block(k,f,0,2.565,-.127,3.843,4.811,.832,0x20463a,true);
    for(const d of signs){
      cyl(k,f,d*1.894,2.619,.356,.072,4.367,maple,0,8);
      rail(k,f,d*1.893,2.129,.525,2.972,honey,true);
    }
    for(let j=0;j<6;j++){
      const y=.516+j*.654;
      box(k,f,0,y,.392,3.699,.137,.437,wood);
      for(let i=-4;i<=4;i++){
        const a=at(f,i*.398,y+.114,.512,0,.27);
        orb(k,a,0,.081,0,.285,.261,.304,greens[(j+i+6)%3],.02,5);
        bush(k,a,rnd,.49+rnd()*.225,7,s===7.991?[0x428359,0x68a76d,0x69be85]:greens);
        if((i+j)%4===0){
          for(let l=0;l<5;l++)leaf(k,at(a,0,.252,.282,0,0,l*TAU/5),.107,.145,s>1?pink:honey,.19);
          disc(k,a,0,.252,.306,.052,.041,warm,.45,7);
        }
      }
    }
    k.solid(at(f,0,2.338,.68),1.763,2.017,.278);
    block(k,f,0,4.58,.563,3.739,.179,1.068,ink);
    F.bar(k,at(f,0,4.475,.859,0,H),3.557,.266,.067,0xffebb2,1.486);
    k.light(at(f,0,3.989,1.306),warm,.593,3.754);
  }
  // Sunken fern troughs and slatted reading seats.
  for(const s of [-11.138,-3.713,3.713,11.138]){
    const f=k.at(s,2.419,0,PI);
    block(k,f,0,.32,0,6.248,.638,1.264,wood,true);
    for(let j=-4;j<=4;j++)box(k,f,0,.653,j*.127,2.35,.082,.107,maple);
    for(const d of signs)k.seat(at(f,d*.6,.694,.2,PI));
    for(const d of signs){
      box(k,f,d*2.091,.67,0,1.721,.13,1.059,0x43281c);
      for(let j=-1;j<=1;j++){
        const a=at(f,d*2.086+j*.536,.723,.13*rnd());
        bush(k,a,rnd,.588,17);
        if(j===0)fruit(red)(k,at(a,0,.319,.354));
      }
      k.solid(at(f,d*2.082,.857,0),.855,.247,.516);
    }
    rail(k,f,0,.411,.704,2.327,honey);
  }
  const water=k.at(.84,-2.266,0);
  cyl(k,water,0,.562,0,.533,1.123,teal,0,16,.666);
  cyl(k,water,0,1.128,0,.621,.13,maple,0,20);
  cyl(k,water,0,1.197,0,.534,.06,0x32bfcf,.329,20);
  k.post(at(water,0,.615,0),.563,.621);
  for(let j=0;j<8;j++)cyl(k,water,.382*sin(j*PI/4),1.223,.382*cos(j*PI/4),.053,.111,silver,0,8);
  const dew=live((b,f)=>orb(b,f,0,0,0,.056,.056,.056,0x8cecfe,0,9),new T.MeshStandardMaterial({vertexColors:true,metalness:.41,roughness:.083}));
  let mist=0;
  k.spot('mist',at(water,0,1.24,.568),1.6,'Start rain fountain',ctx=>{
    if(mist>0)return;mist=1;
    ctx.tone(763,.369,.069,'sine',1293);
    for(let j=0;j<8;j++){
      const x=sin(j*PI/4),z=cos(j*PI/4);
      launch(k,ctx,dew.clone(),at(water,x*.382,1.374,z*.382),.056,[x*.402,ctx.heavy?6+rnd()*2:1+rnd(),z*.442],6,.63);
    }
  });
  k.tick(dt=>mist=Math.max(0,mist-dt));
  swarm(k,Array.from({length:68},()=>k.at(rnd()*26-13,rnd()*3.36-1.818,.849+rnd()*3.305)),0xdfff57,.033);
  for(const [x,c] of [[-2.52,orange],[1.37,red],[-8.673,red],[11.31,honey]])loose(k,k.at(x,x>0?1.992:-1.395,1.569),.09,fruit(c));
};

function wrench(k,m,c){
  F.rung(k,at(m,0,-.013,0,0,0,H),.29,.053,.037,silver);
  F.grip(k,at(m,0,-.051,0),.035,.118,c,.025);
  rim(k,at(m,0,-.164,0),.046,.018,silver,0,9);
  box(k,m,0,.136,0,.127,.053,.046,silver);
  for(const d of signs)box(k,m,d*.051,.182,0,.031,.083,.045,silver);
}
bot.what='little robot';
function bot(k,m){
  pad(k,m,0,-.027,0,.168,.151,.137,orange);
  pad(k,m,0,.092,0,.202,.141,.15,W);
  pad(k,m,0,.095,.075,.169,.069,.027,black);
  for(const d of signs){
    F.indicator(k,at(m,d*.043,.092,.093),.017,.024,aqua,.81);
    cyl(k,m,d*.111,-.024,0,.026,.13,silver,0,7);
    pad(k,m,d*.048,-.13,0,.077,.068,.116,ink);
  }
  cyl(k,m,0,.178,0,.012,.07,ink,0,7);F.indicator(k,at(m,0,.22,0,0,-H),.027,.054,red);
}
function reel(k,m,r,c){
  disc(k,m,0,0,0,r,.119,ink,0,32);
  rim(k,at(m,0,0,.051),r*.956,r*.041,steel,0,32);
  for(let i=0;i<4;i++)rim(k,at(m,0,0,.083),r*(.329+i*.155),r*.079,c,0,32);
  disc(k,m,0,0,.091,r*.232,.15,silver);
  disc(k,m,0,0,.166,r*.156,.02,gun,0,16);
  for(let i=0;i<3;i++){
    const u=at(m,0,0,0,0,0,i*TAU/3+.21);
    box(k,u,0,r*.515,.141,r*.102,r*.737,.035,steel);
    screw(k,u,0,r*.827,.164,.015,ink);
    box(k,u,0,r*.855,.098,r*.139,r*.164,.109,gun);
  }
  screw(k,m,0,0,.177,r*.071,brass);

  rod(k,m,[-r*.768,.128,.081],[-r*.831,.022,.086],r*.069,c);

  barrel(k,m,-r*.831,-r*.22,.086,r*.068,r*.531,c);
  barrel(k,m,-r*.831,-r*.486,.086,r*.095,r*.186,steel);
  barrel(k,m,-r*.831,-r*.617,.086,r*.073,r*.139,brass,8);
  box(k,m,-r*.831,-r*.326,.063,r*.198,r*.089,.122,gun);
}
function manipulator(k,m,c){
  cyl(k,m,0,.116,0,.37,.229,ink);
  const pts=[[0,.316,0],[.483,1.581,.069],[-.888,1.988,.085],[-1.402,1.236,.195]];
  for(let j=0;j<4;j++){
    const [x,y,z]=pts[j];
    if(j){
      rod(k,m,pts[j-1],pts[j],.141,c,0,8,.824);
      const q=at(m,0,.129,-.152);
      rod(k,q,pts[j-1],pts[j],.041,silver);
    }
    disc(k,m,x,y,z,.235-j*.023,.425,ink);
    for(const d of signs){
      disc(k,m,x,y,z+d*.217,.183-j*.021,.069,silver);
      disc(k,m,x,y,z+d*.251,.082,.054,c);
    }
  }
  for(const d of signs){
    rod(k,m,[-1.4,1.185,.198],[-1.394+.214*d,.966,.194],.043,dark);
    rod(k,m,[-1.394+.214*d,.966,.194],[-1.402+.107*d,.731,.194],.041,silver);
  }
  k.pipe(pts.map(([x,y,z])=>at(m,x,y+.197,z+.186)),.026,orange);
  k.solid(at(m,-.426,1.277,0),1.196,.971,.349);
}
habitat.workshop=k=>{
  services(k,orange,7);
  const brass=0xe7963b;
  for(let i=-3;i<=3;i++){
    const f=k.at(i*4,-2.564,0);
    block(k,f,0,.553,.068,3.639,1.106,1.378,dark);
    block(k,f,0,1.047,.157,3.744,.148,1.574,silver);
    for(let j=-1;j<2;j++)for(let l=0;l<3;l++){
      const x=j*1.168,y=.237+l*.277;
      box(k,f,x,y,.783,1.121,.248,.085,j===0?red:blue);
      F.bow(k,at(f,x,y,.842),.733,.067,.057,ink);
      box(k,f,x-.438,y,.84,.114,.057,.032,W);
    }
    rail(k,f,0,.934,.934,3.367,orange,false,.185);
    block(k,f,0,2.788,-.59,3.677,3.437,.456,ink);
    block(k,f,0,4.189,-.235,3.613,.906,1.139,dark);
    for(const j of [-1,0,1]){
      const u=at(f,j*1.137,4.188,.407);
      if(j===0)grille(k,u,0,0,-.056,.896,.465);
      else locker(k,u,1.096,.732,i%2?brass:silver,ink);
    }
    F.bar(k,at(f,0,3.706,.227,0,H),3.376,.218,.098,W,1.08);
    k.light(at(f,0,3.383,.961),0xd3eaff,.539,3.085);
    if(i===0)continue;
    if(i===-2||i===2){
      manipulator(k,at(f,.41,1.123,.337),i>0?orange:W);
      const hub=at(f,-.982,1.457,.412);
      disc(k,hub,0,0,0,.312,.437,dark);
      fan(k,at(hub,0,0,.227),.296,orange);
    }else if(i>0){
      for(let j=-1;j<=1;j++){
        const c=[orange,sky,silver][j+1];
        reel(k,at(f,j*1.094,2.918,-.301),.451,c);
        k.pipe([at(f,j*1.094+.198,2.76,-.22),at(f,j*1.094+.332,1.938,-.096),at(f,j*1.094,1.524,.247)],.029,c);
        pad(k,f,j*1.094,1.406,.268,.922,.578,.685,0x4c5c6e);
        dial(k,f,j*1.094-.254,1.411,.627,c);keypad(k,f,j*1.094+.123,1.395,.614,c);
      }
    }else{
      // Tool rolls on magnetic strips, driver bits, vice.
      for(let j=0;j<3;j++){
        box(k,f,0,1.751+j*.692,-.309,3.367,.123,.123,silver);
        for(let l=-4;l<=4;l++){
          const a=at(f,l*.357,1.753+j*.692,-.213);
          if(j===1)wrench(k,a,brass);
          else{
            cyl(k,a,0,.046,0,.017,.395,silver,0,6);
            F.grip(k,at(a,0,-.111,0),.06,.215,j?red:blue);
            box(k,a,0,.238,0,.071,.061,.039,silver);
          }
        }
      }
      box(k,f,.472,1.266,.52,.672,.279,.367,blue);
      for(const d of signs)box(k,f,.472+.212*d,1.458,.52,.134,.206,.439,silver);
      rod(k,f,[-.134,1.28,.536],[.959,1.28,.536],.036,ink);
      F.grip(k,at(f,-.114,1.283,.536),.037,.474,silver);
    }
  }
  // Extruder. Flatten unreached layers onto the moving build plane and
  // switch to a rigid loose mesh at the ejection roller.
  const a=k.at(0,-2.081,1.17);
  block(k,a,0,.053,0,2.812,.17,.934,black,true);
  for(const d of signs){
    block(k,a,d*1.254,1.168,0,.232,2.154,.701,orange,true);
    cyl(k,a,d*.991,1.192,.114,.049,2.091,silver);
    reel(k,at(a,d*.611,1.646,-.802),.49,d>0?orange:W);
    k.pipe([at(a,d*.656,1.454,-.68),at(a,d*.624,.963,-.397),at(a,0,1.063,-.154)],.022,d>0?orange:W);
    F.bar(k,at(a,d*1.253,1.205,.371,0,0,H),1.687,.073,.046,warm,1.29);
  }
  block(k,a,0,2.265,0,2.859,.307,.819,ink,true);
  cyl(k,a,0,.166,.057,.459,.113,dark,0,20);
  cyl(k,a,0,.222,.057,.389,.036,sky,.891,20);
  const head=k.live(live((b,f)=>{
    box(b,f,0,.47,0,2.238,.143,.204,silver);
    pad(b,f,0,.351,0,.513,.441,.438,orange);
    cyl(b,f,0,.102,0,.06,.144,brass,0,9,1.71);
    F.bar(b,at(f,0,.351,.23),.331,.077,.039,aqua,0);
  }),at(a,0,.776,.087));
  const proto=live(bot),printed=k.live(new Moving(proto.geometry.clone()),at(a,0,.406,.084));
  const attr=printed.geometry.attributes.position,original=proto.geometry.attributes.position;
  let time=0;
  k.spot('print',at(a,0,.091,.484),1.53,'Print pocket robot',ctx=>{
    if(time>0)return;
    time=2.44;ctx.tone(332,.46,.085,'triangle',628);
  });
  k.tick((dt,t,ctx)=>{
    if(!time)return;
    time=Math.max(0,time-dt);
    const y=.244-.41*Math.min(1,time/2);
    for(let i=0;i<attr.count;i++)attr.setY(i,Math.min(y,original.getY(i)));
    attr.needsUpdate=true;
    head.position.copy(pos(at(a,.055*sin(t*16),.41+y,.081)));
    if(!time){
      head.position.copy(pos(at(a,0,.776,.087)));
      printed.visible=false;
      launch(k,ctx,proto.clone(),at(a,0,.446,.113),.187,[0,.582,1.679],31);
      ctx.tone(845,.212,.08,'sine',1126);
    }else printed.visible=true;
  });
  // Outboard test stands with interchangeable propulsion cartridges.
  for(const s of [-11.139,-3.713,3.713,11.139]){
    const f=k.at(s,2.24,0,PI);
    block(k,f,0,.431,0,3.935,.86,1.274,dark,true);
    for(const d of signs){
      grille(k,f,1.138*d,.477,.652,1.071,.364);
      box(k,f,d*1.404,1.02,0,.241,.494,.531,orange);
    }
    const p=at(f,0,1.142,0,0,0,H);
    cyl(k,p,0,0,0,.284,3.253,silver);
    for(let i=-4;i<=4;i++)cyl(k,p,0,i*.353,0,.329,.123,i%3?ink:brass);
    k.solid(at(f,0,1.142,0),1.628,.33,.352);
    rail(k,f,0,.706,.739,3.48,brass);
  }
  loose(k,k.at(-1.424,-1.334,1.745),.208,named('wrench',(b,m)=>wrench(b,m,orange)));
  loose(k,k.at(6.042,1.94,1.694),.193,bot);
  loose(k,k.at(-6.562,-2.126,1.928),.128,bottle(blue));
  loose(k,k.at(11.16,-1.763,2.22),.153,named('cable reel',(b,m)=>reel(b,m,.131,red)));
};

function strap(k,m,x,y,w,c){
  // Shear the inlays so their cut ends follow the edges of the carrier.
  const n=Math.max(1,Math.floor(w/.339)),step=(w-.118)/n;
  const g=unit('stripe',()=>new T.BoxGeometry().applyMatrix4(new T.Matrix4().makeShear(0,0,.65,0,0,0)));
  const h=.222*cos(.489)+.151*sin(.489);
  box(k,m,x,y,0,w,h,.047,gun);
  box(k,m,x,y,.026,w-.046,.221,.022,c);
  for(let j=0;j<n;j++)stamp(k,m,g,x+step*(j-(n-1)/2),y,.045,.166,.22,.017,ink);
}
function cargo(k,m,c,w,h){
  pad(k,m,0,0,0,w,h,.841,c);
  for(const d of signs)box(k,m,w*d*.253,0,.427,.066,h*.943,.054,ink);
  box(k,m,0,0,.461,w*.949,.074,.041,orange);
  box(k,m,0,.167,.432,.227,.157,.033,W);
  for(let j=0;j<4;j++)box(k,m,.03*j-.056,.167,.46,j===2?.012:.02,.085,.027,black);
}
function pod(k,m){
  // Two-seat inspection boat. Splayed feet, composite pressure shell, RCS bells.
  cyl(k,m,0,.079,0,2.214,.157,ink,0,32);
  rim(k,at(m,0,.168,0,0,H),2.047,.048,honey,.88,40);
  for(const d of signs)for(const e of signs){
    const x=d*1.233,z=e*1.083;
    cyl(k,m,x,.254,z,.265,.162,silver);
    rod(k,m,[x,.286,z],[x*.708,1.485,z*.687],.101,orange);
    rod(k,m,[x,.37,z],[x*.416,1.034,z*.492],.068,silver);
    k.post(at(m,x,.592,z),.217,.528);
  }
  orb(k,m,0,2.152,0,1.506,1.5,1.659,W,0,20);
  k.post(at(m,0,2.138,0),1.487,1.439);
  cyl(k,m,0,1.365,0,1.332,.229,orange,0,24);
  rim(k,at(m,0,1.568,0,0,H),1.443,.08,ink,0,36);
  orb(k,m,0,2.427,.991,1.391,.936,.915,ink,0,18);
  orb(k,m,0,2.434,1.148,1.295,.837,.857,0x236693,.232,18);
  k.solid(at(m,0,2.412,1.503),1.004,.689,.461);
  for(const d of signs){
    const a=at(m,0,2.422,1.118,d*.51);
    k.pipe([at(a,0,-.818,.31),at(a,0,-.42,.817),at(a,0,.25,.913),at(a,0,.867,.256)],.055,silver);
    const thr=at(m,d*1.54,1.816,.123);
    cyl(k,thr,0,0,0,.348,1.006,orange,0,14);
    cyl(k,thr,0,-.605,0,.307,.308,ink,0,16,.656);
    cyl(k,thr,0,.527,0,.364,.165,silver);
    k.post(thr,.353,.769);
    for(const e of signs){
      disc(k,thr,0,0,e*.31,.194,.214,dark);
      F.indicator(k,at(thr,0,0,e*.428,e<0?PI:0),.118,.068,sky,.88);
    }
    const l=at(m,.721*d,1.471,1.124);
    F.spotLamp(k,at(l,0,0,.025),.218,.487,warm,1.42,ink);
  }
  cyl(k,m,0,3.575,0,.703,.232,ink,0,24);
  cyl(k,m,0,3.728,0,.51,.173,orange,0,20);
  cyl(k,m,0,4.144,0,.065,.767,silver);
  F.spotLamp(k,at(m,0,4.522,.037),.254,.314,sky,.798,dark);
  k.post(at(m,0,4.092,0),.333,.597);
  k.light(at(m,0,3.369,2.359),sky,.762,4);
}
// A pressure tunnel from the dock to the hull: two portals with the sliding
// doors' pockets (the doors: airlock.js), ribbed walls, rails, a bench of light.
function leafTrim(k){
  // Airlock.build creates the carriers after the rooms have baked. Snap
  // the thin skins to those carriers on the first dock tick. The pocket
  // walls are at +/-130 mm and the glazing runs from x=.15 to .95.
  const skin=live((b,m)=>{
    for(const d of signs){
      const f=at(m,0,0,0,d<0?PI:0);
      for(const y of [.24,.758,2.38,2.953]){
        const h=y>2?(y>2.5?.437:.276):.238;
        pad(b,f,d*.803,y,.085,1.31,h,.023,gun);
        pad(b,f,d*.803,y,.096,1.267,h-.041,.022,0xf5a323);
        for(const x of [.223,1.378])screw(b,f,d*x,y,.111,.019,ink);
      }
      for(const y of [.97,2.11]){
        box(b,f,d*.069,y,.113,.132,.134,.021,gun);
        screw(b,f,d*.066,y,.118,.023,steel);
        box(b,f,d*.56,y,.105,.837,.047,.021,steel);
        for(const x of [.265,.849])screw(b,f,d*x,y,.117,.016,black);
      }
      box(b,f,d*.979,1.54,.088,.054,1.047,.031,gun);
      box(b,f,d*1.014,1.54,.092,.03,1.022,.023,steel);
      box(b,f,d*.119,1.64,.089,.036,3.257,.033,black);
      F.lever(b,at(f,d*1.244,1.54,.095),.242,.648,.046,gun);
      for(let j=0;j<5;j++)box(b,at(f,d*(.486+.155*j),.502,.109,0,0,-d*.458),0,0,0,.071,.114,.016,0xffac20);
    }
  });
  let fitted=false;
  k.tick(()=>{
    if(fitted)return;
    const lock=k.st.lock;
    if(!lock.inners)return;
    const lens=F.beaconLens(), edge=F.guideLens().scale(.04,1.1,.03);
    const gauge=F.guideLens().scale(.13,1.36,.03).rotateY(H).translate(0,.68,0);
    for(const light of lock.gauges)light.geometry=gauge;
    for(const o of lock.group.children)if(o.material===lock.lamp){
      o.geometry=lens;
      if(o.position.z<LOCK.in)o.rotation.y=PI;
    }
    for(const {o,s} of [...lock.inners,...lock.outers]){
      for(const light of o.children)if(light.material===lock.lamp)light.geometry=edge;
      const trim=skin.clone();
      if(s<0)trim.rotation.y=PI;
      o.add(trim);
    }
    fitted=true;
  });
}
function airlock(k){
  const yellow=0xffac20, B=k.at(0,0,0), L=LOCK, len=L.in-L.out, mid=(L.in+L.out)/2, wall=.26, x0=L.w+wall/2;
  leafTrim(k);
  for(const [z,out] of [[L.in,1],[L.out+.5,-1]]){
    for(const d of signs){
      for(const side of [1,-1]){
        // Omit the part of the end cap shared with the chamber lining.
        const lined=out<0||side<0;
        const g=unit('pocket'+[d,lined],()=>{
          const b=new T.BoxGeometry(1.6,3.9,.14),{position,normal}=b.attributes;
          for(let i=0;i<position.count;i++){
            if(lined&&normal.getX(i)===-d&&position.getY(i)<0)position.setY(i,L.h-1.75);
          }
          return b;
        });
        const p=at(B,d*(L.w+.8),1.75,z+side*.2);
        stamp(k,p,g,0,0,0,1,1,1,ink);
        k.solid(p,.8,1.95,.07);
      }
      box(k,B,d*(L.w+1.56),1.75,z,.12,3.88,.46,yellow);
      if(out>0){
        const p=at(B,d*(L.w+.82),0,z);
        pad(k,p,0,1.72,.28,1.36,3.3,.1,yellow);
        // Recessed service door, two bolted wear shoes and an armoured reader.
        pad(k,p,0,1.744,.326,1.116,2.658,.028,gun);
        pad(k,p,0,1.744,.34,1.064,2.609,.032,yellow);
        for(const y of [.278,3.169]){
          box(k,p,0,y,.338,1.219,.144,.053,gun);
          for(const x of [-.531,.531])screw(k,p,x,y,.37,.036);
          box(k,p,0,y,.366,.764,.044,.014,steel);
        }
        for(const y of [.543,1.157,2.199,2.91]){
          screw(k,p,d*.421,y,.361,.048,steel);
          screw(k,p,d*.421,y,.373,.027,black);
        }
        grille(k,p,0,.818,.367,.758,.289,5);
        box(k,p,-d*.251,1.389,.366,.514,.518,.047,ink);
        keypad(k,p,-d*.251,1.3,.403,aqua);
        box(k,p,-d*.251,1.529,.393,.353,.054,.024,steel);
        F.bar(k,at(p,-d*.251,1.529,.406),.293,.022,.016,aqua,.85);
        for(const y of [1.32,2.16]){
          box(k,p,d*.248,y,.389,.136,.112,.09,gun);
          screw(k,p,d*.278,y,.44,.022);
        }
        rail(k,p,d*.212,1.74,.458,.84,ink,true);
        for(let i=0;i<3;i++)box(k,p,-d*.142,2.507+i*.109,.357,.526,.058,.026,0xd78b12);
        box(k,p,-d*.719,1.652,.291,.071,3.294,.112,steel);
        for(let j=0;j<6;j++)screw(k,p,-d*.719,.255+.538*j,.353,.022,gun);
      }
    }
    const lintel=unit('lintel',()=>{
      const b=new T.BoxGeometry(2*L.w+3.2,.44,.48),{position,normal}=b.attributes;
      for(let i=0;i<position.count;i++)if(normal.getX(i))position.setZ(i,.13*Math.sign(position.getZ(i)));
      return b;
    });
    stamp(k,B,lintel,0,L.h+.3,z,1,1,1,ink);
    k.solid(at(B,0,L.h+.3,z),L.w+1.6,.22,.24);
    if(out>0){
      box(k,B,0,L.h+.32,z+.238,4.104,.334,.093,steel);
      strap(k,at(B,0,L.h+.32,z+.293),0,0,3.9,yellow);
      for(const d of signs){
        F.carrier(k,at(B,d*(L.w-.015),L.h/2,z+.234,0,0,H),L.h,.091,.034);
        F.bar(k,at(B,d*(L.w-.015),L.h/2,z+.25,0,0,H),L.h,.05,.02,aqua,1);
        for(const side of signs){
          const lamp=at(B,d*1.25,L.h-.16,z+side*.42,side<0?PI:0);
          F.casting(k,at(lamp,0,.127,-.041),.062,.157,.081,gun,true);
          F.spotLamp(k,at(lamp,0,0,-.076),.111,.138,0x354352,0,gun);
        }
      }
      F.carrier(k,at(B,0,L.h+.055,z+.231),2*L.w,.084,.032);
      F.bar(k,at(B,0,L.h+.055,z+.25),2*L.w,.05,.02,aqua,1);
    }
  }
  for(const d of signs){
    block(k,B,d*x0,L.h/2,mid,wall,L.h,len,W);
    const side=at(B,d*L.w,0,mid,-d*H);
    for(const y of [1.02,2.62]){
      rail(k,side,0,y,.06,3.4,honey,false,.062);
      for(const x of [-1.7,-.566,.566,1.7]){
        box(k,side,x,y,.012,.094,.157,.047,gun);
        for(const a of signs)screw(k,side,x,y+a*.051,.041,.013);
      }
    }
    for(const x of [-.173,.173]){
      box(k,side,x-.025*d,1.75,.024,.044,1.506,.061,steel);
      for(let j=0;j<=8;j++)box(k,side,x-.025*d,1.084+.166*j,.058,.036,.012,.014,ink);
    }
    for(let i=0;i<5;i++){
      const z=L.out+1+i*.92;
      box(k,B,d*(L.w-.02),L.h/2,z,.06,L.h-.012,.11,dark);
      if(i<4){
        box(k,B,d*(L.w-.005),.42,z+.46,.03,.5,.62,silver);
        const u=at(B,d*L.w,0,z+.46,-d*H);
        box(k,u,0,1.788,.004,.773,1.436,.026,0xc1c5c6);
        for(const x of [-.316,.316])for(const y of [1.146,2.402])screw(k,u,x,y,.023,.022,gun);
        box(k,u,0,2.897,.008,.748,.209,.029,steel);
        box(k,u,0,2.897,.028,.551,.041,.021,ink);
      }
    }
    F.carrier(k,at(B,d*(L.w-.012),.05,mid,-d*H),len-1,.073,.038);
    F.bar(k,at(B,d*(L.w-.05),.05,mid,-d*H),len-1,.05,.06,warm,1.3);
    box(k,B,d*(x0+.17),2.2,mid,.1,.5,len-1,yellow);
    for(let i=0;i<3;i++)rim(k,at(B,d*(x0+.18),1.05,mid-1.3+i*1.3,H),.3,.05,orange,0,20);
  }
  block(k,B,0,L.h+wall/2,mid,2*L.w+2*wall,wall,len,W);
  F.bar(k,at(B,0,L.h-.024,mid,H,H),len-1.4,.5,.05,warm,1.35);
  for(const d of signs)box(k,B,d*.278,L.h-.032,mid,.068,.084,len-1.33,gun);
  for(let i=0;i<7;i++){
    const z=L.out+.9+i*.62;
    box(k,B,0,.012,z,2*L.w-.3,.02,.3,dark);
    for(const d of signs){
      box(k,B,0,.023,z+d*.107,2*L.w-.438,.014,.032,steel);
      box(k,B,d*1.321,.016,z,.062,.025,.253,gun);
    }
    box(k,B,0,L.h-.058,z,.603,.025,.035,steel);
  }
  for(let i=0;i<4;i++)for(const d of signs)F.bar(k,at(B,d*(L.w+.1),.015,L.in+.75+i*.6,0,-H,H),.4,.13,.03,yellow,.4);
  k.light(k.at(0,mid+1.2,2.7),warm,1.1,4.5); k.light(k.at(0,mid-1.4,2.7),warm,1.1,4.5);
  k.light(k.at(0,L.in+2.2,3.6),warm,1.1,5);
  k.spot('hatch',k.at(0,mid,1.45),2.2,'Use airlock',null);
}
habitat.dock=k=>{
  const yellow=0xffac20;
  airlock(k);

  pod(k,k.pol(270,7.236,0,PI));
  for(const angle of [147,213]){
    const f=k.pol(angle,10.169,0,PI);
    block(k,f,0,2.011,-.398,4.151,4.012,.797,dark,true);
    for(let i=-1;i<=1;i++){
      if(angle===213&&i===0){
        reel(k,at(f,0,1.67,.029),.448,orange);
        grille(k,f,0,.636,.015,.861,.571);
        fan(k,at(f,0,3.349,0),.439,orange);
        continue;
      }
      const s=suits[(i+(angle<180?1:4))%6],u=at(f,i*1.191,.446,.357);
      suit(k,u,s,helmets[suits.indexOf(s)]);
      box(k,u,0,-.22,.563,.952,.262,.04,gun);
      grille(k,u,0,-.218,.591,.619,.17,3);
      for(const d of signs){
        box(k,u,d*.501,1.013,-.254,.075,2.103,.23,steel);
        F.bar(k,at(u,d*.501,1.037,-.136,0,0,H),1.73,.032,.019,s.light,.62);
        box(k,u,d*.195,.007,.117,.361,.031,.629,gun);
      }
      block(k,u,0,-.213,0,1.101,.436,1.135,ink);
      k.solid(at(u,0,.956,0),.45,.95,.341);
      locker(k,at(f,i*1.189,3.356,.119),1.083,1.099,W,orange);
    }
    block(k,f,0,2.627,.196,3.901,.204,1.098,silver);
    F.bar(k,at(f,0,2.502,.663,0,H),3.431,.082,.074,warm,1.49);
    k.light(at(f,0,2.48,1.538),warm,.973,3.635);
  }
  // Restraint nets. Laced webbing across individual padded transfer bags.
  for(const [i,angle] of [7,33,117,239,303,331].entries()){
    const m=k.pol(angle,10.172,0,PI);
    block(k,m,0,2.69,-.411,3.671,5.47,.74,dark);
    for(let l=0;l<4;l++)for(let j=-1;j<=1;j++){
      cargo(k,at(m,j*1.076,.724+l*1.173,.343),[W,0xac9367,0x828e79,0xdbbc8e][(i+j+2*l+1)%4],1.041,1.099);
    }
    k.solid(at(m,0,2.467,.427),1.641,2.387,.518);
    for(const d of signs){
      box(k,m,d*1.741,2.62,.486,.181,5.236,1.019,silver);
      rail(k,m,d*1.743,2.547,1.076,4.311,yellow,true);
      for(let j=0;j<8;j++){
        const y=j*.724-.51,z=.847+.034*d;
        const lo=Math.max(0,(.119-y)/.783),hi=Math.min(3.488,(4.924-y)/.783);
        if(hi>lo)rod(k,m,[(lo-1.744)*d,y+lo*.783,z],[(hi-1.744)*d,y+hi*.783,z],.027,ink,0,5);
      }
    }
    for(const y of [.107,4.922])box(k,m,0,y,.518,3.52,.149,.834,ink);
    strap(k,at(m,0,5.25,.04),0,0,3.232,yellow);
    k.light(at(m,0,3.649,2.469),warm,.55,4.42);
  }
  // Overhead vacuum and fuel returns share a continuous service ring.
  for(const [y,c] of [[6.057,orange],[6.419,silver]]){
    rim(k,k.pol(0,0,y,0,H),10.614,.144,c,0,56);
  }
  for(let i=0;i<20;i++){
    const u=k.pol(i*18,10.622,6.214);
    box(k,u,0,0,0,.227,.907,.766,dark);
    F.bar(k,at(u,0,0,-.413,PI,0,H),.529,.134,.081,honey,.793);
  }
  for(const i of [59,276]){
    const f=k.pol(i,10.338,0,PI);
    for(const d of signs){
      const a=at(f,d*.83,0,.21);
      cyl(k,a,0,2.533,0,.627,4.376,silver,0,12);
      for(const y of [.738,4.297])cyl(k,a,0,y,0,.676,.319,orange,0,12);
      cyl(k,a,0,4.917,0,.625,.458,dark,0,12,.31);
      cyl(k,a,0,5.771,0,.126,1.321,silver);
      k.post(at(a,0,2.687,0),.658,2.37);
    }
    block(k,f,0,.174,.198,3.124,.352,1.441,ink);
  }
  // Gantry and moving chain block over the cargo transfer position.
  const railFrame=k.pol(90,6.707,0,PI);
  for(const d of signs){
    const a=at(railFrame,d*5.45,0,0);
    block(k,a,0,3.92,0,.369,7.879,.594,yellow);
    block(k,a,0,.498,0,.892,.994,1.047,ink,true);
    for(let i=0;i<5;i++)box(k,a,0,1.74+i*.92,0,.496,.188,.666,dark);
    rail(k,a,0,2.55,.379,2.376,silver,true);
  }
  for(const y of [6.534,7.412])block(k,railFrame,0,y,0,11.337,.188,.765,yellow);
  for(let i=-5;i<=5;i++)for(const d of signs)rod(k,railFrame,[i-d*.5,6.59,d*.299],[i+d*.5,7.389,d*.299],.064,silver);
  const winch=k.live(live((b,f)=>{
    pad(b,f,0,6.414,0,1.57,.807,1.132,dark);
    strap(b,at(f,0,6.364,.621),0,0,1.402,yellow);
    for(const d of signs){
      cyl(b,f,d*.24,4.436,0,.036,3.443,silver);
      disc(b,f,d*.433,6.606,.58,.188,.127,ink);
    }
    pad(b,f,0,2.689,0,.725,.491,.648,yellow);
    ringHook(b,f);
  }),railFrame);
  let move=0;
  k.tick((dt,t)=>{
    if(move>0)move=Math.max(0,move-dt);
    winch.position.copy(pos(at(railFrame,move?3.322*sin(move*PI/3):0)));
  });
  const control=at(railFrame,-4.26,0,.279);
  block(k,control,0,.656,0,.504,1.311,.502,dark);
  pad(k,control,0,1.301,0,.698,.53,.591,yellow);
  keypad(k,control,0,1.333,.309,sky);
  k.spot('crane',at(control,0,1.319,.448),1.604,'Traverse crane',ctx=>{move=6;ctx.tone(169,.736,.116,'triangle',293);});
  k.light(at(railFrame,0,4.194,1.858),0xffcf83,1.1,5.363);
  // Magnetic mass driver with a compliant test puck.
  const cannon=k.pol(87,9.846,0,PI);
  block(k,cannon,0,1.531,-.347,3.914,3.061,1.47,dark,true);
  // The pedestal stands on two isolated skids. Keep the original solid.
  pad(k,cannon,0,.701,1.029,2.641,1.321,2.299,ink);
  for(const d of signs)box(k,cannon,d*1.117,.041,1.261,.211,.081,1.645,gun);
  k.solid(at(cannon,0,.681,1.029),2.641/2,1.361/2,2.299/2);
  for(let i=0;i<5;i++)disc(k,cannon,0,1.856,.569+i*.361,.829-i*.041,i===4?.315:.331,i%2?dark:orange,0,16);
  disc(k,cannon,0,1.856,2.203,.531,.239,black);
  rim(k,at(cannon,0,1.856,2.326),.413,.054,aqua,1.091);
  k.solid(at(cannon,0,1.875,1.317),.718,.737,1.061);
  for(const d of signs){
    box(k,cannon,d*1.078,1.373,1.165,.316,.172,1.688,orange);
    keypad(k,cannon,d*1.058,1.127,2.202,sky);
  }
  const puck=live((b,f)=>{
    orb(b,f,0,0,0,.269,.269,.269,orange,0,12);
    for(const a of [0,H])rim(b,at(f,0,0,0,a),.265,.028,ink,0,16);
  });
  k.spot('mass',at(cannon,1.067,1.261,2.389),1.723,'Launch test mass',ctx=>{
    launch(k,ctx,puck.clone(),at(cannon,0,1.856,2.686),.285,[0,ctx.heavy?4.16:.339,11.625],16,.721);
    ctx.tone(485,.567,.156,'triangle',68);
  });
  loose(k,k.pol(289,7.397,1.144),.21,named('wrench',(b,m)=>wrench(b,m,honey)));
  loose(k,k.pol(116,6.847,2.631),.23,named('helmet',(b,m)=>helmet(b,m,helmets[0])));
  loose(k,k.pol(153,8.225,1.225),.147,medkit);
  loose(k,k.pol(31,8.039,1.78),.132,bottle(orange));
};
function ringHook(b,f){
  rim(b,at(f,0,2.222,0),.241,.071,ink,0,18);
  disc(b,f,0,2.706,.339,.126,.112,silver);
}

// Folded brass birds, each suspended at a different point in a travelling wave.
function bird(k,m,c){
  orb(k,m,0,0,0,.298,.091,.119,c,.2,7);
  orb(k,m,.243,.058,0,.105,.114,.099,c,.2,7);
  rod(k,m,[.294,.048,0],[.478,.023,0],.059,honey,.15,6,.03);
  for(const d of signs){
    const u=at(m,0,0,0,0,d*.93,.33);
    leaf(k,u,.457,.744,c,.314);
    const v=at(m,-.18,0,0,d*.478,0,1.429);
    leaf(k,v,.16,.339,c,.3);
    orb(k,m,.275,.093,d*.084,.019,.019,.019,black,0,5);
  }
}
habitat.atrium=k=>{
  const gold=0xefad47,peacock=0x147d84,rnd=random(3434);
  // Ceiling rail and the kinetic flock. All moving parts stay in the annulus.
  for(const [r,y,c] of [[5.208,6.51,wood],[5.429,6.428,warm],[5.707,6.54,gold]]){
    rim(k,k.pol(0,0,y,0,H),r,.083,c,c===warm?1.31:0,80);
  }
  for(let i=0;i<24;i++){
    const m=k.pol(i*15,5.431,6.765);
    box(k,m,0,0,0,.151,.535,.731,wood);
  }
  let spin=.038,target=.038;
  const flock=k.live(live((b,f)=>{
    for(let i=0;i<32;i++){
      const m=at(at(f,0,0,0,i*PI/16),0,0,5.463);
      const h=1.147+.581*sin(i*3*PI/16);
      cyl(b,m,0,-h/2,0,.012,h,maple,0,5);
      orb(b,m,0,-.196,0,.069,.069,.069,honey,0,6);
      bird(b,at(m,0,-h,0,0,.29*cos(i),.2*sin(i)),[warm,gold,sky,orange][i%4]);
    }
  }),k.pol(0,0,6.438));
  k.tick(dt=>{spin+=(target-spin)*(1-Math.exp(-dt*1.1));flock.rotateY(spin*dt);});
  for(let j=0;j<4;j++){
    const angle=j*90+45,c=[0x963c37,teal,0x526fa3,0x768c37][j];
    const f=k.pol(angle,7.248,0,PI);
    // Segmented reading banquette follows the curve under the window.
    for(let i=-1;i<=1;i++){
      const m=k.pol(angle+i*10.4,7.524,0,PI);
      block(k,m,0,.272,0,1.278,.548,1.197,wood,true);
      pad(k,m,0,.583,.047,1.319,.245,1.196,of(CLOTH,c));
      block(k,m,0,1.023,-.449,1.355,.724,.357,of(CLOTH,c),true);
      k.seat(at(m,0,.705,.12,PI));
      rail(k,m,0,.334,.681,.923,gold);
      if(i===1)cushion(k,at(m,.159,.966,-.052,.137,-.256,-.285),warm);
    }
    const table=at(f,0,0,.703);
    cyl(k,table,0,.484,0,.192,.968,peacock);
    cyl(k,table,0,.916,0,.518,.126,maple,0,20);
    cyl(k,table,0,.986,0,.43,.048,ink,0,20);
    rim(k,at(table,0,1.028,0,0,H),.314,.024,gold,.916);
    k.post(at(table,0,.512,0),.502,.512);
    if(j%2)books(k,at(f,-.753,.704,.113),4);
    else sprout(k,at(f,-.872,.703,.068));
    k.spot('flock'+j,at(table,0,1.166,.315),1.481,'Turn the flock',ctx=>{
      target=target===.038?.442:target>0?-.238:.038;
      ctx.tone(648,.463,.079,'sine',target>0?1217:392);
      if(ctx.person&&!ctx.heavy)ctx.person.v.addScaledVector(V().setFromMatrixColumn(f,0),-target*5);
    });
    k.light(k.pol(angle,5.883,3.407),warm,.749,4.995);
    for(const d of signs){
      const u=k.pol(angle+d*20,7.823,0,PI);
      // Brass pilasters, timber ribs and hanging gardens at the reveals.
      block(k,u,0,3.459,-.233,.697,6.934,.75,wood,true);
      for(const x of [-.218,0,.218])box(k,u,x,3.489,.174,.071,6.501,.139,maple);
      rail(k,u,0,2.127,.329,2.282,gold,true);
      cyl(k,u,0,.424,.141,.434,.848,peacock,0,16,1.096);
      cyl(k,u,0,.84,.141,.491,.129,gold,0,16);
      k.post(at(u,0,.566,.141),.493,.573);
      bush(k,at(u,0,.891,.204),rnd,.702,22);
      for(const y of [3.889,5.579]){
        cyl(k,u,0,y,.141,.357,.491,peacock,0,12,1.44);
        cyl(k,u,0,y+.254,.141,.552,.131,maple);
        k.post(at(u,0,y+.122,.141),.508,.437);
        bush(k,at(u,0,y+.267,.205),rnd,.772,24);
        for(let l=-1;l<=1;l++){
          const a=at(u,l*.266,y+.307,.626);
          const length=.669+rnd()*.762;
          rod(k,a,[0,0,0],[0,-length,0],.017,0x225733);
          for(let t=0;t<11;t++){
            const p=at(a,0,-length*t/11,0,0,.242,t%2?2.54:-2.34);
            leaf(k,p,.17,.274,greens[t%5],.102);
          }
        }
      }
    }
    // Lantern above each spoke with its ring marker colour.
    const u=k.pol(j*90,7.959,0,PI);
    block(k,u,0,5.34,-.143,4.571,1.563,.645,wood,true);
    for(let i=-6;i<=6;i++){
      const height=.562+.674*(1-Math.abs(i/6));
      F.bar(k,at(u,i*.323,5.332,.235,0,0,H),height,.234,.213,i%3?warm:c,i%3?.747:0);
    }
    for(const d of signs)box(k,u,0,5.34+d*.784,.241,4.622,.111,.214,gold);
  }
  loose(k,k.pol(52,6.943,1.515),.107,mug(teal));
  loose(k,k.pol(138,6.9,1.558),.154,novel(red));
  loose(k,k.pol(315,6.096,2.321),.168,bear);
  loose(k,k.pol(229,7.247,1.292),.1,fruit(orange));
};

const routes=[0xf7a63d,0x33dccc,0xdc81fa,0x9dda40];
function chart(k,m,index){
  // Ring diagram. Landmarks are drawn in the same order as the plan.
  const tile=['☕','♫','↔','✚','☾','♙','⚘','⚙'];
  k.screen(m,2.088,1.88,(g,w,h,t)=>{
    g.translate(w/2,h/2);g.strokeStyle='#63839c';g.lineWidth=4;
    g.beginPath();g.arc(0,0,86,0,TAU);g.moveTo(-86,0);g.lineTo(86,0);g.moveTo(0,-86);g.lineTo(0,86);g.stroke();
    g.textAlign='center';g.textBaseline='middle';g.font='bold 24px sans-serif';
    for(let i=0;i<4;i++){
      const a=i*H;
      g.fillStyle='#'+routes[i].toString(16);
      g.beginPath();g.arc(86*sin(a),86*cos(a),index===i?11+3*sin(4*t):6,0,TAU);g.fill();
      for(let j=0;j<2;j++){
        const d=a+.447+.677*j;
        g.fillStyle='#162b3b';g.beginPath();g.arc(86*sin(d),86*cos(d),18,0,TAU);g.fill();
        g.fillStyle='#ffffff';g.fillText(tile[2*i+j],86*sin(d),86*cos(d));
      }
    }
    g.fillStyle='#8feaff';g.beginPath();g.arc(0,0,14,0,TAU);g.fill();
  },{hz:4});
}
function junction(k,i){
  const c=routes[i],f=k.at(-4.371,-2.681,0);
  block(k,f,0,2.187,-.247,2.725,4.417,.914,ink,true);
  pad(k,f,0,2.257,.242,2.554,2.297,.172,c);
  chart(k,at(f,0,2.253,.356),i);
  grille(k,f,0,.682,.244,1.982,.485);
  for(const d of signs)rail(k,f,d*1.221,1.747,.309,2.173,c,true);
  for(let j=0;j<4;j++)F.bar(k,at(f,(j-1.5)*.443,3.892,.236),.332,.144,.069,i===j?c:dark,i===j?1.178:0);
  const a=k.at(4.434,-2.578,0);
  block(k,a,0,2.246,-.442,2.52,4.468,.677,silver,true);
  block(k,a,0,1.043,.206,2.347,.159,1.286,ink,true);
  for(const d of signs)locker(k,at(a,d*.548,.589,.186),1.061,.722,W,c);
  box(k,a,0,3.415,.093,2.431,.187,.987,dark);
  F.bar(k,at(a,0,3.302,.394,0,H),2.227,.169,.061,c,1.109);
  k.light(at(a,0,2.778,1.298),warm,.733,3.737);
  // A low bench and one touch of the rooms on either side.
  for(const d of signs){
    const u=k.at(d*3.897,2.461,0,PI);
    block(k,u,0,.351,0,3.568,.698,1.285,dark,true);
    for(let l=-1;l<=1;l++)pad(k,u,l*1.099,.768,0,1.072,.218,1.192,c);
    block(k,u,0,1.305,-.459,3.331,.942,.331,ink,true);
    rail(k,u,0,.47,.718,3.172,c);
    for(let l=-1;l<=1;l++){
      locker(k,at(u,l*1.082,1.326,-.269),.99,.645,silver,c);
      const q=at(u,l*1.091,4.601,0);
      box(k,q,0,.215,0,1.05,.858,.878,ink);
      grille(k,q,0,.241,.453,.865,.444);
      F.bar(k,at(q,0,-.196,.202,0,H),.738,.38,.064,c,1.079);
    }
    k.solid(at(u,0,4.688,0),1.612,.501,.414);
    const m=k.at(d*(k.len/2-.186),0,3.362,-d*H);
    box(k,m,0,0,0,5.852,.878,.219,ink);
    for(let j=0;j<6;j++)for(const e of signs)
      F.bar(k,at(m,-2.084+j*.811,e*.162,.138,0,0,-e*.662),.395,.091,.058,c,.957);
    for(const e of signs)rail(k,m,1.759*e,-1.921,.172,1.725,c,true,.279);
    k.light(k.at(d*4,1.782,3.763),c,.47,3.658);
  }
  const station=at(a,0,1.281,.803);
  if(i===0){
    // Juice press with citrus feed and flip-top bottles.
    for(let j=-1;j<=1;j++){
      const m=at(a,j*.676,0,.313);
      cyl(k,m,0,2.527,0,.285,1.129,[red,orange,0x92be40][j+1]);
      for(const y of [2.043,3.063])cyl(k,m,0,y,0,.325,.141,ink);
      cyl(k,m,0,1.862,0,.136,.277,silver);dial(k,m,0,2.346,.271,c);
    }
    k.spot('juice',station,1.671,'Press citrus',ctx=>{
      launch(k,ctx,live(bottle(orange)),at(a,0,1.524,.664),.132,[0,.372,.891]);ctx.tone(911,.321,.071,'sine',318);
    });
  }else if(i===1){
    cross(k,a,0,3.856,-.046,.611,red);
    for(const x of [-.637,0,.637]){
      for(let j=0;j<4;j++){
        const u=at(a,x,1.339+j*.479,.174);
        pad(k,u,0,0,0,.573,.433,.571,W);
        cross(k,u,0,0,.304,.251,red);
      }
    }
    k.spot('triage',station,1.684,'Dispense first aid',ctx=>{
      launch(k,ctx,live(medkit),at(a,0,1.719,.724),.158,[0,.414,1.129]);ctx.tone(486,.3,.1,'sine',772);
    });
  }else if(i===2){
    // Centrifugal washer and collection chutes.
    for(const d of signs){
      const u=at(a,d*.528,2.4,.071);
      disc(k,u,0,0,0,.511,.327,ink);
      rim(k,at(u,0,0,.206),.429,.043,c,.62);
      const drum=k.live(live((b,m)=>{
        for(let l=0;l<5;l++)pad(b,at(m,0,0,0,0,0,l*TAU/5),.251,0,0,.171,.194,.12,l%2?teal:W);
      }),at(u,0,0,.181));
      k.tick(dt=>drum.rotateZ(d*dt*1.4));
      grille(k,a,d*.528,1.506,.016,.923,.413);
    }
    k.spot('laundry',station,1.571,'Empty spin cycle',ctx=>{
      const toy=launch(k,ctx,live(bear),at(a,.491,2.393,.618),.162,[0,.178,1.17]);
      toy.w.z=8;ctx.tone(413,.741,.086,'triangle',72);
    });
  }else{
    // Seed exchange, drawers and germination cups.
    for(let j=0;j<3;j++){
      const y=1.166+j*.708;
      box(k,a,0,y,.178,2.317,.076,.632,maple);
      for(let l=0;l<4;l++)sprout(k,at(a,(l-1.5)*.533,y+.046,.188),j===1?orange:c);
    }
    k.spot('seeds',station,1.652,'Scatter seed pods',ctx=>{
      for(let j=-1;j<=1;j++)launch(k,ctx,live(fruit(j?red:honey)),at(a,.23*j,1.605,.703),.087,[.632*j,1.25,1.034]);
      ctx.tone(1236,.212,.074,'sine',578);
    });
  }
  k.solid(at(a,0,2.261,.219),1.076,1.147,.361);
  loose(k,k.at(-3.65,2.289,1.59),.13,[mug(honey),bottle(teal),mug(0xae6dcb),fruit(red)][i]);
  loose(k,k.at(4.029,1.622,1.28),.162,[novel(red),medkit,bear,novel(teal)][i]);
  loose(k,k.at(3.43,-1.445,1.763),.126,[fruit(orange),starBall(c),bottle(c),mug(c)][i]);
}

function spoke(k,i){
  const c=routes[i],pitch=k.len/4;
  for(const d of signs){
    const base=k.at(0,d*1.587,0,d>0?PI:0);
    for(const y of [.738,2.822]){
      box(k,base,0,y,-.089,31.862,.117,.127,ink);
      rail(k,base,0,y,.07,31.69,y<2?c:silver);
    }
    const p=k.at(0,d*1.287,3.126,d>0?PI:0,PI/4);
    box(k,p,0,0,0,31.773,.478,.128,dark);
    for(let j=-1;j<=1;j++)rod(k,p,[-15.821,.142*j,.097],[15.821,.142*j,.097],.051,j?W:c);
    for(let j=-5;j<=5;j++)box(k,p,2.946*j,0,.146,.114,.464,.122,silver);
    for(let j=-1;j<=1;j++){
      const m=k.at(j*pitch,d*1.612,1.767,d>0?PI:0);
      block(k,m,0,0,-.021,5.364,1.701,.215,dark);
      for(const x of [-2.397,2.397]){
        F.bar(k,at(m,x,0,.109,0,0,H),1.558,.195,.069,c,.548);
        F.bar(k,at(m,x,0,.148,0,0,H),.527,.085,.039,W,.731);
      }
      const n=(i+j+(d===1?4:6))%4;
      if(n===0){
        for(let l=-2;l<=2;l++)locker(k,at(m,l*.829,0,.111),.787,1.387,l===0?c:W,ink);
      }else if(n===1){
        for(const x of [-1.359,0,1.359])grille(k,m,x,0,.097,1.131,1.16,8);
      }else if(n===2){
        for(let l=-2;l<=2;l++){
          box(k,m,0,l*.276,.122,4.027,.149,.085,l%2?c:W);
          for(const x of [-1.643,.81])box(k,m,x,l*.276,.177,.176,.203,.053,silver);
        }
      }else{
        for(let l=-2;l<=2;l++)for(const a of signs)
          F.bar(k,at(m,l*.768,a*.356,.12,0,0,a*.756*d*(i%2?-1:1)),.832,.178,.073,c,1.13);
      }
    }
  }
  // Opposed jet nozzles accelerate a free flyer, or fire a marker in gravity.
  const panel=k.at(0,-1.457,1.273);
  let charge=0;
  const pulses=new T.InstancedMesh(pulseLens(),k.glow(c,1.26),10);
  pulses.frustumCulled=false;
  k.live(pulses,null,(dt,t)=>{
    charge=Math.max(0,charge-dt);
    for(let j=0;j<10;j++){
      const s=dir*((j*3.1+t*1.94)%31-15.5);
      pulses.setMatrixAt(j,k.at(s,0,3.282).scale(V(charge?.707:.298,.036,.087)));
    }
    pulses.instanceMatrix.needsUpdate=true;
  });
  const dir=i%2?-1:1;
  k.spot('jet'+i,panel,1.869,dir===1?'Boost to ring':'Boost to atrium',ctx=>{
    charge=3;ctx.tone(80,.46,.115,'triangle',488);
    if(ctx.person)ctx.person.v.addScaledVector(k.vol.t,dir*8.74);
    const marker=launch(k,ctx,live((b,m)=>orb(b,m,0,0,0,.066,.066,.066,c,0,6)),k.at(.379*dir,-1.178,1.539),.066,[10.4*dir,.135,.617],3,.68);
    marker.w.y=4;
  });
  for(const d of signs)loose(k,k.at(6.54*d,d*1.05,1.77),.086,(b,m)=>orb(b,m,0,0,0,.086,.086,.086,c,0,7),.67);
  loose(k,k.at(-1.32,-1.16,1.38),.136,[mug(honey),bottle(teal),novel(0x865ead),fruit(red)][i]);
}
let pulseShape;
function pulseLens(){return pulseShape??=F.guideLens();}
for(let i=0;i<4;i++){
  habitat['spokeA'+i]=k=>spoke(k,i);
  habitat['lobbyA'+i]=k=>junction(k,i);
}

habitat.spine=k=>{
  // The straight trunk ends where the spherical cockpit skin takes over.
  // Keep the entire radius inside the rails free, including the iris slabs.
  const markers=[];
  for(let i=0;i<HUBS.length;i++){
    const low=HUBS[i][3]+.316,high=(HUBS[i+1]?.[2]??133.25)-.688;
    const h=high-low,mid=(low+high)*.5-k.floor,c=[orange,honey,aqua,sky,blue,red,0xdda6ff][i];
    for(const d of signs){
      // Alternating hot and cold pipes with stand-off clamps.
      const f=k.pol(180+d*46,4.027,mid,PI);
      block(k,f,0,0,-.116,1.369,h,.303,ink);
      for(let j=-2;j<=2;j++){
        cyl(k,f,j*.247,0,.097,.097,h-.082,j===0?c:j%2?W:d===1?orange:blue,0,9);
      }
      const n=Math.ceil(h/1.94);
      for(let j=0;j<=n;j++){
        const y=(h-.196)*(j/n-.5);
        box(k,f,0,y,.169,1.327,.105,.177,silver);
        F.bar(k,at(f,0,y,.27),.54,.06,.044,c,.93);
      }
      F.carrier(k,at(f,d*.702,0,.037,0,0,H),h-.37,.102,.056);
      rail(k,f,d*.723,0,.161,h-.365,c,true);
      // Ladder opposite a series of hatch release stations.
      const u=k.pol(d*49,3.994,mid,PI);
      if(d<0){
        for(const x of [-.42,.42])box(k,u,x,0,-.086,.096,h,.39,dark);
        for(let j=0;j<h-.167;j+=.443)F.rung(k,at(u,0,j-h*.5+.171,.129),.918,.053,.106,c);
        k.solid(at(u,0,0,.051),.472,h/2,.132);
      }else{
        block(k,u,0,0,-.117,1.418,h,.331,ink);
        for(const x of [-.607,.607])rail(k,u,x,0,.175,h-.353,c,true,.131);
        const count=Math.floor(h/2.09);
        for(let j=0;j<count;j++){
          const a=at(u,0,h*((j+.5)/count-.5),.087);
          if(j%3===0){
            fan(k,a,.426,c);
            for(const p of [-.581,.581])grille(k,a,0,p,0,.84,.234,3);
          }else if(j%3===1){
            locker(k,a,.967,1.622,silver,c);
          }else{
            F.carrier(k,at(a,0,0,-.006),1.017,1.311,.092);
            for(let l=-1;l<=1;l++)for(const p of signs)
              F.bar(k,at(a,p*.249,l*.449,.059,0,0,-p*.572),.512,.106,.094,c,.841);
          }
        }
        markers.push([u,h]);
        k.spot('brake'+i,at(u,0,0,.293),1.751,'Grab brake rail',ctx=>{
          if(ctx.person)ctx.person.v.multiplyScalar(.021);
          ctx.tone(277,.28,.09,'triangle',92);
        });
      }
    }
    const p=k.pol(180,3.951,low-k.floor+.864,PI);
    if([1,23,32,58,85,108].every(y=>Math.abs(low+.864-y)>2.261)){
      block(k,p,0,0,-.094,1.857,1.02,.459,dark,true);
      for(let j=0;j<7;j++)F.bar(k,at(p,(j-3)*.204,0,.156,0,0,H),.584,.118,.077,i===j?c:ink,i===j?1.204:0);
      rail(k,p,0,-.379,.235,1.438,orange);
    }
  }
  const blips=new T.InstancedMesh(pulseLens(),k.glow(0xa6ecff,1.37),markers.length);
  blips.frustumCulled=false;
  k.live(blips,null,(dt,t)=>{
    markers.forEach(([u,h],i)=>blips.setMatrixAt(i,at(u,.535,h*((t*.254)%1-.5),.213).scale(V(.064,.393,.042))));
    blips.instanceMatrix.needsUpdate=true;
  });
  for(const [i,y] of [2,35,81].entries()){
    const m=k.pol(224,3.561,y-k.floor,PI);
    block(k,m,0,-.181,-.087,.508,.09,.509,dark);
    loose(k,m,.116,[mug(honey),fruit(orange),bottle(red)][i]);
  }
};
// The same things furnish the stations people build themselves (home/rooms.js).
export const things = { pad, cyl, barrel, disc, rim, rod, orb, screw, grille, keypad, fan, locker, can, stool, oven, dispenser, cushion, sofa, bed, medkit, books, sprout, keepsake, suit, wrench, bot, reel, manipulator, strap, cargo };
