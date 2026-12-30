// What one bumps into in the ship (src/station/touch.js), from all there is in its rooms. To be run again after every change to
// them: node studio/touch.mjs. What lies within 14 cm of the bare wall or floor counts as that.
import { gzipSync } from 'node:zlib'; import { writeFileSync } from 'node:fs';
import { shipParts } from './ship-parts.mjs'; import { CELL, O, N, pack, blockOf, bitOf, wall } from '../src/station/touch.js';
const t0 = performance.now(), P = await shipParts(), Q = N.map(n => n * 16), blocks = new Map(), at = (x, y, z) => { const id = blockOf(x, y, z); let b = blocks.get(id); if (!b) blocks.set(id, b = new Uint8Array(4096)); return b; }, SHELL = .14;
// 1: something stands there, 2: only wall
for (const { p } of P) for (let t = 0; t < p.length; t += 9) { const ax = p[t], ay = p[t + 1], az = p[t + 2], ux = p[t + 3] - ax, uy = p[t + 4] - ay, uz = p[t + 5] - az, vx = p[t + 6] - ax, vy = p[t + 7] - ay, vz = p[t + 8] - az, m = Math.max(1, Math.ceil(Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(ux - vx, uy - vy, uz - vz)) / .1));
  for (let i = 0; i < m; i++) for (let j = 0; j < m - i; j++) { const s = (i + 1 / 3) / m, w = (j + 1 / 3) / m, x = Math.floor((ax + ux * s + vx * w - O[0]) / CELL), y = Math.floor((ay + uy * s + vy * w - O[1]) / CELL), z = Math.floor((az + uz * s + vz * w - O[2]) / CELL); if (x < 0 || y < 0 || z < 0 || x >= Q[0] || y >= Q[1] || z >= Q[2]) continue; const b = at(x, y, z), k = bitOf(x, y, z); if (!b[k]) b[k] = wall((x + .5) * CELL + O[0], (y + .5) * CELL + O[1], (z + .5) * CELL + O[2]) < -SHELL ? 1 : 2; } }
console.log(blocks.size, 'blocks touched', (performance.now() - t0) / 1e3 | 0, 's');
// Closed things may stay hollow: nobody gets through their shell.
let full = 0; const out = new Map(); for (const [id, b] of blocks) { const bits = new Uint8Array(512); let n = 0; for (let k = 0; k < 4096; k++) if (b[k] === 1) { bits[k >> 3] |= 1 << (k & 7); n++; } if (n) { out.set(id, bits); full += n; } }
const z = gzipSync(pack(out), { level: 9 }); writeFileSync(new URL('../src/station/ship-touch.bin', import.meta.url), z); console.log(`${full} cells of things, ${out.size} blocks, ${(z.length / 1e6).toFixed(2)} MB, ${(performance.now() - t0) / 1e3 | 0} s`); process.exit();
