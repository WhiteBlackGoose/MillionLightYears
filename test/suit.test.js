import test from 'node:test';
import assert from 'node:assert/strict';
import { newSuit, stepSuit, powerLoad, surroundings, useKit, GASES, KIT, clock, O2_TIME } from '../src/suit.js';
const run = (s, secs, where, hp = 100) => { for (let i = 0; i < secs * 10; i++) hp = Math.max(0, Math.min(100, hp + stepSuit(s, .1, where, hp))); return hp; };
test('air lasts five minutes outside, thirty on the rover, and comes back aboard', () => {
  const s = newSuit(); run(s, 290, {}); assert.ok(s.o2 > 0 && s.o2 < .05); assert.ok(run(s, 25, {}) < 95);
  run(s, 13, { aboard: true }); assert.equal(s.o2, 1);
  const r = newSuit(); run(r, 1700, { rover: true }); assert.ok(r.o2 > .99 && r.rover > 0 && r.rover < .1); run(r, 150, { rover: true }); assert.equal(r.rover, 0);
  const b = newSuit({ o2: .5 }); run(b, 40, { breathable: true }); assert.equal(b.o2, 1);
});
test('heat, cold and radiation empty the batteries faster', () => {
  const mild = powerLoad({ temp: 20 }); assert.equal(mild, 1);
  for (const w of [{ temp: 160 }, { temp: -140 }, { radiation: .6 }]) assert.ok(powerLoad(w) > 2);
  const s = newSuit({ power: 0 }); assert.ok(run(s, 20, { temp: 200, breathable: true }) < 60);
});
test('health returns slowly, quickly with the kit, and the kit must refill', () => {
  const s = newSuit(), kit = {}; const slow = run(s, 10, { aboard: true }, 20); assert.ok(slow > 22 && slow < 30);
  assert.ok(useKit(s, kit, 0, 20)); assert.ok(run(s, 5, { aboard: true }, 20) > 80); assert.ok(!useKit(s, kit, 10, 20)); assert.ok(useKit(s, kit, KIT.refill + 1, 20));
});
test('the air of every world adds up, and only good air is breathable', () => {
  for (const [k, g] of Object.entries(GASES)) assert.ok(Math.abs(Object.values(g).reduce((a, b) => a + b, 0) - 1) < 1e-9, k);
  const e = surroundings({ type: 'terran', press: 1, temp: 15, sea: true }); assert.ok(e.breathable && Math.abs(e.density - 1.2) < .1);
  assert.ok(!surroundings({ type: 'desert', press: 1, temp: 15 }).breathable); const v = surroundings({ type: 'barren', press: 0, temp: -100, sun: 1 }); assert.ok(!v.gases && v.wind === 0 && v.density === 0 && v.radiation > .4);
});
test('a damaged save does no harm', () => { const s = newSuit({ o2: 'x', power: NaN, rover: 9 }); assert.deepEqual([s.o2, s.power, s.rover], [1, 1, 1]); assert.equal(clock(61), '1:01'); assert.equal(clock(O2_TIME), '5:00'); });
