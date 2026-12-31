// Habitat fittings. Metres, deck at y=0, service face towards +Z.
// The same fasteners, radial deck sockets and two-shot mouldings recur at
// different scales. Colour belongs to the removable part of each assembly.
import { BufferGeometry, Float32BufferAttribute, Quaternion, CatmullRomCurve3, TubeGeometry, SphereGeometry } from 'three';
import { I, V, M, H, PI, TAU, signs, sequence, B, C, O, T, ring, pad, disc, stud, inset, vent,
  cyan, mint, amber, white, red, blue } from '../station/rooms/instruments.js';
import { turned, rail, brace, net, sleeve, belt } from './restraints.js';
import { loom, strip } from '../station/rooms/research.js';
import { of, PAINT, SATIN, METAL, POWDER, RUBBER, SOFT, CLOTH, CERAMIC, GLASSY } from '../station/surface.js';
import * as Flora from '../station/flora.js';
import { TEAM } from '../versus/forge.js';

const { sin, cos, sqrt, min, max, abs } = Math;
const ice = of(POWDER,0xdbe3e3), pearl = of(CERAMIC,0xf5f4ec), ash = of(SATIN,0x879baa),
  titanium = of(METAL,0xbccbd3), gun = of(SATIN,0x364859), ink = of(POWDER,0x182634),
  rubber = of(RUBBER,0x0d151e), gel = of(SOFT,0x263645), cloth = of(CLOTH,0xc0cdd1),
  glass = of(GLASSY,0x092033), orange = of(PAINT,0xff682b), weave = TEAM, reef = 0x188ca5, warm = 0xffe2b8;
const strapBlue=of(CLOTH,0x365679), root=I;
const up = (f,x=0,y=0,z=0) => M(f,x,y,z,0,-H);
const spin = (f,a) => M(f,0,0,0,0,0,a);
const scale = (f,x,y=x,z=x) => f.clone().scale(V(x,y,z));
const rows = (n,fn) => Array.from({length:n},(_,i)=>fn(i,i/(n-1)));
const around = (n,fn) => sequence(n,i=>fn(i*TAU/n,i));
const flat = (k,f,x,y,z,w,h,d,c,r=.055) => pad(k,up(f,x,y,z),0,0,0,w,d,h,c,r);
const face = (k,f,x,y,z,w,h,d,c,r=.035) => pad(k,f,x,y,z,w,h,d,c,r,true);
const wheel = (k,f,y,r,h,c,n=32) => C(k,f,0,y,0,r,h,c,0,r>.3?max(64,n):n);
const loop = (k,f,y,R,r,c,e=0) => ring(k,f,y,R,r,c,e,R>.3?72:36);

// Closed sweeps. Station loops wind CCW as seen from the outgoing end.
// Average unit tangents, so long straight runs don't pull a bevel flat.
function skin(k,f,loops,c,closed=false,e=0) {
  const p=[], ns=[], ix=[], m=loops.length, n=loops[0].length;
  const tangent=(a,b,d)=>b.clone().sub(a).normalize().add(d.clone().sub(b).normalize());
  loops.forEach((row,j)=>row.forEach((v,i)=>{
    const a=j?j-1:closed?m-1:0, b=j<m-1?j+1:closed?0:j;
    const normal=tangent(row[(i+n-1)%n],v,row[(i+1)%n]).cross(tangent(loops[a][i],v,loops[b][i])).normalize();
    p.push(...v.toArray()); ns.push(...normal.toArray());
    if(j<m-1||closed){
      const l=j*n+i,r=j*n+(i+1)%n,t=(b-j)*n;
      ix.push(l,r,l+t,l+t,r,r+t);
    }
  }));
  if(!closed) for(const j of [0,m-1]){
    const row=loops[j], start=p.length/3, a=row[0];
    const normal=row[1].clone().sub(a).cross(row[n-1].clone().sub(a)).normalize().multiplyScalar(j?1:-1);
    for(const v of row){p.push(...v.toArray());ns.push(...normal.toArray());}
    for(let i=1;i<n-1;i++) ix.push(start,start+i+(j?0:1),start+i+(j?1:0));
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(p,3));
  g.setAttribute('normal',new Float32BufferAttribute(ns,3));
  g.setIndex(ix); k.put(g,f,c,e);
}
function contour(w,h,r,n=5){
  r=min(r,w*.499,h*.499);
  return rows(4*(n+1),i=>{
    const j=Math.floor(i/(n+1)), a=(j+i%(n+1)/n)*H;
    return [(j===0||j===3?1:-1)*(w/2-r)+r*cos(a),(j<2?1:-1)*(h/2-r)+r*sin(a)];
  });
}
// Section [height,width,depth,corner radius,fore shift,side shift].
function hull(k,f,sections,c,closed=false,n=5){
  skin(k,up(f),sections.map(([y,w,d,r,z=0,x=0])=>contour(w,d,r,n).map(([a,b])=>V(x+a,b-z,y))),c,closed);
}
function pillow(k,f,w,h,d,c,r=.09){
  const b=min(d*.39,r*.63,w*.12,h*.12);
  skin(k,f,rows(10,(i,t)=>{
    const a=(t-.5)*PI, q=b*(1-cos(a));
    return contour(w-2*q,h-2*q,r-q,6).map(([x,y])=>V(x,y,sin(a)*d/2));
  }),c);
}
// Bends about X; the neutral axis goes through the given [y,z] points.
function flex(k,f,path,w,h,c,n=16){
  const curve=new CatmullRomCurve3(path.map(([y,z])=>V(0,y,z)));
  const section=contour(w,h,min(w,h)*.32,3);
  skin(k,f,rows(n+1,(i,t)=>{
    const p=curve.getPoint(t),d=curve.getTangent(t);
    return section.map(([x,y])=>V(x,p.y+y*d.z,p.z-y*d.y));
  }),c);
}
function rod(k,f,a,b,r,c,r1=r,n=12){
  const v=V(...a),d=V(...b).sub(v),l=d.length();
  const g=M(f,...v.addScaledVector(d,.5).toArray());
  g.multiply(I.clone().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(V(0,1),d.normalize())));
  k.cyl(g,r,r1,l,c,0,n);
}
function pipe(k,f,path,r,c,n=12,sides=8,e=0){
  k.put(new TubeGeometry(new CatmullRomCurve3(path.map(p=>V(...p))),n,r,sides),f,c,e);
}
function lock(k,f,r=.017){
  disc(k,f,0,0,0,r,.012,rubber,16);
  disc(k,f,0,0,.009,r*.68,.01,titanium,6);
  stud(k,f,0,0,.019,r*.32,ink);
}
function hinge(k,f,r=.052){
  disc(k,f,0,0,0,r,.036,ink,28);
  disc(k,f,0,0,.018,r*.82,.018,titanium,24);
  disc(k,f,0,0,.028,r*.62,.014,gun,22);
  lock(k,M(f,0,0,.036),r*.38);
  inset(k,f,0,r*.69,.033,r*.15,r*.22,orange);
}
function tag(k,f,w=.13,c=orange){
  face(k,f,0,0,0,w,w*.3,.012,ink,.01);
  inset(k,f,-w*.31,0,.011,w*.19,w*.19,c);
  sequence(3,i=>inset(k,f,w*.09,(1-i)*w*.065,.011,w*(.5-.09*i),w*.03,ice));
}
const grip=rail;
function dial(k,f,a,c){
  wheel(k,f,.021,.054,.042,gun,16);
  wheel(k,f,.057,.043,.039,c,18);
  inset(k,up(M(f,0,0,0,a),0,.078,.024),0,0,0,.009,.028,ice);
}
function monitor(k,f,w,h,c=cyan){
  pad(k,f,0,0,-.015,w,h,.044,gun,.024);
  pad(k,f,0,0,.009,w-.018,h-.018,.016,glass,.018);
  const a=M(f,-w*.23,0,.023),r=min(w*.16,h*.34);
  T(k,a,r,.005,reef,0,32); T(k,spin(a,.45),r*.76,.006,c,1.15,20,PI*1.35);
  disc(k,a,0,0,.005,r*.26,.01,c,20,1);
  sequence(6,i=>{
    const x=w*.16,y=(2.5-i)*h*.112;
    inset(k,f,x,y,.022,w*.4,h*.049,0x20485c);
    const l=w*(.16+.2*abs(sin(i*2+.1)));
    inset(k,f,x+(l-w*.4)/2,y,.027,l,h*.049,i===4?amber:c,1);
  });
}
function dock(k,f,r){
  const n=r>.3?72:40;
  wheel(k,f,.019,r,.038,rubber,n);
  turned(k,f,[[0,.013],[r*.97,.013],[r*.97,.038],[r*.89,.057],[r*.67,.057],[r*.6,.074],[0,.074]],gun,n);
  loop(k,f,.056,r*.69,.007,titanium);
  around(8,(a,i)=>{
    const m=up(M(f,0,0,0,a),0,.058,r*.802);
    if(i%2) lock(k,m,min(.018,r*.087));
    else inset(k,m,0,0,.005,r*.23,.012,orange);
  });
}
export const NAMES = {
  throne: 'Flight harness', chandelier: 'Light cluster', fireplace: 'Plasma hearth',
  piano: 'Synthesizer console', shelf: 'Data and book rack', chest: 'Cargo case',
  rug: 'Deck mat', painting: 'Living picture', catbed: 'Cat capsule', fountain: 'Water loop',
  statue: 'First spacewalk', jukebox: 'Music station', bath: 'Air bath', banner: 'Mission banner',
  kitchen: 'Galley', bar: 'Drink and meal station', bunk: 'Stacked berths', hammock: 'Sleep sling'
};

// The saddle is open at the front. Pull the two cuffs out to release.
function seat(k,w,h,d,y,places,arms,command=false){
  const gap=w/places;
  flat(k,I,0,.03,0,w-.025,.06,d-.02,gun,.075);
  flat(k,I,0,.061,0,w-.069,.013,d-.063,ink,.044);
  for(const s of signs)for(const t of signs)lock(k,up(I,s*(w/2-.063),.067,t*(d/2-.059)),.012);
  for(let i=0;i<places;i++){
    const f=M(I,(i+.5-places/2)*gap),a=min(.64,gap-.075),z=-d*.34;
    pad(k,f,0,y/2,z,a*.48,y,.087,ice,.052);
    vent(k,f,0,y*.46,z+.047,a*.33,.103,5);
    flat(k,f,0,y-.09,0,a,.068,d*.4,gun);
    for(const s of signs){
      const x=s*(a*.5-.034);
      rod(k,f,[x,.065,z],[x,y-.071,0],.025,titanium);
      rod(k,f,[x,.054,z],[x,.104,z+.014],.042,gun);
      rod(k,f,[x,y-.086,0],[x,y-.087,d*.193],.027,gun);
      if(places>1)disc(k,f,x,y-.085,.019,.043,.042,gun,14);
      else hinge(k,M(f,x,y-.085,.009),.043);
      pillow(k,up(f,s*a*.23,y-.041,.014),a*.426,d*.396,.082,weave,.064);
      pipe(k,f,[[x,y-.08,.012],[x,y+.025,.012],[x*.69,min(h-.045,y+.111),.023],[x*.21,min(h-.045,y+.096),.046]],.02,orange);
      if(h-y>.09)rod(k,f,[x*.72,min(y+.098,h-.039),.023],[x*.2,min(y+.091,h-.039),.046],.036,gel);
      rail(k,up(f,s*a*.23,.065,d*.298),a*.29,orange,.079,.012);
    }
    if(h-y>.18){
      pad(k,f,0,(y+h)/2,z,a,h-y,.096,ice,.067);
      pillow(k,M(f,0,(y+h)/2,z+.065),a*.88,h-y-.04,.088,weave);
      belt(k,M(f,0,y+.151,z+.123),a*.88);
      for(const s of signs){
        B(k,f,s*a*.366,(y+h)/2,z+.112,.019,h-y-.111,.012,gel);
        B(k,f,s*a*.366,h-.093,z+.122,.041,.067,.018,ash);
      }
    }
    if(arms)for(const s of signs){
      if(i!==(s<0?0:places-1))continue;
      const x=s*(gap/2-.055);
      rod(k,f,[s*a*.37,y-.083,0],[x,y+.183,z],.032,gun);
      pad(k,f,x,y+.168,z,.08,.297,.082,gun);
      rail(k,M(f,x,y+.165,z,0,0,H),.204,titanium,d*.53);
      rod(k,f,[x,y+.267,z+d*.144],[x,y+.267,z+d*.442],.033,gel);
    }
    if(command){
      for(const s of signs){
        pad(k,M(f,s*.165,y+.794,z+.13,0,0,-s*.105),0,0,0,.076,1.022,.035,strapBlue);
        hinge(k,M(f,s*.215,h-.067,z+.135),.045);
        const g=M(f,s*.406,1.063,z,-s*.48,-.3);
        pad(k,g,0,0,0,.253,.367,.117,gun,.062);
        monitor(k,M(g,0,0,.081),.22,.291);
      }
      belt(k,M(f,0,y+.41,z+.164),.57);
      pillow(k,M(f,0,h-.136,z+.142),.364,.217,.132,gel);
    }
  }
}

function drink(k,f,c){
  // The bottle snaps into a spring collar. The tube ends in a bite valve.
  C(k,f,0,.134,0,.073,.221,c);
  for(const y of [.041,.229,.256])C(k,f,0,y,0,.078,.024,gun);
  C(k,f,0,.273,0,.048,.024,ice);
  pipe(k,f,[[0,.274,0],[0,.331,.008],[.013,.35,.069],[.018,.35,.115]],.009,titanium);
  rod(k,f,[.018,.35,.095],[.018,.35,.141],.014,orange);
  for(const y of [.057,.191]){
    C(k,f,0,y,0,.079,.026,titanium);
    flat(k,f,0,y,-.09,.092,.026,.13,gun);
  }
  tag(k,M(f,0,.128,.074),.084);
}
export function service(k,f,w){
  pad(k,f,0,0,-.013,w,.567,.172,ink,.06);
  for(const s of signs){
    const g=M(f,s*w*.264);
    pad(k,g,0,0,.061,w*.444,.475,.062,ash,.043);
    if(s<0){
      pad(k,g,0,.023,.104,w*.394,.321,.05,glass,.042);
      for(let j=-1;j<2;j++)inset(k,g,0,.02+.075*j,.131,w*.3,.013,amber,.75);
      latch(k,scale(M(g,w*.177,0,.13),.71));
      vent(k,g,0,-.182,.096,w*.291,.05,3);
    }else{
      for(const a of signs)drink(k,M(g,a*w*.098,-.215,.214),a>0?reef:ice);
      strip(k,M(g,0,.201,.111),w*.308,warm,1);
    }
  }
}
function meal(k,w,h,d,round=false){
  const y=h-.049;
  if(round)rotary(k,.582,y);
  else{
    top(k,I,w,y,d);
    casing(k,I,w*.48,y-.09,d*.43,gun);
    for(const s of signs){
      const m=M(I,0,0,0,s===1?0:PI);
      rail(k,M(m,0,.123,d*.198),w*.431,titanium,d*.22,.022);
      rail(k,M(m,0,y-.081,d*.43),w*.544,orange,d*.046,.013);
      vent(k,m,0,y*.47,d*.22,w*.215,h*.116);
    }
  }
  around(round?4:2,a=>{
    const f=M(I,0,y,0,a),z=d*.263,b=round?.38:w*.474;
    flat(k,f,0,.005,z,b,.01,d*.226,gel,.044);
    for(const s of signs){
      const g=up(f,s*b*.41,.011,z);
      disc(k,g,0,0,0,.035,.01,gun,20);
      disc(k,g,0,0,.007,.024,.01,ash,20);
      face(k,g,-s*.031,0,.02,.094,.035,.014,orange);
    }
  });
}
function terminals(k){
  casing(k,M(I,0,0,-.193),1.338,.589,.321,TEAM);
  brace(k,M(I,0,0,-.05),.78,.498,.318);
  const g=M(I,0,.696,.084,0,.289);
  flat(k,g,0,0,0,1.58,.096,.48,ice);
  keyboard(k,M(g,0,.044,.032));
  for(const s of signs){
    const m=M(I,s*.49);
    rod(k,m,[0,.443,-.231],[0,1.002,-.279],.049,gun);
    hinge(k,M(m,0,.845,-.26));
    loom(k,m,[[.049,.5,-.211],[.09,.788,-.274],[.057,1.025,-.333],[0,1.022,-.266]],.012,orange);
    rail(k,M(g,s*.649,.045,0,0,-H,H),.25,orange,.066);
    belt(k,scale(M(g,s*.292,.099,.026,0,-H,H),.67),.343);
    monitor(k,M(m,s*.03,.986,-.179,-s*.41,-.193),.443,.332,s<0?cyan:mint);
    vent(k,g,s*.48,0,.244,.234,.056,3);
  }
  monitor(k,M(I,0,.985,-.259,0,-.193),.689,.399);
  pad(k,I,0,.948,-.322,1.029,.183,.098,gun);
}

// Feedstock travels from the two side cassettes through flexible returns
// into the annular manifold. The beam starts between the three pole tips.
export const BUILDER_TIP = [0,.061,-.244];
export function builder(k){
  const gripFrame=M(I,0,0,.004,0,-.18), bore=M(I,0,.061,-.144,0,H);
  flat(k,gripFrame,0,-.002,0,.052,.156,.064,gel,.021);
  flat(k,gripFrame,0,-.069,0,.062,.037,.078,orange,.018);
  sequence(4,i=>flat(k,gripFrame,0,-.041+i*.015,0,.057,.007,.067,rubber,.023));
  flex(k,I,[[-.024,-.017],[-.027,-.058],[-.019,-.072],[.024,-.093]],.014,.009,titanium);
  flex(k,I,[[.031,-.052],[.005,-.05],[-.012,-.042]],.015,.009,orange);
  pad(k,I,0,.057,-.054,.086,.084,.205,ink,.022);
  pad(k,I,0,.081,-.047,.096,.053,.17,ice,.019);
  pad(k,I,0,.031,-.1,.099,.042,.087,orange,.017);
  for(const s of signs){
    const c=s<0?cyan:amber, f=M(bore,s*.05,0,-.006);
    turned(k,f,[[0,.013],[.017,.013],[.019,.02],[.019,.128],[.014,.135],[0,.135]],gun,28);
    wheel(k,f,.075,.02,.073,s<0?reef:orange);
    for(const y of [.034,.116]){
      wheel(k,f,y,.022,.014,ice);
      loop(k,f,y,.021,.0027,titanium);
    }
    const label=M(I,s*.066,.079,-.067,s*H,-.644);
    pad(k,label,0,0,0,.066,.015,.008,rubber,.004);
    sequence(7,i=>inset(k,label,.024-i*.008,0,.009,.005,.007,i<5?c:gun,i<5?1:0));
    disc(k,I,s*.049,.055,-.132,.009,.012,titanium,16);
    disc(k,I,s*.031,.041,-.173,.009,.017,gun,16);
    loom(k,I,[[s*.048,.056,-.125],[s*.066,.043,-.144],[s*.059,.026,-.175],[s*.031,.041,-.168]],.005,s<0?0x48bace:0xff6a23);
  }
  pad(k,I,0,.105,-.061,.054,.013,.112,gun,.006);
  sequence(10,i=>pad(k,M(I,0,.114,-.106+i*.01,0,-.22),0,0,0,.048,.016,.005,titanium,.003));
  const hud=M(I,0,.067,.048,0,-.27);
  pad(k,hud,0,0,-.003,.094,.069,.032,orange,.013);
  monitor(k,scale(M(hud,0,0,.014),.29),.3,.205);
  wheel(k,bore,-.002,.045,.059,gun);
  for(let i=0;i<5;i++) wheel(k,bore,-.004+i*.008,.051,.0045,titanium);
  turned(k,bore,[[0,-.036],[.036,-.036],[.051,-.026],[.052,-.014],[.048,.007],[0,.007]],ice,48);
  wheel(k,bore,-.045,.022,.03,ink);
  loop(k,bore,-.055,.019,.004,cyan,1.35);
  O(k,bore,0,-.077,0,.023,.024,.023,cyan,1.65,26);
  around(3,a=>{
    const f=spin(M(I,0,.061,-.144),a+PI);
    flex(k,f,[[.033,-.016],[.053,-.04],[.06,-.07],[.049,-.106]],.029,.025,orange);
    flex(k,f,[[.046,-.024],[.063,-.043],[.069,-.069],[.061,-.095]],.021,.013,ice);
    pad(k,M(f,0,.046,-.105,0,-.39),0,0,0,.028,.027,.039,gun,.008);
    disc(k,f,0,.044,-.126,.011,.014,titanium,20);
    disc(k,f,0,.044,-.134,.008,.008,cyan,18,1.6);
    rod(k,f,[0,.052,-.07],[0,.034,-.108],.007,titanium);
    O(k,f,0,.031,-.11,.007,.007,.009,cyan,1.4);
    for(const s of signs) hinge(k,scale(M(f,s*.012,.052,-.044,s*H),.21));
  });
}

// Worktops share a rebated edge, a dark impact strip and a service spine.
function top(k,f,w,y,d,c=TEAM){
  hull(k,M(f,0,y),[[-.111,w-.21,d-.15,.09],[-.097,w-.11,d-.086,.12],[-.06,w-.015,d-.012,.13],[-.029,w-.02,d-.02,.13]],gun);
  flat(k,f,0,y-.045,0,w,.026,d,titanium,.135);
  hull(k,M(f,0,y),[[-.038,w-.044,d-.046,.117],[-.021,w-.009,d-.012,.131],[-.007,w-.012,d-.016,.129],[0,w-.038,d-.038,.12]],c);
  for(const s of signs){
    const g=M(f,0,y-.078,s*(d/2-.035),s>0?0:PI);
    face(k,g,0,0,0,.4,.046,.039,ink);
    tag(k,M(g,-.096,0,.021),.11);
    for(let i=0;i<4;i++)inset(k,g,.043+i*.032,0,.025,.02,.009,i?ash:mint,i?0:1);
  }
}

function rotary(k,r,y){
  dock(k,I,r*.59);
  loop(k,I,.18,r*.739,.021,titanium);
  around(4,a=>rod(k,M(I,0,0,0,a),[0,.168,.104],[0,.18,r*.739],.017,gun));
  turned(k,I,[[0,.056],[.16,.056],[.157,.092],[.108,.164],[.098,y-.202],[.206,y-.115],[0,y-.115]],ice,48);
  wheel(k,I,.296,.107,.213,gun);
  for(const h of [.185,.406])loop(k,I,h,.107,.012,titanium);
  turned(k,I,[[0,y-.171],[r*.53,y-.171],[r*.936,y-.108],[r,y-.067],[r,y-.028],[r*.983,y-.012],[0,y-.012]],ink,80);
  loop(k,I,y-.034,r-.003,.009,titanium);
  wheel(k,I,y-.015,r-.023,.03,r>.7?weave:TEAM,80);
  around(6,a=>{
    const m=M(I,0,0,0,a);
    pad(k,m,0,.31,.104,.057,.17,.021,ash,.016);
    inset(k,m,0,.31,.12,.021,.134,ink);
    strip(k,M(m,0,y-.063,r-.013),.153,mint,1);
  });
}
function keyboard(k,f){
  flat(k,f,0,.017,0,.586,.045,.182,ink);
  sequence(4,j=>sequence(14,i=>{
    B(k,f,(i-6.5)*.039,.044,(j-1.5)*.038,.035,.019,.032,i===13?orange:j===0?ash:gun);
    inset(k,up(f,(i-6.5)*.039,.059,(j-1.5)*.038),0,0,0,.013,.005,white);
  }));
}

// Horizontal units attach to the head bulkhead and to a pair of deck tracks.
function berth(k,double=false,bunk=false,sling=false){
  const w=double?1.9:sling?.9:1.1,h=double?1.1:bunk?1.9:sling?1.3:.9,d=sling?2.6:double?2.15:2.1;
  pad(k,I,0,h/2,.058-d/2,w,h,.116,ice,.091);
  for(const s of signs){
    const x=s*(w/2-.059);
    flat(k,I,x,.031,0,.11,.062,d-.022,gun);
    pad(k,I,x,h/2,d/2-.062,.105,h,.114,ice);
    rail(k,M(I,x,h*.55,d/2-.038,0,0,H),h*.58,orange,.026,.011);
    for(const a of signs)disc(k,I,x,h*(.5+a*.404),d/2-.007,.034,.012,gun,14);
  }
  for(const y of bunk?[.208,1.148]:[sling?.35:.295]){
    B(k,I,0,y,d/2-.106,w-.11,.072,.089,gun);
    for(const x of double?[-.444,.444]:[0]){
      const f=M(I,x,y,.026);
      sleeve(k,up(f),weave);
      const g=M(f,0,.196,d/2-.152);
      pad(k,g,0,0,0,.785,.42,.109,ice,.074);
      pad(k,g,0,0,.049,.714,.337,.044,gun,.067);
      vent(k,g,-.111,0,.075,.36,.176,6);
      tag(k,M(g,.196,.035,.073),.185);
      rail(k,M(g,.171,-.069,.068),.162,orange,.037,.012);
      for(const s of signs){
        const m=M(f,s*.395);
        rod(k,m,[0,0,-d*.47],[0,0,d*.46],.028,titanium);
        for(const z of [-.742,.73])rod(k,m,[0,0,z],[0,-y+.035,z],.024,gun);
      }
    }
    for(const s of signs){
      const x=s*(w/2-.075);
      rod(k,I,[x,y,-d/2+.065],[x,y,d/2-.061],.029,gun);
      rail(k,M(I,x,y,-.118,s*H,0,0),1.203,orange,.051);
    }
  }
  if(!sling){
    flat(k,I,0,h-.045,.324-d/2,w-.012,.088,.631,ice,.103);
    for(const s of signs)pad(k,I,s*(w/2-.049),h/2,.288-d/2,.086,h-.027,.561,gun);
    for(const x of double?[-.444,.444]:[0])strip(k,M(I,x,h-.091,.487-d/2,0,H),.573,warm,1.19);
  }
  if(sling){
    for(const s of signs)for(const t of signs)
      rod(k,I,[s*.359,.418,t*.929],[s*.382,1.168,t*1.231],.024,orange);
    net(k,M(I,0,.926,-1.207),.657,.369);
  }
}
function cocoon(k,f,w,h,d){
  const a=w*.477;
  hull(k,f,[[0,w*.84,d*.84,a*.88],[.078,w,d,a],[h-.092,w,d,a],[h,w*.84,d*.84,a*.88]],ice,false,10);
  for(const s of signs){
    const g=M(f,0,h/2+s*(h*.5-.124),0);
    flat(k,g,0,0,0,w+.019,.085,d+.019,gun,a);
    flat(k,g,0,0,0,w+.023,.041,d+.023,TEAM,a);
    for(let i=-3;i<=3;i++){
      const m=M(g,0,-s*.108,0,i*.264);
      pad(k,m,0,0,d*.495,.144,.082,.026,ink);
      for(let j=-1;j<=1;j++)inset(k,m,0,j*.018,d*.495+.014,.102,.008,cyan,j?0:.8);
    }
  }
  const g=M(f,0,h/2,d/2-.036);
  pad(k,g,0,0,0,w*.634,h-.573,.101,gun,.138);
  pad(k,g,0,0,.033,w*.576,h-.614,.072,TEAM,.116);
  pad(k,g,0,h*.127,.069,w*.45,h*.231,.035,glass,.108);
  for(let i=-2;i<=2;i++){
    const x=i*.067;
    inset(k,g,x,h*.124,.088,.008,h*(.12-.018*abs(i)),reef);
    for(const s of signs)inset(k,spin(M(g,x+s*.009,h*.068+.009*h*abs(i),.089),-s*.54),0,0,0,.007,.038,cyan);
  }
  rail(k,M(g,w*.212,-.158,.071,0,0,H),.242,orange,.052);
  vent(k,g,0,-h*.222,.071,w*.32,.113);
  tag(k,M(g,-.062,-.117,.071));
  for(const s of signs){
    const m=M(f,s*w*.414,h*.5,d*.263,s*.55);
    pad(k,m,0,0,0,.122,h*.68,.066,gun);
    rail(k,M(m,0,0,.031,0,0,H),h*.54,orange,.069);
    hinge(k,M(g,-w*.273,h*.184*s,.044),.042);
  }
}

// Cargo fittings. The over-centre catch sits in its own dark recess.
function latch(k,f){
  pad(k,f,0,0,0,.097,.171,.025,ink,.021);
  face(k,f,0,-.013,.018,.062,.109,.024,titanium);
  rod(k,f,[-.043,.038,.033],[.043,.038,.033],.014,gun);
  face(k,f,0,-.012,.037,.042,.083,.018,orange,.009);
  lock(k,M(f,0,-.072,.017),.009);
}
function casing(k,f,w,h,d,c){
  flat(k,f,0,.048,0,w-.068,.096,d-.056,rubber,.079);
  hull(k,f,[[.067,w-.069,d-.07,.072],[.119,w,d,.076],[h-.069,w,d,.076],[h,w-.09,d-.073,.047]],c);
  const g=M(f,0,h/2,-d/2,PI);
  pad(k,g,0,0,0,w*.71,h*.71,.028,gun,.044);
  vent(k,g,0,h*.21,.014,min(.425,w*.54),min(.18,h*.17));
  tag(k,M(g,0,-h*.225,.015));
  for(const s of signs)for(const t of signs)lock(k,M(g,s*w*.281,t*h*.26,.016),.013);
}
function door(k,f,w,h,c,s=1){
  pad(k,f,0,0,0,w,h,.073,ink,.057);
  pad(k,f,0,0,.046,w-.024,h-.024,.058,c,.047);
  for(const a of signs){
    const x=-s*(w/2-.022),y=a*h*.311;
    C(k,f,x,y,.069,.019,.118,gun);
    C(k,f,x,y,.069,.022,.069,titanium);
    face(k,f,x+s*.043,y,.074,.076,.049,.015,ash);
    stud(k,f,x+s*.06,y,.087,.009,ink);
  }
  latch(k,M(f,s*(w/2-.091),0,.076));
  tag(k,M(f,0,h*.302,.075),min(w*.56,.224));
  if(h>.56)vent(k,f,0,-h*.31,.078,w*.58,min(.124,h*.18));
}
function locker(k,food){
  const I=scale(root,.951,1,food?.898:.877);
  const [w,h,d]=food?[.75,1.85,.7]:[.9,1.95,.5],z=d/2-.146;
  casing(k,M(I,0,0,-.043),w,h,d-.141,ice);
  for(const s of signs){
    const g=M(I,s*(w/2-.039),h*.53,-.043,s*H);
    pad(k,g,0,0,0,d*.496,.7,.033,ash);
    grip(k,g,.194,gun,.031);
    for(const a of signs)lock(k,M(g,0,a*.256,.018));
    if(food)for(const t of signs)hinge(k,M(g,0,t*.172,-.009),.044);
  }
  if(food){
    door(k,M(I,0,1.199,z),.687,1.18,TEAM);
    door(k,M(I,0,.364,z),.686,.473,gun);
    monitor(k,M(I,-.048,1.353,z+.086),.382,.173);
    grip(k,M(I,-.054,1.094,z+.075),.363);
    for(const s of signs)vent(k,M(I,s*.364,.359,-.043,s*H),0,0,0,.302,.23,8);
  } else for(const s of signs){
    const m=M(I,s*.206,1,z);
    door(k,m,.404,1.756,TEAM,-s);
    grip(k,M(m,s*.064,0,.074,0,0,H),.281);
    sequence(3,i=>inset(k,m,s*.077,.322-i*.042,.081,.164,.021,i===0?ice:gun));
    for(const t of signs) hinge(k,M(I,s*.41,1+t*.611,-.091,s*H),.043);
  }
}

// Closed inner and outer walls, with a continuous rolled rim.
function basin(k,f,w,d,h,bottom,c){
  const u=w*.44;
  hull(k,f,[[.02,w*.76,d*.78,u*.78],[.07,w*.79,d*.84,u*.8],[h-.085,w,d,u],
    [h-.025,w,d,u],[h,w-.044,d-.04,u-.023],[h,w-.103,d-.105,u-.052],
    [h-.031,w-.133,d-.138,u-.065],[bottom+.05,w*.641,d*.697,u*.62],
    [bottom,w*.592,d*.658,u*.55],[.02,w*.59,d*.64,u*.54]],c,true,17);
  flat(k,f,0,bottom/2,0,w*.672,bottom,d*.72,c,u*.64);
  const drain=d>.8 ? d*.231 : 0;
  C(k,f,0,bottom,drain,.052,.014,gun);
  for(let i=-2;i<=2;i++)inset(k,up(f,0,bottom+.012,drain+i*.014),0,0,0,.056,.006,ink);
}

// Luminaire lenses use the exact warm glass key read by cook and view.
function lens(k,f,r){
  const n=r>.3?72:36;
  turned(k,f,[[0,-.021],[r*.83,-.021],[r,.009],[r,.054],[r*.938,.068],[0,.068]],TEAM,n);
  wheel(k,f,.068,r*.897,.015,ink,n);
  C(k,f,0,.079,0,r*.823,.019,warm,1.53,n);
  loop(k,f,.077,r*.871,.006,titanium);
}
function taskLamp(k,tall){
  const I=scale(root,1,1,tall?1:.974);
  const r=tall ? .224 : .136;
  wheel(k,I,.019,r,.038,gun);
  wheel(k,I,.041,r*.88,.023,TEAM);
  loop(k,I,.053,r*.757,.005,titanium);
  const a=tall?1.271 : .219,b=tall?1.641 : .403;
  const x=tall ? .127 : .089;
  flex(k,I,[[.048,-.025],[.127,-.093],[a,-x],[b,-.047],[b,.047]],.045,.027,gun);
  for(const s of signs){
    const f=M(I,s*.022,a,-x,s*H);
    hinge(k,f,tall ? .043 : .029);
  }
  loom(k,I,[[0,.047,-.076],[0,.136,-.134],[0,a,-x-.031],[0,b+.023,-.067],[0,b,.041]],.007,0x151d27);
  lens(k,M(I,0,b,.04,0,PI+.186),tall ? .18 : .105);
  if(tall){
    rod(k,I,[0,.15,-.098],[0,1.063,-.123],.032,ice);
    dial(k,M(I,.063,.056,.055),.67,ash);
  }
}

// Hydroponics.
function planter(k,f,r,h){
  const n=r>.3?72:40;
  wheel(k,f,h*.086,.795*r,h*.172,rubber,n);
  turned(k,f,[[r*.758,h*.124],[r*.88,h*.23],[r,h*.795],[r*.993,h*.872],[r*.94,h*.95],[r*.88,h*.95]],TEAM,n);
  wheel(k,f,h*.951,r*.905,.039,ink,n);
  wheel(k,f,h*.951+.017,r*.819,.018,rubber);
  around(4,a=>rail(k,up(M(f,0,0,0,a),0,h*.951+.019,r*.626),r*.402,ash,.022,.007));
  loop(k,f,h*.974,r*.875,.013,titanium);
  loop(k,f,h*.29,r*.896,.009,gun);
  around(3,a=>{
    const g=M(M(f,0,0,0,a),0,h*.576,r*.956,0,.139);
    pad(k,g,0,0,0,r*.553,h*.34,.032,gun);
    inset(k,g,0,0,.021,r*.36,.012,mint,1);
    lock(k,M(g,0,-h*.092,.016),.012);
  });
}
// Reef displays. The frame is open between the pillars. The blue depth
// comes from the ceramic light panel behind the fish and the kelp.
function oval(k,f,x,y,z,w,h,d,c,n=12,e=0){
  k.put(new SphereGeometry(1,n,Math.ceil(n*.54)),scale(M(f,x,y,z),w,h,d),c,e);
}
function fish(k,f,c){
  oval(k,f,0,0,0,.131,.078,.042,c,12);
  oval(k,f,-.049,0,0,.018,.076,.044,ice);
  for(const s of signs){
    oval(k,f,.066,.016,s*.032,.017,.017,.01,ink,8);
    oval(k,f,.071,.02,s*.041,.006,.006,.004,ice,6);
    oval(k,spin(f,s*.52),-.148,s*.045,0,.073,.028,.012,c,10);
    oval(k,spin(f,s*.27),-.04,s*.071,0,.067,.024,.01,amber,9);
  }
}
function reefTank(k,big){
  const I=scale(root,1,1,.936);
  const [w,h,d]=big?[3,2.4,.8]:[1.8,1.5,.6], base=big ? .423 : .314;
  casing(k,I,w-.026,base,d-.04,TEAM);
  monitor(k,M(I,0,base*.591,d/2-.021),.384,.139);
  pad(k,I,0,h*.535,.066-d/2,w-.089,h*.899,.102,gun,.088);
  inset(k,I,0,(h+base-.136)/2,.123-d/2,w-.189,h-base-.103,0x07547c,1);
  flat(k,I,0,base,0,w,.087,d,ink,.096);
  flat(k,I,0,h-.083,0,w,.166,d,TEAM,.109);
  flat(k,I,0,h-.165,0,w-.048,.051,d-.045,gun);
  strip(k,M(I,0,h-.194,0,0,H),w-.183,cyan,1.51);
  for(const s of signs){
    const x=s*(w/2-.072);
    pad(k,I,x,(h+base)/2-.054,0,.127,h-base-.053,d-.057,ice,.052);
    for(const a of signs)rod(k,I,[x+a*.038,base,d/2-.047],[x+a*.038,h-.097,d/2-.047],.018,titanium);
    for(const y of [base+.121,h-.298])lock(k,M(I,x,y,d/2-.033),.021);
    vent(k,I,s*w*.31,base*.603,d/2-.031,.316,.09,4);
  }
  const n=big?10:8;
  sequence(n,i=>{
    const f=M(I,(i-(n-1)/2)*(w-.55)/(n-1),base+.048,.044*sin(i*7));
    oval(k,f,0,.002,0,.14,.071+.04*sin(i),.138,i%2?ash:cloth,10);
    if(i%3===1){
      for(const s of signs)for(let j=0;j<3;j++){
        const a=[s*.031*j,.121+j*.061,0], b=[s*(.113-.017*j),.203+j*.105,.036];
        if(j||s>0)rod(k,f,[0,0,0],a,.024,0xef5162,.017,8);
        rod(k,f,a,b,.018,0xff8364,.008,8);
        rod(k,f,b,[b[0]+s*.054,b[1]+.025,.054],.009,0xffc7a6,.004,7);
      }
    }else Flora.grass(k,M(f,0,0,-.021),i,big);
  });
  const shoal=big?6:5;
  sequence(shoal,i=>{
    const x=((i*7%shoal+.5)/shoal-.5)*(w-.674);
    const y=base+(h-base)*(big?(i%2 ? .485 : .699)+.047*cos(i*4):.534+.111*sin(i*8));
    const f=M(I,x,y,.107+.051*cos(i*3),i%4?-.24:PI+.2,0,.139*cos(i*5));
    fish(k,scale(f,(big ? .993 : .72)+.179*cos(i*4)),[orange,0xffdd59,0x53ebd7,0xcc89ff][i%4]);
  });
}
function projector(k){
  dock(k,I,.511);
  turned(k,I,[[0,.059],[.332,.059],[.354,.103],[.273,.329],[.324,.428],[.496,.478],[.55,.516],[0,.516]],TEAM,72);
  wheel(k,I,.531,.528,.046,gun,72);
  wheel(k,I,.553,.407,.031,glass,72);
  for(const r of [.151,.288,.367])loop(k,I,.569,r,.009,cyan,1.36);
  around(6,a=>{
    const m=M(I,0,0,0,a);
    face(k,M(m,0,.263,.3,0,-.238),0,0,0,.137,.188,.041,ink);
    for(let i=0;i<4;i++)inset(k,M(m,0,.263,.3,0,-.238),0,.05-i*.034,.026,.076,.013,i?ash:mint,i?0:1);
    C(k,m,0,.575,.464,.039,.061,titanium);
    C(k,m,0,.608,.464,.026,.016,cyan,1.41);
  });
}

// Sound and games
function speaker(k,f,r,c=cyan){
  const g=scale(M(f,0,0,0,0,H),r);
  turned(k,g,[[0,-.116],[.93,-.116],[1,-.016],[1,.104],[.932,.161],[.81,.161],[.761,.085],[0,.085]],ink,24);
  loop(k,g,.137,.881,.028,c,1.19);
  turned(k,g,[[0,.106],[.791,.106],[.773,.172],[.668,.208],[.56,.199],[.21,.133],[0,.133]],gel,24);
  oval(k,g,0,.158,0,.237,.108,.237,titanium,18);
}
function spectrum(k,f,w,h,c,n=17){
  pad(k,f,0,0,0,w,h,.067,glass,.045);
  sequence(n,i=>{
    const v=h*(.12+.6*abs(cos(i*.411)*sin(2.4+i*3.47))),x=(i+.5-n/2)*w*.86/n;
    inset(k,f,x,v/2-h*.341,.039,w*.628/n,v,c,1.21);
    inset(k,f,x,v-h*.341+.061*h,.039,w*.628/n,h*.048,amber,1);
  });
}
function joystick(k,f,c){
  wheel(k,f,.012,.059,.03,ink);
  for(let i=0;i<3;i++)wheel(k,f,.028+i*.013,.048-i*.009,.019,gel);
  rod(k,f,[0,.047,0],[0,.141,0],.014,titanium);
  O(k,f,0,.145,0,.044,.044,.044,c);
}

function starfield(k,f,w,h){
  inset(k,f,0,0,0,w,h,glass,1);
  sequence(71,i=>{
    const x=((i*.618034)%1-.5)*w*.914,y=((i*.418927)%1-.5)*h*.894;
    stud(k,f,x,y,.005,i%8 ? .004 : .009,i%7?white:cyan);
  });
  const a=spin(M(f,-w*.086,h*.081,.011),.392), r=min(w*.2,h*.278);
  disc(k,a,0,0,0,r,.007,0x337aca,64);
  disc(k,a,-r*.179,r*.091,.008,r*.921,.006,0x204271,64);
  k.put(new TubeGeometry(new CatmullRomCurve3(rows(40,(i,t)=>V(r*1.48*cos(i*TAU/40),r*.286*sin(i*TAU/40),.017)),true),96,.005,6,true),a,cyan,1.14);
  disc(k,f,w*.272,h*.189,.008,r*.24,.009,amber,32,1);
  for(const s of signs)inset(k,f,s*w*.363,-h*.382,.011,w*.191,.009,cyan,1);
}

// Display pieces
function limb(k,f,a,b,r,c){
  const u=V(...a),d=V(...b).sub(u);
  const p=t=>u.clone().addScaledVector(d,t).toArray();
  rod(k,f,a,b,r*.785,gel);
  rod(k,f,p(.109),p(.87),r,c,r*.924,20);
  for(const t of [.152,.79])rod(k,f,p(t),p(t+.06),r*1.03,ash);
}

// Wall displays. Artwork is relief in the display frame, so thumbnails,
// ghosts and the light bake see exactly the same geometry.
function frame(k,w,h,I){
  pad(k,I,0,0,.03,w,h,.046,TEAM,.091);
  pad(k,I,0,0,.044,w-.116,h-.113,.028,ink,.047);
  for(const s of signs){
    const g=M(I,s*(w/2-.038),0,.052);
    pad(k,g,0,0,0,.047,h*.58,.017,gun);
    for(const t of signs){
      lock(k,M(g,0,t*h*.237,.009),.013);
      hinge(k,M(I,s*(w/2-.084),t*(h/2-.05),.049),.028);
    }
    sequence(7,i=>inset(k,g,0,.037*(i-3),.015,.026,.015,i===3?orange:ash));
  }
  const rear=M(I,0,0,.028,PI);
  for(const s of signs){
    const mount=M(rear,s*w*.31,0,0);
    pad(k,mount,0,0,0,.137,h*.72,.024,gun,.044);
    for(const t of signs){
      const shoe=M(mount,0,t*h*.25,.014);
      disc(k,shoe,0,0,0,.047,.015,rubber,28);
      T(k,M(shoe,0,0,.008),.038,.006,ash,0,24);
      stud(k,shoe,0,0,.013,.012,titanium);
    }
  }
  return M(I,0,0,.063);
}
function orbitChart(k,f,r){
  for(const d of [.45,.74,1])T(k,f,d*r,.004,reef,0,72);
  inset(k,f,0,0,.005,.006,r*2.08,ash);
  inset(k,f,0,0,.011,r*2.08,.005,ash);
  for(const s of signs){
    for(let i=0;i<5;i++){
      const g=spin(f,(i+1)*1.266*s);
      disc(k,g,0,r*(i%2 ? .74:1),.01,.018,.02,i%3?cyan:amber,12,1.3);
    }
  }
  disc(k,f,0,0,.017,.041,.013,warm,32,1.3);
}
function delta(k,f,c){
  const vertices=[[0,.276],[-.183,-.192],[0,-.093],[.183,-.192]];
  // Two swept-back wings fold about the centre ridge.
  for(const i of [1,2])skin(k,f,[0,.009].map(z=>[0,i,i+1].map(j=>V(...vertices[j],z+(j===2 ? .014:0)))),c);
}

export const ITEM = {
  chair(k){seat(k,.55,.95,.55,.47,1,false);},
  stool(k){seat(k,.4,.7,.4,.592,1,false);},
  armchair(k){seat(k,.95,.95,.9,.43,1,true);},
  sofa(k){seat(k,2.1,.85,.95,.43,3,true);},
  bench(k){seat(k,1.6,.5,.45,.389,3,false);},
  throne(k){seat(k,1.1,1.9,1,.55,1,true,true);},

  table(k){meal(k,1.6,.75,.9);},
  roundtable(k){meal(k,1.2,.75,1.2,true);},
  coffee(k){meal(k,1.1,.42,.6);},
  desk(k){terminals(k);},
  bar(k){
    const I=scale(root,1,1,.641);
    casing(k,M(I,0,0,-.063),2.2,1.12,.484,TEAM);
    for(const s of signs)service(k,M(I,s*.529,.746,.187),1.021);
    rail(k,M(I,0,.191,.164),1.908,titanium,.139,.026);
    rail(k,M(I,0,.397,.164),1.882);
  },
  poker(k){
    rotary(k,.735,.718);
    loop(k,I,.726,.707,.036,gel);
    loop(k,I,.724,.534,.006,cloth);
    around(6,(a,i)=>{
      const f=M(I,0,.718,0,a);
      flat(k,f,0,.006,.617,.292,.022,.081,ink);
      for(const s of signs){
        const g=M(f,s*.044,.006,.399,s*.125);
        flat(k,g,0,-.001,0,.083,.012,.124,ink,.01);
        flat(k,g,0,.006,0,.077,.005,.112,ice,.009);
        B(k,g,0,.011,0,.087,.007,.015,titanium);
        C(k,g,0,.017,0,.013,.012,orange);
        for(const t of signs) stud(k,up(g,t*.019,.01,t*.029),0,0,0,.009,i%2?red:ink);
        const n=1+(i+s+2)%3;
        sequence(n,j=>C(k,f,s*.049,.018+j*.008,.613,.027,.007,s<0?red:blue,0,16));
        C(k,f,s*.049,.016+n*.008,.613,.017,.007,white,0,16);
      }
    });
  },

  bed(k){berth(k);},
  doublebed(k){berth(k,true);},
  bunk(k){berth(k,false,true);},
  hammock(k){berth(k,false,false,true);},
  shelf(k){
    const I=scale(root,1,1,.889);
    flat(k,I,0,.063,0,1.2,.126,.38,ink);
    pad(k,I,0,1.086,-.152,1.15,1.983,.075,gun,.06);
    for(const s of signs)pad(k,I,s*.549,1.069,0,.088,2.035,.371,TEAM);
    sequence(6,j=>{
      const y=.126+.382*j;
      flat(k,I,0,y,0,1.157,.056,.374,TEAM);
      if(j===5)return;
      sequence(12,i=>{
        const data=(j+i*.25)%3<1, h=data ? .296 : .232+.067*abs(cos(i*2+j)),x=(i-5.5)*.084;
        const f=M(I,x,y+.026+h/2,.006);
        face(k,f,0,0,0,.076,h,.24,data?ash:[ice,gun,reef,orange,cloth,ink][(i+j*3)%6],.013);
        inset(k,f,0,h*.269,.125,.043,.019,data?mint:ink,data?1:0);
        inset(k,f,0,-h*.308,.125,.049,.011,data?gun:white);
      });
      const b=M(I,0,y+.151,.149);
      pad(k,b,0,0,0,1.131,.045,.02,rubber);
      for(const s of signs)lock(k,M(b,s*.545,0,.012),.016);
      face(k,b,j%2 ? .28:-.3,0,.012,.102,.069,.024,titanium);
      face(k,b,j%2 ? .28:-.3,0,.029,.064,.03,.021,orange);
    });
    for(const s of signs)rail(k,M(I,s*.549,1,.137,0,0,H),1.441,orange,.053);
    for(const s of signs) for(const t of signs)lock(k,M(I,s*.554,1.076+t*.933,.184));
    for(const s of signs)vent(k,M(I,0,1+s*.63,-.185,PI),0,0,0,.626,.165);
  },
  locker(k){locker(k,false);},
  chest(k){
    const I=scale(root,.96,.936,.926);
    casing(k,I,.916,.421,.486,TEAM);
    flat(k,I,0,.407,0,.944,.058,.521,ink,.071);
    flat(k,I,0,.481,0,.937,.117,.527,ice,.07);
    flat(k,I,0,.532,0,.674,.036,.382,gun);
    for(const s of signs){
      const m=M(I,s*.314,.372,.24);
      latch(k,m);
      hinge(k,M(I,s*.429,.39,0,s*H),.064);
      for(const t of signs){
        pad(k,M(I,s*.406,.231,t*.209,s*t*.68),0,0,0,.139,.387,.096,gun);
        lock(k,M(I,s*.405,.138,t*.258,t<0?PI:0));
      }
      grip(k,M(I,s*.444,.236,0,s*H),.213,ash,.031,.011);
      flat(k,I,s*.267,.551,0,.046,.017,.336,ash);
    }
    pad(k,I,0,.264,.236,.433,.15,.035,ink);
    grip(k,M(I,0,.269,.255),.286,orange,.021,.009);
    for(const s of signs)hinge(k,up(I,s*.265,.531,0),.04);
    tag(k,up(I,0,.553,0),.215);
  },
  kitchen(k){
    const I=scale(root,1,1,.75);
    casing(k,M(I,0,0,-.087),2.4,2.1,.47,gun);
    for(const s of signs){
      const x=s*.566;
      service(k,M(I,x,1.291,.105),1.09);
      door(k,M(I,x,1.837,.14),1.087,.408,ice,s);
      for(const t of signs)door(k,M(I,x+t*.267,.656,.137),.513,.51,TEAM,t);
      rail(k,M(I,x,.257,.142),.916,titanium,.143,.025);
      rail(k,M(I,x,.947,.141),.913);
    }
    strip(k,M(I,0,1.601,.159),2.08,warm,1.1);
  },
  fridge(k){locker(k,true);},

  bath(k){cocoon(k,M(I,0,.267,.868,0,-H),.819,1.736,.51);},
  shower(k){cocoon(k,M(I,0,0,-.052),.834,2.2,.806);},
  toilet(k){
    const I=scale(root,.919,.97,.931);
    const f=M(I,0,0,.063);
    belt(k,M(I,0,.491,.091),.391);
    for(const s of signs)rail(k,M(I,s*.177,.437,.028,s*H,-H),.252,orange,.13,.014);
    basin(k,f,.41,.536,.413,.163,ice);
    hull(k,f,[[.398,.394,.508,.192],[.426,.42,.55,.207],[.45,.403,.529,.19],
      [.45,.263,.383,.13],[.427,.252,.369,.125],[.398,.276,.391,.131]],TEAM,true,12);
    pad(k,I,0,.445,-.256,.398,.808,.165,ice,.07);
    pad(k,M(I,0,.607,-.157,0,-.095),0,0,0,.366,.458,.046,TEAM,.164);
    rod(k,I,[-.174,.438,-.18],[.174,.438,-.18],.026,gun);
    for(const s of signs){
      hinge(k,M(I,s*.172,.437,-.178,s*H),.043);
      loom(k,I,[[s*.127,.149,-.25],[s*.166,.11,-.129],[s*.135,.157,.012]],.019,0x354858);
    }
    for(const s of signs){
      const f=M(I,s*.078,.844,-.262);
      wheel(k,f,.008,.057,.024,gun);
      loop(k,f,.021,.044,.007,titanium);
      C(k,f,0,.024,0,.034,.013,s<0?mint:reef);
      rod(k,I,[s*.167,.165,-.235],[s*.167,.369,-.235],.022,titanium);
      hinge(k,M(I,s*.161,.193,-.224,s*H),.043);
    }
    pad(k,I,0,.626,-.122,.278,.301,.02,ice,.12);
    for(const s of signs)lock(k,M(I,s*.071,.568,-.112));
    tag(k,M(I,0,.647,-.111));
    vent(k,M(I,0,.642,-.336,PI),0,0,0,.183,.101,4);
  },

  floorlamp(k){taskLamp(k,true);},
  desklamp(k){taskLamp(k,false);},
  lantern(k){
    const I=scale(root,1,.981,.932);
    wheel(k,I,.031,.146,.062,ink);
    wheel(k,I,.076,.143,.05,TEAM);
    C(k,I,0,.196,0,.112,.206,warm,1.41,40);
    around(4,a=>rod(k,M(I,0,0,0,a),[0,.088,.123],[0,.313,.123],.009,titanium));
    wheel(k,I,.308,.134,.042,gun);
    wheel(k,I,.333,.113,.029,TEAM);
    for(const y of [.11,.134,.268,.292])loop(k,I,y,.123,.007,titanium);
    grip(k,up(I,0,.344,0),.142,ash,.044);
    loop(k,I,.088,.133,.012,gun);
    for(const s of signs)lock(k,M(I,0,.065,s*.141,s<0?PI:0));
  },
  strip(k){
    const I=scale(root,1,.761,.978);
    flat(k,I,0,-.025,0,2,.05,.14,TEAM);
    flat(k,I,0,-.051,0,1.946,.042,.131,ink);
    const m=M(I,0,-.073,0,0,H);
    inset(k,m,0,0,.005,1.817,.096,warm,1.53);
    for(const s of signs){
      rod(k,I,[.966,-.051,s*.06],[-.966,-.051,s*.06],.011,titanium);
      for(const t of signs){
        lock(k,M(m,s*.829,t*.057,.002),.011);
        pad(k,m,s*.958,t*.03,0,.067,.055,.024,ash);
        lock(k,M(m,s*.958,t*.026,.012),.013);
      }
    }
    for(const s of signs)for(const t of signs)rail(k,M(m,s*.426,t*.05,.004),.463,titanium,.014,.006);
    for(let i=-3;i<=3;i++){
      pad(k,m,i*.282,0,.004,.023,.139,.019,gun,.006);
      for(const t of signs)stud(k,m,i*.282,t*.056,.019,.007);
    }
  },
  chandelier(k){
    const I=scale(root,1,.993,1);
    const m=M(I,0,0,0,0,PI);
    dock(k,m,.254);
    rod(k,m,[0,.05,0],[0,.356,0],.051,ash);
    wheel(k,m,.319,.142,.089,ink);
    around(4,(a,i)=>{
      const f=M(m,0,0,0,a);
      const h=.42+i*.132;
      flex(k,f,[[.314,.066],[.315,.286],[.373,.395],[h,.395]],.056,.048,ice);
      hinge(k,M(f,.032,.342,.364,H));
      lens(k,M(f,0,h,.396),.247);
      loom(k,f,[[0,.243,.021],[0,.282,.259],[0,.298,.437],[0,h,.437]],.012,0x2d3946);
    });
    rod(k,m,[0,.331,0],[0,.916,0],.032,gun);
    lens(k,M(m,0,.916),.169);
  },
  neon(k){
    const I=scale(root,1,1,.708);
    turned(k,M(I,0,0,0,0,H),[[.381,0],[.483,0],[.5,.015],[.5,.049],[.481,.071],[.382,.071],[.36,.048],[.36,.01],[.381,0]],TEAM,80);
    T(k,M(I,0,0,.067),.428,.039,ink,0,72);
    T(k,M(I,0,0,.085),.428,.031,warm,1.41,80);
    around(6,a=>{
      const g=M(spin(I,a),0,.426,.081);
      pad(k,g,0,0,0,.041,.134,.079,gun);
      lock(k,M(g,0,.044,.039),.012);
    });
  },

  plant(k){
    const I=scale(root,.98,1,.977);
    planter(k,I,.245,.384);
    Flora.houseplant(k,M(I,0,.386));
  },
  palm(k){
    const I=scale(root,1,1,.932);
    planter(k,I,.412,.514);
    Flora.palm(k,I);
  },
  bonsai(k){
    planter(k,scale(I,1,.75,.783),.229,.158);
    Flora.tree(k,I,'bonsai');
  },
  planter(k){
    const I=scale(root,1,.969,.909);
    casing(k,I,1.581,.276,.47,TEAM);
    flat(k,I,0,.266,0,1.6,.049,.491,ice,.101);
    flat(k,I,0,.287,0,1.514,.032,.399,rubber,.085);
    strip(k,M(I,0,.183,.235),.587,mint,1);
    sequence(9,i=>Flora.windowBox(k,M(I,(i-4)*.161,.303,.061*sin(i*2)),i));
  },
  ivy(k){
    pad(k,I,0,0,.037,1.6,2,.074,TEAM,.127);
    for(const s of signs){
      const f=spin(M(I,s*.748,0,.087),H);
      strip(k,f,1.78,warm,1.16);
      rail(k,f,1.534,titanium,.117);
    }
    for(let i=0;i<6;i++){
      const g=M(I,0,.819-i*.31,.094);
      pad(k,g,0,0,0,1.473,.151,.093,gun,.044);
      for(const s of signs)lock(k,M(g,s*.726,0,.039));
      sequence(10,j=>Flora.runner(k,M(g,(j-4.5)*.136,.055,.046),.246,j+i*3,4));
    }
  },
  tree(k){
    const I=scale(root,1,1,.97);
    planter(k,I,.567,.639);
    Flora.tree(k,I,'tree');
  },

  aquarium(k){reefTank(k,false);},
  fishwall(k){reefTank(k,true);},
  fireplace(k){
    const I=scale(root,1,1,.893);
    flat(k,I,0,.086,0,1.6,.172,.5,gun);
    pad(k,I,0,.744,-.184,1.583,1.309,.119,ink,.153);
    pad(k,I,0,.747,-.119,1.437,1.149,.074,glass,.144);
    for(const s of signs){
      pad(k,I,s*.727,.726,0,.144,1.304,.455,TEAM,.072);
      for(const y of [.271,1.21])hinge(k,M(I,s*.728,y,.223),.048);
      const f=M(I,0,.728+s*.545,.012,0,0,s===1?PI:0);
      flat(k,f,0,0,0,1.451,.179,.468,TEAM,.084);
      strip(k,M(f,0,0,.229),.897,warm,1.21);
      for(let i=-2;i<=2;i++){
        C(k,f,i*.239,.089,.014,.101,.063,gun);
        C(k,f,i*.239,.117,.014,.072,.036,titanium);
        C(k,f,i*.239,.137,.014,.048,.019,warm,1.3);
      }
    }
    for(let i=-2;i<=2;i++){
      const path=rows(15,(j,t)=>[i*.239+.072*sin(PI*t)*sin(t*11+i),.319+t*.814,.027+.072*sin(PI*t)*cos(t*11+i)]);
      pipe(k,I,path,.025,orange,32,12);
      pipe(k,I,path.map(([x,y,z])=>[x,y,z+.024]),.016,warm,32,10,1.92);
    }
    around(2,a=>rod(k,M(I,0,0,0,a),[-.713,.422,.219],[.713,.422,.219],.018,ash));
  },
  fountain(k){
    dock(k,I,.619);
    turned(k,I,[[0,.063],[.439,.063],[.494,.136],[.822,.234],[.85,.307],[.828,.345],[.711,.345],[.537,.222],[0,.222]],TEAM,88);
    wheel(k,I,.225,.572,.043,glass,72);
    loop(k,I,.346,.772,.015,titanium);
    loop(k,I,.263,.604,.012,cyan,1.32);
    // Three closed water circuits interleave round a common manifold.
    C(k,I,0,.371,0,.282,.259,gun);
    around(3,(a,i)=>{
      const f=M(I,0,.898,0,a,0,(i-1)*.31);
      T(k,f,.52,.056,titanium,0,60);
      T(k,M(f,0,0,.035),.52,.038,of(GLASSY,0x1792bb),0,60);
      T(k,M(f,0,0,.071),.52,.005,cyan,.72,60);
      around(6,b=>rod(k,spin(f,b),[-.027,.52,.014],[.027,.52,.014],.077,gun));
    });
  },
  hologlobe(k){
    projector(k);
    const f=scale(spin(M(I,0,1.225),-.384),.951);
    oval(k,f,0,0,0,.452,.452,.452,0x124b83,24,1);
    for(let i=-3;i<=3;i++)loop(k,f,i*.091,sqrt(.455**2-(i*.091)**2),.004,0x4abde8,1);
    sequence(4,i=>T(k,M(f,0,0,0,i*PI/4),.455,.005,cyan,1,64));
    rod(k,f,[0,-.565,0],[0,.566,0],.014,titanium);
    T(k,f,.549,.021,ice,0,72);
    for(const s of signs)C(k,f,0,s*.533,0,.047,.067,gun);
  },
  holoship(k){
    projector(k);
    const f=scale(M(I,0,1.178,0,-.507,.324,-.337),.926);
    const line=of(GLASSY,0x329dce);
    hull(k,M(f,0,0,0,0,H),[[-.482,.253,.223,.071],[-.211,.357,.272,.091],[.258,.217,.166,.064],[.537,.046,.039,.018]],line);
    oval(k,f,0,.109,.115,.098,.079,.218,cyan,20,1.23);
    for(const s of signs){
      const m=M(f,s*.227,0,-.081);
      hull(k,M(m,0,0,0,0,H),[[-.278,.456,.063,.024,0,s*.026],[-.125,.457,.087,.033],[.311,.078,.043,.014,0,-s*.162]],0x60deef);
      const g=M(f,s*.333,0,-.237,0,H);
      wheel(k,g,0,.081,.345,reef);
      loop(k,g,-.149,.081,.012,cyan,1.27);
      C(k,g,0,-.185,0,.058,.048,cyan,1.4);
      pad(k,M(f,s*.318,.104,-.252,0,-.561,-s*.32),0,0,0,.045,.268,.124,line);
    }
    T(k,M(I,0,1.16,0,0,0,.23),.522,.008,cyan,1.18,72);
  },

  piano(k){
    const I=scale(root,1,1,.972);
    casing(k,M(I,0,0,-.363),1.422,1.443,.764,TEAM);
    brace(k,M(I,0,0,.129),.88,.528,.574);
    for(const s of signs){
      speaker(k,M(I,s*.477,.416,.035),.201);
      rail(k,M(I,s*.529,.697,.098),.298,orange,.463);
    }
    flat(k,I,0,.772,.388,1.5,.161,.917,ink,.137);
    flat(k,I,0,.836,.346,1.477,.084,.884,ice);
    pad(k,I,0,.948,.112,1.393,.236,.361,gun);
    const m=M(I,0,1.222,.244,0,-.335);
    spectrum(k,m,.82,.313,mint,36);
    for(const s of signs){
      monitor(k,M(m,s*.54,0,0),.224,.273);
      for(let i=0;i<5;i++){
        const f=M(I,s*(.213+i*.094),1.071,.321);
        dial(k,scale(f,.738),s*.598,i===2?orange:ash);
      }
    }
    flat(k,I,0,.886,.541,1.346,.065,.492,rubber);
    sequence(42,i=>{
      const x=(i-20.5)*.031;
      B(k,I,x,.918,.557,.029,.045,.425,pearl);
      if(![2,6].includes(i%7)){
        B(k,I,x+.0155,.963,.462,.02,.057,.243,ink);
        inset(k,up(I,x+.0155,.996,.372),0,0,0,.012,.026,ash);
      }
    });
    for(const s of signs)rail(k,M(I,s*.491,.8,.788),.358,titanium,.036,.012);
  },
  jukebox(k){
    const I=scale(root,.96,1,.936);
    rail(k,M(I,0,.333,.286),.626,orange,.041);
    casing(k,M(I,0,0,-.026),.883,1.598,.544,TEAM);
    pad(k,I,0,.888,.239,.77,1.286,.094,gun,.145);
    speaker(k,M(I,0,.589,.26),.291,0xff72ce);
    for(const s of signs)speaker(k,M(I,s*.176,1.289,.279),.149,cyan);
    spectrum(k,M(I,0,1,.293),.633,.181,0xff79d8);
    for(const s of signs){
      const f=M(I,s*.416,.847,0,s*H);
      pad(k,f,0,0,0,.343,1.124,.045,ink,.112);
      strip(k,spin(M(f,0,0,.023),H),.926,0xff6fc9,1.3);
      dial(k,scale(M(I,s*.184,.192,.246,0,H),.75),s*.719,ice);
    }
    tag(k,M(I,0,.184,.246));
  },
  arcade(k){
    const I=scale(root,.943,1,.955);
    flat(k,I,0,.062,0,.726,.124,.87,gun,.111);
    hull(k,I,[[.079,.695,.794,.091],[.207,.723,.832,.101],[.838,.629,.672,.067,-.084],[.976,.711,.782,.083,-.018]],TEAM);
    pad(k,I,0,.546,.309,.489,.432,.143,ink,.074);
    vent(k,I,0,.478,.384,.322,.127);
    tag(k,M(I,0,.659,.384));
    flat(k,I,0,.986,.032,.75,.112,.824,ice);
    flat(k,I,0,1.042,.206,.693,.041,.356,gun);
    rail(k,M(I,0,.219,.364),.547,orange,.083);
    for(const s of signs)rail(k,M(I,s*.319,1.42,.022,0,0,H),.612,orange,.084);
    joystick(k,M(I,-.167,1.06,.217),orange);
    for(let i=0;i<3;i++)dial(k,scale(M(I,.061+i*.074,1.068,.22-i*.03),.671),.341,[red,mint,amber][i]);
    pad(k,I,0,1.405,-.361,.705,.848,.163,gun);
    const g=M(I,0,1.406,-.117,0,-.306);
    pad(k,g,0,0,-.071,.719,.764,.26,ink,.086);
    starfield(k,M(g,0,0,.064),.638,.568);
    for(const s of signs){
      pad(k,I,s*.337,1.382,-.207,.067,.818,.462,TEAM);
      strip(k,spin(M(I,s*.339,1.434,.027),H),.512,0xb885ff,1.29);
    }
    flat(k,I,0,1.776,-.159,.744,.142,.536,gun);
    spectrum(k,M(I,0,1.773,.116),.666,.125,0xc771ff);
    for(const s of signs){
      const f=M(I,s*.338,.396,-.095,s*H);
      pad(k,f,0,0,0,.393,.313,.047,gun,.044);
      speaker(k,M(f,0,0,.021),.125,0xb885ff);
    }
    vent(k,M(I,0,1.581,-.439,PI),0,0,0,.453,.145);
  },
  billiard(k){
    casing(k,I,.72,.496,1.984,gun);
    top(k,I,1.5,.563,2.6,ice);
    flat(k,I,0,.577,0,1.411,.042,2.49,weave,.086);
    for(const s of signs){
      rail(k,M(I,s*.357,.146,0,s*H),1.66,orange,.265,.025);
      rail(k,M(I,0,.146,s*.963,s<0?PI:0),.61,titanium,.215,.024);
      flat(k,I,0,.629,s*1.243,1.324,.099,.108,ink);
      flat(k,I,0,.856,s*1.243,1.429,.043,.057,ash);
      flat(k,I,s*.69,.856,0,.048,.045,2.474,titanium);
      for(const t of signs)flat(k,I,s*.69,.638,t*.61,.113,.087,1.072,gun);
      for(const z of [-1.188,0,1.188]){
        const f=M(I,s*.654,.595,z);
        wheel(k,f,.017,.077,.047,rubber);
        loop(k,f,.044,.069,.009,titanium);
        C(k,f,0,.156,0,.021,.229,ash);
        C(k,f,0,.264,0,.039,.037,orange);
      }
      for(let i=-4;i<=4;i++)if(i)stud(k,up(I,s*.685,.879,i*.24),0,0,0,.009,ink);
      const g=M(I,0,.734,s*1.196,s<0?PI:0);
      disc(k,g,0,0,0,.062,.083,gun,24);
      disc(k,g,0,0,.061,.035,.057,orange,20);
      disc(k,g,0,0,-.14,.021,.236,titanium);
    }
    for(let i=0;i<5;i++)for(let j=0;j<=i;j++)
      oval(k,I,(j-i*.5)*.093,.658+.023*((i+j)%3),-.374-i*.083,.044,.044,.044,[red,blue,amber,ice,orange,ink][(i+2*j)%6],16);
    oval(k,I,.061,.73,.697,.044,.044,.044,pearl,16);
  },
  telescope(k){
    dock(k,I,.431);
    wheel(k,I,.516,.083,.948,gun);
    wheel(k,I,.436,.103,.524,ice);
    for(const y of [.191,.687,.944])loop(k,I,y,.103,.019,titanium);
    for(const s of signs){
      const f=M(I,s*.226);
      flex(k,f,[[.799,-.09],[.923,0],[1.226,0]],.097,.117,TEAM);
      hinge(k,M(f,s*.055,1.227,0,s*H),.101);
    }
    rod(k,I,[-.27,.91,0],[.27,.91,0],.073,ash);
    rod(k,I,[-.241,1.227,0],[.241,1.227,0],.073,gun);
    rail(k,M(I,0,.178,.073),.52,titanium,.24,.021);
    for(const s of signs){
      rod(k,I,[s*.255,.052,.147],[s*.255,.177,.147],.022,gun);
      rail(k,M(I,s*.226,1.014,.045,0,0,H),.258,orange,.134);
    }
    const f=M(I,0,1.227,0,0,-H+.472);
    turned(k,f,[[0,-.483],[.133,-.483],[.173,-.406],[.19,.412],[.216,.513],[.216,.617],[.182,.617],[.182,.491],[0,.491]],TEAM,64);
    for(const y of [-.357,.333,.547])wheel(k,f,y,y>.5 ? .223 : .192,.063,gun,48);
    wheel(k,f,.588,.185,.021,glass,48);
    loop(k,f,.604,.171,.011,reef);
    wheel(k,f,-.517,.072,.126,titanium);
    wheel(k,f,-.61,.062,.105,rubber);
    wheel(k,f,-.667,.046,.017,glass);
    dial(k,M(I,0,.821,.095,0,H),.38,orange);
    monitor(k,M(I,0,.481,.105),.199,.186);
  },
  treadmill(k){
    const I=scale(root,.962,1,1);
    flat(k,I,0,.093,0,.85,.186,1.798,ink,.12);
    flat(k,I,0,.18,0,.619,.049,1.651,rubber);
    for(let i=-16;i<=16;i++)inset(k,up(I,0,.21,i*.047),0,0,0,.548,.008,i%7?gun:ash);
    for(const s of signs){
      const f=M(I,s*.369);
      flat(k,f,0,.175,0,.101,.091,1.757,TEAM);
      flex(k,f,[[.124,-.607],[.294,-.534],[.918,-.328],[1.126,-.431],[1.203,-.544]],.075,.088,ice);
      flex(k,f,[[.892,-.343],[.948,-.247],[.974,.247]],.057,.059,gel);
      hinge(k,M(f,s*.015,.16,-.579,s*H),.069);
      hinge(k,M(f,s*.014,.931,-.339,s*H),.059);
      tag(k,up(f,0,.226,.615),.084);
    }
    for(const t of signs)belt(k,M(I,0,.933,.03+t*.107),.421);
    for(const s of signs)rod(k,I,[s*.19,.932,-.082],[s*.19,.932,.147],.022,gun);
    rod(k,I,[-.371,1.183,-.518],[.371,1.183,-.518],.048,gun);
    monitor(k,M(I,0,1.218,-.451,0,-.496),.575,.289);
    flat(k,I,0,1.083,-.392,.263,.057,.167,ink);
    C(k,I,0,1.124,-.343,.032,.05,red);
    for(const s of signs){
      const f=M(I,s*.369);
      for(const t of signs){
        const g=M(I,s*.35,.214,.03+t*.383);
        hinge(k,up(g),.042);
        rod(k,g,[0,0,0],[-s*.144,.721,-t*.266],.014,orange);
        rod(k,g,[-s*.144,.721,-t*.266],[-s*.163,.783,-t*.276],.022,gun);
      }
      rod(k,f,[0,.972,.012],[0,.973,.246],.039,rubber);
      for(const z of [.026,.233])disc(k,f,0,.973,z,.041,.018,ash,28);
      hinge(k,M(f,s*.016,.154,.737,s*H),.057);
    }
  },
  bag(k){
    const I=scale(root,.945,1,.945);
    dock(k,M(I,0,0,0,0,PI),.185);
    wheel(k,I,-.111,.05,.097,titanium);
    T(k,M(I,0,-.182),.058,.014,gun);
    turned(k,I,[[0,-2.2],[.137,-2.198],[.201,-2.171],[.22,-2.115],[.22,-.659],[.183,-.598],[0,-.598]],weave,56);
    for(const y of [-.736,-1.074,-1.698,-2.066]){
      wheel(k,I,y,.226,.046,gel,48);
      loop(k,I,y,.225,.005,ash);
    }
    around(4,a=>{
      const g=M(I,0,0,0,a);
      flex(k,g,[[-.227,.016],[-.554,.151],[-.636,.204],[-.798,.222]],.049,.021,gun);
      lock(k,M(g,0,-.745,.218));
      disc(k,g,0,-1.365,.207,.092,.03,gel,32);
      T(k,M(g,0,-1.365,.222),.059,.009,orange);
    });
  },
  // The slide follows the ride curve in home/index.
  slide(k){
    const I=scale(root,.966,.981,.988);
    const path=rows(26,(i,t)=>[.073+2*(1-t*.913)**1.5,-1.512+3.26*t]);
    flex(k,I,path,.945,.108,TEAM,48);
    for(const s of signs)for(let i=2;i<24;i+=5){const [y,z]=path[i];rail(k,M(I,s*.451,y+.073,z,0,-H+.537,H),.38,orange,.105);}
    flat(k,I,0,2.053,-1.642,.964,.128,.344,ice);
    flat(k,I,0,.06,1.55,.876,.12,.366,ink);
    for(const s of signs){
      const m=M(I,s*.451);
      flex(k,m,path.map(([y,z])=>[y+.049,z]),.097,.207,ice,42);
      flex(k,m,path.map(([y,z])=>[y+.147,z]),.045,.037,gun,42);
      rod(k,m,[0,.059,-1.714],[0,2.071,-1.613],.044,gun);
      rod(k,m,[0,.065,-1.69],[0,1.219,-.417],.039,titanium);
      flat(k,m,0,.042,-1.498,.114,.084,.576,ink);
      for(const i of [1,8,15,22])hinge(k,M(m,s*.01,path[i][0]+.056,path[i][1],s*H),.066);
    }
    sequence(7,i=>{
      const y=.234+i*.262;
      rod(k,I,[-.457,y,-1.717+.05*y],[.457,y,-1.717+.05*y],.032,ash);
      rod(k,I,[-.319,y,-1.717+.05*y],[.319,y,-1.717+.05*y],.037,gel);
    });
  },
  stairs(k){
    const I=scale(root,.969,.932,.98);
    for(const s of signs){
      const f=M(I,s*.496);
      flat(k,f,0,.044,0,.179,.088,1.541,gun);
      flex(k,f,[[.064,.632],[.141,.507],[1.011,-.627],[1.098,-.726]],.126,.133,ice);
      rod(k,f,[0,.072,-.682],[0,1.067,-.682],.053,gun);
      hinge(k,M(f,s*.064,.106,.542,s*H),.069);
    }
    sequence(6,i=>{
      const f=M(I,0,.2*(i+1),.665-i*.266);
      for(const s of signs)rail(k,up(f,s*.367,-.009,0),.177,orange,.079,.014);
      flat(k,f,0,-.063,0,1.198,.116,.287,TEAM,.052);
      flat(k,f,0,-.014,0,1.134,.028,.226,gel);
      for(const s of signs){
        hinge(k,M(f,s*.562,-.061,0,s*H),.044);
        inset(k,f,s*.403,-.057,.149,.174,.017,warm,1);
      }
    });
  },

  statue(k){
    const I=scale(root,.994,.998,.933);
    dock(k,I,.4);
    wheel(k,I,.127,.319,.136,gun,72);
    tag(k,M(I,0,.129,.322),.206);
    const f=M(I,0,.967,-.011,-.118,-.09,.076);
    // One boot on the magnetic shoe, the other drawn up for the next step.
    for(const s of signs){
      const hip=[s*.107,.958,-.04], knee=[s*.164,s<0 ? .589 : .724,s<0 ? .067 : .248],
        ankle=[s*.166,s<0 ? .299 : .442,s<0?-.039 : .086];
      limb(k,I,hip,knee,.113,ice);
      limb(k,I,knee,ankle,.095,ice);
      oval(k,I,...knee,.103,.124,.104,gun,18);
      const m=M(I,...ankle,s*.169,s<0?0 : .35);
      flat(k,m,0,-.013,.051,.192,.183,.291,ice);
      flat(k,m,0,-.082,.054,.21,.062,.306,rubber);
    }
    pad(k,f,0,.322,-.178,.386,.632,.247,gun,.088);
    pad(k,f,0,.326,-.296,.303,.553,.097,ice);
    vent(k,M(f,0,.298,-.344,PI),0,0,0,.223,.201,7);
    hull(k,f,[[-.067,.323,.283,.11],[.056,.383,.333,.132],[.39,.475,.354,.144],[.579,.409,.287,.122]],TEAM);
    flat(k,f,0,.062,0,.419,.101,.368,ink,.105);
    pad(k,f,0,.321,.176,.317,.229,.101,ice);
    monitor(k,M(f,0,.339,.229),.254,.13);
    for(const s of signs){
      const a=[s*.239,.478,0], b=[s*.283,s<0 ? .198 : .724,.09],d=[s*.264,s<0 ? .162 : .993,.294];
      limb(k,f,a,b,.088,ice);
      limb(k,f,b,d,.076,ice);
      for(const p of [a,b])oval(k,f,...p,.096,.097,.097,gun,16);
      oval(k,f,...d,.077,.102,.069,gel,16);
      oval(k,f,s*.218,d[1]-.02,.34,.042,.063,.041,ice,12);
      hinge(k,M(f,s*.318,.478,0,s*H),.059);
      pipe(k,f,[[s*.116,.022,.142],[s*.23,-.074,.133],[s*.25,.026,-.197],[s*.162,.142,-.251]],.012,0xff682b,24);
    }
    wheel(k,f,.602,.192,.102,ink);
    loop(k,f,.643,.183,.021,titanium);
    const helmet=M(f,0,.816,0,.174,-.145);
    O(k,helmet,0,0,0,.231,.239,.23,ice,0,32);
    oval(k,helmet,0,.008,.102,.224,.192,.172,glass,32);
    pad(k,helmet,0,.199,.12,.19,.052,.09,gun);
    strip(k,M(helmet,0,.199,.164),.173,cyan,1.33);
    for(const s of signs)hinge(k,M(helmet,s*.217,0,0,s*H),.077);
  },
  rocketmodel(k){
    dock(k,I,.245);
    for(const s of signs)rod(k,I,[s*.101,.057,0],[s*.078,.299,0],.014,ash);
    turned(k,I,[[0,.211],[.109,.211],[.143,.311],[.143,1.014],[.131,1.099],[.109,1.173],[.061,1.269],[.019,1.354],[0,1.389]],ice,52);
    wheel(k,I,.669,.148,.538,TEAM,48);
    for(const y of [.365,.96])wheel(k,I,y,.151,.041,gun,48);
    around(3,a=>{
      const g=M(I,0,0,0,a);
      hull(k,g,[[.114,.059,.084,.013,.199],[.152,.061,.14,.012,.17],[.464,.071,.089,.022,.148],[.568,.033,.052,.009,.139]],orange);
      C(k,g,0,.179,.064,.043,.097,ink);
      ring(k,M(g,0,0,.064),.132,.036,.008,titanium);
      const m=M(g,0,1.039,.137);
      disc(k,m,0,0,0,.055,.026,gun,28);
      disc(k,m,0,0,.014,.039,.018,glass,26);
      T(k,M(m,0,0,.021),.046,.007,titanium);
    });
    tag(k,M(I,0,.758,.148),.098);
  },

  rug(k){
    const I=scale(root,1,.518,1);
    flat(k,I,0,.009,0,2.4,.018,1.6,rubber,.194);
    flat(k,I,0,.02,0,2.371,.02,1.571,weave,.178);
    const f=up(I,0,.031);
    for(const s of signs){
      for(const t of signs){
        const m=M(f,s*1.036,t*.637);
        disc(k,m,0,0,0,.078,.013,gun,36);
        T(k,M(m,0,0,.007),.061,.007,ash,0,36);
        lock(k,M(m,0,0,.007),.028);
      }
      inset(k,f,0,s*.667,.004,1.762,.019,cloth);
      for(let i=-6;i<=6;i++)inset(k,spin(M(f,s*1.029,i*.074),-.349),0,0,.004,.119,.024,i===0?orange:gun);
    }
    // Bonded anti-slip welts echo the radius of the outer seam.
    for(const b of [0,.061]){
      const points=contour(2.301-b,1.497-b,.163-b/2,17).map(([x,y])=>V(x,y,.002));
      k.put(new TubeGeometry(new CatmullRomCurve3(points,true),112,.006,8,true),f,gel);
    }
    T(k,f,.491,.01,gel,0,80);
    T(k,f,.443,.008,cloth,0,80);
    around(36,a=>inset(k,spin(f,a),0,.392,.005,.011,.036,gun));
    delta(k,f,ice);
  },
  painting(k){
    const I=scale(root,1,1,.656);
    const f=frame(k,1.4,.95,I);
    // Dawn above a frozen ocean, a moon and its reflection in the ice.
    sequence(11,i=>inset(k,f,0,.339-.048*i,0,1.231,.048,
      [0x152853,0x243b73,0x39508b,0x566299,0x826b9b,0xab759c,0xcc8090,0xed8579,0xff9673,0xffab77,0xffbd76][i]));
    const sun=M(f,-.215,.096,.008);
    disc(k,sun,0,0,0,.162,.006,0xffc16b,72,1.12);
    T(k,M(sun,0,0,.005),.181,.004,0xffdf98,0,72);
    disc(k,f,.326,.219,.009,.054,.009,0xffebe0,40);
    for(let i=0;i<2;i++){
      const points=rows(39,(j,t)=>[1.23*(t-.5),-.106+.172*abs(2*t-1)+.061*sin(j*1.643+5*i)-.108*i]);
      for(let j=1;j<points.length;j++){
        const [x,y]=points[j-1],[u,v]=points[j];
        const poly=[[x,-.356],[u,-.356],[u,v],[x,y]];
        skin(k,f,[0,.006].map(z=>poly.map(([a,b])=>V(a,b,z+.014+i*.012))),i?ink:0x45496f);
      }
    }
    inset(k,f,0,-.292,.037,1.232,.177,0x176589);
    sequence(12,i=>{
      const w=.207-.012*i;
      inset(k,f,-.214+.028*sin(3*i),-.213-i*.014,.042,w,.007,i<5?0xffb079:0xe37f80);
    });
  },
  mapwall(k){
    const I=scale(root,1,1,.71);
    const f=frame(k,2,1.2,I);
    inset(k,f,0,0,0,1.818,1.039,glass,1);
    sequence(181,i=>stud(k,f,1.752*((i*.75487766)%1-.5),.953*((i*.56984029)%1-.5),.005,i%11 ? .004 : .01,i%3?ash:white));
    orbitChart(k,M(f,-.137,0,.009),.431);
    const pts=[[-.84,.177],[-.694,.311],[-.512,.148],[-.293,.21],[-.117,.043],[.126,.139],[.361,.027],[.455,-.266],[.786,-.351]];
    pts.forEach(([x,y],i)=>{
      if(i)rod(k,f,[...pts[i-1],.035],[x,y,.035],.005,cyan,.005,6);
      disc(k,f,x,y,.035,.017,.017,mint,16,1.1);
      if(i%2===0)T(k,M(f,x,y,.034),.041,.005,mint,1,24);
    });
    spectrum(k,M(f,.64,.294,.009),.41,.2,cyan);
  },
  clock(k){
    const I=scale(root,1,1,.679);
    const m=M(I,0,0,0,0,H);
    turned(k,m,[[0,0],[.277,0],[.299,.022],[.3,.064],[.282,.087],[.257,.087],[.241,.047],[0,.047]],TEAM,72);
    wheel(k,m,.05,.252,.024,glass,72);
    loop(k,m,.085,.261,.007,titanium);
    loop(k,m,.063,.158,.005,reef);
    loop(k,m,.012,.287,.009,rubber);
    for(const s of signs){
      const g=M(I,s*.071,-.081,.066);
      T(k,g,.043,.005,ash,0,40);
      around(8,a=>stud(k,spin(g,a),0,.031,.006,.003,ash));
      pad(k,spin(g,s*.82),0,.011,.008,.006,.039,.008,s<0?cyan:amber,.002);
      disc(k,g,0,0,.012,.009,.009,titanium);
    }
    around(12,a=>{
      const g=M(spin(I,a+.262),0,.279,.087);
      disc(k,g,0,0,0,.011,.01,gun,14);
      stud(k,g,0,0,.009,.006,ash);
    });
    around(60,(a,i)=>{
      const f=spin(I,a);
      inset(k,f,0,.215,.067,i%5 ? .005 : .014,i%5 ? .016 : .041,i%5?ash:ice);
      if(i%5===0)disc(k,f,0,.184,.068,.008,.01,i%15?ash:cyan,12,i%15?0:1);
    });
    for(const [a,r,z,w,c] of [[1.117,.136,.075,.025,ice],[-.902,.204,.088,.016,ice],[-2.747,.223,.1,.007,orange]])
      pad(k,spin(I,a),0,r*.39,z,w,r*1.18,.009,c,.008);
    disc(k,I,0,0,.088,.029,.046,gun,32);
    disc(k,I,0,0,.111,.013,.012,titanium,24);
    for(const s of signs)lock(k,M(I,s*.28,0,.087),.013);
    loop(k,m,.052,.245,.008,gun);
  },
  tv(k){
    const I=scale(root,1,1,.855);
    const f=frame(k,1.8,1.05,I);
    starfield(k,f,1.637,.898);
    for(const s of signs){
      const g=M(f,s*.614,.235,.009);
      T(k,g,.109,.006,reef,0,40);
      around(16,a=>stud(k,spin(g,a),0,.09,.007,.006,ice));
    }
    sequence(27,i=>inset(k,f,(i-13)*.045,-.378,.021,.036,.012,i<10?cyan:ash,i<10?1:0));
    tag(k,M(I,0,-.485,.057));
  },
  banner(k){
    const I=scale(root,1,1,.576);
    pad(k,I,0,0,.017,.814,1.914,.033,weave,.029);
    for(const s of signs){
      const f=M(I,0,s*.944,.039);
      lock(k,M(f,0,0,.027));
      rod(k,f,[-.447,0,0],[.447,0,0],.029,titanium);
      for(const t of signs){
        pad(k,f,t*.332,0,0,.12,.112,.049,gun);
        lock(k,M(f,t*.333,0,.028),.02);
        rod(k,f,[t*.382,0,0],[t*.436,0,0],.039,ink);
        inset(k,I,s*.376,t*.464,.039,.017,.843,cloth);
      }
      for(const t of signs){
        const g=M(I,t*.35,s*.843,.037);
        T(k,g,.03,.008,titanium,0,28);
        disc(k,g,0,0,.006,.02,.012,ink,18);
        lock(k,M(g,0,0,.012),.013);
        pad(k,I,t*.35,s*.888,.044,.032,.118,.016,gel,.008);
      }
      inset(k,I,0,s*.625,.039,.622,.026,cloth);
      sequence(5,i=>inset(k,spin(M(I,(i-2)*.081,s*.718,.039),-.45),0,0,0,.037,.102,i===2?orange:ice));
    }
    disc(k,I,0,0,.037,.336,.014,ink,72);
    T(k,M(I,0,0,.048),.311,.008,ice,0,72);
    T(k,scale(spin(M(I,0,0,.053),.423),1,.367,1),.365,.014,orange,0,80);
    delta(k,M(I,0,0,.062),ice);
    around(12,a=>disc(k,spin(I,a),0,.281,.05,.011,.01,ash,12));
  },

  robot(k){
    const I=scale(root,.95,1,.993);
    // Drive drums, exposed suspension pivots and two small parallel jaws.
    for(const s of signs){
      const f=M(I,s*.181,.144,0,s*H);
      disc(k,f,0,0,0,.144,.137,rubber,40);
      disc(k,f,0,0,.067,.109,.032,ash,36);
      hinge(k,M(f,0,0,.079),.071);
      around(14,a=>inset(k,spin(f,a),0,.091,.088,.012,.022,gun));
      rod(k,I,[s*.052,.229,0],[s*.172,.135,0],.052,titanium);
      const a=[s*.195,.507,0],b=[s*.246,.344,.098],d=[s*.195,.376,.229];
      limb(k,I,a,b,.05,gun);limb(k,I,b,d,.039,ice);
      hinge(k,M(I,s*.241,.347,.099,s*H),.052);
      for(const t of signs)flex(k,M(I,...d),[[t*.018,-.031],[t*.043,.008],[t*.028,.062]],.042,.024,gel,7);
      rod(k,I,[s*.196,.346,.229],[s*.196,.407,.229],.031,orange);
    }
    hull(k,I,[[.159,.251,.264,.098],[.256,.367,.343,.142],[.55,.423,.389,.166],[.624,.361,.304,.128]],TEAM);
    wheel(k,I,.658,.102,.128,gun);
    loop(k,I,.661,.106,.011,cyan,1);
    tag(k,M(I,0,.466,.189),.139);
    const head=M(I,0,.831,.036,-.164,0,-.086);
    pillow(k,head,.51,.304,.377,ice,.13);
    pad(k,head,0,0,.157,.457,.228,.106,glass,.098);
    for(const s of signs){
      disc(k,head,s*.094,.005,.209,.047,.016,reef,24);
      T(k,M(head,s*.094,.005,.219),.031,.009,cyan,1.46,24);
      hinge(k,M(head,s*.233,0,0,s*H),.067);
    }
    pad(k,I,0,.426,-.207,.277,.323,.138,gun,.075);
    vent(k,M(I,0,.394,-.274,PI),0,0,0,.181,.137);
  },
  catbed(k){
    const I=scale(root,.947,1,.97);
    net(k,M(I,0,.166,.226),.429,.112);
    // Open-front pressure hood with a curled tabby on the thermal pad.
    flat(k,I,0,.041,0,.522,.082,.438,ink,.17);
    hull(k,I,[[.049,.498,.393,.176],[.086,.599,.488,.217],[.142,.594,.482,.207],[.158,.546,.433,.196]],TEAM,false,10);
    pillow(k,up(I,0,.149),.529,.412,.082,cloth,.178);
    const hood=rows(16,(i,t)=>contour(.584-.106*t,.038,.016,6).map(([x,y])=>{
      const a=t*H;
      return V(x,.122+(.255+y)*sin(a),-.023-(.202+y)*cos(a));
    }));
    skin(k,I,hood,TEAM);
    for(const s of signs){
      const f=M(I,s*.212,.111,-.164);
      pad(k,f,0,0,0,.129,.109,.131,gun);
      hinge(k,M(f,s*.048,0,0,s*H),.043);
    }
    pad(k,I,0,.372,.003,.459,.048,.077,ice);
    strip(k,M(I,0,.368,.04),.196,warm,1);
    const fur=of(CLOTH,0xf29954), tabby=of(CLOTH,0xb64c2a);
    oval(k,I,-.038,.232,.023,.174,.086,.117,fur,24);
    const f=M(I,.107,.253,.099,.259,0,-.139);
    oval(k,f,0,0,0,.085,.076,.073,fur,24);
    for(const s of signs){
      const g=M(f,s*.049,.065,0,0,0,-s*.287);
      k.cyl(g,.037,.003,.079,fur,0,12);
      k.cyl(M(g,0,-.004,.012),.027,.002,.058,0xf58984,0,10);
      oval(k,f,s*.02,-.026,.061,.028,.021,.017,pearl,12);
      pipe(k,f,[[s*.019,.004,.071],[s*.037,-.003,.067],[s*.055,.006,.056]],.004,ink,6,6);
      oval(k,I,.056+s*.041,.193,.151,.036,.027,.049,pearl);
    }
    oval(k,f,0,-.016,.079,.011,.008,.006,tabby);
    for(let i=0;i<4;i++)oval(k,I,-.122+i*.044,.263,.031,.011,.051,.092,tabby);
    pipe(k,I,[[-.163,.226,.018],[-.194,.211,.106],[-.137,.202,.16],[-.053,.201,.166],[-.016,.201,.133]],.027,fur,24,12);
    oval(k,I,-.016,.201,.133,.029,.029,.03,pearl);
    tag(k,M(I,0,.112,.245),.107);
  },
};
