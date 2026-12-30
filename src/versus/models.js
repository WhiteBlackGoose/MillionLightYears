// Cell coordinates in metres. The enemy is along +Z. All colours are baked by forge.
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { at, TEAM, PAL } from './forge.js';
import { round } from '../station/kit.js';
import { PARTS } from './parts.js';

const { black, dark, grey, steel, white, cloth, gold, orange, copper, ice, blue, warm, green, red } = PAL;
const sides = [-1, 1], pi = Math.PI, half = pi / 2;

// Flat-shaded sheet metal. Build just the visible facets of thin details and
// turned parts, including the inside walls of bores, with no buried end caps.
function facets(k, m, vertices, color, glow) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.computeVertexNormals();
  k.put(g, m, color, glow);
}

function frame(k, base = at()) {
  const place = (...args) => base.clone().multiply(at(...args));
  function box(x, y, z, w, h, d, color, glow = 0, rx = 0, ry = 0, rz = 0) {
    k.box(place(x, y, z, rx, ry, rz), w, h, d, color, glow);
  }
  // Flush graphics, light strips and grill slots on a +Z face.
  function stripe(x, y, z, w, h, color, glow = 0, roll = 0) {
    const a = w / 2, b = h / 2;
    facets(k, place(x, y, z, 0, 0, roll), [-a,-b,0, a,-b,0, a,b,0, -a,-b,0, a,b,0, -a,b,0], color, glow);
  }
  // Clipped corners in the XY plane. A zero thickness gives just the face.
  function plate(x, y, z, w, h, d, cut, color, glow = 0, edge = color) {
    const a = w / 2, b = h / 2, c = cut;
    const rim = [[-a+c,-b],[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]];
    const v = [], f = d / 2;
    for (let i = 1; i < 7; i++) {
      v.push(...rim[0], f, ...rim[i], f, ...rim[i+1], f);
      if (d) v.push(...rim[0], -f, ...rim[i+1], -f, ...rim[i], -f);
    }
    const m = place(x, y, z);
    if (edge !== color) {
      facets(k, m, v, color, glow);
      v.length = 0;
    }
    if (d) for (let i = 0; i < 8; i++) {
      const p = rim[i], q = rim[(i+1) % 8];
      v.push(...p,-f, ...q,-f, ...q,f, ...p,-f, ...q,f, ...p,f);
    }
    facets(k, m, v, edge, glow);
  }
  // Profile runs from rear to nose around local +Z. Each new [z, radius,
  // colour, glow] paints the band from the preceding point to this one.
  function turn(m, n, start, ...bands) {
    if (n > 6) n = round(Math.max(start[1], ...bands.map(b => b[1])), n);
    const transform = base.clone().multiply(m);
    const loop = (z, r) => Array.from({ length: n }, (_, i) => {
      const a = (2 * i + 1) * pi / n;
      return [r * Math.cos(a), r * Math.sin(a), z];
    });
    let last = loop(...start), radius = start[1];
    for (const [z, r, color, glow = 0] of bands) {
      const next = loop(z, r), v = [];
      for (let i = 0; i < n; i++) {
        const j = (i+1) % n;
        if (radius) v.push(...last[i], ...last[j], ...next[j]);
        if (r) v.push(...last[i], ...next[j], ...next[i]);
      }
      facets(k, transform, v, color, glow);
      last = next;
      radius = r;
    }
  }
  return { box, plate, turn, stripe, place, sub: (...args) => frame(k, place(...args)) };
}

export function panel(k, kind) {
  // Leave the last 11 cm of the cell for the different modules' face fittings.
  const h = kind === 'roof' ? 7 : 4.6;
  const { box, plate, stripe } = frame(k);
  box(0, 0, -.18, 6.98, h - .02, .04, dark);
  plate(0, 0, -.145, 4.32, h - .14, .07, .23, white);
  for (const s of sides) {
    plate(s * 2.82, 0, -.15, 1.22, h - .14, .066, .13, steel);
    for (const u of sides) {
      const y = u * (h / 2 - .28);
      stripe(s * 3.22, y, -.092, .112, .112, dark);
      stripe(s * 1.84, y, -.085, .09, .09, grey);
    }
    for (let i = 0; i < 5; i++) stripe(s * 2.8, h / 2 - .56 - i * .122, -.092, .72, .065, dark);
    stripe(0, s * (h / 2 - .84), -.085, 4.32, .045, grey);
    stripe(s * 2.8, .72 - h / 2, -.092, .64, .19, TEAM);
    stripe(s * 2.8, 1 - h / 2, -.092, .64, .055, dark);
  }
}

function armor(f) {
  const { plate, box } = f;
  plate(0, 0, 0, 6.5, 4.36, 6.36, .55, dark);
  for (const s of sides) {
    const face = f.sub(0, 0, s * 3.16, 0, s < 0 ? pi : 0);
    face.plate(0, 0, .055, 6.86, 4.42, .17, .56, black);
    for (let i = -1; i <= 1; i++) {
      const x = i * 2.18;
      face.plate(x, 0, .193, 2.11, i ? 3.91 : 4.48, .19, .29, i ? grey : steel);
      face.stripe(x, -.92, .32, 2.11, .49, TEAM);
      for (const u of sides) {
        for (const v of sides) face.turn(at(x + u * .73, v * 1.53), 6,
          [.287,.121], [.33,.09,dark], [.33,0,black]);
        face.stripe(x + .86 * u, .34, .32, .078, 1.69, dark);
      }
      for (let j = -1; j <= 1; j++) face.stripe(x + .26*j, 1.14, .32, .13, .33, black, 0, -.4);
    }
    const flank = f.sub(s * 3.22, 0, 0, 0, s * half);
    const deck = f.sub(0, s * 2.14, 0, -s * half);
    for (let i = -1; i <= 1; i++) {
      flank.plate(i * 2.08, 0, .093, 1.97, 3.22, .23, .3, grey);
      flank.stripe(i * 2.08, -.92, .24, 1.97, .49, TEAM);
      deck.plate(0, i * 2.08, .177, 6.14, 1.92, .36, .32, steel);
      for (const u of sides) {
        deck.stripe(2.15 * u, i * 2.08, .39, .58, 1.92, TEAM);
        deck.stripe(2.62 * u, i * 2.08, .39, .16, 1.27, dark);
        for (const v of sides) {
          deck.stripe(1.48*u, i*2.08+.68*v, .39, .15, .15, dark);
          flank.stripe(i*2.08+.66*u, 1.24*v, .24, .135, .135, black);
        }
      }
    }
    for (const u of sides) box(s * 3.07, u * 1.96, 0, .57, .41, 6.3, grey, 0, 0, 0, -s*u*.78);
  }
}

function solar(f) {
  f.turn(at(), 8, [-3.44,0], [-3.44,.52,grey], [-3.1,.69,steel], [3.1,.69,dark],
    [3.4,.51,white], [3.4,.37,TEAM], [3.32,.32,black], [3.32,0,ice,1]);
  for (const z of [-2.64, 0, 2.64]) {
    f.turn(at(0,0,z), 8, [-.23,.66], [-.17,.77,grey], [.17,.77,TEAM], [.23,.66,steel]);
    f.box(0, 0, z, 2, .26, .18, grey);
  }
  for (const s of sides) {
    // Paired arrays cant up from the longitudinal torque tube.
    const wing = f.sub(.8*s, 0, 0, 0, 0, s*.55);
    wing.box(1.47*s, 0, 0, 2.94, .13, 6.48, steel);
    wing.box(1.47*s, -.18, 0, 2.79, .346, .31, TEAM);
    for (const u of sides) {
      const cells = wing.sub(1.47*s, u*.09, 0, -u*half);
      cells.box(0, 0, 0, 2.74, 6.26, .077, blue);
      for (let i = -3; i <= 3; i++) cells.stripe(i*.343, 0, .065, .025, 6.26, ice);
      for (let i = -7; i <= 7; i++) cells.stripe(0, i*.396, .09, 2.74, i%4 ? .026 : .081, i%4 ? dark : steel);
      cells.stripe(1.29*s, 0, .12, .13, 6.26, TEAM);
    }
    for (const z of [-2.64, 0, 2.64]) wing.box(s*.085, 0, z, .24, .46, .43, gold);
  }
}

// All vertical hull overlays are between the shell skin and the cell boundary.
function serviceHatch(wall, t) {
  wall.plate(0, 0, 3.424, 3.88, 2.54, .032, .37, dark);
  wall.plate(0, 0, 3.464, 3.59, 2.26, 0, .3, grey);
  wall.stripe(0, 0, 3.49, .048, 2.26, black);
  for (const s of sides) {
    wall.stripe(s * 1.28, 0, 3.49, .47, 2.26, TEAM);
    wall.stripe(s * .32, 0, 3.49, .12, .57, black);
    wall.stripe(s * .32, .56, 3.49, .22, .083, warm, 1);
  }
  for (let i = 0; i < 4; i++) wall.stripe(-2.78, -.42+i*.27, 3.45, .73, .13, dark, 0, -.28);

  // The roof may be buried in a stack. Repeat the module insignia on the
  // exposed sides and stern so the builder can still identify it.
  const badge = wall.sub(2.81, 0, 3.445);
  badge.plate(0, 0, 0, 1.07, 1.25, 0, .14, dark);
  if (t === 'core' || t === 'shield') {
    badge.turn(at(), t === 'core' ? 10 : 6, [.028,.46], [.028,.27,ice,1]);
  } else if (t === 'mender') {
    badge.stripe(0, 0, .03, .83, .26, green, 1);
    badge.stripe(0, 0, .051, .26, .83, green, 1);
  } else if (t === 'bay') {
    for (const s of sides) for (const y of [-.21,.19]) badge.stripe(.19*s, y, .03, .36, .13, ice, 1, -s*.54);
  } else if (t === 'reactor') {
    for (let i = -2; i <= 2; i++) badge.stripe(0, i*.18, .03, .84-.13*Math.abs(i), .104, orange, 1);
  } else {
    const n = { rail: 1, pulse: 2, missile: 3, flak: 4 }[t];
    for (let i = 0; i < n; i++) badge.stripe((i-(n-1)/2)*.82/n, 0, .03, .54/n, .72, gold, 1);
  }
}

function core(f) {
  for (const s of sides) {
    const deck = f.sub(0, 0, 0, -s*half);
    deck.turn(at(), 16, [2.16,2.88], [2.46,2.74,dark], [2.61,2.52,steel],
      [2.61,2.13,TEAM], [2.58,1.97,black], [2.58,0,dark]);
    deck.turn(at(), 24, [2.55,2], [2.91,2,black], [3.04,1.86,ice,2],
      [3.04,1.57,ice,2], [2.56,1.45,blue]);
    deck.turn(at(), 8, [2.54,1.19], [2.93,1,grey], [3.17,.61,white], [3.17,.44,dark], [3.17,0,TEAM,1]);
    for (let i = 0; i < 8; i++) {
      const clamp = deck.sub(0, 0, 0, 0, 0, i*pi/4);
      clamp.box(0, 2.48, 2.6, .32, .91, .34, grey);
      clamp.stripe(0, 2.52, 2.8, .12, .38, warm, 1);
    }
  }
  f.turn(at(), 24, [3.38,1.94], [3.44,1.94,dark], [3.44,1.62,TEAM],
    [3.47,1.44,ice,2], [3.47,1.21,ice,2], [3.44,0,black]);
  f.plate(0, 0, 3.484, 1.32, 1.32, 0, .34, TEAM, 1);
  for (const s of sides) {
    f.stripe(s*2.37, 0, 3.46, .42, 3.67, TEAM);
    f.stripe(s*2.86, 0, 3.46, .29, 1.46, dark);
  }
}

function reactor(f) {
  // Three heat exchangers with incandescent gaps under their armoured caps.
  for (let i = -1; i <= 1; i++) {
    const x = i * 2.03, z = i ? .77 : -.76;
    f.turn(at(x, 0, z, -half), 10, [2.16,1.09], [2.46,1.02,grey], [2.57,.82,dark],
      [2.91,.82,orange,1], [3.03,.96,black], [3.24,.79,steel], [3.24,.56,TEAM],
      [3.08,.44,dark], [3.08,0,warm,1]);
    for (const s of sides) {
      f.box(x + s*.84, 2.72, z, .16, .64, .36, steel);
      f.box(x + s*.48, 2.34, z-1.42, .19, .28, 1.74, copper);
    }
    f.plate(x, 0, 3.425, 1.85, 3.39, .046, .31, dark);
    for (let j = -3; j <= 3; j++) f.stripe(x, j*.36, 3.48, 1.41, .15, Math.abs(j) < 2 ? orange : copper, 1);
    f.box(x, -2.46, 0, 1.64, .61, 5.23, grey);
    f.box(x, -2.79, 0, 1.69, .25, 1.34, TEAM);
    for (const s of sides) f.box(x+s*.46, -2.8, 0, .2, .18, 4.83, dark);
  }
  f.box(0, 2.36, -2.89, 5.8, .39, .59, TEAM);
}

function shield(f) {
  for (const s of sides) {
    const axis = at(0,0,0,-s*half);
    f.turn(axis, 16, [2.15,2.08], [2.53,2.35,dark], [2.72,2.92,steel],
      [2.87,2.92,TEAM], [2.87,2.62,white], [2.63,2.32,blue], [2.63,0,dark]);
    f.turn(axis, 16, [2.53,1.99], [2.94,1.65,blue], [3.14,1.18,ice,1],
      [3.26,.66,blue], [3.26,0,ice,1]);
    for (let i = 0; i < 6; i++) {
      const rib = f.sub(0,0,0,-s*half,0,i*pi/3);
      rib.box(0, 2.5, 2.74, .24, 1.21, .34, grey);
      rib.stripe(0, 2.57, 2.94, .16, .62, ice, 2);
    }
  }
  for (let i = -1; i <= 1; i++) {
    const m = at(i*2.08, i ? .42 : -.52, 0);
    f.turn(m, 6, [3.38,1.05], [3.44,1.05,dark], [3.44,.87,blue],
      [3.48,.76,ice,1], [3.48,0,TEAM]);
  }
}

function bay(f) {
  f.plate(0, 0, 3.41, 6.36, 3.88, .036, .52, black);
  f.plate(0, .05, 3.451, 5.43, 3.26, 0, .32, blue);
  f.plate(0, -.385, 3.474, 5, 1.94, 0, .23, dark);
  for (let i = 0; i < 4; i++) f.stripe(0, 1.52-i*.23, 3.494, 4.83, .17, steel);
  f.stripe(0, .66, 3.494, 4.91, .1, ice, 2);
  f.stripe(0, -1.57, 3.494, 4.76, .12, ice, 2);
  for (const s of sides) {
    for (let i = 0; i < 4; i++) f.stripe(s*(1.16+i*.29), -.62-i*.18, 3.497, .16, .052, warm, 1);
    f.stripe(s*2.61, -.25, 3.494, .13, 2.06, ice, 2);
    f.stripe(s*2.93, 0, 3.48, .28, 2.92, TEAM);
    for (let i = 0; i < 6; i++) f.stripe(s*(.55+i*.31), -1.81, 3.48, .16, .2, gold, 0, -.43);
    f.box(s*2.57, 2.4, 0, .91, .51, 6.58, dark);
    f.box(s*2.57, 2.65, 0, .69, .24, 5.81, TEAM);
    f.box(s*2.57, -2.37, 0, .61, .44, 6.48, grey);
    for (let i = -3; i <= 3; i++) {
      f.box(s*2.57, 2.78, i*.81, .39, .07, .21, ice, 1);
      f.box(s*2.57, -2.58, i*.81, .37, .08, .17, warm, 1);
    }
    const roof = f.sub(0, 0, 0, -half);
    roof.plate(s*1.03, 0, 2.29, 2, 6.38, .24, .23, grey);
    for (let i = -1; i <= 1; i++) roof.stripe(s*.77, i*1.63, 2.44, 1.36, .33, white, 0, s*.47);
  }
}

function mender(f) {
  f.plate(0, 0, 3.425, 3.82, 3.77, .05, .6, dark);
  for (const surface of [f, f.sub(0,0,0,-half)]) {
    const z = surface === f ? 3.48 : 2.47;
    surface.stripe(0, 0, z, 1, 2.93, green, 1);
    for (const s of sides) surface.stripe(s*.98, 0, z, .96, 1, green, 1);
  }
  f.sub(0,0,0,-half).plate(0, 0, 2.3, 3.4, 4.36, .27, .3, dark);
  for (const s of sides) {
    f.stripe(s*2.6, 0, 3.47, .62, 3.24, TEAM);
    f.box(s*2.36, 2.43, 0, 1.08, .51, 5.81, grey);
    f.box(s*2.36, 2.87, -.61, .52, .48, 3.63, orange, 0, .085);
    f.box(s*2.36, 2.74, 1.91, .81, .56, 1.43, TEAM);
    for (const z of [-2.28, 1.08]) {
      const pivot = at(s*2.36, z < 0 ? 2.94 : 2.65, z, 0, half);
      f.turn(pivot, 8, [-.44,0], [-.44,.34,steel], [.44,.34,black], [.44,0,steel]);
    }
    for (const u of sides) {
      f.box(s*2.36+u*.26, 2.77, 2.93, .17, .28, .81, dark, 0, 0, -.21*u);
      f.box(s*2.36+u*.26, -2.47, 0, .21, .68, 5.8, steel);
    }
    f.box(s*2.36, -2.41, 0, 1.14, .51, 4.39, TEAM);
  }
}

function gunDeck(f, t) {
  for (const s of sides) {
    const x = s*2.59;
    f.plate(x, 0, 3.42, 1.28, 3.53, .05, .26, dark);
    f.stripe(x, -.5, 3.47, 1.02, 1.8, TEAM);
    for (let i = 0; i < 4; i++) f.stripe(x, .62+i*.22, 3.47, .77, .12, steel, 0, -s*.19);
    f.stripe(x, -1.55, 3.47, .71, .1, warm, 2);
    f.box(x, -2.37, 0, .74, .41, 5.85, dark);
    f.box(x, -2.57, 0, .46, .22, 4.92, TEAM);
    for (const z of [-2, 0, 2]) f.box(x, -2.54, z, .81, .38, .26, grey);
    if (t === 'missile') {
      for (let i = 0; i < 3; i++) {
        const pod = at(s*(.55+i*1.03), 2.55, 0);
        f.turn(pod, 6, [-2.84,0], [-2.84,.55,grey], [2.67,.55,i === 1 ? TEAM : grey],
          [2.84,.48,white], [2.84,.36,black], [2.88,0,orange]);
      }
    } else if (t === 'flak') {
      // Raised search array and its two whip antennas.
      f.box(s*1.12, 2.76, 0, 2.17, .87, .49, dark, 0, 0, s*.24);
      const screen = f.sub(s*1.12, 2.76, 0, 0, s*.24);
      screen.stripe(0, 0, .276, 1.94, .68, TEAM);
      for (let i = -3; i <= 3; i++) screen.stripe(i*.25, 0, .3, .11, .57, grey);
      f.box(x, 2.68, 1.87, .12, 1.04, .12, steel);
      f.box(x, 3.2, 1.87, .17, .13, .17, red, 1);
    } else {
      const rail = t === 'rail', a = s*(rail ? .94 : 1.9);
      f.plate(a, 2.5, 0, rail ? 1.23 : 1.84, .71, 6.24, .24, dark);
      f.box(a, 2.85, 0, rail ? .78 : 1.26, .25, 5.6, TEAM);
      if (rail) {
        for (let i = -4; i <= 4; i++) f.box(a, 2.93, i*.58, 1.19, .45, .21, copper);
      } else {
        for (const z of [-1.52, 1.52]) {
          f.turn(at(a,0,z,-half), 10, [2.91,.75], [3.09,.75,black],
            [3.21,.57,white], [3.21,.33,grey], [3.21,0,ice,1]);
        }
      }
    }
  }
  if (t === 'flak') f.turn(at(0,0,0,-half), 12, [2.16,1.64], [2.52,1.36,grey], [2.52,0,black]);
}

export function outside(k, t) {
  const f = frame(k);
  if (t === 'armor') return armor(f);
  if (t === 'solar') return solar(f);
  if (t === 'hall') {
    for (const s of sides) for (const u of sides) {
      f.box(s*2.72, u*2.26, 0, .24, .21, 6.87, grey);
      f.box(s*2.72, u*2.37, 0, .14, .06, 3.77, TEAM);
      f.box(s*2.72, 0, u*3.44, .18, 4.43, .082, grey);
      f.box(u*3.44, 0, s*2.72, .082, 4.43, .24, grey);
    }
    return;
  }
  for (const yaw of [half, pi, -half]) serviceHatch(f.sub(0, 0, 0, 0, yaw), t);
  if (PARTS[t].gun) gunDeck(f, t);
  else ({ core, shield, reactor, bay, mender })[t](f);
}

export function mount(k) {
  const { turn, sub } = frame(k);
  turn(at(), 12, [0,0], [0,1.68,dark], [.26,1.68,dark], [.51,1.36,steel], [.58,1.36,black],
    [.76,1.36,TEAM], [.84,1.19,dark], [1.22,1.03,grey], [1.22,0,black]);
  for (let i = 0; i < 8; i++) {
    const foot = sub(0,0,0,0,0,i*pi/4);
    foot.box(0, 1.415, .34, .34, .35, .47, grey);
    foot.stripe(0, 1.46, .6, .19, .08, warm, 1);
  }
}

function launcher(f) {
  f.plate(0, 0, .45, 2.68, 1.89, 2.91, .27, grey);
  f.plate(0, 0, 1.89, 2.73, 1.94, .32, .25, dark);
  f.plate(0, 0, -.85, 2.78, 2, .41, .32, dark, 0, TEAM);
  for (const s of sides) {
    f.box(s*1.34, 0, .78, .15, .83, 1.26, TEAM);
    f.box(0, s*.96, .53, 1.9, .14, 1.94, steel);
    for (let j = -1; j <= 1; j++) {
      const x = j*.835, y = s*.44;
      f.turn(at(x,y,0), 8, [2.03,.417], [2.16,.417,steel], [2.16,.334,grey],
        [2.08,.31,black], [2.08,.207,black], [2.19,.084,orange], [2.19,0,warm,1]);
      f.sub(x,y,-1.09,0,pi).plate(0,0,0,.68,.67,0,.15,black);
    }
    for (let i = -2; i <= 2; i++) f.box(i*.33, s*1.04, .35, .15, .06, .83, dark);
  }
}

function railgun(f) {
  f.plate(0, 0, -.18, 1.99, 2.08, 2.27, .45, dark);
  f.plate(0, 0, -.8, 2.21, 2.24, .57, .51, dark, 0, TEAM);
  f.turn(at(), 8, [.91,.78], [1.41,.63,grey], [5.93,.36,black], [6.21,.38,grey],
    [6.26,.28,steel], [6.19,.24,dark], [6.19,0,ice,2]);
  for (let j = 0; j < 6; j++) {
    const r = .69 - j*.046;
    f.turn(at(0,0,1.61+j*.68), 8, [-.23,r-.17], [-.16,r+.1,copper],
      [.16,r+.1,gold], [.23,r-.17,copper]);
  }
  for (const s of sides) {
    f.box(s*.66, 0, 3.56, .34, .62, 5.85, steel);
    f.box(s*.84, 0, 3.54, .09, .23, 5.68, dark);
    f.box(s*.9, 0, 3.54, .053, .077, 5.46, ice, 1);
    f.plate(s*.66, 0, 6.07, .61, .87, .74, .13, TEAM);
    f.box(0, s*1.04, .23, .79, .16, 1.17, grey);
    for (let i = -2; i <= 2; i++) f.box(0, s*1.13, .23+i*.18, .57, .055, .09, black);
  }
}

export function head(k, t) {
  const f = frame(k);
  if (t === 'missile') return launcher(f);
  if (t === 'rail') return railgun(f);
  const twin = t === 'pulse';
  f.plate(0, 0, -.26, 2.32, 1.87, 1.98, .37, dark);
  f.plate(0, 0, -.83, 2.47, 2.04, .52, .43, dark, 0, TEAM);
  f.plate(0, 0, .59, 2.19, 1.82, .66, .35, grey);
  for (const s of sides) {
    f.box(s*1.18, 0, .01, .26, 1.08, .95, steel);
    for (let i = -1; i <= 1; i++) f.box(s*1.32, 0, .03+i*.22, .08, .77, .087, black);
    if (twin) {
      f.turn(at(s*.58,0,0), 10, [.86,.51], [1.32,.51,black], [1.47,.43,TEAM],
        [2.49,.43,steel], [2.61,.32,dark], [2.84,.32,ice,1], [2.91,.42,black],
        [3.31,.42,grey], [3.4,.33,steel], [3.4,.24,dark], [3.19,.22,black], [3.19,0,ice,2]);
      for (const u of sides) f.box(s*.58, u*.43, 1.89, .22, .12, 1.1, dark);
    } else {
      for (const u of sides) f.turn(at(s*.49,u*.42,0), 8, [.85,.34], [1.34,.34,dark],
        [1.45,.24,gold], [2.19,.19,steel], [2.24,.25,dark], [2.52,.25,grey],
        [2.6,.19,orange], [2.6,.14,grey], [2.46,.14,black], [2.46,0,black]);
    }
  }
  f.plate(0, .97, .04, .69, .42, .94, .1, steel);
  f.stripe(0, .99, .54, .46, .17, black);
  f.stripe(.09, .99, .57, .19, .1, red, 2);
}

// Furniture uses a 1.8 m square in each corner, with walls behind and to
// the right. The two open edges face the passages.
function lighting(f, tone) {
  for (const s of sides) {
    f.box(s*2.12, 2, 0, .54, .19, 3.27, dark);
    f.box(s*2.12, 1.88, 0, .31, .092, 2.92, tone, 1);
    for (const u of sides) f.box(s*2.12, 1.88, u*1.35, .58, .19, .13, steel);
    for (const x of [2.57, 2.78]) {
      f.turn(at(s*x, 1.97, 0), 6, [-1.77,.079], [1.77,.079,x < 2.7 ? copper : grey]);
    }
    for (const z of [-1.55, 0, 1.55]) f.box(s*2.68, 1.99, z, .47, .21, .11, dark);
  }
}

// A display has a raised bezel, a plot, a telemetry stack and status LEDs.
function display(f, color) {
  f.plate(0, 0, 0, 1.42, .94, .16, .11, grey);
  f.plate(0, 0, .105, 1.31, .83, 0, .064, black);
  f.stripe(-.22, 0, .13, .7, .028, blue, 1);
  f.stripe(-.22, 0, .154, .026, .57, blue, 1);
  f.turn(at(-.22,0,0), 10, [.176,.237], [.176,.204,color,1]);
  f.stripe(-.16, .07, .16, .07, .07, warm, 2);
  for (let i = 0; i < 6; i++) {
    const w = [.33,.24,.31,.15,.28,.19][i];
    f.stripe(.18 + w/2, .26-i*.092, .13, w, .044, i < 2 ? color : steel, 1);
  }
  for (const x of [.39, .475, .56]) f.stripe(x, -.358, .13, .052, .037, x < .5 ? green : gold, 1);
}

function consoleDesk(f, color) {
  f.plate(0, -.54, -.67, 1.59, 3.1, .32, .14, dark);
  f.box(0, .88, -.5, 1.33, .13, .11, TEAM);
  f.plate(0, -1.38, -.504, 1.38, .95, .15, .086, TEAM);
  for (let j = 0; j < 5; j++) f.stripe(0, -1.65+j*.09, -.405, .88, .044, black);
  display(f.sub(0, .25, -.44), color);
  f.box(0, -.62, -.51, 1.66, .18, .77, steel);
  const keys = f.sub(0, -.51, -.43, -1.32);
  keys.box(0, 0, 0, 1.37, .44, .1, black);
  for (let i = 0; i < 4; i++) keys.stripe(-.16, -.13+i*.08, .08, .89, .044, grey);
  for (let i = 0; i < 3; i++) keys.stripe(.36+i*.1, .03, .08, .06, .17, i ? color : orange, 1);
}

function pilotSeat(f) {
  f.turn(at(0,0,.4,-half), 8, [-2.1,.42], [-1.96,.42,grey], [-1.89,.16,black],
    [-1.32,.16,steel], [-1.24,.39,dark]);
  f.plate(0, -1.2, .36, .86, .28, .81, .085, black);
  const back = f.sub(0, -.67, .647, .157);
  back.plate(0, 0, 0, .77, 1.24, .26, .14, grey);
  back.plate(0, .03, -.132, .69, 1.04, .16, .12, dark);
  back.stripe(0, 0, .16, .47, .91, TEAM);
  for (let i = 0; i < 3; i++) back.stripe(0, -.1+i*.11, .19, .26, .054, black);
  f.plate(0, .065, .709, .55, .28, .26, .075, black);
  for (const s of sides) {
    f.box(s*.414, -1.03, .44, .098, .46, .14, steel);
    f.box(s*.414, -.825, .29, .15, .12, .59, dark);
    f.box(s*.414, -.727, .091, .105, .13, .11, orange);
  }
}

function magazine(f, t) {
  const count = { rail: 3, missile: 2, pulse: 3, flak: 5 }[t];
  const r = .69/count;
  f.box(0, -.61, -.59, 1.68, 2.91, .44, dark);
  f.plate(0, -1.63, 0, 1.72, .91, 1.48, .13, grey);
  f.stripe(0, -1.59, .77, 1.46, .34, black);
  for (let i = -3; i <= 3; i++) f.stripe(i*.19, -1.59, .8, .083, .26, gold, 0, -.41);
  for (let i = 0; i < count; i++) {
    const x = (i - (count-1)/2)*1.54/count;
    const c = { rail: steel, missile: white, pulse: blue, flak: gold }[t];
    f.turn(at(x, 0, -.04, -half), 6, [-1.22,r], [-.81,r,copper], [.19,r,c],
      [.36,r,t === 'pulse' ? ice : TEAM,t === 'pulse' ? 1 : 0],
      [t === 'missile' ? .92 : .66,0,t === 'flak' ? copper : steel]);
  }
  for (const s of sides) f.box(s*.754, -.13, -.04, .112, 2.11, .96, grey);
  f.box(0, -.54, .45, 1.7, .17, .14, TEAM);
  f.box(0, .945, -.13, 1.72, .18, .94, grey);
  f.box(0, 1.53, -.13, 1.23, 1.13, .41, dark);
  for (let i = 0; i < 5; i++) f.box(0, 1.13+i*.194, .117, 1.41, .094, .18, copper);
}

function vessel(f, field) {
  const axis = at(0,0,0,-half);
  f.turn(axis, 12, [-2.1,.85], [-1.7,.85,grey], [-1.49,.68,TEAM], [-1.21,.68,dark],
    [-1.02,.39,steel], [1.02,.39,field ? ice : warm,2], [1.21,.68,steel],
    [1.49,.68,dark], [1.7,.85,TEAM], [2.1,.85,grey]);
  if (field) {
    for (let i = -2; i <= 2; i++) {
      const y = i*.43, r = .85 - .048*Math.abs(i);
      f.turn(axis, 10, [y-.11,.47], [y-.11,r,copper], [y+.065,r,blue],
        [y+.115,r-.03,ice,1], [y+.115,.47,steel], [y-.11,.47,black]);
    }
  } else {
    for (let i = 0; i < 6; i++) {
      const brace = f.sub(0,0,0,0,i*pi/3);
      brace.box(0, 0, .624, .18, 3.34, .18, dark);
      brace.box(0, 0, .726, .084, 1.84, .09, orange, 1);
      for (const s of sides) brace.box(0, s*1.16, .64, .29, .38, .26, grey);
    }
    for (const y of [-.57, .57]) f.turn(axis, 12, [y-.066,.38], [y-.066,.6,copper],
      [y+.066,.6,gold], [y+.066,.38,copper]);
  }
}

function hologram(f) {
  const axis = at(0,0,0,-half);
  f.turn(axis, 12, [-2.1,.85], [-1.84,.85,dark], [-1.71,.56,grey], [-1.19,.56,TEAM],
    [-1.07,.79,white], [-.86,.79,black], [-.86,.53,steel], [-.91,.42,blue], [-.91,0,ice,2]);
  f.turn(axis, 10, [1.74,0], [1.74,.44,ice,1], [1.66,.52,dark], [1.66,.76,grey], [2.1,.76,black]);
  // Thin light columns surround a suspended polyhedral star map.
  for (let i = 0; i < 4; i++) {
    const beam = f.sub(0,0,0,0,i*half+.37);
    beam.box(0, .398, .32, .024, 2.66, .024, ice, 1);
  }
  f.turn(at(0,.35,0,-half,.4,.3), 6, [-.62,0], [-.19,.46,blue], [.19,.46,ice,1], [.62,0,blue]);
  for (const s of sides) {
    const orbit = at(0,.35,0,-half+s*.59,.4+s*.13);
    f.turn(orbit, 16, [-.024,.77], [.024,.77,ice,1], [.024,.727,ice,1], [-.024,.727,blue], [-.024,.77,ice,1]);
    f.box(s*.695, .35, -s*.293, .127, .127, .127, gold, 2, 0, .4, .45);
  }
}

function lockers(f) {
  f.box(0, -.57, -.31, 1.72, 3.06, .91, black);
  for (const s of sides) {
    const x = .419*s;
    f.plate(x, -.54, .19, .794, 2.88, .18, .076, steel);
    f.stripe(x, .41, .31, .794, .28, TEAM);
    for (let i = 0; i < 4; i++) f.stripe(x, -1.67+i*.092, .31, .57, .046, dark);
    f.box(x-s*.22, -.57, .31, .13, .46, .11, dark);
    f.box(x-s*.22, -.57, .38, .064, .33, .083, grey);
    f.stripe(x-s*.22, -.21, .31, .091, .064, green, 1);
    f.stripe(x, .67, .31, .36, .083, white);
  }
  f.box(0, 1.1, -.36, 1.35, .28, .57, orange);
  for (const x of [-.43,.43]) f.box(x, 1.1, -.36, .13, .34, .63, dark);
}

function bench(f) {
  f.plate(0, -1.65, -.35, 1.66, .79, .81, .13, steel);
  f.plate(0, -1.37, -.27, 1.79, .29, 1.02, .087, dark);
  for (const s of sides) {
    f.plate(s*.433, -1.184, -.26, .83, .21, .88, .069, cloth);
    f.box(s*.433, -.68, -.683, .83, .858, .24, cloth, 0, -.14);
    f.box(s*.433, -.4, -.602, .762, .155, .27, TEAM, 0, -.14);
    f.stripe(s*.42, -1.77, .12, .64, .29, dark);
    f.stripe(s*.42, -1.72, .15, .36, .065, steel);
  }
  // Hydroponic trough and separate folded leaves above the seat.
  f.plate(0, -.044, -.595, 1.69, .37, .54, .092, TEAM);
  f.box(0, .124, -.595, 1.51, .092, .42, black);
  for (let i = 0; i < 13; i++) {
    const x = (i%3-1)*.42, h = .48 + i*7%5*.11;
    const leaf = at(x, .16, -.56, -half+.18+i%3*.112, i*2.4);
    f.turn(leaf, 4, [0,0], [h*.56,.117,green], [h,0,green]);
  }
}

function hangarRack(f) {
  f.box(0, -.21, -.74, 1.67, 3.69, .24, dark);
  for (const s of sides) {
    f.box(s*.822, -.21, .03, .11, 3.77, 1.41, grey);
    f.stripe(s*.822, -.21, .784, .11, 3.07, TEAM);
    const side = f.sub(s*.906, 0, 0, 0, s*half);
    side.stripe(0, .94, 0, 1.3, .46, TEAM);
    for (let j = 0; j < 5; j++) side.stripe(0, -1.75+j*.119, 0, .92, .063, dark);
  }
  for (let i = 0; i < 3; i++) {
    const shelf = f.sub(0, -1.51+i*1.19, .025);
    shelf.box(0, -.409, 0, 1.59, .15, 1.46, steel);
    shelf.stripe(0, -.409, .79, 1.26, .071, black);
    shelf.stripe(-.46, -.409, .82, .25, .048, green, 1);
    shelf.box(0, -.212, -.11, .39, .31, .53, black);
    shelf.plate(0, 0, 0, .52, .43, 1.11, .14, white);
    shelf.plate(0, .018, .549, .44, .29, .13, .08, black);
    shelf.stripe(0, .027, .646, .24, .09, ice, 2);
    for (const s of sides) {
      shelf.box(s*.409, .01, -.11, .49, .113, .46, TEAM, 0, 0, s*.42);
      shelf.turn(at(s*.562, 0, -.16), 6, [-.36,.174], [.36,.174,dark], [.39,.11,steel], [.39,0,grey]);
    }
  }
}

function workshop(f) {
  f.plate(0, -1.375, 0, 1.72, 1.45, 1.46, .14, grey);
  f.box(0, -.696, 0, 1.81, .16, 1.61, dark);
  for (let j = 0; j < 3; j++) {
    f.stripe(0, -1.04-j*.342, .76, 1.44, .303, j ? dark : TEAM);
    f.box(0, -.975-j*.342, .793, .63, .064, .103, steel);
  }
  f.box(.21, -.512, .33, .62, .198, .56, copper);
  f.box(.21, -.39, .33, .332, .103, .32, grey);
  f.turn(at(-.38,0,-.39,-half), 10, [-.62,.39], [-.44,.39,steel], [-.26,.27,black], [-.26,0,grey]);
  // Shoulder, elbow and wrist share the endpoints of the two links.
  const arm = f.sub(-.38, 0, -.39, 0, .64);
  const joints = [[-.25,0,.239], [.78,-.11,.22], [.41,.94,.171]];
  for (let i = 0; i < joints.length; i++) {
    const [y,z,r] = joints[i];
    arm.turn(at(0,y,z,0,half), 8, [-.245,0], [-.245,r,steel], [.245,r,black], [.245,0,grey]);
    if (i === 0) continue;
    const [py,pz] = joints[i-1];
    const link = arm.sub(0, (py+y)/2, (pz+z)/2, Math.atan2(z-pz,y-py));
    const length = Math.hypot(z-pz,y-py);
    link.box(0, 0, 0, i === 1 ? .327 : .278, length, .32, orange);
    link.box(0, 0, -.17, .16, length-.16, .097, dark);
  }
  arm.box(0, .19, .94, .21, .34, .21, steel);
  for (const s of sides) arm.box(s*.142, -.046, .94, .075, .33, .11, dark, 0, 0, 0, -s*.23);
  arm.box(0, -.073, .94, .061, .201, .061, ice, 2);
}

export function within(k, t) {
  const f = frame(k);
  lighting(f, t === 'hall' || t === 'reactor' ? warm : ice);
  for (let i = 0; i < 4; i++) {
    const corner = f.sub(0,0,0,0,i*half).sub(2.35,0,-2.35);
    if (t === 'hall') (i%2 ? bench : lockers)(corner);
    else if (PARTS[t].gun) {
      if (i%2) magazine(corner, t);
      else {
        consoleDesk(corner, t === 'pulse' ? ice : gold);
        pilotSeat(corner);
      }
    } else if (i%2) {
      consoleDesk(corner, t === 'reactor' ? orange : ice);
      if (t === 'core') pilotSeat(corner);
    } else if (t === 'reactor' || t === 'shield') vessel(corner, t === 'shield');
    else if (t === 'core') hologram(corner);
    else if (t === 'bay') hangarRack(corner);
    else if (t === 'mender') workshop(corner);
  }
}

export function drone(k) {
  const f = frame(k);
  f.plate(0, 0, -.2, .78, .54, 1.36, .18, dark);
  f.plate(0, .075, .384, .64, .49, .85, .119, white);
  f.turn(at(0,.035,0), 10, [.79,.239], [.89,.212,black], [.91,.131,grey],
    [.95,.102,ice,2], [.95,0,ice,1]);
  f.box(0, .29, -.19, .32, .1, 1.06, TEAM);
  for (let i = 0; i < 4; i++) f.box(0, .353, -.56+i*.13, .27, .046, .069, black);
  for (const s of sides) {
    // Swept pylons carry shielded thrusters and underslung cannon.
    f.box(s*.68, 0, -.16, .95, .15, .55, steel, 0, 0, s*.55);
    f.box(s*.66, .072, -.22, .837, .085, .2, dark, 0, 0, s*.55);
    f.turn(at(s*.976, 0, 0), 8, [-.88,0], [-.88,.18,ice,2], [-1.04,.245,blue],
      [-1.04,.286,grey], [-.83,.345,dark], [-.64,.345,TEAM], [-.42,.34,steel],
      [.11,.316,grey], [.25,.19,dark], [.25,0,black]);
    f.box(s*1.04, .336, -.624, .091, .386, .337, grey, 0, -.45, 0, -s*.32);
    f.box(s*.536, -.163, .191, .237, .284, .631, dark);
    f.turn(at(s*.536,-.168,0), 6, [.49,.096], [.94,.096,steel], [1,.124,black],
      [1.161,.124,grey], [1.161,.077,black], [1.12,0,orange,1]);
    f.stripe(s*.976, 0, .28, .21, .044, s < 0 ? red : green, 1);
  }
}

export function rocket(k) {
  const f = frame(k);
  f.turn(at(), 8, [-.99,0], [-.99,.105,warm,2], [-1.1,.151,orange,1], [-1.1,.19,dark],
    [-.73,.19,grey], [-.56,.19,TEAM], [.48,.19,white],
    [.57,.19,gold], [.66,.184,TEAM], [.99,.083,white], [1.1,0,steel]);
  for (let i = 0; i < 4; i++) {
    const fin = f.sub(0,0,0,0,0,pi/4+i*half);
    fin.box(0, .246, -.782, .055, .301, .337, dark, 0, .48);
    fin.box(0, .185, -.04, .033, .035, .83, grey);
  }
}

export function mate(k) {
  const f = frame(k);
  // Pressure suit, load belt and life support pack.
  f.plate(0, .31, 0, .55, .662, .386, .122, white);
  f.plate(0, .002, 0, .497, .243, .334, .091, dark);
  f.box(0, .104, 0, .593, .099, .438, grey);
  f.box(0, .104, .235, .136, .055, .074, black);
  f.plate(0, .364, -.263, .476, .666, .248, .075, grey);
  f.plate(0, .402, -.386, .39, .468, .115, .072, TEAM);
  for (let i = 0; i < 4; i++) f.sub(0,0,0,0,pi).stripe(0, .34+i*.063, .468, .262, .03, dark);
  f.plate(0, .383, .201, .372, .266, .068, .04, TEAM);
  f.stripe(0, .405, .26, .264, .109, black);
  f.stripe(-.041, .407, .283, .127, .043, ice, 1);
  f.stripe(.075, .407, .283, .043, .043, gold, 1);

  // Neck seal, helmet shell and the layered gold visor.
  f.turn(at(0,0,0,-half), 12, [.583,.243], [.669,.243,dark], [.712,.204,steel],
    [.756,.244,white], [.978,.26,white], [1.084,.198,white], [1.146,.092,white], [1.146,0,steel]);
  f.turn(at(0,.909,0), 12, [.071,.221], [.191,.211,black], [.225,.177,dark],
    [.268,.144,gold], [.292,.083,gold], [.292,0,copper]);
  f.stripe(-.05, .947, .316, .078, .021, warm, 1);
  for (const s of sides) {
    f.turn(at(0,.887,0,0,s*half), 8, [.21,.102], [.278,.102,grey], [.278,.073,black], [.278,0,TEAM]);
    f.box(s*.215, .38, .192, .052, .389, .068, dark);
    f.box(s*.245, .44, -.28, .101, .366, .135, white);
    const arm = f.sub(s*.337, .489, 0, 0, 0, s*.116);
    arm.turn(at(0,0,0,-half), 8, [-.637,0], [-.637,.091,black], [-.54,.122,grey],
      [-.349,.109,white], [-.28,.092,dark], [-.137,.115,white], [-.036,.141,white],
      [.077,.141,TEAM], [.14,.089,white], [.14,0,steel]);
    arm.plate(0, -.697, .037, .182, .23, .216, .06, dark);
    arm.box(-s*.089, -.648, .09, .074, .131, .083, grey, 0, -.39);
    const leg = f.sub(s*.144, 0, s*.037);
    leg.turn(at(0,0,0,-half), 8, [-.691,.117], [-.58,.129,grey], [-.434,.128,white],
      [-.339,.116,black], [-.249,.137,white], [-.164,.137,TEAM], [.035,.126,white]);
    leg.plate(0, -.381, .124, .194, .177, .072, .046, grey);
    leg.plate(0, -.722, .046, .218, .194, .341, .045, dark);
    leg.box(0, -.819, .046, .25, .062, .397, black);
    leg.box(0, -.705, .19, .168, .092, .111, steel);
  }
}
