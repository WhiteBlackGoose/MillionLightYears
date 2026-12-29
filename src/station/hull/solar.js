import * as T from 'three';
import { V, Yard, fleet, both, tau, W, P, S, D, K, O, G, C, I, R, M, LAMP, BLINK, CELL, METAL } from './yard.js';

const span=4.75, leaves=8, bearings=[58.66,67.53,74.5];
const panelW=4.39, panelH=4.36;

// One double-sided leaf. Bus bars return along the backs of the spars.
// Alternating knuckles on successive sheets interleave at the fold.
function leaf() {
  const b=new Yard();
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*4.79;
    b.plate([0x244380,0x263571,0x1d4084,0x233d7b][i],x,0,0,panelW,panelH,.08,.28,CELL);
    for(const s of both) {
      b.box(C,x+s*2.21,0,0,.065,4.07,.124,METAL);
      b.box(G,x,s*2.21,0,3.98,.08,.13,METAL);
    }
  }
  for(let i=-2;i<=2;i++) {
    const x=i*4.79;
    b.box(i===0?O:D,x,0,0,.21,4.69,.15);
    b.box(i===0?G:S,x+.01,0,0,.08,4.22,.195,METAL);
    for(const s of both) {
      b.rod(P,V(x-.18+s*.21,s*span/2,0),V(x+.18+s*.21,s*span/2,0),.14,.14,8);
      b.box(K,x,s*1.94,0,.32,.45,.25);
    }
  }
  for(const s of both) b.box(P,0,s*2.3,0,19.25,.085,.12,METAL);
  return b;
}

export function collector(plan,b,mat) {
  const joint=new Yard();
  // Slip rings sit only on the solid webs between the arm windows.
  for(const x of bearings) {
    const ring=joint.at(V(x,0,0),0,0,-Math.PI/2);
    ring.band(D,0,4.23,1.22,.84,24);
    ring.band(O,.23,4.31,.24,.14,24,0);
    for(let i=0;i<12;i++) {
      const shoe=ring.rad(tau*i/12);
      shoe.box(i%4?P:W,0,-.18,4.27,1.84,.62,.34);
      shoe.box(i%4?S:I,0,-.18,4.46,1.21,.17,.07,i%4?METAL:LAMP);
    }
  }
  for(let i=0;i<3;i++) {
    const arm=joint.at(V(),0,i*tau/3);
    for(const x of bearings) {
      arm.box(K,x,4.71,0,.95,1.21,1.2);
      arm.box(P,x,4.78,0,1.15,.62,1.34);
      arm.box(O,x,5.22,0,1.21,.26,1.08);
    }
    arm.box(D,66,5.43,0,19.6,.41,.88);
    for(const s of both) {
      arm.box(C,66,5.41,s*.48,19.5,.15,.13,METAL);
      arm.box(W,66+s*9.52,5.5,0,.77,.71,1.02);
      arm.box(G,66+s*9.52,5.5,.53,.26,.62,.1);
    }
  }
  const rotor=fleet(plan,joint,mat,'Collector slip rings',2,96);
  const panels=fleet(plan,leaf(),mat,'Bifacial silicon blankets',6*leaves,104);
  const states=Array.from({length:6},()=>({on:true,out:1,exposure:0,area:leaves*4*(panelW*panelH-2*.28**2)}));
  const places=Array.from({length:6*leaves},()=>new T.Matrix4());
  const angles=[.34,.34], sun=V(), q=new T.Quaternion(), normal=V();
  const base=new T.Matrix4(), blade=new T.Matrix4(), fold=new T.Matrix4(), m=new T.Matrix4();
  for(const s of both) {
    for(const x of bearings) {
      const ax=b.at(V(s*x,45.7,0),0,0,-s*Math.PI/2);
      ax.band(K,0,3.52,1.6,1.44,24);
      ax.band(G,-.72,3.61,.12,.17,24);
    }
    // Inspection cupola keel, star tracker and port/starboard identification.
    const tip=b.at(V(80*s,45.7,0));
    tip.cyl(D,-2.14,.64,5.3,5.08,24);
    tip.cyl(W,-2.74,.7,4.16,5.34,24);
    tip.cyl(O,-3.22,.26,3.97,4.21,24);
    tip.cyl(K,-3.69,.72,2.38,3.87,20);
    tip.cyl(s>0?M:R,-4.12,.21,2.13,2.13,24,LAMP);
    tip.cyl(S,-4.27,.15,2.32,2.32,24);
    tip.rod(P,V(0,-4,0),V(0,-9,0),.24,.09);
    tip.ball(W,0,-8.9,0,.24,.33,8,BLINK);
  }
  return {
    setArray(k,on) { if(k<0) states.forEach(a=>a.on=on); else if(states[k]) states[k].on=on; },
    arrays:()=>states.map(a=>({...a})),
    // Does the straight way from p along d (station metres) strike a panel as they stand now?
    inWay(p,d) {
      for(const {elements:e} of places) {
        const x=p.x-e[12],y=p.y-e[13],z=p.z-e[14], dz=d.x*e[8]+d.y*e[9]+d.z*e[10];
        if(Math.abs(dz)<1e-6) continue;
        const t=-(x*e[8]+y*e[9]+z*e[10])/dz; if(t<0) continue;
        const X=x+d.x*t,Y=y+d.y*t,Z=z+d.z*t;
        if(Math.abs(X*e[0]+Y*e[1]+Z*e[2])<10&&Math.abs(X*e[4]+Y*e[5]+Z*e[6])<2.7) return true;
      }
      return false;
    },
    step(dt,worldSun) {
      if(worldSun) sun.copy(worldSun).applyQuaternion(plan.getWorldQuaternion(q).invert()).normalize();
      for(let j=0;j<2;j++) {
        const s=j?1:-1;
        let moving=false,any=false;
        for(let i=j;i<6;i+=2) {
          const a=states[i], target=Number(a.on);
          if(a.out!==target) {
            moving=true;
            a.out+=T.MathUtils.clamp(target-a.out,-dt/3,dt/3);
          }
          any ||= a.on;
        }
        // Brake the whole carrier while a hinge is moving. Index a fully
        // parked set to the nearest of the three equivalent service poses.
        if(!moving) {
          if(any) angles[j]+=s*dt*tau/90;
          else angles[j]+=(Math.round(angles[j]*3/tau)*tau/3-angles[j])*(1-Math.exp(-dt*3));
        }
        base.makeRotationY(j?0:Math.PI).multiply(m.makeRotationX(angles[j])).setPosition(0,45.7,0);
        rotor(j,base);
        for(let i=0;i<3;i++) {
          const k=i*2+j, a=states[k], theta=(1-T.MathUtils.smoothstep(a.out,0,1))*1.49;
          blade.copy(base).multiply(m.makeRotationX(i*tau/3));
          const dy=span*Math.cos(theta),dz=span*Math.sin(theta);
          a.exposure=0;
          for(let l=0;l<leaves;l++) {
            fold.makeRotationX(l%2?-theta:theta).setPosition(66,5.83+(l+.5)*dy,dz/2);
            m.multiplyMatrices(blade,fold);
            panels(k*leaves+l,m); places[k*leaves+l].copy(m);
            if(l<2) a.exposure+=a.out*.5*Math.abs(normal.setFromMatrixColumn(m,2).dot(sun));
          }
        }
      }
    }
  };
}
