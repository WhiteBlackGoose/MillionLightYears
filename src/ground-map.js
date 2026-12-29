// The world around one, seen from above: relief in its own colours, and on it
// oneself, the ship, the rover, the crew and whoever is hostile. Drawn bit by
// bit between frames, coarse first, so that it never holds up the game.
import { Vector3 } from 'three';
import { icon } from './holo.js';
const SIZE = 176, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), STEP = 1.35, NEAR = 250;
// North up, distances and directions from the middle true (u0: where it is).
export function frame(u0) { const e = V(0, 1, 0).cross(u0); if (e.lengthSq() < 1e-8) e.set(1, 0, 0); e.normalize(); return { u: u0.clone(), e, n: u0.clone().cross(e) }; }
export function toMap(F, p, R, out = {}) { const l = p.length() || 1, c = Math.max(-1, Math.min(1, p.dot(F.u) / l)), x = p.dot(F.e) / l, y = p.dot(F.n) / l, s = Math.hypot(x, y), a = Math.atan2(s, c) * R; out.x = s > 1e-12 ? x / s * a : 0; out.y = s > 1e-12 ? y / s * a : 0; return out; }
export function fromMap(F, x, y, R, out = V()) { const d = Math.hypot(x, y), a = Math.min(Math.PI, d / R); return out.copy(F.u).multiplyScalar(Math.cos(a)).addScaledVector(F.e, d ? Math.sin(a) * x / d : 0).addScaledVector(F.n, d ? Math.sin(a) * y / d : 0); }

export class GroundMap {
  constructor(parent) {
    const el = this.el = document.createElement('div'); el.id = 'area'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Map of the surroundings');
    el.innerHTML = '<canvas></canvas><svg class="grid" viewBox="-100 -100 200 200" aria-hidden="true"><circle r="99"/><circle r="66"/><circle r="33"/><path d="M0-99v14M0 99v-14M-99 0h14M99 0h-14"/><path class="north" d="M0-97l5 10h-10z"/></svg><div class="pins"></div><b class="scale"></b>';
    parent.append(el); this.cv = el.querySelector('canvas'); this.cv.width = this.cv.height = SIZE; this.g = this.cv.getContext('2d'); this.pins = el.querySelector('.pins'); this.scale = el.querySelector('.scale'); this.used = new Map(); this.range = 350; this.on = false;
  }
  // Small at the left edge, or large in the middle; each keeps its own reach.
  size(big) { if (big === !!this.big) return; [this.range, this.other] = [this.other || (big ? 2500 : 350), this.range]; this.big = big; this.el.classList.toggle('big', big); this.job = null; this.want = true; }
  toggle(v = !this.on) { this.on = v; this.el.classList.toggle('on', v); if (!v) this.F = this.job = null; }
  zoom(d) { this.range = Math.max(NEAR, Math.min(this.R * Math.PI || 2e7, this.range * STEP ** Math.sign(d))); this.job = null; this.want = true; }
  // o: { body: { name, R, sea, lava, pal, water }, height(x, y, z), at (of oneself, in its frame), pins: [{ id, kind, p, turn, name, foe }] }, px: size on the page
  // Every picture: a little more of the relief.
  tick(budget = 3) { if (this.on && this.job && this.o) this.work(this.o, budget); }
  step(o) {
    if (!this.on) return; this.o = o; const { at } = o, R = this.R = o.body.R; if (this.body !== o.body.name) { this.body = o.body.name; this.F = this.job = null; this.range = Math.min(this.range, R * Math.PI); }
    const q = this.F && toMap(this.F, at, R), off = !this.F || Math.hypot(q.x, q.y) > this.range * .16;
    if ((off || this.want) && !this.job) { this.want = false; this.job = { F: frame(at.clone().normalize()), range: this.range, h: new Float32Array(SIZE * SIZE).fill(NaN), step: 8, i: 0, body: o.body }; }
    this.place(o);
  }
  work(o, budget) {
    const J = this.job, t0 = performance.now(), v = V(), R = o.body.R;
    for (;;) {
      const n = Math.ceil(SIZE / J.step), y = Math.floor(J.i / n) * J.step, x = J.i % n * J.step;
      if (y >= SIZE) { this.paint(J, o); if (J.step === 1) { this.job = null; return; } J.step >>= 1; J.i = 0; if (performance.now() - t0 > budget) return; continue; }
      if (Number.isNaN(J.h[y * SIZE + x])) { const mx = (x / SIZE - .5) * 2 * J.range, my = (.5 - y / SIZE) * 2 * J.range; if (Math.hypot(mx, my) > Math.min(J.range * 1.02, R * Math.PI)) J.h[y * SIZE + x] = -Infinity; else { fromMap(J.F, mx, my, R, v); J.h[y * SIZE + x] = o.height(v.x, v.y, v.z); } }
      J.i++; if (!(J.i & 15) && performance.now() - t0 > budget) return;
    }
  }
  paint(J, o) {
    const im = this.g.createImageData(SIZE, SIZE), D = im.data, { step: s, h } = J, get = (x, y) => h[Math.min(SIZE - s, Math.max(0, y - y % s)) * SIZE + Math.min(SIZE - s, Math.max(0, x - x % s))], real = [];
    for (let y = 0; y < SIZE; y += s * 2) for (let x = 0; x < SIZE; x += s * 2) { const v = get(x, y); if (Number.isFinite(v) && !(o.body.sea && v <= 0)) real.push(v); } real.sort((a, b) => a - b);
    const lo = real[real.length * .03 | 0] ?? 0, hi = Math.max(lo + 1, real[real.length * .97 | 0] ?? 1), P = o.body.pal, W = o.body.water, px = 2 * J.range / SIZE * s, bump = Math.max(1, .22 * J.range * .5 / Math.max(30, hi - lo));
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const v = get(x, y), i = (y * SIZE + x) * 4; if (!Number.isFinite(v)) continue; const g = a => Number.isFinite(a) ? a : v, wet = o.body.sea && v <= 0;
      const dx = (g(get(x + s, y)) - g(get(x - s, y))) / (2 * px) * bump, dy = (g(get(x, y + s)) - g(get(x, y - s))) / (2 * px) * bump, light = wet ? 1 : Math.max(.3, Math.min(1.75, 1 + (dx + dy) * .75)), t = Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
      let c; if (wet) { const k = Math.max(.45, 1 + v / 900); c = o.body.lava ? [1.2 * k, .34 * k, .05] : [W.x * k + .02, W.y * k + .05, W.z * k + .1]; } else { const f = t * (P.length - 1), a = P[f | 0], b = P[Math.min(P.length - 1, (f | 0) + 1)], k = f % 1; c = [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k]; }
      for (let k = 0; k < 3; k++) D[i + k] = 255 * Math.min(1, Math.max(0, (c[k] * light * (.8 + .4 * t))) ** (1 / 2.2)); D[i + 3] = 255;
    }
    this.g.clearRect(0, 0, SIZE, SIZE); this.g.putImageData(im, 0, 0); this.F = J.F; this.shown = J.range; this.kept = true;
  }
  place(o) {
    if (!this.F) return; const r = this.shown, seen = new Set();
    for (const p of o.pins) { let e = this.used.get(p.id); if (!e) { e = document.createElement('div'); e.innerHTML = p.kind === 'me' ? '<svg viewBox="-12 -12 24 24"><path d="M0-10l7.500 18L0 4l-7.500 4z"/></svg>' : p.foe ? '<svg viewBox="-12 -12 24 24"><path d="M0-8l8 14H-8z"/></svg>' : icon(p.kind) + (p.name ? '<span></span>' : ''); if (p.name) e.querySelector('span').textContent = p.name; this.pins.append(e); this.used.set(p.id, e); }
      const q = toMap(this.F, p.p, o.body.R), d = Math.hypot(q.x, q.y), out = d > r * .95, k = out ? r * .95 / d : 1, cls = `pin ${p.foe ? 'foe' : p.kind}${out ? ' out' : ''}`; seen.add(p.id); if (e.className !== cls) e.className = cls;
      e.style.left = 50 + 50 * q.x * k / r + '%'; e.style.top = 50 - 50 * q.y * k / r + '%'; if (p.kind === 'me') e.firstChild.style.transform = `rotate(${p.turn}rad)`; }
    for (const [id, e] of this.used) if (!seen.has(id)) { e.remove(); this.used.delete(id); }
    const t = r / 3 >= 1000 ? (r / 3000).toFixed(r < 3e4 ? 1 : 0) + ' km' : Math.round(r / 3) + ' m'; if (this.scale.textContent !== t) this.scale.textContent = t;
  }
}
