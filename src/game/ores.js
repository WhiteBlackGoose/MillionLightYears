// What lies in the ground, and where. It follows from the world alone, so that everybody finds the same;
// kept is only how much of it has been taken.
import { hash01, faceDir, dirFace } from '../height.js';
// How rich each kind of world is in what (shares), and how many places have anything.
const COMMON = { iron: 5, silicon: 5, copper: 2, carbon: 2 };
export const LODE = {
  terran: { ...COMMON, biomass: 5, titanium: 1 }, ocean: { ...COMMON, biomass: 4 }, desert: { ...COMMON, silicon: 8, copper: 4 }, mesa: { ...COMMON, iron: 8, copper: 4, titanium: 1 }, ice: { ...COMMON, ice: 9, titanium: 2 },
  lava: { ...COMMON, iron: 7, sulfur: 6, titanium: 4, uranium: 1.5 }, toxic: { ...COMMON, sulfur: 8, uranium: 1.5 }, exotic: { ...COMMON, titanium: 3, uranium: 1.5, biomass: 3 }, barren: { ...COMMON, titanium: 4, uranium: 1 }, asteroid: { iron: 7, titanium: 6, copper: 4, ice: 2, uranium: 1.5 },
  crystal: { ...COMMON, silicon: 9, titanium: 3, lumen: .4 }, fungal: { ...COMMON, biomass: 9, carbon: 5 }, salt: { ...COMMON, silicon: 7, sulfur: 2 }, carbon: { ...COMMON, carbon: 10, titanium: 2 }, metal: { iron: 9, titanium: 7, copper: 6, uranium: 2 }, painted: { ...COMMON, copper: 7, sulfur: 3 },
  glow: { ...COMMON, biomass: 5, uranium: 3, lumen: .25 }, sulfur: { ...COMMON, sulfur: 10, uranium: 1 },
};
export const CELL = 24, NEAR = 170; // m: one place a cell at most; how far one looks
const strHash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = h * 31 + s.charCodeAt(i) | 0; return h & 0x7fffffff; };
const seeds = new Map(), seedOf = b => { let s = seeds.get(b); if (s === undefined) { seeds.set(b, s = strHash(b)); if (seeds.size > 500) seeds.delete(seeds.keys().next().value); } return s; };
export function pick(shares, x) { let r = x * Object.values(shares).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(shares)) if ((r -= v) < 0) return k; return Object.keys(shares)[0]; }
export const cells = R => Math.max(2, Math.round(R * Math.PI / 2 / CELL));
// b: { name, type, R }. One place on side f of the world: { id, g, n, loose, size, d: unit vector } or null.
// loose: lies about, one picks it up by hand; otherwise a vein for the cutting laser.
export function lodeAt(b, f, i, j) {
  const n = cells(b.R), S = seedOf(b.name), L = LODE[b.type]; if (!L || i < 0 || j < 0 || i >= n || j >= n) return null; const h = k => hash01(i, j, k, S + f * 7919);
  // Veins gather in some stretches; loose pieces are everywhere.
  const rich = hash01(i >> 3, j >> 3, 91, S + f * 7919) < .35, x = h(1), loose = x < .2, vein = !loose && x < (rich || b.type === 'asteroid' ? .44 : .25); if (!loose && !vein) return null;
  const P = loose ? Object.fromEntries(Object.entries(L).filter(([k]) => !['uranium', 'lumen', 'titanium'].includes(k))) : L, g = pick(Object.keys(P).length ? P : L, h(2)), o = [0, 0, 0]; faceDir(f, -1 + (i + .15 + .7 * h(3)) * 2 / n, -1 + (j + .15 + .7 * h(4)) * 2 / n, o);
  return { id: `${b.name}/${f}:${i}:${j}`, g, n: loose ? 1 + (h(5) * 2 | 0) : 5 + (h(5) * 8 | 0), loose, size: loose ? .35 + h(6) * .2 : 1 + h(6) * .9, turn: h(7) * 6.283, d: o };
}
export function parseId(id) { const m = /^(.{1,60})\/([0-5]):(\d{1,7}):(\d{1,7})$/.exec(id); return m && { b: m[1], f: +m[2], i: +m[3], j: +m[4] }; }
// All within reach of the unit vector u.
export function lodesNear(b, u, reach = NEAR) {
  const n = cells(b.R), [f, x, y] = dirFace(u[0], u[1], u[2]), ci = Math.floor((x + 1) / 2 * n), cj = Math.floor((y + 1) / 2 * n), k = Math.ceil(reach / CELL * 1.3), l = [];
  for (let i = ci - k; i <= ci + k; i++) for (let j = cj - k; j <= cj + k; j++) { const o = lodeAt(b, f, i, j); if (o && Math.hypot(o.d[0] - u[0], o.d[1] - u[1], o.d[2] - u[2]) * b.R <= reach) l.push(o); }
  return l;
}
