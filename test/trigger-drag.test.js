import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('moving the mouse never lets go of the trigger: Firefox reports no buttons while the mouse is captured', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), a = src.indexOf("addEventListener('mousemove', e =>"), move = src.slice(a, src.indexOf("document.addEventListener('mouseleave'", a));
  assert.ok(a > 0); assert.doesNotMatch(move, /handFire\s*=|roverFire\s*=|endLook\(/);
});
