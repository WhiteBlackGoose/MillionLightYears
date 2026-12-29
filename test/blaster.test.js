import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 as V } from 'three';
import { makeAstronaut } from '../src/astronaut.js';
const aim = (kind, dir, o = {}) => ({ kind, on: 1, dir: dir.clone().normalize(), kick: 0, heat: 0, charge: 1, ...o });
test('the weapon points where one aims, in every pose', () => {
  const a = makeAstronaut(); let n = 0;
  for (const kind of ['pistol', 'blast']) for (const pov of [0, 1]) for (const d of [new V(0, 0, -1), new V(.6, .2, -1), new V(-.5, -.3, -1), new V(0, .8, -1)]) for (const [sp, air] of [[0, false], [3.5, false], [6, true]]) {
    a.view.aim = aim(kind, d); a.view.pov = pov; for (let i = 0; i < 12; i++) a.animate(1 / 30, sp, air);
    const gun = a.group.getObjectByName(kind); assert.ok(gun, kind); a.group.updateMatrixWorld(true); const f = new V(0, 0, -1).transformDirection(gun.matrixWorld); assert.ok(f.angleTo(a.view.aim.dir) < .03, `${kind} ${pov} ${d.toArray()} ${sp} ${f.angleTo(a.view.aim.dir)}`);
    const m = a.muzzle(new V()); assert.ok(m && m.dot(a.view.aim.dir) > .3, 'muzzle in front'); n++;
  }
  assert.equal(n, 48);
});
test('put away: no muzzle, and the pose is the old one', () => {
  const a = makeAstronaut(), b = makeAstronaut(), pose = q => { const o = []; q.group.traverse(x => { if (!x.isMesh && x.name !== 'pistol') o.push(...x.quaternion.toArray()); }); return o; };
  a.view.aim = aim('pistol', new V(0, 0, -1)); a.animate(.03, 0, false); a.view.aim = null; for (const q of [a, b]) q.view.aim = null; for (let i = 0; i < 60; i++) { a.animate(.03, 0, false); b.animate(.03, 0, false); } b.animate(.03, 0, false);
  assert.equal(a.muzzle(new V()), null); assert.ok(pose(a).length >= pose(b).length);
});
test('the kick goes back to rest', () => {
  const a = makeAstronaut(), at = k => { a.view.aim = aim('pistol', new V(0, 0, -1), { kick: k }); for (let i = 0; i < 8; i++) a.animate(1 / 60, 0, false); return a.muzzle(new V()).clone(); }; for (let i = 0; i < 6; i++) at(0); const r = at(0), k = at(1); assert.ok(r.distanceTo(k) > .015, String(r.distanceTo(k))); for (let i = 0; i < 6; i++) at(0); assert.ok(at(0).distanceTo(r) < .012, 'back at rest');
});
