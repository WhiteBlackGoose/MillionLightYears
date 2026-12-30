import test from 'node:test';
import assert from 'node:assert/strict';
import { Vitals } from '../src/vital-sounds.js';
const well = { hp: 100, o2: 1, food: 1, power: 1 }, run = (v, s = 20, on = true, V = new Vitals()) => { const n = {}; for (let t = 0; t < s; t += .05) for (const e of V.step(.05, { ...well, ...v }, on)) n[e.k] = (n[e.k] || 0) + 1; return n; };
test('who is well hears nothing, nor does the title or the pause menu', () => { assert.deepEqual(run({}), {}); assert.deepEqual(run({ hp: 5, o2: .01 }, 20, false), {}); });
test('the heart beats faster the worse it is, the breath as well', () => {
  assert.ok(run({ hp: 5 }).heart > run({ hp: 35 }).heart * 1.4); assert.ok(run({ o2: .02 }).breath > run({ o2: .28 }).breath * 1.6); assert.equal(run({ hp: 35 }).alarm, undefined);
});
test('the alarm sounds once when it turns critical, again only after recovering', () => {
  const V = new Vitals(); assert.equal(run({ hp: 10 }, 30, true, V).alarm, 1); assert.equal(run({ hp: 10 }, 5, true, V).alarm, undefined); run({}, 1, true, V); assert.equal(run({ hp: 10 }, 5, true, V).alarm, 1);
});
