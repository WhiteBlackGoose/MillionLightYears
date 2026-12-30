import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getWay, ownWay, setWay, shuffled } from '../src/shuffle.js';
import { buildSystem } from '../src/system.js';
const draws = seed => { let h = seed, n = 0; const r = () => { n++; h = Math.imul(h ^ h >>> 13, 1274126177) + 12345 | 0; return (h >>> 0) / 4294967296; }; r.n = () => n; return r; };
const star = { id: 'a|b|c', x: 1, y: 2, z: 3, T: 5800, L: 1, k: 'star', layer: 2, seed: 1642996877, name: 'Test' };
test('the way of Chromium is the one node sorts by, to the last draw', () => {
  assert.equal(ownWay(), 'v8'); setWay('v8');
  for (let n = 1; n < 24; n++) for (let s = 1; s < 60; s++) { const L = Array.from({ length: n }, (_, i) => i), a = draws(s * 7919), b = draws(s * 7919); assert.deepEqual(shuffled(L, a), [...L].sort(() => b() - .5)); assert.equal(a.n(), b.n()); }
});
test('Firefox draws otherwise, as measured in Firefox 156', () => {
  setWay('moz'); const L = n => Array.from({ length: n }, (_, i) => i); assert.deepEqual(shuffled(L(5), draws(7919)), [0, 1, 2, 4, 3]); assert.deepEqual(shuffled(L(9), draws(7919)), [8, 0, 1, 2, 3, 5, 4, 7, 6]); assert.deepEqual(shuffled(L(11), draws(7919)), [0, 1, 5, 4, 2, 7, 6, 3, 10, 8, 9]); setWay('v8');
});
test('one universe has the same worlds in every browser: the way goes with the save, also to guests', () => {
  const R = w => { setWay(w); return buildSystem(star).bodies.map(b => b.R).join(); }; assert.notEqual(R('v8'), R('moz')); assert.equal(R('moz'), R('moz')); setWay(undefined); assert.equal(getWay(), 'v8');
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'); assert.match(src, /function loadGalaxy\(\) \{ st\.gen = setWay\(st\.gen\)/); assert.match(src, /saveData\(\) \{ return \{ gen: st\.gen/);
});
test('Chromium 154 sorts short lists without looking for a run first; a world marked "own" is looked up again', () => {
  const run = (n, seed) => { let h = seed; setWay('cr'); return shuffled(Array.from({ length: n }, (_, i) => i), () => { h = Math.imul(h ^ h >>> 13, 1274126177) + 12345 | 0; return (h >>> 0) / 4294967296; }).join(); };
  // Taken from the browser itself.
  assert.equal(run(4, 7919), '2,1,3,0'); assert.equal(run(6, 7919 * 3), '1,4,5,3,0,2'); assert.equal(run(9, 7919 * 2), '0,1,6,2,7,5,3,4,8'); assert.equal(run(9, 7919), '2,7,1,5,3,4,8,0,6');
  assert.notEqual(setWay('own'), 'own'); setWay('v8');
});
