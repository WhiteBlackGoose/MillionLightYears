// Hostile and neutral craft and ground defences. Turret origin is at grade.
//
// buildBot(kind) -> {
//   root: THREE.Group,         nose (and guns) along +Z, up +Y, metres, centred
//   radius: number,            bounding sphere (m)
//   muzzles: THREE.Vector3[],  gun muzzles, in root space (or in barrel space when barrel is given)
//   engines: {p: Vector3, r}[] nozzles pointing -Z, root space
//   head?: Object3D            turret yaw mount (rotates about its local +Y)
//   barrel?: Object3D          gun pitch mount (rotates about its local +X), child of head
//   update(t, s)               s: {thrust 0..1, boost 0..1, damage 0..1, alert 0..1}
// }
import * as T from 'three';

export const KINDS = ['dart', 'wasp', 'manta', 'brute', 'hauler', 'turret', 'hover', 'mite', 'lancer', 'crab'];

const sides = [-1, 1], tau = 2 * Math.PI;
const black = 0x121921, rubber = 0x252b34, iron = 0x424957, steel = 0x83909c;
const silver = 0xc3cdd0, ivory = 0xe9e9de, gold = 0xffb530, glass = 0x174257;
const red = 0xff2314, ice = 0x60deff, amber = 0xff8a13;
const paint = new T.MeshStandardMaterial({ vertexColors: true, metalness: .36, roughness: .46 });
const lamps = new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(3, 3, 3) });
const cache = new Map();

// Write straight into one indexed batch per rigid part and finish. Faces have
// their own vertices for hard chines and flat shading, even on adjacent panels.
class Batch {
  positions = [];
  colors = [];
  indices = [];
  tint = new T.Color();

  face(c, points) {
    const start = this.positions.length / 3;
    const { r, g, b } = this.tint.setHex(c);
    for (const p of points) {
      this.positions.push(...p);
      this.colors.push(r, g, b);
    }
    for (let i = 2; i < points.length; i++) this.indices.push(start, start + i - 1, start + i);
  }

  join(c, a, b) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length;
      this.face(c, [a[i], a[j], b[j], b[i]]);
    }
  }

  solid(c, rings) {
    for (let i = 1; i < rings.length; i++) this.join(c, rings[i - 1], rings[i]);
    this.face(c, rings[0].reverse());
    this.face(c, rings.at(-1));
  }

  box(c, x, y, z, w, h, l) {
    const a = x - w / 2, b = x + w / 2, d = y - h / 2, e = y + h / 2;
    this.solid(c, [z - l / 2, z + l / 2].map(k => [[a,d,k], [b,d,k], [b,e,k], [a,e,k]]));
  }

  // Transverse sections ordered stern to bow: z, half-width, half-height,
  // centre y, centre x, fraction cut off each corner.
  shell(c, ...sections) {
    this.solid(c, sections.map(([z, w, h, y = 0, x = 0, cut = .38]) => {
      const a = w * (1 - cut), b = h * (1 - cut);
      return [[-a,-h], [a,-h], [w,-b], [w,b], [a,h], [-a,h], [-w,b], [-w,-b]]
        .map(([u,v]) => [x + u, y + v, z]);
    }));
  }

  // Spanwise sections: distance from keel, trailing and leading edges,
  // centre y, half-thickness. Reverse the starboard rings to preserve winding.
  wing(c, side, ...sections) {
    this.solid(c, sections.map(([x, aft, fore, y, h]) => {
      const l = fore - aft;
      const ring = [[aft,0], [aft + .21*l,-h], [fore - .24*l,-h], [fore,0],
        [fore - .24*l,h], [aft + .21*l,h]].map(([z,v]) => [side*x, y+v, z]);
      return side > 0 ? ring.reverse() : ring;
    }));
  }

  // Turn a profile around a local axis. Each stop specifies axial position,
  // radius and the finish of the surface leading to the next stop.
  turn(x, y, z, axis, n, stops) {
    const closed = stops.at(-1)[0] === stops[0][0] && stops.at(-1)[1] === stops[0][1];
    let prev, color;
    for (const [d, r, c] of stops) {
      const ring = [];
      for (let i = 0; i < n; i++) {
        const a = r * Math.cos(tau*i/n), b = r * Math.sin(tau*i/n);
        ring.push(axis === 'y' ? [x+b,y+d,z+a] : axis === 'x' ? [x+d,y+a,z+b] : [x+a,y+b,z+d]);
      }
      if (prev) this.join(color, prev, ring);
      else if (!closed) this.face(c, ring.slice().reverse());
      prev = ring;
      color = c;
    }
    if (!closed) this.face(color, prev);
  }

  drum(c, x, y, z, r, length, axis = 'z', n = 10) {
    this.turn(x, y, z, axis, n, [[-length/2,r,c], [length/2,r,c]]);
  }

  rod(c, a, b, r, n = 6) {
    const dir = new T.Vector3().subVectors(new T.Vector3(...b), new T.Vector3(...a)).normalize();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1), dir);
    const offsets = Array.from({ length: n }, (_, i) =>
      new T.Vector3(r*Math.cos(tau*i/n), r*Math.sin(tau*i/n), 0).applyQuaternion(q));
    this.solid(c, [a,b].map(([x,y,z]) => offsets.map(v => [x+v.x,y+v.y,z+v.z])));
  }

  bake(parent, name, material = paint) {
    if (!this.indices.length) return;
    const geo = new T.BufferGeometry();
    geo.setIndex(this.indices);
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3));
    if (material.vertexColors) geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    if (material.isMeshStandardMaterial) geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }
}

// All dimensions of the exhaust bell are relative to the clear exit radius.
// The port is at the lip, with the luminous throat recessed inside it.
function engine(m, x, y, z, r, band) {
  const { hull, glow } = m;
  hull.turn(x,y,z,'z',16, [
    [0,r,steel], [0,1.14*r,iron], [.34*r,1.12*r,black], [.65*r,1.02*r,band],
    [.76*r,1.21*r,band], [1.1*r,1.21*r,iron], [1.4*r,1.06*r,black],
    [1.4*r,.71*r,black], [.39*r,.78*r,rubber], [0,r]
  ]);
  glow.drum(ivory,x,y,z+.27*r,.86*r,.07*r,'z',16);
  hull.drum(iron,x,y,z+.23*r,.45*r,.06*r,'z',12);
  glow.drum(ivory,x,y,z+.19*r,.33*r,.06*r,'z',12);
  m.engines.push({ p: new T.Vector3(x,y,z), r });
}

// Recoil jacket, exposed bore tube, muzzle brake and dark inset bore.
function gun(m, batch, x, y, from, tip, r, jacket) {
  const l = tip - from;
  batch.turn(x,y,from,'z',10, [
    [0,1.65*r,jacket], [.34*l,1.65*r,steel], [.39*l,1.28*r,black],
    [.43*l,1.28*r,iron], [.43*l,.85*r,iron], [.78*l,.85*r,steel],
    [.81*l,1.2*r,rubber], [.96*l,1.2*r,steel], [l,r,steel], [l,.67*r,black]
  ]);
  batch.drum(steel,x,y,from+.56*l,r,.055*l);
  m.muzzles.push(new T.Vector3(x,y,tip));
}

function beacon(m, x, y, z, r) {
  m.hull.drum(black,x,y,z,r*1.35,r,'y');
  m.flash.drum(amber,x,y+.74*r,z,r,1.3*r,'y');
}

// Dart. A single oversized drive slung between two forward-raked blades.
function dart(m) {
  const { hull: h, lights, flash } = m;
  const oxide = 0x952f24, scarlet = 0xc2462e, burnt = 0x572723;
  m.emission = 0xff581e;
  engine(m,0,0,-7,1.21,burnt);
  h.shell(black, [-5.65,1.4,1.37], [-3,1.84,1.31], [1,1.34,.9], [5.95,.36,.33,-.18]);
  h.shell(oxide, [-5.2,1.46,1.42], [-3.6,1.83,1.46], [-2.7,1.82,1.32]);
  h.shell(burnt, [-2.57,1.84,1.34], [-.75,1.57,1.16]);
  h.shell(scarlet, [-.62,1.53,1.09], [1.1,1.38,.9], [4.67,.62,.49,-.13]);
  h.shell(rubber, [4.6,.65,.52,-.13], [6.36,.27,.25,-.2]);
  h.shell(black, [-1.45,.64,.34,1], [.21,.78,.62,1.12], [3.63,.37,.16,.47]);
  h.shell(0x447185, [-.63,.65,.41,1.24], [.18,.67,.53,1.3], [3.22,.32,.14,.64]);
  h.shell(iron, [-.1,.71,.58,1.25], [.09,.71,.6,1.25]);
  h.box(black,0,1.425,-4.18,1.1,.13,1.86);
  for (let i=0; i<6; i++) h.box(steel,0,1.52,-4.94+i*.3,.94,.055,.12);
  h.shell(iron, [-4.62,.75,.22,-1.34], [-1.62,.71,.24,-1.22], [2.4,.51,.19,-.75]);
  for (let i=0; i<5; i++) h.box(black,0,-1.52+i*.018,-4+i*.44,1,.1,.19);
  for (const s of sides) {
    // Broken hazard bands follow the chord and dihedral, including underneath.
    const section = x => [x, -5.9+1.23*x, -.94+.85*x, -.72+.17*x, .54-.073*x];
    h.wing(oxide,s,section(1.11),section(2.83));
    h.wing(burnt,s,section(2.83),section(2.88));
    h.wing(oxide,s,section(2.88),section(3.38));
    h.wing(black,s,section(3.38),section(4.14));
    h.wing(gold,s,section(4.14),section(4.46));
    h.wing(black,s,section(4.46),section(4.65));
    h.wing(gold,s,section(4.65),section(4.8));
    h.wing(scarlet,s,section(4.8),section(5.62),[5.99,2.77,4.52,.42,.045]);
    h.shell(rubber, [-4.94,.37,.47,-.28,s*1.72], [-2.1,.48,.54,-.27,s*1.94],
      [2.28,.18,.2,-.26,s*1.29]);
    h.shell(oxide, [-3.9,.35,.29,.12,s*1.8], [-1.2,.39,.39,.11,s*1.78],
      [2.52,.09,.13,-.17,s*1.23]);
    h.shell(burnt, [-3.25,.33,.23,.49,s*1.69], [-1.43,.34,.22,.52,s*1.79]);
    for (let j=0; j<4; j++) h.box(black,s*1.79,.738,-2.62+j*.3,.41,.067,.16);
    h.box(black,s*1.79,.52,-1.413,.51,.33,.059);
    lights.box(red,s*1.79,.52,-1.371,.36,.076,.044);
    h.rod(steel,[s*1.84,-.43,-4.82],[s*2.15,-.43,-3.02],.07);
    h.rod(burnt,[s*1.95,.11,0],[s*1.42,-.07,2.1],.083);
    // Canted stabilisers and hot rails under the wing roots.
    h.wing(black,s,[.96,-5.27,-1.23,.86,.27],[1.94,-5.91,-3.54,2.43,.17]);
    h.wing(scarlet,s,[1.94,-5.91,-3.54,2.43,.17],[2.28,-6.12,-4.34,2.89,.1]);
    flash.box(red,s*2.15,2.78,-5.29,.19,.15,1.02);
    lights.box(red,s*5.58,.27,2.81,.16,.29,.73);
    lights.box(red,s*2.25,-.23,-2.36,.12,.19,1.42);
    h.shell(burnt, [1.03,.31,.39,-.2,s*.98], [4.96,.28,.28,-.18,s*.74]);
    gun(m,h,s*.74,-.18,4.33,7.15,.172,iron);
    h.rod(steel,[s*.79,-.56,2.1],[s*.68,-.46,4.75],.065);
  }
  lights.box(red,0,-.12,6.36,.33,.09,.05);
}

// Wasp. Overlapping ceramic abdomen plates, short lower foreplanes and
// high aft outriggers. All four outboard nacelles are functional drives.
function wasp(m) {
  const { hull: h, lights, flash } = m;
  const blue = 0x426b91, mist = 0x94afc2, navy = 0x233d5b, signal = 0x1762cf;
  m.emission = 0x439fff;
  h.shell(navy, [-10.8,.87,.94,.25], [-3,2,1.87], [4,2.22,1.71], [9.6,1.4,1.13,-.18]);
  for (let i=0; i<5; i++) {
    const z = -10.58 + 2.19*i, w = 1.23 + i*.287, y = .28-.06*i;
    h.shell(i%2 ? mist : ivory, [z,w*.86,w*.83,y], [z+.52,w,w*.94,y], [z+2,w+.07,w*.93,y]);
    h.shell(blue, [z+.69,w+.04,w*.97,y], [z+1.17,w+.09,w*.98,y]);
    lights.box(ice,0,y+.95*w,z+1.57,.46,.085,.19);
  }
  h.shell(blue, [.43,2.41,2.15], [2.3,2.8,2], [6,2.48,1.8,-.1], [9.7,1.52,1.21,-.19]);
  h.shell(ivory, [6.07,2.47,1.82,-.1], [9.66,1.74,1.3,-.17], [10.47,1.28,.9,-.26]);
  h.shell(navy, [2.1,1.51,.64,1.62], [4.9,1.72,.92,1.6], [8.8,1.11,.36,.93]);
  h.shell(0x235473, [3,1.51,.71,1.76], [4.85,1.61,.94,1.7], [8.62,1.06,.37,1.04]);
  h.shell(mist, [4.1,1.65,.99,1.66], [4.32,1.69,1,1.66]);
  h.box(navy,0,2.19,1.66,3.55,.46,.91);
  h.box(silver,0,2.45,1.66,3.34,.17,.77);
  h.box(signal,0,2.68,1.66,3.12,.36,.67);
  h.box(black,0,-.11,10.48,1.97,.46,.08);
  lights.box(ice,0,-.08,10.53,1.53,.14,.06);
  h.drum(iron,0,.25,-10.84,.77,.24);
  h.drum(black,0,.25,-10.99,.58,.13);
  lights.drum(0x298aff,0,.25,-11.08,.32,.11);
  h.box(navy,0,-1.81,4.35,1.57,.58,4.34);
  for (let i=0; i<5; i++) h.box(mist,0,-2.16,2.86+i*.73,1.36,.19,.28);
  for (const s of sides) {
    flash.box(0x1466ff,s*.87,2.74,1.66,1.39,.45,.72);
    lights.box(ice,s*1.46,2.73,1.66,.26,.29,.78);
    for (const aft of [true,false]) {
      const x = aft ? 8.44 : 6.43, y = aft ? 1.77 : -1.43, z = aft ? -4.64 : 3.19;
      const bay = f => [1.55+(x-1.55)*f,z-.93-f*1.13,z+3.99-f*2.46,y*(.32+.68*f),.61-.29*f];
      h.wing(mist,s,bay(0),bay(.39));
      h.wing(ivory,s,bay(.39),bay(.56));
      h.wing(signal,s,bay(.56),bay(.72));
      h.wing(navy,s,bay(.72),bay(1));
      const px = s*x;
      engine(m,px,y,z-4.12,.86,blue);
      h.shell(navy, [z-3.1,1.06,1.04,y,px], [z+.95,1.2,1.18,y,px], [z+2.99,.87,.87,y,px]);
      h.shell(blue, [z-2.86,1.14,1.12,y,px], [z-1.36,1.26,1.28,y,px]);
      h.shell(ivory, [z-1.24,1.23,1.26,y,px], [z+1.29,1.31,1.31,y,px], [z+2.66,1,1,y,px]);
      h.box(signal,px,y+1.265,z+.01,.69,.14,2.38);
      for (let i=0; i<3; i++) {
        h.box(navy,px,y+1.21+i*.027,z-2.39+i*.31,1.23,.14,.17);
        h.box(ivory,px,y+1.35,z+.29+i*.28,.51,.055,.13);
      }
      h.drum(steel,px,y,z-2.77,1.18,.19,'z',12);
      h.box(blue,px+s*1.23,y,z,.17,.88,2.37);
      lights.box(0x298aff,px+s*1.33,y,z,.09,.26,2.12);
      h.drum(black,px,y,z+2.96,.79,.22);
      lights.drum(0x257aff,px,y,z+3.1,.59,.14);
      h.drum(iron,px,y,z+3.21,.43,.12);
      if (aft) {
        h.wing(blue,s,[x-.35,z-2.6,z+.74,y+1,.32],[x+.61,z-3.66,z-1.92,y+2.65,.13]);
        flash.box(ice,px+s*.54,y+2.58,z-2.76,.21,.23,.74);
      } else gun(m,h,px,y,z+3.24,9.43,.234,navy);
    }
    h.box(signal,s*1.86,-.61,8.48,.46,.54,1.98);
    h.rod(navy,[s*2.35,.35,5.45],[s*1.73,.19,9.81],.105);
    h.rod(silver,[s*.82,-1.38,8.92],[s*.82,-1.26,11],.076);
  }
}

// Manta. A deep central keel spreads into arched wings with recurved tips.
// Each span station splits at the same chord fractions to carry the stripes
// and the illuminated gill slits around the bend.
function manta(m) {
  const { hull: h, lights, flash } = m;
  const slate = 0x46445d, violet = 0x686282, ink = 0x222334, copper = 0xb05d43;
  const plasma = 0x23ffda;
  m.emission = 0x22ffd8;
  h.shell(ink, [-14.7,2.38,1.97], [-9,6.65,3], [3,7.7,2.76],
    [11,5.91,2.12,-.32], [15.8,2.64,.81,-.94]);
  h.shell(slate, [-12,3,2.32,.68], [-3,5.82,3.21,.41], [5,4.99,2.93,.37], [13.35,2.91,1.36,-.16]);
  h.shell(black, [-5,1.43,.67,3], [1,2.14,1.13,3], [8,1.52,.66,1.91]);
  h.shell(0x23505b, [-2.4,1.57,.82,3.3], [1.1,1.87,1.11,3.21], [7,1.42,.51,2.33]);
  h.shell(copper, [.07,2.02,1.18,3.11], [.41,2.03,1.22,3.11]);
  h.shell(iron, [-17,1.29,.8,-.4], [-11,2.21,1.39,-.4]);
  h.shell(ink, [-13.95,.83,.5,1.76], [-8,1.72,.66,2.88], [-5,1.52,.57,3.11]);
  for (let i=0; i<6; i++) {
    h.box(iron,0,2.74+i*.186,-11.62+i*.92,1.78+i*.11,.41,.58);
    lights.box(plasma,0,2.96+i*.186,-11.62+i*.92,1.11,.1,.18);
  }
  engine(m,0,-.39,-18.76,1.43,copper);
  h.box(black,0,-.81,15.77,3.59,.66,.29);
  lights.box(plasma,0,-.74,15.96,2.95,.23,.15);

  const stations = [
    [3,-11,14,0,2.49], [7,-10.9,12,.14,2.31], [11,-8.5,10.6,.72,1.8],
    [14.2,-5.7,9.3,1.13,1.09], [17,-5.8,7.1,1.18,.74],
    [20,-8.5,3.25,.25,.48], [22.2,-12,-2.36,-1.13,.31], [23.67,-14,-9,-2.64,.09]
  ];
  for (const s of sides) {
    for (let i=1; i<stations.length; i++) {
      const a = stations[i-1], b = stations[i];
      const skin = i%2 ? slate : violet;
      const point = ([x,z,end,y,r], f, height) => [s*x,y+height*r,z+f*(end-z)];
      for (const k of sides) {
        let last = 0, height = 0;
        const strip = (c,f,r) => {
          const pts = [point(a,last,height),point(a,f,r),point(b,f,r),point(b,last,height)];
          h.face(c,s===k ? pts : pts.reverse());
          last = f;
          height = r;
        };
        strip(black,.21,k);
        strip(ink,.31,k);
        if (i===3 || i===4) {
          for (let j=0; j<5; j++) {
            const f = .35+j*.072;
            strip(skin,f,k);
            strip(black,f+.056,k);
            const vent = station => [point(station,f+.008,k*1.025),point(station,f+.029,k*1.025)];
            const pts = [...vent(a),...vent(b).reverse()];
            lights.face(plasma,s===k ? pts : pts.reverse());
          }
        }
        strip(skin,.76,k);
        strip(ink,.8,k*.85);
        strip(copper,.84,k*.7);
        strip(ink,1,0);
      }
      if (i===stations.length-1) {
        const cap = [point(b,0,0),point(b,.21,1),point(b,.76,1),point(b,1,0),point(b,.76,-1),point(b,.21,-1)];
        h.face(ink,s>0 ? cap : cap.reverse());
      }
    }
    const x = s*8.46;
    h.shell(ink, [-11.91,1.94,1.83,.07,x], [-5,2.2,2.14,.11,x], [8,1.83,1.78,-.18,x], [12,1.14,1.2,-.31,x]);
    h.shell(slate, [-9.55,2.03,2.06,.36,x], [-2,1.96,2.34,.41,x], [6.9,1.5,1.84,.22,x]);
    for (let i=0; i<4; i++) {
      h.box(black,x,2.55+.04*i,-5.71+i*1.14,2.45,.23,.86);
      lights.box(plasma,x,2.69+.04*i,-5.71+i*1.14,2,.14,.35);
    }
    h.shell(copper, [6.98,1.67,1.96,-.12,x], [8.2,1.57,1.87,-.16,x]);
    h.shell(iron, [8.34,1.52,1.81,-.15,x], [11.77,1.19,1.32,-.27,x]);
    for (let j=0; j<3; j++) h.box(rubber,x,1.69-j*.15,8.56+j*.91,1.57,.27,.39);
    gun(m,h,x,-.29,11.67,18.86,.655,slate);
    for (const k of sides) {
      h.box(steel,x+k*.85,-.29,14.18,.2,.39,4.47);
      lights.box(plasma,x+k*1.1,-.28,12.84,.11,.21,1.62);
    }
    engine(m,x,.1,-13.85,1.52,violet);
    engine(m,s*4.06,0,-14.5,1.68,copper);
    h.shell(ink, [-12.77,2,1.91,0,s*4.06], [-8,2.28,2.38,0,s*4.06]);
    h.wing(ink,s,[2.32,-11,4,2.35,.61],[3.58,-13,-5,4.14,.29],[4.32,-14.16,-10.8,4.72,.1]);
    flash.box(plasma,s*4.22,4.66,-12.86,.28,.29,1.36);
    lights.box(plasma,s*22.2,-1.12,-6.8,.26,.81,3.36);
    h.shell(violet, [7,1.28,1.79,-.56,s*4.45], [12.4,1.56,1.93,-.62,s*4.37],
      [17.12,.47,.54,-1.93,s*3.1]);
    h.shell(copper, [15.28,.97,1.13,-1.34,s*3.54], [15.84,.85,.96,-1.55,s*3.4]);
    for (let i=0; i<5; i++) {
      h.box(iron,s*2.35,-2.62,-6.7+i*2.8,2.9,.85,2.51);
      lights.box(plasma,s*2.35,-3.07,-6.7+i*2.8,1.89,.08,.28);
    }
  }
}

// Brute. The exposed black belt between stacked armour courses carries
// rangefinders. The ram is a continuation of the load-bearing centre spine.
function brute(m) {
  const { hull: h, lights, flash } = m;
  const basalt = 0x383841, ash = 0x696970, plate = 0x535360, wine = 0x742529, vermilion = 0xc13e2d;
  m.emission = 0xff451c;
  h.shell(black, [-39,15.7,9], [-27,18.55,9.7], [5,14.2,7.48], [34,7.29,5.25], [41,6.6,4.89]);
  h.shell(basalt, [-36,11,10], [-22,13,10.38], [21,8.3,6.81], [38,6.3,5.4]);
  for (const s of sides) {
    for (const k of sides) {
      const x = s*8.15, y = k*5.13;
      engine(m,x,y,-45,4.12,wine);
      h.shell(plate, [-40.1,5.87,5.34,y,x], [-36,6.61,5.91,y,x], [-29,6.71,5.89,y,x]);
      for (let j=0; j<4; j++) h.box(iron,x,2*k+y,-39.8+j*2,11.44,.45,.91);
    }
    // Side glacis, widening towards the stern. Separate upper and lower
    // courses leave the narrow horizontal machinery deck visible.
    const width = z => 19.1-.169*(z+29);
    const height = z => 10-.068*(z+29);
    const depth = z => 10.37 - Math.max(0,z+22)*.083;
    const panel = z => [z,2.77,.67,-depth(z),s*3.13];
    for (let i=0; i<8; i++) {
      const a = -36+i*8.33, b = a+7.86, x = width(a), y = height(a);
      const section = (z,k,offset) => [z,width(z)*.31+offset,height(z)*.35+offset,
        k*height(z)*.46,s*width(z)*.715,.29];
      for (const k of sides) {
        h.shell(i===1 || i===6 ? wine : i%2 ? plate : ash,
          section(a,k,-.28),section(a+.71,k,.25),section(b-.65,k,.25),section(b,k,-.16));
        h.shell(basalt, [a+.55,x*.186,y*.16,k*y*.738,s*x*.69],
          [b-1,width(b)*.18,height(b)*.16,k*height(b)*.735,s*width(b)*.69]);
        for (let j=0; j<3; j++) {
          const z = a+2+j*1.51;
          h.box(j===1 ? steel : black,s*width(z)*1.034,k*y*.434,z,.51,2.1,.64);
        }
      }
      h.box(black,s*(x-.77),0,a+3.74,1.56,2,7.87);
      for (let j=0; j<4; j++) h.box(iron,s*x,.02,a+1.23+j*1.61,.87,1.48,.61);
      lights.box(red,s*(x+.48),0,a+3.47,.24,.46,i%2 ? 3.74 : 1.65);
      // Stagger the ventral service hatches along the taper of the keel.
      h.shell(i%3 ? plate : iron,panel(a+.13),panel(b-.16));
      h.box(black,s*3.13,-depth(a+4)-.68,a+4,3.67,.51,3.58);
      for (let j=0; j<3; j++) {
        h.box(j===1 ? steel : ash,s*3.13,-depth(a+4)-.98,a+2.94+j*1.04,3.32,.37,.45);
      }
      lights.box(red,s*1.21,-depth(a+4)-.83,a+4,.26,.4,2.71);
    }

    // Three armoured twin-gun blisters per flank, stepped up towards aft.
    for (let j=0; j<3; j++) {
      const lift = (2-j)*1.8;
      const z = -23+j*19, x = s*(width(z)*.82), y = height(z)*.8+lift;
      h.drum(basalt,x,y-lift/2-.48,z,3.54,1.88+lift,'y',12);
      h.drum(black,x,y+.31,z,3.56,.63,'y',12);
      h.drum(steel,x,y+.94,z,3.23,.57,'y',12);
      h.shell(plate, [z-3,2.28,1.35,y+2,x], [z-1.42,3.23,1.89,y+2,x], [z+2.7,2.57,1.32,y+2,x]);
      h.box(basalt,x,y+3.59,z-.17,3.56,.63,2.67);
      lights.box(red,x,y+2.95,z+2.77,3.76,.29,.18);
      for (const k of sides) gun(m,h,x+k*1.22,y+1.82,z+2.24,z+9.2,.43,iron);
    }
    h.shell(wine, [22,3.28,3.14,0,s*7.66], [29,3.12,3,0,s*7.72], [34,2,2.15,0,s*7.61]);
    gun(m,h,s*7.71,0,33,43.2,1.11,plate);
    h.box(steel,s*8.86,0,37,.67,1.15,6.38);
    flash.box(red,s*18.77,5.22,-31,.87,.82,2.3);
    for (let j=0; j<6; j++) {
      const z = -30+j*8, y = height(z);
      h.box(black,s*4,y+.19,z,4.69,.75,6.53);
      for (let k=0; k<5; k++) h.box(k===0 ? steel : plate,s*4,y+.67,z-2.49+k*1.23,4.31,.53,.74);
    }
  }

  // Tiered conning tower, offset whip arrays and a recessed bridge visor.
  h.shell(plate, [-25,7.14,3.75,10], [-13,6.68,3.56,10], [-5,4.17,1.66,9]);
  h.shell(black, [-23,5.9,1.28,14], [-12,6.44,1.11,13.7]);
  h.shell(ash, [-24,5.21,1.17,15.6], [-17,7.18,1.57,15.57], [-11,6.91,.73,15.31]);
  h.drum(iron,0,17,-18,2.46,.8,'y',12);
  h.drum(basalt,0,17.41,-18,1.95,.43,'y',12);
  h.box(steel,0,17.74,-18,.41,.32,3.22);
  lights.box(red,0,13.93,-11.92,10.76,.57,.29);
  for (const s of sides) {
    lights.box(red,s*6.23,13.97,-15.9,.45,.5,6.94);
    h.box(basalt,s*4.6,17,-20,1.78,2.82,3.82);
    for (let j=0; j<3; j++) h.drum(steel,s*4.63,18,-21+j*1.15,.18,7-j*1.39,'y',6);
    flash.box(red,s*4.63,21.52,-21,.53,.64,.53);
  }
  h.shell(plate, [-7,3.75,1.44,9.4], [19,3.73,1.38,7.34], [33,3,1.47,6]);
  for (let i=0; i<6; i++) h.box(ash,0,10.85-i*.39,-5+i*4.74,5.8,.56,4.31);
  h.shell(black, [28,7.16,6.41], [40,6.78,6], [44,5.42,5.52]);
  for (const k of sides) {
    h.shell(wine, [28,7.36,3.61,k*4.2], [35,7.65,3.45,k*4.11], [42,6.51,2.72,k*3.58]);
    h.shell(ash, [36,7.52,3.32,k*4.47], [41,7.15,3.27,k*4.18], [45,5.12,2.05,k*3.24]);
    h.box(vermilion,0,k*3.27,45.03,1.82,3.91,.14);
    for (const s of sides) {
      h.box(iron,s*3.76,k*3.29,45.07,.59,3.4,.22);
      h.rod(iron,[s*3.76,k*7.82,36.3],[s*3.76,k*5.26,45],.31);
      for (let i=0; i<3; i++) h.box(basalt,s*2.36,k*(2.1+i*.78),45.06,1.36,.3,.2);
    }
  }
  lights.box(red,0,0,44.08,9.36,.74,.31);
}

// Hauler. Five truss bays with four removable freight pallets apiece.
// The tanks and the forward cab sit clear of the cargo handling rails.
function hauler(m) {
  const { hull: h, lights } = m;
  const orange = 0xe87524, buff = 0xd8c9a6, ochre = 0xb88036, grey = 0x777976;
  const cargo = [0xac4936, 0x337880, 0xe6a43e, 0x567594, 0xc3b993, 0x825c50, 0x78966d];
  m.emission = 0x7ad4ff;
  h.shell(iron, [-54,8.5,7.23], [-43,7.47,6.51], [-29,4.47,5.51], [42,4,5.96], [52,6,6]);
  h.box(grey,0,0,-1,4,17.92,84);
  for (const s of sides) {
    h.box(ochre,s*1.41,9.23,-1,1.24,1.39,83);
    h.box(black,s*1.22,-9.12,-1,1.24,1.31,83);
    h.drum(silver,s*1.22,10,-1,.38,81);
    h.box(iron,s*7.3,0,1.5,12,1.33,66);
  }
  for (let i=0; i<5; i++) {
    const z = -23.6+i*12.7;
    for (const s of sides) {
      for (const k of sides) {
        const c = cargo[(i*3+(k+1)+(s+1)*2)%cargo.length], x = s*7.15, y = k*4.77;
        h.box(c,x,y,z,9.31,7.65,11.44);
        // Corrugated sides, corner castings, ID panels and hatch stiffeners.
        for (let j=0; j<8; j++) {
          h.box(c,s*11.91,y,z-4.45+j*1.27,.36,6.77,.56);
          h.box(c,x,k*8.68,z-4.45+j*1.27,8.52,.38,.56);
        }
        for (const end of sides) {
          h.box(grey,x,y,z+end*5.64,9.69,7.98,.5);
          h.box(iron,x,y,z+end*5.93,.36,7.08,.23);
          h.box(silver,s*11.93,k*8.6,z+end*5.45,.68,.77,.91);
        }
        h.box(ivory,s*12.14,y+1.93,z+2.86,.24,1.28,3.83);
        h.box(black,s*12.29,y+1.94,z+3.99,.1,.76,1.01);
        h.box(buff,s*8.77,k*8.91,z-3.51,3.67,.17,1.02);
      }
      h.box(ochre,s*12.55,0,z,1.77,1.39,11.34);
      h.box(black,s*13.4,0,z,.42,.77,9.02);
      lights.box(amber,s*13.66,0,z+3,.22,.46,1.69);
      h.rod(iron,[s*1.6,9.81,z-6],[s*11.85,9.81,z-6],.44);
    }
    h.rod(silver,[-1.42,10.22,z-6],[1.42,10.22,z+6],.29);
  }
  // Spherical propellant tanks with equatorial straps and transfer pipes.
  for (const s of sides) {
    for (const k of sides) {
      const x = s*8.22, y = k*5.7, z = -38.55, r = 5.57;
      const stops = [];
      for (let j=1; j<12; j++) {
        const a = j*Math.PI/12;
        stops.push([-r*Math.cos(a),r*Math.sin(a),j===5 || j===6 ? orange : buff]);
      }
      h.turn(x,y,z,'y',16,stops);
      h.drum(iron,x,y,z,5.64,.55,'y',16);
      h.drum(steel,x,k*11.27,z,1.83,.87,'y');
      h.drum(rubber,x,k*11.88,z,1.23,.54,'y');
      h.rod(ochre,[x,k*12,z],[x,k*12,-48.52],.49);
      h.rod(ochre,[x,k*12,-48.52],[x,k*8.2,-50],.49);
    }
    h.shell(iron, [-53,6.92,7.4,0,s*7.23], [-50,7.41,9,0,s*7.23], [-44,6.54,8.72,0,s*7.23]);
    h.shell(orange, [-51,7.44,9.12,0,s*7.23], [-48,7.61,9.37,0,s*7.23]);
    engine(m,s*7.23,0,-60,5.63,ochre);
    for (let j=0; j<5; j++) h.box(steel,s*14.37,-4+j*2,-49.67,.96,.96,6.48);
    beacon(m,s*11.64,9.16,-48.75,.97);
    // Open frame ahead of the last pallet.
    for (const k of sides) {
      h.rod(orange,[s*12.81,0,33.59],[s*5.26,k*5.67,43.21],.77);
      h.rod(steel,[s*11.71,k*8.42,33.59],[s*5.26,k*5.67,43.21],.53);
    }
  }

  h.shell(ochre, [40,5.82,6.21], [45,8.76,7.38], [55,8.44,6.69], [58,6.88,4.45,-1]);
  h.shell(buff, [43,8.57,3.61,5.4], [51,9.04,4.21,6], [57,7.22,2.4,4.15]);
  h.shell(black, [50,9.21,2.2,6.72], [56,8.31,1.85,5.63], [58,6.47,1.29,5.23]);
  h.shell(ivory, [46,8.88,1.54,9.82], [51,9.73,1.47,9.47], [58.6,7.54,.59,7.16]);
  for (let j=-3; j<=3; j++) {
    h.box(glass,j*1.75,5.26,58.06,1.56,2.12,.13);
    lights.box(ice,j*1.75,5.72,58.15,1.43,.57,.11);
  }
  h.shell(orange, [52,9.02,3.75,-.53], [58.53,7.89,3.36,.1], [60,6.75,2.62,.12]);
  h.box(iron,0,-.64,60,8,.99,.29);
  for (const s of sides) {
    h.box(buff,s*6.67,.27,59.71,1.6,4.03,1.22);
    lights.box(ivory,s*5.07,1.28,60.09,1.25,1.34,.41);
    h.box(black,s*8.72,0,50,1.02,5.72,8.82);
    for (let j=0; j<4; j++) h.box(steel,s*9.34,0,47+j*1.87,.46,4.44,.68);
    beacon(m,s*6.08,11.05,49,.91);
  }
  h.drum(steel,-3.47,13.07,47,.23,5,'y');
  h.box(iron,-3.47,15.51,47,5.14,1.44,.92);
  h.box(grey,1.98,11.31,48.32,4.95,.58,4.13);
  for (let i=0; i<5; i++) h.box(iron,1.98,11.68,46.84+i*.72,3.87,.32,.38);

  // Starboard articulated mining boom, parallel hydraulic actuator and laser.
  h.drum(iron,10,-1.34,45,3.27,5,'x');
  h.rod(orange,[11,-1.34,45],[18.58,-5.56,41],1.67,8);
  h.rod(steel,[11,.39,45],[18.58,-3.68,41],.64);
  h.drum(iron,18.48,-5.41,41,2.73,4.71,'x');
  h.drum(gold,20.84,-5.41,41,1.65,.45,'x');
  h.rod(gold,[18.48,-5.41,41],[18.48,-1.08,53],1.27,8);
  h.rod(steel,[18.48,-6.69,41],[18.48,-2.36,53],.54);
  h.shell(iron, [50,2.31,2.12,-1.72,18.48], [55,1.67,1.78,-1.72,18.48]);
  h.drum(orange,18.48,-1.72,56.21,1.49,3.24);
  h.drum(black,18.48,-1.72,58.8,1.04,2.39);
  for (let i=0; i<4; i++) h.drum(steel,18.48,-1.72,58+i*.54,1.29,.24);
  lights.drum(ice,18.48,-1.72,60.21,.78,.62);
  m.muzzles.push(new T.Vector3(18.48,-1.72,60.52));
}

// The buried skirt is part of the static batch. Both trunnions share the
// head origin so the two recoil jackets pitch together, clear of the optics.
function turret(m) {
  const { hull: base, glow, head, barrel } = m;
  const sand = 0xb0a591, khaki = 0x7d7868, orange = 0xef6429;
  m.emission = red;
  m.headY = 3.96;
  base.turn(0,0,0,'y',16, [
    [-1.5,2.95,iron], [.37,2.95,steel], [.58,2.83,khaki], [1.73,2.32,sand],
    [1.96,2.04,black], [2,1.9,black], [2.41,1.9,steel], [2.54,1.74,iron]
  ]);
  base.drum(black,0,.49,0,2.94,.09,'y',16);
  base.drum(iron,0,1.66,0,2.42,.12,'y',16);
  for (let i=0; i<12; i++) {
    const x = Math.sin(i*tau/12), z = Math.cos(i*tau/12);
    base.rod(i%3 ? sand : orange,[x*2.85,.22,z*2.85],[x*2.23,1.68,z*2.23],.29,6);
    base.drum(iron,x*1.83,1.96,z*1.83,.13,.19,'y',6);
    base.box(steel,x*1.89,2.21,z*1.89,.23,.22,.23);
  }
  for (const s of sides) {
    for (const k of sides) {
      base.shell(iron, [k*2-.48,.47,1.13,-.39,s*2], [k*2+.48,.47,1.13,-.39,s*2]);
      base.drum(steel,s*2,.76,k*2,.27,.15,'y',6);
    }
  }

  head.drum(rubber,0,-1.34,0,1.61,.39,'y',16);
  head.shell(khaki, [-1.91,.86,1.09,-.07], [-1.32,1.13,1.38,-.04],
    [.7,1.09,1.34], [1.54,.87,.94,.06]);
  head.shell(sand, [-1.77,.94,.46,1], [-.57,1.13,.53,1.15], [1.72,.92,.19,1.03]);
  head.drum(iron,0,1.68,-.54,.66,.23,'y',12);
  head.drum(sand,0,1.84,-.54,.57,.13,'y',12);
  head.box(iron,0,1.91,-.54,.57,.06,.12);
  for (let i=0; i<4; i++) head.box(rubber,0,1.514-i*.042,.39+i*.21,.74,.087,.09);
  head.box(black,0,.12,1.52,1.62,1.42,.24);
  head.turn(0,.17,1.6,'z',16,[[0,.67,iron],[.27,.64,steel],[.32,.56,black],[.32,.46,black]]);
  glow.drum(ivory,0,.17,1.93,.44,.07,'z',16);
  head.drum(black,0,.17,1.97,.23,.05,'z',12);
  glow.drum(ivory,0,.17,2,.15,.06,'z',12);
  head.box(orange,0,-.78,1.59,1.02,.16,.13);
  head.drum(iron,0,0,0,.75,3.54,'x',16);

  for (const s of sides) {
    const x = s*1.74;
    head.box(iron,s*.69,.92,1.68,.22,.22,.14);
    head.box(silver,s*.69,.92,1.76,.14,.12,.05);
    head.box(rubber,s*.65,0,-1.92,.52,1.48,.19);
    for (let j=0; j<5; j++) head.box(steel,s*.65,-.52+j*.26,-2.05,.51,.09,.13);
    barrel.shell(iron, [-1.58,.42,.53,0,x], [-.81,.57,.83,0,x], [1.17,.54,.67,0,x]);
    barrel.shell(sand, [-.88,.59,.56,.27,x], [.34,.59,.57,.27,x], [1.47,.47,.42,.16,x]);
    barrel.drum(black,s*2.29,0,0,.71,.18,'x',12);
    barrel.drum(khaki,s*2.43,0,0,.55,.18,'x',12);
    barrel.drum(orange,s*2.54,0,0,.27,.09,'x',8);
    for (let i=0; i<6; i++) {
      const a = i*tau/6;
      barrel.drum(steel,s*2.526,.402*Math.sin(a),.402*Math.cos(a),.055,.055,'x',6);
    }
    barrel.box(khaki,x,.84,-.16,.65,.051,1.16);
    for (let j=0; j<4; j++) barrel.box(black,x,.874,-.57+j*.24,.49,.038,.12);
    barrel.rod(iron,[x+s*.43,-.23,-1.47],[x+s*.48,-.64,.87],.074);
    gun(m,barrel,x,0,1.14,4.52,.265,khaki);
    barrel.box(orange,x,.44,1.88,.48,.12,.41);
    barrel.rod(steel,[x,-.51,1.02],[x,-.16,3.38],.093);
    for (let j=0; j<3; j++) barrel.drum(black,x,0,3.88+j*.14,.33,.06);
  }
}

function hover(m) {
  const { hull: h, glow } = m;
  const shell = 0xb3bab4, safety = 0xf48a22;
  m.emission = 0xff3519;
  h.shell(iron, [-1.04,.29,.26], [-.52,.53,.42], [.58,.56,.38], [1.04,.34,.23,-.04]);
  h.shell(shell, [-.89,.32,.18,.21], [-.26,.49,.28,.29], [.6,.53,.2,.29], [1.02,.39,.09,.22]);
  h.shell(safety, [-.61,.11,.21,.31], [-.26,.11,.26,.33], [.68,.11,.17,.35]);
  h.box(black,0,.01,1.04,.69,.34,.15);
  glow.box(ivory,0,.04,1.124,.51,.088,.034);
  h.drum(black,0,-.36,.51,.26,.28,'y');
  h.shell(iron, [.14,.18,.13,-.5], [.86,.22,.17,-.5]);
  gun(m,h,0,-.5,.75,1.52,.095,shell);
  h.box(black,0,.061,-1.043,.36,.19,.075);
  for (let j=0; j<3; j++) h.box(steel,0,.002+j*.061,-1.091,.29,.027,.039);
  const offset = .985;
  for (const s of sides) {
    const x = s*offset;
    h.box(rubber,s*.263,.54,-.055,.18,.062,.61);
    for (let j=0; j<5; j++) h.box(steel,s*.263,.58,-.296+j*.12,.147,.033,.052);
    h.rod(iron,[s*.29,.04,-.83],[x,.04,-.63],.088);
    h.rod(iron,[s*.3,.03,.69],[x,.03,.49],.088);
    h.turn(x,0,-.07,'y',24,[
      [-.17,.45,iron], [-.17,.54,rubber], [-.11,.59,shell], [.12,.59,shell],
      [.19,.55,safety], [.19,.46,iron], [.14,.43,black], [-.17,.45]
    ]);
    h.drum(rubber,x,0,-.07,.166,.34,'y',12);
    h.drum(steel,x,.183,-.07,.124,.088,'y');
    h.box(black,s*1.54,0,-.07,.13,.24,.46);
    glow.box(ivory,s*1.61,.05,-.07,.04,.067,.34);
    glow.box(ivory,s*.24,.06,-1.05,.11,.1,.047);
    // Fixed motor cradle below the blades.
    for (let i=0; i<3; i++) {
      const a = i*tau/3;
      h.rod(iron,[x,-.14,-.07],[x+.48*Math.sin(a),-.14,-.07+.48*Math.cos(a)],.03);
      h.drum(black,x+.51*Math.sin(a),.191,-.07+.51*Math.cos(a),.041,.018,'y',6);
    }
  }
  const rotor = new Batch();
  for (let i=0; i<7; i++) {
    const a = i*tau/7;
    const point = (r,offset,y) => [r*Math.cos(a)-offset*Math.sin(a),y,r*Math.sin(a)+offset*Math.cos(a)];
    const section = (r,d,w) => [point(r,d-w,.017),point(r,d+w,-.025),
      point(r,d+w,-.005),point(r,d-w,.037)].reverse();
    rotor.solid(steel,[section(.114,0,.042),section(.348,.065,.076)]);
    rotor.solid(gold,[section(.348,.065,.076),section(.39,.081,.065)]);
  }
  const port = rotor.bake(m.root,'port fan'), starboard = port.clone();
  port.position.set(-offset,.03,-.07);
  starboard.name = 'starboard fan';
  starboard.position.set(offset,.03,-.07);
  m.root.add(starboard);
}

// A flying mine the size of a football: comes in swarms and bursts on whom it reaches.
function mite(m) {
  const { hull: h, glow } = m; m.emission = 0xff2a10;
  h.shell(black, [-.3,.12,.12], [-.16,.27,.25], [.16,.29,.26], [.3,.17,.15]);
  h.shell(red, [-.2,.1,.05,.24], [.02,.2,.07,.25], [.2,.1,.04,.22]);
  glow.drum(ivory,0,0,.31,.12,.06,'z',10); glow.box(ivory,0,0,-.31,.14,.05,.03);
  for (let i=0; i<6; i++) { const a = i*tau/6, c = Math.cos(a), s = Math.sin(a); h.rod(steel,[.24*c,.22*s,0],[.52*c,.48*s,-.1],.022,4); h.rod(gold,[.45*c,.42*s,-.075],[.56*c,.52*s,-.115],.026,4); }
  for (const s of sides) { h.drum(iron,s*.36,.03,-.06,.13,.08,'y',10); glow.drum(ivory,s*.36,-.03,-.06,.08,.02,'y',8); }
}

// One very long barrel with an eye: stays far off and takes its time to aim.
function lancer(m) {
  const { hull: h, glow } = m; m.emission = 0xff1840;
  h.shell(black, [-1.3,.2,.2], [-.7,.4,.34], [.35,.34,.3], [.9,.16,.17]);
  h.shell(ivory, [-1.1,.18,.12,.24], [-.5,.36,.17,.28], [.45,.22,.1,.27]);
  gun(m,h,0,0,.7,3.1,.075,iron);
  for (let i=0; i<4; i++) glow.drum(ivory,0,0,1.15+i*.42,.135,.05,'z',12);
  h.drum(iron,0,.42,.3,.13,.62,'z',12); glow.drum(ivory,0,.42,.63,.1,.03,'z',12); h.box(iron,0,.33,.2,.1,.14,.3);
  for (const s of sides) { h.rod(iron,[s*.3,.05,-.5],[s*1.15,.34,-.75],.07); h.turn(s*1.2,.36,-.75,'y',18,[[-.14,.2,iron],[-.14,.36,black],[.1,.38,ivory],[.15,.3,red],[.15,.18,black]]); glow.drum(ivory,s*1.2,.2,-.75,.2,.03,'y',12); h.rod(steel,[s*.18,-.2,-.4],[s*.3,-.75,-.2],.04); }
}

// A walker on four legs, twin guns under a thick shell. Its origin is 1.7 m up.
function crab(m) {
  const { hull: h, glow } = m; m.emission = 0xffa020;
  h.shell(iron, [-1.25,.6,.35], [-.6,1,.5], [.7,.95,.48], [1.3,.5,.3]);
  h.shell(gold, [-1.15,.5,.16,.45], [-.4,.92,.26,.52], [.6,.84,.22,.5], [1.2,.36,.1,.36]);
  h.shell(black, [-.7,.35,.12,.76], [.35,.4,.14,.74]);
  h.box(black,0,.1,1.28,.8,.3,.12); glow.box(ivory,0,.13,1.36,.6,.08,.04);
  for (const s of sides) { h.shell(iron, [-.1,.2,.2,-.38,s*.5], [.9,.22,.22,-.38,s*.5]); gun(m,h,s*.5,-.38,.8,2.1,.11,steel); glow.box(ivory,s*1,.1,0,.05,.08,.7); }
  const leg = new Batch();
  leg.drum(steel,0,0,0,.2,.34,'y',10); leg.rod(iron,[0,0,0],[.95,.62,0],.13); leg.drum(black,.95,.62,0,.18,.3,'z',10); leg.rod(gold,[.3,.28,0],[.78,.6,0],.15); leg.rod(steel,[.95,.62,0],[1.75,-1.45,0],.095); leg.rod(iron,[1.1,.25,0],[1.5,-.8,0],.13); leg.drum(rubber,1.77,-1.58,0,.2,.2,'y',8);
  let first = null, n = 0;
  for (const x of sides) for (const z of sides) { const l = first ? first.clone() : (first = leg.bake(m.root,'leg0')); l.name = 'leg' + n++; l.position.set(x*.72,-.05,z*.7); l.rotation.y = x > 0 ? -z*.62 : Math.PI + z*.62; if (l !== first) m.root.add(l); }
}

const builders = { dart, wasp, manta, brute, hauler, turret, hover, mite, lancer, crab };

// Maximum distance from the *attachment origin*. Include the entire pitch
// arc above the turret bearing. Yaw about the vertical preserves this bound.
function radiusOf(root, barrel) {
  let radius = 0;
  const p = new T.Vector3();
  root.updateMatrixWorld(true);
  root.traverse(obj => {
    if (!obj.isMesh) return;
    const pos = obj.geometry.attributes.position;
    for (let i=0; i<pos.count; i++) {
      p.fromBufferAttribute(pos,i);
      if (obj.parent === barrel) {
        radius = Math.max(radius,Math.hypot(p.x,barrel.parent.position.y+Math.hypot(p.y,p.z)));
      } else {
        radius = Math.max(radius,p.applyMatrix4(obj.matrixWorld).length());
      }
    }
  });
  return radius;
}

function assemble(kind) {
  const root = new T.Group();
  root.name = kind;
  const m = {
    root, muzzles: [], engines: [], hull: new Batch(), glow: new Batch(),
    lights: new Batch(), flash: new Batch(), head: new Batch(), barrel: new Batch()
  };
  builders[kind](m);
  m.hull.bake(root,'hull');
  m.lights.bake(root,'lights',lamps);
  m.flash.bake(root,'strobe',lamps);
  let head, barrel;
  if (m.headY) {
    head = new T.Group();
    head.name = 'head';
    head.position.y = m.headY;
    root.add(head);
    m.head.bake(head,'housing');
    barrel = new T.Group();
    barrel.name = 'barrel';
    head.add(barrel);
    m.barrel.bake(barrel,'guns');
  }
  m.glow.bake(head || root,'glow',new T.MeshStandardMaterial({
    color: 0, emissive: m.emission, emissiveIntensity: 1, roughness: 1
  }));
  const template = { root, radius: radiusOf(root,barrel), engines: m.engines, muzzles: m.muzzles };
  cache.set(kind,template);
  return template;
}

export function buildBot(kind) {
  const model = cache.get(kind) || assemble(kind);
  const root = model.root.clone();
  const head = root.getObjectByName('head'), barrel = head?.getObjectByName('barrel');
  const muzzles = model.muzzles.map(p => p.clone());
  const engines = model.engines.map(({ p, r }) => ({ p: p.clone(), r }));
  const glow = root.getObjectByName('glow');
  const material = glow.material = glow.material.clone();
  const strobe = root.getObjectByName('strobe'), lights = root.getObjectByName('lights');
  const port = root.getObjectByName('port fan'), starboard = root.getObjectByName('starboard fan');

  const legs = [0,1,2,3].map(i => root.getObjectByName('leg' + i)).filter(Boolean), stand = legs.map(l => l.rotation.y);

  function update(t, s) {
    legs.forEach((l, i) => { const a = (s.stride || 0) * 2.1 + (i === 0 || i === 3 ? 0 : Math.PI), d = Math.cos(a) * (s.stride ? 1 : 0), side = i < 2 ? -1 : 1; l.rotation.set(0, stand[i] + side * .26 * Math.sin(a), .22 * Math.max(0, d), 'YXZ'); });
    const { thrust = 0, boost = 0, damage = 0, alert = 0 } = s;
    const phase = t % 1.4;
    const fault = damage > .5 && Math.sin(t*37) + Math.sin(t*71) > 2.35 - damage*2;
    if (lights) lights.visible = !fault;
    if (strobe) strobe.visible = !fault && (phase < .22 || (phase > .35 && phase < .51));
    let power = .36 + 2.8*thrust + 12*boost;
    if (head) power = .32 + alert*(4.8 + 1.6*Math.sin(10*t));
    if (port) {
      port.rotation.y = t*23;
      starboard.rotation.y = -port.rotation.y;
      power = (phase < .16 ? 3 : .94) + alert*3.1;
    }
    if (s.hit > 0) power += 26 * s.hit; // struck: it lights up
    material.emissiveIntensity = fault && !(s.hit > 0) ? .018 : power;
  }

  return { root, radius: model.radius, muzzles, engines, head, barrel, update };
}
