import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { frame, toMap, fromMap } from '../src/ground-map.js';
test('the map: north up, distances true, there and back', () => {
  const R = 5e6, F = frame(new Vector3(1, 0, 0)), p = fromMap(F, 0, 1000, R); assert.ok(p.y > 0 && Math.abs(p.z) < 1e-9); // north is +y
  for (const [x, y] of [[300, 400], [-2e5, 1e6], [0, 0], [9e6, -4e6]]) { const q = toMap(F, fromMap(F, x, y, R).multiplyScalar(R + 90), R); assert.ok(Math.hypot(q.x - x, q.y - y) < 1, JSON.stringify([x, y, q])); }
  const pole = frame(new Vector3(0, 1, 0)); assert.ok(Math.abs(pole.e.length() - 1) < 1e-9);
});
