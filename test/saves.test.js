import test from 'node:test';
import assert from 'node:assert/strict';
import { Saves, placeOf } from '../src/saves.js';
const mem = (fail = false) => { const m = new Map(); return { all: async () => [...m.values()], put: async e => { if (fail) throw new Error('quota'); m.set(e.id, e); }, delete: async id => { m.delete(id); } }; };
const seeds = async s => (await s.list()).map(e => e.save.seed);
test('earlier games are kept, newest first, and removed one at a time', async () => {
  const s = new Saves(mem()); await s.keep({ seed: 1 }, 1000); const id = await s.keep({ seed: 2 }, 2000);
  assert.deepEqual(await seeds(s), [2, 1]); await s.drop(id); assert.deepEqual(await seeds(s), [1]);
});
test('a failed write says so; nothing to keep is not a failure', async () => {
  const s = new Saves(mem(true)); assert.equal(await s.keep({ seed: 1 }), false); assert.equal(await s.keep(undefined), null);
});
test('saves of the first version move over from localStorage, and stay there if they cannot', async () => {
  const store = () => { const m = { 'afterlight-saves': JSON.stringify([{ id: 'a', t: 5, save: { seed: 9 } }]) }; return { m, getItem: k => m[k] ?? null, removeItem: k => { delete m[k]; } }; };
  const a = store(), s = new Saves(mem()); await s.adopt(a); assert.deepEqual(await seeds(s), [9]); assert.deepEqual(a.m, {});
  const b = store(); await new Saves(mem(true)).adopt(b); assert.ok(b.m['afterlight-saves']);
});
test('a save names its place', () => {
  assert.equal(placeOf({ at: { state: 'walk', excursion: { body: 'Rapheor I' } } }), 'On foot, Rapheor I');
  assert.equal(placeOf({ at: { state: 'fly', star: { name: 'Calvel' } } }), 'Calvel'); assert.equal(placeOf({}), 'At the start');
});
