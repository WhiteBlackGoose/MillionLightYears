import test from 'node:test';
import assert from 'node:assert/strict';
import { Airlock } from '../src/station/airlock.js';
import { cleanMe } from '../src/net.js';
const make = () => new Airlock({ solids: { add() {} } });
const wire = a => cleanMe(JSON.parse(JSON.stringify({ c: 1, k: 'in', p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0], a: a.told }))).a || null;
test('the airlock moves alike for everybody, and closes behind who is gone', () => {
  const a = make(), b = make(), step = (gone = false) => { a.step(.02); b.follow(gone ? null : wire(a)); b.step(.02); }; step(); assert.equal(b.phase, 'in');
  a.go(true); let worst = 0; for (let i = 0; i < 1500 && a.phase !== 'open'; i++) { step(); worst = Math.max(worst, Math.abs(a.inner - b.inner), Math.abs(a.outer - b.outer), Math.abs(a.air - b.air)); }
  assert.equal(a.phase, 'open'); step(); assert.equal(b.phase, 'open'); assert.ok(worst < .1, worst); assert.equal(b.told, undefined);
  for (let i = 0; i < 1500; i++) step(true); assert.equal(b.phase, 'in'); assert.equal(b.outer, 0); assert.equal(b.inner, 1);
  b.go(true); for (let i = 0; i < 100; i++) { b.step(.02); b.follow(null); } assert.notEqual(b.phase, 'in'); // one's own is not taken away
});
