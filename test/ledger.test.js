// What a voyage comes to, alone and with a crew, and beds one can lie in.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Ledger, cleanRun, together, killed } from '../src/ledger.js';
import { makeBunk, lieDown, standUp } from '../src/station/sit.js';
const shelf = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
test('the ledger counts, survives a reload, and starts anew after the end', () => {
  const s = shelf(), l = new Ledger(s); l.open(7); l.shot(); l.shot(); l.kill('crab'); l.kill('nonsense'); l.near(); l.step(1, { ship: 5e6, foot: 3, energy: 1e12 }, 100); l.keep();
  const again = new Ledger(s); again.open(7); assert.equal(again.run.shots, 2); assert.deepEqual(again.run.kills, { crab: 1 }); assert.equal(again.run.far, 5e6); assert.ok(again.news()); assert.equal(again.news(), null, 'told once');
  again.reset(); assert.equal(again.run.shots, 0); assert.equal(killed(again.run), 0); const other = new Ledger(s); other.open(8); assert.equal(other.run.near, 0);
});
test('a crew is summed up, the ship\'s way only once; rubbish from the net does no harm', () => {
  const a = cleanRun({ far: 100, shots: 3, near: 1, kills: { mite: 2 } }), b = cleanRun({ far: 90, shots: 5, near: 2, kills: { mite: 1, crab: 1 } }), t = together([a, b]);
  assert.equal(t.far, 100); assert.equal(t.shots, 8); assert.equal(t.near, 3); assert.deepEqual(t.kills, { mite: 3, crab: 1 }); assert.equal(cleanRun(null), null); assert.equal(cleanRun({ shots: 'x', far: -1, kills: { mite: 1e99 } }).shots, 0);
});
test('in a bed one lies on the back, the head on the pillow, and gets up beside it', () => {
  const m = new T.Matrix4().makeRotationY(1).setPosition(3, 4, 5), b = makeBunk(m, 'medical'), w = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(m), o = w(0, 0, 0);
  assert.ok(new T.Vector3(0, 0, -1).applyQuaternion(b.q).distanceTo(w(0, 1, 0).sub(o)) < 1e-6, 'faces up'); assert.ok(new T.Vector3(0, 1, 0).applyQuaternion(b.q).distanceTo(w(-1, 0, 0).sub(o)) < 1e-6, 'head to the pillow');
  const I = { p: new T.Vector3(), v: new T.Vector3(), spin: new T.Vector3(), q: new T.Quaternion(), body: new T.Quaternion() }; lieDown(I, b); assert.ok(I.sit); standUp(I); assert.ok(I.p.distanceTo(b.stand) < 1e-6); assert.ok(new T.Vector3(0, 1, 0).applyQuaternion(I.body).y > .999); assert.equal(I.sit, null);
});
