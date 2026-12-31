// A person aboard: the camera behind them, the transit cars and the hologram
// of the ship one picks a stop on.
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { cameraOrbit } from '../free-look.js';
import { clearance, FEET } from './body.js';
import { VOLS, NODES, STOPS, ROOM, ROOMS, RING_A, RING_B, LIFT_AXIS, route, nearestStop, roomAt } from './plan.js';
import { gentleRide } from './motion.js';
import { safeRoute, climbTo, deckOf } from '../combat/sections.js';
import { icon } from '../holo.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), X = V(1, 0, 0), Y = V(0, 1, 0), q0 = new Quaternion(), probe = V(), arm = V();

// Without the shapes of things: a seat's own back is not in the way of who sits in it.
const bare = s => s && Object.create(s, { touch: { value: null } });
export function cabinView(I, st, dt, pov) {
  const up = Y.clone().applyQuaternion(I.body), vu = Y.clone().applyQuaternion(I.q), feet = I.p.clone().addScaledVector(up, -FEET), orbit = cameraOrbit(I, dt);
  const view = I.q.clone(); if (orbit) view.multiply(q0.setFromAxisAngle(Y, orbit.yaw));
  const lean = I.buck ? -.23 : I.free ? -.05 : -.13; view.multiply(q0.setFromAxisAngle(X, MathUtils.clamp(I.pitch + (pov && !I.buck ? 0 : lean) + (orbit?.pitch ?? 0), -1.5, 1.5)));
  // First person: behind the visor of a body that is there. Looking down, the
  // head leans out over the chest plate.
  if (pov && !I.buck) { const f = V(0, 0, -1).applyQuaternion(I.q), down = Math.max(0, -Math.sin(I.pitch + (orbit?.pitch ?? 0))); const eye = feet.clone().addScaledVector(up, 1.65 - .1 * down).addScaledVector(f, .13 + .22 * down); return { feet, eye, view, visible: true }; }
  const target = I.p.clone().addScaledVector(vu, I.buck ? .14 : I.free ? .55 : .85), length = I.buck ? 2.45 : I.free ? 3.5 : 3.1;
  arm.set(I.buck ? .22 : .3, 0, 1).normalize().applyQuaternion(view); let reach = 0;
  for (let i = 1; i <= 30; i++) { const d = length * i / 30; probe.copy(target).addScaledVector(arm, d); if (clearance(probe.x, probe.y, probe.z, 1, I.sit && d < .9 ? bare(st.solids) : st.solids, I.buck) > -.24) break; reach = d; }
  I.boom = Math.min(reach, MathUtils.damp(I.boom ?? reach, reach, 6, dt));
  return { feet, eye: target.addScaledVector(arm, I.boom), view, visible: I.boom > .6 };
}

// ---- riding: a car follows the network's path, any direction
// bad: sections that are hurt; no car goes there, by them or through them. climb:
// by hand along the same tubes, slowly, whatever has happened.
const HAND = { along: 2, across: 6, top: 3.2, soft: .4 };
// from: the stop the choice was made at; one may have drifted off it since.
export function startRide(I, to, { bad, climb = false, from } = {}) {
  if (from) { if (from === to) return null; } else { const n = nearestStop(I.p); if (n.id === to || n.d > 2.2) return null; from = n.id; }
  const way = climb ? route(from, to) : safeRoute(from, to, bad); if (!way) return null; const { pts, L } = way, at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const go = gentleRide(s => ridePoint({ pts, at, L }, s), L, climb ? HAND : undefined);
  return I.ride = { climb, to, from, pts, at, L, go, t: 0, T: go.T, s: 0, dir: Y.clone(), start: I.p.clone(), join: MathUtils.clamp(I.p.distanceTo(pts[0]) / 3, .7, go.T) };
}
const raw = (R, s, out) => { s = MathUtils.clamp(s, 0, R.L); let i = 1; while (i < R.at.length - 1 && R.at[i] < s) i++; const a = R.at[i - 1], b = R.at[i]; return out.lerpVectors(R.pts[i - 1], R.pts[i], b > a ? (s - a) / (b - a) : 0); };
const tmp = V(), BEND = Array.from({ length: 17 }, (_, i) => (i - 8) * .375);
export function ridePoint(R, s, out = V()) { out.set(0, 0, 0); for (const k of BEND) out.add(raw(R, s + k * Math.min(1, s / 2, (R.L - s) / 2), tmp)); return out.divideScalar(BEND.length); } // corners rounded off
export function stepRide(I, dt) { const R = I.ride; R.t += dt; const u = Math.min(1, R.t / R.T), old = I.p.clone(); R.s = R.go.at(R.t); ridePoint(R, R.s, I.p); if (R.t < R.join) I.p.lerp(R.start, 1 - MathUtils.smootherstep(R.t, 0, R.join));
  I.v.copy(I.p).sub(old); if (I.v.lengthSq() > 1e-6) R.dir.lerp(I.v.clone().normalize(), 1 - Math.exp(-dt * 8)).normalize(); I.v.set(0, 0, 0); I.body.slerp(I.q, 1 - Math.exp(-dt * 6)); I.room = roomAt(I.p); if (u >= 1) { I.ride = null; return true; } return false; }
// The chase camera stays outside the car: trailing it through the tunnels,
// beside it in the glass shaft.
export function rideView(I, R, dt) {
  const shaft = Math.hypot(I.p.x - LIFT_AXIS.x, I.p.z - LIFT_AXIS.z) < .8 && Math.abs(R.dir.y) > .7;
  const want = shaft ? V(I.p.x + .5, I.p.y + .55, -2.6) : ridePoint(R, Math.max(0, R.s - 4.4)).addScaledVector(Y, .75); if (!shaft && want.distanceTo(I.p) < 2.2) want.copy(I.eye0 || want);
  I.eye0 = (I.eye0 || want.clone()).lerp(want, 1 - Math.exp(-dt * (shaft ? 14 : 11))); if (I.eye0.distanceTo(I.p) > 9) I.eye0.sub(I.p).setLength(9).add(I.p);
  const z = I.eye0.clone().sub(I.p); if (z.length() < .8) z.set(0, .3, 3); z.normalize(); const x = V().crossVectors(Y, z); if (x.lengthSq() < 1e-3) x.set(1, 0, 0); x.normalize(); const y = V().crossVectors(z, x), m = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
  I.view0 = (I.view0 || m.clone()).slerp(m, 1 - Math.exp(-dt * 6)).normalize();
  return { feet: I.p.clone().addScaledVector(Y, -FEET), eye: I.eye0.clone(), view: I.view0.clone(), visible: true };
}

// ---- the hologram: the ship as lines, its stops as points; a cursor moved
// with the mouse picks the nearest one.
export const flat = p => [p.x * 1.18 + p.z * .42, -p.y + p.z * .3];
const line = pts => 'M' + pts.map(p => flat(p).map(v => v.toFixed(1)).join(' ')).join('L');
const circle = (r, y, cx = 0, cz = 0) => line(Array.from({ length: 41 }, (_, i) => V(cx + Math.sin(i / 20 * Math.PI) * r, y, cz + Math.cos(i / 20 * Math.PI) * r)));
// The whole ship in lines, from the side.
export function shipPath() {
    const d = []; for (const v of VOLS) { if (v.kind === 'ring') for (const o of [-v.w, v.w]) for (const y of [-v.h, v.h]) d.push(circle(v.R + o, v.y + y));
      else if (v.kind === 'tunnel') { const s = v.side.clone().multiplyScalar(v.w), u = v.up.clone().multiplyScalar(v.h); for (const k of [s, s.clone().negate()]) d.push(line([v.a.clone().add(k), v.b.clone().add(k)])); }
      else if (v.kind === 'ball') { d.push(circle(v.r * .9, v.p.y, v.p.x, v.p.z)); d.push(line(Array.from({ length: 33 }, (_, i) => V(v.p.x + Math.cos(i / 16 * Math.PI) * v.r, v.p.y + Math.sin(i / 16 * Math.PI) * v.r, v.p.z)))); }
      else { d.push(circle(v.r, v.y0), circle(v.r, v.y1)); for (const s of [-1, 1]) d.push(line([V(s * v.r, v.y0, 0), V(s * v.r, v.y1, 0)])); } }
    return d.join('');
}
export class TransitHolo {
  constructor() {
    const el = this.el = document.createElement('div'); el.id = el.className = 'transit'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Transit'); document.body.append(el);
    el.innerHTML = `<svg viewBox="-122 -152 244 212" aria-hidden="true"><path class="ship" d="${shipPath()}"/><path class="way"/>${STOPS.map(id => { const [x, y] = flat(NODES[id].p); return `<circle class="stop" data-id="${id}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.9"/>`; }).join('')}<circle class="here" r="2.6"/><circle class="pick" r="4.4"/><path class="cur" d="M-3 0H3M0-3V3"/></svg><p></p>`;
    this.svg = el.querySelector('svg'); this.way = el.querySelector('.way'); this.here = el.querySelector('.here'); this.pickC = el.querySelector('.pick'); this.cur = el.querySelector('.cur'); this.name = el.querySelector('p'); this.at = Object.fromEntries(STOPS.map(id => [id, flat(NODES[id].p)])); this.isOpen = false;
  }
  // hurt: { bad: section ids, state(id) } while something is wrong, else null.
  open(from, hurt = null) { this.isOpen = true; this.from = from; this.bad = hurt?.bad || new Set(); for (const c of this.svg.querySelectorAll('.stop')) { const id = c.dataset.id; c.setAttribute('class', 'stop' + (hurt?.state(id) === 'burning' ? ' fire' : this.bad.has(id) ? ' hurt' : id !== from && !safeRoute(from, id, this.bad) ? ' shut' : '')); } const p = flat(NODES[from].p); this.x = p[0]; this.y = p[1]; this.here.setAttribute('cx', p[0]); this.here.setAttribute('cy', p[1]); this.sel = null; this.el.classList.add('on'); this.choose(this.last && this.last !== from ? this.last : from === 'cockpit' ? 'command' : 'cockpit', true); }
  close() { this.isOpen = false; this.el.classList.remove('on'); }
  move(dx, dy) { this.x = MathUtils.clamp(this.x + dx * .3, -118, 118); this.y = MathUtils.clamp(this.y + dy * .3, -148, 56); this.cur.setAttribute('transform', `translate(${this.x} ${this.y})`); let best = null, d = 1e9; for (const id of STOPS) { if (id === this.from) continue; const [x, y] = this.at[id], q = Math.hypot(x - this.x, y - this.y); if (q < d) { d = q; best = id; } } this.choose(best); }
  step(k) { const L = STOPS.filter(id => id !== this.from); this.choose(L[(L.indexOf(this.sel) + k + L.length) % L.length], true); }
  choose(id, jump) { if (!id) return; if (jump) { [this.x, this.y] = this.at[id]; this.cur.setAttribute('transform', `translate(${this.x} ${this.y})`); } if (id === this.sel) return; this.sel = id; this.pickC.setAttribute('cx', this.at[id][0]); this.pickC.setAttribute('cy', this.at[id][1]); const go = safeRoute(this.from, id, this.bad); this.shut = !go; this.byHand = climbTo(id); this.walk = this.shut && this.byHand === deckOf(NODES[this.from].p.y); this.way.setAttribute('d', line((go || route(this.from, id)).pts)); this.el.classList.toggle('shut', this.shut);
    this.name.textContent = ROOM[id].name; if (this.shut) this.name.insertAdjacentHTML('afterbegin', icon('barred') + (this.walk ? icon('person') : icon('climb'))); }
  // A finger on the hologram: the stop nearest to it. True when it is the one
  // already chosen, which means go.
  tapAt(cx, cy) { const id = this.stopAt(cx, cy); if (!id) return false; const same = id === this.sel; this.choose(id, true); return same; }
  stopAt(cx, cy) { const p = new DOMPoint(cx, cy).matrixTransform(this.svg.getScreenCTM().inverse()); let best = null, d = 26; for (const id of STOPS) { if (id === this.from) continue; const [x, y] = this.at[id], q = Math.hypot(x - p.x, y - p.y); if (q < d) { d = q; best = id; } } return best; }
  take() { const id = this.sel; this.last = this.from; this.close(); return id; }
}
