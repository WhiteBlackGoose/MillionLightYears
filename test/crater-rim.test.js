import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { HoleView } from '../src/holes.js';
import { GroundEdits } from '../src/ground-edits.js';
test('the wall of a crater ends at the cut in the ground, it does not come up beside it', () => {
  const R = 1e5, body = { R, P: { seed: 1 }, changes: { cuts: [], holes: [] }, pal: [], pos: new Vector3(), spinQ: new Quaternion() }; const E = new GroundEdits(body, x => 6 * Math.sin(x * R / 40)); body.terrain = { edits: E };
  const view = new HoleView({ add() { } }, null); let checked = 0;
  for (const r of [3, 12, 45]) { const h = [0, R + r * .2, 0, r]; E.dug.length = 0; E.dug.push(h); E.rebuild(); const g = view.build(body, h), P = g.attributes.position, A = g.attributes.above;
    for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)); assert.ok(d >= r * .999, 'short of the cut'); if (A.getX(i) > -.02 * r) { checked++; assert.ok(d < r * 1.006, `${r}: ${d / r}`); } } }
  assert.ok(checked > 100);
});
