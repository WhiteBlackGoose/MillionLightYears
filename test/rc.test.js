// Our own drones: how many there are, and how one flies.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { Rack, Bays, CAP, EVERY, kindOf, placeOf } from '../src/bays.js';
import { RcDrone, DRONES, cleanRc, shipPlain } from '../src/rc.js';
import { WEAPONS, BURST } from '../src/combat/weapons.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), idle = { f: 0, r: 0, u: 0, boost: false, dyaw: 0, dpitch: 0 }, free = () => -1;
test('a large one and three small ones a bay; a new small one every two minutes, a large one every five, into the emptiest bay', () => {
  const b = new Bays(); assert.equal(b.ready('small'), 12); assert.equal(b.ready('large'), 4); b.step(999); assert.equal(b.ready('small'), 12, 'never more than there is room for');
  for (let g = 0; g < 4; g++) { assert.equal(b.n[placeOf(g, 'small')], 3); assert.equal(b.n[placeOf(g, 'large')], 1); assert.equal(kindOf(placeOf(g, 'large')), 'large'); }
  assert.ok(b.take(4)); assert.ok(b.take(4)); assert.ok(b.take(1)); assert.equal(b.take(1), false); assert.equal(b.news().length, 0); for (let t = 0; t < EVERY.small + 1; t++) b.step(1); assert.deepEqual(b.news(), [{ kind: 'small', bay: 4 }]); assert.equal(b.n[4], 2);
  for (let t = 0; t < 190; t++) b.step(1); assert.equal(b.n[1], CAP.large); const c = new Bays(); c.load(JSON.parse(JSON.stringify(b.save()))); assert.deepEqual(c.n, b.n); c.load({ n: [99, -3, 'x', 1, 1, 1, 1, 1], t: [] }); assert.deepEqual(c.n, [3, 0, 0, 1, 1, 1, 1, 1]);
  c.load({ n: [5, 2, 0, 2], p: [0, 0] }); assert.equal(c.ready('small') + c.ready('large'), 16, 'a save from before starts with full bays');
  const g = new Bays(); g.follow = true; g.importState({ n: [1, 1, 1, 1, 1, 1, 1, 1], t: [.99, .5], new: 6 }); g.step(60); assert.equal(g.n[0], 1, 'a guest waits for the host'); assert.equal(g.news()[0].bay, 6);
});
test('the signal carries four kilometres over the ground', () => {
  for (const k of ['small', 'large']) { const d = new RcDrone(k, 0, false, V(0, 1e6, 0), new Quaternion()); assert.equal(d.lost(3990), false); assert.equal(d.lost(4010), true); assert.ok(d.noise(3900) > d.noise(500) + .4); }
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

test('the rover carries three small ones and a large one, and makes new ones on the way', () => {
  const r = new Rack(); assert.deepEqual(r.n, { small: 3, large: 1 }); assert.ok(r.take('large')); assert.equal(r.take('large'), false); assert.ok(r.take('small')); assert.equal(r.step(EVERY.small - 1), null); assert.equal(r.step(2), 'small'); assert.equal(r.back('small'), false, 'full'); assert.ok(r.back('large'));
  const o = new Rack(); r.take('small'); o.load(JSON.parse(JSON.stringify(r.save()))); assert.deepEqual(o.n, r.n); o.load({ n: { small: 99, large: 'x' } }); assert.deepEqual(o.n, { small: 3, large: 0 });
});
