// Outside the ship in free fall, on a safety line. Everything is in the
// ship's own metres (plan.js), so that the ship's flight carries one along.
import { place } from './place.js';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { cameraOrbit } from '../free-look.js';
import { stretch, twist } from './body.js';
import { VOLS, volDist, SKIN, LOCK } from './plan.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), q0 = new Quaternion(), H = .02;
export const LINE = 130; // metres on the winch

const lk = () => place.now?.lock || LOCK;
const slab = (v, a, b) => Math.max(a - v, v - b);
// The airlock with its way out through the hull: negative within.
export const lockDist = (x, y, z, outer = true) => { const L = lk(), v = y - L.floor, room = Math.max(Math.abs(x) - L.w, slab(v, 0, L.h), slab(z, L.out, L.in));
  return outer ? Math.min(room, Math.max(Math.abs(x) - L.dw, slab(v, .06, L.dh), slab(z, L.far ?? -15, L.out + (L.deep ?? 3.5)))) : room; };
// The hull as one goes round it: positive outside.
export function hullDist(x, y, z) { if (place.now) return place.now.out(x, y, z); let d = Math.max(Math.abs(x) - 2.05, slab(y, -44.15, -40.3), slab(z, -12.75, -11)); for (const v of VOLS) { const q = volDist(v, x, y, z, SKIN); if (q < d) d = q; } return d; }
// Where there is room outside or in the open lock: negative; walls: positive.
export const spaceDist = (x, y, z) => Math.min(lockDist(x, y, z), -hullDist(x, y, z));
export function spaceNormal(p, out = V()) { const f = spaceDist; out.set(f(p.x - H, p.y, p.z) - f(p.x + H, p.y, p.z), f(p.x, p.y - H, p.z) - f(p.x, p.y + H, p.z), f(p.x, p.y, p.z - H) - f(p.x, p.y, p.z + H)); return out.lengthSq() < 1e-12 ? out.set(0, 0, -1) : out.normalize(); }
export const inLock = p => lockDist(p.x, p.y, p.z, false) < .1;

// ---- the line: a chain of points that keeps its length, lies round corners,
// and is paid out and taken in by the winch so that little of it hangs loose.
const FRONT = V(0, LOCK.mid.y, -15.5), BITS = 80, R = .045;
export class Line {
  constructor(from, to) { this.from = from.clone(); this.p = Array.from({ length: BITS + 1 }, (_, i) => from.clone().lerp(to, i / BITS)); this.o = this.p.map(q => q.clone()); this.L = Math.max(2, from.distanceTo(to) * 1.06 + .6); this.path = this.L; this.over = 0; }
  step(end, dt, reel = 0) {
    const { p, o } = this, n = V(), d = V(), keep = Math.exp(-dt * 1.1);
    for (let i = 1; i < BITS; i++) { d.copy(p[i]).sub(o[i]).multiplyScalar(keep); o[i].copy(p[i]); p[i].add(d); }
    for (let i = 1; i < BITS; i++) p[i].addScaledVector(n.copy(p[i - 1]).add(p[i + 1]).multiplyScalar(.5).sub(p[i]), .12);
    p[0].copy(this.from); p[BITS].copy(end); const rest = this.L / BITS;
    for (let k = 0; k < 10; k++) { const back = k % 2;
      for (let j = 0; j < BITS; j++) { const i = back ? j : BITS - 1 - j, a = p[i], b = p[i + 1]; d.copy(b).sub(a); const l = d.length(); if (l <= rest || l < 1e-6) continue; const e = (l - rest) / l; if (i === 0) b.addScaledVector(d, i + 1 === BITS ? 0 : -e); else if (i + 1 === BITS) a.addScaledVector(d, e); else { a.addScaledVector(d, e / 2); b.addScaledVector(d, -e / 2); } } }
    for (let i = 1; i < BITS; i++) { const e = spaceDist(p[i].x, p[i].y, p[i].z) + R; if (e > 0) { p[i].addScaledVector(spaceNormal(p[i], n), Math.min(e, .6)); o[i].lerp(p[i], .5); } }
    let path = 0; for (let i = 0; i < BITS; i++) path += p[i].distanceTo(p[i + 1]); this.path = path;
    // The winch: quick to give, slow to take, at most LINE; reeling it pulls.
    const want = MathUtils.clamp(path * 1.04 + .4, 2, LINE);
    this.L = reel ? Math.max(2, Math.min(this.L, path + .3) - reel * dt) : want > this.L ? Math.min(want, this.L + 16 * dt) : Math.max(want, this.L - 2.2 * dt);
    this.over = Math.max(0, path - (this.L >= LINE - .01 ? LINE : 1e9)); return this;
  }
  // The way along the line from its end, looking `ahead` metres down it.
  lead(ahead = 1.4, out = V()) { let i = BITS, l = 0; while (i > 0 && l < ahead) { l += this.p[i].distanceTo(this.p[i - 1]); i--; } return out.copy(this.p[i]).sub(this.p[BITS]); }
}

// I: the body (body.js). inp as in stepBody. touch(p, r): pushes a ball out of
// the finer parts of the hull, true if it did. line: a Line; reel: come home.
export function stepSpace(I, inp, dt, line, { reel = false, touch = null } = {}) {
  if (I.pitch) { I.q.multiply(q0.setFromAxisAngle(X, I.pitch)); I.pitch = 0; }
  I.free = true; I.wasHeavy = false; I.ground = false;
  I.spin.z += (inp.roll * 1.4 - I.spin.z) * (1 - Math.exp(-dt * 3.5));
  I.q.multiply(q0.setFromAxisAngle(Y, inp.dyaw)).multiply(q0.setFromAxisAngle(X, inp.dpitch)).multiply(q0.setFromAxisAngle(Z, I.spin.z * dt)).normalize();
  const gap = -spaceDist(I.p.x, I.p.y, I.p.z), near = gap < 1.3, a = V(inp.r, inp.u, -inp.f), any = a.lengthSq() > 0, jets = V();
  if (any) a.normalize().applyQuaternion(I.q);
  const top = inp.run ? 11 : 5.5, gain = inp.run ? 5.5 : 3;
  if (reel) { // the winch pulls along the line, slower round the door
    // A body is wider than the line: near the lock, first to a point before the
    // door, then straight in.
    const L = lk(), F = L.front || FRONT, y0 = L.mid.y, before = Math.abs(I.p.x) < .75 && Math.abs(I.p.y - y0) < .75 && I.p.z < (L.apron ?? -11) || lockDist(I.p.x, I.p.y, I.p.z) < -.3, to = V(), d = I.p.distanceTo(F);
    if (before && d < 14) to.copy(L.mid).sub(I.p).clampLength(0, d < 2 || I.p.z > F.z ? 1.6 : 3);
    else if (d < 11) to.copy(F).sub(I.p).clampLength(.8, 2.4);
    else { line.lead(1.4, to); const l = to.length(); if (l > 1e-3) to.multiplyScalar(MathUtils.clamp(d * .4, 2, 9) / l); }
    const dv = to.sub(I.v), m = dv.length(); if (m > 0) I.v.addScaledVector(dv, Math.min(1, 5 * dt / m)); }
  else if (any) { const along = I.v.dot(a); if (along < top) { I.v.addScaledVector(a, Math.min(gain * dt, top - along)); jets.copy(a).multiplyScalar(gain); }
    const side = I.v.clone().addScaledVector(a, -I.v.dot(a)); I.v.addScaledVector(side, -(1 - Math.exp(-dt * .7))); }
  else I.v.multiplyScalar(Math.exp(-dt * (near ? 1.3 : .06))); // a hand on the hull; out there, nothing slows one down
  // At its end the line gives a little, then turns one round.
  if (line.over > 0) { const to = line.lead(1), l = to.length(); if (l > 1e-3) { to.divideScalar(l); const out = -I.v.dot(to); I.v.addScaledVector(to, (line.over * 7 + Math.max(0, out) * 3.2) * dt); } }
  I.push = any; I.near = near; I.stroke = near && any && !I.held ? 1 : Math.max(0, I.stroke - dt * 1.6); I.held = any; I.touch = Math.max(0, I.touch - dt);
  jets.twist = twist(I, inp.roll * 1.4); stretch(I, dt);
  const n = Math.max(1, Math.ceil(I.v.length() * dt / .16)), h = dt / n, nrm = V(), at = V(), axis = V();
  for (let s = 0; s < n; s++) { I.p.addScaledVector(I.v, h); axis.copy(Y).applyQuaternion(I.body);
    const hit = (nn, d) => { I.p.addScaledVector(nn, d); const vn = I.v.dot(nn); if (vn < 0) { if (vn < -.7) { I.bump = Math.max(I.bump || 0, -vn); I.touch = .5; } I.v.addScaledVector(nn, -vn * 1.15); } };
    for (const [o, r] of [[-.62, .32], [0, .42], [.62, .32]]) { at.copy(I.p).addScaledVector(axis, o); const d = spaceDist(at.x, at.y, at.z) + r; if (d > 0) hit(spaceNormal(at, nrm), Math.min(d, .5)); } }
  if (touch) for (const [o, r] of [[-.62, .3], [0, .4], [.62, .3]]) { axis.copy(Y).applyQuaternion(I.body); at.copy(I.p).addScaledVector(axis, o); const b = at.clone(); if (!touch(at, r)) continue; const d = at.sub(b), l = d.length(); if (l < 1e-4) continue; d.divideScalar(l); I.p.addScaledVector(d, Math.min(l, .4)); const vn = I.v.dot(d); if (vn < 0) I.v.addScaledVector(d, -vn * 1.1); }
  return jets;
}

// The eye outside: at the visor, or behind the shoulder, never in the hull.
export function spaceView(I, dt, pov) {
  const up = Y.clone().applyQuaternion(I.body), feet = I.p.clone().addScaledVector(up, -1.045), view = I.q.clone(), orbit = cameraOrbit(I, dt);
  // Looking around with the button held: only the camera turns, as everywhere else.
  if (orbit) view.multiply(new Quaternion().setFromAxisAngle(Y, orbit.yaw)).multiply(new Quaternion().setFromAxisAngle(V(1, 0, 0), orbit.pitch));
  if (pov) return { feet, eye: feet.clone().addScaledVector(up, 1.65).addScaledVector(V(0, 0, -1).applyQuaternion(I.q), .13), view, visible: true };
  const target = I.p.clone().addScaledVector(Y.clone().applyQuaternion(I.q), .6), arm = V(.22, .1, 1).normalize().applyQuaternion(view); let reach = 0;
  for (let i = 1; i <= 24; i++) { const d = 4.6 * i / 24; if (spaceDist(target.x + arm.x * d, target.y + arm.y * d, target.z + arm.z * d) > -.24) break; reach = d; }
  I.boom = Math.min(reach, MathUtils.damp(I.boom ?? reach, reach, 4, dt));
  return { feet, eye: target.addScaledVector(arm, I.boom), view, visible: I.boom > .6 };
}
