import test from 'node:test';
import assert from 'node:assert/strict';
import { apart, inSeat, atGun, yields, WIDE } from '../src/station/apart.js';
const up = { x: 0, y: 1, z: 0 }, at = (x, y, z) => ({ x, y, z });
test('two people step out of one another, also from the very same spot', () => {
  assert.equal(apart(at(0, 0, 0), [{ id: 'b', p: at(1, 0, 0) }], up), null); assert.equal(apart(at(0, 0, 0), [{ id: 'b', p: at(0, 3, 0) }], up), null);
  const d = apart(at(.2, 0, 0), [{ id: 'b', p: at(0, .3, 0) }], up); assert.ok(Math.abs(.2 + d.x - WIDE) < 1e-9 && !d.y);
  for (const u of [up, { x: 1, y: 0, z: 0 }, null]) { const a = apart(at(0, 0, 0), [{ id: 'b', p: at(0, 0, 0) }], u, 'a'), b = apart(at(0, 0, 0), [{ id: 'a', p: at(0, 0, 0) }], u, 'b'); assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > WIDE); if (u) assert.ok(Math.abs(a.x * u.x + a.y * u.y + a.z * u.z) < 1e-9); }
});
test('a seat and a gun take one', () => {
  const o = [{ id: 'b', sit: true, p: at(1, 1, 1) }, { id: 'c', gun: true, p: at(9, 0, 0) }];
  assert.equal(inSeat({ at: at(1, 1.1, 1) }, o).id, 'b'); assert.equal(inSeat({ at: at(9, 0, 0) }, o), null); assert.equal(atGun(2, o, () => ({ id: 'turret2' })).id, 'c'); assert.equal(atGun(1, o, () => ({ id: 'turret2' })), null);
  for (const h of ['a', 'b', 'z']) assert.notEqual(yields('a', 'b', h), yields('b', 'a', h));
});
