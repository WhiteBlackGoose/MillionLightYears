// Sitting down on what is made for it: chairs, sofas, stools, benches.
import { Vector3, Quaternion, Matrix4, MathUtils } from 'three';
import { FEET } from './body.js';
import { roomAt } from './plan.js';
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), q0 = new Quaternion();
const HIP = .6; // from the soles of a standing suit to the underside of a seated one
const REACH = 1.75;
// m: the middle of the seat's top, y up, looking along -z.
export function makeSeat(m, room) { const p = new Vector3(), q = new Quaternion(); m.decompose(p, q, new Vector3()); return { p, q, room, at: p.clone().addScaledVector(Y.clone().applyQuaternion(q), FEET - HIP) }; }
// A bed: m is the floor under its middle, the pillow toward -x. One lies on the
// back, the head on the pillow, and gets up beside it.
export function makeBunk(m, room) {
  const p = new Vector3(), up = new Quaternion(); m.decompose(p, up, new Vector3()); const w = (x, y, z) => new Vector3(x, y, z).applyMatrix4(m), a = w(0, 0, 0), x = w(1, 0, 0).sub(a), y = w(0, 1, 0).sub(a), z = w(0, 0, 1).sub(a);
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(z, x.clone().negate(), y.clone().negate()));
  return { p, q, room, lie: true, at: w(.05, 1.56, 0), stand: w(.2, FEET, 1.45), facing: up.clone().multiply(new Quaternion().setFromAxisAngle(Y, Math.PI)) };
}
export function lieDown(I, b) { sitDown(I, b); I.sit.from.copy(b.stand); I.pitch = -.12; }
// taken(s): somebody else sits there.
export function seatNear(seats, p, taken = null) { let best = null, d = REACH; for (const s of seats) { const l = s.at.distanceTo(p); if (l < d && !taken?.(s)) { d = l; best = s; } } return best; }
export function sitDown(I, s) { I.sit = { seat: s, from: I.p.clone() }; I.p.copy(s.at); I.v.set(0, 0, 0); I.spin.set(0, 0, 0); I.q.copy(s.q); I.body.copy(s.q); I.pitch = 0; I.boom = undefined; I.jets = null; }
// Back to where one stood: that place was free.
export function standUp(I) { if (!I.sit) return; const b = I.sit.seat; if (b.lie) { I.q.copy(b.facing); I.body.copy(b.facing); I.pitch = 0; } I.p.copy(I.sit.from); I.v.set(0, 0, 0); I.boom = undefined; I.sit = null; }
export function stepSit(I, inp) {
  if (inp.f || inp.r || inp.u) { standUp(I); return; }
  I.free = false; I.ground = true; I.wasHeavy = true; I.v.set(0, 0, 0); I.p.copy(I.sit.seat.at); I.body.copy(I.sit.seat.q);
  I.q.multiply(q0.setFromAxisAngle(Y, inp.dyaw)).normalize(); I.pitch = MathUtils.clamp(I.pitch + inp.dpitch, -1.45, 1.45); I.room = roomAt(I.p);
}
