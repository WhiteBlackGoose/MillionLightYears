import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V } from 'three';
import { weight, MOST } from '../src/station/felt.js';
import { newBody, stepBody } from '../src/station/body.js';
const none = new V();
test('weight aboard: the planet\'s way and strength, engines on top, none far out', () => {
  const at = (r, had) => weight(new V(9.8 / r / r, 0, 0), none, had); assert.deepEqual(at(1).toArray(), [9.8, 0, 0]); assert.ok(Math.abs(at(2).x - 2.45) < 1e-9); assert.equal(at(6), null); assert.ok(at(6, true));
  assert.ok(Math.abs(weight(none, new V(3, -5, 2)).y + 5 / 2.25) < 1e-9); const both = weight(new V(6.6, 0, 0), new V(0, -78, 0)); assert.ok(both.x > 1.6 * -both.y, 'the planet outweighs full thrust'); assert.equal(weight(none, new V(3, 5, 2)), null);
  assert.ok(Math.abs(weight(new V(400, 0, 0), none).length() - MOST) < 1e-9); const l = weight(new V(1, -9.8, 0), none); assert.equal(l.x, 0); assert.ok(l.y < -9.8);
});
test('with a planet abeam one stands on the wall', () => {
  const I = newBody(); I.buck = false; I.p.set(0, 120, 3); for (let i = 0; i < 400; i++) stepBody(I, new V(9.8, 0, 0), { f: 0, r: 0, u: 0, roll: 0, dyaw: 0, dpitch: 0 }, 1 / 60, 1, null);
  assert.ok(I.ground); assert.ok(I.p.x > 8); assert.ok(new V(0, 1, 0).applyQuaternion(I.body).x < -.95);
});
