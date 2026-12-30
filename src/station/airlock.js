// The airlock: its two doors, the air in it, the lamps, the winch and the
// line. phase: in (inner door open) · drain · open (outer door open) · fill.
import * as THREE from 'three';
import { LOCK } from './plan.js';
import { Line, LINE } from './spacewalk.js';
import { slab } from './body.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = THREE.MathUtils.smootherstep;
const AIR = 2.2, DOOR = 1.1, SIDES = 6;

const PHASES = ['in', 'drain', 'open', 'fill'];
export class Airlock {
  constructor(station) {
    this.st = station; this.inner = 1; this.outer = 0; this.air = 1; this.phase = 'in'; this.line = null; this.sound = null; this.fast = false;
    const box = (z, open) => { const c = V(0, LOCK.floor + LOCK.h / 2, z), s = [LOCK.floor, LOCK.h, z], shut = slab(...s); return { c, reach: 3.4, data: () => open() ? null : { t: 'slab', c: c.toArray(), s, reach: 3.4 }, dist: (x, y, zz) => open() ? 9 : shut(x, y, zz) }; };
    station.solids.add(box(LOCK.in, () => this.inner > .75)); station.solids.add(box(LOCK.out + .5, () => this.outer > .75));
  }
  // kit: the dock's. Everything that moves or changes colour.
  build(kit) {
    const std = (c, r = .4, m = .55) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), ink = std(0x243040), steel = std(0xaab4bf, .3), yellow = std(0xffac20, .45, .3), g = this.group = new THREE.Group();
    g.position.y = LOCK.floor; kit.live(g, null, null);
    this.lamp = new THREE.MeshBasicMaterial({ color: 0x57ffb0 }); this.bar = new THREE.MeshBasicMaterial({ color: 0x74dfff }); const glass = new THREE.MeshStandardMaterial({ color: 0x18344a, roughness: .12, metalness: .8, transparent: true, opacity: .55 });
    const put = (o, geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); o.add(q); return q; }, B = (w, h, d) => new THREE.BoxGeometry(w, h, d), hh = LOCK.h + .1;
    const leaves = (z, face) => [-1, 1].map(s => { const o = new THREE.Group(); o.position.z = z; g.add(o); const w = 1.56, c = s * w / 2;
      put(o, B(w, .92, .16), yellow, c, .46, 0); put(o, B(w, 1.14, .16), yellow, c, hh - .57, 0); put(o, B(w - .95, 1.24, .16), yellow, s * (.95 + (w - .95) / 2), 1.54, 0); put(o, B(.16, 1.24, .16), yellow, s * .08, 1.54, 0); put(o, B(.8, 1.24, .03), glass, s * .55, 1.54, 0);
      for (const f of [-1, 1]) { put(o, B(w, .1, .03), ink, c, .97, f * .09); put(o, B(w, .1, .03), ink, c, 2.11, f * .09); put(o, B(.07, hh, .03), steel, s * .05, hh / 2, f * .09); put(o, B(.9, .16, .025), ink, s * .8, .5, f * .09); put(o, B(.04, 1.1, .03), this.lamp, s * .2, 1.54, f * .09); }
      return { o, s }; });
    this.inners = leaves(LOCK.in); this.outers = leaves(LOCK.out + .5);
    for (const z of [LOCK.in + .42, LOCK.in - .42]) for (const s of [-1, 1]) put(g, new THREE.SphereGeometry(.075, 14, 10), this.lamp, s * 1.25, LOCK.h - .16, z);
    // The pressure gauge: a bar on either side wall that empties with the air.
    this.gauges = [-1, 1].map(s => { put(g, B(.05, 1.5, .26), ink, s * (LOCK.w - .03), 1.75, -8.4); const b = put(g, B(.03, 1.36, .13).translate(0, .68, 0), this.bar, s * (LOCK.w - .06), 1.07, -8.4); return b; });
    // Winch: a drum with the line's free end.
    const w = new THREE.Group(); w.position.set(LOCK.hook.x + .12, LOCK.hook.y - LOCK.floor, LOCK.hook.z); g.add(w); put(w, B(.16, .62, .62), ink, .16, 0, 0); this.drum = put(w, new THREE.CylinderGeometry(.2, .2, .2, 24).rotateZ(Math.PI / 2), yellow, 0, 0, 0); for (let i = 0; i < 4; i++) { const b = put(this.drum, B(.22, .05, .36), steel, 0, 0, 0); b.rotation.x = i * Math.PI / 4; } put(w, new THREE.TorusGeometry(.24, .03, 8, 28).rotateY(Math.PI / 2), steel, -.1, 0, 0);
    // Air rushing out or in, as soft puffs.
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), r = c.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#ffffffaa'); r.addColorStop(1, '#ffffff00'); c.fillStyle = r; c.fillRect(0, 0, 64, 64);
    const N = 70, a = new Float32Array(N * 3); this.puffs = Array.from({ length: N }, (_, i) => ({ t: i / N, s: i % 2 ? 1 : -1, z: -10 + Math.random() * 3.6, k: Math.random() }));
    this.fogM = new THREE.PointsMaterial({ map: new THREE.CanvasTexture(cv), size: 1.1, transparent: true, depthWrite: false, opacity: 0, color: 0xdcecf5 }); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.fog = new THREE.Points(G, this.fogM); this.fog.frustumCulled = false; this.fog.visible = false; g.add(this.fog);
    // The line itself: a thin tube laid along the points of the chain.
    const rows = this.rows = new Line(V(), V(1)).p.length, idx = []; for (let i = 0; i < rows - 1; i++) for (let j = 0; j < SIDES; j++) { const k = i * SIDES + j, l = i * SIDES + (j + 1) % SIDES; idx.push(k, l, k + SIDES, l, l + SIDES, k + SIDES); }
    const L = new THREE.BufferGeometry(); L.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * SIDES * 3), 3)); L.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(rows * SIDES * 3), 3)); L.setIndex(idx);
    this.rope = new THREE.Mesh(L, new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: .6, emissive: 0x7a2c00, emissiveIntensity: .7 })); this.rope.frustumCulled = false; this.rope.visible = false; this.st.group.add(this.rope); this.pose();
  }
  // The same lock for the whole crew. Whoever worked it last owns it and tells
  // the others: [phase, inner, outer, air]. They follow, and end it if the owner is gone.
  get told() { return this.own && this.phase !== 'in' ? [PHASES.indexOf(this.phase), ...[this.inner, this.outer, this.air].map(v => Math.round(v * 1000) / 1000)] : undefined; }
  follow(a) {
    if (this.own && this.phase !== 'in') return; this.own = false;
    if (a) { this.led = true; const [p, i, o, r] = a, near = (x, y) => Math.abs(x - y) < .12 ? x : y; if (this.phase !== PHASES[p]) { if (p) this.sound?.('door'); this.phase = PHASES[p]; } this.inner = near(this.inner, i); this.outer = near(this.outer, o); this.air = near(this.air, r); }
    else if (this.led) { this.led = false; this.phase = this.phase === 'in' ? 'in' : 'fill'; }
  }
  get busy() { return this.phase === 'drain' || this.phase === 'fill'; }
  get out() { return this.phase === 'open' && this.outer > .75; }
  go(out, fast = false) { this.own = true; this.led = false; this.fast = fast; const to = out ? 'drain' : 'fill'; if (out ? this.phase === 'open' : this.phase === 'in') return; if (this.phase !== to) this.sound?.('door'); this.phase = to; }
  // One steps out or away: for whoever stays aboard it closes behind them.
  leave() { if (this.phase !== 'in' && !this.own) return; this.own = false; this.drop(); }
  reset() { this.own = this.led = false; this.inner = 1; this.outer = 0; this.air = 1; this.phase = 'in'; this.drop(); this.pose(); }
  // For a save made out there: at once, no pumping.
  jump(belt) { this.own = true; this.inner = 0; this.outer = 1; this.air = 0; this.phase = 'open'; this.clip(belt); this.pose(); }
  clip(belt) { this.line = new Line(LOCK.hook, belt); }
  drop() { this.line = null; if (this.rope) this.rope.visible = false; }
  step(dt) {
    const was = this.phase, k = this.fast ? 2 : 1, door = (n, to) => { const v = this[n]; if (v === to) return true; this[n] = THREE.MathUtils.clamp(v + Math.sign(to - v) * dt * k / DOOR, 0, 1); return this[n] === to; };
    const flow = (to) => { if (this.air === to) return true; if (!this.hiss) { this.hiss = true; this.sound?.(to ? 'fill' : 'drain'); } this.air = THREE.MathUtils.clamp(this.air + Math.sign(to - this.air) * dt * k / AIR, 0, 1); if (this.air === to) { this.hiss = false; this.sound?.('door'); return true; } return false; };
    if (was === 'drain') { if (door('inner', 0) && flow(0) && door('outer', 1)) this.phase = 'open'; }
    else if (was === 'fill') { if (door('outer', 0) && flow(1) && door('inner', 1)) this.phase = 'in'; }
    if (this.group) this.pose(dt); return this.phase !== was ? this.phase : null;
  }
  pose(dt = 0) { if (!this.group) return;
    for (const [list, v] of [[this.inners, this.inner], [this.outers, this.outer]]) for (const { o, s } of list) o.position.x = s * 1.5 * ease(v, 0, 1);
    this.lamp.color.set(this.busy ? 0xffa02a : this.phase === 'open' ? 0xff4438 : 0x57ffb0); if (this.busy) this.lamp.color.multiplyScalar(.65 + .5 * Math.sin(performance.now() * .009));
    for (const b of this.gauges) b.scale.y = Math.max(.01, this.air); this.bar.color.set(this.air > .5 ? 0x74dfff : 0xff7a3a);
    const f = this.busy && this.air > 0 && this.air < 1 ? 1 : 0; this.fogM.opacity += (f * .3 - this.fogM.opacity) * Math.min(1, dt * 3); this.fog.visible = this.fogM.opacity > .01;
    if (this.fog.visible) { const p = this.fog.geometry.attributes.position; this.puffs.forEach((q, i) => { q.t = (q.t + dt * (.5 + q.k * .5)) % 1; p.setXYZ(i, q.s * (LOCK.w - .1 - q.t * (.7 + q.k * .7)), .15 + q.t * (.5 + 2.4 * q.k), q.z + Math.sin(q.t * 5 + i) * .3); }); p.needsUpdate = true; }
  }
  drawLine() {
    const L = this.line, m = this.rope; m.visible = !!L; if (!L) return; const { p } = L, P = m.geometry.attributes.position, N = m.geometry.attributes.normal, t = V(), u = V(1, .3, .2), w = V(); this.drum.rotation.x = L.L / .2;
    for (let i = 0; i < p.length; i++) { t.copy(p[Math.min(p.length - 1, i + 1)]).sub(p[Math.max(0, i - 1)]); if (t.lengthSq() < 1e-8) t.set(0, 0, 1); t.normalize(); u.addScaledVector(t, -u.dot(t)); if (u.lengthSq() < 1e-4) u.set(t.y, -t.x, .1).addScaledVector(t, -.1 * t.z); u.normalize(); w.crossVectors(t, u);
      for (let j = 0; j < SIDES; j++) { const a = j / SIDES * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = i * SIDES + j, x = u.x * c + w.x * s, y = u.y * c + w.y * s, z = u.z * c + w.z * s; N.setXYZ(k, x, y, z); P.setXYZ(k, p[i].x + x * .024, p[i].y + y * .024, p[i].z + z * .024); } }
    P.needsUpdate = N.needsUpdate = true;
  }
}
export { LINE };
