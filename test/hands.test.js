import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Hands, stance } from '../src/station/hands.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// A floor at 0 and a table, its top at .8.
function room() {
  const box = (w, h, l, x, y, z) => new THREE.BoxGeometry(w, h, l).toNonIndexed().translate(x, y, z).attributes.position.array;
  const all = [...box(10, .1, 10, 0, -.05, 0), ...box(1.2, .1, .8, 0, .75, -1.2), ...box(10, 4, .1, 0, 2, -3)];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(all, 3)); g.computeBoundingSphere();
  const st = { group: new THREE.Group(), kits: { a: { mesh: new THREE.Mesh(g), group: { visible: true }, ball: g.boundingSphere } }, loose: { list: [] }, lastHeavy: true };
  const add = (geo, p) => { const o = { obj: new THREE.Mesh(geo), p, v: V(0, 0, 0), w: V(0, 0, 0), r: .1 }; o.obj.position.copy(p); st.loose.list.push(o); return o; };
  const H = new Hands(st), I = { q: new THREE.Quaternion(), v: V(0, 0, 0), free: false }, eye = V(0, 1.6, 0);
  const look = to => { H.wait = 0; H.look(I, eye, to.clone().sub(eye).normalize(), eye, .1); };
  const run = () => { for (let i = 0; i < 60; i++) H.step(1 / 60, V(.2, 1.3, -.5), new THREE.Quaternion()); };
  return { st, add, H, I, look, run };
}
const cup = () => new THREE.CylinderGeometry(.067, .067, .145, 16);

test('a cup is taken, and set down upright on the table', () => {
  const { add, H, look, run } = room(), o = add(cup(), V(.3, 1.2, -1)); o.obj.quaternion.set(.5, .5, .5, .5);
  look(o.p); assert.equal(H.aimed, o); assert.ok(H.take()); run(); assert.ok(o.p.distanceTo(V(.2, 1.3, -.5)) < .2);
  look(V(.1, .8, -1.1)); assert.ok(H.spot); assert.equal(H.put(), 'set'); run();
  assert.ok(o.set && !o.held); assert.ok(Math.abs(o.p.y - .8 - .0725) < .006, 'stands on the top: ' + o.p.y);
  assert.ok(V(0, 1, 0).applyQuaternion(o.obj.quaternion).y > .999);
});
test('at the edge it moves in until it stands, and two never share a place', () => {
  const { add, H, look, run } = room(), one = add(cup(), V(0, 1.2, -1)), two = add(cup(), V(.5, 1.3, -1));
  look(one.p); H.take(); look(V(.59, .8, -1.2)); H.put(); run(); assert.ok(one.set); assert.ok(one.p.x < .56 && one.p.y > .8);
  look(two.p); H.take(); look(V(one.p.x, .8, one.p.z)); H.put(); run(); assert.ok(two.set); assert.ok(Math.hypot(two.p.x - one.p.x, two.p.z - one.p.z) > .13);
});
test('looking at a wall puts it on the floor below; out of reach it is let go', () => {
  const { add, H, look, run, I } = room(), o = add(cup(), V(0, 1.2, -1));
  look(o.p); H.take(); look(V(0, 1.6, -3)); assert.ok(H.spot && H.spot.y < .01); H.st.kits = {}; H.wait = 0; look(V(0, 3, 1)); assert.equal(H.put(), 'free'); assert.ok(!o.held && !o.set && o.v.length() === 0); void run, I;
});
test('a book lies flat, a thrown thing flies where one looks', () => {
  const { add, H, look, I } = room(), o = add(new THREE.BoxGeometry(.195, .25, .053), V(0, 1.4, -1));
  assert.ok(stance(o).h < .06); I.free = true; look(o.p); H.take(); const d = H.dir.clone(); H.st.lastHeavy = false; H.throw(1); assert.ok(o.v.length() > 11 && o.v.clone().normalize().dot(d) > .999); assert.ok(I.v.dot(d) < 0);
});
