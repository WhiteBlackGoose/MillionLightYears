// Taking loose things, letting go of them, throwing them. In station metres.
// What stands somewhere is `set`: it stays until something bumps it (loose.js).
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), REACH = 2.3;
const a = V(), b = V(), c = V(), q0 = new THREE.Quaternion();

// How a thing stands: its turn, half width and the height of its middle. Flat
// things (a book, a wrench) lie on their broad side instead.
export function stance(o) {
  if (o.stance) return o.stance;
  const box = new THREE.Box3(), keep = o.obj.quaternion.clone(), pos = o.obj.position.clone(), turn = new THREE.Quaternion();
  const measure = () => { box.makeEmpty(); o.obj.traverse(m => { const P = m.geometry?.attributes.position; if (!P) return; m.updateMatrix(); for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); for (let n = m; n !== o.obj; n = n.parent) { n.updateMatrix(); a.applyMatrix4(n.matrix); } box.expandByPoint(a.multiply(o.obj.scale).applyQuaternion(turn)); } }); };
  measure(); const w = box.max.x - box.min.x, t = box.max.y - box.min.y, l = box.max.z - box.min.z;
  if (Math.min(w, l) < t * .36) { turn.setFromAxisAngle(w < l ? V(0, 0, 1) : V(1, 0, 0), Math.PI / 2); measure(); }
  o.obj.quaternion.copy(keep); o.obj.position.copy(pos);
  return o.stance = { turn, w: Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z), y: -box.min.y, h: box.max.y - box.min.y };
}

export class Hands {
  constructor(st) {
    this.st = st; this.held = null; this.aimed = null; this.wait = 0; this.hold = 0;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe0ff').multiplyScalar(1.4), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.ring.visible = false; this.ring.renderOrder = 4; st.group.add(this.ring);
  }
  // eye, dir: the camera. head: where the person's own reach starts.
  look(I, eye, dir, head, dt) {
    this.I = I; this.eye = eye.clone(); this.dir = dir.clone(); this.head = head.clone();
    if ((this.wait -= dt) > 0) return; this.wait = .07; this.aimed = null;
    if (!this.held) { let best = .16; for (const o of this.st.loose.list) { if (o.p.distanceTo(head) > REACH) continue; a.copy(o.p).sub(eye); const l = a.dot(dir); if (l < .1) continue; const off = Math.sqrt(Math.max(0, a.lengthSq() - l * l)) - o.r; if (off < best) { best = off; this.aimed = o; } } }
  }
  take() { const o = this.aimed; if (!o || this.held || !this.st.loose.list.includes(o)) return false; this.held = o; o.held = true; o.set = false; o.temp = false; o.life = undefined; o.v.set(0, 0, 0); this.t = 0; this.aimed = null; this.wait = 0; return true; }
  drop(v) { const o = this.held; if (!o) return null; this.held = null; o.held = false; o.grace = .7; if (v) o.v.copy(v); else o.v.copy(this.I?.v || o.v.set(0, 0, 0)); o.w.set(0, 0, 0); return o; }
  // power 0..1
  throw(power) { const o = this.held; if (!o) return null; const v = this.dir.clone().multiplyScalar(2.5 + 9.5 * power).add(this.I.v); if (this.st.lastHeavy) v.y += .8; this.drop(v); o.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(6 + 6 * power); if (this.I.free) this.I.v.addScaledVector(this.dir, -.12 - .25 * power); return o; }
  // Frame by frame: what is in the hand, and the marker.
  // palm: the right palm; body: the person's rotation.
  step(dt, palm, body) {
    const o = this.held; this.hold += ((o ? 1 : 0) - this.hold) * (1 - Math.exp(-dt * 11));
    if (o && palm) { const S = stance(o), k = 1 - Math.exp(-dt * (10 + 60 * (this.t += dt))); a.set(-S.w - .02, Math.min(.03, S.y - .05), -.03).applyQuaternion(body).add(palm); o.p.lerp(a, Math.min(1, k)); q0.copy(body).multiply(S.turn); o.obj.quaternion.slerp(q0, Math.min(1, k)); o.obj.position.copy(o.p); }
    const R = this.ring; R.visible = !this.held && !!this.aimed; if (!R.visible) return;
    { R.position.copy(this.aimed.p); R.quaternion.setFromUnitVectors(Y, a.copy(this.eye).sub(this.aimed.p).normalize()); R.scale.setScalar(this.aimed.r * 1.35); }
  }
}
