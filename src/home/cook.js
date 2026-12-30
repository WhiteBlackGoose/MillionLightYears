// Turns the parts of a room (rooms.js) into compact arrays for the graphics card, in a worker, so that nothing stutters.
import { DataUtils, Color } from 'three';
import { edges, materialOf } from '../station/surface.js';
import * as R from './rooms.js';
const half = DataUtils.toHalfFloat, MARKS = [R.FIELD, R.STRIP, R.EDGE, R.BOARD].map(c => new Color(c));
export const make = id => { const [n, ...a] = JSON.parse(id), f = R[n]; return typeof a[0] === 'undefined' ? f : f(...a); };
export function cook(id) {
  const { bin, screens } = R.still(make(id)), p = bin.p.take(), n = bin.n.take(), c = bin.c.take(), k = bin.k.take(), N = p.length / 3; const it = edges(p, n); let e; do e = it.next(); while (!e.done); e = e.value;
  const normal = new Int8Array(N * 4), color = new Uint16Array(N * 3), lit = new Uint16Array(N * 2), edge = new Uint16Array(N * 4), stuff = new Uint8Array(N); let box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
  for (let i = 0; i < N; i++) { const a = i * 3, r = c[a], g = c[a + 1], b = c[a + 2]; let mark = 0; for (let j = 0; j < 4; j++) if (Math.abs(r - MARKS[j].r) + Math.abs(g - MARKS[j].g) + Math.abs(b - MARKS[j].b) < .003) mark = 2 + j;
    for (let j = 0; j < 3; j++) { normal[i * 4 + j] = Math.round(n[a + j] * 127); color[a + j] = half(c[a + j]); edge[i * 4 + j] = half(e[a + j]); box[j] = Math.min(box[j], p[a + j]); box[j + 3] = Math.max(box[j + 3], p[a + j]); }
    lit[i * 2] = half(k[i * 4]); lit[i * 2 + 1] = half(mark); stuff[i] = k[i * 4 + 1] || materialOf(r, g, b); }
  return { id, p, normal, color, lit, edge, stuff, box, sp: screens?.attributes.position.array, suv: screens?.attributes.uv.array };
}
