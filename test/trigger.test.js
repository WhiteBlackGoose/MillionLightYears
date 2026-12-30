import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sidearm } from '../src/sidearm.js';
test('one click of the laser is one short beam: it ends with the click', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), rule = [...src.matchAll(/if \(([^)]*arm\.beam[^)]*)\) keys\.handTap = false/g)]; assert.equal(rule.length, 2);
  const arm = new Sidearm(); arm.pick = 3; let tap = true, lit = 0; for (let i = 0; i < 200; i++) { const shot = arm.step(.03, true, tap); if (shot || arm.beam || arm.tired) tap = false; lit += arm.beam; } assert.equal(lit, 1);
});
test('a click while the weapon charges is not kept for later', () => {
  const arm = new Sidearm(); arm.pick = 4; for (let i = 0; i < 40; i++) arm.step(.03, true, false); assert.equal(arm.ready, true);
  assert.ok(arm.step(.03, true, true)); assert.equal(arm.ready, false); let n = 0; while (!arm.ready && n < 400) { arm.step(.03, true, false); n++; } assert.ok(n > 3 && n < 400);
});
