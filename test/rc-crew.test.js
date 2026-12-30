import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atGun } from '../src/station/apart.js';
test('everybody may fly a drone at the same time, each from a gallery of their own', () => {
  const room = p => ({ id: p }), mate = [{ id: 'a', name: 'A', gun: true, p: 'turret2' }];
  assert.equal(atGun(2, mate, room).id, 'a'); for (const n of [0, 1, 3]) assert.equal(atGun(n, mate, room), null);
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), a = src.indexOf('function launch(i)'), launch = src.slice(a, src.indexOf('\n}', a));
  assert.ok(a > 0); assert.doesNotMatch(launch, /multi\.peers/);
});
