import test from 'node:test';
import assert from 'node:assert/strict';
import { survey, spread, FAR, NEAR } from '../src/combat/scope.js';
test('scope: near things spread out, the rim holds the far, only hostiles raise the alarm', () => {
  assert.equal(spread(0), 0); assert.equal(spread(FAR), 1); assert.equal(spread(9e9), 1); assert.ok(spread(500) > .15 && spread(500) < .3);
  const calm = survey([{ x: 100, y: 0, z: 0 }, { x: NEAR + 500, y: 0, z: 0, hostile: true }]); assert.equal(calm.alarm, false); assert.equal(calm.hostile, 1); assert.equal(calm.list[0].d, 100);
  assert.equal(survey([{ x: 0, y: 3000, z: 0, hostile: true }]).alarm, true); assert.equal(survey([]).near, null);
});
