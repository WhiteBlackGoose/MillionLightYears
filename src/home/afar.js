// What a part looks like from afar: the part itself with fewer triangles, so that nothing changes when one comes closer.
// In: triangles as the builders leave them (p, n, c three a corner, k four). Out: the same, fewer. Runs in the worker.
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';
let up = false; export const able = S.ready.then(() => { up = true; });
// far: how much the shape may be off, in metres. What is smaller than that goes.
export function afar({ p, n: normals, c, k }, far = .02, bend = .75) {
  if (!up) return { p, n: normals, c, k };
  const n = p.length / 3, at = new Map(), index = new Uint32Array(n), P = new Float32Array(n * 3), from = [];
  for (let i = 0; i < n; i++) { const a = i * 3, key = `${Math.round(p[a] * 2e3)},${Math.round(p[a + 1] * 2e3)},${Math.round(p[a + 2] * 2e3)},${Math.round(c[a] * 500)},${Math.round(c[a + 1] * 500)},${Math.round(c[a + 2] * 500)},${Math.round(k[i * 4] * 20)},${k[i * 4 + 1]}`; let j = at.get(key); if (j === undefined) { at.set(key, j = from.length); from.push(i); P[j * 3] = p[a]; P[j * 3 + 1] = p[a + 1]; P[j * 3 + 2] = p[a + 2]; } index[i] = j; }
  // What shines is kept: small as it is, one sees it from anywhere.
  const dark = [], bright = [], few = (l, off, how) => l.length ? S.simplify(Uint32Array.from(l), P.subarray(0, from.length * 3), 3, 0, off, ['ErrorAbsolute', ...how])[0] : []; for (let i = 0; i < n; i += 3) (k[i * 4] > .3 ? bright : dark).push(index[i], index[i + 1], index[i + 2]);
  const out = [...few(dark, far, ['Prune']), ...few(bright, far * .25, [])], N = out.length, q = { p: new Float32Array(N * 3), n: new Float32Array(N * 3), c: new Float32Array(N * 3), k: new Float32Array(N * 4) }, F = new Float32Array(N), round = new Map();
  for (let i = 0; i < N; i++) { const j = from[out[i]]; for (let m = 0; m < 3; m++) { q.p[i * 3 + m] = p[j * 3 + m]; q.c[i * 3 + m] = c[j * 3 + m]; } for (let m = 0; m < 4; m++) q.k[i * 4 + m] = k[j * 4 + m]; let l = round.get(out[i]); if (!l) round.set(out[i], l = []); l.push(i / 3 | 0); }
  // Normals: smooth over gentle bends, hard at edges.
  for (let i = 0; i < N; i += 3) { const a = i * 3, v = q.p, ux = v[a + 3] - v[a], uy = v[a + 4] - v[a + 1], uz = v[a + 5] - v[a + 2], wx = v[a + 6] - v[a], wy = v[a + 7] - v[a + 1], wz = v[a + 8] - v[a + 2]; F[i] = uy * wz - uz * wy; F[i + 1] = uz * wx - ux * wz; F[i + 2] = ux * wy - uy * wx; }
  const cos = Math.cos(bend); for (let i = 0; i < N; i++) { const t = (i / 3 | 0) * 3, l = Math.hypot(F[t], F[t + 1], F[t + 2]) || 1; let x = 0, y = 0, z = 0; for (const f of round.get(out[i])) { const g = f * 3, m = Math.hypot(F[g], F[g + 1], F[g + 2]) || 1; if ((F[t] * F[g] + F[t + 1] * F[g + 1] + F[t + 2] * F[g + 2]) / l / m < cos) continue; x += F[g]; y += F[g + 1]; z += F[g + 2]; } const o = Math.hypot(x, y, z) || 1; q.n[i * 3] = x / o; q.n[i * 3 + 1] = y / o; q.n[i * 3 + 2] = z / o; }
  return q; }
