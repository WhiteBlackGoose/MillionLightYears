import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V } from 'three';
test('1e19 light years from the start the map still tells the stars of a galaxy apart', async () => {
  globalThis.document ??= { querySelector: () => null, createElement: () => ({ style: {}, getContext: () => null }), body: {} }; globalThis.window ??= globalThis;
  const { GMap } = await import('../src/map.js'), G = { id: 'x', pos: [15295498962058842000, -1170532243487669500, -7707747635136549000], R: 3000 }, H = { id: 'y', pos: [G.pos[0] + 819200, G.pos[1], G.pos[2]], R: 9000 };
  const m = Object.assign(Object.create(GMap.prototype), { base: null, focus: new V(), tF: new V(), you: { G, p: new V(), at: new V() } }); m.rebase(G); m.focus.set(0, 0, 0); m.tF.set(0, 0, 0);
  const a = m.upos({ G, x: -137, y: -565, z: -376 }), heart = m.upos({ G, x: 0, y: 0, z: 0 }); assert.ok(Math.abs(a.distanceTo(heart) - Math.hypot(137, 565, 376)) < 1e-6); assert.equal(G.pos[0] - 137 - G.pos[0] === -137, false);
  m.focus.set(-137, -565, -376); m.track(new V(5, 6, 7), new V(), {}, [], H); assert.equal(m.focus.x, -137 - 819200); assert.equal(m.you.p.x, 5); assert.equal(m.gp(H).length(), 0);
});
