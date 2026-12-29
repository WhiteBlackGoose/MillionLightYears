// Things that are not fastened: they drift and tumble in free fall, fall when
// the ship thrusts, and bounce off walls, furniture and people.
import * as THREE from 'three';
import { clearance, wallNormal } from './body.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), n = V(), d = V(), ax = V(), q = new THREE.Quaternion(), LIMIT = 160;
export class Loose {
  constructor(st) { this.st = st; this.list = []; }
  add(obj, p, r = .12, bounce = .5, room = '') { const o = { obj, p: p.clone(), v: V().randomDirection().multiplyScalar(.06), w: V().randomDirection().multiplyScalar(.5), r, bounce, room, home: p.clone(), rest: 0 }; obj.position.copy(p); this.st.group.add(obj); this.list.push(o); if (this.list.length > LIMIT) this.remove(this.list.find(x => x.temp) || this.list[0]); return o; }
  remove(o) { const i = this.list.indexOf(o); if (i >= 0) { this.list.splice(i, 1); o.obj.removeFromParent(); } }
  step(dt, ctx, t) { const { g, person, heavy } = ctx, h = Math.min(dt, .05);
    for (const o of [...this.list]) { if (o.life !== undefined && (o.life -= dt) < 0) { this.remove(o); continue; }
      const far = o.p.distanceTo(this.st.u.uEye.value); o.obj.visible = far < 45; if (far > 30) continue;
      if (heavy) o.v.addScaledVector(g, h); else o.v.multiplyScalar(Math.exp(-h * .05));
      if (person) for (const y of [-.6, 0, .6]) { d.copy(o.p).sub(person.p).addScaledVector(person.up, -y); const l = d.length(), m = o.r + .38; if (l < m && l > 1e-4) { d.divideScalar(l); o.p.addScaledVector(d, m - l); const rel = person.v.clone().sub(o.v).dot(d); if (rel > 0) { o.v.addScaledVector(d, rel * 1.25); o.w.add(V().randomDirection().multiplyScalar(rel)); } o.rest = 0; } }
      if (o.v.length() > 14) o.v.setLength(14); o.p.addScaledVector(o.v, h);
      const c = clearance(o.p.x, o.p.y, o.p.z, this.st.iris, this.st.solids) + o.r;
      if (c > 0) { wallNormal(o.p, this.st.iris, this.st.solids, n); o.p.addScaledVector(n, Math.min(c, .4)); const vn = o.v.dot(n); if (vn < 0) { o.v.addScaledVector(n, -vn * (1 + (vn < -.4 ? o.bounce : 0))); ax.crossVectors(n, o.v).divideScalar(Math.max(o.r, .05)); o.w.lerp(ax, heavy ? .5 : .2); if (heavy) o.v.multiplyScalar(Math.exp(-h * 1.6)); } }
      const w = o.w.length(); if (w > 1e-3) o.obj.quaternion.premultiply(q.setFromAxisAngle(ax.copy(o.w).divideScalar(w), Math.min(w, 12) * h)); o.w.multiplyScalar(Math.exp(-h * (heavy ? .8 : .04))); o.obj.position.copy(o.p); }
  }
}
