import * as THREE from 'three';
import { of, LEATHER, PLASTIC, SOFT, GLASSY } from '../surface.js';
import { Bin, round, ballSides, ringSides, tubeSides } from '../kit.js';
import { moving, movingMesh } from '../moving.js';

export const PI = Math.PI, H = PI / 2, TAU = 2 * PI, D = PI / 180, signs = [-1, 1];
export const ink = 0x101822, caseBlue = 0x273546, steel = 0x8094a6, white = 0xd7e2e7,
  cream = 0xffedcd, brass = 0xe7a454, fire = 0xfa5026, red = 0xe83e41,
  cyan = 0x66eaff, blue = 0x367fea, mint = 0x44fbc2, amber = 0xffaa43;
export const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
export const I = new THREE.Matrix4();
export function M(f,x=0,y=0,z=0,yaw=0,pitch=0,roll=0) {
  const b = new THREE.Matrix4();
  if (yaw || pitch || roll) b.makeRotationFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ'));
  return b.setPosition(x,y,z).premultiply(f);
}
export const P = f => V().setFromMatrixPosition(f);
export const radial = (f,i,n,r,y=0) => M(M(f,0,y,0,i*TAU/n),0,0,r);
export const sequence = (n,fn) => { for(let i=0;i<n;i++) fn(i); };

// Transform cached unit primitives directly into Kit's triangle stream. The
// lighting bake needs a normal per corner, even on adjacent flat panels.
const cache = new Map(), normal = new THREE.Matrix3(), pos = V(), nor = V(), tint = new THREE.Color();
function primitive(k,key,create,f,x,y,z,w,h,d,c,e) {
  let g = cache.get(key);
  if (!g) {
    g = create();
    if (g.index) g = g.toNonIndexed();
    cache.set(key,g);
  }
  const m = M(f,x,y,z).scale(V(w,h,d)), {position,normal:ns} = g.attributes;
  normal.getNormalMatrix(m); tint.set(c);
  for (let i=0;i<position.count;i++) {
    pos.fromBufferAttribute(position,i).applyMatrix4(m);
    nor.fromBufferAttribute(ns,i).applyNormalMatrix(normal);
    k.bin.corner(pos,nor,tint,e,0,0,0);
  }
}
export function B(k,f,x,y,z,w,h,d,c,e=0) {
  primitive(k,'box',()=>new THREE.BoxGeometry(),f,x,y,z,w,h,d,c,e);
}
// A raised control or cover sunk into a panel needs no back face.
function cover(k,f,x,y,z,w,h,d,c,e=0) {
  primitive(k,'cover',()=>{
    const g=new THREE.BoxGeometry();
    g.setIndex(Array.from(g.index.array).filter(i=>g.attributes.normal.getZ(i)>=0));
    return g;
  },f,x,y,z,w,h,d,c,e);
}
export function C(k,f,x,y,z,r,h,c,e=0,n=16) {
  n=round(r,n);
  primitive(k,'c'+n,()=>new THREE.CylinderGeometry(1,1,1,n),f,x,y,z,r,h,r,c,e);
}
export function O(k,f,x,y,z,w,h,d,c,e=0,n=8) {
  n=ballSides(Math.max(w,h,d),n);
  primitive(k,'o'+n,()=>new THREE.SphereGeometry(1,n,Math.ceil(n*.6)),f,x,y,z,w,h,d,c,e);
}
export function T(k,f,r,t,c,e=0,n=32,arc=TAU) {
  k.put(new THREE.TorusGeometry(r,t,tubeSides(t),Math.ceil(ringSides(r,n*TAU/arc)*arc/TAU),arc),f,c,e);
}
export function ring(k,f,y,r,t,c,e=0,n=32) { T(k,M(f,0,y,0,0,H),r,t,c,e,n); }
export function block(k,f,x,y,z,w,h,d,c) {
  B(k,f,x,y,z,w,h,d,c); k.solid(M(f,x,y,z),w/2,h/2,d/2);
}
export function drum(k,f,y,r,h,c,e=0,n=32) {
  C(k,f,0,y,0,r,h,c,e,n); k.post(M(f,0,y),r,h/2);
}
// A straight strut or a piece of duct between two local points.
export function beam(k,f,a,b,w,d,c,e=0,solid=false) {
  const p = V(...a), dir = V(...b).sub(p), h = dir.length();
  const g = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1),dir.clone().normalize()));
  g.setPosition(p.addScaledVector(dir,.5)).premultiply(f);
  B(k,g,0,0,0,w,h,d,c,e);
  if (solid) k.solid(g,w/2,h/2,d/2);
}
export function cable(k,f,points,r,c,e=0) {
  k.pipe(points.map(p=>V(...p).applyMatrix4(f)),r,c,e,5);
}

// Two loops at full section and rolled edges on free-standing pads.
// Seat inserts need only one rolled edge and a simpler corner profile.
export const gun=0x4a515d, alloy=0x9caab5, linen=0xc7c5bd, black=0x0b141e;
function cushion(k,f,w,h,d,c) {
  pad(k,f,0,0,0,w,h,d,c,.036,true);
}
export function pad(k,f,x,y,z,w,h,d,c,r=.03,insert=false) {
  primitive(k,'pad'+[w,h,d,r,insert],()=>{
    const a=w/2,b=h/2,t=d/2, R=Math.min(r,a*.84,b*.84), l=Math.min(R*.63,t*.68);
    const pts=[],ns=[],idx=[],steps=insert?1:2,count=4*(steps+1);
    const loop=(z,inset,nz)=>{
      const start=pts.length/3;
      for(let j=0;j<4;j++) for(let i=0;i<=steps;i++) {
        const angle=(j+i/steps)*H,u=Math.cos(angle),v=Math.sin(angle);
        pts.push((j===0||j===3?a-R:R-a)+u*(R-inset),(j<2?b-R:R-b)+v*(R-inset),z);
        ns.push(u,v,nz);
      }
      if(start)for(let i=0;i<count;i++){
        const a=start+i,b=start+(i+1)%count;
        idx.push(a-count,b-count,a,a,b-count,b);
      }
    };
    if(insert) loop(-t,0,0);
    else { loop(-t,l,-4); loop(l-t,0,-.18); }
    loop(t-l,0,.18);
    loop(t,l,4);
    const end=pts.length/3-count;
    for(let i=1;i<count-1;i++)idx.push(0,i+1,i,end,end+i,end+i+1);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(ns,3));
    g.setIndex(idx); return g;
  },f,x,y,z,1,1,1,c,0);
}
export function disc(k,f,x,y,z,r,d,c,n=12,e=0) {
  C(k,M(f,x,y,z,0,H),0,0,0,r,d,c,e,n);
}
// Flush hex sockets and slits on sheet metal. Only the visible face
// is needed for these shallow inlays, repeated on hundreds of cards.
export function inset(k,f,x,y,z,w,h,c=black,e=0) {
  primitive(k,'face',()=>new THREE.PlaneGeometry(),f,x,y,z,w,h,1,c,e);
}
export function stud(k,f,x,y,z,r=.012,c=alloy) {
  if(r>.02){primitive(k,'dot'+round(r,12),()=>new THREE.CircleGeometry(1,round(r,12)),f,x,y,z,r,r,1,c,0);return;}
  primitive(k,'hex',()=>{
    const g=new THREE.CircleGeometry(1,6);
    g.setIndex([1,2,3,1,3,4,1,4,5,1,5,6]);
    return g;
  },f,x,y,z,r,r,1,c,0);
}
export function vent(k,f,x,y,z,w,h,n=5) {
  B(k,f,x,y,z,w,h,.026,black);
  for(let i=0;i<n;i++)B(k,M(f,x,y+(i+.5-n/2)*h/n,z+.014,0,.43),0,0,0,w-.026,h*.53/n,.023,gun);
}


export function merged(k,build,mat=moving) {
  const kit = Object.create(k), b = kit.bin = new Bin();
  build(kit);
  if(mat===moving) return movingMesh(b);
  const g = new THREE.BufferGeometry();
  for (const [name,val] of [['position',b.p],['color',b.c],['normal',b.n]]) g.setAttribute(name,new THREE.Float32BufferAttribute(val,3));
  return new THREE.Mesh(g,mat);
}
export function rotor(k,f,build,speed,mat=moving) {
  const obj = merged(k,build,mat), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(f));
  return k.live(obj,f,(dt,t)=>obj.quaternion.setFromAxisAngle(V(0,1),speed(t,dt)).premultiply(q));
}

const portable = new Map();
export function item(k,type,f,c=amber) {
  const key = type+c;
  let model = portable.get(key), radius = .11;
  if (!model) {
    const mesh = merged(k,b=>{
      switch(type) {
        case 'tomato':
          radius=.083; O(b,I,0,0,0,.085,.078,.085,0xfa3822,0,10);
          sequence(5,i=>B(b,radial(I,i,5,.021,.074),0,0,0,.019,.012,.053,0x568b23));
          C(b,I,0,.086,0,.008,.03,0x83a522,0,6); break;
        case 'reel':
          for (const s of signs) T(b,M(I,0,0,s*.029),.083,.022,white,0,12);
          T(b,I,.08,.031,c,0,12); break;
        case 'driver':
          radius=.125; C(b,I,0,-.055,0,.035,.126,c,0,8); C(b,I,0,.063,0,.012,.12,steel,0,6);
          C(b,I,0,-.015,0,.04,.031,ink,0,8); break;
        case 'lens':
          C(b,I,0,0,0,.087,.12,ink,0,12); C(b,I,0,.062,0,.068,.018,c,0,12);
          C(b,I,0,-.023,0,.09,.019,brass,0,12); break;
        case 'chip':
          radius=.09; B(b,I,0,0,0,.135,.105,.04,c); B(b,I,.028,0,0,.045,.112,.046,ink);
          for(let i=0;i<5;i++) B(b,I,-.069,i*.019-.038,0,.021,.011,.036,brass); break;
        case 'mug':
          C(b,I,0,0,0,.071,.165,c); C(b,I,0,.079,0,.06,.022,ink);
          T(b,M(I,.066,0),.045,.013,c,0,10); break;
        case 'sample':
          radius=.099; C(b,I,0,0,0,.058,.154,white,0,10); C(b,I,0,.074,0,.062,.041,c,0,10);
          C(b,I,0,-.028,0,.06,.042,caseBlue,0,10); break;
        case 'nut':
          radius=.079; T(b,I,.055,.024,c,0,6); break;
        case 'probe':
          radius=.13; C(b,I,0,0,0,.042,.14,brass,0,8);
          B(b,I,0,0,0,.26,.02,.08,blue); C(b,I,0,.075,0,.055,.03,white,0,8); break;
      }
    });
    model = {mesh,radius}; portable.set(key,model);
  }
  const mesh = model.mesh.clone(); mesh.userData = { what: { mug: 'cup', nut: 'nut', chip: 'circuit board', driver: 'screwdriver', reel: 'cable reel', lens: 'lens', probe: 'probe', sample: 'sample', tomato: 'tomato' }[type] };
  return k.loose(mesh,f,model.radius,.36);
}

// Panels face +Z. One shared, animated instrument atlas per room. Each
// instrument occupies a quadrant, UVs are baked into the display quads.
const panels = new WeakMap();
export function screen(k,f,w,h,mode=0,col=cyan) {
  let a = panels.get(k);
  if (!a) {
    a = {p:[],uv:[]}; panels.set(k,a);
    const mesh = k.screen(I,1,1,(g,W,H,t)=>{
      const s=W/2;
      for(let j=0;j<4;j++) {
        g.save(); g.translate((j%2)*s,(j>>1)*s); g.scale(s/300,s/180);
        readout(g,t,j,col); g.restore();
      }
    },{px:640,hz:5});
    a.mesh=mesh;
    // Geometry is complete by the first update, before the first render.
    k.tick(function finish() {
      if (!a.p) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(a.p,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(a.uv,2));
      mesh.geometry.dispose(); mesh.geometry=g; a.p=a.uv=null;
    });
  }
  // Pressed back, shadow line and a raised mask around the glass.
  B(k,f,0,0,-.077,w+.115,h+.106,.086,caseBlue);
  cover(k,f,0,0,-.03,w+.101,h+.092,.024,black);
  for(const s of signs) {
    B(k,f,0,s*(h/2+.048),-.014,w+.106,.01,.028,steel);
    cover(k,f,0,s*(h/2+.025),-.017,w+.086,.032,.024,gun);
    cover(k,f,s*(w/2+.03),0,-.018,.034,h+.01,.026,gun);
    for(const d of signs) stud(k,f,s*(w/2+.028),d*(h/2+.025),0,.009);
    inset(k,f,s*(w/2+.03),0,0,.013,h*.44);
  }
  for(let j=0;j<3;j++) inset(k,f,w/2-.046-j*.032,-h/2-.025,0,.021,.009,j?steel:col,j?0:.8);
  for(const [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
    a.p.push(...V((x-.5)*w,(y-.5)*h,.018).applyMatrix4(f).toArray());
    a.uv.push((mode%2+.013+x*.974)/2,(1-(mode>>1)+.013+y*.974)/2);
  }
}
export function readout(g,t,j,col) {
  const a = '#'+col.toString(16).padStart(6,'0'), b='#ffad55', mid='#235275';
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const line=(p,c,w=1)=>{g.beginPath();for(const [x,y] of p)g.lineTo(x,y);g.strokeStyle=c;g.lineWidth=w;g.stroke();};
  const arc=(x,y,r,c,w=1,end=TAU,start=0)=>{g.beginPath();g.arc(x,y,r,start,end);g.strokeStyle=c;g.lineWidth=w;g.stroke();};
  rect(0,0,300,180,'#071729'); rect(8,7,284,3,mid); rect(8,7,36,3,a);
  for(let i=0;i<10;i++) rect(165+i*13,15,9,3,i<t*3%11?a:mid);
  for(let x=14;x<290;x+=18) for(let y=24;y<174;y+=18) rect(x,y,1.8,1.8,mid);
  if(j===0) {
    for(let i=1;i<=4;i++) arc(92,94,i*18,mid,2);
    for(let i=0;i<8;i++) line([[92,94],[92+72*Math.cos(i*PI/4),94+72*Math.sin(i*PI/4)]],mid);
    line([[92,94],[92+72*Math.cos(t),94+72*Math.sin(t)]],a,2);
    for(let i=1;i<8;i++) arc(92+8*i*Math.cos(45*i+t*.1),94+8*i*Math.sin(45*i+t*.1),3,i%2?b:a,3);
  } else if(j===1) {
    for(let i=0;i<3;i++) {
      const y=49+i*46;
      line([[14,y],[167,y]],mid);
      line(Array.from({length:145},(_,x)=>[x+15,y+Math.sin(x*.085*(i+1)+t*3)*Math.sin(.035*x+t)*19]),i===1?b:a,2.4);
    }
  } else if(j===2) {
    arc(93,92,55,mid,9); arc(93,92,55,a,9,4+Math.sin(t));
    arc(93,92,37,b,4,TAU,2+Math.cos(t));
    line([[93,70],[108,103],[93,96],[78,103],[93,70]],a,3);
    for(let i=0;i<28;i++) rect(13+i*5.6,164,3,6,i<18?a:mid);
  } else {
    for(let i=0;i<3;i++) {
      const x=43+i*48;
      arc(x,92,16,a,3); line([[x,37],[x,76]],mid,4); line([[x,108],[x,148]],mid,4);
      rect(x-15,33,30,8,i===2?b:a); rect(x-15,143,30,8,a); arc(x,92,6+3*Math.sin(t+i),b,4);
    }
  }
  for(let i=0;i<9;i++){
    rect(186,34+15*i,96,7,mid); rect(186,34+15*i,50+40*Math.sin(t*.6+i*i),7,i%4? a:b);
    rect(176,34+15*i,5,7,'#e1faff');
  }
}
// The mounting plane is the front of the panel. A single moulded bezel
// carries several light pipes, each protruding 4.5 mm past its lip.
export function lamps(k,f,x,y,z,n,lit=0,col=mint) {
  cover(k,f,x,y,z+.003,n*.038+.014,.039,.014,of(PLASTIC,black));
  for(let i=0;i<n;i++) {
    const on=i===lit;
    primitive(k,'lens',()=>{
      const g=new THREE.CircleGeometry(1,8);
      g.attributes.position.setZ(0,1);
      g.computeVertexNormals();
      return g;
    },f,x+(i-(n-1)*.5)*.038,y,z+.0095,.01,.01,.005,
      on?col:of(GLASSY,0x354352),on?.88:0);
  }
}

// Chamfered keys share a recessed black key bed.
export function keys(k,f,w,c=cyan) {
  B(k,f,0,0,-.006,w,.23,.038,of(PLASTIC,gun));
  B(k,f,0,0,.014,w-.016,.208,.022,of(PLASTIC,black));
  const n=Math.floor(w/.087);
  for(let i=0;i<n;i++) for(let j=0;j<2;j++) {
    const lit=(i+j*3)%9===0, x=(i+.5-n/2)*.087,y=(j-.5)*.09;
    inset(k,f,x,y,.03,.076,.071,of(PLASTIC,0x303d49));
    primitive(k,'key',()=>{
      const g=new THREE.BoxGeometry();
      const p=g.attributes.position;
      for(let a=0;a<p.count;a++) if(p.getZ(a)>0) p.setXY(a,p.getX(a)*.84,p.getY(a)*.84);
      g.setIndex(Array.from(g.index.array).filter(a=>g.attributes.normal.getZ(a)>=0));
      g.computeVertexNormals();
      return g;
    },f,x,y,.037,.067,.061,.019,of(PLASTIC,lit?caseBlue:i%4===3?0xb7c3ca:0x546578),0);
    inset(k,f,x,y+.011,.051,lit?.018:.026,.007,lit?(j?amber:c):i%4===3?gun:white,lit?.69:0);
  }
}

// Raised skirt, rubber knurl and a single pointer, seen from above.
export function dial(k,f,angle,c) {
  C(k,f,0,-.00475,0,.051,.0355,of(PLASTIC,black),0,16);
  C(k,f,0,.026,0,.042,.062,of(SOFT,gun),0,16);
  for(let i=0;i<10;i++) cover(k,radial(f,i,10,.041,.032),0,0,0,.009,.039,.011,of(SOFT,caseBlue));
  C(k,f,0,.056,0,.038,.023,of(PLASTIC,c),0,16);
  B(k,M(f,0,0,0,angle),0,.067,-.019,.008,.011,.029,white);
}

// Guard rails stand just above the throw of the bat.
export function toggle(k,f,on) {
  B(k,f,0,0,.006,.119,.162,.024,of(PLASTIC,caseBlue));
  for(const s of signs) B(k,f,s*.049,0,.046,.013,.141,.075,gun);
  disc(k,f,0,0,.022,.03,.021,alloy,8);
  const pivot=M(f,0,0,.029,0,on?-.65:.65);
  disc(k,pivot,0,0,.025,.009,.056,alloy,8);
  disc(k,pivot,0,0,.052,.016,.029,of(SOFT,on?0xc37636:white),10);
}

// Shock-mounted flight couch. The rear service hatch and twin shoulder
// guides are visible from the aisle even with an occupied seat.
export function chair(k,f,trim=brass) {
  C(k,f,0,.065,0,.44,.13,caseBlue);
  C(k,f,0,.32,0,.114,.48,steel);
  C(k,f,0,.19,0,.18,.11,ink);
  C(k,f,0,.45,0,.21,.08,trim);
  C(k,f,0,.124,0,.294,.046,gun);
  sequence(6,i=>{
    const foot=M(radial(f,i,6,.366),0,.136,0,0,-H);
    stud(k,foot,0,0,0,.024);
    stud(k,foot,0,0,.005,.011,ink);
  });
  C(k,f,0,.386,0,.136,.028,gun,0,10);
  pad(k,M(f,0,.516,0,0,-H),0,0,0,.71,.65,.132,of(LEATHER,0x1d2838),.074);
  const back=M(f,0,.98,.323,0,.15);
  pad(k,back,0,0,0,.74,.98,.2,of(PLASTIC,caseBlue),.082);
  k.soft(back,.56,.27,.25,trim,.065,0,0,.53);
  cushion(k,M(back,0,.528,-.111,PI),.46,.197,.082,of(LEATHER,0x1d2838));
  B(k,back,0,.016,.099,.465,.609,.026,black);
  B(k,back,0,.018,.112,.425,.573,.024,gun);
  vent(k,back,0,.144,.127,.322,.16,4);
  B(k,back,0,-.139,.127,.19,.038,.019,trim);
  for(let i=0;i<4;i++) cushion(k,M(back,0,-.302+i*.2,-.104,PI),.55,.189,.09,of(LEATHER,0x516176));
  for(const s of signs) {
    for(const d of signs)stud(k,back,s*.18,d*.24+.018,.13,.014);
    B(k,back,s*.293,.027,.097,.043,.665,.037,steel);
    B(k,back,s*.293,.226,.118,.023,.191,.018,trim);
    cushion(k,M(back,s*.292,0,-.104,PI),.113,.746,.127,of(LEATHER,0x1d2838));
    B(k,back,s*.216,0,-.167,.061,.9,.03,trim);
    B(k,back,s*.216,.246,-.181,.083,.086,.024,gun);
    B(k,back,s*.216,.246,-.193,.063,.029,.016,alloy);
    cushion(k,M(f,s*.165,.587,-.052,0,-H),.319,.534,.086,of(LEATHER,0x516176));
    B(k,f,s*.374,.696,0,.08,.35,.15,steel);
    disc(k,M(f,s*.404,.56,0,s*H),0,0,0,.081,.064,gun,10);
    disc(k,M(f,s*.434,.56,0,s*H),0,0,0,.039,.022,trim,8);
    B(k,f,s*.375,.822,-.065,.124,.04,.47,gun);
    cushion(k,M(f,s*.375,.879,-.065,0,-H),.144,.51,.084,of(LEATHER,0x1d2838));
    B(k,f,s*.38,.924,-.218,.09,.04,.1,trim);
    inset(k,M(f,s*.38,.948,-.218,0,-H),0,0,.002,.048,.013);
  }
  B(k,f,0,.644,-.19,.25,.06,.12,steel);
  B(k,f,0,.666,-.19,.107,.041,.09,gun);
  C(k,f,0,.688,-.19,.034,.023,fire,0,10);
  k.seat(M(f,0,.63,-.06));
  k.solid(M(f,0,.49),.43,.49,.33); k.solid(back,.37,.66,.16);
}
export function consoleDesk(k,f,w,c=cyan,mode=0) {
  block(k,f,0,.5,-.096,w*.72,1,.43,caseBlue);
  B(k,f,0,.075,-.089,w*.74,.144,.48,gun);
  B(k,f,0,.45,.135,w*.52,.7,.066,steel);
  vent(k,f,0,.488,.177,w*.38,.279,6);
  pad(k,M(f,0,.97,0,0,-H),0,0,0,w,.86,.19,white,.076);
  k.solid(M(f,0,.97),w/2,.095,.43);
  const panel=M(f,0,1.376,-.169,0,-.45);
  screen(k,panel,w-.23,.637,mode,c);
  k.solid(panel,(w-.1)/2,.36,.078);
  B(k,panel,0,0,-.139,w*.65,.47,.057,caseBlue);
  B(k,panel,0,-.087,-.183,w*.48,.18,.044,steel);
  B(k,panel,0,.123,-.1805,.27,.031,.033,of(PLASTIC,black));
  inset(k,M(panel,0,.123,-.202,PI),0,0,0,.227,.009,c,.6);
  B(k,f,0,.46,-.331,w*.54,.64,.06,steel);
  B(k,f,0,.57,-.367,w*.37,.27,.048,caseBlue);
  const rear=M(f,0,0,0,PI), lid=M(panel,0,0,0,PI);
  vent(k,rear,0,.302,.366,w*.36,.164,4);
  for(let j=0;j<6;j++)inset(k,rear,(j-2.5)*w*.05,.574,.397,w*.024,.169);
  keys(k,M(f,0,1.09,.252,0,-H),w*.59,c);
  for(const s of signs) {
    for(const d of signs) {
      stud(k,rear,s*w*.237,.49+d*.234,.367,.017,gun);
      stud(k,f,s*w*.227,.46+d*.285,.174,.017,gun);
    }
    const x=s*(w*.5-.099), hinge=M(f,w*s*.264,1.035,-.074,0,0,H);
    C(k,hinge,0,0,0,.079,w*.132,gun,0,10);
    C(k,hinge,0,0,0,.085,.044,alloy,0,10);
    // Offset plugs leave room to tilt the display. Keep the cable bight
    // inside the back edge of the worktop.
    disc(k,lid,s*w*.183,-.09,.209,.052,.04,ink,8);
    const lead=new THREE.QuadraticBezierCurve3(V(s*w*.183,1.204,.31),V(s*w*.18,1.153,.423),V(s*w*.152,1.055,.35));
    k.put(new THREE.TubeGeometry(lead,4,.019,5),rear,s<0?ink:brass);
    B(k,f,x,1.08,.199,.12,.064,.367,caseBlue);
    dial(k,M(f,x,1.1225,.27),s*.63,s<0?caseBlue:0xb75232);
    for(let i=0;i<3;i++) {
      const key=M(f,x,1.112,.068+i*.049,0,-H);
      cover(k,key,0,0,.002,.078,.041,.013,of(PLASTIC,black));
      cover(k,key,0,0,.011,.064,.029,.012,of(PLASTIC,i===1?steel:gun));
    }
  }
  B(k,f,0,.967,.4375,w*.67,.03,.025,of(PLASTIC,black));
  inset(k,f,0,.967,.455,w*.67-.053,.009,c,.57);
}


// Wedge-shaped deck following a drum. Its collision box is tangent to
// the arc at mid-span. Narrow expansion joints keep deck faces separate.
export function deck(k,angle,r,h,width,depth,top,c=caseBlue) {
  const f=k.pol(angle,r,top-h/2), g=new THREE.BoxGeometry(1,h,depth);
  const a=g.attributes.position;
  for(let i=0;i<a.count;i++) a.setX(i,a.getX(i)*(2*(r+a.getZ(i))*Math.tan(width*D/2)-.026));
  g.computeVertexNormals(); k.put(g,f,c);
  k.solid(f,r*Math.tan(width*D/2),h/2,depth/2);
  return f;
}
// Electronics rack with removable cards and latches.
export function rack(k,f,w,h,accent=amber,n=5) {
  block(k,f,0,0,0,w,h,.4,caseBlue);
  const pitch=(h-.16)/n;
  for(const s of signs) {
    const x=s*(w/2-.055);
    cover(k,f,x,0,.237,.065,h-.045,.11,steel);
    inset(k,f,x,0,.298,.031,h-.118);
    cover(k,f,0,s*(h/2-.045),.216,w-.213,.063,.077,gun);
    for(const d of signs)stud(k,f,x,d*(h/2-.063),.304,.019);
  }
  sequence(n,i=>{
    const y=(i+.5-n/2)*pitch, pale=i%3===0, edge=pale?gun:steel;
    cover(k,f,0,y,.229,w-.25,pitch-.035,.095,pale?white:i%3===2?0x435366:ink);
    // One bank of extractors, a vent or socket strip and protected lamps.
    const x=-w*.26;
    cover(k,f,x,y,.28,.126,pitch*.68,.035,pale?ink:gun);
    cover(k,f,x,y,.315,.044,pitch*.52,.054,edge);
    for(const s of signs) {
      B(k,f,x,y+s*pitch*.206,.321,.068,.036,.093,alloy);
      stud(k,f,s*(w*.5-.16),y,.282,.015,edge);
    }
    if(i%3===2) {
      cover(k,f,-w*.026,y,.281,w*.212,pitch*.62,.029,ink);
      for(let j=-1;j<=1;j++)inset(k,f,-w*.026,y+j*pitch*.15,.302,w*.195,.018,alloy);
    } else {
      for(let j=0;j<6;j++)inset(k,f,(j-3.5)*w*.034,y,.282,w*.016,pitch*.48,pale?black:steel);
    }
    inset(k,f,w*.22,y+pitch*.26,.282,w*.116,.016,pale?gun:alloy);
    cover(k,f,w*.22,y,.2835,w*.188,.098,.041,of(PLASTIC,pale?gun:caseBlue));
    lamps(k,f,w*.22,y,.304,3,i%4===3?-1:i%3,i%7?mint:amber);
    if(i%3===1){
      disc(k,f,-w*.16,y,.297,.046,.048,brass,8);
      stud(k,f,-w*.16,y,.328,.031,black);
    }
  });
  if(w>1.3 && n>=2) {
    const x=-w*.16,y=(.5-n/2)*pitch;
    disc(k,f,x,y,.298,.045,.054,gun,8);
    stud(k,f,x,y,.331,.031,brass);
    const path=[[x,y,.318],[x,y+.035,.363],[x-.012,y+pitch*.69,.367],[x,y+pitch,.317]];
    const curve=new THREE.CatmullRomCurve3(path.map(p=>V(...p)));
    k.put(new THREE.TubeGeometry(curve,7,.012,5),f,fire);
  }
  k.rail(M(f,-w*.5+.068,-h*.35,.38,PI),M(f,-w*.5+.068,h*.35,.38,PI),accent);
}
