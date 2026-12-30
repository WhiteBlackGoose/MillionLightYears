// What stands in the ship's rooms, as the body feels it: everything one sees there (furniture, machines, pipes, the lining
// of the walls) in cells of 12.5 cm, worked out once from its real shape (studio/touch.mjs) and kept in a file.
import { VOLS, volDist } from './plan.js';
export const CELL = .125, O = [-88, -48, -52], N = [88, 100, 52]; // blocks of 2 m, 16 cells to a side
const B = 16, WORDS = B * B * B / 8, clampR = 5;
// The file: how many blocks, where each is, then a bit for every cell.
export function pack(blocks) { const ids = [...blocks.keys()].sort((a, b) => a - b), out = new Uint8Array(4 + ids.length * (4 + WORDS)), v = new DataView(out.buffer); v.setUint32(0, ids.length, true); ids.forEach((id, i) => { v.setUint32(4 + i * 4, id, true); out.set(blocks.get(id), 4 + ids.length * 4 + i * WORDS); }); return out; }
export function unpack(b) { const v = new DataView(b.buffer, b.byteOffset, b.byteLength), n = v.getUint32(0, true), m = new Map(); if (b.length !== 4 + n * (4 + WORDS)) throw Error('another ship'); for (let i = 0; i < n; i++) m.set(v.getUint32(4 + i * 4, true), b.subarray(4 + n * 4 + i * WORDS, 4 + n * 4 + (i + 1) * WORDS)); return m; }
export const blockOf = (x, y, z) => (x >> 4) + N[0] * ((y >> 4) + N[1] * (z >> 4)), bitOf = (x, y, z) => (x & 15) + 16 * ((y & 15) + 16 * (z & 15));
export const wall = (x, y, z) => { let d = 1e9; for (const v of VOLS) { const q = volDist(v, x, y, z); if (q < d) d = q; } return d; };
// Steps to the 13 neighbours before a cell, and how long they are.
const P = 8, W = P + 2 * (clampR + 1), BACK = []; for (let c = -1; c < 1; c++) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (c < 0 || b < 0 || !b && a < 0) BACK.push([a + W * (b + W * c), Math.hypot(a, b, c) * .97]);
export class Touch {
  constructor() { this.blocks = null; this.near = new Map(); this.most = 400; }
  async load(url = new URL('./ship-touch.bin', import.meta.url).href) { if (this.asked) return; this.asked = true; try { const r = await fetch(url); if (!r.ok) throw Error(r.status); this.blocks = unpack(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())); } catch (e) { console.warn('shapes of the ship', e); } }
  full(x, y, z) { if (x < 0 || y < 0 || z < 0) return 0; const b = this.blocks.get(blockOf(x, y, z)); if (!b) return 0; const i = bitOf(x, y, z); return b[i >> 3] >> (i & 7) & 1; }
  // Distances for a metre of space and its edges, in cells: below 0 within things.
  field(X, Y, Z) { const id = X + 1024 * (Y + 1024 * Z); let f = this.near.get(id); if (f !== undefined) return f; const n = W ** 3, out = new Float32Array(n), into = new Float32Array(n), k = clampR + 1; let any = false;
    for (let z = 0, i = 0; z < W; z++) for (let y = 0; y < W; y++) for (let x = 0; x < W; x++, i++) if (this.full(X * P + x - k, Y * P + y - k, Z * P + z - k)) { any = true; into[i] = 9; } else out[i] = 9;
    if (!any) f = null; else { for (const d of [out, into]) for (const dir of [1, -1]) for (let q = 0; q < n; q++) { const i = dir > 0 ? q : n - 1 - q; if (!d[i]) continue; let m = d[i]; const x = i % W, y = (i / W | 0) % W, z = i / W / W | 0; if (!x || !y || !z || x === W - 1 || y === W - 1 || z === W - 1) continue; for (const [o, l] of BACK) { const e = d[i + o * dir] + l; if (e < m) m = e; } d[i] = m; }
      f = new Float32Array((P + 1) ** 3); for (let z = 0, j = 0; z <= P; z++) for (let y = 0; y <= P; y++) for (let x = 0; x <= P; x++, j++) { const i = x + k + W * (y + k + W * (z + k)); f[j] = Math.min(clampR, out[i]) - into[i]; } }
    if (this.near.size > this.most) this.near.delete(this.near.keys().next().value); this.near.set(id, f); return f; }
  // Metres to the nearest thing: below 0 inside it, 1e9 where there is none.
  dist(x, y, z) { if (!this.blocks) return 1e9; const u = (x - O[0]) / CELL - .5, v = (y - O[1]) / CELL - .5, w = (z - O[2]) / CELL - .5, x0 = Math.floor(u), y0 = Math.floor(v), z0 = Math.floor(w); if (x0 < 0 || y0 < 0 || z0 < 0) return 1e9; const f = this.field(x0 >> 3, y0 >> 3, z0 >> 3); if (!f) return 1e9;
    const a = u - x0, b = v - y0, c = w - z0, K = P + 1, i = (x0 & 7) + K * ((y0 & 7) + K * (z0 & 7)), l = (i) => (f[i] * (1 - a) + f[i + 1] * a), d = (l(i) * (1 - b) + l(i + K) * b) * (1 - c) + (l(i + K * K) * (1 - b) + l(i + K * K + K) * b) * c; return d * CELL - .03; }
}
