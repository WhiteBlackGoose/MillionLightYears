import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/map.js', import.meta.url), 'utf8');
test('the galaxy map opens on the galaxy, not on the ship, and its rings are round the heart', () => {
  const open = src.slice(src.indexOf('  open(you)'), src.indexOf('  track(')); assert.match(open, /this\.tF\.copy\(inG \? V\(\.\.\.G\.pos\)/); assert.match(open, /this\.tD = this\.D = inG \? G\.R/);
  assert.match(src, /this\.grid\.position\.copy\(this\.rel\(V\(\.\.\.G\.pos\)\)\)/); assert.doesNotMatch(src, /this\.grid\.position\.set\(0, 0, 0\)/);
});
