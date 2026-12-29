import * as T from 'three';
import { SCALE, LEGS } from '../plan.js';
import { V, Yard, fleet, both, tau, W, P, S, D, K, O, G, C, I, TILE, METAL, LAMP } from './yard.js';

// Keep the kinematics and terrain solver in ship units. The four pieces
// of hardware are modelled in metres along +Y and fitted to the +Z joint.
const length=2.3, lean=.62, depth=.163, radius=35;
const station=LEGS/SCALE-length*Math.cos(lean)-depth;
const Y=V(0,1,0),Z=V(0,0,1), up=V(0,0,-1);
function hardpoint(f,a) {
  // A pair of forked beams connects the trunnion to the engine raft.
  for(const s of both) {
    f.rod(D,V(s*4.48,0,-.8),V(s*6.4,-3.3,-24.3),1.96,2.4,8);
    const point=V(s*7.7,13.21,-13.21);
    f.rod(P,V(s*4.23,1,.41),point,1.53,1.21,8,0);
    f.ball(D,point.x,point.y,point.z,1.74,1.74,10);
    f.rod(P,point,V(s*5.44,6.12,-24.19),1.27,1.44,8,0);
    f.rod(S,V(s*6.9,-8,-14.53),V(s*4.2,-7.11,-23.48),1.11,1.44,8);
    if(Math.sin(a)<0) f.rod(D,point,V(0,10.43,-12.1),1.26);
    f.rod(S,V(s*4.15,0,-.87),V(s*6.9,-8,-14.53),1.44,.95,8);
    f.rod(O,V(s*4.32,2.86,-1.38),V(s*4.65,4.07,-2.62),1.73,1.73,8,0);
    const bearing=f.at(V(s*4.67,0,0),0,0,-s*Math.PI/2);
    bearing.cyl(D,0,1.71,3.8,3.8,16);
    bearing.cyl(S,.88,.81,3.19,3.19,16,METAL);
    bearing.cyl(G,1.38,.42,2.1,2.1,16,METAL);
    bearing.cyl(K,1.67,.31,1.51,1.51,12);
    for(let i=0;i<8;i++) bearing.rad(tau*i/8,2.71,1.37).cyl(K,0,.26,.25,.25,6);
  }
  f.rod(K,V(-4.77,0,0),V(4.77,0,0),2.87,2.87,16);
  f.plate(W,0,3.03,-1.38,8.48,4.07,5.63,.98,TILE,.51);
  f.box(O,0,3.29,1.56,6.52,1.43,.57);
  f.box(K,0,3.29,1.84,4.26,.79,.41);
  f.box(I,0,3.32,2.09,3.11,.25,.14,LAMP);
}
function upper() {
  const b=new Yard();
  b.cyl(D,15.2,29.8,3.11,2.51,16,METAL);
  for(const y of [5,8,24,29.3]) b.cyl(y===8?O:S,y,1.25,3.42,3.42,16);
  for(let i=0;i<4;i++) {
    const f=b.rad(i*tau/4);
    f.plate(i===0?P:W,0,15.68,2.79,4.26,20.72,1.36,.74,TILE,.24);
    f.box(K,0,17.41,3.52,2.39,11.44,.43);
    for(let j=0;j<6;j++) f.box(j?S:O,0,13+j*1.6,3.82,1.92,.79,.23,METAL);
    f.rod(C,V(2.33,4.9,2.39),V(2.33,29.37,2.39),.28);
    f.box(G,0,9.11,3.57,3.68,1.14,.36);
  }
  for(const s of both) {
    b.rod(S,V(0,4,s*3.94),V(0,36,s*2.52),.83,.56,10);
    b.pipe(K,[V(-1.41,1.73,s*2.72),V(-3.71,5,s*3.45),V(-3.94,15,s*3.17),V(-2.87,25,s*3.11),V(-1.42,28,s*2.21)],.24);
  }
  return b;
}
function middle() {
  const b=new Yard();
  b.cyl(S,26,41,2.36,2.01,14,METAL);
  b.cyl(K,45.68,2.26,2.48,2.48,14);
  b.cyl(G,44.61,.74,2.56,2.56,14,METAL);
  b.cyl(O,46.13,.53,2.56,2.56,14);
  for(const s of both) b.rod(P,V(0,26,s*2.97),V(0,46,s*2.12),.46,.33,8);
  return b;
}
function lower() {
  const b=new Yard();
  b.cyl(P,40,47,1.71,1.71,16,METAL);
  b.cyl(D,60,6.33,2.63,1.91,12);
  for(const s of both) {
    const knee=V(4.45,51.58,s*1.28);
    for(const y of [45,59]) b.rod(S,V(1.38,y,s*1.21),knee,.47);
    b.rod(S,V(0,41,s*2.34),V(0,60,s*1.74),.38);
  }
  b.rod(O,V(4.45,51.58,-1.91),V(4.45,51.58,1.91),.81);
  b.rod(K,V(0,64.22,-3.3),V(0,64.22,3.3),1.98,1.98,14);
  return b;
}
function shoe() {
  const b=new Yard(), end=depth*SCALE;
  b.cyl(D,1.84,2.64,2.5,6.56,14);
  b.cyl(O,3.03,.86,6.43,6.88,14);
  b.cyl(K,3.86,.86,6.94,6.73,14);
  for(let i=0;i<14;i++) {
    const f=b.rad((i+.5)*tau/14);
    f.rod(P,V(0,.84,2.02),V(0,2.95,6.38),.53,.39);
    f.box(S,0,(4.21+end)/2,4.57,1.12,end-4.21,3.68,METAL);
    f.box(D,0,3.68,6.71,1.87,.63,.53);
    if(i%2===0) f.box(G,0,3.66,6.99,1.46,.34,.11);
  }
  b.cyl(D,(end+4.18)/2,end-4.18,2.45,2.45,14);
  return b;
}

export function landing(body,b,mat) {
  const assembly=[upper(),middle(),lower(),shoe()].map((yard,j)=>
    fleet(body,yard,mat,['Oleo casing','Extension sleeve','Piston','Landing shoe'][j],4,8));
  const child=parent=>{const g=new T.Group(); parent.add(g);return g;};
  const legs=Array.from({length:4},(_,i)=>{
    const a=tau*(i+.5)/4, hub=child(body), arm=child(hub), slider=child(arm), sleeve=child(arm), ankle=child(slider);
    hub.rotation.z=a;
    hub.position.set(Math.cos(a)*radius/SCALE,Math.sin(a)*radius/SCALE,station);
    ankle.position.z=length;
    hardpoint(b.rad(Math.PI/2-a,radius,-station*SCALE),a);
    return {hub,arm,slider,sleeve,ankle,length,n:up.clone(),e:0};
  });
  const units=new T.Matrix4().makeRotationX(Math.PI/2).scale(V(1,1,1).divideScalar(SCALE));
  const local=new T.Matrix4(), matrix=new T.Matrix4(), rot=new T.Quaternion(), n=V();
  return {
    legs,legCount:legs.length,
    footAt(i,e=0) {
      const l=legs[i];
      return V(0,0,length+e).applyAxisAngle(Y,lean).applyQuaternion(l.hub.quaternion).add(l.hub.position).addScaledVector(Z,depth);
    },
    step(dt,gear,ground) {
      legs.forEach((l,i)=>{
        const {arm,slider,sleeve,ankle,hub}=l, sample=gear>.9&&ground?.[i];
        l.e=T.MathUtils.lerp(l.e,sample?.e||0,1-Math.exp(-dt*2.5));
        l.n.lerp(sample?.n||up,1-Math.exp(-dt*3)).normalize();
        n.copy(l.n);
        const angle=Math.acos(T.MathUtils.clamp(-n.z,-1,1));
        if(angle>.52) n.lerp(up,1-.52/angle).normalize();
        arm.rotation.y=T.MathUtils.lerp(.09,lean,gear);
        // Collapse the nested stages into the nacelle on ascent. Keep the
        // foot a rigid body, free to pivot independently on uneven ground.
        const travel=.35+.65*gear;
        slider.position.z=l.e; sleeve.position.z=Math.max(0,l.e)/2;
        ankle.quaternion.copy(hub.quaternion).multiply(arm.quaternion).invert()
          .multiply(rot.setFromUnitVectors(Z,n.negate()));
        hub.updateMatrix(); arm.updateMatrix(); slider.updateMatrix(); sleeve.updateMatrix(); ankle.updateMatrix();
        local.multiplyMatrices(hub.matrix,arm.matrix);
        for(const [j,g] of [arm,sleeve,slider].entries()) {
          matrix.copy(local).scale(n.set(1,1,travel));
          if(g!==arm) matrix.multiply(g.matrix);
          assembly[j](i,matrix.multiply(units));
        }
        matrix.copy(local).multiply(slider.matrix).multiply(ankle.matrix);
        matrix.setPosition(n.set(0,0,(length+l.e)*travel).applyMatrix4(local));
        assembly[3](i,matrix.multiply(units));
      });
    }
  };
}
