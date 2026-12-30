// Skins of the volumes: the same tessellation makes the walls one sees from
// within (o = 0, facing in) and the hull around them (o = SKIN, facing out).
// Whatever lies inside a neighbouring volume or a window is cut away.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { VOLS, WINDOWS, PORTS, volDist, winDist, SKIN } from './plan.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, EPS = .012;
const LIP = .01; // each wall reaches this far past the line where it meets another: more than a chord falls short of the round, less than EPS
const LAP = .07; // floors reach a little into the walls, whose coarse cells are chords

// Corners of the eight-sided section, from the floor round the right side.
export const section = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];
// faces of a volume: { nu, nv, at(i, j) -> position, normal(i, j), size, kind }
function faces(v, o) {
  const F = [], cell = 1.3, round = r => o ? 0 : Math.ceil(Math.PI / Math.sqrt(.016 / r)), face = (lu, lv, f, kind, disc, r = 0, rv = 0) => F.push({ nu: Math.max(1, Math.ceil(lu / cell), r && round(r)), nv: Math.max(1, Math.ceil(lv / cell), rv && Math.ceil(round(rv) * lv / rv / TAU)), lu, lv, f, kind, disc });
  if (v.kind === 'drum') {
    const r = v.r + o, a = TAU * r, y0 = v.y0 - o, y1 = v.y1 + o;
    face(a, y1 - y0, (s, t, p, n) => { const b = s * TAU; n.set(Math.sin(b), 0, Math.cos(b)); p.set(v.x + n.x * r, y0 + (y1 - y0) * t, v.z + n.z * r); }, 1, false, r); // so many sides that no chord leaves the round by more than 8 mm (seen from within)
    for (const [y, k] of [[y0, -1], [y1, 1]]) face(a, r, (s, t, p, n) => { const b = s * TAU, q = (r + LAP) * t; n.set(0, k, 0); p.set(v.x + Math.sin(b) * q, y, v.z + Math.cos(b) * q); }, k < 0 ? 2 : 3, true, r);
  } else if (v.kind === 'ball') {
    const r = v.r + o, low = Math.max(-1, (v.floor - o - v.p.y) / r), b0 = Math.asin(low);
    face(TAU * r * .8, r * (Math.PI / 2 - b0), (s, t, p, n) => { const a = s * TAU, b = b0 + (Math.PI / 2 - b0) * t; n.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); p.copy(n).multiplyScalar(r).add(v.p); }, 1, false, r, r);
    if (low > -1) { const q = r * Math.cos(b0); face(TAU * r * .8, q, (s, t, p, n) => { const a = s * TAU, z = (q + LAP) * t; n.set(0, -1, 0); p.set(v.p.x + Math.sin(a) * z, v.floor - o, v.p.z + Math.cos(a) * z); }, 2, true, r); }
  } else {
    const S = section(v.w + o, v.h + o, v.c + o * .59), ringy = v.kind === 'ring', len = ringy ? TAU * v.R : v.L;
    for (let e = 0; e < 8; e++) { const [u0, w0] = S[e], [u1, w1] = S[(e + 1) % 8], l = Math.hypot(u1 - u0, w1 - w0), nu = (w1 - w0) / l, nw = -(u1 - u0) / l, kind = e === 0 ? 2 : e === 4 ? 3 : 1;
      face(len, l, (s, t, p, n) => { const u = u0 + (u1 - u0) * t, w = w0 + (w1 - w0) * t;
        if (ringy) { const a = s * TAU, sa = Math.sin(a), ca = Math.cos(a); p.set(sa * (v.R + u), v.y + w, ca * (v.R + u)); n.set(sa * nu, nw, ca * nu); }
        else { p.copy(v.a).addScaledVector(v.t, s * len).addScaledVector(v.side, u).addScaledVector(v.up, w); n.copy(v.side).multiplyScalar(nu).addScaledVector(v.up, nw); } }, kind); }
    if (!ringy) for (const k of [0, 1]) face(2 * v.w, 2 * v.h, (s, t, p, n) => { const u = (s * 2 - 1) * (v.w + o), w = (t * 2 - 1) * (v.h + o); p.copy(v.a).addScaledVector(v.t, k ? v.L + o : -o).addScaledVector(v.side, u).addScaledVector(v.up, w); n.copy(v.t).multiplyScalar(k ? 1 : -1); }, 1);
  }
  return F;
}
const reach = v => v.kind === 'ring' ? null : v.kind === 'tunnel' ? { c: v.a.clone().lerp(v.b, .5), r: v.L / 2 + 3 } : v.kind === 'ball' ? { c: v.p, r: v.r } : { c: V(v.x, (v.y0 + v.y1) / 2, v.z), r: Math.hypot(v.r, (v.y1 - v.y0) / 2) };

// emit(a, b, c, kind): three { p, n, u, v } corners of a triangle, wound to face
// the way asked for. grow: how much wider than the glass the openings are.
export function skin(v, o, inward, emit, { windows = true, grow = 0 } = {}) {
  const i = VOLS.indexOf(v), others = VOLS.map((w, j) => ({ w, j })).filter(q => q.j !== i).map(q => ({ ...q, s: q.j > i ? 1 : -1 }));
  const wins = windows ? [...WINDOWS, ...PORTS].filter(w => volDist(v, w.p.x, w.p.y, w.p.z) < .6) : [];
  const q = V();
  // Near nothing else a cell stays as it is; else what lies in a neighbour is cut out of it side by side, so that corners stay sharp.
  const keep = (p, n) => { let d = 1e9; for (const { w, s } of others) { const k = s * EPS; const e = volDist(w, p.x + n.x * k, p.y + n.y * k, p.z + n.z * k, o); if (e < d) d = e; } for (const w of wins) { const e = winDist(w, p.x, p.y, p.z, grow); if (e < d) d = e; } return d; };
  const mix = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize(), u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t });
  // Splits a polygon where g is 0: [where it is above, where it is below].
  const split = (P, g) => { const k = P.map(g); if (k.every(x => x >= 0)) return [P, null]; if (k.every(x => x <= 0)) return [null, P]; const A = [], B = []; for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, a = P[i], b = P[j]; if (k[i] >= 0) A.push(a); if (k[i] <= 0) B.push(a); if (k[i] > 0 && k[j] < 0 || k[i] < 0 && k[j] > 0) { let lo = 0, hi = 1, kl = k[i], kh = k[j], t = kl / (kl - kh), m; for (let n = 0; n < 4; n++) { m = mix(a, b, t); const e = g(m); if (Math.abs(e) < 1e-5) break; if (e > 0 === kl > 0) { lo = t; kl = e; } else { hi = t; kh = e; } t = lo + (hi - lo) * kl / (kl - kh); } m = mix(a, b, t); A.push(m); B.push(m); } } return [A, B]; };
  const cut = (list, gs) => { const out = []; for (let P of list) { for (const g of gs) { const [a, b] = split(P, g); if (a) out.push(a); P = b; if (!P) break; } } return out; }; // the polygons without what is below 0 for all of gs
  const tri = (P, kind) => { for (let j = 2; j < P.length; j++) { const A = P[0], B = P[j - 1], C = P[j]; q.crossVectors(B.p.clone().sub(A.p), C.p.clone().sub(A.p)); if (q.lengthSq() < 1e-10) continue; const flip = q.dot(A.n) < 0 !== inward; flip ? emit(A, C, B, kind) : emit(A, B, C, kind); } };
  for (const f of faces(v, o)) { const at = (s, t) => { const p = V(), n = V(); f.f(s, t, p, n); return { p, n, u: f.disc ? p.x : s * f.lu, v: f.disc ? p.z : t * f.lv, k: keep(p, n) }; };
    const row = Array.from({ length: f.nu + 1 }, (_, a) => Array.from({ length: f.nv + 1 }, (_, b) => at(a / f.nu, b / f.nv)));
    for (let a = 0; a < f.nu; a++) for (let b = 0; b < f.nv; b++) { const Q = [row[a][b], row[a + 1][b], row[a + 1][b + 1], row[a][b + 1]], lo = Math.min(...Q.map(x => x.k)), hi = Math.max(...Q.map(x => x.k)), plain = () => { tri([Q[0], Q[1], Q[2]], f.kind); tri([Q[0], Q[2], Q[3]], f.kind); };
      if (lo > .95 || hi < -1.9) { if (lo > 0) plain(); continue; }
      const mid = V(); for (const x of Q) mid.addScaledVector(x.p, .25); const R = Math.max(...Q.map(x => x.p.distanceTo(mid))) + .05, by = others.filter(({ w }) => volDist(w, mid.x, mid.y, mid.z, o) < R), win = wins.filter(w => winDist(w, mid.x, mid.y, mid.z, grow) < R); if (!by.length && !win.length) { plain(); continue; }
      const gs = by.map(({ w, s }) => sides(w, o).map(g => x => g(x.p.x + x.n.x * s * EPS, x.p.y + x.n.y * s * EPS, x.p.z + x.n.z * s * EPS) + LIP)), ws = win.map(w => [x => winDist(w, x.p.x, x.p.y, x.p.z, grow)]);
      const Nu = Math.max(1, Math.ceil(Q[0].p.distanceTo(Q[1].p) / .24), Math.ceil(Q[3].p.distanceTo(Q[2].p) / .24)), Nv = Math.max(1, Math.ceil(Q[0].p.distanceTo(Q[3].p) / .24)), g = Array.from({ length: Nu + 1 }, (_, c) => Array.from({ length: Nv + 1 }, (_, d) => { const x = c / Nu, y = d / Nv, p = V(), n = V(); Q.forEach((q, j) => { const m = (j === 1 || j === 2 ? x : 1 - x) * (j > 1 ? y : 1 - y); p.addScaledVector(q.p, m); n.addScaledVector(q.n, m); }); return { p, n: n.normalize(), u: f.disc ? p.x : (a + x) / f.nu * f.lu, v: f.disc ? p.z : (b + y) / f.nv * f.lv }; })); // on the coarse cell's own chords, so that no seam opens beside it
      const list = []; let whole = true; for (let c = 0; c < Nu; c++) for (let d = 0; d < Nv; d++) for (const P of [[g[c][d], g[c + 1][d], g[c + 1][d + 1]], [g[c][d], g[c + 1][d + 1], g[c][d + 1]]]) { let L = [P]; for (const x of gs) L = cut(L, x); for (const x of ws) L = cut(L, x); if (L.length !== 1 || L[0] !== P) whole = false; list.push(...L); }
      if (whole) plain(); else for (const P of list) tri(P, f.kind); } }
}
// A volume as the functions that are all negative within it; the largest of them is volDist (plan.js).
function sides(v, o) { const Z = Math.SQRT1_2, oct = (uv, w, h, c) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => (x, y, z) => { const [u, t] = uv(x, y, z); return a && b ? (a * u - w + b * t - h + c) * Z - o : a ? a * u - w - o : b * t - h - o; });
  if (v.kind === 'drum') return [(x, y, z) => Math.hypot(x - v.x, z - v.z) - v.r - o, (x, y) => v.y0 - y - o, (x, y) => y - v.y1 - o];
  if (v.kind === 'ring') return oct((x, y, z) => [Math.hypot(x, z) - v.R, y - v.y], v.w, v.h, v.c);
  if (v.kind === 'ball') return [(x, y, z) => Math.hypot(x - v.p.x, y - v.p.y, z - v.p.z) - v.r - o, (x, y) => v.floor - y - o];
  const along = (t, x, y, z) => (x - v.a.x) * t.x + (y - v.a.y) * t.y + (z - v.a.z) * t.z; return [...oct((x, y, z) => [along(v.side, x, y, z), along(v.up, x, y, z)], v.w, v.h, v.c), (x, y, z) => -along(v.t, x, y, z) - o, (x, y, z) => along(v.t, x, y, z) - v.L - o]; }

const rounded = (w, h, r, S = new THREE.Shape()) => { r = Math.min(r, w, h); S.moveTo(-w + r, -h); S.lineTo(w - r, -h); S.absarc(w - r, -h + r, r, -Math.PI / 2, 0); S.lineTo(w, h - r); S.absarc(w - r, h - r, r, 0, Math.PI / 2); S.lineTo(-w + r, h); S.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); S.lineTo(-w, -h + r); S.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return S; };
export const basis = w => new THREE.Matrix4().makeBasis(w.side, w.up, w.n).setPosition(w.p);
// How deep the wall lies at (x, y) in a window's plane, along its normal:
// round rooms curve away behind a flat frame. o: 0 inside, SKIN the hull.
export function wallDepth(w, x, y, o = 0) {
  const v = w.own ??= VOLS.reduce((a, b) => Math.abs(volDist(b, w.p.x, w.p.y, w.p.z)) < Math.abs(volDist(a, w.p.x, w.p.y, w.p.z)) ? b : a), q = V();
  const d = t => { q.copy(w.p).addScaledVector(w.side, x).addScaledVector(w.up, y).addScaledVector(w.n, t); return volDist(v, q.x, q.y, q.z, o); };
  if (d(o) <= .001) return o; let b = o; while (b > -2.4 && d(b) > 0) b -= .1; let a = b + .1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (d(m) > 0) a = m; else b = m; } return b;
}
const SEAT = .1; // the coarse wall is a little further in than the round it stands for
// A frame through the wall, from within to outside, and the pane.
export function windowFrame(w, from, to, rim = .13) {
  // The outline as a loop of points with their outward directions, close enough
  // together that the frame's edge follows a curved wall smoothly.
  const O = [], r = w.round, cx = w.w - r, cy = w.h - r, line = (ax, ay, bx, by, nx, ny) => { const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / .22)); for (let i = 0; i < n; i++) O.push([ax + (bx - ax) * i / n, ay + (by - ay) * i / n, nx, ny]); };
  const turn = (x, y, a) => { for (let i = 0; i < 16; i++) { const b = a + i / 16 * Math.PI / 2, c = Math.cos(b), s = Math.sin(b); O.push([x + c * r, y + s * r, c, s]); } };
  turn(cx, cy, 0); line(cx, w.h, -cx, w.h, 0, 1); turn(-cx, cy, Math.PI / 2); line(-w.w, cy, -w.w, -cy, -1, 0); turn(-cx, -cy, Math.PI); line(-cx, -w.h, cx, -w.h, 0, -1); turn(cx, -cy, Math.PI * 1.5); line(w.w, -cy, w.w, cy, 1, 0);
  const deep = O.map(([x, y, nx, ny]) => Math.min(from, wallDepth(w, x + nx * rim, y + ny * rim) - SEAT)), pos = [], B = .03;
  // The section: outside, through the bore, over the inner face, back outside.
  const ring = (dr, z) => O.map(([x, y, nx, ny], i) => [x + nx * dr, y + ny * dr, z(deep[i])]), P = [ring(rim, () => to), ring(-.03, () => to), ring(-.03, d => d + B), ring(-.03 + B, d => d), ring(rim - B, d => d), ring(rim, d => d + B), ring(rim, () => to)];
  for (let k = 0; k + 1 < P.length; k++) for (let i = 0; i < O.length; i++) { const j = (i + 1) % O.length, a = P[k][i], b = P[k][j], c = P[k + 1][j], d = P[k + 1][i]; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return toCreasedNormals(g, .5).applyMatrix4(basis(w)); }
export const windowPane = (w, z = .12) => new THREE.ShapeGeometry(rounded(w.w, w.h, w.round), 16).translate(0, 0, z).applyMatrix4(basis(w));
export { SKIN };
