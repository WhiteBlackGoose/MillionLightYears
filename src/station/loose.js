// Things that are not fastened: they drift and tumble in free fall, fall when
// the ship thrusts, and bounce off walls, furniture and people.
import * as THREE from 'three';
import { clearance, wallNormal } from './body.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), n = V(), d = V(), ax = V(), q = new THREE.Quaternion(), LIMIT = 90;
export class Loose {
  constructor(st) { this.st = st; this.list = []; }
  add(obj, p, r = .12, bounce = .5, room = '') { const o = { obj, p: p.clone(), v: V().randomDirection().multiplyScalar(.06), w: V().randomDirection().multiplyScalar(.5), r, bounce, room, home: p.clone(), rest: 0 }; obj.position.copy(p); this.st.group.add(obj); this.list.push(o); return o; }
  remove(o) { const i = this.list.indexOf(o); if (i >= 0) { this.list.splice(i, 1); o.obj.removeFromParent(); } }
  // Eaten: gone for so many seconds, then a new one stands in its place.
  eat(o, secs) { const i = this.list.indexOf(o); if (i < 0) return; const up = o.obj.parent; this.list.splice(i, 1); o.obj.removeFromParent(); (this.later ||= []).push({ o, up, left: secs }); }
  grow(dt) { for (const l of [...this.later || []]) if ((l.left -= dt) < 0) { this.later.splice(this.later.indexOf(l), 1); const o = l.o; o.p.copy(o.home); o.v.set(0, 0, 0); o.w.set(0, 0, 0); o.held = false; o.set = true; o.obj.position.copy(o.p); l.up?.add(o.obj); this.list.push(o); } }
  // What the machines throw out piles up only so far; the crew's own things stay.
  trim() { const T = this.list.filter(x => x.temp); while (T.length > LIMIT) this.remove(T.shift()); }
  step(dt, ctx, t) { this.trim(); this.grow(dt); const { g, person, heavy } = ctx, h = Math.min(dt, .05);
    for (const o of [...this.list]) { if (o.held) { o.obj.visible = true; continue; } if (o.life !== undefined && (o.life -= dt) < 0) { this.remove(o); continue; }
      const far = o.p.distanceTo(this.st.u.uEye.value); o.obj.visible = far < 45; if (far > 30) continue; if (o.grace > 0) o.grace -= dt;
      // Standing where it was put: only a push or something thrown moves it.
      if (o.set) { if (person) for (const y of [-.6, 0, .6]) { d.copy(o.p).sub(person.p).addScaledVector(person.up, -y); if (d.length() < o.r * .5 + .36 && person.v.lengthSq() > .04) o.set = false; } if (o.set) continue; }
      else if (o.v.lengthSq() > 1) for (const x of this.list) if (x.set && x.p.distanceTo(o.p) < x.r + o.r) { x.set = false; x.v.copy(o.v).multiplyScalar(.5); o.v.multiplyScalar(.6); }
      if (heavy) o.v.addScaledVector(g, h); else o.v.multiplyScalar(Math.exp(-h * .05));
      if (person && !(o.grace > 0)) for (const y of [-.6, 0, .6]) { d.copy(o.p).sub(person.p).addScaledVector(person.up, -y); const l = d.length(), m = o.r + .38; if (l < m && l > 1e-4) { d.divideScalar(l); o.p.addScaledVector(d, m - l); const rel = person.v.clone().sub(o.v).dot(d); if (rel > 0) { o.v.addScaledVector(d, rel * 1.25); o.w.add(V().randomDirection().multiplyScalar(rel)); } o.rest = 0; } }
      if (o.v.length() > 14) o.v.setLength(14); o.p.addScaledVector(o.v, h);
      const c = clearance(o.p.x, o.p.y, o.p.z, this.st.iris, this.st.solids) + o.r;
      if (c > 0) { wallNormal(o.p, this.st.iris, this.st.solids, n); o.p.addScaledVector(n, Math.min(c, .4)); const vn = o.v.dot(n); if (vn < 0) { o.v.addScaledVector(n, -vn * (1 + (vn < -.4 ? o.bounce : 0))); ax.crossVectors(n, o.v).divideScalar(Math.max(o.r, .05)); o.w.lerp(ax, heavy ? .5 : .2); if (heavy) o.v.multiplyScalar(Math.exp(-h * 1.6)); } }
      const w = o.w.length(); if (w > 1e-3) o.obj.quaternion.premultiply(q.setFromAxisAngle(ax.copy(o.w).divideScalar(w), Math.min(w, 12) * h)); o.w.multiplyScalar(Math.exp(-h * (heavy ? .8 : .04))); o.obj.position.copy(o.p); }
  }
}
