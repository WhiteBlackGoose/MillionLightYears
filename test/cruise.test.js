import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V } from 'three';
import { Cruise, share, ahead } from '../src/cruise.js';
import { newBody, stepBody, jetPower } from '../src/station/body.js';
test('a steady fast gear gets on: smoothly, never backwards, higher gears faster', () => {
  const C = 299792458, run = (g, w, d, T) => { const c = new Cruise(); let last = 0; for (let t = 0; t < T; t += .033) { const v = w * c.step(.033, true, g, w, d); assert.ok(v * .033 < d * .25); assert.ok(last === 0 || v < last * 2 + 1e9 || t < 1); last = v; d -= v * .033; } return d; };
  const d = 12 * 60 * C; assert.ok(run(4.7, .75 * C, d, 20) < d * .25); assert.ok(run(4.7, .75 * C, d, 10) < run(4.1, .01 * C, d, 10)); assert.ok(share(9.9) >= share(5)); assert.equal(share(3.9), 0);
  assert.equal(new Cruise().step(.03, false, 5, C, d), 1); assert.equal(new Cruise().step(.03, true, 9, 1e6 * d, d), 1);
});
const still = { f: 0, r: 0, u: 0, roll: 0, dyaw: 0, dpitch: 0 };
const stand = g => { const I = newBody(); I.buck = false; I.p.set(0, 13, 6); for (let i = 0; i < 400; i++) stepBody(I, new V(0, -g, 0), still, 1 / 60, 0, null); return I; };
test('jets aboard: Space jumps, a second press flies, an empty tank does not', () => {
  const go = (g, dry) => { const I = stand(g), y = I.p.y, G = new V(0, -g, 0), s = u => stepBody(I, G, { ...still, u, dry }, 1 / 60, 0, null); assert.ok(I.ground); s(1); s(0); s(0); assert.ok(!I.fly); let v = -9; for (let i = 0; i < 24; i++) { s(1); v = Math.max(v, I.v.y); } return { I, y, v }; };
  const a = go(9.8, false); assert.ok(a.I.fly && a.I.jets.y > 9.8); assert.ok(a.I.v.y > 0, 'climbs ' + a.I.v.y); const b = go(9.8, true); assert.ok(!b.I.fly); assert.ok(b.I.p.y < a.I.p.y);
  for (let i = 0; i < 600; i++) stepBody(a.I, new V(0, -9.8, 0), still, 1 / 60, 0, null); assert.ok(a.I.ground && !a.I.fly && Math.abs(a.I.p.y - a.y) < .05);
});
test('the less gravity, the weaker the jets', () => { assert.ok(jetPower(9.8) > jetPower(3) && jetPower(3) > jetPower(0) && jetPower(0) > 1); });
test('what lies behind holds one up less than what lies ahead', () => { const u = new V(1, 0, 0); assert.equal(ahead(new V(10, 0, 0), u, 2), 8); assert.equal(ahead(new V(-10, 0, 0), u, 2), 20); assert.equal(ahead(new V(0, 10, 0), u, 2), 14); assert.equal(ahead(new V(1, 0, 0), u, 2), 0); });
