import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Patient, Slots } from '../src/patient.js';
function rig(ext = true) {
  const programs = new Map(), props = { get: m => ({ currentProgram: programs.get(m) }) }; let t = 0; const compiled = [];
  const r = { info: { programs: [] }, extensions: { get: () => ext ? {} : null }, properties: props, compile(o) { o.traverse(q => { if (q.material) { compiled.push(q); if (!programs.has(q.material)) { const p = { done: false, isReady: () => p.done, getUniforms() { p.linked = (p.linked || 0) + 1; } }; programs.set(q.material, p); } } }); } };
  return { p: new Patient(r, () => t), programs, compiled, go: ms => { t += ms; } };
}
const cam = new T.PerspectiveCamera(), mesh = () => new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial());
test('a new thing is left out until its shader is done, then drawn; nothing is compiled twice', () => {
  const { p, programs, compiled, go } = rig(), s = new T.Scene(), a = mesh(), b = mesh(); a.layers.enable(1); const mask = a.layers.mask; a.add(b); s.add(a);
  let h = p.before(s, cam); assert.deepEqual([a.layers.mask, b.layers.mask], [0, 0]); p.after(h); assert.equal(a.layers.mask, mask); assert.equal(b.layers.mask, 1); assert.equal(compiled.length, 2); assert.deepEqual(a.children, [b]);
  programs.get(b.material).done = true; go(50); h = p.before(s, cam); assert.equal(b.layers.mask, 1); assert.equal(a.layers.mask, 0); p.after(h); programs.get(a.material).done = true; assert.equal(p.before(s, cam), undefined); assert.equal(compiled.length, 2); assert.equal(p.late.length, 2);
});
test('never hidden for good; where the browser cannot, one shader at a time', () => {
  const { p, go } = rig(), s = new T.Scene(), a = mesh(); s.add(a); p.after(p.before(s, cam)); go(13000); assert.equal(p.before(s, cam), undefined);
  const q = rig(false), z = new T.Scene(); z.add(mesh(), mesh(), mesh()); const left = []; for (let i = 0; i < 4; i++) { q.go(50); const h = q.p.before(z, cam); left.push(h?.length || 0); q.p.after(h); } assert.deepEqual(left, [2, 1, 0, 0]); assert.deepEqual([...q.programs.values()].map(p => p.linked), [1, 1, 1]);
});
test('lamps come and go, their number in the picture does not', () => {
  const { p } = rig(), s = new T.Scene(), g = new T.Group(), a = new T.PointLight(0xff0000, 9, 20, 1.5); p.slots = new Slots(s, 3); s.add(g); g.position.set(5, 0, 0); g.add(a);
  const count = () => { let n = 0; s.traverseVisible(o => { if (o.isLight && o.layers.test(cam.layers)) n++; }); return n; }, frame = () => p.after(p.before(s, cam));
  frame(); assert.equal(count(), 3); assert.equal(p.slots.lamps[0].intensity, 9); assert.equal(p.slots.lamps[0].position.x, 5); a.visible = false; frame(); assert.equal(count(), 3); assert.equal(p.slots.lamps[0].intensity, 0);
  a.visible = true; for (let i = 0; i < 5; i++) s.add(new T.PointLight(0xffffff, .1, 5)); frame(); assert.equal(count(), 3); assert.equal(p.slots.lamps[0].intensity, 9);
});
