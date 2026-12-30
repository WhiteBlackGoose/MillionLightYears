import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { far, place } from '../src/mate-marks.js';
const cam = new PerspectiveCamera(60, 2), at = (x, y, z) => place(new Vector3(x, y, z), cam, 1000, 500);
test('a mark sits on the other one, or an arrow at the edge points there', () => {
  const m = at(0, 0, -100); assert.deepEqual([m.x, m.y, m.turn], [500, 250, null]); assert.ok(at(20, 0, -100).x > 500); assert.ok(at(0, 20, -100).y < 250);
  const r = at(100, 0, -1); assert.ok(r.x > 900 && Math.abs(r.turn) < .01); const l = at(-50, 0, 80); assert.ok(l.x < 100); assert.ok(at(0, 90, 5).y < 60);
  for (const p of [at(5, 5, 100), at(-900, 700, -10)]) assert.ok(p.x > 0 && p.x < 1000 && p.y > 0 && p.y < 500);
  assert.equal(far(42.4), '42 m'); assert.equal(far(1234), '1.2 km'); assert.equal(far(15000), '15 km');
});
