import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { advanceSuit } from '../src/locomotion.js';
import { FallWatch, fallHurt } from '../src/fall.js';
const R = 1e5, body = g => ({ pos: new Vector3(), R, g, terrain: { q: new Quaternion(), qi: new Quaternion(), height: () => 0, floor: () => 0, raw: () => 0, edits: { holes: [] } } }), none = new Vector3();
function fall(g, high, { fps = 60, roof = 0, lift = 0, vy = 0 } = {}) {
  const b = body(g), w = { pos: new Vector3(0, R + 1.75 + high, 0), velocity: new Vector3(), vy, grounded: false, pack: { charge: 0, delay: 0, locked: true } }, watch = new FallWatch(); let worst = 0, braked = false, shown = null, hit = 0;
  const props = { collide: (p, r) => roof && p.y - r < R + roof && p.y > R + roof - 3 ? new Vector3(0, 1, 0) : null, push: () => null, resolve: () => null };
  for (let i = 0; i < 90 * fps && !w.grounded; i++) { const v = w.vy; advanceSuit(w, b, props, 1 / fps, none, lift, false); braked ||= w.brake > 0; if (w.grounded) hit = -v; shown = watch.step(1 / fps, { pos: w.pos.clone(), grounded: w.grounded, thrusting: w.brake > 0, impact: w.impact, splash: 0 }) || shown; worst = Math.max(worst, -v); }
  return { hit, worst, braked, hurt: shown ? fallHurt(shown.speed, shown.water) : 0, landed: w.grounded };
}
test('an empty pack still sets one down softly, from any height and weight', () => {
  for (const g of [1.6, 9.8, 22]) for (const high of [6, 40, 300]) for (const fps of [15, 60]) { const f = fall(g, high, { fps }); assert.ok(f.landed, `${g} ${high} ${fps} never landed`); assert.ok(f.hit < 7.6, `${g} m/s2 from ${high} m at ${fps}: ${f.hit.toFixed(1)} m/s`); assert.equal(f.hurt, 0, `${g} ${high} ${fps}: hit ${f.hit}`); }
});
test('a jump is left alone', () => { const f = fall(9.8, 1.2); assert.ok(f.landed && !f.braked); });
