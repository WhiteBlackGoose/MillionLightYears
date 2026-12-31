// Service hardware. Faces look down +Z, with the mounting surface behind.
// Cache the profiles. A moving assembly uses the very same dies.
import { Matrix4, Matrix3, Vector3, Color, BufferGeometry, Float32BufferAttribute } from 'three';
import { of, METAL, SATIN, SOFT, RUBBER, PLASTIC, GLASSY, CERAMIC } from './surface.js';

const {sin,cos,min,max,PI}=Math, H=PI/2, sides=[-1,1];
const steel=of(METAL,0x93a4b1), bright=of(METAL,0xc0cbd2), gun=of(SATIN,0x475667),
  ink=of(PLASTIC,0x202c38), seal=of(RUBBER,0x0b141e), ivory=of(CERAMIC,0xe2e6df);
const V=(...a)=>new Vector3(...a), offset=(f,x,y,z)=>new Matrix4().makeTranslation(x,y,z).premultiply(f);
const spin=(f,a)=>new Matrix4().makeRotationZ(a).premultiply(f);
const across=f=>new Matrix4().makeRotationY(H).premultiply(f);
const up=f=>new Matrix4().makeRotationX(-H).premultiply(f);
const dies=new Map(), tint=new Color(), normal=new Matrix3(), p=V(), n=V();
// Negative finishes are interchangeable inserts. The optic (-1) carries the original glow.
function stamp(k,f,id,make,w,h,d,c,glow=0,trim,base) {
  let a=dies.get(id);
  if(!a){ const mesh=new Die(); make(mesh); a=new Float32Array(mesh.a); dies.set(id,a); }
  const m=f.clone().scale(V(w,h,d)), b=k.bin;
  normal.getNormalMatrix(m);
  let last,e;
  for(let i=0;i<a.length;i+=7){
    const t=a[i+6];
    if(t!==last){last=t;tint.set(t===-1?c:t===-2?trim:t===-3?base:t);e=t===-1?glow:0;}
    p.fromArray(a,i).applyMatrix4(m);
    n.fromArray(a,i+3).applyNormalMatrix(normal);
    b.corner(p,n,tint,e,0,0,0);
  }
}
class Die {
  a=[];
  tri(c,a,b,d){
    if(a.length===3){
      const N=V(...b).sub(V(...a)).cross(V(...d).sub(V(...a))).normalize().toArray();
      this.a.push(...a,...N,c,...b,...N,c,...d,...N,c);
    }else this.a.push(...a,c,...b,c,...d,c);
  }
  band(c,A,B){
    for(let i=0;i<A.length;i++){
      const j=(i+1)%A.length;
      this.tri(c,A[i],A[j],B[i]);this.tri(c,B[i],A[j],B[j]);
    }
  }
  lid(c,A,back=false){
    const P=A.map(q=>q.slice(0,3));
    if(back)P.reverse();
    for(let i=2;i<P.length;i++)this.tri(c,P[0],P[i-1],P[i]);
  }
  // [radius, height, finish of preceding run]. Keep a crisp break at each land.
  turn(N,section,x=0,y=0){
    for(let i=1;i<section.length;i++){
      const [r,z]=section[i-1],[R,Z,c]=section[i];
      const loop=(radius,height)=>Array.from({length:N},(_,j)=>{
        const u=cos(j*2*PI/N),v=sin(j*2*PI/N);
        return [x+radius*u,y+radius*v,height,u*(Z-z),v*(Z-z),r-R];
      });
      const A=loop(r,z),B=loop(R,Z);
      if(!R&&z!==Z){
        for(let j=0;j<N;j++)this.tri(c,A[j],A[(j+1)%N],[x,y,Z,0,0,1]);
      }else if(!R||!r)this.lid(c,R?B:A,!!R);
      else this.band(c,A,B);
    }
  }
  // Rounded rectangles. A returned contour can run back down into a finger cup.
  press(x,y,w,h,r,profile,front,back,steps=1){
    let A;
    for(const [q,z,c] of profile){
      const B=[];
      for(let j=0;j<4;j++)for(let i=0;i<=steps;i++){
        const a=H*(j+i/steps), radius=max(r-q,r*.42);
        B.push([x+(j===0||j===3?1:-1)*(w/2-q-radius)+radius*cos(a),
          y+(j<2?1:-1)*(h/2-q-radius)+radius*sin(a),z]);
      }
      if(A)this.band(c,A,B);else if(back!==undefined)this.lid(back,B,true);
      A=B;
    }
    if(front!==undefined)this.lid(front,A);
  }
  bolt(x,y,z,r){
    this.turn(6,[[r,z],[r*.79,z+r*.32,bright],[r*.4,z+r*.32,steel],[0,z+r*.32,seal]],x,y);
  }
}
export function casting(k,f,w,h,d,c,closed=false){
  const r=min(w,h)*.21,b=min(r*.61,d*.25);
  stamp(k,f,'cast'+[w,h,d,closed],g=>{
    const lip=[[0,-d/2],[0,d/2-b,-1],[b,d/2,-1]];
    if(closed){lip[0][1]+=b;lip.unshift([b,-d/2]);lip[1][2]=-1;}
    g.press(0,0,w,h,r,lip,-1,closed?-1:undefined,2);
  },1,1,1,of(SATIN,c));
}

// Controls
export function push(k,f,r,d,c,e=0){
  if(e)return stamp(k,f,'lit push',g=>{
    g.turn(16,[[0,-.496],[.87,-.496,-1],[.87,-.423,-1],[1,-.422,gun],[1,-.326,steel],
      [.95,-.26,bright],[.84,-.26,-1],[.804,-.307,seal],[.79,-.307,seal],
      [.79,.369,-1],[.74,.473,-1],[.628,.5,-1],[.381,.425,-1],[0,.425,-1]]);
  },r,r,d,c,e);
  stamp(k,f,'push',g=>{
    g.turn(14,[[1,-.5],[1,-.13,ink],[.96,-.065,steel],[.91,-.065,bright],
      [.88,-.14,gun],[.84,-.14,seal],[.82,-.09,-1],[.75,-.09,-1],
      [.73,-.18,seal],[.695,-.18,seal],[.695,.39,-2],[.65,.48,-2],
      [.55,.5,-2],[.32,.432,-2],[0,.432,-2]]);
  },r,r,d,of(GLASSY,c),0,of(PLASTIC,c));
}
export function key(k,f,w,h,d,c,e=0,bezel=ink){
  const a=min(w,h);
  stamp(k,f,'key'+[w,h,!!e],g=>{
    g.press(0,0,w,h,a*.246,[[0,-.5],[.025*a,-.09,-2],[.092*a,-.09,seal],
      [a*.105,.344,-1],[a*.161,.5,-1]],-1,e?-1:undefined);
  },1,1,d,e?c:of(SOFT,c),e,bezel);
}
// Keys in a bank share the bezel. The small pip sits proud of the crown.
export function keyBlock(k,f,w,c,compact=false){
  const N=compact?4:Math.floor(w/.087), h=compact?.21:.23;
  if(!compact)carrier(k,offset(f,0,0,-.037),w*.908,h*.85,.034);
  casting(k,offset(f,0,0,-.006),w,h,compact?.036:.038,gun);
  casting(k,offset(f,0,0,.014),w-.018,h-.022,.022,seal);
  for(let i=0;i<N;i++)for(let j=0;j<2;j++){
    const x=(i+.5-N/2)*(compact?.072:.087),y=(j-.5)*(compact?.08:.09);
    if(compact)key(k,offset(f,x,y,.04),.06,.058,.035,i===3?c:j?0xe7e2d5:0x9caab5,i===3?.9:0,gun);
    else{
      const lit=(i+j*3)%9===0, pale=i%4===3;
      stamp(k,offset(f,x,y,.024),'keyboard'+lit,g=>{
        g.press(0,0,.074,.069,.012,[[0,0],[.004,.005,gun],[.008,.021,-2]],-2);
        g.press(0,.011,lit?.018:.026,.007,.003,[[0,.022]],-1);
      },1,1,1,lit?(j?0xffaa43:c):pale?gun:ivory,lit?.69:0,of(SOFT,lit?0x273546:pale?0xb7c3ca:0x546578));
    }
  }
}
export function knob(k,f,r,d,c,angle=0,scale=false){
  stamp(k,spin(f,angle),'knob'+scale,g=>{
    g.turn(12,[[1,-.5],[1,-.205,ink],[.95,-.16,steel],[.8,-.16,gun],[.77,-.195,seal],
      [.72,-.195,seal],[.72,.354,-2],[.688,.411,-2],[.59,.437,-3],[0,.437,-3]]);
    const teeth=z=>Array.from({length:24},(_,i)=>{
      const a=i*PI/12,r=i%2?.752:.84;return [r*cos(a),r*sin(a),z];
    });
    const shoulder=z=>Array.from({length:24},(_,i)=>[.72*cos(i*PI/12),.72*sin(i*PI/12),z]);
    g.band(-2,shoulder(-.124),teeth(-.067));g.band(-2,teeth(-.067),teeth(.275));g.band(-2,teeth(.275),shoulder(.32));
    g.press(0,.302,.143,.57,.052,[[0,scale?.308:.435],[.015,.5,-1]],-1,scale?-1:undefined);
    if(scale)for(let i=-3;i<=3;i++){
      const a=i*.63;g.press(.875*sin(a),.875*cos(a),.065,.068,.025,[[0,-.149]],ivory);
    }
  },r,r,d,scale?0xe7e2d5:ivory,scale?.6:0,of(SOFT,scale?c:0x455362),of(PLASTIC,scale?0x8094a6:c));
}
export function toggle(k,f,angle,c,r=.03){
  stamp(k,f,'bat socket',g=>g.turn(10,[[1,-.7],[1,-.17,steel],[.85,0,bright],[.56,0,gun],[0,0,seal]]),r,r,r);
  const a=new Matrix4().makeRotationX(angle).premultiply(f);
  stamp(k,a,'bat',g=>g.turn(10,[[.28,-.3],[.31,1.18,steel],[.49,1.26,gun],
    [.54,1.39,-1],[.51,2.02,-1],[.42,2.17,-1],[0,2.17,-1]]),r,r,r,of(SOFT,c));
}
export function guarded(k,f,on){
  casting(k,offset(f,0,0,.006),.119,.162,.024,0x273546);
  toggle(k,offset(f,0,0,.032),on?-.65:.65,on?0xc37636:ivory);
  // Open centre guard, pivot pin captured between the cheeks.
  for(const s of sides)casting(k,offset(f,s*.049,0,.046),.013,.141,.075,gun);
  stamp(k,across(offset(f,0,.065,.077)),'pin',g=>g.turn(8,[[0,-.057],[.009,-.057,steel],
    [.009,-.034,steel],[.011,-.034,ink],[.011,.034,ink],[.009,.034,steel],[.009,.057,steel],[0,.057,steel]]),1,1,1);
  const cover=new Matrix4().makeRotationX(-.137).premultiply(offset(f,0,.065,.077));
  for(const s of sides)casting(k,offset(cover,s*.034,-.062,0),.012,.125,.012,0xbb6638,true);
  casting(k,offset(cover,0,-.128,0),.08,.015,.014,0xd58443,true);
}
export function slider(k,f,w,h,d,c){
  stamp(k,f,'slide',g=>{
    g.press(0,0,1,1,.145,[[0,-.5],[.04,-.11,gun],[.13,-.11,steel],[.19,-.23,ink]],seal);
    g.press(0,.07,.73,.42,.092,[[0,-.24],[0,.37,-1],[.055,.5,-1]],-1);
    for(let i=-1;i<=1;i++)g.press(0,.07+.08*i,.52,.027,.01,[[0,.518]],ink);
  },w,h,d,of(SOFT,c));
}

// Pulls and releases
export function recess(k,f,w,h,d,c,edge=gun){
  stamp(k,f,'cup'+[w,h],g=>{
    g.press(0,0,w,h,h*.218,[[0,-.5],[.045*h,.171,steel],
      [.132*h,.171,-2],[.175*h,-.16,ink]],seal);
    g.press(0,h*.192,w-.14*h,h*.328,h*.097,[[0,.087],[.04*h,.5,-1]],-1,ink);
    for(const s of sides)g.lid(bright,hex((w*.5-.093*h)*s,-h*.23,.185,h*.038));
  },1,1,d,of(SATIN,c),0,edge);
}
export function latch(k,f,w,h,d,c,edge=steel){
  stamp(k,f,'latch',g=>{
    g.press(0,0,1,1,.119,[[0,-.5],[.025,-.03,gun],[.09,-.03,seal]],seal);
    g.press(0,-.054,.604,.61,.112,[[0,-.06],[.031,.312,-2],[.068,.398,-2]],-2);
    g.press(0,.151,.48,.12,.038,[[0,.344],[.023,.479,-1]],-1);
    g.lid(steel,hex(0,-.226,.414,.061));
  },w,h,d,of(PLASTIC,c),0,edge);
}
export function lever(k,f,w,h,d,c){
  // Pivot above a tapered paddle with a replaceable finger pad.
  const R=min(w*.49,h*.24);
  stamp(k,f,'lever'+[w,h],g=>{
    g.turn(12,[[R,-.5],[R,.188,gun],[R*.83,.252,steel],[0,.252,ink]],0,h*.5-R);
    g.press(0,-.025*h,w*.58,h*.813,R*.36,[[0,-.43],[0,.27,gun],[w*.044,.372,steel]],steel);
    g.press(0,-.295*h,w*.78,h*.404,R*.49,[[0,-.17],[.014*w,.408,-1],[.063*w,.5,-1]],-1,undefined,2);
    g.bolt(0,h*.5-R,.366,R*.38);
  },1,1,d,of(SOFT,c));
}
// Axis Y. The bright ferrules retain the overmould.
export function grip(k,f,r,length,c,depth=r){
  stamp(k,up(f),'sleeve',g=>{
    const cut=[[0,-.5],[.76,-.5,gun],[.95,-.47,steel],[.94,-.422,gun],[.86,-.406,seal],
      [1,-.355,-1],[1,-.256,-1],[.946,-.235,seal],[1,-.216,-1],[1,.216,-1],[.946,.235,seal],
      [1,.256,-1],[1,.355,-1],[.86,.406,-1],[.94,.422,seal],[.95,.47,gun],[.76,.5,steel],[0,.5,gun]];
    g.turn(8,cut);
  },r,depth,length,of(SOFT,c));
}
// Sweep a circular section from foot to foot. z=0 is the grip centre.
function bend(g,w,r,depth,N,steps){
  const bend=min(depth*.51,.047,w*.18), end=w/2-r;
  let A;
  function loop(x,z,a,c){
    const B=Array.from({length:N},(_,i)=>{
      const u=cos(i*PI*2/N),v=sin(i*PI*2/N),dx=u*cos(a),dz=-u*sin(a);
      return [x+r*dx,r*v,z+r*dz,dx,v,dz];
    });
    if(A)g.band(c,A,B);A=B;
  }
  loop(-end,-depth*.88,0);
  for(let i=0;i<=steps;i++){
    const a=H*i/steps;loop(-end+bend*(1-cos(a)),bend*(sin(a)-1),a,i?-1:steel);
  }
  for(let i=steps;i>=0;i--){
    const a=H*i/steps;loop(end-bend*(1-cos(a)),bend*(sin(a)-1),PI-a,-1);
  }
  loop(end,-depth*.88,PI,steel);
}
export function bow(k,f,w,h,d,c){
  const r=min(h*.41,d*.246);
  stamp(k,offset(f,0,0,d/2-r),'bow'+[w,h,d],g=>{
    bend(g,w,r,d-r,8,2);
    for(const s of sides){
      const x=s*(w/2-r);
      g.press(x,0,r*2.51,h,min(r*.83,h*.23),[[0,r-d],[r*.24,(r-d)*.713,steel]],gun);
    }
  },1,1,1,of(SOFT,c));
}
function hex(x,y,z,r){
  return Array.from({length:6},(_,i)=>[x+r*cos(i*PI/3),y+r*sin(i*PI/3),z]);
}
function bracket(k,f,end,depth,bevel){
  stamp(k,f,'foot'+[end,depth,bevel],g=>{
    if(end){
      g.press(0,0,.053,.059,.014,[[0,-depth],[.005,.022-depth,gun]],steel);
      g.turn(6,[[.023,.021-depth],[.0185,.034-depth,bright]]);
    }else{
      // One tapered web and a wraparound spring clamp.
      const web=(z,x,y)=>[[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
      g.band(gun,web(-depth,.023,.032),web(-.015,.014,.013));
      const loop=(x,r)=>hex(0,0,x,r).map(([y,z])=>[x,y,z,0,y,z]);
      const A=loop(-.021,.025),B=loop(.021,.025);
      g.band(gun,loop(-.025,.018),A);g.band(steel,A,B);g.band(gun,B,loop(.025,.018));
    }
    // Seat the bottom of the casting on the diagonal tunnel liner.
    if(bevel)for(let i=2;i<g.a.length;i+=7)if(g.a[i]===-depth)g.a[i]-=.012+g.a[i-1];
    if(end)for(const s of sides)g.turn(6,[[.004,.021-depth],[.003,.024-depth,bright],[0,.024-depth,seal]],0,s*.021);
  },1,1,1);
}
// A folded carrier bridges gaps between separated mounting points.
export function carrier(k,f,w,h,d){
  stamp(k,f,'carrier',g=>channel(g,1,[[.5,-.5,gun],[.5,.28,steel],[.41,.5,gun],
    [-.41,.5,steel],[-.5,.28,gun],[-.5,-.5,ink]],ink),w,h,d);
}
export function rail(k,f,w,c,reach=.11,bevel=false){
  if(reach>.11)carrier(k,offset(f,0,0,-(reach+.099)/2),w+.055,.067,reach-.099);
  const count=max(2,Math.round(w/.9)+1),depth=min(reach,.11)-(bevel?.012:0);
  stamp(k,f,'rail'+[w,depth],g=>bend(g,w+.038,.019,depth,8,2),1,1,1,of(SATIN,c));
  for(let i=0;i<count;i++)bracket(k,offset(f,w*(i/(count-1)-.5),0,0),!i||i===count-1,depth,bevel);
}
// Closed crossbar for rungs and the tops of guard rails.
export function rung(k,f,w,h,d,c){
  stamp(k,across(f),'rung',g=>g.turn(8,[[0,-.5],[.87,-.5,gun],[1,-.482,steel],
    [.946,-.427,gun],[.946,.427,-1],[1,.482,gun],[.87,.5,steel],[0,.5,gun]]),d/2,h/2,w,of(SATIN,c));
}

// Optics
export function indicator(k,f,r,d,c,e=0){
  if(r<.012)return stamp(k,f,'micro',g=>g.turn(8,[[1.11,-.5],[.92,.06,steel],
    [.744,.323,-1],[0,.45,-1]]),r*1.41,r*.72,d,e?c:of(GLASSY,c),e);
  stamp(k,f,'pilot',g=>g.turn(12,[[0,-.5],[1.005,-.5,-1],[1.005,-.418,-1],[1.09,-.399,gun],[1.09,-.331,bright],
    [1.01,-.302,steel],[.978,-.322,seal],[.959,.152,-1],[.86,.34,-1],[.63,.454,-1],[0,.5,-1]]),
    r,r,d,e?c:of(GLASSY,c),e);
}
// Banks of 20 mm telltales share the backing and use spun, flush bezels.
export function pilots(k,f,n,lit,c){
  stamp(k,f,'bank'+n,g=>g.press(0,0,n*.038+.014,.039,.009,[[0,-.004],[.002,.01,ink]],ink),1,1,1);
  for(let i=0;i<n;i++)stamp(k,offset(f,(i+.5-n/2)*.038,0,.01),'pip',g=>{
    g.turn(6,[[.013,-.0003],[.0103,.0013,steel],[.008,.0038,-1],[0,.0045,-1]]);
  },1,1,1,i===lit?c:of(GLASSY,0x354352),i===lit?.88:0);
}
export function downlight(k,f,r,d,c,e){
  stamp(k,f,'cup light',g=>g.turn(26,[[0,-.5],[1.046,-.5,-1],[1.046,-.36,-1],[1.073,-.33,gun],[1.073,.144,gun],[1.03,.236,steel],
    [1.007,.236,bright],[.978,-.27,steel],[.953,-.27,seal],[.944,.239,-1],
    [.823,.357,-1],[.614,.453,-1],[.311,.49,-1],[0,.5,-1]]),r,r,d,c,e);
}
export function spotLamp(k,f,r,d,c,e,body=ink){
  stamp(k,f,'spot',g=>{
    const cut=[[0,-.5],[.55,-.5,gun],[.63,-.43,-2]];
    for(let i=0;i<3;i++){
      const z=-.41+i*.09;
      cut.push([.823,z,gun],[.823,z+.036,-2],[.63,z+.036,ink]);
    }
    cut.push([.63,-.147,gun],[.94,.027,-2],[.96,.29,-2],[.917,.346,steel],
      [.811,.346,gun],[.748,.241,bright],[.725,.241,seal],[.722,.438,-1],[.584,.491,-1],[0,.5,-1]);
    g.turn(14,cut);
    g.turn(14,[[0,.229],[.722,.229,-1],[.722,.241,-1]]);
    g.press(0,0,2.24,.294,.092,[[0,-.477],[.027,-.386,steel]],gun,gun);
    for(const s of sides)g.press(s*1.043,0,.157,.293,.051,[[0,-.474],[.018,.205,gun]],bright);
  },r,r,d,c,e,of(SATIN,body));
  for(const s of sides)stamp(k,across(offset(f,s*r,0,d*.111)).multiply(new Matrix4().makeRotationY(s<0?PI:0)),'pivot',g=>{
    g.turn(10,[[.166,-.089],[.166,.117,gun],[.119,.141,bright],[0,.141,steel]]);
  },r,r,r);
}
// Extrusion along X. Each pair is a point in the YZ section.
function channel(g,l,section,ends){
  const at=x=>section.map(([y,z])=>[x,y,z]),A=at(-l/2),B=at(l/2);
  for(let i=0;i<A.length;i++){
    const j=(i+1)%A.length,c=section[i][2];
    g.tri(c,A[i],A[j],B[i]);g.tri(c,B[i],A[j],B[j]);
  }
  if(ends!==undefined){g.lid(ends,A,true);g.lid(ends,B);}
}
export function strip(k,f,w,h,d,c,e,edge=.035){
  const a=w/2-edge,b=h*.5;
  stamp(k,f,'channel'+[w,h,d,edge],g=>{
    channel(g,2*a,[[b,-.5,gun],[b,.14,steel],[.78*b,.3,ink],[.51*b,.3,gun],[.46*b,.105,seal],
      [-.46*b,.105,gun],[-.51*b,.3,ink],[-.78*b,.3,steel],[-b,.14,gun],[-b,-.5,ink]]);
    channel(g,2*a,[[b*.34,.097,seal],[b*.28,.39,-1],[0,.425,-1],[-b*.28,.39,seal],[-b*.34,.097,seal]]);
    for(const s of sides)g.press(s*(a+edge*.43),0,edge*1.14,h,min(edge,h)*.234,[[0,-.53],[min(h,edge)*.087,.5,steel]],gun,ink);
  },1,1,d,c,e);
}
export function bar(k,f,w,h,d,c,e){
  // Lengthwise prismatic flutes in an opal extrusion, captured at both ends.
  const cap=min(w*.031,h*.28,.033),a=w*.5-cap,b=h*.5;
  stamp(k,f,'bar'+[w,h,d],g=>{
    const section=[[b,-.49,gun],[b,-.456,bright],[b*.98,-.438,-1],[b*.982,.39,-1],[b*.946,.463,-1]];
    const count=h>.105?6:3;
    for(let j=1;j<=count*2;j++)section.push([b*.946*(1-j/count),j%2?.463+min(.042,h/d*.038):.463,-1]);
    section.push([-b*.982,.39,-1],[-b*.98,-.438,bright],[-b,-.456,gun],[-b,-.49,-1]);
    channel(g,2*a,section);
    for(const s of sides){
      const x=s*(a+cap*.43);
      g.press(x,0,cap*1.14,h*1.043,cap*.23,[[0,-.5],[cap*.071,.52,steel]],w<6*h?-1:gun,w<6*h?-1:ink);
      if(h>.06)g.lid(bright,hex(x,0,.535,cap*.222));
    }
  },1,1,d,e?c:of(GLASSY,c),e);
}
// The moving guide pips have a single additive material.
export function pip(k,f,w,h,d){
  stamp(k,f,'pip lens',g=>g.press(0,0,1,1,.21,[[.088,-.5],[0,-.28,ivory],[0,.28,ivory],[.088,.5,ivory]],ivory,ivory),w,h,d);
}
export function guideLens(){
  const g=new Die();
  g.press(0,0,1,1,.21,[[.088,-.5],[0,-.28,0],[0,.28,0],[.088,.5,0]],0,0,2);
  return geometry(g);
}
function geometry(g){
  const a=g.a.filter((_,i)=>i%7<3);
  const geo=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(a,3));
  geo.computeVertexNormals();return geo;
}
export function boot(k,f){
  stamp(k,up(f),'gaiter',g=>g.turn(12,[[.11,-.014],[.11,.043,seal],[.119,.061,gun],
    [.09,.079,seal],[.115,.096,gun],[.085,.114,seal],[.111,.132,gun],[.067,.151,seal],[.051,.15,gun]]),1,1,1);
}
export function examLamp(k,f,c,lens,e){
  stamp(k,f,'exam',g=>{
    g.turn(20,[[0,-.18],[.16,-.18,gun],[.364,-.13,-2],[.454,-.046,-2],[.454,.106,-2],
      [.433,.137,steel],[0,.137,ink]]);
    for(let i=0;i<6;i++)g.turn(9,[[0,.11],[.112,.11,-1],[.112,.139,-1],[.125,.141,bright],[.111,.147,gun],
      [.106,.182,-1],[0,.19,-1]],.267*cos(i*PI/3),.267*sin(i*PI/3));
  },1,1,1,lens,e,of(SATIN,c));
}

// The live material follows the pressure cycle.
export function beaconLens(){
  const g=new Die();
  g.turn(16,[[0,-.012],[.074,-.012,0],[.074,.026,0],[.066,.046,0],[.049,.064,0],[.026,.073,0],[0,.075,0]]);
  return geometry(g);
}
// Side-emitting band captured between two drums.
export function belt(k,f,r,d,c,e){
  stamp(k,up(f),'belt',g=>g.turn(40,[[0,-.5],[.985,-.5,-1],[1,-.38,steel],
    [1,.38,-1],[.985,.5,steel],[0,.5,-1]]),r,r,d,c,e);
}
export function signalTube(k,f,r,d,c,e){
  stamp(k,f,'light pipe',g=>{
    g.turn(14,[[0,-.5],[.64,-.495,-1],[.96,-.48,-1],[1,-.474,bright],[.97,-.46,gun],
      [.97,.46,-1],[1,.474,gun],[.96,.48,bright],[.64,.495,-1],[0,.5,-1]]);
  },r,r,d,c,e);
}

// One casting for all 672 optical cells. The instance supplies the hue.
export function memoryLens(){
  const g=new Die();
  g.press(0,0,.111,.081,.01,[[0,-.0165],[.003,.012,.078]],.048);
  for(const s of sides)for(let i=0;i<4;i++){
    const x=(i-1.5)*.024,y=s*.014;
    const edge=hex(0,0,.0118,1).map(([a,b,z])=>[x+a*.01,y+b*.0104,z]);
    for(let j=0;j<6;j++)g.tri(j<3?1:.66,edge[j],edge[(j+1)%6],[x,y,.0165]);
  }
  const geo=geometry(g),rgb=[];
  for(let i=6;i<g.a.length;i+=7)rgb.push(g.a[i],g.a[i],g.a[i]);
  geo.setAttribute('color',new Float32BufferAttribute(rgb,3));
  return geo;
}
// Stairs
// A round rod along X, smooth to the light, with its ends rounded off.
function rod(g,x0,x1,y,z,r,c,N=20,soft=0){
  const loop=(x,q,out)=>Array.from({length:N},(_,i)=>{const a=i*2*PI/N,u=cos(a),v=sin(a);return [x,y+q*u,z+q*v,out,u,v];});
  const runs=soft?[[x0,r*.2,-2],[x0+soft*.3,r*.7,-1],[x0+soft,r,0],[x1-soft,r,0],[x1-soft*.3,r*.7,1],[x1,r*.2,2]]:[[x0,r,0],[x1,r,0]];
  let A;for(const [x,q,o] of runs){const B=loop(x,q,o);if(A)g.band(c,A,B);else g.lid(c,B,true);A=B;}
  g.lid(c,A);
}
// One step: a folded pan on two cheek plates, its light tube in the hollow of the nosing. f: middle of the tread's upper side,
// X along it, +Z where one comes from. drop: down to the floor; rise: what of it is seen; fan: how much deeper it gets a metre along X.
export function stair(k,f,w,d,drop,rise,c,lamp,glow,fan=0){
  stamp(k,f,'stair'+[w,d,drop,fan],g=>{
    const F=d/2+.012,B=-d/2,L=w-.05,cy=-.034,cz=F-.011,R=.0155,skin=[[0,B,gun]];
    skin.push([0,F-.016,steel]);
    for(let i=1;i<=6;i++)skin.push([-.014+.014*cos(i*H/6),F-.014+.014*sin(i*H/6),steel]);
    skin.push([-.0195,F,gun]);
    for(let i=0;i<=10;i++){const a=.42-i*PI/10;skin.push([cy+R*cos(a),cz+R*sin(a),bright]);}
    skin.push([-.052,F-.03,gun],[-.052,B,gun]);
    channel(g,L,skin,gun);
    // The tube, its sockets and clips.
    const e=L/2-.03;
    rod(g,-e,e,cy,cz,.007,-1,20,.006);
    for(const s of sides)rod(g,min(s*(e-.012),s*(e+.016)),max(s*(e-.012),s*(e+.016)),cy,cz,.0095,bright,16);
    const n=max(2,Math.round(w/.5));
    for(let i=1;i<n;i++)rod(g,-e+2*e*i/n-.005,-e+2*e*i/n+.005,cy,cz,.0083,steel,16);
    // Non-slip insert: rows of small lenses in a dark tray.
    const iw=L-.1,id=d-.105,mid=-.012,N=Math.round(iw/.062);
    const flat=(x,z,a,b,h,q,c,m)=>{const P=(u,v,y)=>[[x+u,y,z-v],[x-u,y,z-v],[x-u,y,z+v],[x+u,y,z+v]],A=P(a,b,h-q),T=P(a-m,b-m,h);g.band(c,A,T);g.lid(c,T);};
    flat(0,mid,iw/2,id/2,.0025,.0025,ink,.003);
    for(let j=0;j<4;j++)for(let i=0;i<N-(j&1);i++)flat((i-(N-1-(j&1))/2)*iw/N,mid+(j-1.5)*id/4.3,.02,.0065,.0065,.004,gun,.004);
    for(const s of sides)for(const z of [B+.03,F-.045])screw(g,s*(L/2-.026),z);
    // Riser, set back under the pan, in plates with a seam between.
    const back=F-.05,h=drop-.054,m=max(1,Math.round(w/.85)),q=(L-.02)/m;
    g.press(0,-.052-h/2,L-.012,h,.004,[[0,B+.004],[0,back-.012,ink]],ink,ink);
    for(let i=0;i<m;i++)g.press((i+.5-m/2)*q,-.056-(rise-.066)/2,q-.007,rise-.066,.012,[[0,back-.012],[0,back-.004,-3],[.004,back,steel]],-3,undefined,3);
    // Cheeks: plate with bevelled edges and a rimmed opening.
    for(const s of sides){
      const x=s*(w/2-.011),P=(y0,y1,z0,z1,x)=>[[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]],a=P(-drop,.004,B,F-.022,x-s*.011),b=P(-drop,.004,B,F-.022,x+s*.007),t=P(-drop+.004,0,B+.004,F-.026,x+s*.011),i=P(-drop,.004,B,F-.022,x-s*.011);
      const go=(c,A,B)=>s>0?g.band(c,A.slice().reverse(),B.slice().reverse()):g.band(c,A,B),cap=(c,A)=>g.lid(c,A,s>0);
      go(-3,a,b);go(steel,b,t);cap(-3,t);g.lid(-3,i,s<0);
      const r=min(.043,rise*.26),y=-.058-r*1.15,z=(B+F)/2-.018,ring=(q,o)=>Array.from({length:28},(_,j)=>{const a=j*2*PI/28;return [x+s*o,y+q*cos(a),z+q*sin(a)];});
      const bands=[[ring(r*1.22,.0111),ring(r*1.16,.0145)],[ring(r*1.16,.0145),ring(r,.0145)],[ring(r,.0145),ring(r*.94,.0113)]];
      for(const [A,T] of bands)s>0?g.band(steel,A.reverse(),T.reverse()):g.band(steel,A,T);
      g.lid(seal,ring(r*.95,.0114),s>0);
    }
    if(fan)for(let i=0;i<g.a.length;i+=7)g.a[i+2]*=1+fan*g.a[i];
  },1,1,1,lamp,glow,undefined,of(SATIN,c));
}
function screw(g,x,z){
  const ring=(r,y)=>Array.from({length:14},(_,i)=>{const a=-i*2*PI/14;return [x+r*cos(a),y,z+r*sin(a)];});
  const A=ring(.0085,.0002),B=ring(.007,.002);
  g.band(bright,A,B);g.lid(steel,B);g.lid(seal,ring(.0033,.0022).filter((_,i)=>i%2===0));
}
