import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';
import { advanceSuit } from '../src/locomotion.js';
import { FallWatch, fallLevel, fallHurt } from '../src/fall.js';

function drop(height, { g = 9.81, lift = () => 0, deck = null } = {}) {
  const R = 6e6, body = { pos: new Vector3(), R, g, terrain: { height: () => 0, q: new Quaternion(), qi: new Quaternion() } };
  const contacts = { collide: (q, r) => { const d = deck == null ? 1 : q.y - R - deck; if (Math.abs(d) >= r) return null; q.y = R + deck + r; return new Vector3(0, 1, 0); } };
  const walk = { pos: new Vector3(0, R + 1.75 + height, 0), velocity: new Vector3(), vy: 0, grounded: false }, w = new FallWatch(), seen = [];
  for (let i = 0; i < 60 * 12; i++) {
    const l = lift(walk); advanceSuit(walk, body, contacts, 1 / 60, new Vector3(), l, true);
    seen.push(w.step(1 / 60, { pos: walk.pos, grounded: walk.grounded, thrusting: l > 0, impact: walk.impact }));
    if (walk.grounded) break;
  }
  return { early: seen.slice(0, -1).filter(Boolean), end: seen.at(-1) };
}

test('a hop is not a fall', () => { const { end } = drop(2); assert.equal(end, null); });
test('6 m risks injury, 25 m is lethal, shown only on impact', () => {
  for (const [h, level] of [[6, 1], [25, 2]]) {
    const { early, end } = drop(h);
    assert.equal(early.length, 0); assert.equal(end.level, level);
    assert.ok(Math.abs(end.speed - Math.sqrt(2 * 9.81 * h)) < .6, 'speed ' + end.speed);
    assert.ok(Math.abs(end.height - h) < .6, 'height ' + end.height);
  }
});
test('low gravity makes the same drop harmless', () => assert.equal(drop(6, { g: 1.62 }).end, null));
test('a deck part of the way down stops the fall there', () => assert.equal(drop(25, { deck: 23 }).end, null));
test('braking with the jetpack makes the landing safe', () => {
  const { end } = drop(60, { lift: w => (w.vy < -12 || w.pos.y - 6e6 < 30) && w.vy < -3 ? 1 : 0 });
  assert.equal(end, null);
});
test('water is softer', () => { assert.equal(fallLevel(12, true), 0); assert.equal(fallLevel(30, true), 2); });
test('a hard fall costs health, less than the notice says', () => {
  const at = h => fallHurt(Math.sqrt(2 * 9.81 * h)); assert.equal(at(2), 0); assert.ok(at(6) > 5 && at(6) < 20); assert.ok(at(14) > 28 && at(14) < 35); assert.ok(at(40) < 80); assert.equal(at(120), 100); assert.equal(fallHurt(12, true), 0);
});
