// Our own drones: how many there are, and how one flies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { Bays, CAP, EVERY, kindOf } from '../src/bays.js';
import { RcDrone, DRONES, cleanRc, shipPlain } from '../src/rc.js';
import { WEAPONS, BURST } from '../src/combat/weapons.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), idle = { f: 0, r: 0, u: 0, boost: false, dyaw: 0, dpitch: 0 }, free = () => -1;
test('five small ones a wing; a new one every two minutes, a large one every five, into the emptier wing', () => {
  const b = new Bays(); assert.equal(b.ready('small'), 10); assert.equal(b.ready('large'), 4); b.step(999); assert.equal(b.ready('small'), 10, 'never more than there is room for');
  assert.ok(b.take(0)); assert.ok(b.take(0)); assert.ok(b.take(1)); assert.equal(b.news().length, 0); for (let t = 0; t < EVERY.small + 1; t++) b.step(1); const n = b.news(); assert.deepEqual(n, [{ kind: 'small', bay: 0 }]); assert.equal(b.n[0], 4); assert.equal(b.n[1], CAP.large - 1);
  for (let t = 0; t < 190; t++) b.step(1); assert.equal(b.n[1], CAP.large); assert.equal(kindOf(1), 'large'); const c = new Bays(); c.load(JSON.parse(JSON.stringify(b.save()))); assert.deepEqual(c.n, b.n); c.load({ n: [99, -3, 'x'], t: [] }); assert.deepEqual(c.n, [5, 0, 0, 0]); assert.equal(c.take(1), false);
  const g = new Bays(); g.follow = true; g.importState({ n: [1, 1, 1, 1], t: [.99, .5], new: 2 }); g.step(60); assert.equal(g.n[0], 1, 'a guest waits for the host'); assert.equal(g.news()[0].bay, 2);
});
test('over the ground it keeps the horizon, goes where it looks, and a wall at speed is its end', () => {
  const R = 1e6, d = new RcDrone('small', 0, false, V(0, R + 100, 0), new Quaternion()); for (let i = 0; i < 100; i++) assert.equal(d.step(.02, { ...idle, f: 1 }, free), null);
  assert.ok(d.v.length() > DRONES.small.v * .9 && d.v.length() <= DRONES.small.v * 1.01, String(d.v.length())); assert.ok(d.p.z < -60); for (let i = 0; i < 60; i++) d.step(.02, { ...idle, f: 1, dyaw: .03 }, free); const right = V(1, 0, 0).applyQuaternion(d.q); assert.ok(Math.abs(right.dot(d.up())) < 1e-6, 'level');
  const quick = new RcDrone('small', 0, false, V(0, R, 0), new Quaternion()); for (let i = 0; i < 100; i++) quick.step(.02, { ...idle, f: 1, boost: true }, free); assert.ok(quick.v.length() > DRONES.small.boost * .9); assert.equal(quick.step(.02, { ...idle, f: 1 }, () => .5), 'crash');
  const slow = new RcDrone('large', 1, false, V(0, R, 0), new Quaternion()); assert.equal(slow.step(.02, { ...idle, f: 1 }, () => .5), null, 'a touch does no harm');
});
test('it runs out of shots, the picture breaks up with the distance, and it can be shot down', () => {
  const d = new RcDrone('small', 0, true, V(), new Quaternion()); let n = 0; for (let i = 0; i < 4000; i++) { d.step(.02, idle, free); if (d.fire(true)) n++; } assert.equal(n, DRONES.small.ammo); assert.equal(d.fire(true), null); assert.equal(d.rocket(true), null, 'the small one has no rockets');
  assert.ok(d.noise(100) < .2 && d.noise(1e6) > .6); assert.ok(d.lost(1e6)); assert.equal(d.hurt(10), false); assert.equal(d.hurt(25), true);
  const l = new RcDrone('large', 1, true, V(), new Quaternion()); assert.equal(l.rocket(true), 'rocket'); assert.equal(l.rocket(true), null); assert.ok(DRONES.large.hp > DRONES.small.hp * 3 && WEAPONS.lance.dmg / WEAPONS.lance.every > WEAPONS.needle.dmg / WEAPONS.needle.every * 1.5 && BURST.ramlarge > BURST.ramsmall);
  assert.equal(cleanRc({ k: 'x' }), null); assert.ok(cleanRc({ k: 'small', p: [1, 2, 3], q: [0, 0, 0, 1], v: [0, 0, 0] })); assert.equal(cleanRc({ k: 'small', p: [1, 2, NaN], q: [0, 0, 0, 1], v: [0, 0, 0] }), null);
});
test('the arrow to the ship shows only when one could wonder where it is', () => {
  assert.equal(shipPlain(V(0, 0, -2000), false), true); assert.equal(shipPlain(V(300, 0, -2000), false), true); // in the picture
  assert.equal(shipPlain(V(0, 0, 90), false), true); // right behind, but near
  assert.equal(shipPlain(V(0, 0, 900), false), false); assert.equal(shipPlain(V(900, 0, 0), false), false); assert.equal(shipPlain(V(0, 0, 300), true), true);
});
