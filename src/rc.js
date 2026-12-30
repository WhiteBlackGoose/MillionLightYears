// A drone of ours in flight, by remote control: how it flies, what it carries,
// and how the picture it sends back suffers. Metres and seconds in the frame it
// was started in: the turning ground, or the ship's own way through space.
import { Quaternion, Vector3 } from 'three';
import { WEAPONS } from './combat/weapons.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), q0 = new Quaternion(), X = V(1), Y = V(0, 1), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// How far the ship's signal carries: beyond it the drone turns home by itself.
const REACH = 4000;
export const DRONES = {
  small: { name: 'Small drone', hp: 30, v: 55, boost: 95, acc: 3.4, r: .5, gun: 'needle', ammo: 180, ram: 'ramsmall', lens: 82, reach: REACH },
  large: { name: 'Large drone', hp: 160, v: 38, boost: 66, acc: 2.2, r: 1.4, gun: 'lance', ammo: 240, rockets: 8, ram: 'ramlarge', lens: 70, reach: REACH },
};
export const IN_SPACE = 9; // there everything is that much further apart
// h: the ship seen from the lens (x right, y up, -z ahead). Close by, or in the picture anyway, nobody has to be shown where it is.
export const shipPlain = (h, space) => { const l = h.length(); return l < 150 * (space ? 3 : 1) || -h.z > l * .8; };
export class RcDrone {
  constructor(kind, bay, space, p, q) {
    this.kind = kind; this.D = DRONES[kind]; this.bay = bay; this.space = space; this.p = p.clone(); this.v = V(); this.q = q.clone(); this.view = q.clone(); this.hp = this.D.hp; this.ammo = this.D.ammo; this.rockets = this.D.rockets || 0; this.cool = this.rcool = 0; this.t = 0; this.bank = this.dip = 0; this.hit = 0; this.alive = true; this.thrust = 0; this.boost = 0;
    if (!space) this.level();
  }
  // For the save, and back from it (null: that was none).
  save() { return { k: this.kind, bay: this.bay, space: this.space, p: this.p.toArray(), q: this.q.toArray(), v: this.v.toArray(), hp: this.hp, ammo: this.ammo, rockets: this.rockets, t: this.t }; }
  static load(a) {
    const s = cleanRc(a); if (!s || !(a.hp > 0) || !Number.isInteger(a.bay) || a.bay < -1 || a.bay > 7) return null; const d = new RcDrone(s.k, a.bay, !!a.space, V(...s.p), new Quaternion(...s.q).normalize()), n = (x, top) => clamp(+x || 0, 0, top); d.v.set(...s.v); d.hp = Math.min(a.hp, d.D.hp); d.ammo = n(a.ammo, d.D.ammo); d.rockets = n(a.rockets, d.D.rockets || 0); d.t = Math.max(1, n(a.t, 1e6)); return d;
  }
  up() { return this.space ? null : this.p.clone().normalize(); }
  // Over the ground it holds the horizon.
  level() { const u = this.up(), f = V(0, 0, -1).applyQuaternion(this.q), s = clamp(f.dot(u), -.995, .995); this.pitch = Math.asin(s); f.addScaledVector(u, -f.dot(u)); if (f.lengthSq() < 1e-6) f.set(1, 0, 0).addScaledVector(u, -u.x); this.head = f.normalize(); this.aim(); }
  aim() { const u = this.up(), r = this.head.clone().cross(u), m = basis(r, u, this.head.clone().negate()); this.q.copy(m).multiply(q0.setFromAxisAngle(X, this.pitch)); }
  // inp: { f, r, u: -1..1, boost, dyaw, dpitch, roll }; hit(a, b): 0..1 where something solid is in the way, or -1.
  // Gives back 'crash' when it flew into something.
  step(dt, inp, hit) {
    const { D } = this, k = this.space ? IN_SPACE : 1; this.t += dt; this.cool = Math.max(0, this.cool - dt); this.rcool = Math.max(0, this.rcool - dt); this.hit = Math.max(0, this.hit - dt * 1.6);
    if (this.space) this.q.multiply(q0.setFromAxisAngle(Y, inp.dyaw)).multiply(q0.setFromAxisAngle(X, inp.dpitch)).multiply(q0.setFromAxisAngle(V(0, 0, 1), (inp.roll || 0) * dt * 1.8)).normalize();
    else { const u = this.up(); this.head.addScaledVector(u, -this.head.dot(u)).normalize().applyAxisAngle(u, inp.dyaw); this.pitch = clamp(this.pitch + inp.dpitch, -1.5, 1.5); this.aim(); }
    const f = V(0, 0, -1).applyQuaternion(this.q), r = V(1, 0, 0).applyQuaternion(this.q), u = this.up() || V(0, 1, 0).applyQuaternion(this.q), want = f.multiplyScalar(inp.f).addScaledVector(r, inp.r).addScaledVector(u, inp.u), l = want.length(); if (l > 1) want.divideScalar(l);
    want.multiplyScalar((inp.boost ? D.boost : D.v) * k); this.v.lerp(want, 1 - Math.exp(-dt * D.acc)); this.boost += ((inp.boost && l > .1 ? 1 : 0) - this.boost) * Math.min(1, dt * 5); this.thrust += ((l > .1 ? .7 : .25) - this.thrust) * Math.min(1, dt * 6);
    // It leans into where it goes, and the camera with it.
    const side = this.v.dot(r) / (D.v * k), yaw = inp.dyaw / Math.max(dt, .004); this.bank += (clamp(-side * .3 + yaw * .16, -.6, .6) - this.bank) * Math.min(1, dt * 5); this.dip += (-inp.f * .05 - this.dip) * Math.min(1, dt * 4); this.view.copy(this.q).multiply(q0.setFromAxisAngle(V(0, 0, 1), this.bank)).multiply(q0.setFromAxisAngle(X, this.dip));
    const a = this.p.clone(), b = a.clone().addScaledVector(this.v, dt), way = b.clone().sub(a), s = way.length(); if (s > 1e-6) { const h = hit(a, b.clone().addScaledVector(way, D.r / s)); if (h >= 0) { const speed = this.v.length(); this.p.lerpVectors(a, b, Math.max(0, h - .02)); if (speed > 13) return 'crash'; this.v.multiplyScalar(-.3); return null; } }
    this.p.copy(b); return null;
  }
  // What leaves now: the name of the shot, or null.
  fire(held) { if (!held || this.cool > 0 || this.ammo <= 0) return null; this.ammo--; this.cool = WEAPONS[this.D.gun].every; return this.D.gun; }
  rocket(held) { if (!held || this.rcool > 0 || this.rockets <= 0) return null; this.rockets--; this.rcool = WEAPONS.rocket.every; return 'rocket'; }
  hurt(a) { this.hp -= a; this.hit = 1; if (this.hp <= 0) this.alive = false; return !this.alive; }
  // 0 the picture is clean .. 1 nothing left of it. d: metres to the ship.
  noise(d) { const far = clamp((d / this.range - .35) / .65, 0, 1); return clamp(.1 + .62 * far * far + .55 * this.hit + .12 * (1 - this.hp / this.D.hp), 0, 1); }
  lost(d) { return d > this.range; }
  // In space everything is faster and further apart.
  get range() { return this.D.reach * (this.space ? 3 : 1); }
}
const cols = V(); function basis(x, y, z) { void cols; const m = [x.x, y.x, z.x, x.y, y.y, z.y, x.z, y.z, z.z], t = m[0] + m[4] + m[8], q = new Quaternion(); // columns x, y, z
  if (t > 0) { const s = .5 / Math.sqrt(t + 1); return q.set((m[7] - m[5]) * s, (m[2] - m[6]) * s, (m[3] - m[1]) * s, .25 / s); }
  if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); return q.set(.25 * s, (m[1] + m[3]) / s, (m[2] + m[6]) / s, (m[7] - m[5]) / s); }
  if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); return q.set((m[1] + m[3]) / s, .25 * s, (m[5] + m[7]) / s, (m[2] - m[6]) / s); }
  const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); return q.set((m[2] + m[6]) / s, (m[5] + m[7]) / s, .25 * s, (m[3] - m[1]) / s); }
export const cleanRc = m => { const v = (a, n) => Array.isArray(a) && a.length === n && a.every(x => Number.isFinite(x) && Math.abs(x) < 1e13); return m && DRONES[m.k] && v(m.p, 3) && v(m.q, 4) && v(m.v, 3) ? { k: m.k, b: typeof m.b === 'string' ? m.b.slice(0, 60) : null, p: m.p, q: m.q, v: m.v } : null; };

// ---- the picture on the pilot's visor: not eyes, an apparatus
export class RcView {
  constructor(parent) {
    const e = this.el = document.createElement('div'); e.id = 'rc'; e.setAttribute('aria-hidden', 'true'); parent.append(e); const ladder = [-60, -45, -30, -15, 0, 15, 30, 45, 60].map(a => `<g transform="translate(0 ${-a * 4})"><path d="${a ? `M-62 0h-34v${a > 0 ? 5 : -5}M62 0h34v${a > 0 ? 5 : -5}` : 'M-150 0h110M150 0h-110'}"/>${a ? `<text x="-108" y="3">${a}</text>` : ''}</g>`).join('');
    e.innerHTML = `<svg class="frame" viewBox="-500 -300 1000 600"><path class="corner" d="M-470-220v-50h70M470-220v-50h-70M-470 220v50h70M470 220v50h-70"/><g class="roll"><g class="pitch">${ladder}</g></g><path class="cross" d="M-26 0h16M26 0h-16M0-26v16M0 26v-16"/><circle r="1.6"/><path class="arc" d="M-96 0a96 96 0 0 1 28-68M96 0a96 96 0 0 0-28-68" opacity=".4"/><g class="home"><path d="M0-128l8 14h-16z"/></g></svg><div class="tl"><b></b><span class="time"></span></div><div class="tr"><span class="bars"><i></i><i></i><i></i><i></i><i></i></span><b class="dist"></b></div><div class="bl"><b class="spd"></b><small>m/s</small></div><div class="br"><span class="rk"></span><b class="am"></b><s></s></div><div class="mid"></div><div class="hpbar"><s></s></div>`;
    const q = s => e.querySelector(s); Object.assign(this, { name: q('.tl b'), time: q('.time'), bars: [...e.querySelectorAll('.bars i')], dist: q('.dist'), spd: q('.spd'), am: q('.am'), amBar: q('.br s'), rk: q('.rk'), mid: q('.mid'), hp: q('.hpbar s'), roll: q('.roll'), pitch: q('.pitch'), home: q('.home') });
  }
  // home: the way to the ship on the picture (radians, 0 up).
  draw(d, { on, noise, far, home, warn, len }) {
    this.el.className = on ? 'on ' + d.kind : ''; if (!on) return; const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    put(this.name, d.kind === 'small' ? 'S-TV' : 'L-TV'); const t = Math.floor(d.t); put(this.time, `${String(t / 60 | 0).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}:${String(d.t % 1 * 25 | 0).padStart(2, '0')}`); const n = Math.round((1 - noise) * 5); this.bars.forEach((b, i) => b.classList.toggle('on', i < n)); put(this.dist, len(far)); put(this.spd, String(Math.round(d.v.length()))); put(this.am, String(d.ammo)); this.amBar.style.setProperty('--v', (d.ammo / d.D.ammo).toFixed(2)); put(this.rk, '▮'.repeat(d.rockets)); put(this.mid, warn || ''); this.hp.style.setProperty('--v', (d.hp / d.D.hp).toFixed(2));
    this.roll.setAttribute('transform', `rotate(${(d.bank * 57.3).toFixed(1)})`); this.pitch.style.opacity = d.space ? 0 : 1; if (!d.space) this.pitch.setAttribute('transform', `translate(0 ${(d.pitch * 57.3 * 4).toFixed(1)})`); this.home.style.opacity = home === null ? 0 : 1; if (home !== null) this.home.setAttribute('transform', `rotate(${(home * 57.3).toFixed(1)})`);
  }
}
