// Station pressure vessel and running gear. Metres. A fitting's local +Z is
// the face seen by the mechanic. The glazing itself belongs to the glass pass.
import { Matrix3, Color, ShapeUtils, Vector2, Quaternion } from 'three';
import { I, V, M, H, TAU, signs, sequence, B, C, T, pad, stud } from '../station/rooms/instruments.js';
import { turned, rail } from './restraints.js';
import { of, PAINT, SATIN, METAL, POWDER, RUBBER, CLOTH, CERAMIC } from '../station/surface.js';
import { TEAM } from '../versus/forge.js';
import { FIELD, STRIP, EDGE, BOARD } from './rooms.js';

const { sin, cos, PI, asin, sqrt, min, max, abs } = Math;
const ivory = of(POWDER, 0xdddeda), tile = of(CERAMIC, 0xf0eee4), ash = of(SATIN, 0xa2b0bb),
  lead = of(SATIN, 0x526275), gun = of(SATIN, 0x303f50), ink = of(POWDER, 0x172636),
  seal = of(RUBBER, 0x10161d), silver = of(METAL, 0xbec9d3), steel = of(METAL, 0x778697),
  bronze = of(METAL, 0xba7549), gold = of(METAL, 0xdfa953), vermilion = of(PAINT, 0xd74529),
  safety = of(PAINT, 0xff922d), aqua = of(SATIN, 0x35889a), foil = of(CLOTH, 0xc6b49b);
const spin = (f, a) => M(f, 0, 0, 0, 0, 0, a);
const face = (f, a, r, z = 0) => M(spin(f, a), r, 0, z);
const up = (f, y = 0) => M(f, 0, y, 0, 0, -H);
const around = (n, fn, phase = 0) => sequence(n, i => fn((i + phase) * TAU / n, i));
const point = (r, a, z) => V(r * cos(a), r * sin(a), z);
const arc = (x, y, r, a = 0, b = TAU, n = 128) =>
  Array.from({ length: n + (b - a < TAU) }, (_, i) => [x + r * cos(a + (b - a) * i / n), y + r * sin(a + (b - a) * i / n)]);
const rect = (w, h, x = 0, y = 0) => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v]) => [x + w*u/2, y + h*v/2]);

// Direct triangle stream for folded sheet, annular sectors and bored plates.
let lastFrame;
const normal = new Matrix3();
const tint = new Color(), pos = V(), nor = V();
function vertex(k, f, p, n, glow = 0) {
  if (lastFrame !== f) { normal.getNormalMatrix(f); lastFrame = f; }
  k.bin.corner(pos.copy(p).applyMatrix4(f), nor.copy(n).applyNormalMatrix(normal), tint, glow, 0, 0, 0);
}
function flat(k, f, c, a, b, d, e) {
  const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
  tint.set(c);
  for (const p of e ? [a,b,d,a,d,e] : [a,b,d]) vertex(k, f, p, n);
}
// Sections run counterclockwise in (radius, depth). Each edge can have
// its own finish. Split normals across shoulders, smooth around the roll.
function roll(k, f, profile, c, n = 128, a = 0, b = TAU, cut = 0, crown = false) {
  if (cut) cut -= .007;
  const partial = b - a < TAU - 1e-6, steps = Math.ceil(n * (b-a) / TAU - 1e-8);
  // End every layer exactly on a flat sill, including the edge of the bore.
  const pts = t => profile.map(([r,z]) => {
    const extra = cut ? asin(cut/r) : 0;
    // Reduce the round window flange under the overhead cable trough.
    const blend = crown && sin(t)>.86 ? min(1,(1.555/sin(t)-1.5)/.274) : 1;
    return point(crown ? 1.5+(r-1.5)*blend : r, cut ? t*(PI+2*extra)/TAU-extra : t, z);
  });
  const first = pts(a);
  let p = first;
  for (let i = 1; i <= steps; i++) {
    const u = a + (b-a)*(i-1)/steps, v = a + (b-a)*i/steps, q = pts(v);
    profile.forEach(([r,z,col], j) => {
      const l = (j+1) % p.length, [R,Z] = profile[l];
      if (!r && !R) return;
      tint.set(col ?? c);
      const angle = t => cut ? t*(PI+2*asin(cut/r))/TAU-asin(cut/r) : t;
      const A = point(Z-z,angle(u),r-R), B = point(Z-z,angle(v),r-R);
      if (r) { vertex(k,f,p[j],A); vertex(k,f,q[j],B); vertex(k,f,q[l],B); }
      if (R) { vertex(k,f,p[j],A); vertex(k,f,q[l],B); vertex(k,f,p[l],A); }
    });
    p = q;
  }
  if (partial || cut) for (const [i,j,l] of triangulate([profile])) {
    flat(k,f,c,first[i],first[j],first[l]);
    flat(k,f,c,p[l],p[j],p[i]);
  }
}
function triangulate(loops) {
  const [outside, ...holes] = loops.map(loop => loop.map(([x,y]) => new Vector2(x,y)));
  return ShapeUtils.triangulateShape(outside, holes);
}
function plate(k, f, path, z0, z1, c, holes = [], edge = gun, back = c) {
  const loops = [path, ...holes], pts = loops.flat();
  const low = pts.map(p => V(...p,z0)), high = pts.map(p => V(...p,z1));
  for (const [a,b,d] of triangulate(loops)) {
    flat(k,f,c,high[a],high[b],high[d]);
    flat(k,f,back,low[d],low[b],low[a]);
  }
  let base = 0;
  loops.forEach((loop,h) => {
    const flip = ShapeUtils.isClockWise(loop.map(p => new Vector2(...p))) !== !!h;
    loop.forEach((_,i) => {
      const a = base+i, b = base+(i+1)%loop.length, u = flip ? b : a, v = flip ? a : b;
      flat(k,f,edge,low[u],low[v],high[v],high[u]);
    });
    base += loop.length;
  });
}
function band(k,f,r,R,z,Z,c,n = 128,a = 0,b = TAU) {
  roll(k,f,[[r,z],[R,z],[R,Z],[r,Z]],c,n,a,b);
}
// Surface mounted parts have one rolled edge. Stencil paint is cut into
// small flat strokes, with no back faces buried in the pressure shell.
function cover(k,f,x,y,z,w,h,d,c,r = .035) {
  if (min(w,h)<.095) return k.box(f,w,h,d,c,0,x,y,z-d/2);
  r=min(r,w*.41,h*.41);
  // Large doors have a planar field and a folded bevel with hard normals.
  const a = w/2, b = h/2, t = min(r*.52,d*.53);
  const corners = (q,Z) => [[a-q,b-r],[a-r,b-q],[r-a,b-q],[q-a,b-r],
    [q-a,r-b],[r-a,q-b],[a-r,q-b],[a-q,r-b]].map(([u,v]) => V(x+u,y+v,Z));
  const A = corners(0,z-d), B = corners(0,z-t), D = corners(t,z);
  sequence(8,i => {
    const j = (i+1)%8;
    flat(k,f,c,A[i],A[j],B[j],B[i]);
    flat(k,f,c,B[i],B[j],D[j],D[i]);
    if (i>0 && j) {
      flat(k,f,c,D[0],D[i],D[j]);
      flat(k,f,c,A[0],A[j],A[i]);
    }
  });
}
function mark(k,f,x,y,z,w,h,c,skew = 0) {
  flat(k,f,c,V(x-w/2-skew,y-h/2,z),V(x+w/2-skew,y-h/2,z),V(x+w/2+skew,y+h/2,z),V(x-w/2+skew,y+h/2,z));
}
function label(k,f,x,y,z,w = .28,c = safety) {
  const g = M(f,x,y,z), h = w*.32;
  cover(k,g,0,0,.01,w,h,.014,ink,.009);
  mark(k,g,-w*.335,0,.017,w*.21,h*.72,c);
  // Three raised, clipped bars on the stencil plate.
  [.456,.33,.41].forEach((l,i) => {
    const x = w*(l/2-.14), y = (.21-i*.21)*h, a = l*w/2, b = .04*h;
    const bar = [[-a,0],[-a+b,-b],[a-b,-b],[a,0],[a-b,b],[b-a,b]];
    plate(k,g,bar.map(([u,v]) => [x+u,y+v]),.007,.017,ivory,[],ash);
  });
  for (let i=0;i<5;i++) mark(k,g,w*(.43-i*.021),0,.017,w*.009,h*.65,silver);
}
function zebra(k,f,x,y,z,w,h,n) {
  cover(k,f,x,y,z+.009,w,h,.015,ink,.012);
  const s = w/(n+1);
  sequence(n,i => mark(k,f,x+(i-(n-1)/2)*s,y,z+.016,s*.51,h*.84,safety,s*.42));
}
function bolt(k,f,x,y,z,r = .019) {
  const g = M(f,x,y,z,0,H);
  stud(k,f,x,y,z+.002,r*1.59,ink);
  C(k,g,0,.012,0,r,.024,silver,0,6);
}
function lock(k,f,x,y,z,a = .7) {
  const g = M(f,x,y,z);
  roll(k,g,[[0,-.008],[.034,-.008],[.034,.008,steel],[.027,.016,silver],[0,.016]],gun,14);
  mark(k,spin(g,a),0,0,.023,.039,.008,seal);
}
function fasten(k,f,w,h,z,r = .06) {
  for (const x of signs) for (const y of signs) lock(k,f,x*(w/2-r),y*(h/2-r),z,x*y*.65);
}
function rod(k,f,a,b,r,c,n = 12) {
  const v = V(...a), d = V(...b).sub(v), length = d.length();
  const m = M(f,...v.addScaledVector(d,.5).toArray());
  m.multiply(I.clone().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(V(0,1),d.normalize())));
  C(k,m,0,0,0,r,length,c,0,n);
}
function grip(k,f,w,c=safety,d=.082){
  rail(k,f,w,c,d);
}
function grapple(k,f){
  roll(k,f,[[0,0],[.117,0],[.117,.043,steel],[.065,.068],[.029,.068],[.029,.138,silver],[.069,.138],[.069,.174,safety],[.048,.195],[0,.195]],gun,16);
  around(3,a=>mark(k,spin(f,a),.133,0,.006,.066,.032,safety));
}
function louvre(k,f,w,h,n) {
  cover(k,f,0,0,.023,w,h,.047,steel);
  cover(k,f,0,0,.032,w-.048,h-.048,.02,seal,.016);
  const dy = (h-.063)/n;
  sequence(n,i => cover(k,M(f,0,(i+.5-n/2)*dy,.037,0,.66),0,0,.012,w-.08,dy*.74,.024,lead,.012));
}
function harness(k,f,l,cs = [ink,vermilion,ash,aqua],n = 3) {
  const w = cs.length*.038;
  cs.forEach((c,i) => {
    const y = .038*(i+.5-cs.length/2);
    C(k,M(f,0,y,.031,0,0,H),0,0,0,.014,l,c,0,9);
  });
  sequence(n+1,i => {
    const g = M(f,(i/n-.5)*(l-.054));
    cover(k,g,0,0,.055,.045,w+.07,.067,gun,.01);
    cover(k,g,0,0,.064,.021,w+.015,.014,silver,.004);
    bolt(k,g,0,w/2+.015,.055,.009);
  });
}
function valve(k,f,r = .09,c = vermilion) {
  C(k,M(f,0,0,.026,0,H),0,0,0,.036,.106,bronze);
  const g = M(f,0,0,.084);
  T(k,g,r,.012,c,0,32);
  around(5,a => cover(k,spin(g,a),r*.64,0,.008,r*.72,.017,.016,c,.006));
  bolt(k,g,0,0,.01);
}
// A pipe runs along X. Each union has a dark packing ring between two flanges.
function line(k,f,l,r,c,n = 2) {
  const g = M(f,0,0,0,0,0,-H);
  C(k,g,0,0,0,r,l,c,0,20);
  sequence(n,i => {
    const y = l*((i+.5)/n-.5), m = M(g,0,y,0);
    C(k,m,0,0,0,r*1.35,.055,seal,0,6);
    for (const s of signs) C(k,m,0,s*.035,0,r*1.51,.026,steel,0,6);
    for(const s of signs)B(k,m,0,0,s*r*1.24,.016,.124,.016,silver);
    cover(k,f,y,0,-r*.6,.11,r*2,.09,gun);
  });
}

// The optical centre is the origin of the fitting, at the diffuser surface.
// The same frames locate the light sources even when a passage is offset.
const inward = (f,a,r,z = 0) => M(face(f,a,r,z),0,0,0,-H);
const warm = 0xffe6c6, ice = 0xb9edff;
const arm = M(I,0,-.68,2.8), hub = M(I,0,-.68);
const fixtures = {
  tubeIn: signs.map(s => [inward(I,H+s*.32,1.635),1.85,warm,.94]),
  armIn: [[inward(arm,H,1.635),.73,warm,.76]],
  shaftIn: signs.map(s => [M(I,s*1.436,0,0,-s*H,0,H),1.06,ice,1.18]),
  hubIn: signs.flatMap(s => signs.map(t => [M(M(hub,0,0,0,s*H+t*H/2),0,1.364,1.544,PI,.62),.52,warm,.83])),
  wallDoor: signs.map(s => [M(I,s*1.38,1.48,.152,0,.52),.68,warm,.65]),
  domeIn: Array.from({length:4},(_,i) => [M(M(I,0,0,0,(i+.5)*H),0,.76,3.22,PI,.57),.67,warm,1.12]),
  domePortal: [[M(I,0,1.27,2.87,PI,.54),.83,ice,.87]]
};
export const LAMPS = Object.fromEntries(Object.entries(fixtures).map(([name,list]) =>
  [name,list.map(([m,,c,power]) => [...V().setFromMatrixPosition(m).toArray(),...V(0,0,1).transformDirection(m).toArray(),...new Color(c).toArray(),power])]));
function lamp(k,f,w,c) {
  pad(k,f,0,0,-.072,w+.12,.225,.124,gun,.044);
  cover(k,f,0,0,-.003,w+.04,.167,.04,silver);
  k.soft(f,w,.119,.024,c,.011,1.46,0,0,-.012);
  const n = 2*Math.ceil(w/.164);
  sequence(n,i => cover(k,f,(i+.5-n/2)*w/n,0,.009,.012,.141,.02,ivory,.005));
  for (const s of signs) bolt(k,f,s*(w/2+.033),0,-.01,.012);
}
const illuminate = (k,name) => fixtures[name].forEach(([f,w,c]) => lamp(k,f,w,c));

// Longitudinal pressure rails define the six lights in a glazed passage.
// Plating is lapped over a continuous darker liner, with a much deeper keel.
function tunnel(k,f,l,short) {
  const end = l/2, R = short ? 2.084 : 2.26, shoulder = end-(short ? .179 : .305);
  for (const s of signs) {
    const g = M(f,0,0,0,s<0 ? PI : 0);
    roll(k,g,[[1.812,shoulder-.04],[1.934,shoulder-.04,ash],[1.982,shoulder,ivory],
      [2.023,end-.14,gun],[R-.033,end-.14,steel],[R,end-.107],[R,end-.041,ash],
      [R-.03,end-.018],[1.926,end-.018,seal],[1.913,end],[1.812,end]],lead,short ? 80 : 82);
    band(k,g,1.971,1.998,shoulder-.005,shoulder+.024,steel,64);
    if (!short) {
      band(k,g,2.25,2.272,end-.098,end-.062,seal,64);
      // The proud weld is just inside the drilled pitch circle.
      band(k,g,2.032,2.05,end-.022,end-.011,steel,64);
      around(16,(a,i) => {
        const h = face(g,a,2.147,end-.018);
        // Flush front nuts sit down in the flange behind the mating plane.
        C(k,M(h,0,0,.002,0,H),0,0,0,.059,.012,ink,0,16);
        C(k,M(h,0,0,.011,0,H),0,0,0,.036,.012,silver,0,6);
        if (i%4===0) {
          const m = face(g,a+.097,2.149,end-.018);
          mark(k,m,0,0,.009,.128,.187,TEAM);
          mark(k,m,0,.122,.009,.128,.029,ivory);
        }
      },.5);
      around(16,(a,i) => {
        const h = M(face(g,a,2.146,end-.141),0,0,0,PI);
        bolt(k,h,0,0,0,.032);
        if (i%4 === 2) {
          cover(k,h,.085,0,.084,.144,.226,.103,gun);
          cover(k,h,.085,0,.1,.11,.134,.025,TEAM);
        }
      });
    }
  }
  const span = 2*shoulder+.024;
  for (const [a,t] of [[-H,.794],[H,.455],[.71,.072],[PI-.71,.072],[-.38,.096],[PI+.38,.096]]) {
    const g = spin(f,a), wide = t>.4;
    roll(k,g,[[1.87,-shoulder],[1.954,-shoulder],[1.954,shoulder],[1.87,shoulder]],gun,128,-t,t);
    const count = wide&&!short ? 2 : 1;
    sequence(count,i => {
      const y = span*(i/count-.5), b = y+span/count-.014;
      roll(k,g,[[1.938,y+.007],[1.965,y+.007],[1.987,y+.024],[1.987,b-.023,ash],[1.967,b],[1.938,b]],i===1 ? ash : ivory,128,.012-t,t-.012);
    });
    for (const s of signs) {
      const h = M(face(g,s*(t-.014),1.962),0,0,0,H);
      cover(k,h,0,0,.034,span+.016,.06,.076,steel,.016);
      if (!short) for (const x of [-.89,.89]) bolt(k,h,x,0,.034,.013);
    }
    const h = M(g,1.982,0,0,H);
    if (wide) {
      cover(k,h,0,0,.051,span,.45,.083,gun);
      line(k,M(h,0,-.084,.109),span+.032,.052,a===H ? ash : bronze,short ? 1 : 3);
      harness(k,M(h,0,.105,.05),span,[seal,aqua,safety],short ? 1 : 3);
      if (!short) for (const s of signs) {
        const v = M(face(g,s*.306,1.974),0,0,0,H);
        cover(k,v,0,0,.062,1.04,.37,.09,ash);
        louvre(k,M(v,0,0,.06),.82,.292,6);
        for (const x of signs) bolt(k,v,.46*x,0,.062);
        grip(k,M(v,.86,0,0,0,0,H),.32,TEAM);
      }
    } else {
      cover(k,h,0,0,.054,span,.126,.069,lead);
      cover(k,h,0,0,.066,span*.66,.078,.024,TEAM);
      rail(k,M(h,0,0,.063),span*.744,safety,.109);
    }
  }
  if (!short) {
    roll(k,f,[[1.875,-.06],[1.979,-.06,ash],[2.011,-.038],[2.011,.038,steel],[1.979,.06],[1.875,.06]],lead,144);
    around(12,a => {
      const h = M(face(f,a,2.003),0,0,0,H);
      cover(k,h,0,0,.039,.282,.127,.067,gun);
      for (const x of signs) bolt(k,h,.096*x,0,.039);
    },.5);
  }
}
function passage(k,f,l,short) {
  const end = l/2, length = l-(short ? .24 : .42);
  for (const z of short ? [-end+.066,end-.066] : [-end+.12,0,end-.12]) {
    const g = M(f,0,0,z), w = z ? (short ? .05 : .111) : .061;
    roll(k,g,[[1.773,-w,ash],[1.903,-w],[1.903,w,steel],[1.773,w],[1.746,w-.023,EDGE],[1.746,.019,seal],[1.754,0,steel],[1.746,-.019,EDGE],[1.746,.023-w]],gun,short ? 80 : 82);
    if (!short) around(16,(a,i) => {
      if (sin(a)<-.75) return;
      const h = inward(g,a,1.756);
      cover(k,h,0,0,.029,.114,.133,.036,i%4 ? lead : ash);
      bolt(k,h,0,0,.029,.016);
    },.5);
  }
  for (const [a,t] of [[-H,.8],[H,.46],[.71,.076],[PI-.71,.076],[-.38,.103],[PI+.38,.103]]) {
    const g = spin(f,a), w = t>.4;
    band(k,g,1.808,1.885,-length/2-.008,length/2+.008,ink,128,-t,t);
    for (const s of signs) {
      const m = inward(g,s*(t-.012),1.81);
      cover(k,m,0,0,.052,length+.036,.072,.077,EDGE);
      cover(k,m,0,0,.06,length-.1,.017,.022,silver);
    }
    if (a===-H) continue;
    if (w) {
      for (const s of short?[0]:signs) {
        const m = M(g,0,0,s*.65), b = short ? .51 : .563;
        band(k,m,1.774,1.824,-b,b,FIELD,128,-.42,.42);
      }
      const m = inward(g,0,1.779);
      cover(k,m,0,0,.066,length,.337,.089,STRIP);
      if (!short) {
        harness(k,M(m,0,0,.066),length,[seal,safety,ash,aqua,seal],4);
        for (const s of signs) line(k,inward(g,s*.17,1.704),length,.037,s<0 ? bronze : silver);
      }
      for (const q of short?[0]:signs) cover(k,inward(g,q*.32,1.8),0,0,.116,short ? .95 : 2.17,.23,.147,lead);
    } else {
      const m = inward(g,0,1.827);
      cover(k,m,0,0,.084,length,t*3.1,.105,sin(a)>0 ? FIELD : STRIP);
      if (sin(a)>0) grip(k,M(m,0,0,.085),length-.187,steel);
      else {
        for (const s of short?[0]:signs) {
          const h = M(m,s*.654,0,.084);
          grip(k,h,short ? .77 : 1.04);
          if (!short) label(k,h,0,.087,0,.205);
        }
      }
    }
  }
  const floor = up(f,-1.42);
  pad(k,floor,0,0,-.099,2.2,l-.008,.156,ink,.028);
  // Straight threshold lands meet the next deck between the rolled edges.
  for (const s of signs) mark(k,floor,0,s*(end-.013),-.008,1.98,.026,steel);
  const n = short ? 2 : 4;
  sequence(n,i => {
    const g = M(floor,0,l*((i+.5)/n-.5));
    cover(k,g,0,0,0,2.14,l/n-.016,.057,BOARD,.033);
    for (const s of signs) {
      lock(k,g,s*1.012,l/n*.379,-.009,s*.55);
      rail(k,M(g,s*.851,0,.014,0,0,H),.418,safety,.063,.015);
      mark(k,g,s*.99,0,.008,.024,l/n-.214,safety);
      for (let j=0;j<6;j++) mark(k,g,s*.771,(j-2.5)*.084,.006,.094,.028,gun,.021);
    }
  });
  for (const s of signs) {
    const m = M(floor,s*1.14,0,.078,0,0,H);
    cover(k,m,0,0,.04,l-.024,.122,.216,EDGE);
    cover(k,m,0,0,.051,l-.06,.055,.021,gun);
    if (!short) for (const t of signs) louvre(k,M(floor,s*1.274,.675*t,.138,-s*.8,0,H),1.14,.28,5);
  }
}
export const tubeOut = k => tunnel(k,I,3.04,false);
export const armOut = k => tunnel(k,arm,1.4,true);
export const tubeIn = k => { passage(k,I,3.04,false); illuminate(k,'tubeIn'); };
export const armIn = k => { passage(k,arm,1.4,true); illuminate(k,'armIn'); };

// Flat stock with a round bore, or an arch cut right through the bottom.
// The backing extends under the removable service bays of rooms.js.
function bulk(k,f,w,y0,y1,r,z,Z,c,door) {
  const box = rect(w,y1-y0,0,(y1+y0)/2);
  if (!door) return plate(k,f,box,z,Z,c,[arc(0,0,r)]);
  const t = asin(-y0/r);
  plate(k,f,[box[0],...arc(0,0,r,-t,PI+t,144).reverse(),...box.slice(1)],z,Z,c);
}
function wall(k,door) {
  const y = door ? -.68 : .15, f = M(I,0,y), r = door ? 1.721 : 1.501, cut = door ? 1.42 : 0;
  bulk(k,f,6.86,-2.1-y,2.1-y,r,-.029,-.011,gun,door);
  bulk(k,f,4.4,-2.091-y,1.719-y,r+.043,-.021,.028,FIELD,door);
  // Separate bearing race, seal seat and keeper plates.
  roll(k,f,[[r+.009,-.037,steel],[r+.218,-.037],[r+.274,.016,STRIP],[r+.274,.066,ash],
    [r+.246,.092,gun],[r+.213,.092,EDGE],[r+.193,.112],[r+.071,.112,steel],
    [r+.058,.104,seal],[r+.021,.104,silver],[r+.009,.085]],lead,160,0,TAU,cut,!door);
  roll(k,f,[[r+.032,.096],[r+.056,.096],[r+.056,.12],[r+.032,.12]],seal,128,0,TAU,door ? cut-.007 : 0,!door);
  around(48,(a,i) => {
    if (sin(a)*(r+.26)<-2.025-y || sin(a)*(r+.26)>1.724-y) return;
    const g = face(f,a,r+.158,.11);
    if (!door || i%4===0) bolt(k,g,0,0,.002,.021);
    if (i%4!==2) return;
    const h = face(f,a,r+.216,.092);
    cover(k,h,.021,0,.054,.148,.212,.064,lead);
    cover(k,h,.021,0,.069,.112,.104,.024,i%12===2 ? safety : ash);
    for (const s of signs) bolt(k,h,.014,s*.078,.054,.011);
  });
  for (const s of signs) {
    const g = M(I,s*2.091,-.464,.024);
    cover(k,g,0,0,.049,.186,3.21,.071,STRIP);
    for (const t of signs) {
      cover(k,g,t*.054,0,.066,.015,3.078,.037,steel);
      for (let j=0;j<7;j++) bolt(k,g,t*.054,1.418-.472*j,.066,.011);
    }
    const p = M(I,s*1.721,door ? .86 : 1.404,.031);
    cover(k,p,0,0,.039,.517,.433,.049,STRIP);
    louvre(k,M(p,0,.042,.037),.457,.271,6);
    label(k,p,0,-.139,.04,.235);
    if (!door) {
      const m = M(I,s*1.268,-1.594,.018);
      cover(k,m,0,0,.043,1.34,.72,.057,STRIP);
      fasten(k,m,1.34,.72,.043);
      louvre(k,M(m,0,0,.041),.987,.439,8);
      grip(k,M(I,s*1.91,-.41,.03,0,0,H),.71);
    } else {
      const m = M(I,s*1.844,-1.834,.027);
      cover(k,m,0,0,.055,.307,.397,.073,STRIP);
      fasten(k,m,.307,.397,.055);
      zebra(k,m,0,0,.056,.229,.096,4);
      cover(k,I,s*1.38,1.465,.087,.871,.386,.092,STRIP);
    }
  }
  if (door) {
    mark(k,up(I,-2.1),0,.04,0,1.938,.08,steel);
    illuminate(k,'wallDoor');
  } else {
    cover(k,I,0,-1.774,.087,1.123,.387,.067,lead);
    harness(k,M(I,0,-1.776,.084),1.02);
  }
}
export const wallDoor = k => wall(k,true);
export const wallRound = k => wall(k,false);

// A split pinion, not two discs. Turning a second leaf round the Y axis
// pairs both the teeth and the straight seal on the meeting stile.
export function leaf(k) {
  const root = I.clone().scale(V(1,1,.525));
  const t = asin(1.42/1.72), port = arc(.795,.466,.249,0,TAU,48);
  plate(k,root,[[0,-1.42],...arc(0,0,1.72,-t,H,64)],-.031,.031,gun,[port],steel);
  const border = [[.048,-1.383],[.83,-1.383],...arc(0,0,1.637,-.984,1.541,48)];
  plate(k,root,border,-.042,.042,ivory,[arc(.795,.466,.299,0,TAU,48)],lead);
  const lower = [[.083,-1.332],[.814,-1.332],[1.13,-1.043],[1.341,-.785],[1.341,-.609],[.476,-.609],[.083,-.916]];
  plate(k,root,lower,-.05,.05,ash,[],steel);
  for (const s of signs) {
    const f = M(root,0,0,s*.029,0,s<0 ? PI : 0);
    band(k,f,1.652,1.699,.003,.022,seal,96,s>0 ? -.95 : -H,s>0 ? H : .95);
    const p = M(f,.795,s*.466);
    roll(k,p,[[.239,-.008],[.336,-.008],[.336,.016,steel],[.323,.031],[.271,.031,silver],[.25,.04,seal],[.239,.028]],gun,48);
    around(12,a => bolt(k,p,.298*cos(a),.298*sin(a),.031,.013));
    roll(k,f,[[0,.01],[.388,.01,lead],[.388,.027,steel],[.356,.036],[.308,.036,bronze],[.295,.046,gun],[.202,.046,silver],[.186,.06],[.09,.06,seal],[.077,.046],[0,.046]],ink,48,-H,H);
    sequence(12,i => {
      const g = spin(f,(i-5.5)*PI/12);
      cover(k,g,.264,0,.059,.093,.042,.019,bronze,.006);
      if (i%2) bolt(k,g,.334,0,.036,.014);
    });
    for (const q of signs) {
      cover(k,f,.027,q*.904,.023,.052,1.024,.033,seal,.009);
      for (let j=0;j<3;j++) lock(k,f,.122,q*(.479+j*.384),.016,q*.67);
    }
    // Piston rods slide into two glands and a common end stop.
    const g = M(f,.928,-s*.253,.021,0,0,-s*.278);
    cover(k,g,0,0,.009,1.208,.241,.023,ink);
    for (const v of signs) {
      const m = M(g,0,v*.056,.015,0,0,-H);
      C(k,m,0,-.19,0,.02,.757,silver);
      C(k,m,0,.233,0,.034,.556,lead);
      for (const x of [-.034,.418]) C(k,m,0,x,0,.043,.071,bronze);
    }
    for (const q of signs) {
      cover(k,g,q*.519,0,.056,.151,.244,.065,steel);
      bolt(k,g,q*.519,0,.056,.018);
    }
    zebra(k,f,.669,-s*.826,.023,.779,.126,9);
    label(k,f,.421,-s*1.151,.022,.344,vermilion);
    label(k,f,.52,s*1.219,.014,.337);
    for (let i=0;i<5;i++) {
      const m = spin(f,s*(i*.213+.092));
      lock(k,m,1.55,0,.014,i*.31);
    }
  }
}

// Outside service faces. All seams have an unbroken pressure plate behind
// them. The perimeter shoe continues into both the corner and roof extrusions.
function shoe(k,f,l,roof = false) {
  cover(k,f,0,0,.079,l,.209,.139,ash);
  cover(k,f,0,.052,.091,l-.096,.029,.033,steel,.01);
  const n = Math.round(l/.487);
  sequence(n,i => {
    const g = M(f,l*((i+.5)/n-.5),-.023,.079);
    bolt(k,g,0,0,0,.023);
    if (i%4===1) cover(k,g,.119,0,.016,.105,.044,.023,roof ? lead : TEAM,.009);
  });
}
function rim(k,roof) {
  const b = roof ? 3.48 : 2.3;
  for (const s of signs) {
    shoe(k,spin(M(I,0,s*(b-.166)),s<0 ? PI : 0),6.82,roof);
    shoe(k,spin(M(I,s*3.315),-s*H),b*2-.602,roof);
  }
}
function backing(k,roof = false) {
  // Square land left on the back of the sheet to seal against the edge gasket.
  plate(k,I,rect(6.96,roof ? 6.96 : 4.6),-.12,-.012,gun,[],steel,lead);
  rim(k,roof);
}
function hatch(k,f,w,h,c = ivory) {
  cover(k,f,0,0,.027,w,h,.064,seal,.086);
  cover(k,f,0,0,.061,w-.054,h-.054,.055,c,.084);
  fasten(k,f,w,h,.061,.118);
  for (const s of signs) {
    const m = M(f,-w/2+.033,s*h*.217,.051);
    cover(k,m,.03,0,.032,.144,.139,.043,lead);
    C(k,m,0,0,.035,.029,.221,silver);
    for (const t of signs) C(k,m,0,t*.085,.035,.037,.039,gun);
    const l = M(f,w/2-.111,s*h*.183,.061);
    cover(k,l,0,0,.019,.123,.179,.031,gun);
    cover(k,l,0,-.013,.044,.068,.108,.043,safety);
    bolt(k,l,0,.027,.044,.013);
  }
  label(k,f,.287-w/2,h/2-.214,.061,min(.321,w*.32));
  grip(k,M(f,w/2-.272,0,.06,0,0,H),min(.481,h*.39),steel,.058);
}
// Folded foil between two coolant headers. Normals alternate across
// each fold; the feet of the folds are brazed into the backing tray.
function cooler(k,f,w,h,n) {
  cover(k,f,0,0,.032,w,h,.066,lead);
  cover(k,f,0,0,.05,w-.095,h-.096,.046,ink);
  const a = w/2-.106, b = h/2-.097;
  sequence(n,i => {
    const x = a*(2*i/n-1), d = 2*a/n;
    const edge = [[x,.046],[x+d*.23,.148],[x+d*.5,.155],[x+d*.76,.049]];
    sequence(3,j => {
      const [u,z] = edge[j], [v,Z] = edge[j+1];
      flat(k,f,[lead,ash,gun][j],V(u,-b,z),V(v,-b,Z),V(v,b,Z),V(u,b,z));
      flat(k,f,ink,V(u,-b,z-.008),V(u,b,z-.008),V(v,b,Z-.008),V(v,-b,Z-.008));
    });
  });
  for (const s of signs) {
    const m = M(f,0,s*b,.111);
    line(k,m,w-.144,.047,s>0 ? silver : bronze,3);
    for (const t of signs) cover(k,m,t*(w/2-.098),0,.072,.118,.165,.186,ash);
  }
  for (const t of [-1,0,1]) {
    const g = M(f,t*(a-.04),0);
    cover(k,g,0,0,.18,.064,2*b,.036,steel,.013);
    for (const s of signs) bolt(k,g,0,s*(b-.083),.18,.014);
  }
}
function radiators(k) {
  for (const s of signs) {
    cooler(k,M(I,s*1.683,.165),2.812,3.54,33);
    cover(k,I,1.687*s,-1.784,.055,2.833,.313,.088,ash);
    line(k,M(I,s*1.702,-1.784,.123),2.665,.052,s<0 ? bronze : silver);
    for (const t of signs) {
      const g = M(I,s*(1.684+t*1.323),-1.785,.121);
      rod(k,g,[0,-.044,0],[0,.28,0],.053,steel);
    }
    const g = M(I,s*.101,0,.097,0,0,H);
    line(k,g,3.904,.055,s>0 ? aqua : bronze,4);
    valve(k,M(g,s*.744,0,.028),.116,s>0 ? safety : vermilion);
  }
}
function bottles(k) {
  // The aft halves of the spun bottles are buried in the service recess.
  for (const s of signs) {
    const m = M(I,s*1.601);
    cover(k,m,0,0,.026,3.032,3.926,.063,lead,.107);
    for (const q of signs) {
      const g = M(m,q*.706);
      cover(k,g,0,0,.041,1.344,3.744,.029,ink,.12);
      const body = M(g,0,0,.061).scale(V(1,1,.222));
      turned(k,body,[[.064,-1.682],[.264,-1.647],[.431,-1.569],[.543,-1.452],[.601,-1.322],
        [.617,-1.18],[.617,1.18],[.601,1.322],[.543,1.452],[.431,1.569],[.264,1.647],[.064,1.682]],s===q ? ivory : ash,48);
      for (const y of [-1.144,-.694,.694,1.144]) {
        const wide = abs(y)<1;
        C(k,body,0,y,0,.643,wide ? .131 : .049,wide ? gun : steel,0,48);
        C(k,body,0,y,0,.674,wide ? .079 : .018,wide ? steel : silver,0,48);
        if (wide) for (const a of signs) {
          cover(k,g,a*.582,y,.149,.158,.216,.138,lead);
          bolt(k,g,a*.582,y,.149,.024);
        }
      }
      for (const a of signs) {
        const h = M(g,0,a*1.727,.084);
        C(k,h,0,0,0,.068,.278,bronze);
        C(k,h,0,0,0,.097,.055,steel);
        C(k,h,0,a*.129,0,.083,.047,gun);
      }
      cover(k,g,0,.344,.212,.536,.171,.046,TEAM);
      label(k,g,0,.344,.213,.322);
    }
    for (const t of signs) line(k,M(m,0,t*1.848,.093),1.647,.05,steel);
    harness(k,M(m,0,0,.044,0,0,H),3.409,[aqua,seal],4);
  }
}
function services(k) {
  for (const s of signs) {
    const g = M(I,s*1.817);
    hatch(k,M(g,0,.846),2.502,2.171);
    hatch(k,M(g,-.453,-1.119),1.588,1.522,ash);
    cover(k,g,.811,-1.119,.053,.886,1.52,.083,ivory);
    for (const t of signs) louvre(k,M(g,.811,-1.119+.316*t,.054),.749,.534,9);
    line(k,M(I,.373*s,0,.081,0,0,H),3.802,.059,s<0 ? bronze : aqua,4);
    valve(k,M(I,.373*s,-.633*s,.122),.128,s>0 ? safety : vermilion);
    for (const t of signs) {
      const m = M(I,s*.373,1.883*t,.071);
      cover(k,m,0,0,.12,.233,.148,.209,steel);
      bolt(k,m,0,0,.12);
    }
  }
  harness(k,M(I,0,0,.031,0,0,H),3.772,[seal,vermilion,ash,aqua,seal,gold,seal],6);
  for (const s of signs) cover(k,I,0,s*1.855,.128,.401,.167,.153,TEAM);
}
// Quilted insulation. A puckered hem falls into the retainer on all four
// sides. Two diagonal stitch lines pinch each pillow along its bias.
function blanket(k,f,w,h,c) {
  cover(k,f,0,0,.025,w,h,.064,lead);
  const rows = 20, mesh = [], normals = [];
  for (let j=0;j<=rows;j++) {
    const y = j*2/rows-1;
    for (let i=0;i<=rows;i++) {
      const x = i*2/rows-1, puff = ((1-x**4)*(1-y**4))**.45;
      const seam = Math.exp(-44*(abs(x)-abs(y))**2);
      mesh.push(V(x*(w/2-.048),y*(h/2-.048),.022+puff*(.116-.051*seam+.007*cos(x*17+y*12))));
    }
  }
  tint.set(c);
  const step = rows+1;
  for (let j=0;j<=rows;j++) for (let i=0;i<=rows;i++) {
    const p = j*step+i;
    const dx = mesh[p+(i<rows)].clone().sub(mesh[p-(i>0)]);
    const dy = mesh[p+(j<rows ? step : 0)].clone().sub(mesh[p-(j ? step : 0)]);
    normals.push(dx.cross(dy).normalize());
    if (i && j) {
      const q = p-step;
      for (const v of [q-1,q,p,p,p-1,q-1]) vertex(k,f,mesh[v],normals[v]);
    }
  }
  for (const s of signs) {
    cover(k,f,0,s*(h/2-.039),.058,w-.093,.054,.047,steel,.012);
    cover(k,f,s*(w/2-.039),0,.052,.051,h-.127,.042,ash,.012);
    for (const t of signs) bolt(k,f,s*(w/2-.094),t*(h/2-.094),.058,.018);
  }
  cover(k,f,0,0,.139,.321,.124,.076,lead,.019);
  label(k,f,0,0,.139,.264);
}
function blankets(k) {
  for (const s of signs) {
    for (let i=-1;i<=1;i++) blanket(k,M(I,i*2.087,s*1.058),2.06,1.763,i ? foil : ivory);
    cover(k,I,s*1.557,0,.067,3.062,.295,.088,gun);
    grip(k,M(I,s*1.557,0,.06),2.746,safety,.133);
    for (const x of signs) {
      const g = M(I,s*1.557+x*.507);
      cover(k,g,0,0,.203,.074,.126,.159,silver);
      bolt(k,g,0,0,.203);
    }
  }
}
export const skinShut = n => k => { backing(k);
  for(const s of signs){
    const g=M(I,s*3.171,0,.054);
    grapple(k,g);
    for(const a of signs)grip(k,M(g,0,a*1.146,0,0,0,H),1.736,safety,.157);
  }
  [radiators,bottles,services,blankets][n](k); };

function skinBore(k,door,roof = false) {
  const r = roof ? 1.45 : door ? 1.85 : 1.501, y = roof ? 0 : door ? -.68 : .15;
  const f = M(I,0,y), b = roof ? 3.48 : 2.3, cut = door ? 1.62 : 0;
  bulk(k,f,6.96,-b-y,b-y,r,-.12,.011,ash,door);
  for (const s of signs) {
    shoe(k,spin(M(I,s*3.315),-s*H),b*2-.602,roof);
    if (!door || s>0) shoe(k,spin(M(I,0,s*(b-.166)),s<0 ? PI : 0),6.82,roof);
    else for (const t of signs) shoe(k,M(I,t*2.445,-2.134),1.914);
    if (roof) {
      hatch(k,M(I,0,s*2.532,.021),3.774,1.02);
      hatch(k,M(I,s*2.507,0,.014,0,0,H),2.697,1.077,ash);
    } else {
      const g = M(I,s*2.707,.162,.014);
      cover(k,g,0,0,.056,.818,3.456,.069,ivory);
      for (const t of signs) louvre(k,M(g,0,t*1.214,.053),.674,.642,10);
      grip(k,M(g,0,0,.054,0,0,H),1.241,safety,.119);
      line(k,M(I,s*2.209,-.054,.102,0,0,H),3.765,.05,steel,4);
      label(k,g,0,-.784,.057,.391,TEAM);
    }
  }
  roll(k,f,[[r,-.074],[r+.258,-.074],[r+.318,.059,ivory],[r+.257,.118,lead],[r+.163,.118,steel],
    [r+.141,.142,ivory],[r+.068,.142,seal],[r+.046,.098],[r,.098]],gun,144,0,TAU,cut);
  around(48,(a,i) => {
    if ((r+.332)*sin(a)+y<.098-b) return;
    const g = face(f,a,r+.205,.118);
    bolt(k,g,0,0,0,.024);
    if (i%6===1) {
      cover(k,g,0,0,.059,.298,.186,.078,steel);
      cover(k,g,-.013,0,.076,.241,.124,.027,TEAM);
    }
  });
  if (!door) T(k,M(f,0,0,.145),r+.094,.015,steel,0,144);
}
export const skinDoor = k => skinBore(k,true);
export const skinRound = k => skinBore(k,false);
export const roofShaft = k => skinBore(k,false,true);

function sky(k,roof) {
  const w = roof ? 4.2 : 4.6, h = roof ? 4.2 : 2.3, y = roof ? 0 : .35, f = M(I,0,y);
  plate(k,I,rect(6.96,roof ? 6.96 : 4.6),-.12,.023,ash,[rect(w,h,0,y)]);
  rim(k,roof);
  // A continuous glazing channel with four mitred retainers.
  for (const [extra,z,c,inner] of [[.537,.071,lead,.31],[.382,.102,ivory,.13],[.164,.13,steel,.053],[.08,.146,seal,0]])
    plate(k,f,rect(w+extra,h+extra),z-.06,z,c,[rect(w+inner,h+inner)],c);
  around(4,(a,i) => {
    const l = i%2 ? h : w, d = (i%2 ? w : h)/2, g = M(spin(f,a),0,d+.143,.102);
    const n = Math.round(l/.24);
    sequence(n,j => {
      const x = l*((j+.5)/n-.5);
      if (j%5!==2) bolt(k,g,x,0,0,.021);
      else {
        cover(k,g,x,.041,.067,.169,.207,.092,gun);
        cover(k,g,x,.041,.078,.115,.162,.024,ash);
      }
    });
    if (roof) {
      const m = M(g,0,.545,-.072);
      cover(k,m,0,0,.067,4.622,.613,.084,ivory);
      for (const s of signs) {
        louvre(k,M(m,s*1.589,0,.066),1.074,.387,6);
        label(k,m,s*.722,0,.068,.416,TEAM);
      }
      grip(k,M(m,0,0,.065),.871);
    } else if (i%2) {
      line(k,M(g,0,.447,.016),3.577,.063,steel,4);
      harness(k,M(g,0,.626,-.063),3.657,[seal,aqua,safety],4);
    }
  });
  if (!roof) for (const s of signs) {
    hatch(k,M(I,s*1.303,-1.549,.034),2.465,.812);
    cover(k,I,s*1.166,1.884,.091,2.284,.155,.095,TEAM);
  }
}
export const skinWide = k => sky(k,false);
export const roofGlass = k => sky(k,true);
export const roofShut = n => k => {
  backing(k,true);
  around(4,(a,i) => {
    const g = M(spin(I,a),-.787,2.311);
    if (n) {
      blanket(k,M(g,-.929),2.574,1.513,i%2 ? ivory : foil);
      louvre(k,M(g,1.271,0,.015,0,0,H),1.502,1.413,16);
      grip(k,M(g,2.167,0,.009,0,0,H),1.354,safety,.144);
    } else {
      hatch(k,g,4.618,1.486,i%2 ? ivory : ash);
      louvre(k,M(g,-1.261,-.094,.06),1.33,.638,8);
      line(k,M(g,.568,.418,.149),1.847,.049,steel);
    }
  });
  const g = spin(I,PI/4);
  plate(k,g,arc(0,0,1.473,0,TAU,8),-.033,.054,lead);
  roll(k,I,[[0,.049],[1.281,.049],[1.281,.126,steel],[1.223,.188,ash],[1.089,.188,ink],
    [1.035,.136,ivory],[.324,.136,steel],[.282,.201,gun],[0,.201]],gun,128);
  around(24,(a,i) => {
    bolt(k,face(I,a,1.159,.188),0,0,0,.03);
    if (i%3===0) {
      const f = face(I,a,.796,.137);
      cover(k,f,0,0,.047,.399,.233,.061,lead);
      label(k,f,0,0,.048,.3,TEAM);
    }
  });
  T(k,M(I,0,0,.207),.207,.034,silver);
};

// The return of each skin ends 140 mm from the centre of the edge.
// A solid 243 mm radius core overlaps both returns, including at the
// three-way joints where the post runs through the two beam ends.
function extrusion(k,frame,l,post) {
  const f = M(frame,.037,.037);
  const b = l/2;
  roll(k,f,[[0,-b],[.204,-b,steel],[.243,.048-b,ash],[.243,b-.048,steel],[.204,b],[0,b]],lead,48);
  const g = M(face(f,H/2,.219),0,0,0,H);
  cover(k,g,0,0,.046,l-.127,.275,.093,gun);
  const n = post ? 3 : 5;
  sequence(n,i => {
    const h = M(g,(l-.16)*((i+.5)/n-.5));
    cover(k,h,0,0,.071,(l-.16)/n-.042,.22,.059,ivory);
    for (const s of signs) bolt(k,h,s*((l-.16)/n/2-.117),0,.071,.021);
  });
  for (const s of signs) {
    const h = M(f,0,0,s*(b-.41));
    roll(k,h,[[.231,-.13],[.266,-.13,steel],[.288,-.092],[.288,.092,steel],[.266,.13],[.231,.13]],lead,40,-.41,H+.41);
    band(k,h,.279,.297,-.049,.049,TEAM,40,-.37,H+.37);
    for (const a of [0,H]) bolt(k,M(face(h,a,.297),0,0,0,H),0,0,0,.027);
  }
  if (post) {
    lamp(k,M(g,-1.392,0,.196),.445,warm);
    grip(k,M(g,.351,0,.07),2.173,safety,.121);
    for (const s of signs) cover(k,g,.351+s*.351,0,.202,.078,.104,.143,steel);
  } else {
    harness(k,M(g,0,0,.071),l-1.228,[seal,bronze,ash],7);
  }
}
export const edgePost = k => extrusion(k,M(I,0,0,0,0,-H,-H),4.8,true);
export const edgeBeam = k => extrusion(k,M(I,0,0,0,-H),7.3,false);

// Lift tube. Two opposed lighting trunks sit inboard of the glazing, with
// narrow guide tracks at right angles and paired feed lines on the outside.
const lift = up(I);
export function shaftOut(k) {
  for (const s of signs) {
    const f = M(lift,0,0,0,s<0 ? PI : 0);
    roll(k,f,[[1.491,.716],[1.566,.716,ash],[1.603,.75,ivory],[1.603,.798,steel],
      [1.681,.833],[1.681,.899,lead],[1.644,.92],[1.491,.92]],gun);
    band(k,f,1.59,1.622,.769,.802,TEAM);
    around(24,a => {
      const m = M(face(f,a,1.634,.812),0,0,0,PI);
      bolt(k,m,0,0,0,.019);
    },.5);
  }
  around(4,(a,i) => {
    const g = M(face(lift,a,1.544),0,0,0,H);
    cover(k,g,0,0,.051,1.518,.291,.097,ash);
    if (i%2) harness(k,M(g,0,0,.045),1.44,[ink,safety,steel,aqua]);
    else {
      for (const s of signs) line(k,M(g,0,s*.064,.09),1.568,.033,s<0 ? bronze : steel);
    }
  });
}
export function shaftIn(k) {
  for (const s of signs) {
    const f = M(lift,0,0,0,s<0 ? PI : 0);
    roll(k,f,[[1.426,.718,silver],[1.462,.679],[1.538,.679],[1.538,.911],[1.475,.911,steel],[1.462,.92],[1.426,.92,EDGE],[1.426,.803,steel],[1.438,.792,seal],[1.438,.739]],gun);
    around(24,(a,i) => {
      const h = M(face(f,a,1.486,.679),0,0,0,PI);
      bolt(k,h,0,0,0,.014);
      if (i%3===1) mark(k,h,0,.074,.009,.041,.067,safety,.014);
    },.5);
    const g = inward(lift,s*H,1.517);
    cover(k,g,0,0,.044,1.434,.218,.074,STRIP);
    for (const t of signs) {
      cover(k,g,0,t*.076,.067,1.389,.034,.033,silver);
      for (let i=0;i<9;i++) mark(k,g,(i-4)*.142,t*.029,.055,.026,.057,t<0 ? ash : safety,t*.021);
    }
  }
  for(const a of [0,PI])grip(k,inward(lift,a,1.518),1.231,safety,.079);
  illuminate(k,'shaftIn');
}

// Crossing. Each pressure socket meets the sphere on its own latitude.
// Eight three-legged gussets are set on the spherical triangles between
// the six bores. Only the polar pair carry the circular lift guide.
function junction(k,inside) {
  around(4,a => {
    const f = M(hub,0,0,0,a);
    if (inside) {
      roll(k,f,[[1.721,1.644,steel],[1.769,1.664],[1.866,2.088],[1.748,2.088,EDGE],
        [1.721,2.039,gun],[1.721,1.944,silver],[1.734,1.922,seal],[1.734,1.812,EDGE]],lead,80);
      around(16,(t,i) => {
        if (sin(t)<-.72) return;
        const g = inward(f,t,1.721,1.865);
        cover(k,g,0,0,.034,.144,.153,.045,i%3===1 ? STRIP : steel);
        bolt(k,g,0,0,.034,.017);
      },.5);
    } else {
      roll(k,f,[[1.769,1.613,ash],[1.811,1.611],[1.864,1.884,ivory],[1.985,2.004,steel],
        [1.985,2.119],[1.845,2.119],[1.802,1.828]],lead,80);
      band(k,f,1.96,2.002,2.034,2.082,gun,80);
      around(12,(t,i) => {
        const g = M(face(f,t,1.913,1.934),0,0,0,H);
        cover(k,g,0,0,.093,.233,.153,.112,i%5 ? ash : TEAM);
        bolt(k,g,0,0,.093,.023);
      },.5);
    }
    const corner = M(f,0,0,0,H/2);
    for (const s of signs) {
      const m = M(corner,0,s*1.41,1.963,0,-s*.62);
      if (inside) {
        const g = M(m,0,0,-.074,PI);
        pad(k,g,0,0,0,.779,.433,.168,STRIP,.075);
        if (s<0) {
          louvre(k,M(g,0,0,.084),.584,.254,5);
          for (const t of signs) bolt(k,g,t*.341,0,.084);
        } else cover(k,g,0,.205,.152,.656,.363,.234,lead);
      } else {
        pad(k,m,0,0,.072,.647,.621,.129,gun,.084);
        cover(k,m,0,0,.165,.463,.457,.072,ivory,.062);
        around(3,t => {
          const g = spin(m,s*t);
          rod(k,g,[0,s*.129,.115],[0,s*.486,.022],.072,steel);
          bolt(k,g,0,s*.146,.165,.027);
        });
        if(s>0)grapple(k,M(m,0,0,.165));
        else grip(k,M(m,0,0,.165),.364);
      }
    }
  });
  for (const s of signs) {
    const g = M(hub,0,0,0,0,-s*H), end = s>0 ? 2.379 : 1.877;
    if (inside) {
      roll(k,g,[[1.424,1.425],[1.509,1.425],[1.509,end-.008],[1.445,end-.008,steel],[1.424,end-.034,EDGE],
        [1.424,1.676,silver],[1.448,1.631,gun],[1.448,1.47]],lead,80);
      around(16,(a,i) => {
        const f = inward(g,a,1.451,1.551);
        cover(k,f,0,0,.021,.104,.23,.041,i%3 ? steel : ash);
        mark(k,f,0,0,.028,.051,.157,i%3 ? gun : safety);
      });
    } else {
      const h = max(end,1.996);
      roll(k,g,[[1.49,1.803],[1.609,1.803,ivory],[1.627,h-.123,steel],[1.668,h-.088],
        [1.668,h-.028],[1.623,h],[1.49,h]],gun,80);
      around(16,(a,i) => {
        const m = face(g,a,1.557,h);
        bolt(k,m,0,0,0,.021);
        if (i%4===0) cover(k,m,0,.121,.037,.113,.166,.066,TEAM);
      });
    }
  }
}
export const hubOut = k => junction(k,false);
export function hubIn(k) {
  junction(k,true);
  const f = up(hub,-1.428), path = [];
  around(4,a => {
    for (const [x,y] of [[2.10,-1.091],[2.10,1.091],[1.633,1.091],[1.394,1.394],[1.091,1.633]])
      path.push([cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y]);
  });
  plate(k,f,path,-.103,.008,BOARD,[arc(0,0,1.462)],lead);
  roll(k,f,[[1.424,-.138],[1.512,-.138],[1.512,.015,steel],[1.471,.015,safety],[1.451,.015,gun],[1.424,.015]],lead);
  around(4,a => {
    const g = spin(f,a);
    for (const s of signs) {
      mark(k,g,1.847,s*1.042,.016,.463,.028,safety);
      lock(k,g,1.747,s*1.016,-.009);
      for (let i=0;i<5;i++) mark(k,g,1.89-i*.079,s*.961,.016,.024,.094,gun,s*.018);
    }
    const m = spin(g,H/2);
    grip(k,M(m,1.561,0,.017,0,0,H),.648);
    zebra(k,m,1.694,0,0,.263,.236,4);
  });
  illuminate(k,'hubIn');
}
export function hubCap(k) {
  const f = hub;
  roll(k,f,[[1.438,2.091],[1.863,2.091,ash],[1.893,2.194,ivory],[1.737,2.357],
    [1.622,2.357,steel],[1.524,2.294,seal],[1.438,2.294]],lead,128);
  // Protective grille over the unused glazed socket.
  around(6,a => {
    const g = spin(f,a);
    pad(k,g,.878,0,2.181,1.423,.092,.146,steel,.026);
    cover(k,g,1.623,0,2.397,.24,.21,.069,TEAM);
    for (const s of signs) bolt(k,g,1.626,s*.063,2.397,.017);
  });
  roll(k,f,[[0,2.106],[.347,2.106],[.347,2.286,steel],[.292,2.323],[.234,2.323,ivory],[.186,2.371],[0,2.371]],gun,48);
  around(8,a => bolt(k,face(f,a,.265,2.323),0,0,0,.012));
}
export function hubLid(k) {
  const f = up(hub);
  roll(k,f,[[0,1.42,BOARD],[1.371,1.42,silver],[1.442,1.42],[1.442,1.623,lead],
    [1.32,1.699,ivory],[.29,1.699,steel],[.219,1.744],[0,1.744]],gun);
  const g = M(f,0,0,1.42,PI);
  for (const r of [.427,1.18,1.317]) band(k,g,r,r+.026,-.013,.009,r===1.18 ? safety : lead);
  around(12,a => {
    const m = face(g,a,1.25);
    lock(k,m,0,0,.001);
    mark(k,m,-.434,0,.009,.686,.018,lead);
    bolt(k,face(f,a,1.198,1.699),0,0,0,.023);
  });
  label(k,g,0,0,0,.46);
}

// Observatory. Ribs follow the actual oblate glazing, with a different
// flange on each side. Sweep a bevelled section along an elliptic meridian.
const bayAngle = asin(1.95/3.42);
function rafter(k,f,outside,narrow) {
  const d = outside ? 1 : -1, w = (narrow ? .052 : .084)-(outside ? 0 : .009);
  const section = [[-w,-.006],[w,-.006],[w,.043],[w-.018,.071],[-w+.018,.071],[-w,.043]];
  function loop(t) {
    const y = .9+2.394*sin(t), z = 3.42*cos(t);
    const a = Math.atan2(sin(t),.7*cos(t));
    return section.map(([x,h]) => V(x*d,y+d*h*sin(a),z+d*h*cos(a)));
  }
  let p = loop(0);
  const steps = narrow ? 12 : 21;
  sequence(steps,i => {
    const q = loop((i+1)*(narrow ? .965 : 1.425)/steps);
    for (let j=0;j<p.length;j++) {
      const l = (j+1)%p.length;
      flat(k,f,[ink,lead,steel,outside ? ivory : EDGE,steel,lead][j],p[j],q[j],q[l],p[l]);
    }
    p=q;
  });
}
function canopy(k,outside) {
  const base = up(I), r = outside ? 3.46 : 3.376;
  roll(k,base,[[r-.042,.773],[r+.04,.773,steel],[r+.051,.829],[r+.051,.929,ash],
    [r+.019,.967],[r-.041,.967,outside ? gun : STRIP]],outside ? ivory : lead,160);
  const z = .9+2.394*sin(.966), R = 3.42*cos(.966);
  if (outside) {
    roll(k,base,[[R-.099,z+.019],[R+.068,z-.039],[R+.106,z+.025,steel],
      [R-.061,z+.087]],ash,144);
    roll(k,base,[[.359,3.257],[.588,3.219,steel],[.614,3.277,ash],[.542,3.36],[.435,3.36,gun],
      [.359,3.287]],ivory,72);
  } else {
    roll(k,base,[[R-.118,z-.065],[R+.054,z-.115],[R+.078,z-.045,steel],
      [R-.088,z+.022]],lead,144);
    roll(k,base,[[.368,3.151],[.567,3.151,steel],[.588,3.231],[.368,3.277]],EDGE,72);
  }
  around(8,a => {
    const f = M(I,0,0,0,a+bayAngle);
    rafter(k,f,outside,false);
    rafter(k,M(I,0,0,0,a+H-bayAngle),outside,true);
    const m = M(f,0,.893,outside ? 3.491 : 3.334,outside ? 0 : PI);
    cover(k,m,0,0,.053,.281,.313,.084,outside ? lead : STRIP);
    for (const s of signs) bolt(k,m,.084*s,0,.053,.022);
    const h = M(f,0,z,R,0,-1.119);
    cover(k,M(h,0,0,outside ? .066 : -.061,outside ? 0 : PI),0,0,.049,.218,.204,.074,outside ? TEAM : steel);
  });
}
export function domeOut(k) {
  canopy(k,true);
  const base = up(I);
  roll(k,base,[[1.46,-2.323],[3.254,-2.323,steel],[3.469,-2.194],[3.488,-2.137,ivory],
    [3.488,-2.027,ash],[3.447,-1.979],[3.401,-1.979],[3.401,-2.18],[1.46,-2.18]],lead,160);
  band(k,base,3.472,3.505,-2.141,-2.107,seal,160);
  around(4,a => {
    const g = M(I,0,0,0,a+H/2);
    const t = H/2-bayAngle;
    band(k,spin(base,-a-H/2-H),3.369,3.482,-2.107,-1.507,gun,160,-t,t);
    for (const s of signs) {
      const m = M(g,0,0,0,s*t);
      const h = M(m,0,-.565,3.462);
      cover(k,h,0,0,.071,.224,2.978,.131,ash);
      line(k,M(h,0,0,.114,0,0,H),2.749,.038,s<0 ? bronze : steel,3);
      for (const y of [-1.794,.564]) {
        cover(k,h,0,y+.565,.168,.247,.153,.151,TEAM);
        bolt(k,h,0,y+.565,.168);
      }
    }
    const p = M(g,0,-1.806,3.443);
    louvre(k,p,.894,.43,7);
    grip(k,M(g,0,.87,3.481),.721,safety,.122);
    grapple(k,M(g,0,-1.47,3.447));
    // Receiver horns point up and out through the eave.
    const antenna = M(g,0,.931,3.532,0,.326);
    roll(k,up(antenna),[[0,-.091],[.156,-.091],[.132,.136],[.064,.217],[.04,.531],[.031,.54],[.021,.891],[0,.917]],steel,24);
    for (const y of [.264,.334,.404]) C(k,antenna,0,y,0,.112,.024,bronze);
  });
  around(24,a => {
    const f = M(face(base,a,3.013,-2.323),0,0,0,PI);
    bolt(k,f,0,0,0,.031);
    mark(k,f,.731,0,.009,1.228,.021,gun);
  });
}
export function domeIn(k) {
  canopy(k,false);
  const base = up(I);
  // Azimuth graduations and lock dogs around the zenith sight.
  const sight = M(base,0,0,3.151,PI);
  around(48,(a,i) => {
    const m = face(sight,a,.455);
    if (i%6) mark(k,m,0,0,.009,i%3 ? .062 : .113,.01,silver);
    else {
      cover(k,m,0,0,.047,.137,.109,.068,ash);
      bolt(k,m,0,0,.047,.016);
    }
  });
  // Thin removable floor petals sit on the deck supplied by the room.
  around(16,(a,i) => {
    const g = spin(base,a);
    band(k,g,1.507,3.341,-2.136,-2.089,BOARD,160,-.191,.191);
    for (const r of [1.681,3.101]) {
      const m = face(g,0,r,-2.089);
      lock(k,m,0,0,0,i*.53);
      if (r>2) for (const s of signs) mark(k,m,0,.239*s,.009,.112,.031,gun);
    }
  });
  for (const r of [1.426,2.909,3.245]) band(k,base,r,r+.061,-2.157,-2.08,r<2 ? safety : steel,160);
  around(4,a => {
    const g = M(I,0,0,0,a+H/2);
    for (const s of signs) {
      const f = M(g,0,0,0,s*(H/2-bayAngle));
      const m = M(f,0,-.571,3.392,PI);
      cover(k,m,0,0,.082,.186,2.997,.113,EDGE);
      harness(k,M(m,0,0,.079,0,0,H),2.829,[seal,gold,aqua],4);
      for (const t of signs) cover(k,m,0,t*1.202,.144,.208,.214,.143,STRIP);
    }
    const m = M(g,0,-1.796,3.382,PI);
    cover(k,m,0,0,.083,1.193,.567,.156,STRIP);
    louvre(k,M(m,0,0,.082),.807,.341,7);
    for (const s of signs) {
      bolt(k,m,.527*s,0,.083,.026);
      rod(k,m,[s*.422,.17,.036],[s*.422,.725,.161],.024,silver);
    }
    grip(k,M(m,0,.724,.157),.851,safety,.065);
    grip(k,M(g,0,.183,3.368,PI,0,H),1.142);
    rail(k,M(spin(base,a+H/2),1.662,0,-2.085,0,0,H),.812,steel,.072);
    const h = M(g,0,.809,3.333,PI);
    cover(k,h,0,0,.047,.922,.292,.138,FIELD);
    label(k,m,0,-.217,.083,.28);
  });
  illuminate(k,'domeIn');
}
export function domePortal(k) {
  const f = hub;
  // The door cuts a curved sector out of the drum. Cut the web right
  // through to the sill so the two lower jambs never cross the walkway.
  bulk(k,f,3.913,-1.42,1.81,1.721,2.881,3.013,lead,true);
  for (const s of signs) {
    const g = M(f,s*1.928,.084,2.912);
    pad(k,g,0,0,0,.145,3.004,.253,steel,.052);
    cover(k,M(g,0,0,-.096,PI),0,0,.086,.155,2.846,.116,EDGE);
  }
  roll(k,f,[[1.721,2.814,ash],[1.801,2.814,EDGE],[1.876,2.849],[1.911,2.955,ivory],[1.911,3.405,steel],
    [1.954,3.466],[1.954,3.58],[1.721,3.58,lead],[1.721,3.186,ash],[1.726,3.144,seal],[1.726,2.907]],gun,144,0,TAU,1.42);
  around(40,(a,i) => {
    if (sin(a)<-.711) return;
    const g = M(face(f,a,1.794,2.826),0,0,0,PI);
    bolt(k,g,0,0,0,.023);
    if (i%4===0) {
      cover(k,inward(f,a,1.731,3.185),0,0,.009,.489,.108,.023,silver);
      const h = M(face(f,a,1.917,3.179),0,0,0,H);
      cover(k,h,0,0,.036,.462,.153,.076,lead);
      for (const s of signs) bolt(k,h,s*.15,0,.036);
    }
  });
  for (const s of signs) {
    const h = M(f,s*1.635,1.357,2.887,PI);
    cover(k,h,0,0,.066,.551,.449,.079,FIELD);
    louvre(k,M(h,0,0,.062),.453,.322,6);
    label(k,h,0,-.19,.067,.201);
  }
  for(let i=-3;i<=3;i++)grip(k,M(spin(f,i*.547),0,1.828,2.822,PI),.76);
  illuminate(k,'domePortal');
}

// Non-habitable links. A torsion tube inside a triangular Warren truss,
// with the service umbilical protected inside the top chord.
export function strut(k) {
  roll(k,I,[[0,-1.47],[.16,-1.47],[.16,-.25,steel],[.209,-.19],[.209,.19,lead],[.16,.25],[.16,1.47],[0,1.47]],gun,32);
  band(k,I,.2,.222,-.097,.097,TEAM,32);
  for (const s of signs) {
    const m = M(I,0,0,0,s<0 ? PI : 0);
    pad(k,m,0,0,1.445,1.16,1.16,.15,lead,.149);
    pad(k,m,0,0,1.379,1.04,1.04,.117,ash,.11);
    around(4,a => bolt(k,M(face(m,a,.581,1.329),0,0,0,PI),0,0,0,.033),.5);
    band(k,m,.144,.303,1.227,1.372,steel,28);
  }
  around(3,(a,i) => {
    const g = spin(I,a+H);
    rod(k,g,[.461,0,-1.371],[.461,0,1.371],.072,ash);
    for (let j=0;j<=4;j++) {
      const z = (j-2)*.625;
      C(k,M(g,.461,0,z,0,H),0,0,0,.094,.133,steel);
      if (j===4) continue;
      const p = [.461,0,z], q = [-.231,.399,z+.625];
      if (j%2) { p[2]+=.625; q[2]-=.625; }
      rod(k,g,p,q,.039,i ? ivory : gold);
    }
    const h = M(g,.293,0,0,H);
    for(const s of signs)grip(k,M(g,.508,0,s*.627,H),.974,safety,.047);
    grapple(k,M(g,.497,0,0,H));
    if (i===0) harness(k,h,2.652,[safety,seal,aqua],3);
    else rod(k,h,[-1.339,0,0],[1.339,0,0],.044,bronze);
    for (const z of [-1.158,1.158]) rod(k,g,[.214,0,z],[.46,0,z],.05,steel);
  });
}
export function post(k) {
  for (const x of signs) for (const z of signs) {
    const f = M(I,x*3,0,z*3);
    C(k,f,0,0,0,.164,1.747,silver,0,26);
    C(k,f,0,0,0,.223,.638,lead,0,27);
    C(k,f,0,0,0,.238,.139,TEAM,0,28);
    for (const s of signs) {
      const g = M(f,0,0,0,0,s<0 ? PI : 0);
      roll(k,up(g),[[0,.512],[.158,.512],[.219,.512],[.239,.567],[.239,.708],[.336,.791],[.336,.92],[0,.92]],steel,28);
      for (const y of [.309,.612,.82]) C(k,g,0,y,0,y>.8 ? .358 : .25,.047,y===.612 ? seal : ash);
      for (const d of [[-.611*x,.847,0],[0,.847,-.611*z*s]]) {
        rod(k,g,[0,.15,0],d,.061,ivory);
        C(k,g,...d,.111,.139,gun);
      }
    }
  }
}

function pump(k,f) {
  // Turbine, compressor casing and spiral discharge.
  const g = M(f,0,-.454,1.064,0,0,-H);
  roll(k,up(g),[[0,-.361],[.132,-.361],[.161,-.214],[.234,-.201],[.253,-.104],[.248,.17],[.136,.247],[.103,.376],[0,.376]],steel,36);
  for (const y of [-.208,-.139,.093,.162]) C(k,g,0,y,0,.269,.032,y<0 ? bronze : gun,0,36);
  const a = M(f,.21,-.467,1.061,H);
  T(k,a,.23,.069,ash,0,36);
  around(10,t => bolt(k,face(a,t,.164,.049),0,0,0,.016));
  k.pipe([[.195,-.467,1.297],[.214,-.68,1.292],[.305,-.842,1.176],[.377,-.928,.823],[.246,-.94,.571]].map(v=>M(f,...v)),.065,bronze,0,14);
  for (const s of signs) {
    const h = M(f,s*.329,-.279,1.065);
    cover(k,h,0,0,.121,.092,.424,.198,lead);
    bolt(k,h,0,-.162,.121,.019);
  }
}
export function drive(k) {
  const base = up(I);
  // Ceramic heat shield and the stationary half of the gimbal.
  roll(k,base,[[0,-.189],[1.491,-.189,ash],[1.679,-.124,lead],[1.711,.066],
    [1.627,.131],[0,.131]],gun,128);
  around(12,(a,i) => {
    const f = spin(base,a);
    band(k,f,.791,1.592,-.243,-.14,i%3 ? tile : ash,120,-.253,.253);
    for (const s of signs) bolt(k,M(face(f,s*.167,1.454,-.243),0,0,0,PI),0,0,0,.022);
  });
  turned(k,I,[[.472,-.84],[.494,-.619],[.629,-.526],[.724,-.377],[.736,-.289],[.839,-.231],[.839,-.159]],steel,72);
  for (const y of [-.794,-.739,-.684,-.629]) C(k,I,0,y,0,.54,.026,bronze,0,64);
  for (const s of signs) {
    const m = M(I,0,0,0,s<0 ? PI : 0);
    pump(k,m);
    const h = M(m,1.053,-.526,0,0,0,H);
    C(k,h,0,.245,0,.222,.585,lead,0,36);
    C(k,h,0,0,0,.269,.155,steel,0,36);
    C(k,h,0,-.098,0,.196,.073,TEAM,0,36);
    for (const t of signs) {
      rod(k,m,[1.033,-.551,0],[1.331,-.151,t*.675],.089,ash);
      rod(k,m,[.748,-1.132,t*.316],[1.089,-.653,t*.457],.042,silver);
      rod(k,m,[1.059,-.696,t*.439],[1.379,-.167,t*.571],.091,gun);
      C(k,m,1.357,-.236,t*.565,.134,.132,steel);
    }
  }
  // Regeneratively cooled bell. Profile continues back through the
  // inside to the injector face, including the dark rolled mouth.
  roll(k,base,[[1.118,-1.93],[1.221,-1.93,steel],[1.242,-1.887],[1.223,-1.838,lead],
    [1.191,-1.813],[1.12,-1.627],[1.013,-1.431],[.876,-1.243],[.706,-1.065],
    [.571,-.934,bronze],[.514,-.824],[.514,-.763],[0,-.763],[0,-.845,bronze],
    [.415,-.845,ink],[.46,-.935],[.632,-1.123],[.817,-1.348],[.97,-1.59],[1.065,-1.811]],gun,128);
  for (const [y,r] of [[-1.773,1.187],[-1.44,1.032],[-1.161,.816],[-.994,.643]]) {
    roll(k,base,[[r-.06,y-.032],[r+.033,y-.032,bronze],[r+.033,y+.032],[r-.06,y+.032]],steel,112);
  }
  around(40,(a,i) => {
    const m = M(I,0,0,0,a);
    const rows = [[1.207,-1.831],[1.133,-1.627],[1.024,-1.431],[.891,-1.243],[.719,-1.065],[.57,-.932]];
    for (let j=1;j<rows.length;j++) {
      const [r,y] = rows[j-1], [R,Y] = rows[j];
      flat(k,m,i%5 ? steel : bronze,V(-.014,y,r),V(.014,y,r),V(.014,Y,R),V(-.014,Y,R));
    }
  });
}
export function solarHub(k) {
  // Two wing bearings and two longitudinal bus couplers share one
  // oil-filled rotary joint. The wing animation pivots about X.
  roll(k,I,[[0,-1.336],[.551,-1.336,ash],[.796,-1.131],[.796,-.746,steel],
    [.858,-.684],[.858,.684,ash],[.796,.746],[.796,1.131,ivory],[.552,1.336],[0,1.336]],lead,72);
  for (const s of signs) {
    const m = M(I,0,0,0,s<0 ? PI : 0);
    band(k,m,.786,.838,.897,1.047,TEAM,72);
    around(16,a => {
      const g = M(face(m,a,.82,.872),0,0,0,H);
      bolt(k,g,0,0,0,.022);
    });
  }
  around(4,(a,i) => {
    const g = M(I,0,0,0,a);
    roll(k,g,[[0,.467],[.229,.467],[.229,2.884,steel],[.353,3.051],[.353,3.427,ash],
      [.294,3.5],[0,3.5]],gun,36);
    band(k,g,.347,.381,3.128,3.251,TEAM,32);
    if (!(i%2))grapple(k,M(g,0,.224,1.572,0,-H));
    grip(k,M(g,0,-.214,2.09,0,H,H),1.336);
    if (i%2) {
      roll(k,g,[[.215,.689],[.542,.689,ash],[.542,1.071,steel],[.478,1.272],[.215,1.272]],lead,48);
      around(16,t => bolt(k,face(g,t,.396,1.272),0,0,0,.024));
    }
    for (const s of signs) {
      rod(k,g,[s*.423,.457,.641],[s*.139,.125,2.801],.058,steel);
      rod(k,g,[s*.351,-.395,.708],[s*.146,-.113,2.536],.048,ash);
    }
    harness(k,M(g,0,.238,2.081,0,-H,H),1.547,[seal,bronze,aqua],3);
  });
  roll(k,up(I),[[0,.692],[.384,.692],[.384,.899],[.269,1.029],[.198,1.22],[.313,1.346],[.313,1.445],[.213,1.489],[0,1.489]],silver,36);
  lamp(k,up(I,1.576),.313,ice);
}
