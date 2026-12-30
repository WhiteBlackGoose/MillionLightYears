// The light at every corner of a room, and the distances to its hard edges:
// numbers in, numbers out, so that it can be done in a worker (bake-crew.js)
// or, where there is none, between two pictures.
import { DataUtils } from 'three';
import { VOLS, volDist } from './plan.js';
import { edges, materialOf } from './surface.js';
import { Solids } from './body.js';

// What a room is made from: p, n, c (three a corner), k (four). Plain numbers only.
export const lampData = l => ({ x: l.p.x, y: l.p.y, z: l.p.z, r: l.c.r, g: l.c.g, b: l.c.b, k: l.k, far: l.r });
export const solidData = S => S.list.map(s => s.data?.()).filter(Boolean);
export function solidsOf(list) { const S = new Solids(); for (const d of list) S.of(d); return S; }

const small = (a, n, A, k, root) => { const q = new A(n * 4); for (let i = 0, j = 0, m = 0; i < n; i++, m++) for (let c = 0; c < 3; c++) { const v = a[j++]; q[m++] = (root ? Math.sqrt(v) : v) * k; } return q; };
const half = (a, n) => { const q = new Uint16Array(n * 4), f = DataUtils.toHalfFloat; for (let i = 0, j = 0, m = 0; i < n; i++, m++) for (let c = 0; c < 3; c++) q[m++] = f(a[j++]); return q; };
export function* bakeRoom({ p, n: nor, c: col, k: kind, rich }, lamps, solids) {
  const n = p.length / 3, lit = new Float32Array(n * 3), dir = new Float32Array(n * 3);
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const out = (v, a, b) => Math.max(a - v, 0, v - b), near = lamps.filter(l => Math.hypot(out(l.x, x0, x1), out(l.y, y0, y1), out(l.z, z0, z1)) < l.far * 1.7), caches = new Map();
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, mz = (z0 + z1) / 2, size = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, vols = VOLS.filter(v => v.kind === 'ring' || volDist(v, mx, my, mz) < size + 2);
  for (let i = 0; i < n; i++) { if (i % 4500 === 4499) yield; const j = i * 3; if (kind[i * 4] > .3) { lit[j] = lit[j + 1] = lit[j + 2] = 1; continue; }
    const px = p[j], py = p[j + 1], pz = p[j + 2], nx = nor[j], ny = nor[j + 1], nz = nor[j + 2];
    const facing = (Math.round(nx * 10) + 10) * 441 + (Math.round(ny * 10) + 10) * 21 + Math.round(nz * 10) + 10, key = ((Math.round(px * 100) + 8e3) * 32768 + Math.round(py * 100) + 8e3) * 16384 + Math.round(pz * 100) + 8e3;
    let cache = caches.get(facing); if (!cache) caches.set(facing, cache = new Map()); const old = cache.get(key); if (old !== undefined) { for (let q = 0; q < 3; q++) { lit[j + q] = lit[old + q]; dir[j + q] = dir[old + q]; } continue; } cache.set(key, j);
    let r = .055, g = .06, bl = .07, sx = 0, sy = 0, sz = 0;
    for (const l of near) { const R = l.far * 1.7; let dx = l.x - px, dy = l.y - py, dz = l.z - pz; const q2 = dx * dx + dy * dy + dz * dz; if (q2 > R * R) continue; const q = Math.sqrt(q2), o = 1 / (q || 1); dx *= o; dy *= o; dz *= o;
      const f = l.k * Math.max(0, 1 - q2 / (R * R)) ** 2 / (1 + q2 / (l.far * l.far) * 2.2), w = f * (Math.max(0, dx * nx + dy * ny + dz * nz) * .82 + .2 + .07 * ny); r += l.r * w; g += l.g * w; bl += l.b * w; sx += dx * f; sy += dy * f; sz += dz * f; }
    // How open the place is: corners and undersides stay darker.
    let open = 1e9; const x = px + nx * .7, y = py + ny * .7, z = pz + nz * .7; for (const v of vols) open = Math.min(open, volDist(v, x, y, z));
    let ao = Math.max(0, Math.min(1, -open / .7)), s = 1; for (const o of solids.near(x, y, z)) { const ox = x - o.c.x, oy = y - o.c.y, oz = z - o.c.z, R = o.reach + .61; if (ox * ox + oy * oy + oz * oz > R * R) continue; s = Math.min(s, Math.max(0, o.dist(x, y, z) / .6)); if (!s) break; } ao = (.42 + .58 * ao) * (.5 + .5 * s);
    lit[j] = r * ao; lit[j + 1] = g * ao; lit[j + 2] = bl * ao; const l = Math.hypot(sx, sy, sz), S = l ? Math.min(1, l) * ao / l : 0; dir[j] = sx * S; dir[j + 1] = sy * S; dir[j + 2] = sz * S; }
  yield; let edge = null; if (rich) { edge = half(yield* edges(p, nor), n); yield; for (let i = 0; i < n; i++) if (!kind[i * 4 + 1] && !kind[i * 4]) kind[i * 4 + 1] = materialOf(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); }
  // The ball around it, as three.js makes it: from the middle of the box.
  let far = 0; for (let i = 0; i < p.length; i += 3) far = Math.max(far, (p[i] - mx) ** 2 + (p[i + 1] - my) ** 2 + (p[i + 2] - mz) ** 2);
  // Packed: 56 bytes a corner. Colours as square roots, for the dark ones.
  return { position: p, normal: small(nor, n, Int8Array, 127), col: small(col, n, Uint8ClampedArray, 255, true), edge, kind, lit: half(lit, n), dir: small(dir, n, Int8Array, 127), ball: [mx, my, mz, Math.sqrt(far)] };
}
