// The other people of the crew, as one sees them: their suits, moving as they
// move, the rover under them, their flashlight and a small name. Built when
// somebody first comes into view, nothing before.
import * as THREE from 'three';
import { makeAstronaut } from './astronaut.js';
import { makeRover } from './rover.js';
import { FEET } from './station/body.js';
import { CAPS } from './station/plan.js';
import { lamps, aimLights } from './headlights.js';
import { FLAG, lerp, slerp } from './net.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), has = (f, k) => (f & k) !== 0, NEAR = 7, SEAT = [0, 1.6, -1.6, 2.4, -2.4];

function nameTag(name) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = '500 34px "Inter Variable",system-ui,sans-serif'; g.font = font; const w = Math.min(500, Math.ceil(g.measureText(name).width) + 40); c.width = w; c.height = 56;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(6,8,14,.55)'; g.beginPath(); g.roundRect(0, 0, w, 56, 28); g.fill(); g.fillStyle = '#f2ead9'; g.fillText(name, w / 2, 30, 480);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, sizeAttenuation: false })); s.renderOrder = 20; s.userData.w = w / 56; return s;
}
let beamGeo = null;
function beam() { // a faint cone of light from the lamp, brightest at the lamp
  if (!beamGeo) { beamGeo = new THREE.CylinderGeometry(.05, 1.5, 9, 20, 6, true).translate(0, -4.5, 0).rotateX(Math.PI / 2); const p = beamGeo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(.1 * (1 + Math.min(0, p.getZ(i)) / 9) ** 2, i * 3, i * 3 + 3); beamGeo.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const g = new THREE.Group(); g.add(new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), new THREE.Mesh(new THREE.SphereGeometry(.045, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.6, 6) }))); return g;
}

class Mate {
  constructor(scene) { this.scene = scene; this.actor = makeAstronaut(); this.actor.group.visible = false; scene.add(this.actor.group); this.look = this.name = null; this.pos = V(); }
  dress(p) { const k = p.outfit.suit + p.outfit.helmet; if (k !== this.look) { this.look = k; this.actor.equip(p.outfit); } if (p.name !== this.name) { this.name = p.name; this.dropTag(); this.tag = nameTag(p.name); this.scene.add(this.tag); } }
  dropTag() { if (this.tag) { this.scene.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); } }
  hide() { if (!this.shown) return; this.shown = false; this.actor.group.visible = false; if (this.tag) this.tag.visible = false; if (this.rover) this.rover.visible = false; if (this.light) this.light.visible = false; if (this.car) this.car.visible = false; this.actor.wake.reset(); }
  // s: { feet, q (camera-relative, world axes), vel, speed, f, vy, j, head }
  show(dt, s, view) {
    const { actor } = this, g = actor.group, rover = has(s.f, FLAG.rover), seat = has(s.f, FLAG.seat) && !s.stand, walk = s.k === 'walk'; this.shown = g.visible = true; g.position.copy(s.feet); g.quaternion.copy(s.q); this.pos.copy(s.feet); const d = s.feet.length();
    actor.view.free = has(s.f, FLAG.free) && !seat ? { speed: s.vel.length(), stroke: 0, near: has(s.f, FLAG.near) } : null;
    { // A weapon in the hands points where the head looks.
      const mend = has(s.f, FLAG.mend), aims = mend || walk && has(s.f, FLAG.aim), kind = mend ? has(s.f, FLAG.blast) ? 'weld' : 'foam' : has(s.f, FLAG.blast) ? 'blast' : 'pistol'; if (aims && !(this.on > 0)) this.arm = kind;
      this.on = Math.max(0, Math.min(1, (this.on || 0) + (aims && kind === this.arm ? dt * 3.2 : -dt * 5))); actor.view.aim = this.on ? { kind: this.arm, on: this.on, dir: V(0, 0, -1).applyQuaternion(s.head).applyQuaternion(g.quaternion.clone().invert()), kick: 0, heat: has(s.f, FLAG.mend) ? 1 : 0, charge: 1 } : null; }
    if (has(s.f, FLAG.mend) && this.on >= 1 && (this.spray = (this.spray || 0) - dt) < 0) { this.spray = .05; const m = actor.muzzle(V()); if (m) view.spray?.(m, V(0, 0, -1).applyQuaternion(s.head), this.arm === 'weld'); }
    // Far away a body is a few pixels: its pose then changes less often.
    if ((this.wait = (this.wait || 0) + dt) > (d > 250 ? .2 : d > 80 ? .06 : 0)) { actor.animate(Math.min(.1, this.wait), s.speed, walk && has(s.f, FLAG.air), s.jets, rover || seat || has(s.f, FLAG.sit), seat || has(s.f, FLAG.sit), walk ? { velocity: s.vel, vy: s.vy, swimming: has(s.f, FLAG.swim), diving: has(s.f, FLAG.dive) } : null); this.wait = 0; }
    if (rover && !this.rover) { this.rover = makeRover(); const L = []; this.rover.traverse(o => { if (o.isLight) L.push(o); }); for (const o of L) o.intensity = 0, o.visible = false; this.scene.add(this.rover); }
    if (this.rover) { this.rover.visible = rover; if (rover) { this.rover.position.copy(g.position); this.rover.quaternion.copy(g.quaternion); this.rover.setLights(has(s.f, FLAG.lamp)); this.rover.drive(dt, s.speed, false, 0, 0, has(s.f, FLAG.air) ? .5 : 0); } }
    const lit = has(s.f, FLAG.lamp) && !rover && d < 400, up = V(0, 1, 0).applyQuaternion(g.quaternion); if (lit && !this.light) this.scene.add(this.light = beam());
    if (this.light) { this.light.visible = lit; if (lit) { this.light.quaternion.copy(s.head); this.light.position.copy(s.feet).addScaledVector(up, 1.45).add(V(.2, 0, -.3).applyQuaternion(s.head)); } }
    // In the tubes: their own car around them.
    const ride = has(s.f, FLAG.ride) && view.car; if (ride && !this.car) view.car.parent.add(this.car = view.car.clone()); if (this.car) { this.car.visible = !!ride; if (ride) this.car.position.copy(s.at); }
    // The name: small, a fixed size on the screen, behind walls only close by.
    const t = this.tag, h = 17 / view.h * view.tan * 2 * Math.min(1, .55 + 6 / Math.max(6, d)); t.visible = d < (s.k === 'walk' || has(s.f, FLAG.eva) ? 25 : 1500) && !view.bare; /* from there on: mate-marks.js */ t.position.copy(s.feet).addScaledVector(up, seat ? 1.95 : 2.12); t.scale.set(h * t.userData.w, h, 1); t.material.depthTest = d > NEAR; t.material.opacity = Math.min(1, Math.max(.35, 1.25 - d / 200));
  }
  dispose() { this.hide(); this.dropTag(); this.car?.removeFromParent(); for (const o of [this.actor.group, this.rover, this.light]) if (o) { this.scene.remove(o); o.traverse(m => { if (m.geometry !== beamGeo) m.geometry?.dispose(); m.material?.dispose?.(); }); } this.actor.wake.points.geometry.dispose(); }
}

// Two samples and how far between them -> one pose.
export function blend({ a, b, u }) {
  if (a === b || b.k === 'none' || a.k !== b.k || a.b !== b.b || (a.f ^ b.f) & FLAG.rover || Math.hypot(...a.p.map((v, i) => v - b.p[i])) > 60) return b;
  const o = { ...b, p: lerp(a.p, b.p, u), q: slerp(a.q, b.q, u), v: lerp(a.v, b.v, Math.min(1, u)), s: a.s + (b.s - a.s) * Math.min(1, u) }; if (a.h && b.h) o.h = slerp(a.h, b.h, u); if (a.l != null && b.l != null) o.l = a.l + (b.l - a.l) * Math.min(1, u); return o;
}

// So long without a word (ms): their tab sleeps in the background. Nobody fights them meanwhile.
export const AWAY = 4000;
export class Crewmates {
  constructor(scene) { this.scene = scene; this.mates = new Map(); this.lift = null; }
  forget(id) { this.mates.get(id)?.dispose(); this.mates.delete(id); }
  clear() { for (const id of [...this.mates.keys()]) this.forget(id); }
  // env: { ship: { rel, q, plan }, body (the world one is at), cam, inside,
  // rooms, pilot (who flies), host, view: { h, tan, bare } }. Everything camera-relative.
  update(dt, now, peers, env) {
    this.lift = this.pilot = this.lock = null; this.feet = []; let torch = null, near = 70, others = 0; const order = [...peers.values()].sort((a, b) => (b.id === env.host) - (a.id === env.host) || (a.id < b.id ? -1 : 1));
    for (const id of [...this.mates.keys()]) if (!peers.has(id)) this.forget(id);
    for (const p of order) {
      const sm = p.track?.sample(now), m = sm && blend(sm), s = m && m.k !== 'none' && now - p.track.at < 8000 ? this.place(m, env) : null; p.now = m || null; p.away = !p.track || now - p.track.at > AWAY; p.where = s ? s.feet.clone().addScaledVector(V(0, 1, 0).applyQuaternion(s.q), 1.2) : null;
      if (m && has(m.f, FLAG.seat) && m.k === 'in') { const n = p.id === env.pilot ? 0 : ++others; if (!n) this.pilot = m.q; if (n && s) { s.stand = true; s.feet.add(V(SEAT[Math.min(n, 4)], -1.9 + .02, 1.9).applyQuaternion(env.ship.plan)); } }
      if (!s || !this.seen(s, env)) { this.mates.get(p.id)?.hide(); continue; }
      let o = this.mates.get(p.id); if (!o) this.mates.set(p.id, o = new Mate(this.scene)); o.dress(p); o.show(dt, s, env.view);
      if (m.l != null) this.lift = m.l; if (m.a) this.lock = m.a; if (m.k === 'walk') this.feet.push(s.feet); const d = s.feet.length(); if (has(m.f, FLAG.lamp) && d < near) { near = d; torch = s; }
    }
    // The ground knows one lamp: one's own, else that of whoever is nearest.
    if (torch && lamps.uLampOrigin.value.w === 0) { const rv = has(torch.f, FLAG.rover); aimLights({ position: rv ? torch.feet : torch.feet.clone().addScaledVector(V(0, 1, 0).applyQuaternion(torch.q), 1.45), quaternion: rv ? torch.q : torch.head }, true, rv ? {} : { up: 0, fwd: .35, single: true }); }
  }
  place(m, env) {
    const q = new THREE.Quaternion().fromArray(m.q), p = V().fromArray(m.p), v = V().fromArray(m.v), h = new THREE.Quaternion().fromArray(m.h || m.q), s = { k: m.k, f: m.f, vy: m.vy, speed: m.s, jets: V().fromArray(m.j), depth: m.d };
    if (m.k === 'in') { const Q = env.ship.plan, up = has(m.f, FLAG.ride) ? Y.clone() : Y.clone().applyQuaternion(q); s.at = p.clone(); s.feet = p.addScaledVector(up, -FEET).applyQuaternion(Q).add(env.ship.rel); s.q = q.premultiply(Q); s.vel = v.applyQuaternion(Q); s.head = h.premultiply(Q); if (has(m.f, FLAG.seat)) s.speed = 0; return s; }
    const b = env.body; if (!b || b.name !== m.b) return null; const Q = b.spinQ; s.feet = p.applyQuaternion(Q).add(b.pos).sub(env.cam); s.q = q.premultiply(Q); s.vel = v.applyQuaternion(Q); s.head = h.premultiply(Q); return s;
  }
  seen(s, env) { const d = s.feet.length(); if (s.k === 'walk' || has(s.f, FLAG.eva)) return d < 2500; return env.inside ? d < 75 : env.rooms && d < 190; }
}
