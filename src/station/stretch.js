// A panel that is longer or shorter than it was drawn: its flat middle gives way, while borders, screws, slots and handles keep
// their shape and only move along. For that every corner knows the place it moves with (fix); in the panel's own metres.
const RIM = .12, SMALL = .32; // borders that stay as they are, and how large a piece is that does not stretch at all
// Pieces that are only ever drawn larger or smaller as a whole.
const WHOLE = /^(annulus|crown|recess|ceramic|extract|bronze|armour|blue|indigo|shell|skylamp|portal)/;
export function fixOf(p, name = '') {
  const n = p.length / 3, out = Float32Array.from(p); if (WHOLE.test(name)) return out;
  // What hangs together: corners at the same place.
  const at = new Map(), up = new Int32Array(n), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let i = 0; i < n; i++) { up[i] = i; const k = (Math.round(p[i * 3] * 4e3) + 4e5) * 1e12 + (Math.round(p[i * 3 + 1] * 4e3) + 4e5) * 1e6 + Math.round(p[i * 3 + 2] * 4e3) + 4e5, o = at.get(k); if (o === undefined) at.set(k, i); else up[i] = root(o); }
  for (let i = 0; i < n; i += 3) { const a = root(i); up[root(i + 1)] = a; up[root(i + 2)] = a; }
  const box = new Map(); for (let i = 0; i < n; i++) { const r = root(i); let b = box.get(r); if (!b) box.set(r, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let c = 0; c < 3; c++) { const v = p[i * 3 + c]; if (v < b[c]) b[c] = v; if (v > b[c + 3]) b[c + 3] = v; } }
  for (let i = 0; i < n; i++) { const b = box.get(root(i)); for (let c = 0; c < 2; c++) { const lo = b[c], hi = b[c + 3], v = p[i * 3 + c]; out[i * 3 + c] = hi - lo < SMALL ? (lo + hi) / 2 : lo + (hi - lo) * Math.max(0, Math.min(1, (v - lo - RIM) / (hi - lo - 2 * RIM))); } }
  return out; }
// sx, sy, sz: how much larger; what is small shrinks as a whole when there is less room, but never grows.
export const keepOf = (sx, sy) => Math.min(1, sx, sy);
export function stretched(p, f, sx, sy, sz) { const r = keepOf(sx, sy), q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 3) { q[i] = f[i] * sx + (p[i] - f[i]) * r; q[i + 1] = f[i + 1] * sy + (p[i + 1] - f[i + 1]) * r; q[i + 2] = p[i + 2] * sz; } return q; }
// The same in the vertex shader: where a corner lies before the instance's matrix, which scales it once more.
export const STRETCH = `attribute vec3 fix;vec3 stretched(vec3 p,mat4 m){vec3 s=vec3(length(m[0].xyz),length(m[1].xyz),length(m[2].xyz));float r=min(1.,min(s.x,s.y));return vec3(fix.xy+(p.xy-fix.xy)*r/s.xy,p.z);}`;
