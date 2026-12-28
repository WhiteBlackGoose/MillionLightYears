// Splitting an asteroid in two. Each half becomes a real body with its own
// height field (see fragmentHeight in height.js), so it can be landed on,
// lasered again and split further. The halves keep the parent's orbit and
// drift apart from the split point with a small, mass dependent kick.
import { makeSolid } from './rock-core.js';
import * as THREE from 'three';
import { bodyMass } from './data.js';
import { makeHeight, labelIndex } from './height.js';

const V = (...a) => new THREE.Vector3(...a);
const G = 6.674e-11;

// Volume of the part of a unit sphere with dot(p,n) < k.
const capFraction = k => { const h = 1 + k; return h * h * (3 - h) / 4; };

// b: body, n: unit normal in the body frame, off: plane offset as a fraction
// of R, t: simulation time, energy: extra separation speed factor.
// Attitude of a body at time t (fragments tumble from their split pose).
export function spinAt(b, t, q = new THREE.Quaternion()) {
  if (!b.spinW) return q.copy(b.spin0 || b.spinQ);
  q.setFromAxisAngle(b.spinAx, (b.spinW * (t - (b.spinT0 || 0))) % (Math.PI * 2));
  return b.spin0 ? q.multiply(b.spin0) : q;
}
export function splitBody(b, n, off, t, energy = 1, given = null) {
  const att = spinAt(b, t);
  const R = b.R, mass = b.mass ||= bodyMass(b), vesc = Math.sqrt(2 * G * mass / R);
  // Separation: about escape speed, so the halves really part, plus a
  // little from the blast. Small rocks fly apart faster than they would
  // from gravity alone, big ones never more than a few dozen m/s.
  // given: separation speed from the energy of the blow (laser.js); the
  // halves at least escape each other.
  const speed = given != null ? Math.min(150, Math.max(vesc * 1.1, given)) : Math.min(60, vesc * (1.1 + .4 * energy) + (4 + R * .004) * energy);
  // Seeded from the name, so a saved split replays identically.
  let seed = 9; for (const ch of b.name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const parts = [];
  for (const side of [1, -1]) {
    // Kept half: side*dot(p,n) < side*off*R. Its normal points at the other half.
    const nn = n.clone().multiplyScalar(side), k = side * off;
    const frac = capFraction(k), Rf = R * Math.cbrt(frac);
    // Centre halfway between the plane and the far side of the sphere.
    const c = nn.clone().multiplyScalar((k * R - R) * .5);
    const P = { ...b.P, key: `${b.P.key || b.P.seed}/${side > 0 ? 'a' : 'b'}${Math.round(t)}`, R: Rf, cut: { parent: b.P, c: c.toArray(), n: nn.toArray(), off: k * R } };
    const f = Object.assign(Object.create(Object.getPrototypeOf(b)), b, {
      name: b.name + (side > 0 ? 'a' : 'b'), P, R: Rf, mass: mass * frac,
      hMin: -Rf * .95, hMax: R * 1.6 + Math.max(0, b.hMax) - Rf + R * .1,
      terrain: null, group: null, sync: null, changes: { cuts: [], objects: {} }, recordChanges: null,
      pos: V(), prev: V(), vel: V(), sunDir: b.sunDir.clone(), spinQ: new THREE.Quaternion(), spinQp: new THREE.Quaternion(),
      laserHeat: 0, fragment: true, g: (b.g || 1) * Math.cbrt(frac)
    });
    // World offset of the new centre at the split, plus the separation.
    const offW = c.clone().applyQuaternion(att), dir = nn.clone().negate().applyQuaternion(att);
    const kick = b.kick || { off: V(), v: V(), t0: t };
    f.kick = {
      off: kick.off.clone().addScaledVector(kick.v, t - kick.t0).add(offW),
      v: kick.v.clone().addScaledVector(dir, speed * (1 - frac)),
      t0: t
    };
    // Tumble: start from the parent's attitude, spin up a little.
    f.spin0 = att.clone();
    f.spinT0 = t;
    const th = rand() * 6.2832, z = rand() * 2 - 1, rr = Math.sqrt(1 - z * z);
    f.spinAx = V(rr * Math.cos(th), z, rr * Math.sin(th));
    f.spinW = (b.spinW || 0) * .5 + (rand() - .5) * speed / R * .6;
    parts.push(f);
  }
  return parts;
}

// Position of the orbit point the kick is measured from (no kick applied).
export function kickAt(b, t, out = V()) {
  const k = b.kick;
  if (!k) return out.set(0, 0, 0);
  return out.copy(k.off).addScaledVector(k.v, t - k.t0);
}

// ---- Emergent break-up. Nothing decides that a body breaks: its solid
// rock (under the surface, outside every cavity blasted into it) is sampled
// on a spherical grid and flood-filled. When the cavities have cut it
// through, there is more than one connected piece, and each becomes a body.
const NU = 96, NV = 48, NR = 32, NA = NU * NV;
const DIRS = new Float32Array(NA * 3), SIN = new Float32Array(NV);
for (let v = 0; v < NV; v++) { const th = (v + .5) / NV * Math.PI; SIN[v] = Math.sin(th); for (let u = 0; u < NU; u++) { const ph = (u + .5) / NU * 2 * Math.PI, i = (v * NU + u) * 3; DIRS[i] = Math.sin(th) * Math.cos(ph); DIRS[i + 1] = Math.cos(th); DIRS[i + 2] = Math.sin(th) * Math.sin(ph); } }

// F (optional): [x,y,z,r] fracture zone of a blast in the body frame, rock
// shattered by its pressure wave. When removing it disconnects the body,
// the bridges it crossed have failed: the zone is shared out between the
// pieces along a rough fracture face, and each piece's contact with it is
// where the blast pushes it.
export function components(b, F = null) {
  const R = b.R, holes = (b.changes?.holes || []);
  const rmax = R + Math.max(0, b.hMax || 0) + R * .02, g = { nu: NU, nv: NV, nr: NR, rmax };
  const dr = rmax / NR, cell = dr;
  const big = holes.filter(h => h[3] > cell * .35);
  if (!big.length && !F) return null;
  // Surface radius per direction: depends only on the height field, kept.
  // A piece of a piece: its rock is tested in 3D directly (rock-core.js),
  // not through nested height fields (seconds per split, deep down).
  const nested = !!b.P.cut?.grid, sol = nested ? (b._sol ||= makeSolid(b.P)) : null;
  if (nested) { sol.begin(cell); b._S = null; }
  else if (!b._S || b._Sr !== rmax) { const H = makeHeight(b.P); b._S = new Float32Array(NA); for (let i = 0; i < NA; i++) b._S[i] = R + H(DIRS[i * 3], DIRS[i * 3 + 1], DIRS[i * 3 + 2], 4); b._Sr = rmax; }
  const S = b._S, n = NA * NR, solid = new Uint8Array(n), zone = new Uint8Array(n);
  for (let k = 0; k < NR; k++) {
    const r = (k + .5) * dr, lo = r - dr, hi = r + dr;
    const shell = big.filter(h => { const d = Math.hypot(h[0], h[1], h[2]); return d + h[3] > lo && d - h[3] < hi; });
    for (let i = 0; i < NA; i++) {
      if (S && r >= S[i]) continue;
      const x = DIRS[i * 3] * r, y = DIRS[i * 3 + 1] * r, z = DIRS[i * 3 + 2] * r;
      let open = false;
      for (const h of shell) { const dx = x - h[0], dy = y - h[1], dz = z - h[2]; if (dx * dx + dy * dy + dz * dz < h[3] * h[3]) { open = true; break; } }
      if (open) continue;
      if (sol && sol(x, y, z, cell) <= 0) continue;
      const j = k * NA + i;
      if (F && (x - F[0]) ** 2 + (y - F[1]) ** 2 + (z - F[2]) ** 2 < F[3] * F[3]) zone[j] = 1; else solid[j] = 1;
    }
  }
  const at = (k, v, u) => (k * NV + v) * NU + ((u % NU) + NU) % NU;
  const around = (i, out) => {
    const k = Math.floor(i / NA), v = Math.floor(i / NU) % NV, u = i % NU;
    out[0] = k + 1 < NR ? at(k + 1, v, u) : -1; out[1] = k > 0 ? at(k - 1, v, u) : -1; out[2] = at(k, v, u + 1); out[3] = at(k, v, u - 1);
    out[4] = v + 1 < NV ? at(k, v + 1, u) : at(k, v, u + NU / 2); out[5] = v > 0 ? at(k, v - 1, u) : at(k, v, u + NU / 2);
    return k;
  };
  const labels = new Uint8Array(n), stack = new Int32Array(n), nb = new Int32Array(6), comps = [];
  for (let s0 = 0; s0 < n; s0++) {
    if (!solid[s0] || labels[s0] || comps.length >= 250) continue;
    const id = comps.length + 1, c = { id };
    let sp = 0; stack[sp++] = s0; labels[s0] = id;
    while (sp) { const i = stack[--sp]; around(i, nb); for (const j of nb) if (j >= 0 && solid[j] && !labels[j]) { labels[j] = id; stack[sp++] = j; } }
    comps.push(c);
  }
  // The innermost shell is one small ball: whatever touches it is one piece.
  const root = new Uint8Array(comps.length + 1); for (let i = 0; i <= comps.length; i++) root[i] = i;
  let inner = 0;
  for (let i = 0; i < NA; i++) { const l = labels[i]; if (!l) continue; if (!inner) inner = l; else root[l] = inner; }
  for (let i = 0; i < n; i++) if (labels[i]) labels[i] = root[labels[i]];
  // Volumes (r^2 sin) and centroids.
  const acc = new Map(), add = (l, i, key = 'vol') => {
    const k = Math.floor(i / NA), v = Math.floor(i / NU) % NV, a = (i % NA) * 3, r = (k + .5) * dr, w = r * r * SIN[v];
    let c = acc.get(l); if (!c) acc.set(l, c = { id: l, vol: 0, cx: 0, cy: 0, cz: 0, touch: 0, tx: 0, ty: 0, tz: 0 });
    if (key === 'vol') { c.vol += w; c.cx += DIRS[a] * r * w; c.cy += DIRS[a + 1] * r * w; c.cz += DIRS[a + 2] * r * w; }
    else { c.touch += w; c.tx += DIRS[a] * r * w; c.ty += DIRS[a + 1] * r * w; c.tz += DIRS[a + 2] * r * w; }
  };
  for (let i = 0; i < n; i++) if (labels[i]) add(labels[i], i);
  let live = [...acc.values()];
  const total = live.reduce((a, c) => a + c.vol, 0);
  if (!total) return null;
  // Broken only if at least two pieces of real size remain apart (a stray
  // cell or two between cavities is no break-up).
  const sizable = live.filter(c => c.vol / total > .002);
  if (live.length < 2 || (sizable.length < 2 && live.reduce((a, c) => a + (c.vol / total < .002 ? c.vol : 0), 0) / total < .001)) return null;
  let zoneW = 0;
  if (F) {
    // Share the shattered zone out: grow every piece into it at once.
    let qa = [], qb = [];
    for (let i = 0; i < n; i++) if (zone[i]) { around(i, nb); for (const j of nb) if (j >= 0 && labels[j]) { labels[i] = labels[j]; add(labels[j], i, 'touch'); qa.push(i); break; } }
    while (qa.length) {
      for (const i of qa) { around(i, nb); for (const j of nb) if (j >= 0 && zone[j] && !labels[j]) { labels[j] = labels[i]; qb.push(j); } }
      qa = qb; qb = [];
    }
    for (let i = 0; i < n; i++) if (zone[i]) { const k = Math.floor(i / NA), v = Math.floor(i / NU) % NV, r = (k + .5) * dr; zoneW += r * r * SIN[v]; if (labels[i]) add(labels[i], i); }
  }
  const all = live.reduce((a, c) => a + c.vol, 0);
  for (const c of live) {
    c.frac = c.vol / all; c.c = V(c.cx / c.vol, c.cy / c.vol, c.cz / c.vol);
    c.contact = c.touch ? V(c.tx / c.touch, c.ty / c.touch, c.tz / c.touch) : null;
  }
  live.sort((a, b) => b.vol - a.vol);
  return { grid: g, labels, comps: live, cell, zoneFrac: zoneW / (all + 1e-9) };
}

// Bodies for the pieces of b (from components). blast: {c (body frame), E (J)}
// gives each piece the push of the blast on its fracture face: momentum
// along the push, spin from its offset to the piece's centre. Pieces too
// small to keep as bodies come back as crumbs (centre, size) for effects.
export function pieceBodies(b, found, t, blast = null) {
  const att = spinAt(b, t), mass = b.mass ||= bodyMass(b), R = b.R;
  let seed = 7; for (const ch of b.name) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const keep = found.comps.filter(c => c.frac > .004 && R * Math.cbrt(c.frac) > Math.max(25, found.cell * 1.5));
  const crumbs = found.comps.filter(c => !keep.includes(c)).map(c => ({ c: c.c, r: R * Math.cbrt(c.frac) }));
  if (keep.length < 1) return { parts: [], crumbs };
  const com = V(); let fsum = 0;
  for (const c of keep) { com.addScaledVector(c.c, c.frac); fsum += c.frac; }
  com.divideScalar(fsum);
  const vesc = Math.sqrt(2 * 6.674e-11 * mass / R);
  // Blast impulse on the shattered zone's rock, shared by contact area.
  const zoneMass = mass * (found.zoneFrac || 0);
  const pTot = blast && zoneMass ? Math.sqrt(2 * .1 * blast.E * zoneMass) : 0;
  const touch = keep.reduce((a, c) => a + (c.touch || 0), 0);
  const parentW = b.spinAx && b.spinW ? b.spinAx.clone().multiplyScalar(b.spinW) : V();
  const names = 'abcdefghijklmnopqrstuvwxyz';
  const ext = new Map(); { const L = found.labels, g = found.grid, dr = g.rmax / NR, cs = new Map(keep.map(c => [c.id, c.c]));
    for (let j = 0; j < L.length; j++) { const id = L[j]; if (!id) continue; const cc = cs.get(id); if (!cc) continue; const k = Math.floor(j / NA), i = j % NA, r = (k + .5) * dr, d = Math.hypot(DIRS[i * 3] * r - cc.x, DIRS[i * 3 + 1] * r - cc.y, DIRS[i * 3 + 2] * r - cc.z); if (d > (ext.get(id) || 0)) ext.set(id, d); } }
  const parts = keep.map((c, k) => {
    const frac = c.frac, Rf = R * Math.cbrt(frac), m = mass * frac;
    const P = { ...b.P, key: `${b.P.key || b.P.seed}/${names[k % 26]}${Math.round(t)}`, R: Rf, cut: { parent: b.P, c: c.c.toArray(), grid: found.grid, labels: found.labels, id: c.id } };
    // Extent straight from the label grid (sampling the piece's nested
    // height field took seconds per split on loading).
    const lo = -Rf * .5, hi = Math.max(Rf * .2, (ext.get(c.id) || Rf) + found.grid.rmax / NR - Rf);
    const holes = (b.changes?.holes || []).map(h => h[4] ? [h[0] - c.c.x, h[1] - c.c.y, h[2] - c.c.z, h[3], h[4]] : [h[0] - c.c.x, h[1] - c.c.y, h[2] - c.c.z, h[3]]).filter(h => Math.hypot(h[0], h[1], h[2]) < Rf + hi + h[3]);
    const f = Object.assign(Object.create(Object.getPrototypeOf(b)), b, {
      name: b.name + names[k % 26], P, R: Rf, mass: m,
      hMin: Math.min(lo, -Rf * .2) - Rf * .05, hMax: hi + Rf * .05,
      terrain: null, group: null, sync: null, changes: { cuts: [], objects: {}, holes }, recordChanges: null, _S: null,
      pos: V(), prev: V(), vel: V(), sunDir: b.sunDir.clone(), spinQ: new THREE.Quaternion(), spinQp: new THREE.Quaternion(),
      fragment: true, g: (b.g || 1) * Math.cbrt(frac)
    });
    // Linear and angular velocity in the body frame.
    const v = V(), w = V();
    if (pTot && c.touch && blast) {
      const at = c.contact, J = at.clone().sub(blast.c);
      if (J.lengthSq() < 1e-6) J.copy(c.c).sub(blast.c);
      J.normalize().multiplyScalar(pTot * c.touch / touch);
      v.copy(J).divideScalar(m);
      w.crossVectors(at.clone().sub(c.c), J).divideScalar(.4 * m * Rf * Rf);
      // Most of a blast's energy goes into heat and fine ejecta: whole pieces
      // part at tens of m/s, not km/s (that read as the rock teleporting away).
      const vmax = 25 + Rf * .15; if (v.length() > vmax) v.setLength(vmax);
      if (w.length() > .6) w.setLength(.6);
    }
    // Severed with no push to speak of: they still part, slowly.
    if (keep.length > 1 && v.length() < vesc * 1.2 + .3) { const away = c.c.clone().sub(com); if (away.lengthSq() > 1e-6) v.addScaledVector(away.normalize(), vesc * 1.2 + .3 - v.length()); }
    const offW = c.c.clone().applyQuaternion(att);
    const kick = b.kick || { off: V(), v: V(), t0: t };
    f.kick = { off: kick.off.clone().addScaledVector(kick.v, t - kick.t0).add(offW), v: kick.v.clone().add(v.applyQuaternion(att)), t0: t };
    f.spin0 = att.clone(); f.spinT0 = t;
    const spin = parentW.clone().add(w.applyQuaternion(att));
    if (spin.lengthSq() < 1e-12) { const th = rand() * 6.2832, z = rand() * 2 - 1, rr = Math.sqrt(1 - z * z); spin.set(rr * Math.cos(th), z, rr * Math.sin(th)).multiplyScalar(1e-4); }
    f.spinW = spin.length(); f.spinAx = spin.normalize();
    return f;
  });
  return { parts, crumbs };
}
