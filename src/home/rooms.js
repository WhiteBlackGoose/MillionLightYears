// The rooms of a station of one's own as one sees them from within: linings of parts that do something, and what each kind
// of room is for. Made of the same parts as the ship's rooms (station/rooms), so that both look like one yard built them.
// Wall frames: x along, y up from the middle, +z into the room, the wall at z = 0. Corner frames: on the floor, +z into the
// room, about 1.9 m wide. The colours FIELD, STRIP, EDGE and BOARD stand for what the player painted (view.js).
import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { Kit, Bin } from '../station/kit.js';
import { of, METAL, SATIN, SOFT, RUBBER, CLOTH, CERAMIC, GLASSY, PAINT, POWDER } from '../station/surface.js';
import { M, B, C, beam, T, H, TAU, signs, sequence, radial, pad, stud, vent, inset, disc, screen as panel, gun, alloy, black, brass, steel, cyan, mint, amber, white, red, blue } from '../station/rooms/instruments.js';
import { turned, rail, brace, net, sleeve, belt } from './restraints.js';
import { PLAN } from './fitted.js';
import { service } from './goods.js';
import { loom } from '../station/rooms/research.js';
import * as Flora from '../station/flora.js';
export const FIELD = 0xff00ff, STRIP = 0x00ffff, EDGE = 0xffff01, BOARD = 0xff0002;
const I = new Matrix4(), V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), tint = new Color();
const orange = 0xe8762f, warm = 0xffe2b8, ink = 0x162333, dark = of(SATIN, 0x343d49), rubber = of(RUBBER, 0x14191f), bright = of(METAL, 0xb9c3cb), copper = of(METAL, 0xb87343), enamel = of(CERAMIC, 0xe4e6e1);

// ---- a kit that keeps still: what moves in the ship is baked in as it stands, displays are put into one sheet of pictures
const none = () => { };
export const still = draw => Flora.lush(() => laid(draw));
function laid(draw) {
  const k = Object.create(Kit.prototype), shown = [], late = []; Object.assign(k, { bin: new Bin(true), lights: [], ticks: [], id: 'home', floor: 0, room: { tone: warm }, group: { add: none }, st: { solids: { box: none, post: none, add: none }, seats: [], beds: [], spots: [], loose: { add: none } } });
  k.at = () => I; k.seat = k.bunk = k.solid = k.post = k.light = none; k.spot = () => ({});
  k.live = (o, m) => { bake(k, o, m || I); return o; }; k.loose = (o, m) => { bake(k, o, m); return { v: V() }; };
  k.screen = (m, w, h, d) => { const s = { geometry: { dispose: none } }; shown.push(s); return s; }; k.tick = f => { if (f.name === 'finish') late.push(f); };
  draw(k); for (const f of late) f(); const p = [], uv = []; for (const s of shown) if (s.geometry.attributes) { p.push(...s.geometry.attributes.position.array); uv.push(...s.geometry.attributes.uv.array); }
  let g = null; if (p.length) { g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(p, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); }
  return { bin: k.bin, screens: g };
}
function bake(k, o, m) { const g = o?.geometry, a = g?.attributes; if (!a?.position || o.isPoints || o.material?.blending === 2 || o.material?.transparent) return; const G = g.index ? g.toNonIndexed() : g, p = G.attributes.position, n = G.attributes.normal, c = G.attributes.color, q = V(), r = V(), N = new Matrix4().extractRotation(m); tint.set(c ? 0xffffff : o.material?.color ?? 0x888888);
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(m); r.fromBufferAttribute(n, i).applyMatrix4(N).normalize(); if (c) tint.setRGB(c.getX(i), c.getY(i), c.getZ(i)); k.bin.corner(q, r, tint, 0, 0, 0, 0); } }

// Plain meshes have no animated display sheet.
function screen(k,f,w,h,mode,c){
  if(k.st)return panel(k,f,w,h,mode,c);
  pad(k,f,0,0,-.045,w+.081,h+.082,.103,gun);
  inset(k,f,0,0,.009,w,h,ink);
  for(let i=0;i<5;i++)inset(k,f,0,(i-2)*h*.146,.011,w*(.51+.21*Math.sin(mode+i)),h*.056,c,.71);
}

// ---- small parts
const bolt = (k, f, x, y, z = 0, r = .017) => { C(k, M(f, x, y, z, 0, H), 0, .004, 0, r * 1.5, .008, gun, 0, 14); C(k, M(f, x, y, z, 0, H), 0, .012, 0, r, .014, bright, 0, 6); };

const tag = (k, f, x, y, z, w = .16, c = orange) => { B(k, f, x, y, z + .002, w, .05, .006, enamel); inset(k, f, x - w * .36, y, z + .0062, w * .16, .034, c); for (let i = 0; i < 3; i++) inset(k, f, x + w * .1, y + .013 - i * .013, z + .0062, w * (.52 - i * .1), .005, ink); };
const wheel = (k, f, R, c) => { T(k, f, R, .013, c, 0, 32); for (let i = 0; i < 5; i++) B(k, M(f, 0, 0, 0, 0, 0, i * TAU / 5), 0, R * .5, 0, .016, R, .012, c); C(k, M(f, 0, 0, 0, 0, H), 0, 0, 0, .026, .04, bright, 0, 20); C(k, M(f, 0, 0, -.05, 0, H), 0, 0, 0, .012, .1, alloy, 0, 14); };
const gauge = (k, f, r, a, c = red) => { const m = M(f, 0, 0, 0, 0, H); turned(k, m, [[r, -.02], [r, .022], [r * .93, .034], [r * .86, .026]], of(METAL, 0xc09a58), 32); C(k, m, 0, .016, 0, r * .87, .012, enamel, 0, 32); for (let i = -5; i <= 5; i++) B(k, M(f, 0, 0, .0235, 0, 0, i * .42), 0, r * .7, 0, r * .05, r * .17, .002, i > 3 ? c : black); B(k, M(f, 0, 0, .026, 0, 0, a), 0, r * .28, 0, r * .07, r * .82, .004, c); C(k, m, 0, .029, 0, r * .12, .01, black, 0, 14); };
// Access doors sit on one gasket. The catch and hinge pins remain exposed.
function locker(k,f,w,h,c=FIELD,handle=false){
  B(k,f,0,0,.005,w,h,.025,rubber);
  pad(k,f,0,0,.038,w-.024,h-.024,.058,c,.047);
  for(const s of signs){
    C(k,f,-w/2+.033,s*h*.31,.071,.016,.112,bright,0,10);
    B(k,f,-w/2+.063,s*h*.31,.068,.084,.057,.016,gun);
    stud(k,f,-w/2+.081,s*h*.31,.078,.01,bright);
  }
  const g=M(f,w/2-.092,0,.068);
  B(k,g,0,0,0,.096,.162,.014,gun);
  disc(k,g,0,.026,.012,.034,.018,bright,12);
  B(k,g,0,-.021,.031,.027,.107,.026,orange);
  if(w>.45)tag(k,f,-w*.22,h*.29,.067,.145,handle?blue:orange);
  if(handle)rail(k,M(f,0,-h*.19,.067),w*.434,bright,.058,.013);
  else vent(k,f,0,-h*.28,.067,w*.39,.086,4);
}
function pilots(k,f,n,c){
  B(k,f,0,0,0,n*.053+.034,.066,.028,ink);
  sequence(n,i=>disc(k,f,(i+.5-n/2)*.053,0,.015,.013,.008,i%4===1?amber:c,10,i%3?.55:0));
}
function keypad(k,f,w,c){
  pad(k,f,0,0,0,w,.194,.04,ink);
  const n=Math.floor(w/.054);
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){
    const x=(i+.5-n/2)*.052,y=(j-1)*.052;
    B(k,f,x,y,.026,.044,.043,.018,i===n-1?c:j===2?steel:gun);
    inset(k,f,x,y,.036,.014,.006,white);
  }
}
function trunk(k,f,w){
  B(k,f,0,0,0,w,.274,.087,dark);
  for(let i=-1;i<=1;i++)C(k,M(f,0,i*.063,.067,0,0,H),0,0,0,.024,w,[blue,copper,bright][i+1],0,12);
  const n=Math.ceil(w/.66);
  sequence(n,i=>{
    const g=M(f,(i+.5-n/2)*w/n);
    B(k,g,0,0,.08,.063,.272,.052,gun);
    for(const s of signs)disc(k,g,0,s*.109,.108,.014,.013,bright,6);
  });
}
function lamp(k,f,w){
  pad(k,f,0,0,.025,w,.143,.091,gun);
  B(k,f,0,0,.073,w-.098,.096,.017,bright);
  B(k,f,0,0,.086,w-.151,.074,.014,warm,1.43);
  for(const s of signs)B(k,f,s*(w/2-.055),0,.087,.042,.117,.024,ink);
}
function pockets(k,f,w,h,n){
  B(k,f,0,0,.012,w,h,.061,gun);
  sequence(n,i=>{
    const g=M(f,(i+.5-n/2)*w/n);
    pad(k,g,0,0,.073,w/n-.036,h-.043,.105,of(CLOTH,[0xcacccd,0x8eabbc,0xebe4cc][i%3]),.057);
    tag(k,g,0,.18*h,.126,.136,i%2?mint:orange);
  });
  net(k,M(f,0,0,.144),w-.041,h-.06,n*3);
}
function bay(k,f,w,t){
  B(k,f,0,0,-.046,w,4.2,.104,dark);
  for(const s of signs){
    const g=M(f,0,s*1.458,0,0,0,s>0?Math.PI:0);
    for(const a of signs)locker(k,M(g,a*w/4),w/2-.016,.827,STRIP,a*s===1);
    rail(k,M(f,0,s*.986,.049),w-.232,orange,.113,.021);
  }
  lamp(k,M(f,0,1.979),w-.032);
  trunk(k,M(f,0,-1.955),w);
  for(const a of signs)rail(k,M(f,a*.719,1.458,.068,0,0,H),.52,orange,.087);
  if(t===0){
    for(const s of signs)locker(k,M(f,s*w/4),w/2-.014,1.843,FIELD,true);
  }else if(t===1){
    pockets(k,M(f,0,.538),w-.036,.696,4);
    locker(k,M(f,0,-.363),w-.024,1.04,FIELD,true);
  }else if(t===2){
    pad(k,f,0,0,.025,w-.031,1.823,.061,FIELD);
    screen(k,M(f,0,.275,.154),w*.652,.686,f.elements[12]>1?0:f.elements[12]<-1?1:3,mint);
    keypad(k,M(f,0,-.371,.098,0,-.287),.862,cyan);
    pilots(k,M(f,0,-.673,.074),8,mint);
    for(const s of signs)rail(k,M(f,s*w*.414,0,.059,0,0,H),1.298,bright);
  }else{
    for(const s of signs)locker(k,M(f,0,s*.594),w-.017,.599,FIELD);
    trunk(k,M(f,0,0,.017),w);
    for(const s of signs){
      wheel(k,M(f,s*w*.288,0,.188),.098,s>0?blue:red);
      gauge(k,M(f,s*w*.116,0,.124),.088,s*.72);
    }
  }
}
function track(k,f,h){
  pad(k,f,0,0,.045,.159,h,.127,EDGE);
  B(k,f,0,0,.109,.089,h-.07,.014,black);
  const n=Math.floor(h/.149);
  sequence(n,i=>B(k,f,0,(i+.5-n/2)*.146,.115,.065,.044,.016,steel));
  for(const s of signs)rail(k,M(f,0,s*h*.25,.117,0,0,H),h*.388,bright);
}
export const WALLS_N=4;
export const wallShut=n=>k=>{
  for(let i=-1;i<=1;i++)bay(k,M(I,i*2.293),2.109,(i+1+n)%4);
  for(const s of signs)track(k,M(I,s*1.146),4.189);
};

// The pressure seal, guides and cut-out are in frame.js.
function beside(k,n,round){
  for(const s of signs){
    const g=M(I,s*2.866);
    B(k,g,0,0,-.048,1.064,4.2,.111,dark);
    for(let i=-2;i<=2;i++){
      const m=M(g,0,i*.73);
      if(i===n-2)pockets(k,m,.97,.686,2);
      else locker(k,m,1.012,.714,i%2?FIELD:STRIP,i%2===0);
    }
    track(k,M(I,s*2.254),4.182);
    trunk(k,M(g,0,-1.955),1.041);
    for(const a of signs){
      const m=M(g,s*.378,a*.919,.077);
      rail(k,M(m,0,0,0,0,0,H),1.476,bright,.119);
      for(const b of signs){
        const t=M(m,0,b*.539,.121);
        C(k,t,0,0,0,.029,.087,gun);
        C(k,t,0,0,0,.031,.034,orange);
      }
    }
    for(let i=-1;i<=1;i++){
      const m=M(g,-s*.316,i*1.472,.087);
      disc(k,m,0,0,0,.065,.016,gun,22);
      disc(k,m,0,0,.014,.046,.017,bright,18);
      rail(k,M(m,0,0,.022),.078,orange,.039,.01);
    }
    for(const y of [-.74,.74])rail(k,M(g,0,y,.102),.743,orange,.106);
  }
  for(let i=-1;i<=1;i++)lamp(k,M(I,i*2.228,1.98),2.207);
  const m=M(I,0,round?.15:-.68,.112);
  for(let i=-4;i<=4;i++){
    if(round&&i===0)continue;
    const g=M(m,0,0,0,0,0,i*.45);
    rail(k,M(g,0,round?1.623:1.858,0),round?.56:.677,orange,.111,.022);
  }
  if(round)rail(k,M(m,0,-1.616,0),1.154,bright,.105);
  else{
    screen(k,M(I,2.073,-.707,.214),.172,.119,3,mint);
    pilots(k,M(I,2.074,-.948,.139),3,mint);
  }
}
export const wallDoor=n=>k=>beside(k,n,false);
export const wallRound=n=>k=>beside(k,n,true);
export const wallWide=(w,h,y)=>n=>k=>{
  const lo=y-h/2,hi=y+h/2;
  for(const s of signs){
    const g=M(I,s*(w/2+.556),y);
    B(k,g,0,0,-.049,1.102,h,.11,dark);
    for(let j=-1;j<=1;j++){
      const m=M(g,0,j*h/3);
      if(j===0)pockets(k,m,.898,h/3-.013,2);
      else locker(k,m,.886,h/3-.01,FIELD,true);
    }
    track(k,M(I,s*(w/2+.087),y),h);
    for(const a of signs){
      rail(k,M(g,a*.34,0,.136,0,0,H),1.934,bright);
      for(const b of signs)rail(k,M(g,a*.19,b*.754,.075,0,0,H),.445,orange,.109);
    }
    pad(k,I,0,y+s*(h/2+.079),.031,6.8,.15,.187,EDGE);
    rail(k,M(I,s*.952,hi+.09,.127),1.716);
    rail(k,M(I,s*.952,lo-.09,.127),1.716);
  }
  for(let i=-1;i<=1;i++){
    const g=M(I,i*2.269);
    B(k,g,0,(lo-2.1)/2,-.051,2.274,lo+2.1,.111,gun);
    B(k,g,0,(hi+2.1)/2,-.051,2.274,2.1-hi,.111,STRIP);
    for(const s of signs)locker(k,M(g,s*.557,-1.393),1.103,.788,STRIP,s>0);
    if((n+i)%2)trunk(k,M(g,0,-1.952),2.229);
    else pockets(k,M(g,0,-1.939),2.215,.302,5);
    trunk(k,M(g,0,1.791),2.216);
    lamp(k,M(g,0,2.004),2.211);
  }
};
export const wideWall=wallWide(4.6,2.3,.35);
export function corner(k){
  const g=M(I,0,0,.282);
  B(k,g,0,0,-.033,.608,4.192,.076,gun);
  for(const s of signs){
    pad(k,M(g,s*.214,0,0,-s*.411),0,0,0,.172,4.175,.16,of(SOFT,0x647384),.075);
    const f=M(g,0,s*1.019);
    pad(k,f,0,0,.034,.266,1.978,.13,STRIP,.064);
    rail(k,M(f,0,0,.102,0,0,H),1.618,orange,.094,.023);
    for(const t of signs)for(let j=-3;j<=3;j++)B(k,f,t*.202,j*.268,.09,.113,.012,.021,gun);
  }
}

// The same track accepts a boot, tether or hand on either face.
function deck(k,r,roof,square=false){
  const f=M(I,0,0,0,0,roof?H:-H);
  for(let i=0;i<4;i++){
    const g=M(f,0,0,0,0,0,H*i);
    for(const s of signs){
      const m=M(g,s*1.271,2.725);
      pad(k,m,0,0,.002,1.369,.827,.012,EDGE);
      pad(k,m,0,0,.009,1.324,.79,.011,roof?FIELD:BOARD);
      for(const a of signs)for(const b of signs)disc(k,m,a*.59,b*.319,.015,.023,.009,bright,6);
      B(k,m,0,.207,.016,.391,.113,.009,rubber);
      rail(k,M(m,0,.207,.018),.322,bright,.026,.009);
      for(const a of signs){
        const e=M(m,a*.214,-.089,.015);
        pad(k,e,0,0,0,.269,.289,.008,rubber);
        for(const b of signs){
          B(k,e,b*.122,0,.011,.022,.271,.025,steel);
          B(k,M(e,0,b*.126,.011,0,b*.53),0,0,0,.24,.033,.019,gun);
        }
        rail(k,e,.189,orange,.071,.014);
        B(k,e,0,-.082,.009,.139,.014,.008,steel);
      }
      const e=M(g,s*2.372,2.664);
      disc(k,e,0,0,.009,.124,.022,gun,24);
      disc(k,e,0,0,.021,.095,.009,black,20);
      rail(k,M(e,0,0,.026),.137,bright,.044,.013);
    }
    const y=Math.max(1.617,r+.113);
    rail(k,M(g,0,y,.012),1.134,roof?orange:bright,roof?.108:.062,.019);
    if(r>0&&!square&&r<2)rail(k,M(M(g,0,0,0,0,0,H/2),0,y,.012),.84,bright,.066);
    for(const s of signs){
      const m=M(g,s*.234,2.754);
      B(k,m,0,0,.008,.38,.867,.021,STRIP);
      vent(k,m,0,0,.021,.317,.719,16);
    }
    if(roof){
      lamp(k,M(g,0,3.087),4.978);
      trunk(k,M(g,0,3.256),5.65);
      if(r<2)for(const s of signs)locker(k,M(g,s*.782,2.007),1.486,.523,FIELD,true);
    }else{
      B(k,g,0,3.223,.004,5.972,.12,.011,gun);
      sequence(62,j=>B(k,g,(j-30.5)*.094,3.223,.012,.019,.119,.012,bright));
    }
  }
  if(roof&&!r)for(const s of signs)for(const t of signs)locker(k,M(f,s*.682,t*.682),1.344,1.344,FIELD,true);
}
export const ceiling=(r=0,square=false)=>k=>deck(k,r,true,square);
export const floor=(r=0)=>k=>deck(k,r,false);
// Quarter bays face the next passage. A pair of uprights carries both the
// machine and its grab bars. Leave space behind for the wall hardware.
function posts(k,f,z=.12){
  for(const s of signs){
    const g=M(f,s*.863,0,z);
    pad(k,g,0,1.94,-.046,.117,3.876,.109,gun);
    for(const y of [.768,1.974,3.18]){
      pad(k,g,0,y,0,.104,1.185,.06,steel);
      rail(k,M(g,0,y,.031,0,0,H),.937,orange,.114,.021);
      for(const a of signs)bolt(k,g,0,y+a*.55,.039,.012);
    }
    for(const y of [.154,3.77])B(k,g,0,y,(-.628-z)*.5,.123,.149,z+.628,gun);
  }
  B(k,f,0,3.791,z-.046,1.742,.155,.137,gun);
  lamp(k,M(f,0,3.787,z+.02),1.55);
}
function wallRack(k,f,z=-.396){
  pad(k,f,0,1.893,z-.132,1.777,3.772,.259,dark,.084);
  posts(k,f,z+.161);
}
function samples(k,f,n,c){
  B(k,f,0,0,0,1.592,.532,.253,dark);
  sequence(n,i=>{
    const g=M(f,(i+.5-n/2)*1.5/n,0,.218);
    C(k,g,0,0,0,.073,.388,of(GLASSY,[0x237aa6,0x277564,0xa86233][i%3]),0,18);
    for(const s of signs)C(k,g,0,.189*s,0,.081,.063,s>0?c:steel,0,16);
    B(k,g,0,.032,.072,.089,.092,.008,enamel);
    B(k,g,0,.044,.077,.061,.014,.006,gun);
  });
  for(const s of signs){
    B(k,f,0,s*.245,.2,1.572,.043,.272,steel);
    rail(k,M(f,0,s*.119,.112),1.522,bright,.19,.012);
  }
}
function berth(k,f,c,medical){
  wallRack(k,f,-.475);
  const a=medical?0:-.287;
  sleeve(k,M(f,a,1.52,-.481).scale(V(1.09,1.12,1.17)),of(CLOTH,c));
  if(medical){
    const g=M(f,0,1.64,.073);
    turned(k,g,[[.542,-.122],[.679,-.123],[.735,-.069],[.735,.077],[.68,.125],[.542,.125],[.502,.08],[.502,-.08],[.542,-.122]],enamel,64);
    T(k,M(g,0,.117,0,0,H),.567,.014,cyan,1.13,56);
    for(const s of signs)B(k,g,s*.653,0,-.243,.146,.271,.679,gun);
    screen(k,M(f,0,3.132,-.304,0,.196),1.196,.545,1,mint);
  }else{
    for(const y of [.539,1.325,2.104])locker(k,M(f,.497,y,-.463),.505,.74,white,true);
    screen(k,M(f,.463,2.768,-.341,-.214,.172),.436,.283,2,cyan);
    pockets(k,M(f,-.269,3.112,-.464),.922,.754,2);
    vent(k,f,.488,3.323,-.467,.429,.273,7);
  }
  rail(k,M(f,0,.236,-.472),1.316,bright,.416,.025);
}
function grow(k,f,c,n){
  posts(k,f,.19);
  for(const s of signs){
    const g=M(f,s*.646,1.956,-.213,-s*1.277);
    pad(k,g,0,0,-.048,.749,3.36,.174,enamel,.081);
    B(k,g,0,0,.045,.58,3.202,.034,ink);
    for(let i=0;i<n;i++){
      const m=M(g,0,((i+.5)/n-.5)*3.011,.086,0,H);
      C(k,m,0,0,0,.212,.086,gun,0,24);
      C(k,m,0,.051,0,.16,.022,rubber,0,24);
      Flora.lettuce(k,M(m,0,.062),i*3+s,c);
    }
    C(k,g,.303*s,0,.069,.032,3.309,bright);
    for(let j=-2;j<=2;j++)C(k,g,.303*s,j*.711,.069,.044,.047,gun);
    lamp(k,M(f,0,1.94,-.143,s*H,0,H),3.22);
  }
  B(k,f,0,1.956,-.126,.069,3.69,.211,gun);
  rail(k,M(f,0,1.96,.004,0,0,H),3.156);
  for(const y of [.19,3.586])trunk(k,M(f,0,y,-.166),1.446);
}
function lab(k,f,kind){
  wallRack(k,f,-.548);
  samples(k,M(f,0,3.18,-.494),7,kind===1?orange:mint);
  pockets(k,M(f,0,.511,-.53),1.534,.654,3);
  brace(k,M(f,0,.071,-.182),.734,.747,.552);
  pad(k,f,0,1.374,-.204,1.552,.514,.764,steel);
  const g=M(f,0,1.47,.226,0,-.439);
  keypad(k,g,.594,cyan);
  for(const s of signs)rail(k,M(g,s*.515,0,0),.291);
  if(kind===2){
    const a=M(f,-.315,1.589,-.105);
    C(k,a,0,.087,0,.262,.111,gun);
    pad(k,a,0,.542,-.244,.211,.872,.163,white);
    B(k,a,0,.366,0,.531,.054,.369,ink);
    B(k,a,0,.737,-.053,.409,.205,.501,steel);
    for(const s of signs){
      C(k,M(a,s*.099,.916,.172,0,.584),0,0,0,.066,.312,gun);
      C(k,a,s*.086,.575,.051,.041,.19,brass);
      B(k,a,s*.123,.413,0,.054,.037,.234,bright);
    }
    screen(k,M(f,.395,2.134,-.067,-.257,-.107),.541,.431,2,mint);
    B(k,f,.391,2.135,-.336,.143,.087,.431,gun);
  }else{
    pad(k,f,0,2.206,-.162,1.544,1.116,.62,white,.082);
    pad(k,f,0,2.23,.154,1.409,.983,.071,of(GLASSY,0x143348),.112);
    for(const s of signs){
      const m=M(f,s*.398,2.134,.197,0,H);
      turned(k,m,[[.197,0],[.22,.036],[.22,.085],[.188,.11],[.152,.11],[.152,.02],[0,.02]],bright,32);
      C(k,m,0,.063,0,.153,.068,rubber);
      for(let j=0;j<4;j++)C(k,m,0,.108+j*.028,0,.136-j*.014,.031,gun);
      T(k,M(m,0,.089,0,0,H),.205,.012,kind?orange:mint);
    }
    lamp(k,M(f,0,2.588,.193),1.092);
    pilots(k,M(f,0,1.816,.19),9,kind?amber:mint);
  }
}
const FIT={
  bed:(k,f,c)=>berth(k,f,c,false),
  scan:(k,f)=>berth(k,f,0x33847e,true),
  grow, bed2:(k,f)=>grow(k,f,0x87e156,5),
  scope:(k,f)=>lab(k,f,2),
  lab:(k,f,hot)=>lab(k,f,hot?1:0),
  bench(k,f,c=STRIP,n=3){
    wallRack(k,f,-.513);
    pockets(k,M(f,0,3.187,-.493),1.536,.736,n);
    for(const s of signs){
      locker(k,M(f,s*.392,2.453,-.502),.757,.657,c,true);
      B(k,f,s*.346,.563,-.302,.162,1.117,.428,gun);
      rail(k,M(f,s*.646,1.2,.23,0,0,H),.226);
    }
    pad(k,f,0,1.177,-.122,1.529,.317,.751,steel);
    brace(k,M(f,0,.056,-.102),.821,.661,.498);
    belt(k,M(f,0,1.214,.272),1.116);
  },
  galley(k,f){
    FIT.bench(k,f,FIELD,4);
    service(k,M(f,0,1.715,-.391),1.492);
  },
  desk(k,f,c,mode){
    wallRack(k,f,-.543);
    brace(k,M(f,0,.104,-.091),.83,.792,.568);
    B(k,f,0,.513,-.344,.857,.965,.528,gun);
    for(const s of signs){
      const g=M(f,s*.506);
      locker(k,M(g,-s*.128,3.204,-.61),.724,.711,STRIP,true);
      beam(k,g,[0,1.295,-.567],[s*.12,1.863,-.209],.082,.082,steel);
      beam(k,g,[s*.12,1.863,-.209],[-s*.514,1.914,-.273],.067,.067,gun);
      disc(k,g,s*.12,1.863,-.219,.08,.102,bright,16);
      loom(k,g,[[0,1.38,-.623],[s*.146,1.755,-.251],[s*.11,1.894,-.215],[0,2.133,-.287]],.018,orange);
      screen(k,M(g,s*.098,1.893,.024,-s*.594,-.109),.352,.644,(mode+1)%4,c);
      rail(k,M(g,s*.174,1.243,.18,0,0,H),.314,orange,.112);
    }
    screen(k,M(f,0,1.917,-.109,0,-.117),.821,.632,mode,c);
    screen(k,M(f,0,2.546,-.361,0,.276),1.314,.302,(mode+2)%4,c);
    B(k,f,0,2.488,-.502,.395,.224,.258,gun);
    const m=M(f,0,1.241,.137,0,-.754);
    pad(k,m,0,0,-.139,1.461,.506,.273,steel);
    keypad(k,M(m,0,0,.013),.827,c);
    for(const s of signs)belt(k,M(m,s*.415,0,.074,0,0,H),.306);
    pilots(k,M(m,0,.173,.016),13,c);
    rail(k,M(m,0,-.189,0),1.086,bright,.078);
    for(const s of signs)B(k,f,s*.682,1.232,-.303,.079,.164,.811,gun);
  },
  shelf(k,f){
    wallRack(k,f);
    for(const s of signs)for(let j=0;j<4;j++){
      const m=M(f,s*.392,.566+j*.861,-.395);
      locker(k,m,.754,.826,enamel,true);
      for(const a of [0,H])inset(k,M(m,0,.132,.071,0,0,a),0,0,0,.193,.054,red);
    }
  },
  racks(k,f,c){
    wallRack(k,f);
    for(let j=0;j<9;j++){
      const m=M(f,0,.359+j*.381,-.398);
      pad(k,m,0,0,.043,1.494,.361,.134,steel);
      vent(k,m,-.237,0,.11,.843,.223,5);
      pilots(k,M(m,.441,.047,.119),7,c);
      rail(k,M(m,.425,-.082,.106),.381,bright,.051,.012);
    }
  },
  store(k,f,i){
    wallRack(k,f,-.162);
    for(let j=0;j<4;j++){
      const g=M(f,0,.574+j*.853,-.142),t=(i+j)%3;
      if(t===0)pockets(k,g,1.561,.811,3);
      if(t===1)for(const s of signs)locker(k,M(g,s*.39),.758,.796,STRIP,true);
      if(t===2){
        for(let l=-2;l<=2;l++){
          C(k,g,l*.307,0,.133,.137,.639,[blue,orange,steel,mint,white][l+2],0,18);
          for(const s of signs)C(k,g,l*.307,s*.311,.133,.146,.063,gun,0,16);
        }
        net(k,M(g,0,0,.283),1.543,.74,8);
        belt(k,M(g,0,0,.304),1.544);
        for(const s of signs)B(k,g,0,s*.366,.126,1.53,.042,.341,steel);
      }
    }
  },
  scrub(k,f){
    wallRack(k,f,-.278);
    for(let j=0;j<3;j++){
      const g=M(f,0,.816+j*1.095,-.272);
      vent(k,g,.426,0,.026,.562,.786,12);
      gauge(k,M(g,.422,.023,.091),.136,j-.7);
      const m=M(g,-.321,0,.036);
      disc(k,m,0,0,0,.424,.057,black,44);
      for(let i=0;i<9;i++)pad(k,M(M(m,0,0,0,0,0,i*TAU/9),0,.211,.047,0,.318,.277),0,0,0,.109,.33,.041,steel,.052);
      for(const r of [.188,.302,.395])T(k,M(m,0,0,.131),r,.009,bright,0,32);
      disc(k,m,0,0,.09,.12,.199,gun,28);
      for(const a of [0,H])B(k,M(m,0,0,.149,0,0,a),0,0,0,.024,.809,.02,bright);
      pilots(k,M(g,.426,-.46,.061),7,mint);
    }
  },
  arm(k,f){
    wallRack(k,f,-.511);
    pockets(k,M(f,0,3.226,-.496),1.519,.681,3);
    for(let i=0;i<6;i++){
      const m=M(f,-.646+i*.163,2.252,-.429);
      pad(k,m,0,-.076,0,.063,.382,.046,bright);
      pad(k,m,0,-.119,.013,.081,.224,.036,[red,blue,orange,mint,amber,steel][i]);
      T(k,M(m,0,.152,0),.048,.016,bright,0,18);
      B(k,m,0,.148,-.045,.079,.063,.097,gun);
    }
    belt(k,M(f,-.242,2.196,-.369),1.001);
    pad(k,f,0,1.136,-.082,1.53,.392,.873,gun);
    const arm=M(f,.357,1.33,-.141),p=[[0,.112,0],[.191,.798,0],[-.377,1.026,.061],[-.673,.623,.173]];
    C(k,arm,0,.057,0,.184,.119,steel);
    for(let i=0;i<4;i++){
      if(i)beam(k,arm,p[i-1],p[i],.124,.126,orange);
      const m=M(arm,...p[i]);
      disc(k,m,0,0,0,.112,.229,gun,22);
      disc(k,m,0,0,.123,.082,.026,bright,22);
      disc(k,m,0,0,.145,.045,.028,orange,16);
    }
    loom(k,arm,p.map(([x,y,z])=>[x,y+.065,z-.067]),.023,ink);
    for(const s of signs)beam(k,arm,p[3],[-.673+s*.094,.382,.173],.033,.052,bright);
    keypad(k,M(f,0,1.146,.382,0,-.245),.77,amber);
    for(const s of signs)rail(k,M(f,s*.532,1.144,.363,0,0,H),.262);
    brace(k,M(f,0,.059,.067),.762,.631,.443);
    B(k,f,0,.574,-.174,.862,1.12,.538,steel);
  },
  tank: (k, f, water=false) => { const c=water?of(SATIN,0x5aa4c8):copper; posts(k,f,0.416); f=M(f,0,0,.22).scale(V(0.94,1,0.97)); for (const s of signs) { const g = M(f, s * .46, 0, -.42); turned(k, g, [[.0, .16], [.3, .18], [.4, .28], [.41, .4], [.41, 2.7], [.38, 2.86], [.26, 2.98], [.1, 3.02], [0, 3.02]], s > 0 ? c : enamel, 48); for (const y of [.55, 1.35, 2.15]) { k.cyl(M(g, 0, y, 0), .425, .425, .07, gun, 0, 48); for (let j = 0; j < 12; j++) bolt(k, radial(g, j, 12, .425, y), 0, 0, 0, .01); } k.cyl(M(g, 0, .09, 0), .36, .4, .18, dark, 0, 40); C(k, g, 0, 3.12, 0, .06, .24, bright, 0, 24); wheel(k, M(g, 0, 3.27, 0, 0, H), .12, of(PAINT, s > 0 ? red : blue)); gauge(k, M(g, 0, 1.72, .44), .1, s * .7); tag(k, M(g, 0, 1.02, .42), 0, 0, 0, .24, s > 0 ? orange : cyan); B(k, g, 0, 2.5, .42, .07, .36, .02, black); B(k, g, 0, 2.5 - .06 * s, .432, .035, .22, .006, s > 0 ? amber : cyan, .9); for (let j = 0; j < 6; j++) B(k, g, .05, 2.36 + j * .055, .432, .02, .004, .004, white); } k.pipe([M(f, -.46, 3.2, -.42), M(f, -.46, 3.5, -.42), M(f, -.2, 3.62, -.42), M(f, .2, 3.62, -.42), M(f, .46, 3.5, -.42), M(f, .46, 3.2, -.42)], .045, bright, 0, 16); k.pipe([M(f, -.46, .3, .02), M(f, -.3, .2, .12), M(f, .3, .2, .12), M(f, .46, .3, .02)], .035, copper, 0, 14); k.pipe([M(f, 0, .2, .12), M(f, 0, .19, .2), M(f, 0, .12, .3)], .03, copper, 0, 14); B(k,f,0,.12,.3,1.6,.074,.078,copper); for (const s of signs) { B(k,f,s*.847,.12,.3,.162,.076,.077,copper); C(k,f,s*.9,.066,.3,.041,.107,copper); k.cyl(M(f, s * .9, .012, .3), .085, .085, .024, gun, 0, 28); for (let j = 0; j < 6; j++) k.cyl(M(f, s * .9 + .066 * Math.cos(j * 1.047), .028, .3 + .066 * Math.sin(j * 1.047)), .009, .009, .012, bright, 0, 6); } },
  forge: (k, f) => { posts(k,f,0.674); f=M(f,0,0,.22).scale(V(0.939,1,0.897)); pad(k, f, 0, .55, -.35, 1.84, 1.1, 1.1, dark, .06); turned(k, M(f, 0, 1.05, -.35), [[.62, 0], [.7, .12], [.72, 1.2], [.6, 1.5], [.36, 1.72], [.3, 2.4], [.34, 2.5]], of(POWDER, 0x5c6670), 56); for (const y of [1.3, 1.75, 2.2]) { k.cyl(M(f, 0, y, -.35), .745, .745, .07, copper, 0, 56); for (let i = 0; i < 16; i++) bolt(k, radial(M(f, 0, 0, -.35), i, 16, .745, y), 0, 0, 0, .012); } const g = M(f, 0, 1.52, .33); T(k, g, .27, .05, bright, 0, 48); C(k, M(g, 0, 0, -.01, 0, H), 0, 0, 0, .26, .03, 0xff7a24, 2, 40); for (let i = 0; i < 5; i++) B(k, g, (i - 2) * .1, 0, .03, .016, .5, .016, gun); B(k, g, .36, 0, .02, .08, .3, .05, orange); k.pipe([M(f, .55, 1.0, .1), M(f, .8, 1.3, .1), M(f, .82, 2.4, -.1), M(f, .4, 3.0, -.35)], .055, copper, 0, 16); k.pipe([M(f, -.55, 1.0, .1), M(f, -.82, 1.3, .0), M(f, -.82, 3.0, -.4), M(f, -.7, 3.9, -.5)], .045, bright, 0, 16); screen(k, M(f, -.45, .82, .24), .5, .3, 3, amber); keypad(k,M(f,.105,.836,.266,0,-.153),.49,amber); for (let i = 0; i < 3; i++) gauge(k, M(f, .5 + i * .16, .86, .23), .066, i - .7); vent(k, f, 0, .35, .21, 1.5, .4, 8); },
  press: (k, f) => { posts(k,f,0.392); f=M(f,0,0,.22).scale(V(0.921,1,0.956)); B(k, f, 0, .5, -.4, 1.8, 1, 1.05, dark); pad(k, f, 0, 1.02, -.4, 1.86, .1, 1.1, of(SATIN, 0x9aa4ad), .03); for (const s of signs) for (const z of [-.78, -.05]) { k.cyl(M(f, s * .72, 1.95, z), .06, .06, 1.8, bright, 0, 28); k.cyl(M(f, s * .72, 1.14, z), .1, .1, .12, gun, 0, 28); } pad(k, f, 0, 2.95, -.42, 1.84, .5, 1.02, of(PAINT, 0xd07a2a), .06); pad(k, f, 0, 1.95, -.42, 1.7, .2, .94, of(SATIN, 0x6f7a85), .04); for (const s of signs) { k.cyl(M(f, s * .36, 2.4, -.42), .12, .12, .7, bright, 0, 32); k.cyl(M(f, s * .36, 2.68, -.42), .17, .17, .16, gun, 0, 32); } B(k, f, 0, 1.12, -.42, 1.0, .1, .7, of(METAL, 0xb9c3cb)); for (let i = 0; i < 7; i++) B(k, f, -.42 + i * .14, 1.18, -.42, .05, .03, .62, copper); for (let i = 0; i < 9; i++) B(k, M(f, (i - 4) * .2, 2.95, .1, 0, 0, .7), 0, 0, 0, .06, .3, .006, i % 2 ? black : amber); pilots(k,M(f,.55,.8,.163),5,amber); keypad(k,M(f,-.4,.78,.163),.6,amber);
    for(const s of signs){
      B(k,f,s*.72,1.999,.094,.1,1.813,.134,gun);
      rail(k,M(f,s*.722,1.87,.163,0,0,H),1.106);
      for(let j=0;j<7;j++)disc(k,f,s*.72,1.295+j*.192,.169,.028,.022,bright,12);
      gauge(k,M(f,s*.333,2.978,.159),.147,s);
    }
    rail(k,M(f,0,.187,.134),1.25,bright,.248,.021);
    trunk(k,M(f,0,3.413,-.382),1.61);
     vent(k, f, .3, .4, .13, .9, .34, 7); },
  capsule: (k, f, c = amber) => { posts(k,f,0.538); f=M(f,0,0,.22).scale(V(0.96,1,0.923)); const g = M(f, 0, 0, -.28); k.cyl(M(g, 0, .1, 0), .82, .76, .2, dark, 0, 56); T(k, M(g, 0, .2, 0, 0, H), .74, .03, c, .8, 64); turned(k, g, [[.62, .22], [.72, .5], [.74, 1.4], [.7, 2.1], [.56, 2.7], [.34, 3.05], [.2, 3.12], [0, 3.12]], of(CERAMIC, 0xe9e8e2), 64); turned(k, g, [[.755, .62], [.765, .66], [.765, .9], [.752, .94]], of(PAINT, orange), 64); for (const y of [.52, 1.42, 2.12]) k.cyl(M(g, 0, y, 0), y > 2 ? .715 : .752, y > 2 ? .715 : .752, .03, gun, 0, 64); const d = M(g, 0, 1.4, .7); pad(k, d, 0, 0, 0, .74, 1.3, .16, of(PAINT, 0xd5dadd), .16); pad(k, d, 0, .28, .07, .48, .42, .08, of(GLASSY, 0x1b3a52), .13); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; bolt(k, d, Math.sin(a) * .3, Math.cos(a) * .56, .082, .012); } rail(k, M(d, .24, -.18, .08, 0, 0, H), .26, orange); tag(k, d, 0, -.38, .082, .26, orange); for (const s of signs) { k.pipe([M(g, s * .7, .4, .1), M(g, s * .88, .8, .05), M(g, s * .88, 2.6, -.1), M(g, s * .7, 3.5, -.3)], .04, s > 0 ? copper : bright, 0, 14); const t = M(g, s * .72, 2.3, .28); C(k, M(t, 0, 0, 0, 0, 0, H), 0, 0, 0, .08, .12, gun, 0, 24); turned(k, M(t, s * .08, 0, 0, 0, 0, -s * H), [[.04, 0], [.075, .08], [.085, .12], [.07, .12]], bright, 28); B(k, f, s * .88, 1.9, -.75, .1, 3.8, .3, steel); for (let i = 0; i < 9; i++) B(k, M(f, s * .88, .4 + i * .4, -.595, 0, 0, .7), 0, 0, 0, .05, .16, .004, i % 2 ? black : amber); } },
  ears: (k, f, i = 0) => { posts(k,f,0.098); f=M(f,0,0,.22).scale(V(0.948,1,0.947)); B(k,f,0,1.871,-.754,1.797,3.622,.22,gun);
    for(let j=0;j<3;j++){ const p=M(f,0,.412+j*.543,-.651); locker(k,p,1.554,.523,steel,true); pilots(k,M(p,0,.102,.071),12,cyan); } for (let a = 0; a < 2; a++) { const g = M(f, a ? .46 : -.46, 2.35, -.45, 0, -.1); turned(k, M(g, 0, 0, 0, 0, H), [[0, 0], [.16, .02], [.3, .08], [.41, .2], [.425, .21], [.42, .19], [.31, .06], [.16, 0]], bright, 48); T(k, M(g, 0, 0, .2), .42, .014, orange, 0, 56); for (let j = 0; j < 3; j++) beam(k, M(g, 0, 0, 0, 0, 0, j * TAU / 3), [0, .4, .19], [0, .03, .36], .018, .018, gun); C(k, M(g, 0, 0, .37, 0, H), 0, 0, 0, .04, .1, dark, 0, 24); C(k, M(g, 0, 0, -.12, 0, H), 0, 0, 0, .1, .22, gun, 0, 28); } screen(k, M(f, 0, 3.25, -.62, 0, .2), 1.7, .72, i, cyan); B(k, f, 0, 3.25, -.8, 1.5, .5, .2, gun); pilots(k,M(f,0,1.86,-.594),14,mint); },
  coils: (k, f) => { posts(k,f,0.63); f=M(f,0,0,.22).scale(V(0.95,1,0.889)); for (let i = 0; i < 9; i++) { const g = M(f, 0, .5 + i * .36, -.42, 0, H); T(k, g, .56, .085, i % 2 ? copper : of(METAL, 0xc58a52), 0, 64); for (let j = 0; j < 4; j++) B(k, M(g, 0, 0, 0, 0, 0, j * H + .78), 0, .56, 0, .1, .22, .2, gun); } k.cyl(M(f, 0, 1.95, -.42), .3, .3, 3.5, of(GLASSY, 0x1c3f52), 0, 48); k.cyl(M(f, 0, 1.95, -.42), .1, .1, 3.7, 0x63e6ff, 1.6, 24); for (const y of [.14, 3.72]) { k.cyl(M(f, 0, y, -.42), .78, .78, .26, dark, 0, 56); for (let i = 0; i < 18; i++) bolt(k, radial(M(f, 0, 0, -.42), i, 18, .785, y), 0, 0, 0, .016); } for (const s of signs) loom(k, f, [[s * .75, .3, 0], [s * .9, .9, -.1], [s * .86, 2, -.2], [s * .9, 3, -.3], [s * .7, 3.7, -.4]], .05, s > 0 ? orange : ink); },
};
const SPOTS = [M(I, 2.38, -2.1, -2.38), M(I, 2.38, -2.1, 2.38, -H), M(I, -2.38, -2.1, 2.38, Math.PI)];
export const fit=t=>k=>PLAN[t].forEach((q,i)=>{
  if(!q)return;
  const [name,...args]=q;
  FIT[name](k,SPOTS[i],...args);
});
