import test from 'node:test';
import assert from 'node:assert/strict';
import { Saves, placeOf, gameOf, cleanTitle } from '../src/saves.js';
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
test('a copy stays a copy, and a save can be named', async () => {
  const s = new Saves(mem()); const id = await s.keep({ seed: 1 }, 1000, true); let [e] = await s.list(); assert.equal(e.stay, true); assert.ok(await s.rename(e, '  My   base ')); [e] = await s.list(); assert.equal(e.id, id); assert.equal(e.t, 1000); assert.equal(e.save.title, 'My base'); assert.equal(e.stay, true); await s.rename(e, ''); assert.equal((await s.list())[0].save.title, undefined); assert.equal(cleanTitle('x'.repeat(99)).length, 40);
});
test('a save says what is played there', () => {
  const M = { a: { act: 2, title: 'A' }, b: { act: 1, title: 'B' }, c: { act: 2, side: true, title: 'C' } }; assert.deepEqual(gameOf({}, M), { mode: 'free', act: 0, task: '' }); assert.equal(gameOf({ game: { world: { mode: 'sandbox' } } }).mode, 'sandbox');
  assert.deepEqual(gameOf({ game: { world: { mode: 'story', on: { c: 0, a: 1 }, done: { b: 1 } } } }, M), { mode: 'story', act: 2, task: 'A' }); assert.equal(gameOf({ game: { world: { mode: 'story', on: {}, done: { b: 1 } } } }, M).task, 'B');
});
