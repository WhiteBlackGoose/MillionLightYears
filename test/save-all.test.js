import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { RcDrone } from '../src/rc.js';
import { cleanPlace, worldFor } from '../src/net.js';
const V = (...a) => new Vector3(...a), json = o => JSON.parse(JSON.stringify(o));
test('a drone in flight comes back as it was', () => {
  for (const space of [false, true]) { const d = new RcDrone('large', 3, space, V(0, 5e6, 40), new Quaternion(.1, .2, .1, .9).normalize()); d.v.set(3, 4, 5); d.hp = 71; d.ammo = 33; d.rockets = 2; const e = RcDrone.load(json(d.save()));
    assert.deepEqual([e.kind, e.bay, e.space, e.hp, e.ammo, e.rockets], ['large', 3, space, 71, 33, 2]); assert.ok(e.p.distanceTo(d.p) < 1e-6 && e.v.distanceTo(d.v) < 1e-9 && e.q.angleTo(d.q) < 1e-6); }
  for (const bad of [undefined, null, {}, { k: 'small', p: [0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], hp: 5, bay: 0 }]) assert.equal(RcDrone.load(bad), null);
});
test('a guest gets back the own view and drone, never the host\'s', () => {
  const save = { at: { state: 'landed', landing: { body: 'X' }, view: { pov: true, arm: 3 }, rc: { k: 'small' }, foes: { b: [] }, homing: [] } }, a = { p: [1, 2, 3], q: [0, 0, 0, 1], pitch: 0 };
  const none = worldFor(save, null, { t: 1, k: 'in', a }).at; assert.equal(none.view, undefined); assert.equal(none.rc, undefined); assert.equal(none.foes, undefined);
  const own = worldFor(save, null, cleanPlace({ t: 1, k: 'in', a, view: { pov: false, arm: 4 }, rc: { k: 'large' } })).at; assert.deepEqual(own.view, { pov: false, arm: 4 }); assert.equal(own.rc.k, 'large');
});
