import test from 'node:test';
import assert from 'node:assert/strict';
import { Sidearm } from '../src/sidearm.js';
import { WEAPONS } from '../src/combat/weapons.js';
const run = (a, s, able, fire, out = []) => { for (let i = 0; i < Math.round(s * 100); i++) { const k = a.step(.01, able, fire); if (k) out.push(k); } return out; };
test('the wheel goes round: hand, pistol, blast gun, laser, burst laser', () => { const a = new Sidearm(); assert.deepEqual([a.name, a.turn(1), a.turn(1), a.turn(1), a.turn(1), a.turn(1), a.turn(-1)], ['hand', 'pistol', 'blast', 'laser', 'pulse', 'hand', 'pulse']); });
test('the laser burns without a gap for 10 s, then rests for 1 s, at any frame rate', () => { for (const dt of [1 / 60, 1 / 15]) { const a = new Sidearm(); a.pick = 3; for (let i = 0; i < 1 / dt; i++) a.step(dt, true, false); const spans = []; let was = null, n = 0; for (let t = 0; t < 23; t += dt) { assert.equal(a.step(dt, true, true), null); if (a.beam === was) n++; else { if (was !== null) spans.push([was, n * dt]); was = a.beam; n = 1; } }
  assert.deepEqual(spans.slice(0, 4).map(s => s[0]), [true, false, true, false]); for (const [on, t] of spans.slice(0, 4)) assert.ok(Math.abs(t - (on ? 10 : 1)) < .15, on + ' ' + t); } });
test('drawn before it fires, one put away before the next', () => {
  const a = new Sidearm(); assert.equal(run(a, 1, true, false).length, 0); assert.equal(a.kind, null); assert.equal(run(a, .2, true, true).length, 0); assert.ok(run(a, .3, true, true).length); assert.equal(a.name, 'pistol');
  a.turn(1); run(a, .1, true, false); assert.equal(a.kind, 'pistol'); run(a, .6, true, false); assert.equal(a.kind, 'blast'); assert.equal(a.on, 1); run(a, .4, false, true); assert.equal(a.kind, null); assert.equal(a.name, 'blast');
});
test('the pistol is much faster, in flight and to charge; the blast gun hits harder; neither beats the rover', () => {
  const p = WEAPONS.pistol, b = WEAPONS.blast, r = WEAPONS.rover; assert.ok(p.speed > 1500); assert.ok(b.every > 3 * p.every); assert.ok(b.dmg > p.dmg * 2 && b.dmg < r.dmg); for (const w of [p, b]) assert.ok(w.dmg / w.every < r.dmg / r.every);
  const a = new Sidearm(); a.pick = 2; run(a, .5, true, false); assert.equal(run(a, 3, true, true).length, Math.ceil(3 / b.every)); assert.ok(a.charge < 1);
});
