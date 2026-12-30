import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setWay } from '../src/shuffle.js';
import { chaseView } from '../src/chase-camera.js';
import { beginAim, beginLook, dragLook, endLook } from '../src/free-look.js';
import { Vector3 } from 'three';
test('land made the other way never passes for this one in the workers cache', async () => {
  const { buildSystem } = await import('../src/system.js'), star = { id: 's', seed: 4242, k: 'star', T: 5600, L: 1, x: 0, y: 0, z: 0 }, keys = w => { setWay(w); return buildSystem({ ...star }).bodies.filter(b => b.P).map(b => b.P.key); };
  const a = keys('v8'), b = keys('moz'); setWay('v8'); assert.ok(a.length && b.length); for (const k of a) assert.ok(!b.includes(k), k);
});
test('dragging with the trigger held is left to the mouse look; without a weapon it turns the view, first person too', () => {
  const w = { pos: new Vector3(0, 100, 0), yaw: 0, pitch: 0, pov: true }, up = new Vector3(0, 1, 0), f = new Vector3(0, 0, -1), look = () => chaseView(w, { pos: new Vector3() }, up, f, null, .016).look;
  beginAim(w); assert.equal(dragLook(w, 10, 90), false); endLook(w); assert.equal(w.orbit, null);
  beginLook(w); assert.equal(dragLook(w, 0, -90), true); assert.ok(look().y > .25); dragLook(w, 200, 0); assert.ok(look().x > .3);
});
