import * as THREE from 'three';
import { PI,H,TAU,D,signs,ink,caseBlue,steel,white,cream,brass,fire,red,cyan,blue,mint,amber,V,I,M,P,radial,sequence,B,C,O,T,ring,block,drum,beam,cable,merged,rotor,item,screen,keys,chair,consoleDesk,deck,rack } from './instruments.js';
import { CAPS } from '../plan.js';

export function cockpit(k) {
  const centre=k.at(CAPS.x,CAPS.z,CAPS.y-k.floor);
  // Fixed suspension engages the yaw bearing at its pole. A lateral
  // attachment would cut through the outer gimbal as the pilot turns.
  // Three spokes ride with the pod, so its roll bearing stays in the
  // inner ring even when all three gimbal angles change.
  const cradle=merged(k,b=>{
    for(const s of signs){
      beam(b,I,[s*.34,-.48,.21],[s*1.27,-.28,0],.112,.13,steel);
      beam(b,I,[s*.26,-.04,.384],[s*1.27,-.28,0],.067,.084,caseBlue);
      O(b,I,s*1.27,-.28,0,.115,.129,.124,brass);
      beam(b,I,[s*.298,-.44,-.168],[s*.487,-.254,-.74],.056,.059,steel);
    }
    beam(b,I,[0,-.55,0],[0,-1.31,0],.135,.19,steel);
    B(b,I,0,-.235,.46,.54,.412,.092,caseBlue);
    for(let i=0;i<4;i++)B(b,I,0,-.351+i*.078,.524,.415,.035,.05,steel);
    B(b,M(I,0,.05,-.75,0,-.5),0,0,-.05,1.047,.521,.092,ink);
  });
  k.live(cradle,centre,(dt,t,ctx)=>cradle.quaternion.copy(ctx.q));
  C(k,centre,0,1.576,0,.137,.3,steel);
  for(const [h,r,c] of [[1.702,.32,ink],[1.815,.4,brass],[1.906,.344,steel],[1.993,.3,cyan]]) C(k,centre,0,h,0,r,.097,c,c===cyan?1:0);
  for(const s of signs) {
    const f=M(centre,s*5.021,-4,0);
    drum(k,f,.14,.65,.28,caseBlue);
    drum(k,f,.69,.474,.86,white);
    for(const y of [.34,.87]) ring(k,f,y,.478,.045,brass,0,20);
    const run=[[s*5.021,-3.05,0],[s*4.77,-.69,0],[s*3.79,.74,0],[s*2.7,1.44,0],[s*.17,1.803,0]];
    for(let i=1;i<run.length;i++){
      const a=run[i-1],b=run[i];
      beam(k,centre,a,b,.37,.52,caseBlue,0,true);
      for(const z of [-.27,.27]) beam(k,centre,[a[0],a[1],z],[b[0],b[1],z],.155,.076,i===2?brass:white);
      if(i<run.length-1){
        const p=M(centre,...b,0,H);
        for(const [h,r,c] of [[.62,.385,steel],[.685,.303,ink],[.74,.22,brass],[.784,.086,cyan]]) C(k,p,0,0,0,r,h,c,c===cyan?.8:0,16);
      }
    }
    cable(k,centre,run.map(([x,y])=>[x,y-.143,.265]),.049,fire);
    k.rail(M(f,0,1.43,.34,PI),M(f,-s*.18,2.88,.34,PI),brass);
    const consoleFrame=k.pol(s*120,5.439,0,PI);
    consoleDesk(k,consoleFrame,2.08,cyan,s<0?2:1);
    chair(k,M(consoleFrame,0,0,1.11),s>0?blue:brass);
    k.light(M(consoleFrame,0,2.07,1.04),cyan,1.05,4);
    // Fold-out camera monitors below the pod, with a matching fixed handhold.
    const monitor=M(centre,s*2.06,-.57,-.026,-s*1.1,-.23);
    screen(k,monitor,1.053,.59,s>0?0:3);
    k.solid(monitor,.58,.36,.15);
    beam(k,centre,[s*2.08,-.57,-.18],[s*4.8,-1.47,0],.166,.218,steel,0,true);
    k.rail(M(monitor,-.47,-.28,.08,PI),M(monitor,.47,-.28,.08,PI),amber);
    for(const deg of [29,56,151]){
      const g=k.pol(s*deg,6.43,.632,PI);
      rack(k,g,2.05,1.262,deg===56?amber:cyan,3);
      if(deg!==151) {
        const r=M(g,0,0,.49);
        k.rail(M(r,-.97,.539,0,PI),M(r,.97,.539,0,PI),brass);
      }
    }
    // Small manoeuvring handsets pointing at the flight path.
    const g=k.pol(s*16,6.04,0,PI);
    block(k,g,0,.487,0,1.32,.975,.55,ink);
    screen(k,M(g,0,1.19,.044,0,-.52),1.32,.536,1);
    keys(k,M(g,0,.97,.295,0,-H),.89,cyan);
  }
  k.light(M(centre,0,.31,1.6),cream,1.14,5);
  // Inertial reference projected in front of the pilot. Fade the
  // alignment reticle after a short check to leave the view unobstructed.
  let check=0;
  const reticle=k.live(merged(k,b=>{
    T(b,I,.7,.009,white,0,48);
    sequence(36,i=>B(b,M(I,0,0,0,0,0,i*TAU/36),0,.794,0,.016,i%3?.092:.17,.015,white));
    for(const s of signs)B(b,I,s*.53,0,0,.54,.017,.02,white);
  },k.glow(cyan)),M(centre,0,0,-3.81));
  k.tick(dt=>{
    check=Math.max(0,check-dt); reticle.visible=check>0;
    reticle.rotation.z=check*check*.13; reticle.scale.setScalar(1+check*.11);
    reticle.material.opacity=Math.min(1,check);
  });
  k.spot('align',k.pol(120,4.87,1.22),1.9,'Align flight sight',ctx=>{
    check=8;ctx.tone(442,.6,.07,'sine',880);ctx.toast('Sight alignment check');
  });
  item(k,'mug',k.pol(113,4.62,1.37),blue); item(k,'lens',k.pol(-64,5.7,1.68),cyan);
  item(k,'probe',k.pol(-121,4.84,2.3));
}

export function turret(k) {
  const i=+k.id.at(-1), col=[amber,0xff7151,0xaceaff,mint][i], a=45+i*90;
  const f=k.pol(a,0,0,PI);
  drum(k,f,.074,1.22,.148,ink);
  drum(k,f,.17,1.067,.083,steel);
  ring(k,f,.159,1.136,.032,col,.83);
  sequence(20,j=>B(k,radial(f,j,20,.96,.223),0,0,0,.058,.032,.152,j%5?caseBlue:col,j%5?0:.85));
  chair(k,M(f,0,.211,.12),col);
  for(const s of signs){
    const g=M(f,s*.776,.211,-.64,-s*.645);
    block(k,g,0,.395,0,.57,.79,.51,caseBlue);
    k.soft(g,.71,.18,.72,steel,.067,0,0,.843);
    screen(k,M(g,0,1.058,-.1,0,-.56),.59,.377,(i+(s>0?1:0))%4,col);
    const joy=M(g,0,.9,.245,0,.21);
    C(k,joy,0,.066,0,.111,.16,ink,0,10);
    C(k,joy,0,.202,0,.061,.276,caseBlue,0,8);
    O(k,joy,0,.356,0,.075,.069,.081,fire,.7);
    const q=k.pol(a+35*s,3.124,1.68,PI);
    B(k,q,0,0,-.18,.57,2.38,.29,caseBlue);
    B(k,q,0,.168,-.018,.379,1.54,.088,steel);
    for(let j=0;j<7;j++)B(k,q,0,.738-j*.185,.053,.264,.092,.084,(j+i)%5?ink:col,(j+i)%5?0:.91);
    k.rail(M(q,s*.21,-.96,.069,PI),M(q,s*.21,.48,.069,PI),fire);
    cable(k,q,[[0,1.096,-.08],[0,1.4,.136],[0,1.76,.353],[0,2.061,.61],[0,2.458,.821]],.072,ink);
    // Twin hydraulic actuators, trunnions and an emergency hand wheel.
    const p=M(f,s*1.62,0,.48);
    drum(k,p,.805,.288,1.61,caseBlue,0,16);
    for(const y of [.29,1.35,1.53]) C(k,p,0,y,0,.31,.089,brass);
    C(k,p,0,1.86,0,.164,.62,steel);
    beam(k,p,[0,2.12,0],[s*1.18,2.91,.73],.259,.32,caseBlue,0,true);
    k.rail(M(p,-s*.36,.36,0,-s*H),M(p,-s*.36,1.34,0,-s*H),col);
    cable(k,p,[[0,1.5,.23],[0,1,.59],[0,.39,.61],[s*.92,.28,.66]],.053,fire);
    const side=k.pol(a+180+s*52,2.685,1.46,PI);
    if((i%2===0)===(s>0))rack(k,side,1.28,2.12,col,5);
    else {
      block(k,side,0,0,0,1.28,1.72,.44,caseBlue);
      for(let j=0;j<3;j++){
        const d=M(side,0,(j-1)*.52,.23,0,0,H);
        C(k,d,0,0,0,.186,.99,steel);
        for(const y of [-.388,.388])C(k,d,0,y,0,.201,.09,col);
      }
    }
  }
  // Reflex sight on a sight bridge, open centre with etched holographic ticks.
  const sight=M(f,0,1.73,-1.306);
  C(k,f,0,.641,-1.306,.108,1.282,ink);
  k.post(M(f,0,.641,-1.306),.108,.641);
  T(k,sight,.486,.069,caseBlue);
  T(k,M(sight,0,0,.049),.486,.031,brass);
  T(k,sight,.405,.009,col,.99);
  sequence(24,j=>{
    const g=M(sight,0,0,0,0,0,j*TAU/24);
    B(k,g,0,.374,0,.011,j%6?.047:.128,.018,col,.93);
  });
  const cross=k.live(merged(k,b=>{
    T(b,I,.079,.007,white,0,18);
    for(let j=0;j<4;j++) B(b,M(I,0,0,0,0,0,j*H),0,.161,0,.01,.133,.012,white);
  },k.glow(col,1.72)),sight);
  k.tick((dt,t)=>cross.scale.setScalar(.91+.14*Math.sin(t*2)));
  k.solid(sight,.5,.5,.069);
  k.light(M(f,0,2.5,-.51),col,1.1,3.8);
  k.spot(k.id,M(f,0,1.19,.281),1.85,'Take gunner seat',null);
  item(k,'nut',M(f,1.186,.57,-.062),brass); item(k,'chip',M(f,-1.16,1.28,.73),col);
  item(k,'lens',M(f,1.11,1.61,-.559),col);
}

export function arrayDeck(k) {
  const s=k.id==='starArray'?1:-1, col=s===1?amber:mint;
  const f=k.pol(s*90,0,0,PI);
  const desk=M(f,0,0,-2.16);
  consoleDesk(k,desk,2.122,col,3); chair(k,M(desk,0,0,1.21),col);
  k.spot('solar',M(desk,0,1.24,.689),2,'Aim solar arrays',null);
  k.light(M(f,0,2.38,-1.11),col,.98,5);
  for(const d of signs) {
    const g=M(desk,d*1.47,0,.437,-d*.71);
    block(k,g,0,.421,0,.803,.843,.632,steel);
    screen(k,M(g,0,1.032,-.03,0,-.69),.825,.638,d<0?2:1);
    keys(k,M(g,0,.893,.269,0,-H),.64,col);
    // Azimuth handwheels flank the window. Their shafts disappear into
    // the gimbal housing between the panes.
    const p=k.pol(90*s+32*d,4.436,1.63,PI);
    block(k,p,0,0,-.246,.57,2.88,.439,caseBlue);
    C(k,M(p,0,0,.07,0,H),0,0,0,.147,.31,steel);
    T(k,M(p,0,0,.247),.334,.034,brass,0,24);
    for(let j=0;j<3;j++)B(k,M(p,0,0,.243,0,0,j*TAU/3),0,.16,0,.041,.33,.041,steel);
    for(const x of [-.17,.17])B(k,p,x,.847,.008,.077,.896,.074,col,.84);
    k.rail(M(p,0,-1.26,.095,PI),M(p,0,-.58,.095,PI),fire);
    const q=k.pol(90*s+117*d,4.234,1.57,PI);
    rack(k,q,1.85,2.71,col,7);
    for(const x of [-.48,.48]) cable(k,q,[[x,1.2,0],[x,1.76,.014],[x*.8,2.69,.58],[x*.3,3.09,.61]],.071,x<0?brass:ink);
    k.light(M(q,0,1.1,1.17),cream,.72,4);
    // Reclined side observation pads below the glass.
    const h=k.pol(s*90+d*68,3.378,0,PI);
    block(k,h,0,.31,0,1.994,.62,.845,caseBlue);
    for(let i=0;i<3;i++) k.soft(h,.632,.149,.881,cream,.058,0,(i-1)*.66,.691);
    k.rail(M(h,-.924,.509,.532,PI),M(h,.924,.509,.532,PI),col);
  }
  // Thermal screens stowed above the side panes.
  for(const d of signs) {
    const p=k.pol(90*s+66*d,4.35,3.556,PI,-.44);
    B(k,p,0,0,0,3.1,.382,.406,caseBlue);
    C(k,M(p,0,0,.19,0,0,H),0,0,0,.156,2.753,white,0,12);
    for(const x of [-1.22,-1.13,1.13,1.22])B(k,p,x,0,.204,.052,.377,.377,brass);
    const q=k.pol(90*s+32*d,3.91,4.39,PI,-.69);
    screen(k,q,1.36,.639,d<0?0:1);
    for(const x of [-.56,.56])B(k,q,x,0,-.199,.116,.881,.338,steel);
    k.solid(q,.71,.372,.16);
  }
  // Ephemeris model driven by a pair of opposed sun vanes.
  const pedestal=M(f,s*2.73,0,.555);
  drum(k,pedestal,.09,.643,.18,steel); drum(k,pedestal,.69,.316,1.2,caseBlue);
  C(k,pedestal,0,1.28,0,.547,.102,white);
  ring(k,pedestal,1.34,.491,.024,col,.95);
  C(k,pedestal,0,1.536,0,.069,.46,brass);
  rotor(k,M(pedestal,0,1.823,0),b=>{
    O(b,I,0,0,0,.181,.181,.181,amber);
    B(b,I,0,0,0,1.72,.041,.05,steel);
    for(const d of signs)for(let j=0;j<5;j++){
      const g=M(I,d*(.319+.119*j),0,0,0,.76);
      B(b,g,0,0,0,.109,.391,.059,s>0?blue:0x238a82);
      B(b,g,0,0,.038,.046,.362,.024,cyan);
    }
  },t=>t*.17*s);
  k.post(M(pedestal,0,1.79),.84,.249);
  item(k,'probe',M(f,-s*2.81,1.99,.336));item(k,'driver',M(f,s*1.71,1.2,-.873),col);
  item(k,'mug',M(f,.655,1.315,-1.785),white);item(k,'lens',M(f,-s*3.08,.93,-1.35),col);
}

