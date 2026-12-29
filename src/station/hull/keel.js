import { HUBS, polar } from '../plan.js';
import { V, both, tau, deg, W, P, S, D, K, O, G, C, I, R, M, TILE, METAL, LAMP, BLINK } from './yard.js';
import { hatch } from './rings.js';

// Pressure drums hang inside this cage. Compression columns carry axial
// thrust across the gaps. The copper pair is the hot and cold coolant leg.
function cage(b,low,high,windows) {
  low+=.28; high-=.28;
  const pitch=tau/8, r=6.14, h=high-low, y=low+h/2;
  for(let i=0;i<8;i++) {
    const f=b.rad(pitch*(i+.5),0,y);
    f.box(K,0,0,r,1.08,h,.88);
    f.box(i%2?P:S,0,0,r+.52,.79,h-.06,.26,METAL);
    for(const s of both) {
      f.rod(i%2?S:s===1?G:C,V(s*.61,-h/2+.18,r+.2),V(s*.61,h/2-.16,r+.2),.156,.156,8);
      f.box(D,0,s*(h/2-1),r,1.84,1.76,1.41);
      f.box(O,0,s*(h/2-1.11),r+.75,1.18,.41,.26);
    }
    const bays=Math.ceil(h/5.5);
    for(let j=0;j<bays;j++) {
      const l=-h/2+j*h/bays, u=l+h/bays;
      if(j>0) f.box(P,0,l,r+.04,1.59,.41,1.26);
      const barred=(i===1||i===3||i===5)&&windows.some(w=>w-y>l-1.5&&w-y<u+1.5);
      if(barred) continue;
      const A=V(0,l,r), B=polar(pitch,r,u);
      if((j+i)%2) { A.y=u; B.y=l; }
      f.rod(S,A,B,.23,.23,6);
      if(i%2===0&&j%2) f.rod(D,V(0,l,r-.24),polar(pitch,r-.24,u),.28,.28,6);
    }
  }
  for(const z of [low+.43,high-.48]) b.band(K,z,7.02,.68,2.52,32);
}

function collars(b) {
  for(const [id,r,lo,hi] of HUBS) {
    if(id==='command'||id==='dock'||id==='core')continue;
    for(const s of both) {
      const y=s===1?hi:lo, f=b.at(V(0,y,0),0,0,s===1?0:Math.PI);
      const height=id==='defence'?1.3:1.04;
      f.band(D,.72,r+.91,.78,r-3.54,40);
      f.band(C,1.27,r+.48,.53,r-4.29,40);
      f.band(K,1.76,r+.09,.61,r-4.38,40);
      for(let j=0;j<12;j++) {
        const panel=f.rad(j*tau/12);
        panel.turn(j%3===0?O:W,[[.13,r+1.48],[height,r+1.35],[height+.93,r-.86],[.22,r-.24]],3,TILE,.481);
        panel.box(D,0,.72,r+1.48,1.61,.64,.31);
        panel.box(j%3===0?I:S,0,.71,r+1.67,1.28,.2,.11,j%3===0?LAMP:0);
      }
    }
  }
}

// Hard dock with a six-jaw capture ring, paired floodlights, alignment
// chevrons, a recessed door and external controls.
export function port(f) {
  const p=f.at(V(),0,Math.PI/2);
  p.cyl(D,.56,1.3,3.54,3.08,24);
  p.cyl(P,1.51,.94,2.91,2.91,24,TILE);
  p.cyl(K,2.12,.52,3.07,3.07,24);
  p.band(O,2.49,2.88,.41,.68,32,0);
  p.band(S,2.83,2.72,.52,.62,32);
  p.band(G,3.07,2.41,.2,.22,32);
  p.band(I,2.4,1.99,.18,.091,32,LAMP);
  hatch(f,0,0,2.41);
  for(let i=0;i<6;i++) {
    const a=f.at(V(),0,0,i*tau/6);
    a.plate(i%2?W:D,0,2.83,2.87,.91,.72,1.18,.11);
    a.box(i%2?I:G,0,2.83,3.48,.61,.29,.12,i%2?LAMP:0);
    for(const s of both) a.at(V(s*.264,1.57,2.42),0,0,s*.74).box(W,0,0,0,.52,.1,.11);
  }
}

// Replaceable limiters at each end of the robotic rail.
function arm(f) {
  for(const s of both) {
    f.box(K,s*1.72,0,0,.87,13.2,1.31);
    f.box(P,s*1.72,0,.76,.44,13.06,.34);
    for(const end of both) f.box(O,s*1.72,end*6.28,1,.97,.56,.67);
  }
  f.plate(D,0,1.5,1.14,5.25,4.1,.69,.59);
  f.plate(W,0,1.5,1.69,4.97,3.85,.56,.52,TILE,.26);
  const pts=[V(0,1.5,2.12),V(-1,4,5),V(3,9,13),V(8,3,16),V(8.7,2,18.3)];
  for(const [i,p] of pts.entries()) {
    const joint=f.at(p,0,0,Math.PI/2), r=i<3?1.14:.8;
    joint.cyl(D,0,r*2.35,r,r,16);
    for(const s of both) {
      joint.cyl(O,s*r*1.22,.31,r*.91,r*.91,16);
      joint.cyl(P,s*r*1.37,.17,r*.61,r*.61,12,METAL);
    }
    if(!i) continue;
    const prev=pts[i-1];
    f.rod(W,prev,p,.71,.63,10,0);
    for(const d of [.23,.76]) f.rod(i%2?D:G,prev.clone().lerp(p,d-.03),prev.clone().lerp(p,d+.03),.78,.78,10);
    f.pipe(K,[prev,prev.clone().lerp(p,.32).add(V(1,0,0)),prev.clone().lerp(p,.81).add(V(.9,0,0)),p],.12);
  }
  const grip=f.at(pts.at(-1),.29,.34);
  for(const s of both) {
    grip.rod(S,V(),V(s*1.22,0,1.22),.29,.21);
    grip.box(D,s*1.22,0,1.78,.28,.66,1.21);
    grip.box(G,s*1.1,0,2.38,.55,.72,.28);
  }
}

function cargo(f,i) {
  const h=i%2?10.4:12.3;
  f.plate(K,0,0,1.45,5.96,h+.31,3.43,.57);
  f.plate(i%3?P:O,0,0,3.58,5.79,h,1.92,.55,TILE,.43);
  f.plate(i%3?W:D,0,-.17,4.63,3.82,h-2.29,.32,.52);
  for(const x of both) {
    f.box(S,x*2.48,0,4.41,.34,h-1.76,.68,METAL);
    for(const s of both) f.box(G,x*2.48,s*(h*.5-1.12),4.76,.51,.73,.43);
  }
  if(i%2) hatch(f,0,-1.7,4.84);
  else for(let j=-2;j<=2;j++) {
    f.box(K,0,j*1.57,4.86,3.32,.68,.21);
    f.box(S,0,j*1.57+.1,4.98,3.11,.22,.11);
  }
  f.box(O,0,h*.5-1.89,4.88,2.9,.26,.23);
}

function bridge(b) {
  // Overhanging dark brow and twelve broad white petals protecting the
  // command deck. Paired rangefinder booms bracket the pilot's cupola.
  b.band(D,116.97,13.64,2.21,1.56,48);
  b.band(G,118.19,13.55,.29,.54,48);
  b.band(K,124.47,13.68,1.65,1.43,48);
  b.band(I,124.08,13.83,.14,.29,48,LAMP);
  b.band(S,126.2,11.98,1.91,7.53,48);
  b.band(K,114.81,12.23,1.63,7.81,48);
  for(let i=0;i<12;i++) {
    const f=b.rad(i*tau/12);
    f.turn(i%4===0?P:W,[[124.62,14.18],[125.84,14.14],[130.62,7.66],[126.78,6.43]],4,TILE,.509);
    f.turn(i===0?O:W,[[112.38,8.38],[115.58,14.63],[117.61,14.46],[114.55,10.03]],4,TILE,.505);
    const deck=f.at(V(0,128.33,10.96),0,-.933);
    deck.plate(i%3?P:D,0,0,0,2.54,6.21,.51,.45,0,.17);
    if(i%3) deck.box(S,0,.42,.27,.39,3.78,.17,METAL);
    else for(let j=-3;j<=3;j++) deck.box(S,0,j*.63,.32,1.94,.27,.26,METAL);
    f.box(D,0,116.39,14.54,3.68,1.3,.52);
    for(let j=-1;j<=1;j++) f.box(j?S:G,j*.93,116.4,14.89,.71,.48,.21,METAL);
    const neck=f.at(V(0,133.54,5.62));
    neck.plate(i%3?W:O,0,0,0,2.42,8,2.3,.31,TILE,.26);
    neck.box(D,0,.21,1.21,.88,5.84,.38);
  }
  b.band(D,137.16,7.38,.91,2.61,40);
  b.band(C,137.72,7.75,.44,1.16,40);
  for(const s of both) {
    const mast=b.at(V(s*14.64,115.5,0));
    mast.plate(D,0,0,0,4.5,5.65,4.4,.91);
    mast.cyl(W,-2,5.94,1.57,2.2,10,TILE);
    mast.cyl(O,-4.88,.93,1.49,1.61,10);
    mast.cyl(K,-5.7,.91,1.32,1.32,12);
    mast.cyl(I,-6.18,.16,.68,.68,12,LAMP);
  }
  const receiver=b.rad(0,12.12,121.2);
  port(receiver);
  for(const s of both) {
    const mast=b.at(V(s*6.83,122.4,11.86));
    mast.cyl(D,2,9,1.4,1.19,12);
    mast.cyl(O,6.7,.82,1.23,1.36,12);
    mast.cyl(W,10.31,6.64,1.23,.56,10);
    const l=s===1?27:18;
    mast.cyl(S,l/2+12.6,l,.34,.175,8,METAL);
    mast.cyl(G,l+12.2,1.14,.42,.42,8);
    mast.ball(s>0?M:R,0,l+13,0,.39,.39,8,BLINK);
    for(let j=0;j<3;j++) mast.box(D,0,15+j*1.37,0,3.68-j*.86,.23,.43);
    for(const k of both) mast.rod(P,V(0,1,0),V(k*1.52,-5.6,-.48),.31);
  }
}

function dish(f,r) {
  const ax=f.at(V(),0,Math.PI/2);
  ax.cyl(D,1,2.2,r*.46,r*.28,12);
  ax.cyl(O,2.24,.57,r*.33,r*.29,16);
  ax.cyl(S,3,.99,r*.27,r*.18,16);
  const dish=ax.at(V(0,3.56,0),0,.41,-.29);
  dish.cyl(K,.16,.4,r*.22,r*.22,20);
  for(let i=0;i<3;i++) {
    const u=(i+.52)/3.52,v=(i+1.52)/3.52;
    dish.turn(W,[[r*v*v*.31-.12,r*v],[r*v*v*.31+.06,r*v],[r*u*u*.31+.06,r*u],[r*u*u*.31-.12,r*u]],36,0);
  }
  dish.band(G,r*.31,r+.1,.33,.23,36);
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    dish.rod(S,polar(a,r*.18,-.21),polar(a,r,r*.31-.16),.14,.065);
    if(i%4===0) dish.rod(D,polar(a,r*.91,r*.245),V(0,r*.76,0),.09);
  }
  dish.cyl(G,r*.78,.77,.46,.39,12);
  dish.cyl(I,r*.78+.43,.19,.27,.27,12,LAMP);
}
export function keel(b) {
  for(const bay of [[-36,-24,[]],[-8,10,[1]],[17,44,[23,32]],[50,70,[58]],[76,96,[85]],[101,116,[108]]]) cage(b,...bay);
  collars(b);
  bridge(b);
  for(const [y,end] of [[-8,1],[-24,-1]]) {
    b.band(K,y,14.89,2.34,1.67,40);
    b.band(O,y+.6*end,15.2,.46,1.17,40,0);
    b.band(S,y+1.67*end,13.53,1.43,9.12,40);
  }
  for(let i=0;i<12;i++) {
    const f=b.rad(i*tau/12,13.67,-16);
    if(i===1) arm(f);
    else if(i%3===0) {
      f.plate(D,0,0,.11,5.68,13.2,1.06,1.16);
      for(const s of both) {
        f.box(P,s*2.22,0,.91,.9,11.86,.98);
        f.rod(C,V(s*1.45,-6,.76),V(s*1.45,6,.76),.29);
      }
      for(let j=-4;j<=4;j++) f.box(j%3?S:I,0,j*1.22,1.06,2.12,.46,.48,j%3?METAL:LAMP);
    } else cargo(f,i);
  }
  // Avionics and high gain dishes on different sides of the dorsal keel.
  dish(b.rad(.08,5.74,30),7.4);
  dish(b.rad(-.65,5.63,83.5),4.81);
  for(const [a,y] of [[.85,30],[-.85,34],[.78,60],[2.28,60],[2.33,86]]) {
    const f=b.rad(a,6.28,y);
    f.box(D,0,0,0,4.84,9.81,1.32);
    f.plate(W,0,0,1.35,4.67,10,2.45,.62,TILE,.38);
    f.plate(K,0,.45,2.62,3.31,6.59,.21,.23);
    for(let j=-4;j<=4;j++) f.box(j===4?O:S,0,j*.63+.41,2.82,2.71,.31,.34,METAL);
    for(const s of both) f.rod(C,V(1.86*s,-3.91,2.52),V(1.86*s,3.91,2.52),.14);
  }
}
