// The quick way through one's own station: every room can be reached, through the passages, and one arrives where there is room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hull } from '../src/home/hull.js';
import { Person } from '../src/home/person.js';
import { PRESETS } from '../src/home/presets.js';
import { cellOf, at, fresh, change, isRoom } from '../src/home/site.js';
import { roomNames, preset } from '../src/home/names.js';
import { trip, ride, rest, rooms } from '../src/home/transit.js';
test('from the dock to every room and back, never through a wall', () => {
  for (const P of PRESETS) { const s = { ...fresh('space'), rooms: P.plan.rooms, items: P.plan.items }, h = new Hull(s), dock = s.rooms[0]; for (const r of roomNames(s).keys()) { if (r === dock) continue; for (const [a, b] of [[dock, r], [r, dock]]) {
    const I = new Person(); I.p.copy(rest(h, a)); const T = trip(h, a, b, I.p); assert.ok(T, P.id + ' ' + r); assert.ok(T.go.T < 9, `${P.id} ${r[0]}: ${T.go.T} s`); let n = 0, worst = -9; do { n = ride(T, I, 1 / 60); worst = Math.max(worst, h.clear(I.p.x, I.p.y, I.p.z)); } while (!n);
    assert.ok(worst < -.1, `${P.id} ${a[0]} to ${b[0]}: ${worst} at a wall`); assert.deepEqual(at(s, ...cellOf(...I.p.toArray())), b); assert.ok(h.clear(I.p.x, I.p.y, I.p.z, h.solids) < -.3, `${P.id} ${b[0]}: arrives in something`); } } } });
test('rooms have names, also after a change, and doubles are counted', () => {
  for (const P of PRESETS) { const s = { ...fresh('space'), rooms: P.plan.rooms, items: P.plan.items }, l = [...roomNames(s).values()].map(q => q.name + q.n); assert.equal(preset(s), P); assert.equal(new Set(l).size, l.length); assert.ok(!l.some(n => n.startsWith('Hall')), P.id + ': ' + l); }
  const s = fresh('space'); assert.equal(preset(s), null); for (const x of [1, 2]) assert.equal(change(s, { k: 'room', t: 'hall', x, y: 0, z: 0 }), null); assert.deepEqual([...roomNames(s).values()].map(q => q.name + q.n), ['Dock0', 'Hall1', 'Hall2']);
  assert.equal(change(s, { k: 'item', t: 'kitchen', x: 10, y: -2.1, z: 0 }), null); assert.deepEqual([...roomNames(s).values()].map(q => q.name + q.n), ['Dock0', 'Galley0', 'Hall0']); });
test('no way where nobody can walk', () => { const s = fresh('space'); change(s, { k: 'room', t: 'truss', x: 1, y: 0, z: 0 }); change(s, { k: 'room', t: 'hall', x: 2, y: 0, z: 0 }); assert.equal(rooms(s, s.rooms[0], s.rooms[2]), null); assert.ok(isRoom('hall')); });
