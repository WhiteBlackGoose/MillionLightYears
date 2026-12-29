import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { tellPlace, takePlace } from '../src/ship-place.js';
const V = (x, y, z) => new Vector3(x, y, z), body = () => ({ name: 'Home', pos: V(1.5e11, 0, 0), spinQ: new Quaternion() });
test('ten loads later the ship is still beside its planet, which has moved on meanwhile', () => {
  for (const turns of [false, true]) { const b = body(), ship = { pos: b.pos.clone().add(V(9e6, 2e5, 0)), q: new Quaternion().setFromAxisAngle(V(0, 1, 0), .4) }, dir = V(0, 0, -1); const far = ship.pos.distanceTo(b.pos);
    for (let i = 0; i < 10; i++) { const s = JSON.parse(JSON.stringify(tellPlace(b, ship.pos, ship.q, dir, turns))); b.pos.add(V(0, 0, 3e4 * 6)); b.spinQ.multiply(new Quaternion().setFromAxisAngle(V(0, 1, 0), .01)); assert.equal(takePlace(s, [b], ship, dir), b); }
    assert.ok(Math.abs(ship.pos.distanceTo(b.pos) - far) < .1); assert.ok(Math.abs(dir.length() - 1) < 1e-9);
    if (!turns) assert.ok(ship.pos.clone().sub(b.pos).distanceTo(V(9e6, 2e5, 0)) < .1); }
});
test('no company or a damaged save: nothing is touched', () => { const ship = { pos: V(1, 2, 3), q: new Quaternion() }; assert.equal(tellPlace(null, ship.pos, ship.q, V(0, 0, 1)), undefined); for (const n of [undefined, null, {}, { b: 'Home', p: [1, NaN, 2], q: [0, 0, 0, 1], d: [0, 0, 1] }, { b: 'Gone', p: [1, 2, 3], q: [0, 0, 0, 1], d: [0, 0, 1] }]) assert.equal(takePlace(n, [body()], ship), null); assert.deepEqual(ship.pos.toArray(), [1, 2, 3]); });
