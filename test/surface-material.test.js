import test from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { of, materialOf, SOFT, PLASTIC, METAL, SATIN, PAINT } from '../src/station/surface.js';
const is = c => { const q = new Color(c); return materialOf(q.r, q.g, q.b); };
test('a colour can be told what it is made of, and looks the same', () => {
  for (const c of [0x101822, 0xffffff, 0x8094a6, 0x9caab5, 0xf15b22, 0]) for (const m of [SOFT, PLASTIC, METAL]) { const k = of(m, c); assert.equal(is(k), m); assert.equal(of(m, c), k); for (const s of [16, 8, 0]) assert.ok(Math.abs((k >> s & 255) - (c >> s & 255)) <= 3); }
  assert.equal(is(0x8094a6), SATIN); assert.equal(is(0xf15b22), PAINT);
});
