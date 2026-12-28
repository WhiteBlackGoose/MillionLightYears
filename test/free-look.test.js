import test from 'node:test';
import assert from 'node:assert/strict';
import { beginLook, dragLook, endLook, cameraOrbit, looking } from '../src/free-look.js';

const settle = a => { for (let i = 0; i < 300; i++) cameraOrbit(a, 1 / 60); };
test('letting go swings the view back', () => {
  const a = { pitch: 0 }; beginLook(a); dragLook(a, 200, 50); endLook(a); settle(a);
  assert.equal(a.orbit, null);
});
test('with Ctrl the view stays, ignores the mouse, can be dragged again, and returns after Ctrl', () => {
  const a = { pitch: 0 }; beginLook(a); dragLook(a, 200, 50); const { yaw, pitch } = a.orbit;
  endLook(a, true); settle(a);
  assert.equal(dragLook(a, 90, 90), false); assert.ok(looking(a));
  assert.deepEqual([a.orbit.yaw, a.orbit.pitch], [yaw, pitch]);
  beginLook(a); dragLook(a, 100, 0); endLook(a, true); settle(a);
  assert.ok(Math.abs(a.orbit.yaw - yaw + .35) < 1e-9);
  a.orbit.pinned = false; settle(a); assert.equal(a.orbit, null);
});
