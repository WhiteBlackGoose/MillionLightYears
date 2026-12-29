import test from 'node:test';
import assert from 'node:assert/strict';
import { depthOf, wOf, NEARZ } from '../src/core.js';
// The shader expressions, run as they are.
const js = (s, v) => new Function(v, 'uNearD', 'const {max,log2,exp2}={max:Math.max,log2:Math.log2,exp2:x=>2**x};return ' + s);
const D = js(depthOf('w'), 'w'), W = js(wOf('z'), 'z');

test('depth grows with distance and stays within 0..1, outside and aboard', () => {
  for (const on of [0, 1]) { let last = -1; for (let e = -3; e <= 15; e += .01) { const d = D(10 ** e, on); assert.ok(d > last, `${on} ${e}`); assert.ok(d >= 0 && d <= 1.000001); last = d; } }
});
test('aboard the parts join without a step', () => { for (const w of [.06, 80]) assert.ok(Math.abs(D(w * .999999, 1) - D(w * 1.000001, 1)) < 1e-6); });
test('the distance can be read back', () => { for (const on of [0, 1]) for (let e = -2; e < 14; e += .1) { const w = 10 ** e; assert.ok(Math.abs(W(D(w, on), on) / w - 1) < 1e-3, `${on} ${w}`); } });
test('what the GPU interpolates for the rooms is the same depth', () => {
  const z = new Function('w', 'const gl_Position={w};' + NEARZ + 'return (gl_Position.z/w+1)/2;'); for (const w of [.07, .5, 3, 20, 79]) assert.ok(Math.abs(z(w) - D(w, 1)) < 1e-7);
});
test('24 bits tell apart what is 4 mm apart at 40 m', () => assert.ok(D(40.004, 1) - D(40, 1) > 2 ** -24));
