// Skins of the volumes: the same tessellation makes the walls one sees from
// within (o = 0, facing in) and the hull around them (o = SKIN, facing out).
// Whatever lies inside a neighbouring volume or a window is cut away.
import * as THREE from 'three';
import { VOLS, WINDOWS, PORTS, volDist, winDist, SKIN } from './plan.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, EPS = .012;
const LAP = .07; // floors reach a little into the walls, whose coarse cells are chords

// Corners of the eight-sided section, from the floor round the right side.
export const section = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];
// faces of a volume: { nu, nv, at(i, j) -> position, normal(i, j), size, kind }
function faces(v, o) {
  const F = [], cell = 1.3, face = (lu, lv, f, kind, disc) => F.push({ nu: Math.max(1, Math.ceil(lu / cell)), nv: Math.max(1, Math.ceil(lv / cell)), lu, lv, f, kind, disc });
  if (v.kind === 'drum') {
    const r = v.r + o, a = TAU * r, y0 = v.y0 - o, y1 = v.y1 + o;
    face(a, y1 - y0, (s, t, p, n) => { const b = s * TAU; n.set(Math.sin(b), 0, Math.cos(b)); p.set(v.x + n.x * r, y0 + (y1 - y0) * t, v.z + n.z * r); }, 1);
    for (const [y, k] of [[y0, -1], [y1, 1]]) face(a, r, (s, t, p, n) => { const b = s * TAU, q = (r + LAP) * t; n.set(0, k, 0); p.set(v.x + Math.sin(b) * q, y, v.z + Math.cos(b) * q); }, k < 0 ? 2 : 3, true);
  } else if (v.kind === 'ball') {
    const r = v.r + o, low = Math.max(-1, (v.floor - o - v.p.y) / r), b0 = Math.asin(low);
    face(TAU * r * .8, r * (Math.PI / 2 - b0), (s, t, p, n) => { const a = s * TAU, b = b0 + (Math.PI / 2 - b0) * t; n.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); p.copy(n).multiplyScalar(r).add(v.p); }, 1);
    if (low > -1) { const q = r * Math.cos(b0); face(TAU * r * .8, q, (s, t, p, n) => { const a = s * TAU, z = (q + LAP) * t; n.set(0, -1, 0); p.set(v.p.x + Math.sin(a) * z, v.floor - o, v.p.z + Math.cos(a) * z); }, 2, true); }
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
  const keep = (p, n) => { let d = 1e9; for (const { w, s } of others) { const k = s * EPS; const e = volDist(w, p.x + n.x * k, p.y + n.y * k, p.z + n.z * k, o); if (e < d) d = e; } for (const w of wins) { const e = winDist(w, p.x, p.y, p.z, grow); if (e < d) d = e; } return d; };
  const lerp = (a, b) => { const t = a.k / (a.k - b.k); return { p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize(), u: a.u + (b.u - a.u) * t, v: a.v + (b.v - a.v) * t, k: 0 }; };
  const tri = (a, b, c, kind) => { if (Math.max(a.k, b.k, c.k) <= 0) return; const P = [a, b, c], out = [];
    if (Math.min(a.k, b.k, c.k) >= 0) out.push(a, b, c); else for (let j = 0; j < 3; j++) { const A = P[j], B = P[(j + 1) % 3]; if (A.k > 0) out.push(A); if (A.k > 0 !== B.k > 0) out.push(lerp(A, B)); }
    for (let j = 2; j < out.length; j++) { const [A, B, C] = [out[0], out[j - 1], out[j]]; q.crossVectors(B.p.clone().sub(A.p), C.p.clone().sub(A.p)); if (q.lengthSq() < 1e-10) continue;
      const flip = q.dot(A.n) < 0 !== inward; flip ? emit(A, C, B, kind) : emit(A, B, C, kind); } };
  for (const f of faces(v, o)) { const at = (s, t) => { const p = V(), n = V(); f.f(s, t, p, n); return { p, n, u: f.disc ? p.x : s * f.lu, v: f.disc ? p.z : t * f.lv, k: keep(p, n) }; };
    const row = Array.from({ length: f.nu + 1 }, (_, a) => Array.from({ length: f.nv + 1 }, (_, b) => at(a / f.nu, b / f.nv)));
    for (let a = 0; a < f.nu; a++) for (let b = 0; b < f.nv; b++) { const Q = [row[a][b], row[a + 1][b], row[a + 1][b + 1], row[a][b + 1]], lo = Math.min(...Q.map(x => x.k)), hi = Math.max(...Q.map(x => x.k));
      if (lo > .8 || hi < -1.9) { if (lo > 0) { tri(Q[0], Q[1], Q[2], f.kind); tri(Q[0], Q[2], Q[3], f.kind); } continue; }
      const N = 5, g = Array.from({ length: N + 1 }, (_, c) => Array.from({ length: N + 1 }, (_, d) => { const x = c / N, y = d / N, p = V(), n = V(); Q.forEach((q, j) => { const m = (j === 1 || j === 2 ? x : 1 - x) * (j > 1 ? y : 1 - y); p.addScaledVector(q.p, m); n.addScaledVector(q.n, m); }); return { p, n: n.normalize(), u: f.disc ? p.x : (a + x) / f.nu * f.lu, v: f.disc ? p.z : (b + y) / f.nv * f.lv, k: keep(p, n) }; })); // on the coarse cell's own chords, so that no seam opens beside it
      let whole = true; for (const r of g) for (const x of r) if (x.k <= 0) whole = false;
      if (whole) { tri(Q[0], Q[1], Q[2], f.kind); tri(Q[0], Q[2], Q[3], f.kind); continue; }
      for (let c = 0; c < N; c++) for (let d = 0; d < N; d++) { tri(g[c][d], g[c + 1][d], g[c + 1][d + 1], f.kind); tri(g[c][d], g[c + 1][d + 1], g[c][d + 1], f.kind); } } }
}

const rounded = (w, h, r, S = new THREE.Shape()) => { r = Math.min(r, w, h); S.moveTo(-w + r, -h); S.lineTo(w - r, -h); S.absarc(w - r, -h + r, r, -Math.PI / 2, 0); S.lineTo(w, h - r); S.absarc(w - r, h - r, r, 0, Math.PI / 2); S.lineTo(-w + r, h); S.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); S.lineTo(-w, -h + r); S.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return S; };
export const basis = w => new THREE.Matrix4().makeBasis(w.side, w.up, w.n).setPosition(w.p);
// A frame through the wall, from within to outside, and the pane.
export function windowFrame(w, from, to, rim = .13) { const S = rounded(w.w + rim, w.h + rim, w.round + rim); S.holes.push(rounded(w.w - .03, w.h - .03, w.round, new THREE.Path()));
  return new THREE.ExtrudeGeometry(S, { depth: to - from, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, from).applyMatrix4(basis(w)); }
export const windowPane = (w, z = .12) => new THREE.ShapeGeometry(rounded(w.w, w.h, w.round), 6).translate(0, 0, z).applyMatrix4(basis(w));
export { SKIN };
