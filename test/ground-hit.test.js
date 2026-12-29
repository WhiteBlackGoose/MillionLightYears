import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { groundHit } from '../src/combat/ground-hit.js';
const V = (x, y, z) => new Vector3(x, y, z), R = 1e5;
// Flat but for a ridge 5 m high and 6 m wide at x = 30.
const body = (holes = [], sea = false, low = 0) => ({ R, P: { sea }, terrain: { edits: { holes, height: (x, y) => { const s = x / y * R; return Math.abs(s - 30) < 3 ? 5 : low; }, holeDist: (x, y, z) => Math.min(1e9, ...holes.map(h => Math.hypot(x - h[0], y - h[1], z - h[2]) - h[3])) } } });
test('a ridge between two pictures stops the shot', () => { const t = groundHit(body(), V(0, R + 2, 0), V(60, R + 2, 0)); assert.ok(Math.abs(t * 60 - 27) < .5, String(t * 60)); assert.equal(groundHit(body(), V(0, R + 7, 0), V(60, R + 7, 0)), -1); });
test('through a tunnel, and onto its far wall', () => {
  const tunnel = Array.from({ length: 14 }, (_, i) => [24 + i, R + 2, 0, 2.5]);
  assert.equal(groundHit(body(tunnel), V(0, R + 2, 0), V(60, R + 2, 0)), -1);
  const cave = [[0, R - 10, 0, 8]], t = groundHit(body(cave), V(0, R - 10, 0), V(60, R - 10, 0)); assert.ok(Math.abs(t * 60 - 8) < .2, String(t * 60));
});
test('water is ground, a muzzle in the wall still shoots', () => {
  const t = groundHit(body([], true, -50), V(0, R + 10, 0), V(0, R - 50, 0)); assert.ok(Math.abs(t * 60 - 10) < .3);
  const at = V(32.5, R + 2, 0), to = V(90, R + 2, 0); assert.equal(groundHit(body(), at, to, true), -1); assert.equal(groundHit(body(), at, to), 0);
});
