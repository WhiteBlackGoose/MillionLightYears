import test from 'node:test';
import assert from 'node:assert/strict';
import { Sidearm } from '../src/sidearm.js';
import { WEAPONS } from '../src/combat/weapons.js';
const run = (a, s, able, fire, out = []) => { for (let i = 0; i < Math.round(s * 100); i++) { const k = a.step(.01, able, fire); if (k) out.push(k); } return out; };
test('the wheel goes round: hand, pistol, blast gun, laser', () => { const a = new Sidearm(); assert.deepEqual([a.name, a.turn(1), a.turn(1), a.turn(1), a.turn(1), a.turn(-1)], ['hand', 'pistol', 'blast', 'laser', 'hand', 'laser']); });
test('the laser burns as long as it is held, gets hot, and rests', () => { const a = new Sidearm(); a.pick = 3; for (let i = 0; i < 10; i++) a.step(.1, true, false); let on = 0; for (let i = 0; i < 100; i++) { assert.equal(a.step(.1, true, true), null); on += a.beam; } assert.ok(on > 55 && on < 85, String(on)); for (let i = 0; i < 40; i++) a.step(.1, true, false); a.step(.1, true, true); assert.ok(a.beam); a.step(.1, true, false); assert.ok(!a.beam); });
test('drawn before it fires, one put away before the next', () => {
  const a = new Sidearm(); assert.equal(run(a, 1, true, false).length, 0); assert.equal(a.kind, null); assert.equal(run(a, .2, true, true).length, 0); assert.ok(run(a, .3, true, true).length); assert.equal(a.name, 'pistol');
  a.turn(1); run(a, .1, true, false); assert.equal(a.kind, 'pistol'); run(a, .6, true, false); assert.equal(a.kind, 'blast'); assert.equal(a.on, 1); run(a, .4, false, true); assert.equal(a.kind, null); assert.equal(a.name, 'blast');
});
test('the pistol is much faster, in flight and to charge; the blast gun hits harder; neither beats the rover', () => {
  const p = WEAPONS.pistol, b = WEAPONS.blast, r = WEAPONS.rover; assert.ok(p.speed > 1500); assert.ok(b.every > 3 * p.every); assert.ok(b.dmg > p.dmg * 2 && b.dmg < r.dmg); for (const w of [p, b]) assert.ok(w.dmg / w.every < r.dmg / r.every);
  const a = new Sidearm(); a.pick = 2; run(a, .5, true, false); assert.equal(run(a, 3, true, true).length, Math.ceil(3 / b.every)); assert.ok(a.charge < 1);
});
