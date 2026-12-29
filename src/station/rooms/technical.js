import * as THREE from 'three';
import { PI, H, TAU, signs, ink, caseBlue, steel, white, cream, brass, fire, blue, mint, amber,
  I, M, radial, sequence, B, C, O, ring, block, drum, beam, merged, rotor, item, screen, chair, consoleDesk, deck, rack, gun, black, alloy, stud, inset, lamps } from './instruments.js';
import { of, METAL, SATIN, PLASTIC, SOFT, CERAMIC, POWDER } from '../surface.js';

import { lab, observatory, data, hydro, loom, strip } from './research.js';

function core(k) {
  const base=k.at(0,-7.75,0), lilac=0xa98bff, plasma=0x70edff;
  let flush=0, angle=0;
  // Two opposed magnetic bottles. The throat of each bell is exposed
  // between the field windings. Invert the second assembly at the crown.
  for(const s of signs) {
    const f=M(base,0,s===1?0:16,0,0,s===1?0:PI);
    k.cyl(M(f,0,.62),3.12,2.29,1.3,caseBlue,0,40);
    C(k,f,0,1.25,0,2.36,.37,steel,0,40);
    C(k,f,0,2.75,0,1.92,3.04,ink,0,36);
    k.cyl(M(f,0,4.78),1.85,.94,1.33,steel,0,32);
    for(let i=0;i<5;i++){
      const y=1.65+i*.539, r=2.28-i*.069;
      C(k,f,0,y,0,r,.349,i%2?0xb36132:brass,0,40);
      C(k,f,0,y+.23,0,1.99,.023,plasma,1.18,48);
    }
    for(const [y,r,h,c] of [[4.39,2.18,.22,caseBlue],[4.66,1.65,.21,ink],[5.16,1.46,.3,caseBlue],[5.42,1.16,.11,plasma],[5.6,.93,.32,brass]]) C(k,f,0,y,0,r,h,c,c===plasma?1.4:0,32);
    sequence(10,i=>{
      const g=radial(f,i,10,0);
      B(k,g,0,.484,2.67,.68,.952,.8,steel);
      B(k,g,0,.49,3.085,.46,.53,.075,ink);
      lamps(k,g,0,.381,3.123,3,i%4-1,amber);
      for(let j=0;j<4;j++)inset(k,g,0,.521+j*.041,3.128,.311,.015,steel);
      for(const x of signs)for(const y of signs)stud(k,g,x*.196,.49+y*.229,3.128,.014,alloy);
      B(k,g,0,2.63,2.31,.294,3.48,.327,of(CERAMIC,white));
      B(k,g,0,2.82,2.505,.139,2.28,.071,of(SATIN,caseBlue));
      for(let j=0;j<5;j++) {
        const y=1.804+j*.509;
        B(k,g,0,y,2.478,.347,.091,.149,steel);
        for(const x of signs)stud(k,g,x*.119,y,2.558,.016,gun);
      }
      beam(k,g,[0,4.24,2.34],[0,5.27,1.29],.25,.25,caseBlue);
    });
    k.post(M(f,0,.64),3.01,.64); k.post(M(f,0,2.89),2.47,1.68);
    k.post(M(f,0,5.18),1.55,.61);
    k.light(M(f,0,4.7,2.96),plasma,1.6,5.6);
    // Laminated rotating pole pieces, moving in opposite directions.
    const race=M(f,0,6.53);
    rotor(k,race,b=>{
      ring(b,I,0,2.21,.105,steel,0,40);
      sequence(10,i=>{
        const g=radial(I,i,10,2.2);
        B(b,g,0,0,0,.83,.44,.49,caseBlue);
        B(b,g,0,0,.25,.61,.16,.12,i%3?lilac:plasma);
        B(b,g,0,0,-.26,.66,.28,.14,brass);
      });
    },()=>angle);
    k.post(race,2.46,.21);
  }
  for(const s of signs) {
    const f=M(base,s*2.99,8);
    block(k,f,0,0,0,.63,16,1.16,ink);
    for(const z of [-.61,.61]) {
      B(k,f,0,0,z,.33,15.78,.27,brass);
      strip(k,M(f,0,0,Math.sign(z)*.745,z>0?0:PI,0,H),13.2,lilac,.86);
    }
    for(const y of [-6,-3,-1.47,1.47,3,6]) B(k,f,0,y,0,.87,.5,1.66,steel);
    k.light(M(f,0,0,1.21),lilac,2,6);
  }
  // Opposed particle streams and a wave front travelling through the trap.
  const centre=M(base,0,8);
  C(k,centre,0,0,0,.131,4.7,0xf6ffff,3);
  k.post(centre,.56,2.26);
  const halo=k.glow(0x468aff,.16);
  rotor(k,centre,b=>{
    for(const r of [.32,.58,.87,1.28]) C(b,I,0,0,0,r,4.66,white,0,24);
    O(b,I,0,0,0,1.53,1.1,1.53,white,0,20);
  },()=>0,halo);
  rotor(k,centre,b=>{
    sequence(6,j=>{
      const pts=Array.from({length:26},(_,i)=>{
        const y=(i/25-.5)*4.7,a=y*2.6+j*TAU/6,r=.35+.33*Math.cos(y*2.6)+.16;
        return [r*Math.cos(a),y,r*Math.sin(a)];
      });
      for(let i=1;i<pts.length;i++)beam(b,I,pts[i-1],pts[i],.047,.047,j%2?plasma:lilac);
    });
  },()=>angle*4,k.glow(white,1.5));
  const wave = k.live(new THREE.Mesh(new THREE.TorusGeometry(1,.08,6,40).rotateX(H),k.glow(0xbafcff,2)),centre);
  k.tick((dt,t)=>{
    flush=Math.max(0,flush-dt);
    angle+=dt*(.31+flush);
    wave.position.y=k.floor+8+(flush?2.16*Math.sin(flush*5):.21*Math.sin(t*2));
    wave.scale.setScalar(1.34+.42*Math.cos(t*2)+flush*.11);
    halo.opacity=.85+.13*Math.cos(t*4)+flush*.36;
  });

  // Cantilevered service galleries at staggered heights. Clear space
  // between the ends for flying up the hall.
  for(const [start,count,y] of [[66,8,4.15],[215,8,5.4],[-55,11,10.36],[133,9,11.44]]) {
    sequence(count,i=>{
      const a=start+i*11, f=k.pol(a,11.93,y);
      deck(k,a,11.93,.27,11,2.2,y);
      B(k,f,0,.012,0,2.04,.04,1.99,steel);
      strip(k,M(f,0,-.109,-1.1,PI),2.04,amber);
      for(const x of [-.89,.89]){
        B(k,f,x,.5,-.97,.062,1,.062,brass);
        beam(k,f,[x,-.19,-.93],[x,-1.54,1.06],.113,.13,steel);
      }
      for(const h of [.48,1])B(k,f,0,h,-.97,2.15,i%2?.071:.059,.067,h===1?of(SOFT,amber):steel);
      if(i%3===1) {
        screen(k,M(f,0,1.32,.81,PI),1.54,.9,i%4,lilac);
        B(k,f,0,1.32,.98,1.8,1.15,.26,ink);
        k.light(M(f,0,1.85,0),plasma,.87,4);
      }
    });
  }
  for(let i=0;i<16;i++){
    const f=k.pol(i*22.5,12.76,0,PI);
    block(k,f,0,8,0,1.16,16,.47,caseBlue);
    for(const x of [-.25,.25]) C(k,f,x,8,.28,.154,15.96,x<0?alloy:of(METAL,0xb86c43),0,20);
    for(let j=0;j<7;j++)B(k,f,0,1+j*2.34,.3,.95,.18,.45,white);
    const g=k.pol(i*22.5+11.25,12.5,0,PI);
    if(i%2===0) {
      drum(k,g,1.58,.46,3.16,of(POWDER,white),0,32);
      for(const y of [.34,.6,2.41,2.7])C(k,g,0,y,0,.5,.136,brass,0,32);
      loom(k,g,[[0,3.1,0],[0,3.57,0],[.5,3.63,0],[1.9,3.63,0]],.081,steel);
    }
    B(k,g,0,14.4,-.37,2.14,1.58,.35,ink);
    for(let j=0;j<6;j++)B(k,g,0,13.83+j*.221,-.165,1.83,.086,.081,steel);
    B(k,g,0,13.5,-.33,1.6,.085,.38,gun);
    strip(k,M(g,0,13.458,-.263,0,H),1.566,lilac,.92);
    if(i%2)k.light(M(g,0,12,1),lilac,1,6);
  }
  for(const s of signs) {
    loom(k,base,[[s*2.85,2,0],[s*4,2,0],[s*5,.4,.7],[s*7,.39,1],[s*9,.38,1],[s*11.19,1,1]],.21,brass);
    const f=k.pol(s*60,10.73,0,PI);
    consoleDesk(k,f,2.3,lilac,1); chair(k,M(f,0,0,1.25),amber);
    k.light(M(f,0,2.4,1),cream,.94,4);
  }
  // Controls and colour-coded feeder lines on the return side.
  for(const a of [-33.75,-11.25,11.25,33.75,101.25,258.75]){
    const f=k.pol(a,12.71,1.55,PI);
    rack(k,f,2.09,2.97,amber,7);
    for(const s of signs)loom(k,f,[[s*.34,1.43,0],[s*.34,1.86,.19],[s*.75,2.13,.23],[s*1.94,2.13,.12]],.063,s===1?fire:blue);
    k.light(M(f,0,1.9,1.3),cream,.72,4);
  }
  for(const s of signs) {
    for(let j=0;j<4;j++) {
      const z=1.18+.156*j;
      loom(k,base,[[s*2.99,13,.64],[s*3.23,13.43,z],[s*4.89,14.74,z],[s*7,14.96,z],[s*9.4,14.58,z],[s*11.7,12.23,z]],.068,[white,fire,ink,brass][j]);
    }
    const p=M(base,s*2.99,0,.81);
    for(let j=0;j<7;j++){
      B(k,p,0,j*2.17+1.52,0,.61,.471,.18,steel);
      B(k,p,0,j*2.17+1.52,.11,.44,.28,.086,ink);
      const panel=M(p,0,j*2.17+1.52,.153);
      lamps(k,panel,0,.062,0,4,j%5-1,j===3?amber:mint);
      for(let i=0;i<4;i++){
        const x=(i-1.5)*.087;
        B(k,panel,x,-.044,.006,.078,.082,.022,gun);
        B(k,panel,x,-.044,.023,.061,.067,.027,of(PLASTIC,i===j?fire:steel));
      }
      for(const x of signs)stud(k,panel,x*.251,.151,-.058,.019,gun);
    }
    k.rail(M(p,-.24,.59,.109,PI),M(p,-.24,2.39,.109,PI),brass);
  }
  const f=k.at(0,-4.88,0);
  consoleDesk(k,f,1.89,plasma,3);
  const pivot=M(f,.55,1.145,.24);
  const plate=M(pivot,0,0,0,0,-H);
  B(k,plate,0,0,-.041,.19,.334,.084,of(PLASTIC,gun));
  inset(k,plate,0,0,.006,.102,.291,black);
  for(const s of signs){
    for(const d of signs)stud(k,plate,s*.073,d*.139,.008,.01,alloy);
    for(let i=0;i<7;i++)inset(k,plate,s*.069,(i-3)*.033,.008,.019,.006,i===0?amber:steel);
  }
  const lever=k.live(merged(k,b=>{
    C(b,I,0,.18,0,.045,.36,alloy,0,16);
    for(const y of [.072,.281])C(b,I,0,y,0,.049,.037,gun);
    const grip=M(I,0,.366,0,0,0,H);
    C(b,grip,0,0,0,.0575,.34,of(SOFT,0xce4728),0,20);
    for(const s of signs){
      C(b,grip,0,s*.153,0,.059,.019,gun);
      for(let i=0;i<4;i++)C(b,grip,0,s*(.064+i*.021),0,.059,.009,of(SOFT,0xa93421));
    }
  }),pivot);
  lever.rotation.reorder('YXZ');
  k.tick(()=>lever.rotation.x=flush?1.1:-.39);
  k.light(M(f,0,2,1.5),plasma,.9,5);
  k.spot('flush',M(f,0,1.24,.64),1.85,'Flush particle trap',ctx=>{
    flush=3.6; ctx.tone(105,3.7,.32,'sine',29); ctx.tone(390,1.8,.07,'triangle',1600);
    ctx.toast('Particle trap purging');
  });
  item(k,'driver',M(f,-.68,1.49,.34),fire); item(k,'reel',k.at(3.1,-3.9,2.3),blue);
  item(k,'nut',k.pol(99,11.54,5.62),brass); item(k,'sample',k.pol(-66,9.12,1.49),lilac);
}
import { command } from './bridge.js';
import { cockpit, turret, arrayDeck } from './cupolas.js';
import { power, science, defence } from './hubs.js';
import { lobby, passage } from './passages.js';
export const technical={
  lobbyB0:lobby,lobbyB1:lobby,lobbyB2:lobby,lobbyB3:lobby,
  spokeB1:passage,spokeB3:passage,linkN:passage,linkS:passage,
  armStar:passage,armPort:passage,gunway0:passage,gunway1:passage,gunway2:passage,gunway3:passage,
  lab,observatory,data,hydro,core,command,cockpit,power,science,defence,starArray:arrayDeck,portArray:arrayDeck,
  turret0:turret,turret1:turret,turret2:turret,turret3:turret};

