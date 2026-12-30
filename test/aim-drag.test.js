import test from 'node:test';
import assert from 'node:assert/strict';
import { beginAim, beginLook, dragLook, endLook, REACH } from '../src/free-look.js';
const view = a => a.yaw + (a.orbit?.yaw || 0);
test('dragging while firing moves the view, and it stays when let go', () => {
  const w = { yaw: 1, pitch: 0 }; beginAim(w); for (let i = 0; i < 100; i++) assert.ok(dragLook(w, 5, 2)); const y = view(w), p = w.pitch + w.orbit.pitch;
  assert.ok(Math.abs(y - (1 - 500 * .0035)) < 1e-9); assert.ok(Math.abs(w.orbit.yaw) <= REACH + 1e-9); endLook(w); assert.equal(w.orbit, null); assert.ok(Math.abs(w.yaw - y) < 1e-9 && Math.abs(w.pitch - p) < 1e-9);
});
test('afloat it is handed to the body as mouse counts; with free hands the view still swings back', () => {
  const s = { eva: {}, pitch: 0, mx: 0, my: 0 }; beginAim(s); dragLook(s, 100, 0); endLook(s); assert.ok(Math.abs(-s.mx * .0022 + .35) < 1e-9);
  const f = { yaw: 0, pitch: 0 }; beginLook(f); dragLook(f, 100, 0); endLook(f); assert.equal(f.yaw, 0); assert.ok(f.orbit);
});
