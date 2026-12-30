import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 as V } from 'three';
test('dragging with Ctrl moves the map, among the stars and inside a system', async () => {
  globalThis.innerHeight = 900; globalThis.document ??= { querySelector: () => null, createElement: () => ({ style: {}, getContext: () => null }), body: {} }; globalThis.window ??= globalThis;
  const { GMap } = await import('../src/map.js'), m = Object.assign(Object.create(GMap.prototype), { D: 900, cam: { quaternion: new Quaternion() }, tF: new V(), focus: new V(), moved: 0, loc: null });
  m.move(5, 5, true, 10, 0, true); assert.ok(m.tF.x < -9); m.loc = { t: new V(), o: new V() }; m.move(5, 5, true, 0, 10, true); assert.ok(m.loc.o.y > 9);
});
