import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LOCK } from '../src/station/plan.js';
import { newBody, stepBody } from '../src/station/body.js';
import { beginLook, dragLook, endLook } from '../src/free-look.js';
import { Line, LINE, stepSpace, spaceDist, hullDist, inLock, spaceView } from '../src/station/spacewalk.js';
const V = (x, y, z) => new Vector3(x, y, z), still = { f: 0, r: 0, u: 0, roll: 0, run: false, dyaw: 0, dpitch: 0 };
const start = () => { const I = newBody(); I.buck = false; I.p.copy(LOCK.mid); return [I, new Line(LOCK.hook, I.p)]; };
const run = (I, L, inp, s, reel, each) => { for (let i = 0; i < s * 60; i++) { stepSpace(I, inp, 1 / 60, L, { reel }); L.step(I.p.clone(), 1 / 60, reel ? 9 : 0); each?.(i); if (reel && inLock(I.p) && I.p.z > LOCK.out + 1.2) return i / 60; } return null; };
test('there is a way from the airlock out into space', () => { for (let z = LOCK.in - .5; z > -30; z -= .1) assert.ok(spaceDist(0, -42.4, z) < -.45, 'z ' + z); assert.ok(spaceDist(3, -42.4, -10.9) > 0); assert.ok(hullDist(0, -42, -40) > 20); });
test('straight out: the line holds softly, and the winch brings one home', () => {
  const [I, L] = start(); let far = 0, quick = 0; const v = V(0, 0, 0);
  run(I, L, { ...still, f: 1, run: true }, 32, false, () => { far = Math.max(far, I.p.distanceTo(LOCK.hook)); quick = Math.max(quick, I.v.distanceTo(v) * 60); v.copy(I.v); });
  assert.ok(far > LINE - 3 && far < LINE + 8, 'far ' + far); assert.ok(quick < 60, 'jerk ' + quick);
  const t = run(I, L, still, 60, true); assert.ok(t && t < 45, 'home after ' + t); });
for (const [name, moves] of [['behind the hull', [[{ f: 1 }, 4], [{ r: 1 }, 6], [{ f: -1 }, 9]]], ['above the ring', [[{ f: 1 }, 3], [{ u: 1, run: true }, 6], [{ f: -1 }, 8]]], ['to the garden ring', [[{ f: 1 }, 3], [{ u: 1, run: true }, 7], [{ f: 1, run: true }, 4]]], ['below the engines', [[{ f: 1 }, 3], [{ u: -1 }, 5], [{ f: -1 }, 9]]]]) test('round corners and back: ' + name, () => {
  const [I, L] = start(); let deep = -9; const chk = () => { deep = Math.max(deep, spaceDist(I.p.x, I.p.y, I.p.z)); };
  for (const [m, s] of moves) run(I, L, { ...still, ...m }, s, false, chk); const at = I.p.toArray().map(x => +x.toFixed(1));
  const t = run(I, L, still, 90, true, chk); assert.ok(t !== null, `from ${at} stuck at ${I.p.toArray().map(x => x.toFixed(1))}`); assert.ok(deep < -.2, 'in the hull ' + deep);
  assert.ok(L.p.every(q => spaceDist(q.x, q.y, q.z) < .25), 'line in the hull'); console.log(name, 'from', at.join(), 'home in', t.toFixed(0), 's'); });
test('looking around with the button held turns the view, not the body, and swings back', () => {
  for (const pov of [true, false]) {
    const [I] = start(); I.p.set(0, -43, -30); I.pitch = 0; const q = I.q.clone(), before = spaceView(I, 1 / 60, pov).view;
    beginLook(I); dragLook(I, 300, 40); const held = spaceView(I, 1 / 60, pov).view;
    assert.ok(held.angleTo(before) > .9); assert.ok(I.q.angleTo(q) < 1e-6);
    endLook(I); let v; for (let i = 0; i < 120; i++) v = spaceView(I, 1 / 60, pov).view; assert.ok(v.angleTo(before) < .01);
  }
});
test('weightless aboard moves as outside: rolling by jets, head first along the flight', () => {
  const up = I => V(0, 1, 0).applyQuaternion(I.q), head = I => V(0, 1, 0).applyQuaternion(I.body);
  for (const aboard of [true, false]) {
    const make = () => { const I = newBody(); I.buck = false; I.p.copy(aboard ? V(0, 10, -2.6) : V(0, -43, -60)); return I; };
    const L = aboard ? null : new Line(LOCK.hook, make().p), step = (I, inp) => aboard ? stepBody(I, V(0, 0, 0), inp, 1 / 60, 0, null) : stepSpace(I, inp, 1 / 60, L, { reel: false });
    const I = make(); let twist = 0; for (let i = 0; i < 70; i++) { const j = step(I, { ...still, roll: 1 }) || I.jets; twist = Math.max(twist, Math.abs(j?.twist || 0)); }
    assert.ok(up(I).y < .8, 'rolled ' + up(I).y); assert.ok(twist > 5, 'jets ' + twist);
    const J = make(); let lean = 0; for (let i = 0; i < 90; i++) { step(J, { ...still, f: 1, run: true }); lean = Math.max(lean, head(J).dot(V(0, 0, -1).applyQuaternion(J.q))); }
    assert.ok(lean > .5, (aboard ? 'aboard ' : 'outside ') + lean);
  }
});
