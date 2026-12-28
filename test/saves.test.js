import test from 'node:test';
import assert from 'node:assert/strict';
import { readSaves, keepSave, dropSave, placeOf } from '../src/saves.js';
const store = (max = Infinity) => { const m = {}; return { getItem: k => m[k] ?? null, setItem: (k, v) => { if (v.length > max) throw new Error('quota'); m[k] = v; } }; };
test('earlier games are kept, newest first, and removed one at a time', () => {
  const s = store(); keepSave(s, { seed: 1 }, 1000); keepSave(s, { seed: 2 }, 2000);
  assert.deepEqual(readSaves(s).map(e => e.save.seed), [2, 1]);
  dropSave(s, readSaves(s)[0].id); assert.deepEqual(readSaves(s).map(e => e.save.seed), [1]);
});
test('a full browser store changes nothing and says so', () => {
  const s = store(120); assert.ok(keepSave(s, { seed: 1 }, 1)); assert.equal(keepSave(s, { seed: 2, big: 'x'.repeat(200) }, 2), false);
  assert.deepEqual(readSaves(s).map(e => e.save.seed), [1]);
});
test('a save names its place', () => {
  assert.equal(placeOf({ at: { state: 'walk', excursion: { body: 'Rapheor I' } } }), 'On foot, Rapheor I');
  assert.equal(placeOf({ at: { state: 'fly', star: { name: 'Calvel' } } }), 'Calvel'); assert.equal(placeOf({}), 'At the start');
});
