// The Cinder Choir: whoever attacks us comes out of its outposts. Where they
// stand follows from the world alone, so that it is the same for everybody
// and at every visit; kept is only which of them are gone.
import { threatOf } from './threat.js';
export const FOE = 'Cinder Choir';
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Worlds with ground to build on; not rocks and splinters.
export const hosts = b => b?.kind === 'rock' && b.type !== 'asteroid' && !b.fragment && !b.swarm && b.R > 2e5;
// The larger the world, the more: up to four.
export const most = R => R < 1.6e6 ? 1 : R < 3.6e6 ? 2 : R < 6.5e6 ? 3 : 4;
export const NAMES = { ground: 'Cinder outpost', space: 'Cinder foundry' };
const known = new Map();
// [{ id, b, space, seed, dir: a unit vector, high: m above the ground (space) }]; none on a peaceful world.
export function outpostsOf(seed, b) {
  if (!hosts(b) || !threatOf(seed, b.name)) return []; const key = `${seed}/${b.name}`; let l = known.get(key); if (l) return l;
  const h = k => hash(`${key}/post/${k}`), n = Math.max(1, most(b.R) - (h('n') < .3 ? 1 : 0)); l = [];
  for (let i = 0; i < n; i++) { const z = 2 * h(i + 'z') - 1, a = 6.28318 * h(i + 'a'), r = Math.sqrt(1 - z * z), space = i > 0 && h(i + 's') < (i === 1 ? .7 : .35); l.push({ id: `${b.name}#${i}`, i, b: b.name, space, seed: h(i + 'm') * 2 ** 31 | 0, dir: [r * Math.cos(a), space ? z * .5 : z, r * Math.sin(a)], high: 9e4 + 1.4e5 * h(i + 'h') }); }
  for (const e of l) { const s = Math.hypot(...e.dir); e.dir = e.dir.map(x => x / s); } if (known.size > 4000) known.clear(); known.set(key, l); return l;
}
// The flattest dry place near where it should stand: { dir, h } or null (a world of water). hf: height of the ground.
export function siteOf(e, hf, R, sea) {
  let best = null; const h = k => hash(`${e.id}/${e.seed}/${k}`);
  for (let k = 0; k < 140; k++) {
    const wide = Math.min(1, .02 + k * .006), v = e.dir.map((x, i) => x + (h(k + 'xyz'[i]) - .5) * 2 * wide), l = Math.hypot(...v), d = v.map(x => x / l), h0 = hf(d[0], d[1], d[2]); if (sea && h0 < 4) continue;
    const ax = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = cross(d, ax), w = cross(d, u); let lo = h0, hi = h0, sum = h0;
    for (let q = 0; q < 8; q++) { const a = q * .7854, r = (q & 1 ? 66 : 38) / R, x = d.map((c, i) => c + (u[i] * Math.cos(a) + w[i] * Math.sin(a)) * r), y = hf(...x.map(c => c / Math.hypot(...x))); lo = Math.min(lo, y); hi = Math.max(hi, y); sum += y; }
    if (sea && lo < 2) continue; if (!best || hi - lo < best.rough) best = { dir: d, h: sum / 9, lo, rough: hi - lo }; if (best.rough < 5 && k > 12) break;
  }
  return best;
}
function cross(a, b) { const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c); return c.map(x => x / l); }
// Which are gone. Known by name: { 'Ash II#0': when (earth time, s) }.
export class Posts {
  constructor() { this.gone = {}; this.version = 0; }
  load(o) { this.gone = clean(o); this.version++; }
  save() { return { ...this.gone }; }
  dead(id) { return this.gone[id] !== undefined; }
  fall(id, t = 0) { if (this.dead(id)) return false; this.gone[id] = Math.round(t) || 0; this.version++; return true; }
  // { all, left, free }: free only where there was something to free it from.
  of(seed, b) { const l = outpostsOf(seed, b), left = l.filter(e => !this.dead(e.id)).length; return { all: l.length, left, free: l.length > 0 && !left }; }
}
export function clean(o) { const r = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o).slice(0, 5000)) if (typeof k === 'string' && k.length < 80 && /#[0-3]$/.test(k) && Number.isFinite(v)) r[k] = v; return r; }
// How much of one a direct hit takes away: the ship's missiles are made for this.
export const HEAVY = { missile: .56, splitter: 1.5 };
export const HEAVY_R = { missile: 230, splitter: 420 };
// A burst at the distance d from its middle, its outermost wall at r.
export const heavyAt = (kind, d, r) => { const q = Math.max(0, d - r * .8) / (HEAVY_R[kind] || 230); return q >= 1 ? 0 : (HEAVY[kind] || .56) * (1 - q) ** .7; };
// The ship's missiles and how long each takes to be made again (s).
export const RELOAD = { missile: 30, splitter: 120 };
