// Turns the parts of a room (rooms.js) into compact arrays for the graphics card, and works out the light (bake.js); in a
// worker, so that nothing stutters.
import { DataUtils, Color, Matrix4 } from 'three';
import { edges, materialOf } from '../station/surface.js';
import * as R from './rooms.js';
import * as SH from './shapes.js';
import * as FR from './frame.js';
import { TEAM } from '../versus/forge.js';
import { ITEM, builder } from './goods.js';
import * as VM from '../versus/models.js';
import { probe, bake } from './bake.js';
import { afar } from './afar.js';
const half = DataUtils.toHalfFloat, OWN = new Color(TEAM), MARKS = [R.FIELD, R.STRIP, R.EDGE, R.BOARD].map(c => new Color(c));
// Warm white glass that glows is a lamp: its colour can be chosen (lights.js).
export const isLamp = (r, g, b, e) => e > .3 && r > .9 && g > .55 && g < .95 && b > .3 && b < .8 && r > g && g > b;
// Floors and ceilings as slabs, where only the light needs them. r: half the hole
const slab = (r, square, up) => k => { const c = up ? R.BOARD : R.FIELD, y = up ? -.05 : .05, m = new Matrix4(); if (!r) { k.box(m, 6.9, .1, 6.9, c, 0, 0, y, 0); return; } for (let i = 0; i < 28; i++) for (let j = 0; j < 28; j++) { const x = (i - 13.5) * .2465, z = (j - 13.5) * .2465; if (square ? Math.max(Math.abs(x), Math.abs(z)) < r : Math.hypot(x, z) < r) continue; k.box(m, .247, .1, .247, c, 0, x, y, z); } };
const door = k => { for (let i = 0; i < 28; i++) for (let j = 0; j < 28; j++) { const x = (i - 13.5) * .125, y = (j - 13.5) * .125; if (Math.hypot(x, y) < 1.74 && y > -1.45) k.box(new Matrix4(), .126, .126, .06, 0xaeb6bf, 0, x, y, 0); } };
export const make = id => { const [n, ...a] = JSON.parse(id); if (n === 'item') return ITEM[a[0]]; if (n === 'builder') return builder; if (n === 'frame') { const f = FR[a[0]] || SH[a[0]]; return a.length > 1 ? f(a[1]) : f; } if (n === 'vi') return k => VM.within(k, a[0]); if (n === 'slab') return slab(...a); if (n === 'door') return door; const f = R[n]; return typeof a[0] === 'undefined' ? f : f(...a); };
const taken = b => ({ p: b.p.take(), n: b.n.take(), c: b.c.take(), k: b.k.take() });
const known = new Map(), parts = id => { let q = known.get(id); if (!q) { const s = R.still(make(id)), t = taken(s.bin); for (let i = 0; i < t.p.length / 3; i++) if (isLamp(t.c[i * 3], t.c[i * 3 + 1], t.c[i * 3 + 2], t.k[i * 4])) { t.c[i * 3] = LAMP.r; t.c[i * 3 + 1] = LAMP.g; t.c[i * 3 + 2] = LAMP.b; } q = probe(t, MARKS5); if (STRONG.test(id)) for (const l of q.lamps) for (let i = 7; i < 10; i++) l[i] *= 3.2; if (s.screens) { const p = s.screens.attributes.position.array; for (let i = 0; i < p.length; i += 18) { let x = 0, y = 0, z = 0; for (let j = 0; j < 18; j += 3) { x += p[i + j] / 6; y += p[i + j + 1] / 6; z += p[i + j + 2] / 6; } const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; q.lamps.push([x, y, z, n[0] / l, n[1] / l, n[2] / l, l, .07, .2, .24, 0]); } } known.set(id, q); } return q; };
// The few small lamps of glass passages are strong ones: there is little there to throw their light back.
const STRONG = /hologlobe|^\["frame","(tube|arm|shaft|hub|dome)/;
const LAMP = new Color(0xff8001), MARKS5 = [...MARKS, LAMP];
// What a part is to the light, for all workers: { surf, lamps }.
export const looked = id => { const q = parts(id); known.delete(id); return { probe: id, surf: q.surf, lamps: q.lamps }; };
// One cell: job.parts [{ id, m, paint, tone, tint }], job.sky, job.known: what looked() gave, by id
export function lit(job) {
  const r = bake(job.parts.map(({ id, m, paint, tone, tint }) => ({ ...(job.known?.get(id) || parts(id)), m, paint: j => paint?.[j - 2] || null, tone, tint })), job.sky), N = r.light.length, a = new Uint16Array(N), b = new Uint16Array(N); for (let i = 0; i < N; i++) { a[i] = half(Math.min(60, r.light[i])); b[i] = half(r.from[i]); } return { id: job.key, light: a, from: b, lamps: r.lamps, mid: Array.from({ length: 3 }, (_, i) => r.light[(20 + 40 * (13 + 26 * 20)) * 4 + i]) }; }
// ["afar", how far off the shape may be, ...the part]: the same with fewer triangles.
export function cook(id) {
  const [w, far, ...rest] = JSON.parse(id), few = w === 'afar', { bin, screens } = R.still(make(few ? JSON.stringify(rest) : id)), { p, n, c, k } = few ? afar(taken(bin), far) : taken(bin), N = p.length / 3; const it = edges(p, n); let e; do e = it.next(); while (!e.done); e = e.value;
  const normal = new Int8Array(N * 4), color = new Uint16Array(N * 3), lit = new Uint16Array(N * 2), edge = new Uint16Array(N * 4), stuff = new Uint8Array(N); let box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < N; i++) { const a = i * 3, r = c[a], g = c[a + 1], b = c[a + 2]; let mark = Math.abs(r - OWN.r) + Math.abs(g - OWN.g) + Math.abs(b - OWN.b) < .003 ? 1 : 0; for (let j = 0; j < 4; j++) if (Math.abs(r - MARKS[j].r) + Math.abs(g - MARKS[j].g) + Math.abs(b - MARKS[j].b) < .003) mark = 2 + j; if (isLamp(r, g, b, k[i * 4])) mark = 6;
    for (let j = 0; j < 3; j++) { normal[i * 4 + j] = Math.round(n[a + j] * 127); color[a + j] = half(c[a + j]); edge[i * 4 + j] = half(e[a + j]); box[j] = Math.min(box[j], p[a + j]); box[j + 3] = Math.max(box[j + 3], p[a + j]); }
    lit[i * 2] = half(k[i * 4]); lit[i * 2 + 1] = half(mark); stuff[i] = k[i * 4 + 1] || materialOf(r, g, b); }
  return { id, p, normal, color, lit, edge, stuff, box, sp: screens?.attributes.position.array, suv: screens?.attributes.uv.array };
}
