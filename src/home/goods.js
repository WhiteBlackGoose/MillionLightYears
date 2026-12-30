// Habitat fittings. Metres, deck at y=0, service face towards +Z.
// The same fasteners, radial deck sockets and two-shot mouldings recur at
// different scales. Colour belongs to the removable part of each assembly.
import { BufferGeometry, Float32BufferAttribute, Quaternion, CatmullRomCurve3, TubeGeometry, SphereGeometry } from 'three';
import { I, V, M, H, PI, TAU, signs, sequence, C, O, T, ring, pad, disc, stud, inset, vent,
  dial, cyan, mint, amber, white, red, blue } from '../station/rooms/instruments.js';
import { turned, loom, strip } from '../station/rooms/research.js';
import { of, PAINT, SATIN, METAL, POWDER, RUBBER, SOFT, CLOTH, CERAMIC, GLASSY } from '../station/surface.js';
import { TEAM } from '../versus/forge.js';

const { sin, cos, sqrt, min, max, abs } = Math;
const ice = of(POWDER,0xdbe3e3), pearl = of(CERAMIC,0xf5f4ec), ash = of(SATIN,0x879baa),
  titanium = of(METAL,0xbccbd3), gun = of(SATIN,0x364859), ink = of(POWDER,0x182634),
  rubber = of(RUBBER,0x0d151e), gel = of(SOFT,0x263645), cloth = of(CLOTH,0xc0cdd1),
  glass = of(GLASSY,0x092033), orange = of(PAINT,0xff682b), weave = of(CLOTH,TEAM), reef = 0x188ca5, warm = 0xffe2b8;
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
function grip(k,f,w,c=titanium,d=.059){
  const x=w/2;
  for(const s of signs) disc(k,f,s*x,0,0,.028,.019,ink,18);
  pipe(k,f,[[-x,0,0],[-x,0,d*.64],[-x+.026,0,d],[x-.026,0,d],[x,0,d*.64],[x,0,0]],.013,c,20,10);
}
function monitor(k,f,w,h,c=cyan){
  pad(k,f,0,0,-.015,w,h,.044,gun,.024);
  face(k,f,0,0,.009,w-.018,h-.018,.016,glass,.018);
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
function spar(k,f,h,r){
  dock(k,f,r);
  const reach=min(r*.65,(h-.054)*.692);
  const path=rows(9,(i,t)=>[.054+(h-.054)*t,-4*reach*t*(1-t)]);
  flex(k,f,path,r*.73,.076,ice);
  for(const s of signs) flex(k,M(f,s*r*.355,.008),path,.018,.048,gun);
  wheel(k,f,h,r*.7,.056,ink);
  wheel(k,f,h+.025,r*.8,.027,ash);
}

export const NAMES = {
  throne: "Commander's seat", chandelier: 'Light cluster', fireplace: 'Plasma hearth',
  piano: 'Synthesizer console', shelf: 'Data and book rack', chest: 'Cargo case',
  rug: 'Deck mat', painting: 'Living picture', catbed: 'Cat capsule', fountain: 'Zero-g fountain',
  statue: 'First spacewalk', jukebox: 'Music station', bath: 'Immersion pod', banner: 'Mission banner',
  kitchen: 'Galley', bar: 'Refreshment bar', bunk: 'Stacked berths', hammock: 'Sleep sling'
};

function seat(k,w,h,d,y,places,arms,command=false){
  const small=!arms, span=(w-(arms ? .31 : .028))/places, z=small?-.151:command?-.257:-.3;
  const base=y-.142, top=h-y, back=M(I,0,y-.055,z,0,command||small?-.119:-.17);
  if(places>1) for(const s of signs) spar(k,M(I,s*w*.285),base-.067,.218);
  else spar(k,I,base-.067,small ? .207:command ? .385 : .306);
  hull(k,M(I,0,base),[[-.06,w*.78,d*.75,.11],[-.038,w-.055,d-.044,.11],[.005,w,d,.108],[.047,w-.006,d-.01,.11]],ice);
  flat(k,I,0,base+.048,0,w-.027,.043,d-.037,ink,.11);
  const width=span*places+.018;
  pad(k,back,0,top*.47,-.02,width,top+.097,.093,ice,.11);
  pad(k,back,0,top*.47,.019,width-.029,top+.065,.058,ink,.096);
  const rear=M(back,0,top*.48,-.076,PI);
  pad(k,rear,0,0,0,width*.77,top*.62,.04,gun,.069);
  vent(k,rear,0,top*.096,.021,min(.34,width*.5),.084,4);
  tag(k,M(rear,0,-top*.16,.023));
  sequence(places,i=>{
    const x=(i+.5-places/2)*span;
    pillow(k,up(I,x,y-.054,(z+d/2)/2),span-.012,d/2-z-.012,.108,weave);
    const count=command?5:2, step=(top-.028)/count;
    sequence(count,j=>{
      const head=command&&j===4;
      pillow(k,M(back,x,.066+(j+.5)*step,head ? .133 : .092),span*(head ? .72 : .957),step-.013,head ? .197 : .12,weave,.077);
    });
    for(const s of signs){
      const a=x+s*(span/2-.055);
      // Two stitched channels parallel to the foam edges.
      const seam=up(I,x+s*(span/2-.087),y+.0045,d*.235);
      inset(k,seam,0,0,0,.005,d*.331,gel);
      sequence(10,j=>inset(k,seam,-s*.01,(j-4.5)*d*.031,0,.004,.007,cloth));
      face(k,back,a,.044,.14,.05,.106,.032,gel,.015);
      face(k,back,a,.072,.16,.038,.03,.013,orange,.007);
      if(command){
        pad(k,back,s*.354,.595,.115,.111,1.034,.23,gel,.054);
        pad(k,M(back,s*.242,.59,.197,0,0,-s*.057),0,0,0,.058,.98,.024,gun);
        face(k,back,s*.254,.81,.218,.076,.085,.025,titanium);
        inset(k,back,s*.254,.81,.236,.045,.02,rubber);
        pad(k,M(back,s*.345,1.193,.117,-s*.32),0,0,0,.127,.258,.25,ice,.056);
      }
    }
  });
  for(const s of signs){
    const x=s*(w/2-(arms ? .078 : .027));
    flex(k,M(I,s*(width/2-.039)),[[base+.01,z+.15],[base+.035,z],[y+.033,z-.039],[y+top*.56,z-(small ? .057 : .077)]],.057,.069,gun);
    if(arms) rod(k,I,[s*(width/2-.03),y-.047,z+.017],[s*(w/2-.035),y-.047,z+.017],.048,gun);
    hinge(k,M(I,s*(w/2-.043),y-.047,z+.017,s*H),small ? .042 : .069);
    if(!arms) continue;
    const a=M(I,x,y,0);
    flex(k,a,[[-.093,-.24],[.035,-.228],[.147,-.126],[.18,.106],[.18,.32]],.119,.09,ice);
    flat(k,a,0,.196,.044,.153,.057,.653,ink);
    pillow(k,up(a,0,.239,command?-.047 : .021),.146,command ? .437 : .562,.079,gel,.071);
    if(command) {
      monitor(k,scale(M(a,0,.272,.289,0,-1.06),.63),.219,.277,s>0?mint:cyan);
      strip(k,M(a,0,.195,.37),.132,cyan,1);
    } else tag(k,up(a,0,.229,.327),.089);
  }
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
function trestle(k,f,w,y,d){
  for(const s of signs){
    const m=M(f,s*w*.31);
    spar(k,m,y-.124,min(.225,d*.31));
    flat(k,m,0,y-.103,0,.26,.055,d*.71,ink);
    for(const t of signs) hinge(k,M(m,0,y-.143,t*d*.235,0,H),.039);
  }
  flat(k,f,0,y-.119,0,w*.71,.081,.167,ash);
}
function rotary(k,r,y){
  dock(k,I,r*.59);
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
    flat(k,f,(i-6.5)*.039,.044,(j-1.5)*.038,.035,.019,.032,i===13?orange:j===0?ash:gun,.005);
    inset(k,up(f,(i-6.5)*.039,.059,(j-1.5)*.038),0,0,0,.013,.005,white);
  }));
}

// Berths. The restraint bands pass over the duvet and end in cam buckles
// on the tray. A second tray clips to the same head and foot bulkheads.
function berth(k,double=false,bunk=false){
  const w=double?1.9:1.1,d=double?2.15:2.1,h=double?1.1:bunk?1.9 : .9, y=bunk ? .45 : .55;
  flat(k,I,0,.044,0,w-.166,.088,d-.237,rubber,.145);
  flat(k,I,0,y/2-.076,0,w-.21,y-.194,d-.278,gun,.148);
  for(const s of signs){
    const g=M(I,s*(w/2-.107),y/2-.034,0,s*H);
    pad(k,g,0,0,0,1.446,y-.319,.064,ash,.06);
    vent(k,g,-.422,0,.034,.331,.089,4);
    tag(k,M(g,.496,0,.035));
    grip(k,M(g,0,0,.033),.245);
  }
  const m=M(I,0,0,.067-d/2);
  pad(k,m,0,h/2+.028,0,w,h-.056,.134,ice,.12);
  for(const Y of bunk?[y,1.47]:[y]){
    const f=M(I,0,Y);
    flat(k,f,0,-.183,.006,w,.158,d-.012,ice,.12);
    flat(k,f,0,-.134,0,w+.011,.029,d+.011,ink,.12);
    flat(k,f,0,-.085,.06,w-.1,.108,d-.222,cloth,.09);
    pillow(k,up(f,0,-.049,.276),w-.102,1.418,.098,weave);
    flat(k,f,0,-.009,-.358,w-.139,.044,.127,ice);
    for(const z of [-.173,.079,.328,.578]) inset(k,up(f,0,.005,z),0,0,0,w-.216,.006,gel);
    flat(k,f,0,-.048,.784,w-.068,.122,.079,gun,.018);
    for(const s of signs){
      const a=M(f,s*(w/2-.039),-.043,.784,s*H);
      pad(k,a,0,0,0,.096,.178,.028,ink);
      face(k,a,0,0,.021,.077,.057,.024,orange);
      lock(k,M(a,0,-.053,.014));
    }
    const b=M(m,0,Y);
    pad(k,b,0,.082,.068,w-.121,.407,.084,gel,.083);
    for(const x of double?[-.444,.444]:[0]){
      pillow(k,M(f,x,.025,-.659,0,-H-.127),.775,.432,.172,cloth,.12);
      strip(k,M(b,x,.237,.108),.488,warm,1.12);
    }
    strip(k,M(f,0,-.198,d/2),w*.56,mint,1);
  }
  if(!bunk) for(const s of signs){
    const g=M(m,s*(w/2-.072),y+.033,.104);
    hinge(k,g,.049);
    flex(k,g,[[-.13,-.04],[-.045,.011],[.11,.025],[.209,.09]],.068,.046,ash);
    const lamp=M(g,0,.204,.102,0,H);
    wheel(k,lamp,0,.053,.08,gun);
    loop(k,lamp,.03,.051,.006,titanium);
    C(k,lamp,0,.041,0,.037,.009,warm,1.3,36);
  }
  if(bunk){
    for(const s of signs){
      pad(k,I,s*.469,.993,.974,.124,1.806,.136,ice,.05);
      rod(k,I,[s*.484,1.699,-.964],[s*.484,1.699,s>0 ? .258 : .961],.027,titanium);
      if(s>0) for(const z of [.261,.893]) rod(k,I,[.503,.076,z],[.503,1.735,z],.029,gun);
      for(const Y of [.264,1.286,1.695])hinge(k,M(I,s*.511,Y,.973,s*H));
    }
    sequence(6,i=>rod(k,I,[.502,.172+i*.24,.25],[.502,.172+i*.24,.897],.024,ash));
    grip(k,M(I,0,1.703,.973),.89);
    rod(k,I,[-.467,1.703,.97],[.467,1.703,.97],.036,gun);
    for(const s of signs)pad(k,I,s*.47,1.596,-.334,.046,.23,1.207,gun);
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
function faucet(k,f){
  wheel(k,f,.019,.055,.052,gun);
  pipe(k,f,[[0,.03,0],[0,.263,0],[0,.312,.046],[0,.311,.172],[0,.243,.207]],.022,titanium,24,16);
  C(k,f,0,.251,.207,.027,.049,gun);
  for(const s of signs) dial(k,scale(M(f,s*.123,.014,0),.74),s,s<0?blue:red);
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

// Hydroponics. A leaf has a raised midrib, two folded faces and a
// returning skin. The stem enters along +Z and curves up by 'rise'.
const foliage=[0x28745c,0x399965,0x73be63,0x97d665,0x246e59];
function leaf(k,f,length,rise,width,arch,c,n=6){
  skin(k,f,rows(n+1,(i,t)=>{
    const y=rise*t+arch*sin(PI*t),z=length*t;
    const w=width*(.036+sin(PI*t)**.73*(.69+.51*t)), x=.19*width*sin(TAU*t);
    return [[1,0],[.4,.167],[0,.24],[-.4,.167],[-1,0],[0,-.068]].map(([u,v])=>V(x+u*w,y+v*w,z));
  }),c);
}
function planter(k,f,r,h){
  const n=r>.3?72:40;
  wheel(k,f,h*.086,.795*r,h*.172,rubber,n);
  turned(k,f,[[0,h*.124],[r*.758,h*.124],[r*.88,h*.23],[r,h*.795],[r*.993,h*.872],[r*.94,h*.95],[0,h*.95]],TEAM,n);
  wheel(k,f,h*.951,r*.905,.039,ink,n);
  around(10,(a,i)=>{
    const g=M(f,0,h*.95+.018,0,a);
    k.put(new SphereGeometry(1,8,5),scale(M(g,0,0,r*.58),r*.087,r*.054,r*.102),i%3?gun:ash);
  });
  loop(k,f,h*.974,r*.875,.013,titanium);
  loop(k,f,h*.29,r*.896,.009,gun);
  around(3,a=>{
    const g=M(M(f,0,0,0,a),0,h*.576,r*.956,0,.139);
    pad(k,g,0,0,0,r*.553,h*.34,.032,gun);
    inset(k,g,0,0,.021,r*.36,.012,mint,1);
    lock(k,M(g,0,-h*.092,.016),.012);
  });
}
function rosette(k,f,r,h,n){
  sequence(n,i=>{
    const t=i/n,m=M(f,0,0,0,i*2.39996);
    leaf(k,m,r*(1-.79*t),h*(.165+.835*t),r*(.18+.081*sin(i*3)),h*.227,foliage[i%5],8);
  });
}
function canopy(k,f,r,n){
  sequence(n,i=>leaf(k,M(f,0,0,0,i*2.4),r*(1-.55*i/n),r*(.06+i/n*.71),r*.295,r*.203,foliage[(i+2)%5],4));
}

// Reef displays. The frame is open between the pillars. The blue depth
// comes from the ceramic light panel behind the fish and the kelp.
function oval(k,f,x,y,z,w,h,d,c,n=12,e=0){
  k.put(new SphereGeometry(1,n,Math.ceil(n*.54)),scale(M(f,x,y,z),w,h,d),c,e);
}
function fish(k,f,c){
  oval(k,f,0,0,0,.131,.078,.042,c,16);
  oval(k,f,-.049,0,0,.018,.076,.044,ice);
  for(const s of signs){
    oval(k,f,.066,.016,s*.032,.017,.017,.01,ink,8);
    oval(k,f,.071,.02,s*.041,.006,.006,.004,ice,6);
    oval(k,spin(f,s*.52),-.148,s*.045,0,.073,.028,.012,c,10);
    oval(k,spin(f,s*.27),-.04,s*.071,0,.067,.024,.01,amber,9);
  }
}
function reefTank(k,big){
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
  const n=big?15:9;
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
    }else sequence(6,j=>{
      leaf(k,M(f,0,0,-.062,j*2.4,0,.167*(j-2.5)),.084,.228+(big ? .47 : .218)*abs(sin(i+j)),.052,.116,foliage[(i+j)%5]);
    });
  });
  const shoal=big?12:5;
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
  turned(k,g,[[0,-.116],[.93,-.116],[1,-.016],[1,.104],[.932,.161],[.81,.161],[.761,.085],[0,.085]],ink,48);
  loop(k,g,.137,.881,.028,c,1.19);
  turned(k,g,[[0,.106],[.791,.106],[.773,.172],[.668,.208],[.56,.199],[.21,.133],[0,.133]],gel,42);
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
  T(k,scale(M(a,0,0,.017),1,.164,1),r*1.48,.008,cyan,1.14,72);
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
function frame(k,w,h){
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
  stool(k){
    dock(k,I,.19);
    turned(k,I,[[0,.064],[.096,.064],[.092,.1],[.066,.133],[.057,.425],[0,.425]],ice,44);
    wheel(k,I,.465,.044,.216,titanium);
    for(const y of [.14,.224,.4,.55]) wheel(k,I,y,.071,.032,ink);
    loop(k,I,.219,.171,.016,titanium);
    around(3,a=>flex(k,M(I,0,0,0,a),[[.224,.04],[.218,.108],[.219,.176]],.04,.023,gun,5));
    hinge(k,M(I,0,.396,.059),.034);
    turned(k,I,[[0,.529],[.065,.529],[.105,.565],[.182,.581],[.2,.613],[0,.613]],gun,48);
    loop(k,I,.596,.188,.009,ash);
    turned(k,I,[[0,.604],[.177,.604],[.192,.617],[.197,.651],[.19,.686],[.163,.7],[0,.7]],weave,56);
    loop(k,I,.64,.195,.005,gel);
    loop(k,I,.701,.133,.004,cloth);
  },
  armchair(k){seat(k,.95,.95,.9,.43,1,true);},
  sofa(k){seat(k,2.1,.85,.95,.43,3,true);},
  bench(k){
    for(const s of signs){
      const m=M(I,s*.558);
      spar(k,m,.311,.183);
      hinge(k,M(m,0,.316,.125),.042);
      pad(k,m,0,.303,0,.104,.079,.267,gun);
    }
    flat(k,I,0,.353,0,1.6,.089,.45,ice,.11);
    flat(k,I,0,.388,0,1.565,.047,.439,gun);
    sequence(3,i=>pillow(k,up(I,(i-1)*.52,.433),.508,.426,.074,weave));
    for(const s of signs) tag(k,M(I,s*.574,.345,.224));
  },
  throne(k){seat(k,1.1,1.9,1,.55,1,true,true);},

  table(k){
    trestle(k,I,1.6,.75,.9);
    top(k,I,1.6,.75,.9);
    // Flush magnetic tie-downs leave the centre clear for objects.
    for(const s of signs)for(const t of signs){
      const f=up(I,s*.641,.75,t*.297);
      disc(k,f,0,0,0,.064,.012,ink,40);
      T(k,M(f,0,0,.007),.048,.006,titanium,0,32);
      stud(k,f,0,0,.011,.029,ash);
      inset(k,spin(f,s*t*.61),0,0,.016,.034,.007,ink);
    }
  },
  roundtable(k){
    rotary(k,.6,.75);
    loop(k,I,.75,.53,.006,ash);
    wheel(k,I,.75,.124,.012,ink);
    wheel(k,I,.758,.109,.012,ash);
    around(6,a=>stud(k,up(M(I,0,0,0,a),0,.769,.077),0,0,0,.012,ink));
  },
  coffee(k){
    top(k,I,1.1,.42,.6);
    for(const s of signs){
      const f=M(I,s*.346);
      flat(k,f,0,.025,0,.155,.05,.488,rubber);
      flex(k,f,[[.043,.171],[.064,-.094],[.096,-.167],[.23,-.182],[.305,-.097],[.33,.142]],.141,.053,ice);
      for(const t of signs)lock(k,up(f,t*.046,.073,.114));
      hinge(k,M(f,s*.073,.158,-.176,s*H),.042);
    }
    for(const s of signs){
      const f=up(I,s*.373,.42,-.125);
      disc(k,f,0,0,0,.096,.011,gun,48);
      T(k,M(f,0,0,.006),.079,.007,titanium,0,44);
      T(k,M(f,0,0,.006),.06,.005,rubber,0,42);
      disc(k,f,0,0,.008,.043,.009,gel,36);
    }
    flat(k,I,0,.119,0,.827,.045,.361,gun);
    for(const s of signs)hinge(k,M(I,s*.341,.112,.174),.031);
    flat(k,I,0,.14,0,.765,.018,.296,gel);
  },
  desk(k){
    trestle(k,I,1.6,.75,.8);top(k,I,1.6,.75,.8);
    keyboard(k,M(I,-.097,.75,.208));
    for(const s of signs){
      const m=M(I,s*.302,.746,-.23);
      flat(k,m,0,.021,0,.21,.057,.172,ink);
      rod(k,m,[-.09,.06,0],[.09,.06,0],.039,titanium);
      hinge(k,M(m,s*.09,.06,0,s*H),.04);
      loom(k,m,[[0,.018,-.066],[0,.118,-.119],[0,.212,-.098],[0,.211,-.045]],.013,0xff682b);
    }
    const g=M(I,0,.999,-.226,0,-.17);
    monitor(k,g,1.14,.4);
    pad(k,g,0,0,-.051,.91,.298,.05,ice,.057);
    vent(k,M(g,0,0,-.079,PI),0,.04,0,.407,.104);
    flat(k,I,.373,.758,.198,.238,.024,.214,gun);
    O(k,I,.388,.79,.184,.044,.031,.072,ice);
  },
  bar(k){
    top(k,I,2.2,1.12,.7,ice);
    flat(k,I,0,.051,-.038,1.898,.102,.473,ink,.111);
    hull(k,I,[[.074,1.826,.39,.09,-.041],[.16,1.89,.407,.108,-.052],[.936,2.08,.46,.138,-.036],[1.046,2.1,.499,.145,-.038]],TEAM);
    for(const s of signs){
      const f=M(I,s*.845);
      flex(k,f,[[.08,.061],[.188,.141],[.791,.168],[1.019,.222]],.094,.083,gun);
      rod(k,f,[0,.246,.13],[0,.246,.297],.033,ash);
      hinge(k,M(f,0,.246,.305));
      grip(k,M(f,0,.598,.203,0,0,H),.34);
    }
    rod(k,I,[-.936,.246,.292],[.936,.246,.292],.025,titanium);
    pad(k,I,0,.713,.172,1.405,.304,.081,ink,.087);
    strip(k,M(I,0,.753,.212),1.26,cyan,1.4);
    sequence(13,i=>inset(k,I,(i-6)*.079,.65,.219,.046,.021,i===6?orange:ash));
    for(const s of signs){
      const m=M(I,s*.471,.55,-.242,PI);
      pad(k,m,0,0,0,.903,.772,.103,ice,.051);
      grip(k,M(m,0,.251,.051),.33);
      for(const t of signs)hinge(k,M(m,t*.357,.242,.051),.041);
      vent(k,m,0,-.189,.054,.53,.181);
    }
  },
  poker(k){
    rotary(k,.75,.77);
    loop(k,I,.761,.707,.036,gel);
    loop(k,I,.771,.534,.006,cloth);
    around(6,(a,i)=>{
      const f=M(I,0,.77,0,a);
      flat(k,f,0,.006,.617,.292,.022,.081,ink);
      for(const s of signs){
        const g=M(f,s*.044,.006,.399,s*.125);
        flat(k,g,0,0,0,.077,.009,.112,ice,.009);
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
  hammock(k){
    flat(k,I,0,.065,0,.137,.095,2.139,gun);
    for(const s of signs){
      const f=M(I,0,0,0,s<0?PI:0);
      flat(k,f,0,.039,.885,.9,.078,.199,ink);
      flex(k,f,[[.066,.797],[.13,.983],[.493,1.14],[1.235,1.254]],.113,.088,ice);
      for(const t of signs){
        hinge(k,M(f,.049*t,1.222,1.247,t*H),.053);
        lock(k,up(f,t*.357,.079,.881));
        for(let i=1;i<=3;i++)rod(k,f,[t*.126*i,.879,.948],[t*.04,1.215,1.247],.009,gun);
      }
      rod(k,f,[-.407,.877,.947],[.407,.877,.947],.024,titanium);
    }
    const path=rows(13,(i,t)=>[.577+.301*(2*t-1)**2,(2*t-1)*.95]);
    flex(k,I,path,.767,.046,weave,36);
    for(const s of signs){
      flex(k,M(I,s*.372,.012),path,.049,.062,gel,31);
      flex(k,M(I,s*.331,.006),path,.015,.057,cloth,29);
    }
    pillow(k,M(I,0,.76,-.616,0,-H-.36),.564,.363,.102,cloth);
  },

  shelf(k){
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
    for(const s of signs) for(const t of signs)lock(k,M(I,s*.554,1.076+t*.933,.184));
    for(const s of signs)vent(k,M(I,0,1+s*.63,-.185,PI),0,0,0,.626,.165);
  },
  locker(k){locker(k,false);},
  chest(k){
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
      grip(k,M(I,s*.444,.236,0,s*H),.213,ash,.031);
      flat(k,I,s*.267,.551,0,.046,.017,.336,ash);
    }
    pad(k,I,0,.264,.236,.433,.15,.035,ink);
    grip(k,M(I,0,.269,.255),.286,orange,.021);
    for(const s of signs)hinge(k,up(I,s*.265,.531,0),.04);
    tag(k,up(I,0,.553,0),.215);
  },
  kitchen(k){
    casing(k,M(I,0,0,-.039),2.394,.877,.58,gun);
    top(k,I,2.4,.953,.7,ice);
    pad(k,I,0,1.397,-.296,2.362,1.396,.096,gun,.078);
    pad(k,I,0,1.308,-.254,2.212,.64,.041,ash);
    sequence(4,i=>{
      const x=(i-1.5)*.567;
      door(k,M(I,x,.471,.231),.553,.692,TEAM,i%2?1:-1);
      door(k,M(I,x,1.849,-.036),.556,.44,ice,i%2?-1:1);
    });
    flat(k,I,0,1.851,-.155,2.35,.49,.341,gun);
    strip(k,M(I,0,1.589,-.074,0,H),2.16,warm,1.24);
    for(const s of signs){
      const g=M(I,.624+s*.231,.954,.04);
      wheel(k,g,.005,.207,.018,glass,56);
      loop(k,g,.014,.161,.008,titanium);
      loop(k,g,.014,.134,.005,orange);
      dial(k,scale(M(I,.624+s*.113,.958,.269),.77),s,gun);
    }
    const b=M(I,-.594,.949,.051);
    flat(k,b,0,.018,0,.823,.041,.417,titanium);
    flat(k,b,0,.037,0,.74,.02,.356,gun);
    C(k,b,0,.047,0,.056,.014,ink);
    faucet(k,M(I,-.594,.954,-.17));
    monitor(k,M(I,.457,1.344,-.215),.584,.245);
    for(const s of signs)grip(k,M(I,s*1.049,1.289,-.232,0,0,H),.332,orange);
  },
  fridge(k){locker(k,true);},

  bath(k){
    basin(k,I,.85,1.75,.574,.3,pearl);
    hull(k,I,[[.115,.715,1.529,.317],[.262,.791,1.643,.347],[.485,.864,1.762,.38],
      [.485,.808,1.72,.359],[.115,.651,1.456,.277]],TEAM,true,18);
    pillow(k,M(I,0,.547,-.695,0,-.741),.467,.226,.139,gel);
    for(const s of signs){
      const f=M(I,s*.391,.568,.063,s*H, -H);
      grip(k,f,.449,titanium);
      for(const z of [-.372,.366])hinge(k,M(I,s*.388,.417,z,s*H));
    }
    monitor(k,up(I,0,.573,.797),.274,.13);
  },
  shower(k){
    dock(k,I,.475);
    wheel(k,I,.095,.433,.076,ice,72);
    wheel(k,I,.128,.371,.025,gun,72);
    for(let i=-6;i<=6;i++)inset(k,up(I,0,.145,.05*i),0,0,0,2*sqrt(.34**2-(.05*i)**2),.016,rubber);
    pad(k,I,0,1.154,-.389,.438,2.079,.152,TEAM,.086);
    for(const s of signs){
      const x=s*.367;
      rod(k,I,[x,.096,-.202],[x,2.117,-.202],.029,titanium);
      rod(k,I,[x,.905,-.21],[x,1.318,-.21],.036,gel);
      for(const y of [.271,1.971])rod(k,I,[x,y,-.202],[0,y,-.414],.021,ash);
      dial(k,M(I,s*.099,1.073,-.303,0,H),s,s<0?blue:red);
    }
    monitor(k,M(I,0,1.343,-.299),.346,.159);
    loom(k,I,[[-.111,.968,-.318],[-.188,.574,-.174],[-.288,.811,-.122],[-.277,1.463,-.246]],.016,0x30445a);
    rod(k,I,[-.278,1.434,-.248],[-.278,1.737,-.213],.028,ice);
    disc(k,I,-.278,1.727,-.211,.069,.074,gun,26);
    rod(k,I,[-.284,1.561,-.236],[0,1.561,-.394],.024,ash);
    wheel(k,I,2.133,.466,.086,TEAM,72);
    wheel(k,I,2.177,.361,.032,gun,72);
    loop(k,I,2.193,.276,.009,titanium);
    vent(k,up(I,0,2.196,0),0,0,0,.248,.135);
    wheel(k,I,2.094,.409,.043,ice,72);
    loop(k,I,2.073,.369,.012,warm,1.42);
    wheel(k,I,2.062,.236,.053,titanium,48);
    for(let i=1;i<=3;i++)around(i*8,a=>C(k,M(I,0,0,0,a),0,2.033,.064*i,.011,.014,gun,0,8));
  },
  toilet(k){
    const f=M(I,0,0,.063);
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
    wheel(k,I,.031,.146,.062,ink);
    wheel(k,I,.076,.143,.05,TEAM);
    C(k,I,0,.196,0,.112,.206,warm,1.41,40);
    around(4,a=>rod(k,M(I,0,0,0,a),[0,.088,.123],[0,.313,.123],.009,titanium));
    wheel(k,I,.308,.134,.042,gun);
    wheel(k,I,.333,.113,.029,TEAM);
    grip(k,up(I,0,.344,0),.142,ash,.044);
    loop(k,I,.088,.133,.012,gun);
    for(const s of signs)lock(k,M(I,0,.065,s*.141,s<0?PI:0));
  },
  strip(k){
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
    for(let i=-3;i<=3;i++){
      pad(k,m,i*.282,0,.004,.023,.139,.019,gun,.006);
      for(const t of signs)stud(k,m,i*.282,t*.056,.019,.007);
    }
  },
  chandelier(k){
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
    planter(k,I,.245,.384);
    rosette(k,M(I,0,.359),.314,.862,36);
    for(const s of signs){
      const f=M(I,s*.071,.36,0);
      rod(k,f,[0,0,0],[0,.619,.026],.007,foliage[0]);
      leaf(k,M(f,0,.587,.026),.089,.154,.038,.054,s<0?orange:0xff9a5c);
    }
  },
  palm(k){
    planter(k,I,.412,.514);
    const path=rows(14,(i,t)=>[0,.448+1.521*t,.096*sin(PI*t)]);
    pipe(k,I,path,.066,foliage[0],26,14);
    for(const [x,y,z] of path)C(k,I,x,y,z,.074,.052,0x6d9959,0,16);
    sequence(11,i=>{
      const g=M(I,0,1.878+.014*i,0,i*TAU/6+.19);
      const h=i<6?-.489 : .114,r=i<6 ? .619 : .513,a=i<6 ? .418 : .367;
      const pts=rows(9,(j,t)=>[0,h*t+a*sin(t*PI),r*t]);
      pipe(k,g,pts,.009,foliage[3],12,6);
      for(const s of signs)for(let j=1;j<=7;j++){
        const [x,y,z]=pts[j], w=sin(j*PI/8);
        leaf(k,M(g,x,y,z,s*1.194), .207*w,-.042-j*.014,.051,.045,foliage[(i+j)%3],4);
      }
    });
    rosette(k,M(I,0,1.997),.219,.538,9);
  },
  bonsai(k){
    const g=scale(I,1,.75,.783);
    planter(k,g,.229,.158);
    pipe(k,I,[[0,.106,0],[-.039,.185,0],[.029,.27,0],[.017,.322,0],[.075,.405,0]],.026,0x457568);
    for(const [x,y,z,r] of [[-.132,.221,.014,.111],[.13,.263,.057,.105],[-.08,.334,-.057,.115],[.054,.398,-.011,.121]]){
      rod(k,I,[0,y-.067,0],[x,y,z],.017,0x477660,.009);
      canopy(k,M(I,x,y,z),r,17);
    }
  },
  planter(k){
    casing(k,I,1.581,.276,.47,TEAM);
    flat(k,I,0,.266,0,1.6,.049,.491,ice,.101);
    flat(k,I,0,.287,0,1.514,.032,.399,rubber,.085);
    strip(k,M(I,0,.183,.235),.587,mint,1);
    sequence(9,i=>{
      const f=M(I,(i-4)*.161,.292,.061*sin(i*2));
      rosette(k,f,.157,.215,9);
      const h=.294+.071*cos(i*4);
      rod(k,f,[0,0,0],[0,h,0],.007,foliage[1]);
      around(6,a=>leaf(k,M(f,0,h,0,a),.08,.027,.039,.025,[0xff6047,0xffcb49,0xe586cf,ice][i%4],4));
      O(k,f,0,h+.029,0,.025,.02,.025,amber);
    });
  },
  ivy(k){
    pad(k,I,0,0,.037,1.6,2,.074,TEAM,.127);
    for(let i=0;i<6;i++){
      const g=M(I,0,.819-i*.31,.094);
      pad(k,g,0,0,0,1.473,.151,.093,gun,.044);
      for(const s of signs)lock(k,M(g,s*.726,0,.039));
      sequence(10,j=>{
        const f=M(g,(j-4.5)*.136,.055,.054,0,0,sin(j+i)*.37);
        for(const s of signs) leaf(k,M(f,0,0,0,s*.627,0,s*.424),.104,-.219,.078,.099,foliage[(j+i+s+5)%5],5);
        leaf(k,f,.087,-.246,.061,.129,foliage[(i+j*3)%5],4);
      });
    }
  },
  tree(k){
    planter(k,I,.567,.639);
    const bark=0x516b58;
    rod(k,I,[0,.57,0],[0,2.38,0],.119,bark,.036,24);
    sequence(16,i=>{
      const f=M(I,.043,1.077+.074*i,-.038,i*2.4+.164),r=.559-i*.014;
      rod(k,f,[0,0,0],[0,.213,r*.63],.062,bark,.034);
      rod(k,f,[0,.207,r*.607],[0,.477,r],.037,bark,.014);
      const m=M(f,0,.463,r);
      canopy(k,m,.348,22);
      for(const s of signs){
        const g=M(m,s*.128,.028,.064);
        rod(k,m,[0,0,0],[s*.128,.017,.064],.011,foliage[0]);
        rod(k,g,[0,0,0],[0,-.116,0],.005,foliage[0]);
        if(i%2||s>0)k.put(new SphereGeometry(.067,12,8),M(g,0,-.13),orange);
      }
    });
    canopy(k,M(I,0,2.36),.511,34);
    for(const s of signs){
      rod(k,I,[0,1.63,0],[s*.541,1.888,0],.042,bark,.022);
      canopy(k,M(I,s*.551,1.881,0),.341,18);
    }
  },

  aquarium(k){reefTank(k,false);},
  fishwall(k){reefTank(k,true);},
  fireplace(k){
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
    const f=M(I,0,.851,0,0,0,-.346);
    T(k,f,.587,.058,gun,0,80);
    T(k,M(f,0,0,.057),.587,.012,titanium,0,80);
    around(6,a=>{
      const g=spin(f,a);
      C(k,g,0,.541,0,.074,.112,ice);
      C(k,g,0,.482,0,.051,.021,cyan,1.4);
      oval(k,g,0,.423,0,.024,.029,.026,0x3fc7ed,12);
    });
    const water=of(GLASSY,0x27a4d5);
    O(k,f,0,0,0,.356,.356,.356,water,0,64);
    for(let i=0;i<3;i++){
      const g=spin(f,i*.173);
      k.put(new TubeGeometry(new CatmullRomCurve3(rows(14,(j,t)=>{
        const x=(t-.5)*.484,y=.197+.034*i+.026*sin(t*5);
        return V(x,y,sqrt(max(.002,.356**2-x*x-y*y)));
      })),20,.006,6),g,0x9fe9ff);
    }
    around(6,(a,i)=>oval(k,spin(f,a),.118,.347,.129,.024,.024,.024,water));
  },
  hologlobe(k){
    projector(k);
    const f=spin(M(I,0,1.225),-.384);
    O(k,f,0,0,0,.452,.452,.452,0x124b83,1,64);
    for(let i=-4;i<=4;i++)loop(k,f,i*.091,sqrt(.455**2-(i*.091)**2),.004,0x4abde8,1);
    sequence(6,i=>T(k,M(f,0,0,0,i*PI/6),.455,.005,cyan,1,64));
    rod(k,f,[0,-.565,0],[0,.566,0],.014,titanium);
    T(k,f,.549,.021,ice,0,72);
    for(const s of signs)C(k,f,0,s*.533,0,.047,.067,gun);
  },
  holoship(k){
    projector(k);
    const f=M(I,0,1.178,0,-.507,.324,-.337);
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
    // Two powered speaker pods linked by an inclined bank of patch leads.
    for(const s of signs){
      const f=M(I,s*.537);
      flat(k,f,0,.054,0,.347,.108,1.592,gun,.127);
      flex(k,f,[[.069,.309],[.139,.058],[.503,-.016],[.694,.063],[.756,.432]],.18,.13,ice);
      hinge(k,M(f,s*.091,.501,-.02,s*H),.101);
      const g=M(f,0,.063,-.567,-s*.218);
      casing(k,g,.339,1.382,.479,TEAM);
      for(const y of [.387,.723,1.196])speaker(k,M(g,0,y,.238),.141);
      strip(k,M(g,0,.975,.24),.277,cyan,1.22);
      for(let j=0;j<3;j++)loom(k,f,[[0,.934,-.454],[-s*.144,.974,-.427+j*.07],[-s*.196,.793,-.109+j*.039],[-s*.203,.864,.064+j*.05]],.011,[0x141d2a,0xff682b,0x4981a9][j]);
    }
    flat(k,I,0,.772,.388,1.5,.161,.917,ink,.137);
    flat(k,I,0,.836,.346,1.477,.084,.884,ice);
    pad(k,I,0,.948,.112,1.393,.236,.361,gun);
    const m=M(I,0,1.148,.082,0,-.335);
    spectrum(k,m,.82,.313,mint,36);
    for(const s of signs){
      monitor(k,M(m,s*.54,0,0),.224,.273);
      for(let i=0;i<5;i++){
        const f=M(I,s*(.213+i*.094),1.071,.211);
        dial(k,scale(f,.738),s*.598,i===2?orange:ash);
      }
    }
    flat(k,I,0,.886,.541,1.346,.065,.492,rubber);
    sequence(42,i=>{
      const x=(i-20.5)*.031;
      flat(k,I,x,.918,.557,.029,.045,.425,pearl,.005);
      if(![2,6].includes(i%7)){
        flat(k,I,x+.0155,.963,.462,.02,.057,.243,ink,.005);
        inset(k,up(I,x+.0155,.996,.372),0,0,0,.012,.026,ash);
      }
    });
    flat(k,I,0,.107,.232,.547,.084,.296,ink);
    for(let i=-1;i<=1;i++)flat(k,M(I,i*.132,.164,.292,0,.18),0,0,0,.081,.044,.241,titanium);
    for(const s of signs)rod(k,I,[s*.207,.11,.203],[s*.484,.061,.118],.029,gun);
  },
  jukebox(k){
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
    flat(k,I,0,.062,0,.726,.124,.87,gun,.111);
    hull(k,I,[[.079,.695,.794,.091],[.207,.723,.832,.101],[.838,.629,.672,.067,-.084],[.976,.711,.782,.083,-.018]],TEAM);
    pad(k,I,0,.546,.309,.489,.432,.143,ink,.074);
    vent(k,I,0,.478,.384,.322,.127);
    tag(k,M(I,0,.659,.384));
    flat(k,I,0,.986,.032,.75,.112,.824,ice);
    flat(k,I,0,1.042,.206,.693,.041,.356,gun);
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
    for(const s of signs){
      const f=M(I,0,0,s*.784,0);
      trestle(k,f,1.337,.77,.731);
    }
    top(k,I,1.5,.772,2.6,gun);
    flat(k,I,0,.787,0,1.402,.059,2.515,weave,.116);
    for(const s of signs){
      flat(k,I,0,.836,s*1.231,1.271,.105,.134,ink);
      for(const t of signs)flat(k,I,s*.687,.835,t*.61,.123,.107,1.096,ink);
      for(const z of [-1.195,0,1.195]){
        const f=M(I,s*.649,.819,z);
        wheel(k,f,.017,.087,.052,rubber);
        loop(k,f,.048,.077,.014,titanium);
      }
      for(let i=-4;i<=4;i++)if(i)stud(k,up(I,s*.681,.894,i*.241),0,0,0,.012,white);
    }
    for(let i=0;i<5;i++)for(let j=0;j<=i;j++)
      oval(k,I,(j-i*.5)*.075,.851,-.391-i*.066,.036,.036,.036,[red,blue,amber,ice,orange,ink][(i+2*j)%6]);
    O(k,I,.291,.851,.509,.036,.036,.036,pearl);
    rod(k,I,[-.521,.838,-.038],[.564,.854,1.037],.009,ash,.023);
    rod(k,I,[.324,.852,.798],[.564,.854,1.037],.024,gel);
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
    rod(k,I,[-.371,1.183,-.518],[.371,1.183,-.518],.048,gun);
    monitor(k,M(I,0,1.218,-.451,0,-.496),.575,.289);
    flat(k,I,0,1.083,-.392,.263,.057,.167,ink);
    C(k,I,0,1.124,-.343,.032,.05,red);
    for(const s of signs){
      const f=M(I,s*.369);
      rod(k,f,[0,.972,.012],[0,.973,.246],.039,rubber);
      for(const z of [.026,.233])disc(k,f,0,.973,z,.041,.018,ash,28);
      hinge(k,M(f,s*.016,.154,.737,s*H),.057);
    }
  },
  bag(k){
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
    const path=rows(26,(i,t)=>[.073+2*(1-t*.913)**1.5,-1.512+3.26*t]);
    flex(k,I,path,.945,.108,TEAM,48);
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
    for(const s of signs){
      const f=M(I,s*.496);
      flat(k,f,0,.044,0,.179,.088,1.541,gun);
      flex(k,f,[[.064,.632],[.141,.507],[1.011,-.627],[1.098,-.726]],.126,.133,ice);
      rod(k,f,[0,.072,-.682],[0,1.067,-.682],.053,gun);
      hinge(k,M(f,s*.064,.106,.542,s*H),.069);
    }
    sequence(6,i=>{
      const f=M(I,0,.2*(i+1),.665-i*.266);
      flat(k,f,0,-.063,0,1.198,.116,.287,TEAM,.052);
      flat(k,f,0,-.014,0,1.134,.028,.226,gel);
      for(const s of signs){
        hinge(k,M(f,s*.562,-.061,0,s*H),.044);
        inset(k,f,s*.403,-.057,.149,.174,.017,warm,1);
      }
    });
  },

  statue(k){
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
      loom(k,f,[[s*.116,.022,.142],[s*.23,-.074,.133],[s*.25,.026,-.197],[s*.162,.142,-.251]],.022,0xff682b);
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
    const f=frame(k,1.4,.95);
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
    const f=frame(k,2,1.2);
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
    const f=frame(k,1.8,1.05);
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
