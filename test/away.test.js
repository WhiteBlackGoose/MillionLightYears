import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanEvent } from '../src/combat/battle.js';
test('the rover\'s laser reaches the others as what it is, over its whole length', () => {
  const e = { t: 'beam', b: 'X', p: [0, 0, 0], e: [495, 0, 0], w: 'roverlaser' }; assert.equal(cleanEvent(e).w, 'roverlaser'); assert.equal(cleanEvent({ ...e, w: 'nonsense' }).w, undefined); assert.equal(cleanEvent({ ...e, e: [900, 0, 0] }), null);
});
test('whoever has not been heard of for some seconds is away and no target', async () => {
  const { Crewmates, AWAY } = await import('../src/crewmates.js'); const C = Object.create(Crewmates.prototype); Object.assign(C, { mates: new Map(), scene: { add() { } } }); const p = at => ({ id: 'a' + at, track: { at, sample: () => null } }), a = p(1000), b = p(9000);
  try { C.update(.1, 10000, new Map([[a.id, a], [b.id, b]]), { host: '' }); } catch (e) { if (a.away === undefined) throw e; } assert.equal(a.away, true); assert.equal(b.away, false); assert.ok(AWAY >= 3000);
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /function crewOut\(\)[\s\S]{0,260}p\.away/);
});
