// One's body in a station of one's own and around it: the ship's body code (station/body.js, spacewalk.js) between the
// station's walls. On the feet where something pulls, afloat where nothing does, outside with jets and on the line.
import { Quaternion, Vector3 } from 'three';
import { newBody, stepBody, FEET } from '../station/body.js';
import { stepSpace, spaceView, spaceDist, inLock, Line } from '../station/spacewalk.js';
import { cabinView } from '../station/aboard.js';
import { usePack } from '../surface-controls.js';
import { within } from '../station/place.js';
import { FLOOR, H } from './site.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), Y = V(0, 1, 0), NONE = V();
export class Person {
  constructor() { Object.assign(this, newBody(), { buck: false, pack: { charge: 1, delay: 0, locked: false }, line: null, reel: false, thrust: null, pov: true, t: 0 }); this.stand([0, FLOOR, -1.2]); this.turn(Math.PI, 0); }
  get up() { return V(0, 1, 0).applyQuaternion(this.body); }
  get feet() { return this.p.clone().addScaledVector(this.up, -FEET); }
  get facing() { const d = V(0, 0, -1).applyAxisAngle(V(1, 0, 0), this.pitch).applyQuaternion(this.q); return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.asin(Math.max(-1, Math.min(1, d.y))) }; }
  stand(f) { this.body.identity(); this.p.set(f[0], f[1] + FEET, f[2]); this.v.set(0, 0, 0); this.boom = undefined; }
  turn(yaw, pitch = 0) { this.q.setFromAxisAngle(Y, yaw); this.body.copy(this.q); this.pitch = pitch; this.wasHeavy = true; this.spin.set(0, 0, 0); this.mx = this.my = 0; }
  look() { const o = { dyaw: -this.mx * .0022, dpitch: -this.my * .0022, dry: this.pack.locked }; this.mx = this.my = 0; return o; }
  // Within the rooms. h: home/hull.js; g: what pulls (m/s2) or null.
  inside(h, g, keys, dt) {
    const inp = { ...keys, ...this.look() }, level = g && g.y < -.8 * g.length() && g.length() > .15, f = this.p.y - FEET, b = level && h.beam({ x: this.p.x, y: f + .05, z: this.p.z }), ly = b ? f - b.floor : 0, u = inp.u, ride = b && (ly > .6 && (b.up || ly < .9 || !this.air) || u > 0 && b.up || u < 0 && b.down); this.lifted = !!ride;
    within(h, () => { if (ride) { this.v.y = u ? u * 4.6 : ly < .9 ? -1.6 : ly > H - 1 ? 1.6 : 0; stepBody(this, V(0, -.2, 0), { ...inp, u: 0 }, dt, 1, h.solids); this.fly = false; this.air = false; } else stepBody(this, g || NONE, inp, dt, 1, h.solids); });
    if (!g && (inp.f || inp.r || inp.u)) { const a = V(inp.r, inp.u, -inp.f).normalize().applyQuaternion(this.q), t = h.guide(this.p, a); if (t) { const k = (1 - Math.exp(-dt * 7)) * t.w; this.v.x += (t.x * 3.2 - this.v.x) * k; this.v.z += (t.z * 3.2 - this.v.z) * k; } }
    // Over the open shaft the beam holds one up.
    if (b?.down && !(u < 0) && f >= b.floor - .06 && this.p.y - FEET < b.floor) { this.p.y = b.floor + FEET; this.v.y = Math.max(0, this.v.y); this.ground = true; } if (!ride) this.air = !this.ground && level;
    const on = this.fly && this.jets; usePack(this.pack, dt, on ? this.jets : V(), !u); this.own(dt); return this; }
  own(dt) { const j = this.jets; if (!j) { this.thrust = null; return; } const t = j.twist; this.thrust = j.clone().applyQuaternion(this.body.clone().invert()); this.thrust.twist = t || 0; }
  // Out there. Gives true once one is back in the lock.
  outside(h, g, keys, dt) {
    const inp = { ...keys, ...this.look() }; this.t += dt; if (g) { within({ lock: h.lock, room: () => null, clear: (x, y, z) => within(h, () => spaceDist(x, y, z)) }, () => stepBody(this, g, inp, dt, 1, null)); const on = this.fly && this.jets; usePack(this.pack, dt, on ? this.jets : V(), !inp.u); this.own(dt); }
    else { this.line ||= new Line(h.lock.hook, this.p); if (this.reel && (inp.f || inp.r || inp.u) && this.t > .4) this.reel = false; const n = Math.max(1, Math.ceil(dt / .02)), k = dt / n; let jets = null; within(h, () => { for (let i = 0; i < n; i++) { jets = stepSpace(this, i ? { ...inp, dyaw: 0, dpitch: 0 } : inp, k, this.line, { reel: this.reel }); this.line.step(V(0, -.12, .16).applyQuaternion(this.body).add(this.p), k, this.reel ? 9 : 0); } }); const t = jets.twist || 0; this.jets = jets; this.thrust = jets.clone().multiplyScalar(5).applyQuaternion(this.body.clone().invert()); this.thrust.twist = t; }
    return within(h, () => inLock(this.p)) && this.p.z > h.lock.out + .3; }
  goOut(h, at) { this.stand([0, FLOOR + .3, -5.4]); if (at) this.p.copy(at); else this.turn(0, 0); this.v.set(0, 0, 0); this.line = null; this.reel = false; this.t = 0; }
  comeIn() { this.line = null; this.reel = false; this.thrust = null; this.boom = undefined; }
  view(h, dt, { out, ground, lie }) { return within(out && ground ? { lock: h.lock, room: () => null, clear: (x, y, z) => within(h, () => spaceDist(x, y, z)) } : h, () => out && !ground ? spaceView(this, dt, this.pov) : cabinView(this, { solids: out ? null : h.solids }, dt, this.pov || !!lie)); }
}
