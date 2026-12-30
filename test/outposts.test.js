import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { outpostsOf, most, hosts, siteOf, Posts, clean, heavyAt, HEAVY, RELOAD } from '../src/combat/outposts.js';
import { enter } from '../src/outpost-field.js';
import { threatOf } from '../src/combat/threat.js';
import { Diary, cleanEntry } from '../src/diary.js';

const worlds = Array.from({ length: 400 }, (_, i) => ({ kind: 'rock', type: 'mesa', name: 'W' + i, R: 3e5 + (i * 7919 % 400) / 400 * 1.1e7 }));
test('up to four outposts a world, more on larger ones, none on peaceful ones; always the same', () => {
  assert.deepEqual([1e6, 3e6, 5e6, 1e7].map(most), [1, 2, 3, 4]); let ground = 0, space = 0;
  for (const b of worlds) { const l = outpostsOf(5, b); assert.ok(l.length <= most(b.R)); assert.equal(l.length > 0, threatOf(5, b.name) > 0); if (l.length) assert.ok(!l[0].space); for (const e of l) { assert.ok(Math.abs(Math.hypot(...e.dir) - 1) < 1e-9); e.space ? space++ : ground++; } assert.deepEqual(outpostsOf(5, { ...b }), l); }
  assert.ok(ground > 150 && space > 60, `${ground} ${space}`);
  for (const b of [{ kind: 'gas', R: 5e7, name: 'x' }, { kind: 'rock', type: 'asteroid', R: 9e5, name: 'x' }, null]) assert.ok(!hosts(b));
});
test('an outpost stands on flat, dry ground; a world of water has no place for one', () => {
  const e = outpostsOf(5, worlds.find(b => outpostsOf(5, b).length))[0], R = 4e6;
  const hf = (x, y, z) => 60 * Math.sin(x * 9) + 400 * Math.max(0, Math.sin(z * R / 700)) - 20, s = siteOf(e, hf, R, true);
  assert.ok(s && s.h > 2 && s.rough < 60, JSON.stringify(s)); assert.equal(siteOf(e, () => -50, R, true), null); assert.deepEqual(siteOf(e, hf, R, true), s);
});
test('a world is free only once all have fallen; kept in the save; junk is dropped', () => {
  const b = worlds.find(q => outpostsOf(5, q).length === 3), p = new Posts(), l = outpostsOf(5, b); assert.deepEqual(p.of(5, b), { all: 3, left: 3, free: false });
  assert.ok(p.fall(l[0].id, 12)); assert.ok(!p.fall(l[0].id)); p.fall(l[1].id); assert.ok(!p.of(5, b).free); p.fall(l[2].id); assert.ok(p.of(5, b).free);
  const q = new Posts(); q.load(JSON.parse(JSON.stringify(p.save()))); assert.ok(q.of(5, b).free);
  assert.deepEqual(clean({ 'A#1': 3, 'A#9': 1, x: 2, 'B#0': 'no' }), { 'A#1': 3 }); assert.ok(!p.of(5, { kind: 'gas', name: 'g', R: 4e7 }).free);
});
test('two missiles or one splitting charge bring one down; far off they do nothing; they take their time', () => {
  assert.ok(HEAVY.missile < 1 && HEAVY.missile * 2 > 1 && HEAVY.splitter >= 1); assert.equal(heavyAt('missile', 0, 80), HEAVY.missile); assert.equal(heavyAt('missile', 400, 80), 0); assert.ok(heavyAt('splitter', 300, 80) > heavyAt('missile', 250, 80));
  assert.deepEqual(RELOAD, { missile: 30, splitter: 120 });
});
test('where a shot enters a ball', () => {
  const v = (x, y = 0, z = 0) => new Vector3(x, y, z); assert.ok(Math.abs(enter(v(-10), v(10), v(0), 2) - .4) < 1e-9); assert.equal(enter(v(0), v(10), v(0), 2), 0); assert.equal(enter(v(-10, 5), v(10, 5), v(0), 2), -1); assert.equal(enter(v(3), v(10), v(0), 2), -1);
});
test('the diary counts the same landing once a line, and drops junk', () => {
  const d = new Diary(); d.add({ k: 'land', b: 'A', at: 1 }); d.add({ k: 'land', b: 'A', at: 5 }); d.add({ k: 'post', b: 'A', at: 6 }); d.add({ k: 'free', b: 'A', at: 6 }); assert.equal(d.l.length, 3); assert.deepEqual(d.sums(), { land: 2, post: 1, free: 1 });
  const q = new Diary(); q.load(JSON.parse(JSON.stringify(d.save()))); assert.deepEqual(q.l, d.l); assert.equal(cleanEntry({ k: 'hack', b: 'x', at: 1 }), null); q.load('no'); assert.equal(q.l.length, 0);
});
