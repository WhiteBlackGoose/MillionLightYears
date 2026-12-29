// Taking loose things, setting them down where one looks, throwing them.
// All in station metres. What stands somewhere is `set`: it stays, upright,
// until something bumps it (loose.js).
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), REACH = 2.3;
const a = V(), b = V(), c = V(), e1 = V(), e2 = V(), h = V(), s = V(), q0 = new THREE.Quaternion();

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

// The triangles of the rooms' own meshes inside a box, for a handful of rays.
export class Faces {
  gather(kits, box) {
    const out = this.t = []; for (const k of kits) { if (!k.mesh || !k.group.visible || box.distanceToPoint(k.ball.center) > k.ball.radius) continue;
      const p = k.mesh.geometry.attributes.position.array, { min: m, max: M } = box;
      for (let i = 0; i < p.length; i += 9) {
        if (p[i] < m.x && p[i + 3] < m.x && p[i + 6] < m.x || p[i] > M.x && p[i + 3] > M.x && p[i + 6] > M.x) continue;
        if (p[i + 1] < m.y && p[i + 4] < m.y && p[i + 7] < m.y || p[i + 1] > M.y && p[i + 4] > M.y && p[i + 7] > M.y) continue;
        if (p[i + 2] < m.z && p[i + 5] < m.z && p[i + 8] < m.z || p[i + 2] > M.z && p[i + 5] > M.z && p[i + 8] > M.z) continue;
        for (let j = 0; j < 9; j++) out.push(p[i + j]); } }
    return this;
  }
  // Nearest face looking against the ray; both: any face.
  ray(o, d, max, both) { const t = this.t; let best = null, near = max;
    for (let i = 0; i < t.length; i += 9) { a.set(t[i], t[i + 1], t[i + 2]); e1.set(t[i + 3], t[i + 4], t[i + 5]).sub(a); e2.set(t[i + 6], t[i + 7], t[i + 8]).sub(a);
      h.crossVectors(d, e2); const det = e1.dot(h); if (both ? Math.abs(det) < 1e-9 : det < 1e-9) continue; const f = 1 / det; s.copy(o).sub(a); const u = f * s.dot(h); if (u < 0 || u > 1) continue;
      c.crossVectors(s, e1); const v = f * d.dot(c); if (v < 0 || u + v > 1) continue; const l = f * e2.dot(c); if (l > 1e-4 && l < near) { near = l; best = { l, n: b.crossVectors(e1, e2).normalize().clone() }; } }
    return best; }
}

export class Hands {
  constructor(st) {
    this.st = st; this.faces = new Faces(); this.held = null; this.aimed = null; this.spot = null; this.wait = 0; this.moving = []; this.hold = 0;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#7fe0ff').multiplyScalar(1.4), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.ring.visible = false; this.ring.renderOrder = 4; st.group.add(this.ring);
  }
  // eye, dir: the camera. head: where the person's own reach starts.
  look(I, eye, dir, head, dt) {
    this.I = I; this.eye = eye.clone(); this.dir = dir.clone(); this.head = head.clone();
    if ((this.wait -= dt) > 0) return; this.wait = .07; this.aimed = null; const was = this.spot; this.spot = null; const max = eye.distanceTo(head) + REACH;
    if (!this.held) { let best = .16; for (const o of this.st.loose.list) { if (o.p.distanceTo(head) > REACH) continue; a.copy(o.p).sub(eye); const l = a.dot(dir); if (l < .1) continue; const off = Math.sqrt(Math.max(0, a.lengthSq() - l * l)) - o.r; if (off < best) { best = off; this.aimed = o; } } }
    else this.spot = this.place(eye, dir, max, was);
  }
  place(eye, dir, max) {
    const o = this.held, S = stance(o), end = eye.clone().addScaledVector(dir, max), box = new THREE.Box3().setFromPoints([eye, end]).expandByScalar(.6); box.min.y -= 2.2;
    const F = this.faces.gather(Object.values(this.st.kits), box), down = V(0, -1, 0), hit = F.ray(eye, dir, max); let p;
    if (hit) end.copy(eye).addScaledVector(dir, hit.l);
    if (hit && hit.n.y > .85) p = end; else { if (hit) end.addScaledVector(hit.n, S.w + .03); end.y += .02; const d = F.ray(end, down, 2.2); if (!d || d.n.y < .85) return null; p = end.setY(end.y - d.l); }
    const others = this.st.loose.list.filter(x => x !== o && x.p.distanceTo(p) < 1), at = V(), r = V(), side = V();
    const fits = () => { for (const x of others) { const w = stance(x).w; if (Math.hypot(x.p.x - at.x, x.p.z - at.z) < S.w + w && x.p.y - x.r < at.y + S.h && x.p.y + x.r > at.y) return false; }
      for (let i = 0; i < 5; i++) { const k = i ? S.w * .8 : 0, g = i * Math.PI / 2; r.set(at.x + Math.sin(g) * k, at.y + .06, at.z + Math.cos(g) * k); const d = F.ray(r, down, .09); if (!d || Math.abs(d.l - .06) > .012) return false; }
      for (const y of [.03, S.h * .6]) for (let i = 0; i < 4; i++) { const g = (i + .5) * Math.PI / 2; r.set(at.x, at.y + y, at.z); if (F.ray(r, side.set(Math.sin(g), 0, Math.cos(g)), S.w * 1.05, true)) return false; }
      return !F.ray(r.set(at.x, at.y + .02, at.z), Y, S.h, true); };
    for (const R of [0, .06, .13, .22]) for (let i = 0; i < (R ? 8 : 1); i++) { at.set(p.x + Math.sin(i * Math.PI / 4) * R, p.y, p.z + Math.cos(i * Math.PI / 4) * R); if (fits()) return at.clone(); }
    return null;
  }
  take() { const o = this.aimed; if (!o || this.held || !this.st.loose.list.includes(o)) return false; this.held = o; this.moving = this.moving.filter(m => m.o !== o); o.held = true; o.set = false; o.temp = false; o.life = undefined; o.v.set(0, 0, 0); this.t = 0; this.aimed = null; this.wait = 0; return true; }
  // Gently: onto the marked spot, or simply let go.
  put() { const o = this.held; if (!o) return null; const at = this.spot && this.place(this.eye, this.dir, this.eye.distanceTo(this.head) + REACH); if (!at) { this.drop(); return 'free'; }
    const S = stance(o), f = V(0, 0, -1).applyQuaternion(this.I.q), to = new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(-f.x, -f.z)).multiply(S.turn);
    this.moving.push({ o, t: 0, p0: o.p.clone(), q0: o.obj.quaternion.clone(), p1: at.setY(at.y + S.y + .002), q1: to }); this.held = null; this.spot = null; return 'set'; }
  drop(v) { const o = this.held; if (!o) return null; this.held = null; this.spot = null; o.held = false; o.grace = .7; if (v) o.v.copy(v); else o.v.copy(this.I?.v || o.v.set(0, 0, 0)); o.w.set(0, 0, 0); return o; }
  // power 0..1
  throw(power) { const o = this.held; if (!o) return null; const v = this.dir.clone().multiplyScalar(4 + 8 * power).add(this.I.v); if (this.st.lastHeavy) v.y += .8; this.drop(v); o.w.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(6 + 6 * power); if (this.I.free) this.I.v.addScaledVector(this.dir, -.12 - .25 * power); return o; }
  // Frame by frame: what is in the hand, what is on its way, the marker.
  // palm: the right palm; body: the person's rotation.
  step(dt, palm, body) {
    const o = this.held; this.hold += ((o ? 1 : 0) - this.hold) * (1 - Math.exp(-dt * 11));
    if (o && palm) { const S = stance(o), k = 1 - Math.exp(-dt * (10 + 60 * (this.t += dt))); a.set(-S.w - .02, Math.min(.03, S.y - .05), -.03).applyQuaternion(body).add(palm); o.p.lerp(a, Math.min(1, k)); q0.copy(body).multiply(S.turn); o.obj.quaternion.slerp(q0, Math.min(1, k)); o.obj.position.copy(o.p); }
    for (const m of [...this.moving]) { m.t = Math.min(1, m.t + dt / .32); const u = m.t * m.t * (3 - 2 * m.t); m.o.p.lerpVectors(m.p0, m.p1, u); m.o.p.y += Math.sin(Math.PI * u) * .05; m.o.obj.quaternion.slerpQuaternions(m.q0, m.q1, u); m.o.obj.position.copy(m.o.p); if (m.t === 1) { m.o.held = false; m.o.set = true; m.o.v.set(0, 0, 0); m.o.w.set(0, 0, 0); this.moving.splice(this.moving.indexOf(m), 1); this.onset?.(m.o); } }
    const R = this.ring; R.visible = !!(this.held ? this.spot : this.aimed); if (!R.visible) return;
    if (this.held) { R.position.copy(this.spot); R.position.y += .008; R.quaternion.identity(); R.scale.setScalar(stance(this.held).w * 1.25); }
    else { R.position.copy(this.aimed.p); R.quaternion.setFromUnitVectors(Y, a.copy(this.eye).sub(this.aimed.p).normalize()); R.scale.setScalar(this.aimed.r * 1.35); }
  }
}
