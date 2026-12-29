// Turning the ship during an automatic landing, without ever spinning about
// its own axis: the nose goes to its new direction by the shortest arc, and
// the wings are levelled only while there is a clear horizon to level them to.
import { MathUtils, Quaternion, Vector3 } from 'three';
const F = new Vector3(), U = new Vector3(), side = new Vector3(), q0 = new Quaternion(), goal = new Quaternion();
// q turns toward nose direction n; up: away from the ground. S keeps the rate
// (rad/s) between calls. Returns the angle still to go.
export function turnNose(q, n, up, dt, S, max = .5) {
  F.set(0, 0, -1).applyQuaternion(q);
  // Straight behind: any arc is as short, so tip over the ship's own back.
  if (F.dot(n) < -.9995) q0.setFromAxisAngle(U.set(1, 0, 0).applyQuaternion(q), Math.PI); else q0.setFromUnitVectors(F, n);
  goal.copy(q0).multiply(q);
  const flat = 1 - n.dot(up) ** 2;
  if (flat > .1) { U.set(0, 1, 0).applyQuaternion(goal); side.set(1, 0, 0).applyQuaternion(goal); const a = Math.atan2(side.dot(up), U.dot(up)); goal.premultiply(q0.setFromAxisAngle(n, a * MathUtils.smoothstep(flat, .1, .6))); }
  const left = q.angleTo(goal), want = Math.min(max, left * 1.6); S.rate = Math.min(want, (S.rate || 0) + dt * max * .7);
  if (left > 1e-5) q.rotateTowards(goal, S.rate * dt); return left;
}
