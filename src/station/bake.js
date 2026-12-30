// A room or a piece of its lining as the graphics card wants it, with the distances to its hard edges: numbers in, numbers
// out, so that it can be done in a worker (bake-crew.js) or, where there is none, between two pictures. Light: lightbox.js.
import { DataUtils } from 'three';
import { edges, materialOf } from './surface.js';
const small = (a, n, A, k, root) => { const q = new A(n * 4); for (let i = 0, j = 0, m = 0; i < n; i++, m++) for (let c = 0; c < 3; c++) { const v = a[j++]; q[m++] = (root ? Math.sqrt(v) : v) * k; } return q; };
const half = (a, n) => { const q = new Uint16Array(n * 4), f = DataUtils.toHalfFloat; for (let i = 0, j = 0, m = 0; i < n; i++, m++) for (let c = 0; c < 3; c++) q[m++] = f(a[j++]); return q; };
// p, n, c: three numbers a corner; k: four (glow, material or panel pattern, u, v).
export function* bakeRoom({ p, n: nor, c: col, k: kind, rich, fix }) {
  const n = p.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i++) { const c = i % 3, v = p[i]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
  let edge = null; if (rich) { yield; edge = half(yield* edges(p, nor), n); yield; for (let i = 0; i < n; i++) if (!kind[i * 4 + 1] && !kind[i * 4]) kind[i * 4 + 1] = materialOf(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); }
  // The ball around it, as three.js makes it: from the middle of the box.
  const [mx, my, mz] = lo.map((v, i) => (v + hi[i]) / 2); let far = 0; for (let i = 0; i < p.length; i += 3) far = Math.max(far, (p[i] - mx) ** 2 + (p[i + 1] - my) ** 2 + (p[i + 2] - mz) ** 2);
  // Packed; colours as square roots, for the dark ones.
  return { position: p, normal: small(nor, n, Int8Array, 127), col: small(col, n, Uint8ClampedArray, 255, true), edge, kind, ...(fix ? { fix: half(fix, n) } : {}), ball: [mx, my, mz, Math.sqrt(far)] };
}
