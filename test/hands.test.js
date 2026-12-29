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

test('a cup is taken into the hand and let go where it is', () => {
  const { add, H, look, run } = room(), o = add(cup(), V(.3, 1.2, -1)); o.set = true;
  look(o.p); assert.equal(H.aimed, o); assert.ok(H.take()); assert.ok(!o.set); run(); assert.ok(o.p.distanceTo(V(.2, 1.3, -.5)) < .2);
  assert.equal(H.drop(), o); assert.ok(!H.held && !o.held && !o.set && o.v.length() === 0);
});
test('the longer the wind-up, the harder the throw', () => {
  const speed = k => { const { add, H, look } = room(), o = add(cup(), V(0, 1.2, -1)); H.st.lastHeavy = false; look(o.p); H.take(); H.throw(k); return o.v.length(); };
  assert.ok(speed(.05) < 3.5 && speed(.5) > 6 && speed(1) > 11);
});
test('a book lies flat, a thrown thing flies where one looks', () => {
  const { add, H, look, I } = room(), o = add(new THREE.BoxGeometry(.195, .25, .053), V(0, 1.4, -1));
  assert.ok(stance(o).h < .06); I.free = true; look(o.p); H.take(); const d = H.dir.clone(); H.st.lastHeavy = false; H.throw(1); assert.ok(o.v.length() > 11 && o.v.clone().normalize().dot(d) > .999); assert.ok(I.v.dot(d) < 0);
});
