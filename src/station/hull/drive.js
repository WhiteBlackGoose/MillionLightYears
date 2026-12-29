import * as T from 'three';
import { polar, SCALE } from '../plan.js';
import { exhaust } from '../../craft.js';
import { V, Yard, both, tau, deg, W, P, S, D, K, O, G, C, I, R, M, TILE, METAL, LAMP, BLINK, HOT, CORE } from './yard.js';
import { port } from './keel.js';
import { hatch } from './rings.js';

function dock(b) {
  // Clear sector aft of the airlock includes the two sliding door pockets.
  b.band(D,-36.57,12.41,1.67,1.28,48);
  b.band(O,-37.4,12.63,.43,.63,48,0);
  b.band(S,-45.04,11.86,1.26,3.54,48);
  for(let i=-6;i<=6;i++) {
    const f=b.rad(i*tau/16,11.59,-40.64);
    if(Math.abs(i)===4) port(f);
    else {
      f.plate(i%3?P:W,0,0,.47,4.59,6.17,1.61,.71,TILE,.35);
      if(i%2) hatch(f,0,0,1.31);
      else {
        f.box(K,0,0,1.34,2.77,3.76,.31);
        for(let l=-3;l<=3;l++) f.box(S,0,l*.46,1.57,2.32,.19,.23,METAL);
      }
    }
  }
  const sill=b.rad(Math.PI,11.73,-42.18);
  sill.box(D,0,2.61,.14,9.82,1.41,1.41);
  sill.box(P,0,2.54,.87,8.35,.96,.53);
  sill.box(I,0,2.37,1.19,3.51,.19,.16,LAMP);
  for(const s of both) {
    sill.box(D,s*3.59,0,-.25,2.85,4.13,1.04);
    sill.box(S,s*3.52,0,.41,2.39,3.86,.51);
    // Chevron markers framing the outer door.
    for(let i=0;i<3;i++) for(const j of both)
      sill.at(V(s*(2.84+i*.61),j*.39,.71+j*.018),0,0,-s*j*.55).box(j===1?G:O,0,0,0,.27,1.01,.12);
    sill.box(D,s*3.12,-8.6,-.83,1.67,13.4,1.03);
    sill.box(P,s*3.12,-8.6,-.21,1.08,13.1,.31);
  }
}

// Five independent propellant trains. The necks and expansion joints sit
// between toroidal restraint straps, with service access on the outer face.
function reservoir(f,i) {
  const high=i===0||i===2||i===3;
  const r=high?8.51:9.19, y=high?-30.18:-28.2;
  const t=f.at(V(0,y,0));
  t.ball(high?0xc8894e:0xaeb9c4,0,0,0,r,r+1.57,32,METAL);
  for(const s of both) {
    t.band(D,s*3.78,r-.16,1.37,1.25,32);
    t.band(s===1?G:O,s*3.78,r+.02,.63,.36,32);
    t.cyl(K,s*9.41,1.75,4.33,4.33,24);
    t.cyl(P,s*9.78,.76,4.8,4.8,24);
    t.cyl(S,s*11,2.44,3.79,3.79,24,METAL);
    t.cyl(C,s*11,.38,4.09,4.09,24,METAL);
    const x=s*(r+.18);
    t.rod(K,V(x,-15,0),V(x,12,0),.87,.76,8);
    t.rod(P,V(x,-14.88,.82),V(x,11.86,.82),.54,.44,8,0);
    t.rod(C,V(x,-14,-.96),V(x,11,-.96),.31);
    t.rod(D,V(x,-14,0),V(s*6.41,-18,0),1.01,1.22,8);
    t.rod(S,V(x,-9.6,0),V(s*3.96,-10.36,0),.64,.81,8);
    t.box(O,x,-13.6,0,2.38,1.16,3.2);
    t.box(S,x,-14.42,0,2.23,.56,2.87);
    for(let j=-1;j<2;j++) t.box(S,x,j*9,0,2.21,.86,3.11);
  }
  t.band(K,0,r+.39,1.02,.58,36);
  t.band(S,0,r+.52,.51,.26,36);
  for(let j=0;j<12;j++) {
    const leg=t.rad(j*tau/12);
    leg.box(D,0,0,r+.55,1.08,1.59,.48);
    leg.box(j%3?P:O,0,0,r+.85,.71,.99,.28);
    if(j%3===0)continue;
    for(const s of both) {
      leg.rod(S,V(0,s*9.72,4.63),V(0,s*4.06,r),.27);
      leg.rod(S,V(0,s*4.06,r),V(0,s*.41,r+.53),.23);
    }
  }
  for(const s of both) {
    const run=t.rad(.45*s);
    run.pipe(C,[V(0,-17.2,6.45),V(0,-13,6.3),V(0,-7.3,r+.52),V(0,5,r+1.03),V(0,9,7.88),V(0,14.22,3.98)],.29,7);
    run.pipe(S,[V(.65,-16.2,6.48),V(.65,-13,6.3),V(.65,-7.3,r+.52),V(.65,5,r+1.03),V(.65,9,7.88),V(.65,14.22,3.96)],.16);
  }
  // Spherical header tank held by the same four longerons.
  const h=high?18.48:16.5, cap=high?6.43:5.71;
  t.ball(high?W:0xd99251,0,h,0,cap,cap,24,high?TILE:METAL);
  t.band(K,h,cap+.28,.97,.56,28);
  t.band(O,h,cap+.36,.36,.19,28,0);
  t.cyl(D,h+cap-.16,1.19,2.72,2.32,16);
  t.cyl(S,h+cap+.67,.71,2.32,1.64,16);
  for(const s of both) {
    t.rod(P,V(s*(r+.15),11,.24),V(s*cap,h,.24),.77,.57,8,0);
    t.rod(S,V(s*cap,h,.24),V(s*1.72,h+cap+.11,.24),.24);
    const guard=t.rad(s*1.1);
    guard.turn(P,[[-9,r+.48],[8,r+1.41],[13,r-.99],[-8,r-.76]],4,TILE,.62);
    guard.box(K,0,-.31,r+1.21,3.17,10.48,.61);
    for(let j=-3;j<=3;j++) guard.box(j===1?O:S,0,j*1.21,r+1.56,2.5,.57,.28,METAL);
  }
  t.rod(D,V(0,h,-cap),V(0,h-2,-8.07),1.21,1.51,10);
  t.rod(P,V(0,-2,-r),V(0,8,-8.61),1.19,1.19,10,0);
}

function motor(f,main) {
  // Local origin is the lip, +Y points up into the engine room.
  const r=main?10.6:6.42, throat=.55*r, n=main?40:32;
  const rows=[[0,r],[.86,r*.99],[r*.71,r*.68],[r*1.29,throat],[r*1.61,r*.74],[r*2.08,r*.78]];
  const lining=[[r*1.89,r*.69],[r*1.28,throat-.54],[r*.69,r*.68-.53],[0,r-.56]];
  f.turn(0x584d5b,[...rows,...lining],n,METAL);
  f.cyl(K,r*1.24,.41,throat,throat,n);
  f.cyl(0x427ed9,r*1.205,.39,throat-.58,throat-.58,n,CORE);
  for(let j=0;j<16;j++) {
    const vane=f.rad(j*tau/16);
    vane.box(K,0,r*.97,r*.523,.19,.68*r,.26);
    vane.box(C,0,r*1.167,r*.39,.41,.25,r*.22);
  }
  f.cyl(K,r*1.155,.21,.21*r,.25*r,n,METAL);
  f.cyl(I,r*1.12,.32,.115*r,.135*r,n,CORE);
  f.band(0x8ce3ff,r*1.18,throat-.49,.57,.56,n,CORE);
  for(const [y,R] of rows.slice(0,-1)) f.band(y===0?C:D,y+.18,R+.31,.54,.91,n);
  for(let i=0;i<n;i++) {
    const g=f.rad(i*tau/n);
    for(let j=1;j<rows.length;j++) {
      const [y0,r0]=rows[j-1], [y1,r1]=rows[j];
      g.rod(i%4?S:G,V(0,y0+.11,r0+.028),V(0,y1+.12,r1+.028),i%4?.106:.19,i%4?.106:.19,5);
    }
    if(i%2===0) {
      g.box(K,0,r*.139,r-.15,.72,r*.22,.59);
      g.box(i%4?C:P,0,r*.139,r+.18,.58,r*.21,.19,METAL);
    }
  }
  const y=r*2.02;
  f.cyl(K,y+3.1,7.38,r*.74,r*1.03,20);
  for(let i=0;i<4;i++) f.cyl(i%2?S:C,y+i*1.31,.68,r*(.86+i*.055),r*(.86+i*.055),n,METAL);
  for(let i=0;i<12;i++) {
    const g=f.rad(i*tau/12);
    g.rod(D,V(0,y-1.42,.78*r),V(0,y+7.61,r*1.07),.57,.79,7);
    g.box(i%3?P:O,0,y+3.61,r*.99,1.31,4.52,1.68);
    g.box(K,0,y+3.61,r*.99+.89,.79,3.57,.19);
    g.box(C,0,y+3.42,r*.99+1.07,.42,3.01,.22,METAL);
  }
}

function nacelle(f,exit) {
  motor(f.at(V(0,exit,0)),false);
  f.cyl(K,-54.4,22,6.91,7.71,20,TILE);
  for(const j of [-63,-60,-46,-43]) {
    f.cyl(S,j,1.16,7.98,7.98,28,METAL);
    f.cyl(j===-46?O:C,j+.11,.51,8.2,8.2,28);
  }
  f.cyl(D,-41.43,3.11,7.7,5.74,24);
  for(let i=0;i<10;i++) {
    const shell=f.rad(i*tau/10);
    if(i%5===1) {
      for(const s of both) {
        shell.rod(P,V(s*1.1,-61,7.71),V(s*1.1,-46,7.71),.58,.58,10,0);
        shell.box(O,s*1.1,-52,7.89,1.39,1.26,1.58);
      }
      continue;
    }
    shell.turn(i%5?P:W,[[-61.76,8.69],[-44.2,8.91],[-40.31,6.12],[-59,6.18]],4,TILE,.561);
    shell.plate(i%5?W:O,0,-52.73,8.82,3.93,15.48,.86,.61,TILE,.25);
    shell.box(D,0,-57.93,9.37,2.78,2.63,.27);
    for(let j=-1;j<=1;j++) shell.box(S,0,-57.98+j*.69,9.56,2.28,.29,.26,METAL);
    if(i%2) hatch(shell,0,-49.42,9.28);
    else {
      shell.box(K,0,-49.31,9.32,1.67,5.64,.18);
      shell.box(I,0,-49.31,9.46,.36,4.71,.19,LAMP);
    }
  }
}

function vanes(b) {
  // Splayed banks of heat pipes, separated to radiate from both faces.
  // Local X sweeps out to the navigation light at the end of the last vane.
  for(const s of both) {
    const f=b.at(V(),s>0?0:Math.PI);
    for(let j=0;j<9;j++) {
      const x=27.13+3.97*j,y=-45-j*2.31,h=42-j*2.54;
      const v=f.at(V(x,y,0),0,0,.153);
      v.plate(D,0,0,0,3.54,h,.66,.66,METAL);
      for(const side of both) {
        const fin=v.at(V(),side>0?0:Math.PI);
        fin.plate(0x4a2d32,0,0,.41,3.31,h-1.18,.21,.56);
        fin.box(0xb22f15,1.44,0,.58,.21,h-2.61,.15,HOT);
        for(let i=-2;i<=2;i++) fin.box(i%2?C:0x802313,i*.5,0,.57,.18,h-2.76,.13,i%2?METAL:HOT);
        for(let i=-4;i<=4;i++) fin.box(K,0,i*(h-3.1)/9,.68,2.88,.16,.17);
        fin.box(O,0,h/2-.91,.55,2.04,.55,.26);
      }
    }
    for(const side of both) {
      const rail=f.at(V(44,-55,side*1.12),0,0,-.56);
      rail.box(K,0,0,0,36.8,2.71,1.13);
      rail.plate(P,0,0,side*.56,36.1,2.41,.84,.61,TILE);
      rail.box(G,0,0,side*1.06,33.66,.47,.23);
      f.rod(S,V(22,-47,7+6*side),V(37,-51.2,side*1.46),1.72,.87,8);
    }
    f.rod(D,V(25,-46,0),V(59.61,-65,0),1.72,1.31);
    f.box(K,27.23,-46.61,1.3,4.08,4.01,5.77);
    f.box(O,29.03,-46.61,1.35,1.68,3.61,6.47);
    f.plate(W,60.34,-64,0,4.53,7.43,3.61,1.28,TILE);
    f.box(O,62.21,-64,0,1.32,4.66,3.84);
    f.box(s>0?M:R,62.96,-64,0,.43,3.94,3.13,LAMP);
    f.ball(W,63.31,-64,0,.54,.54,10,BLINK);
  }
}

// Cold gas jets in quads. Each bank shares the pilot's acceleration demand.
function steering(plan,b,glow) {
  const pods=[];
  for(const s of both) for(const [pos,dir,axis] of [
    [V(s*16.54,114.6,0),V(s,0,0),0],[s===1?V(0,-52,32.12):V(-13.6,-52,-27.42),V(0,0,s),1],
    [V(s*29,-58,7.3),V(s,0,0),0],[V(0,114.65,s*14),V(0,0,s),1],
    [V(s*17.53,117.36,0),V(0,1,0),2]]) {
    const face=b.axis(pos,dir);
    face.cyl(D,.37,1.32,2.54,2.43,8);
    face.box(K,0,1,0,3.88,.32,3.88);
    for(const x of both) for(const z of both) {
      const f=face.at(V(x*.97,1,z*.97));
      f.turn(S,[[0,.46],[.89,.82],[.89,.67],[0,.32]],12);
      f.band(C,.84,.87,.19,.13,12);
    }
    const root=new T.Group();
    root.position.copy(pos).addScaledVector(dir,1.83);
    root.quaternion.setFromUnitVectors(V(0,0,1),dir);
    plan.add(root);
    const p=exhaust(root,V(),.66,glow,true);
    pods.push({...p,axis,sign:axis===2?-1:s,fore:pos.y>0});
  }
  return pods;
}

export function propulsion(plan,b,glow) {
  dock(b);
  b.cyl(D,-56.24,21.12,11.86,11.55,32,TILE);
  for(const y of [-47,-51.6,-61.1,-65.19]) {
    b.cyl(K,y,2.18,13.24,13.24,40);
    b.cyl(y===-61.1?O:S,y,.73,13.78,13.78,40,METAL);
  }
  const jets=[];
  function flame(p,r,length) {
    const jet=exhaust(plan,p,r,glow);
    jet.m.rotation.x=Math.PI/2;
    jets.push({...jet,length});
  }
  motor(b.at(V(0,-91,0)),true);
  flame(V(0,-90.46,0),9.33,112);
  for(let i=0;i<5;i++) {
    const a=i*tau/5, f=b.rad(a,23), exit=i?-83.4:-86.3;
    reservoir(f,i);
    nacelle(f,exit);
    flame(polar(a,23,exit+.53),5.51,76);
    for(const s of both) {
      f.rod(P,V(4*s,-48,-12),V(5.1*s,-59,-4),1.36,1.53,8,0);
      f.rod(S,V(3*s,-60,-12),V(5.1*s,-47,-4),1.29,1.31,8);
    }
    f.box(D,0,-54,-10.51,6.62,9.44,7.82);
    f.box(O,0,-53,-10.66,7.14,1.73,7.45);
  }
  vanes(b);
  const pods=steering(plan,b,glow);
  const tips=both.map(s=>V(63.31*s,0,64).divideScalar(SCALE));
  let time=0;
  return {tips,flame:jets[0].m.material,step(dt,acc,rate) {
    time+=dt;
    for(const jet of jets) {
      const want=acc.z<-.01?.3-acc.z*1.4:0;
      jet.v=want?T.MathUtils.lerp(jet.v,want,1-Math.exp(-7*dt)):0;
      jet.u.uI.value=jet.v*.46; jet.u.uD.value=14+14*jet.v;
      jet.m.visible=jet.v>.02;
      const width=.77+jet.v*.26;
      jet.m.scale.set(width,width,jet.v*jet.length*(1+.05*Math.sin(time*47)));
    }
    for(const p of pods) {
      const linear=-acc.getComponent(p.axis)*p.sign;
      const turn=p.axis===0?rate*(p.fore?1:-1)*p.sign*.25:0;
      const want=Math.max(linear,Math.min(.6,turn));
      p.v=T.MathUtils.lerp(p.v,want>.02?.25+want:0,1-Math.exp(-11*dt));
      p.m.visible=p.v>.03;
      p.u.uI.value=p.v*1.25;
      p.m.scale.z=5+p.v*31;
    }
  }};
}
