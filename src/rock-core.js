// Broken rock as a real 3D solid. A piece of a split body is the parent's
// rock where the label grid of the split gives it this piece's id, minus
// every cavity; the parent is again a piece of its own parent, down to the
// original body, whose surface is a height field. That solid is meshed with
// surface nets in chunks (any shape: overhangs, tunnels, arches), never as a
// height over a direction from the centre.
import { makeHeight, noise } from './height.js';

// Label test with the cell's neighbours: an empty cell (its centre was in a
// cavity or above ground) belongs to the piece next to it, unless another
// piece touches it too.
function labelOk(c, x, y, z) {
  const g = c.grid, L = c.labels, id = c.id, r = Math.hypot(x, y, z), k = Math.floor(r / g.rmax * g.nr);
  if (k >= g.nr) return false;
  const v = Math.min(g.nv - 1, Math.floor(Math.acos(Math.max(-1, Math.min(1, y / (r || 1)))) / Math.PI * g.nv));
  const u = (Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 1) * g.nu)) % g.nu;
  const a = L[(k * g.nv + v) * g.nu + u];
  if (a === id) return true;
  if (a) return false;
  let mine = false;
  for (let dk = -1; dk <= 1; dk++) {
    const kk = k + dk; if (kk < 0 || kk >= g.nr) continue;
    for (let dv = -1; dv <= 1; dv++) {
      const vv = v + dv; if (vv < 0 || vv >= g.nv) continue;
      for (let du = -1; du <= 1; du++) {
        const b = L[(kk * g.nv + vv) * g.nu + (u + du + g.nu) % g.nu];
        if (b === id) mine = true; else if (b) return false;
      }
    }
  }
  return mine;
}

// Signed solidity (m, > 0 inside rock) of a piece's own frame, without cavities.
export function makeSolid(P) {
  const chain = []; let Q = P;
  while (Q.cut?.grid) { chain.push(Q.cut); Q = Q.cut.parent; }
  const hf = makeHeight(Q), R0 = Q.R;
  // Range of the original surface, so most samples skip the height field.
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 1500; i++) { const z = 1 - 2 * (i + .5) / 1500, rr = Math.sqrt(1 - z * z), a = i * 2.39996, h = hf(rr * Math.cos(a), z, rr * Math.sin(a), R0 * .01); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const pad = R0 * .06 + 4, rin = R0 + lo - pad, rout = R0 + hi + pad;
  // The old surface is a function of direction only: within a chunk it is
  // looked up on a lattice of directions (cube-face coordinates) at the
  // chunk's sample spacing, bilinearly, instead of once per 3D sample.
  let cache = new Map(), du = 1, ml = 1;
  const lat = (fa, iu, iv) => {
    const key = (iu * 4194304 + iv) * 6 + fa; let h = cache.get(key);
    if (h === undefined) {
      const u = iu * du, v = iv * du, w = 1 / Math.hypot(1, u, v), s = fa & 1 ? -1 : 1, ax = fa >> 1;
      const d = ax === 0 ? [s, u, v] : ax === 1 ? [v, s, u] : [u, v, s], o = { seam: 0, moist: .5 };
      h = { h: hf(d[0] * w, d[1] * w, d[2] * w, ml, o), s: o.seam || 0, m: o.moist ?? .5 }; cache.set(key, h);
    }
    return h;
  };
  const surf = (x, y, z, out) => {
    const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
    let fa, u, v;
    if (ax >= ay && ax >= az) { fa = x > 0 ? 0 : 1; u = y / ax; v = z / ax; }
    else if (ay >= az) { fa = y > 0 ? 2 : 3; u = z / ay; v = x / ay; }
    else { fa = z > 0 ? 4 : 5; u = x / az; v = y / az; }
    const fu = u / du, fv = v / du, iu = Math.floor(fu), iv = Math.floor(fv), tu = fu - iu, tv = fv - iv;
    const a = lat(fa, iu, iv), b = lat(fa, iu + 1, iv), c = lat(fa, iu, iv + 1), e = lat(fa, iu + 1, iv + 1);
    if (out) { const n = tu < .5 ? (tv < .5 ? a : c) : (tv < .5 ? b : e); out.seam = n.s; out.moist = n.m; }
    return (a.h + (b.h - a.h) * tu) * (1 - tv) + (c.h + (e.h - c.h) * tu) * tv;
  };
  const f = (x, y, z, minL, out) => {
    for (const c of chain) { x += c.c[0]; y += c.c[1]; z += c.c[2]; if (!labelOk(c, x, y, z)) return -Math.max(minL, .3); }
    const l = Math.hypot(x, y, z) || 1;
    if (!out) { if (l < rin) return rin - l + pad; if (l > rout) return rout - l - pad; }
    if (out) out.h = l - R0;
    return R0 + surf(x, y, z, out) - l;
  };
  // Before each chunk: the lattice spacing that matches its samples.
  f.begin = cs => { cache = new Map(); du = cs * 1.5 / R0; ml = cs * 2; };
  return f;
}

const holeD = (h, x, y, z) => {
  const dx = x - h[0], dy = y - h[1], dz = z - h[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), r = h[3];
  // Blasted, not machined: the wall is rough, only ever outward of the cavity.
  if (d > r * 1.25 || d < r * .75) return d - r;
  const s = 2.2 / r, n = noise(dx * s + h[0] * .01, dy * s, dz * s, 31) * .6 + noise(dx * s * 2.6, dy * s * 2.6 + h[1] * .01, dz * s * 2.6, 32) * .3;
  return d - r * (1 + .08 * Math.max(0, n + .4));
};

// One chunk: n^3 cells of size cs from corner o (piece frame). Positions are
// relative to o. Neighbouring chunks of the same size join exactly.
export function meshChunk(solid, holes, o, cs, n, Rf) {
  solid.begin?.(cs);
  const M = n + 3, D = new Float32Array(M * M * M), at = (i, j, k) => (k * M + j) * M + i;
  const ox = o[0] - cs, oy = o[1] - cs, oz = o[2] - cs, m = cs * 1.5;
  const near = holes.filter(h => {
    const r = h[3] * 1.3 + m, cx = Math.max(o[0] - cs, Math.min(o[0] + (n + 1) * cs, h[0])), cy = Math.max(o[1] - cs, Math.min(o[1] + (n + 1) * cs, h[1])), cz = Math.max(o[2] - cs, Math.min(o[2] + (n + 1) * cs, h[2]));
    return (cx - h[0]) ** 2 + (cy - h[1]) ** 2 + (cz - h[2]) ** 2 < r * r;
  });
  // Nearest cavity wall: plain spheres, then the roughness of the nearest
  // one only, and only close to its wall.
  let lastH = null;
  const holesD = (x, y, z) => {
    let d = Infinity, hb = null;
    for (let t = 0; t < near.length; t++) { const h = near[t], dx = x - h[0], dy = y - h[1], dz = z - h[2], e = Math.sqrt(dx * dx + dy * dy + dz * dz) - h[3]; if (e < d) { d = e; hb = h; } }
    lastH = hb;
    return hb && Math.abs(d) < hb[3] * .25 ? holeD(hb, x, y, z) : d;
  };
  // Cavities that swallow the whole chunk: nothing to mesh.
  const half = n * cs * .5, cx = o[0] + half, cy = o[1] + half, cz = o[2] + half, rad = half * 1.8;
  for (const h of near) if (Math.hypot(cx - h[0], cy - h[1], cz - h[2]) + rad < h[3]) return { empty: true, skip: true };
  const sample = (i, j, k) => {
    const x = ox + i * cs, y = oy + j * cs, z = oz + k * cs;
    const d = holesD(x, y, z);
    return d > -cs * 3 ? Math.min(d, solid(x, y, z, cs)) : d;
  };
  // A coarse lattice first (every 4th sample); blocks that are far from the
  // surface by it are filled in by interpolation, the rest sampled fully.
  const B = 4, nb = Math.ceil((M - 1) / B), L = nb + 1, Cg = new Float32Array(L * L * L), cat = (a, b, c) => (c * L + b) * L + a, lim = B * cs * 2.2;
  const ci = a => Math.min(a * B, M - 1);
  for (let c = 0; c < L; c++) for (let b = 0; b < L; b++) for (let a = 0; a < L; a++) Cg[cat(a, b, c)] = sample(ci(a), ci(b), ci(c));
  const done = new Uint8Array(M * M * M);
  for (let c = 0; c < nb; c++) for (let b = 0; b < nb; b++) for (let a = 0; a < nb; a++) {
    const i0 = ci(a), j0 = ci(b), k0 = ci(c), i1 = ci(a + 1), j1 = ci(b + 1), k1 = ci(c + 1);
    const v = [Cg[cat(a, b, c)], Cg[cat(a + 1, b, c)], Cg[cat(a, b + 1, c)], Cg[cat(a + 1, b + 1, c)], Cg[cat(a, b, c + 1)], Cg[cat(a + 1, b, c + 1)], Cg[cat(a, b + 1, c + 1)], Cg[cat(a + 1, b + 1, c + 1)]];
    let far = true; for (const x of v) if (Math.abs(x) < lim || (x > 0) !== (v[0] > 0)) { far = false; break; }
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const w = at(i, j, k); if (done[w] === 2) continue;
      if (far) { if (done[w]) continue; const fx = (i - i0) / ((i1 - i0) || 1), fy = (j - j0) / ((j1 - j0) || 1), fz = (k - k0) / ((k1 - k0) || 1);
        const x00 = v[0] + (v[1] - v[0]) * fx, x10 = v[2] + (v[3] - v[2]) * fx, x01 = v[4] + (v[5] - v[4]) * fx, x11 = v[6] + (v[7] - v[6]) * fx;
        D[w] = (x00 + (x10 - x00) * fy) + ((x01 + (x11 - x01) * fy) - (x00 + (x10 - x00) * fy)) * fz; done[w] = 1; }
      else { D[w] = sample(i, j, k); done[w] = 2; }
    }
  }
  let pos = 0, neg = 0, minA = Infinity;
  for (let w = 0; w < D.length; w++) { const d = D[w]; if (d > 0) pos++; else neg++; const a = Math.abs(d); if (a < minA) minA = a; }
  // Which octants (the finer chunks) hold any surface: the others are
  // solid rock or empty space all through and are never meshed.
  let kids = 0; const h2 = n >> 1;
  for (let q = 0; q < 8; q++) {
    const i0 = (q & 1) * h2, j0 = (q >> 1 & 1) * h2, k0 = (q >> 2 & 1) * h2;
    let p = false, m = false, near = false;
    for (let k = k0; k <= k0 + h2 + 2 && !near; k++) for (let j = j0; j <= j0 + h2 + 2 && !near; j++) for (let i = i0; i <= i0 + h2 + 2; i++) {
      const d = D[at(i, j, k)]; if (d > 0) p = true; else m = true; if ((p && m) || Math.abs(d) < cs * 1.5) { near = true; break; }
    }
    if (near) kids |= 1 << q;
  }
  if (!pos || !neg) return { empty: true, skip: minA > cs * 3, kids };
  // Surface nets: one vertex per cell the surface crosses, at the mean of
  // the crossings on its edges.
  const C = M - 1, vid = new Int32Array(C * C * C).fill(-1), P = [], Nn = [];
  const E = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
  for (let k = 0; k < C; k++) for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const e of E) {
      const a = D[at(i + e[0], j + e[1], k + e[2])], b = D[at(i + e[3], j + e[4], k + e[5])];
      if ((a > 0) === (b > 0)) continue;
      const t = a / (a - b);
      sx += e[0] + (e[3] - e[0]) * t; sy += e[1] + (e[4] - e[1]) * t; sz += e[2] + (e[5] - e[2]) * t; c++;
    }
    if (!c) continue;
    vid[(k * C + j) * C + i] = P.length / 3;
    P.push((i + sx / c - 1) * cs, (j + sy / c - 1) * cs, (k + sz / c - 1) * cs);
    // Outward normal: down the solidity gradient over the cell.
    const g = (di, dj, dk) => D[at(i + di, j + dj, k + dk)];
    const gx = g(1, 0, 0) - g(0, 0, 0) + g(1, 1, 0) - g(0, 1, 0) + g(1, 0, 1) - g(0, 0, 1) + g(1, 1, 1) - g(0, 1, 1);
    const gy = g(0, 1, 0) - g(0, 0, 0) + g(1, 1, 0) - g(1, 0, 0) + g(0, 1, 1) - g(0, 0, 1) + g(1, 1, 1) - g(1, 0, 1);
    const gz = g(0, 0, 1) - g(0, 0, 0) + g(1, 0, 1) - g(1, 0, 0) + g(0, 1, 1) - g(0, 1, 0) + g(1, 1, 1) - g(1, 1, 0);
    const il = 1 / (Math.hypot(gx, gy, gz) || 1); Nn.push(-gx * il, -gy * il, -gz * il);
  }
  // Quads across every sign-changing edge this chunk owns.
  const I = [], cell = (i, j, k) => vid[(k * C + j) * C + i];
  for (let k = 1; k <= n; k++) for (let j = 1; j <= n; j++) for (let i = 1; i <= n; i++) {
    const s0 = D[at(i, j, k)] > 0;
    for (let a = 0; a < 3; a++) {
      const s1 = D[at(i + (a === 0), j + (a === 1), k + (a === 2))] > 0;
      if (s0 === s1) continue;
      // The four cells around the edge, in the order of the other two axes (cyclic).
      let q;
      if (a === 0) q = [cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k)];
      else if (a === 1) q = [cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1)];
      else q = [cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k)];
      if (q[0] < 0 || q[1] < 0 || q[2] < 0 || q[3] < 0) continue;
      if (s0) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }
  if (!I.length) return { empty: true, skip: false, kids };
  const nv = P.length / 3, pos3 = new Float32Array(P), nor = new Float32Array(Nn), aux = new Float32Array(nv * 4), tile = new Float32Array(nv * 3), hv = new Float32Array(nv), out = {};
  const tx = ((o[0] % 512) + 512) % 512, ty = ((o[1] % 512) + 512) % 512, tz = ((o[2] % 512) + 512) % 512;
  for (let v = 0; v < nv; v++) {
    const x = o[0] + pos3[v * 3], y = o[1] + pos3[v * 3 + 1], z = o[2] + pos3[v * 3 + 2], l = Math.hypot(x, y, z) || 1;
    // What the surface is here: the old ground (its own colours) or a
    // fresh break (cavity wall or fracture face).
    const dh = holesD(x, y, z);
    out.seam = 0; out.moist = .5; out.h = undefined;
    const ds = solid(x, y, z, cs, out), fresh = dh < ds + cs * .2 || ds < -cs * .5;
    // Heat: the cavity's own wall, and the whole fresh break beside it (a
    // fracture face between pieces is not cavity wall, but just as hot).
    hv[v] = lastH?.[4] && (dh < ds + cs * .2 || fresh && dh < lastH[3] * 1.5 + cs * 4) ? lastH[4] : 0;
    aux[v * 4] = out.h ?? l - Rf; aux[v * 4 + 1] = fresh ? .2 : out.moist ?? .5; aux[v * 4 + 2] = fresh ? (dh < ds + cs * .2 && lastH?.[4] ? -.9 : -.55) : out.seam ?? 0; aux[v * 4 + 3] = Math.abs(y / l);
    tile[v * 3] = pos3[v * 3] + tx; tile[v * 3 + 1] = pos3[v * 3 + 1] + ty; tile[v * 3 + 2] = pos3[v * 3 + 2] + tz;
  }
  const idx = nv > 65535 ? new Uint32Array(I) : new Uint16Array(I);
  return { empty: false, pos: pos3, nor, aux, tile, idx, kids, heat: hv };
}
