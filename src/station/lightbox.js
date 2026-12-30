// The light in the ship's rooms: a block of points for every room that says how much light passes there and where it mostly
// comes from. The ship is always the same, so it is worked out once, on a computer (studio/light.mjs), from the lamps as they
// hang there and all that stands in their way, and comes along as a file. Here: where each block lies and how it is packed.
import { Matrix4, Vector3 } from 'three';
import { ROOMS, VOLS, ringOf } from './plan.js';
export const FULL = 6; // the most light a point can hold
const V = (x, y, z) => new Vector3(x, y, z);
// A room's block: n points along each side, m: from its unit cube (0 to 1) to the ship's metres, back: the other way.
export function boxOf(r) {
  let o, X, Y, Z, s, step = .34; // corner, axes, sizes
  if (r.ring) { const g = ringOf(r), a = (r.from + r.to) / 2, h = (r.to - r.from) / 2 + .35 / g.R, S = Math.sin(a), C = Math.cos(a), out = g.R + g.w + .1, low = (g.R - g.w) * Math.cos(h) - .1, w = Math.sin(h) * (g.R + g.w); X = V(C, 0, -S); Y = V(0, 1, 0); Z = V(S, 0, C); s = [2 * w, g.h * 2 + .2, out - low]; o = Z.clone().multiplyScalar(low).addScaledVector(X, -w); o.y = g.y - g.h - .1; }
  else { const v = VOLS.find(q => q.id === r.id); if (v.kind === 'tunnel') { X = v.t.clone(); Y = v.up.clone(); Z = v.side.clone(); s = [v.L + .6, v.h * 2 + .2, v.w * 2 + .2]; o = v.a.clone().addScaledVector(X, -.3).addScaledVector(Y, -v.h - .1).addScaledVector(Z, -v.w - .1); }
    else { X = V(1, 0, 0); Y = V(0, 1, 0); Z = V(0, 0, 1); const d = v.r * 2 + .2, c = v.p || V(v.x, 0, v.z), y0 = v.kind === 'ball' ? Math.max(v.floor, v.p.y - v.r) : v.y0, y1 = v.kind === 'ball' ? v.p.y + v.r : v.y1; s = [d, y1 - y0 + .2, d]; o = V(c.x - d / 2, y0 - .1, c.z - d / 2); if (v.r > 10 && v.id !== 'command') step = .42; } }
  const n = s.map(q => Math.max(4, Math.ceil(q / step))), m = new Matrix4().makeBasis(X.multiplyScalar(s[0]), Y.multiplyScalar(s[1]), Z.multiplyScalar(s[2])).setPosition(o); return { id: r.id, n, m, back: m.clone().invert(), size: s }; }
export const BOXES = ROOMS.map(boxOf);
// Metres from a point to a room's block.
const BY = new Map(BOXES.map(b => [b.id, b])), q = new Vector3(); export function awayFrom(id, p) { const b = BY.get(id); q.copy(p).applyMatrix4(b.back); const f = (v, s) => Math.max(0, -v, v - 1) * s; return Math.hypot(f(q.x, b.size[0]), f(q.y, b.size[1]), f(q.z, b.size[2])); }
const all = BOXES.reduce((s, b) => s + b.n[0] * b.n[1] * b.n[2], 0); export const BYTES = all * 6;
// Six numbers a point: light (green, then what red and blue have more than it; square roots) and direction (-1 to 1), each kind
// in a row of its own and in steps no finer than one can see, as the difference from what its neighbours let expect.
const QL = 2, QD = 8, HALF = 127;
const guess = (v, i, nx, ny) => { const x = i % nx, y = Math.floor(i / nx) % ny; let s = 0, n = 0; if (x) { s += v[i - 1]; n++; } if (y) { s += v[i - nx]; n++; } if (i >= nx * ny) { s += v[i - nx * ny]; n++; } return n ? Math.round(s / n) : 0; };
export function pack(blocks) { const out = new Uint8Array(BYTES); let at = 0; for (const b of BOXES) { const [nx, ny, nz] = b.n, N = nx * ny * nz, q = blocks.get(b.id), root = (i, c) => Math.round(Math.sqrt(Math.min(1, q.light[i * 3 + c] / FULL)) * 255 / QL), v = new Int16Array(N);
  for (let c = 0; c < 6; c++) { for (let i = 0; i < N; i++) v[i] = c === 0 ? root(i, 1) : c < 3 ? root(i, c === 1 ? 0 : 2) - root(i, 1) : Math.round(Math.max(-1, Math.min(1, q.from[i * 3 + c - 3])) * HALF / QD); for (let i = 0; i < N; i++) out[at++] = v[i] - guess(v, i, nx, ny) & 255; } } return out; }
const START = new Map(); { let at = 0; for (const b of BOXES) { START.set(b.id, at); at += b.n[0] * b.n[1] * b.n[2] * 6; } }
// light: rgb as square roots, from: 127 stands for 0. One room at a time, when it is needed.
export function unpackOne(bytes, b) { const [nx, ny, nz] = b.n, N = nx * ny * nz, light = new Uint8Array(N * 4).fill(255), from = new Uint8Array(N * 4).fill(255), v = Array.from({ length: 6 }, () => new Int16Array(N)); let at = START.get(b.id);
  for (const w of v) for (let i = 0; i < N; i++) w[i] = (bytes[at++] << 24 >> 24) + guess(w, i, nx, ny);
  const fit = x => Math.max(0, Math.min(255, x)); for (let i = 0, j = 0; i < N; i++, j += 4) { const g = v[0][i]; light[j] = fit((g + v[1][i]) * QL); light[j + 1] = fit(g * QL); light[j + 2] = fit((g + v[2][i]) * QL); for (let c = 0; c < 3; c++) from[j + c] = fit(HALF + v[3 + c][i] * QD); } return { light, from }; }
export const unpack = bytes => bytes.length === BYTES ? new Map(BOXES.map(b => [b.id, unpackOne(bytes, b)])) : null;
