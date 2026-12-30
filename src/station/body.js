// Moving a person through the ship: on their feet under gravity, flying in free
// fall. I: { p (chest, 1.05 m over the soles), v, q (view), body (the suit), pitch }.
import { place } from './place.js';
import { Quaternion, Vector3, MathUtils } from 'three';
import { VOLS, volDist, HATCHES, LIFT_AXIS, SPINE, CAPS, roomAt } from './plan.js';
const V = (x, y, z) => new Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), q0 = new Quaternion(), q1 = new Quaternion();
export const EYE = .74, FEET = 1.045, POD = 1.55;

// How far a point is from the nearest wall: negative while there is room.
// open: how far the irises are (0 shut .. 1); solids: furniture boxes and posts.
export function clearance(x, y, z, open = 1, solids = null, skipPod = false) {
  if (place.now) return place.now.clear(x, y, z, solids);
  let d = 1e9; for (const v of VOLS) { const q = volDist(v, x, y, z); if (q < d) d = q; }
  d = Math.max(d, Math.min(LIFT_AXIS.r - Math.hypot(x - LIFT_AXIS.x, z - LIFT_AXIS.z), LIFT_AXIS.top - y));
  for (const h of HATCHES) { const dy = Math.abs(y - h.p.y) - .15; if (dy > 3) continue; const r = Math.hypot(x - h.c.x, z - h.c.z) - h.R; if (r > 3) continue;
    const slab = Math.max(dy, r, h.r * open - Math.hypot(x - h.p.x, z - h.p.z)); d = Math.max(d, -slab); }
  if (!skipPod) d = Math.max(d, POD - Math.hypot(x - CAPS.x, y - CAPS.y, z - CAPS.z));
  if (solids) { for (const s of solids.near(x, y, z)) d = Math.max(d, -s.dist(x, y, z)); if (solids.touch) d = Math.max(d, -solids.touch.dist(x, y, z)); }
  return d;
}
const H = .02, g = V();
export function wallNormal(p, open, solids, out = V()) { const f = (x, y, z) => clearance(x, y, z, open, solids);
  out.set(f(p.x - H, p.y, p.z) - f(p.x + H, p.y, p.z), f(p.x, p.y - H, p.z) - f(p.x, p.y + H, p.z), f(p.x, p.y, p.z - H) - f(p.x, p.y, p.z + H)); return out.lengthSq() < 1e-12 ? out.set(0, 1, 0) : out.normalize(); }

// A shut door of the airlock: at z, over the floor f, h high.
export const slab = (f, h, z) => (x, y, zz) => Math.max(Math.abs(x) - 1.8, Math.abs(y - f - h / 2) - h / 2 - .2, Math.abs(zz - z) - .14);
// The solid things in a cell grid, so that a room full of them costs nothing. touch: besides, all that one sees there (touch.js).
export class Solids {
  constructor() { this.cells = new Map(); this.list = []; }
  key(i, j, k) { return (i + 64) * 65536 + (j + 64) * 256 + k + 64; }
  add(s) { this.list.push(s); const R = s.reach + 1.2, c = s.c, C = 3; for (let i = Math.floor((c.x - R) / C); i <= Math.floor((c.x + R) / C); i++) for (let j = Math.floor((c.y - R) / C); j <= Math.floor((c.y + R) / C); j++) for (let k = Math.floor((c.z - R) / C); k <= Math.floor((c.z + R) / C); k++) { const K = this.key(i, j, k); let a = this.cells.get(K); if (!a) this.cells.set(K, a = []); a.push(s); } }
  // One from its data() again.
  of(d) { const c = V(...d.c); if (d.t === 'box') this.box(c, new Quaternion(...d.q), ...d.s); else if (d.t === 'post') this.post(c, ...d.s); else this.add({ c, reach: d.reach, dist: slab(...d.s) }); }
  near(x, y, z) { return this.cells.get(this.key(Math.floor(x / 3), Math.floor(y / 3), Math.floor(z / 3))) || []; }
  // An oriented box: centre, rotation, half sizes. A post: the same with round.
  box(c, q, w, h, l) { const qi = q.clone().invert(), t = V(); this.add({ c, data: () => ({ t: 'box', c: c.toArray(), q: q0.copy(qi).invert().toArray(), s: [w, h, l] }), reach: Math.hypot(w, h, l), dist: (x, y, z) => { t.set(x - c.x, y - c.y, z - c.z).applyQuaternion(qi); const a = Math.abs(t.x) - w, b = Math.abs(t.y) - h, d = Math.abs(t.z) - l; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) + Math.min(Math.max(a, b, d), 0); } }); }
  post(c, r, h) { this.add({ c, data: () => ({ t: 'post', c: c.toArray(), s: [r, h] }), reach: Math.hypot(r, h), dist: (x, y, z) => { const a = Math.hypot(x - c.x, z - c.z) - r, b = Math.abs(y - c.y) - h; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0); } }); }
}

// The suit's jets, m/s2 beyond what gravity takes: strong where one is heavy,
// gentle where there is little to push against.
export const jetPower = g => 3 + .4 * Math.min(g, 12);
export const newBody = () => ({ p: CAPS.clone(), v: V(0, 0, 0), q: new Quaternion(), body: new Quaternion(), pitch: 0, buck: true, mx: 0, my: 0, room: null, ground: false, free: false, touch: 0, stroke: 0, spin: V(0, 0, 0) });

// The suit follows the view, and stretches out head first along the flight:
// the same in the rooms and outside.
export function stretch(I, dt) {
  const s = I.v.length(), lean = I.pov ? 0 : MathUtils.smoothstep(s, .8, 5) * 1.12, dir = s > .1 ? I.v.clone().divideScalar(s) : V(0, 0, 0), w = q1.copy(I.q);
  const lf = dir.dot(V(0, 0, -1).applyQuaternion(I.q)), ls = dir.dot(X.clone().applyQuaternion(I.q));
  w.multiply(q0.setFromAxisAngle(X, -lean * MathUtils.clamp(lf, -.35, 1))).multiply(q0.setFromAxisAngle(Z, -lean * .45 * ls));
  I.body.slerp(w, I.pov ? 1 : 1 - Math.exp(-dt * 3.4)).normalize();
}
// The jets that start and stop a roll; an even one needs none.
export const twist = (I, want) => { const d = want - I.spin.z; return Math.abs(d) < .12 ? 0 : MathUtils.clamp(d * 16, -26, 26); };

// inp: { f, r, u, roll, run, dyaw, dpitch }; grav: felt gravity (m/s²).
export function stepBody(I, grav, inp, dt, open, solids) {
  const gm = grav.length(), heavy = gm > .15, up = heavy ? grav.clone().divideScalar(-gm) : null;
  I.free = !heavy; I.jets = null; { const tap = inp.u > 0 && !(I.up0 > 0); I.up0 = inp.u; if (!heavy || I.ground || inp.dry || I.buck) I.fly = false; else if (tap || inp.u < 0) I.fly = true; } // Space from the floor jumps, again in the air it lights the jets
  // Look. On the feet: yaw about the vertical and pitch. Floating: all axes,
  // with a little inertia, and a slow return to the room's own level.
  if (heavy) {
    if (!I.wasHeavy) { const f = V(0, 0, -1).applyQuaternion(I.q); I.pitch = MathUtils.clamp(Math.asin(MathUtils.clamp(f.dot(up), -1, 1)), -1.4, 1.4); I.q.multiply(q0.setFromAxisAngle(X, -I.pitch)); }
    q0.setFromUnitVectors(Y.clone().applyQuaternion(I.q), up); I.q.premultiply(q1.identity().slerp(q0, 1 - Math.exp(-dt * (I.buck ? 1.6 : 4)))).multiply(q0.setFromAxisAngle(Y, inp.dyaw)).normalize();
    I.pitch = MathUtils.clamp(I.pitch + inp.dpitch, -1.45, 1.45); I.spin.set(0, 0, 0);
  } else {
    if (I.pitch) { I.q.multiply(q0.setFromAxisAngle(X, I.pitch)); I.pitch = 0; }
    I.spin.z += (inp.roll * 1.7 - I.spin.z) * (1 - Math.exp(-dt * 5)); I.idle = inp.roll ? 0 : (I.idle || 0) + dt;
    I.q.multiply(q0.setFromAxisAngle(Y, inp.dyaw)).multiply(q0.setFromAxisAngle(X, inp.dpitch)).multiply(q0.setFromAxisAngle(Z, I.spin.z * dt)).normalize();
    if (I.idle > .8 && !I.buck) { // level with the room: floors here share one "down"
      const z = V(0, 0, 1).applyQuaternion(I.q), r = X.clone().applyQuaternion(I.q), u = Y.clone().applyQuaternion(I.q), flat = 1 - z.y * z.y;
      if (flat > .12 && u.y > -.5) I.q.multiply(q0.setFromAxisAngle(Z, -Math.atan2(r.y, u.y) * (1 - Math.exp(-dt * 1.1 * flat)))).normalize(); }
  }
  I.wasHeavy = heavy;
  if (I.buck) { I.p.copy(CAPS); I.v.set(0, 0, 0); I.body.copy(I.q); I.ground = false; I.room = roomAt(I.p); return; }
  const fw = V(0, 0, -1).applyQuaternion(I.q), rt = X.clone().applyQuaternion(I.q), bu = Y.clone().applyQuaternion(I.q);
  I.touch = Math.max(0, I.touch - dt);
  if (heavy) {
    fw.addScaledVector(up, -fw.dot(up)).normalize(); rt.addScaledVector(up, -rt.dot(up)).normalize();
    const sp = inp.run ? 7.5 : 3.6, fall = I.v.dot(up), k = 1 - Math.exp(-dt * (I.ground ? 14 : I.fly ? 4 : 3)), want = fw.multiplyScalar(inp.f).addScaledVector(rt, inp.r); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(sp);
    I.v.addScaledVector(up, -fall).lerp(want, k).addScaledVector(up, fall).addScaledVector(grav, dt);
    if (inp.u > 0 && I.ground) I.v.addScaledVector(up, Math.min(4.4, 2 + gm * .24));
    if (I.fly && inp.u) { const p = jetPower(gm) * (inp.run ? 1.5 : 1), top = (3 + .2 * Math.min(gm, 12)) * (inp.run ? 1.5 : 1), now = I.v.dot(up);
      const dv = inp.u > 0 ? MathUtils.clamp(top - now, 0, (p + gm) * dt) : MathUtils.clamp(-top - now, -p * dt, 0); I.v.addScaledVector(up, dv); I.jets = up.clone().multiplyScalar(inp.u * Math.min(26, p + (inp.u > 0 ? gm : 0))); I.jets.twist = 0; }
    if (I.pov) I.body.copy(I.q); else I.body.slerp(I.q, 1 - Math.exp(-dt * 14));
  } else {
    // A push off whatever is in reach is strong; in mid-air only the suit's
    // cold-gas jets help. Speed is kept: momentum, a faint drag, no brakes
    // but the pilot's own (opposite key, or let go near a wall and grab it).
    const a = fw.multiplyScalar(inp.f).addScaledVector(rt, inp.r).addScaledVector(bu, inp.u), any = a.lengthSq() > 0; if (any) a.normalize();
    const gap = -clearance(I.p.x, I.p.y, I.p.z, open, solids), reach = gap < 1.25, top = inp.run ? 15 : 5;
    I.push = any; I.near = reach;
    if (any) { const along = I.v.dot(a), gain = (reach ? 9 : jetPower(0)) * (inp.run ? 1.7 : 1); if (along < top) I.v.addScaledVector(a, Math.min(gain * dt, top - along));
      const side = I.v.clone().addScaledVector(a, -I.v.dot(a)); I.v.addScaledVector(side, -(1 - Math.exp(-dt * 1.7))); if (reach && !I.held) I.stroke = 1; }
    else I.v.multiplyScalar(Math.exp(-dt * (reach ? 1.5 : .28)));
    I.held = any; I.stroke = Math.max(0, I.stroke - dt * 1.6);
    I.jets = any && !reach ? a.multiplyScalar(15) : a.set(0, 0, 0); I.jets.twist = twist(I, inp.roll * 1.7);
    stretch(I, dt);
  }
  // Never through a wall, however fast: short steps, three points of the body.
  const n = Math.max(1, Math.ceil(I.v.length() * dt / .16)), h = dt / n; I.ground = false;
  for (let s = 0; s < n; s++) { I.p.addScaledVector(I.v, h); settle(I, heavy, up, open, solids); }
  I.room = place.now ? place.now.room(I.p) : roomAt(I.p);
}
const at = V(), nrm = V(), axis = V();
function settle(I, heavy, up, open, solids) {
  axis.copy(heavy ? up : Y.clone().applyQuaternion(I.body));
  const pts = heavy ? [[-.645, .4], [0, .36], [.6, .3]] : [[-.62, .32], [0, .42], [.62, .32]];
  for (let k = 0; k < 3; k++) for (const [o, r] of pts) {
    at.copy(I.p).addScaledVector(axis, o); const d = clearance(at.x, at.y, at.z, open, solids) + r; if (d <= 0) continue;
    wallNormal(at, open, solids, nrm); I.p.addScaledVector(nrm, Math.min(d, .5));
    const vn = I.v.dot(nrm); if (heavy && nrm.dot(up) > .6) I.ground = true;
    if (vn < 0) { if (!heavy && vn < -.7) { I.bump = Math.max(I.bump || 0, -vn); I.touch = .5; } I.v.addScaledVector(nrm, -vn * (heavy ? 1 : 1.22)); if (!heavy) { const t = I.v.clone().addScaledVector(nrm, -I.v.dot(nrm)); I.v.addScaledVector(t, -.12 * Math.min(1, -vn)); } }
  }
}
