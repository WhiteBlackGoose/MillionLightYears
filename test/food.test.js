import test from 'node:test';
import assert from 'node:assert/strict';
import { newSuit, stepSuit } from '../src/suit.js';
import { consume, FOOD_TIME, WEAK } from '../src/food.js';
const run = (s, secs, hp = 100) => { for (let i = 0; i < secs; i++) hp = Math.max(0, Math.min(100, hp + stepSuit(s, 1, { aboard: true }, hp))); return hp; };
test('hunger comes slowly, weakens, and never kills', () => { const s = newSuit(); assert.equal(s.food, 1); assert.ok(run(s, FOOD_TIME * .9) > 99); const hp = run(s, 3000); assert.equal(s.food, 0); assert.ok(hp > WEAK - 1 && hp < WEAK + 1, String(hp)); });
test('eating fills up and heals again; a cup is empty for a while', () => {
  const s = newSuit({ food: 0 }); assert.equal(consume(s, { what: 'fruit' }, 0), 'eaten'); assert.ok(s.food > .29); assert.ok(run(s, 60, 40) > 60);
  const cup = { what: 'cup' }; assert.equal(consume(s, cup, 0), 'drunk'); assert.equal(consume(s, cup, 10), null); assert.equal(consume(s, cup, 100), 'drunk'); assert.equal(consume(s, { what: 'wrench' }, 0), null); assert.equal(consume(s, undefined, 0), null);
});
test('kept in the save, old saves start full', () => { assert.equal(newSuit({ food: .4 }).food, .4); assert.equal(newSuit({ o2: 1 }).food, 1); });
