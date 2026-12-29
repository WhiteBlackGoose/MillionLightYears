import { PI, H, TAU, signs, ink, caseBlue, steel, white, brass, fire, cyan, blue, mint, amber,
  V, I, M, P, sequence, B, C, O, T, block, drum, beam, merged, item, screen, keys, gun, black, alloy, stud, inset, disc, pad, lamps } from './instruments.js';
import { of, SATIN, PLASTIC, SOFT, RUBBER, CLOTH, POWDER } from '../surface.js';

import { strip, loom } from './research.js';

const casing=of(PLASTIC,caseBlue), painted=of(POWDER,0x899aa4);

// The signs are pictures. Local +X on the inner wall follows increasing
// longitude, so the two arrows point to the neighbouring arc rooms.
const routes=[0x88fa72,0x55caff,0xefa65c,0xcc89ff];
function sign(k,f,n,dir) {
  pad(k,f,0,0,0,1.862,1.276,.135,of(PLASTIC,ink),.053,true);
  for(const s of signs) {
    inset(k,f,0,s*.556,.073,1.712,.016,gun);
    for(const d of signs)stud(k,f,s*.869,d*.582,.073,.017,alloy);
  }
  const c=routes[n], m=M(f,-dir*.239,0,.094);
  for(const s of signs)beam(k,m,[dir*.679,s*.24,s*.003],[dir*.932,0,s*.003],.078,.048,c,.95);
  if(n===0){
    // Sprout
    for(const s of signs) {
      beam(k,m,[0,-.34,s*.003],[s*.27,.228,s*.003],.041,.033,c,.81);
      O(k,M(m,s*.182,.094,0,0,0,-s*.631),0,0,0,.106,.29,.031,c,.91);
    }
    B(k,m,0,-.361,0,.573,.048,.045,white,.78);
  } else if(n===1) {
    // Flask
    for(const s of signs) {
      B(k,m,s*.123,.248,0,.046,.351,.044,c,.85);
      beam(k,m,[s*.123,.101,0],[s*.376,-.354,0],.047,.048,c,.87);
    }
    B(k,m,0,-.337,0,.724,.045,.045,c,.87);
    B(k,m,0,-.229,0,.483,.121,.046,white,.82);
    for(const [x,y] of [[-.121,-.056],[.012,.024],[.04,.245]])O(k,m,x,y,0,.043,.043,.021,white,.85,6);
  } else if(n===2){
    // Ringed planet
    O(k,m,0,0,0,.281,.281,.038,c,.86);
    const p=M(m,0,0,.066,0,0,.423).scale(V(1,.231,1));
    T(k,p,.484,.026,white,.841,20);
  } else {
    // Logic die
    B(k,m,0,0,0,.537,.537,.039,c,.86);
    B(k,m,0,0,.034,.372,.372,.03,ink);
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)B(k,M(m,0,0,0,0,0,i*H),(j-1)*.163,.344,0,.041,.134,.043,white,.94);
  }
}

function sling(k,f,w,h,col) {
  // Thin tie-down net over equipment pouches.
  B(k,f,0,0,0,w,h,.073,caseBlue);
  for(const s of signs){
    const bag=M(f,s*w*.235,0,.074);
    pad(k,bag,0,0,0,w*.431,h*.79,.171,of(CLOTH,s<0?0xc1c9c7:0x9daaaa),.083,true);
    inset(k,bag,0,h*.207,.091,w*.379,.023,gun);
    B(k,bag,0,.089,.095,w*.246,.114,.061,of(CLOTH,0x526576));
    inset(k,bag,0,.089,.131,w*.191,.051,black);
    B(k,bag,0,-.178,.101,.131,.082,.043,of(PLASTIC,col));
    for(const d of signs)inset(k,bag,d*.032,-.178,.128,.021,.044,gun);
    for(let i=0;i<4;i++){
      const b=(i-1.5)*w*.222;
      const z=.215+s*.015;
      beam(k,f,[b-s*w*.139,-h*.5,z],[b+s*w*.139,h*.5,z],.021,.025,of(CLOTH,ink));
    }
    B(k,f,0,s*h*.48,.139,w-.015,.057,.237,col);
  }
}

export function lobby(k) {
  const i=+k.id.at(-1), col=routes[i], odd=i%2;
  for(const s of signs){
    const p=k.at(s*3.822,-2.433,0);
    // Keep the landing and the descending iris free. A side-facing
    // service board is visible both from the spoke and the ring.
    block(k,p,0,2.073,-.044,2.022,4.146,.592,caseBlue);
    sign(k,M(p,0,3.027,.294),s>0?(i+1)%4:i,s);
    strip(k,M(p,0,3.934,.252),1.847,col);
    if(s===1) {
      screen(k,M(p,0,1.632,.411,0,-.201),1.565,.783,i,col);
      B(k,p,0,1.019,.419,1.715,.197,.482,steel);
      keys(k,M(p,0,1.153,.496,0,-H),1.348,col);
      for(const d of signs){
        const plate=M(p,d*.771,1.118,.49,0,-H);
        B(k,plate,0,0,.004,.119,.265,.022,casing);
        lamps(k,plate,0,.067,.015,2,d<0?-1:0,white);
        B(k,plate,0,-.037,.018,.091,.106,.022,black);
        B(k,plate,0,-.037,.036,.071,.084,.031,of(PLASTIC,d<0?steel:col));
      }
      k.rail(M(p,-.77,.911,.727,PI),M(p,.77,.911,.727,PI),col);
    } else {
      sling(k,M(p,0,1.301,.292),1.749,1.521,col);
      k.rail(M(p,-.888,.557,.471,PI),M(p,-.888,2.229,.471,PI),brass);
    }
    k.light(M(p,0,3.336,.791),col,.849,3.701);
    const g=k.at(s*3.433,2.218,0,PI);
    if(odd) {
      // Folding jump seats by the spoke.
      for(const x of [-.577,.577]){
        k.soft(g,.924,1.096,.284,of(CLOTH,white),.081,0,x,1.142,-.227);
        pad(k,g,x,.591,.028,.887,.171,.766,of(CLOTH,0x52667d),.068);
        k.seat(M(g,x,.677,.08,PI));
        k.solid(M(g,x,.847,-.044),.466,.837,.419);
        for(const d of signs)B(k,g,x+d*.245,1.178,-.059,.063,1.009,.057,of(CLOTH,col));
        B(k,g,x,.305,-.129,.489,.61,.215,steel);
        B(k,g,x,.703,.117,.412,.047,.145,of(CLOTH,ink));
        for(const d of signs)B(k,g,x+d*.245,.911,-.037,.107,.099,.063,gun);
        B(k,g,x,.73,.117,.123,.039,.127,of(PLASTIC,gun));
      }
    } else {
      // Cylinders for repressurising the vertical passage.
      for(const x of [-.681,0,.681]){
        const r=M(g,x,0,0);
        drum(k,r,.993,.283,1.986,of(POWDER,white),0,28);
        for(const y of [.29,1.657])C(k,r,0,y,0,.311,.114,of(SATIN,col),0,28);
        C(k,r,0,2.027,0,.156,.159,steel,0,20);
        B(k,r,0,1.387,.276,.254,.196,.059,casing);
        lamps(k,r,0,1.426,.306,3,x>0?2:0);
        inset(k,r,0,1.347,.311,.172,.028,gun);
        loom(k,r,[[0,2.076,0],[0,2.427,0],[0,2.601,-.597]],.048,ink);
      }
    }
    k.rail(M(g,-1.183,2.941,-.463,PI),M(g,1.183,2.941,-.463,PI),col);
    for(const y of [3.567,3.911])B(k,g,0,y,-.365,2.666,.24,.427,steel);
    for(let j=0;j<4;j++) strip(k,M(g,(j-1.5)*.618,3.561,-.151),.392,col);
    for(const z of [-.406,.406]) {
      const rail=k.at(s*2.589,z,4.813,0,-H);
      k.rail(M(rail,-1.714),M(rail,1.714),col);
    }
  }
  // Reversible traffic chevrons. The collar remains above the car.
  const gate=k.at(0,0,3.93);
  B(k,gate,0,.744,0,1.475,.677,1.787,caseBlue);
  B(k,gate,0,.344,0,1.582,.164,1.891,steel);
  let hold=0;
  const arrows=merged(k,b=>{
    for(const side of signs) for(let j=0;j<3;j++) {
      const f=M(I,side*.844,0,(j-1)*.519,H*side);
      for(const s of signs)beam(b,f,[-.144*s,.112,0],[0,-.091,0],.064,.047,white);
    }
  },k.glow(col));
  k.live(arrows,M(gate,0,.574),(dt,t)=>{
    hold=Math.max(0,hold-dt);
    arrows.material.opacity=hold?1.47:.617+.361*Math.sin(3*t);
    arrows.material.color.set(hold?amber:col);
  });
  const switchPos=k.at(3.822,-1.815,1.261);
  k.spot('beacon'+i,switchPos,1.57,'Signal junction',ctx=>{
    hold=8;ctx.tone(681-i*70,.47,.077,'sine',1092);ctx.toast('Junction beacon lit');
  });
  item(k,['tomato','sample','lens','chip'][i],k.at(3.752,-1.486,1.246),col);
  item(k,'nut',k.at(-3.208,1.538,2.31),brass);
  item(k,'reel',k.at(-3.374,-1.391,1.221),col);
}

// Run from collar to collar. The side windows occupy the middle of
// each optical bay. Cable looms stay below or above them, service kits
// sit on the piers, and the skylights get their own clear intervals.
export function passage(k) {
  const link=k.id.startsWith('link'), solar=k.id.startsWith('arm'), gun=k.id.startsWith('gunway');
  const index=gun?+k.id.at(-1):+(k.id==='linkS'||k.id==='armPort'||k.id==='spokeB3');
  const col=gun?[amber,fire,cyan,mint][index]:link?[0x57f9c9,0xc17aff][index]:solar?[amber,blue][index]:[cyan,greenBlue][index];
  const n=k.len>25?Math.floor(k.len/8.5):gun?3:4, span=k.len/n;
  const start=-k.len/2+(link?4.514:2.734), end=k.len/2-(link?2.88:2.502);
  const mid=(start+end)/2,len=end-start;
  // Flashing guide pips run inside the rail, never through an opening.
  let rush=0;
  const guide=merged(k,b=>{
    sequence(Math.floor(len/1.76)-1,i=>{
      const x=1.76*i-1.76*Math.floor(len/1.76)/2;
      for(const side of signs)B(b,I,x,0,side*(k.w-.193),.347,.029,.035,white);
    });
  },k.glow(col,.94));
  const g=k.at(mid,0,.634), along=V(1,0,0).transformDirection(g);
  k.live(guide,g,(dt,t)=>{
    rush=Math.max(0,rush-dt);
    guide.position.copy(P(g)).addScaledVector(along,(t*(rush?4.7:1.084))%1.76);
    guide.material.color.set(rush?white:col);
  });
  for(const side of signs){
    const p=k.at(mid,side*(k.w-.061),0,side>0?PI:0);
    B(k,p,0,.634,.026,len,.149,.136,ink);
    inset(k,p,0,.634,.099,len-.137,.014,col,.49);
    for(const d of signs)inset(k,p,0,.634+d*.041,.099,len-.137,.014,steel);
    k.rail(M(p,-len/2,.509,.061,PI),M(p,len/2,.509,.061,PI),col);
    const z=side*(k.w-.301), high=k.h-.391;
    // The pair of pipes rides the upper bevel, clear of roof panes.
    for(let j=0;j<(link?1:2);j++){
      const r=solar?.093:.071;
      C(k,k.at(mid,z+side*.151*j,high-.142*j,0,0,H),0,0,0,r,len,j===0?alloy:of(RUBBER,col),0,16);
    }
    for(const x of [start,end]) {
      B(k,k.at(x,z,high),0,-.06,side*.084,.157,.293,.386,caseBlue);
      B(k,k.at(x,side*(k.w-.085),.558),0,0,0,.192,.291,.181,steel);
    }
  }
  const pier=(x,i)=>{
    const dir=(index+i)%2?1:-1, w=gun?1.218:link?2.092:1.863;
    const f=k.at(x,dir*(k.w-.05),k.h/2,dir>0?PI:0);
    // Some stations have service pouches, others pipe junctions, manual
    // valves or magazines. A solid never protrudes more than .32 m.
    if(!gun&&(i+index)%3===1) {
      sling(k,f,w,1.178,col);
      k.solid(M(f,0,0,.094),w*.5,.593,.135);
    } else if(gun) {
      block(k,f,0,0,.035,w,1.29,.211,caseBlue);
      for(let j=0;j<5;j++){
        const d=M(f,(j-2)*.204,0,.165);
        C(k,d,0,0,0,.081,.971,steel,0,16);
        C(k,d,0,.336,0,.09,.121,of(PLASTIC,col),0,16);
        B(k,d,0,-.371,.077,.113,.057,.036,ink);
        stud(k,d,0,-.371,.101,.018,alloy);
        C(k,d,0,-.443,0,.092,.057,gun,0,16);
      }
    } else {
      block(k,f,0,0,.043,w,1.271,.184,steel);
      B(k,f,0,0,.144,w-.121,1.142,.092,caseBlue);
      const stack=M(f,-w*.238,0,.19);
      B(k,stack,0,0,.006,.764,.936,.034,of(SATIN,gun));
      for(let j=0;j<5;j++){
        const plate=M(stack,0,.344-j*.172,.023);
        B(k,plate,0,0,.008,.712,.143,.031,j===index?painted:casing);
        for(let l=0;l<9;l++)inset(k,plate,-.125+l*.032,0,.029,.015,.083,black);
        B(k,plate,-.244,0,.029,.114,.089,.035,black);
        B(k,plate,-.244,0,.053,.087,.063,.029,of(PLASTIC,j===index?col:steel));
        lamps(k,plate,.237,0,.024,2,j===index?0:-1,white);
      }
      for(const d of signs)for(const e of signs)stud(k,f,d*(w/2-.111),e*.503,.196,.019,alloy);
      if(link){
        for(const d of signs){
          const g=M(f,w*.182,d*.313,.206);
          B(k,g,0,0,0,.453,.273,.069,painted);
          B(k,g,0,0,.036,.302,.109,.043,ink);
          B(k,g,0,.023,.062,.243,.047,.039,of(SOFT,gun));
        }
        strip(k,M(f,w*.182,0,.19),.486,col);
      } else {
        const h=M(f,w*.228,0,.236);
        disc(k,h,0,0,-.041,.182,.053,gun,24);
        disc(k,h,0,0,-.019,.113,.078,alloy,20);
        T(k,h,.374,.039,of(SOFT,col),0,32);
        for(let j=0;j<3;j++){
          const arm=M(h,0,0,0,0,0,j*TAU/3);
          B(k,arm,0,.203,0,.063,.334,.048,painted);
          B(k,arm,0,.322,0,.089,.052,.059,gun);
        }
        disc(k,h,0,0,.026,.072,.036,gun,16);
        stud(k,h,0,0,.049,.043,alloy);
      }
    }
    const p=k.at(x,-dir*(k.w-.116),k.h/2,dir<0?PI:0);
    k.rail(M(p,-.41,-.651,0,PI),M(p,-.41,.648,0,PI),col);
    for(const s of signs){
      const h=k.at(x,s*(k.w-.243),k.h-.542);
      B(k,h,0,0,s*.029,.168,.298,.387,caseBlue);
      strip(k,M(h,0,-.149,0,H,H),.233,col);
    }
    if(i===1){
      k.spot('launch-'+k.id,M(p,-.413,-.127,.061),1.443,'Push down passage',ctx=>{
        rush=3.116;ctx.tone(171,.418,.078,'triangle',561);
        if(ctx.person&&!ctx.heavy)ctx.person.v.addScaledVector(along,4.831);
        else ctx.toast('Guide lights on');
      });
    }
  };
  for(let i=1;i<n;i++) pier((i-n/2)*span,i);
  if(link) {
    // Rungs on the diagonal tube's underside for climbing in free fall.
    const count=Math.floor(len/.879);
    sequence(count,i=>{
      const f=k.at(mid+(i+.5-count/2)*.879,0,.116);
      // Keep the centre clear by using the lower bevels only.
      for(const s of signs) B(k,f,0,.212,s*1.389,.078,.073,.243,i%5?steel:of(SOFT,col));
    });
  } else if(!solar) {
    const p=k.at(mid,0,k.h-.088);
    B(k,p,0,0,0,len,.188,.512,caseBlue);
    for(const z of [-.146,.146])strip(k,M(p,0,-.094,z,0,H),len-.024,gun?fire:cyan,.592);
    for(let j=0;j<6;j++)B(k,p,(j-2.5)*len/6,-.084,0,.102,.234,.584,steel);
  }
  item(k,gun?'chip':solar?'driver':'reel',k.at(mid,1.157,1.54),col);
  item(k,'nut',k.at(start+1.092,-1.165,1.259),brass);
  item(k,link?'sample':'chip',k.at(end-.882,1.14,2.146),col);
}
const greenBlue=0x44c39d;

