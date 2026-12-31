// The quick way through a station of one's own: a hologram of it with its rooms as stops, and the ride there through its passages.
import { MathUtils, Vector3 } from 'three';
import { FEET } from '../station/body.js';
import { ridePoint } from '../station/aboard.js';
import { gentleRide } from '../station/motion.js';
import { DIRS, W, H, FLOOR, at, isRoom } from './site.js';
import { roomNames } from './names.js';
import { tr } from '../i18n.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), key = r => r[1] + ' ' + r[2] + ' ' + r[3], mid = (h, r) => V(r[1] * W, r[2] * H + (h.site.kind === 'ground' ? FLOOR + FEET : -.6), r[3] * W);

// ---- the way: from room to room, only where one can go.
export function rooms(s, from, to) {
  const far = new Map([[from, 0]]), prev = new Map(), open = new Set([from]);
  while (open.size) { let u = null; for (const r of open) if (!u || far.get(r) < far.get(u)) u = r; open.delete(u); if (u === to) break;
    for (const [a, b, c] of DIRS) { const n = at(s, u[1] + a, u[2] + b, u[3] + c); if (!n || !isRoom(n[0])) continue; const d = far.get(u) + (b ? H : W); if (d < (far.get(n) ?? 1e9)) { far.set(n, d); prev.set(n, u); open.add(n); } } }
  if (!to) return new Set(far.keys()); if (!far.has(to)) return null; const l = [to]; while (l[0] !== from) l.unshift(prev.get(l[0])); return l; }
const roomy = (h, p, k = -.3) => [-.6, 0, .6].every(y => h.clear(p.x, p.y + y, p.z, h.solids) < k);
// Where one comes to rest: the free place nearest to the middle of the room.
export function rest(h, r) { const m = mid(h, r), p = V(); for (let d = 0; d <= 2.8; d += .35) for (let i = 0, n = d ? 16 : 1; i < n; i++) { p.set(m.x + Math.sin(i / n * 2 * Math.PI) * d, m.y, m.z + Math.cos(i / n * 2 * Math.PI) * d); if (roomy(h, p, -.36)) return p; } return m; }
const open_ = (h, a, b) => { const p = V(), n = Math.ceil(a.distanceTo(b) / .25); for (let i = 1; i < n; i++) if (!roomy(h, p.lerpVectors(a, b, i / n), -.22)) return false; return true; };
export function path(h, from, to, start) {
  const l = rooms(h.site, from, to); if (!l || l.length < 2) return null; const pts = [start.clone()], S = 3.1;
  l.forEach((r, i) => { const n = l[i + 1]; if (i) pts.push(rest(h, r)); if (!n) return; const d = [1, 2, 3].map(k => n[k] - r[k]), a = mid(h, r), b = mid(h, n); if (!d[1]) { a.x += d[0] * S; a.z += d[2] * S; b.x -= d[0] * S; b.z -= d[2] * S; } pts.push(a, b); });
  // Straight on wherever nothing stands in the way.
  for (let i = 1; i < pts.length - 1;) if (pts[i].distanceTo(pts[i - 1]) < .05 || open_(h, pts[i - 1], pts[i + 1])) pts.splice(i, 1); else i++;
  return pts; }
export function trip(h, from, to, start) { const pts = path(h, from, to, start); if (!pts) return null; const a = [0]; for (let i = 1; i < pts.length; i++) a.push(a[i - 1] + pts[i].distanceTo(pts[i - 1])); const T = { pts, at: a, L: a.at(-1), t: 0, to, yaw: null }; T.go = gentleRide(s => ridePoint(T, s), T.L); return T; }
// One moment of it. I: person.js. True at the end.
export function ride(T, I, dt) {
  T.t += dt; const old = I.p.clone(); ridePoint(T, T.go.at(T.t), I.p); const d = I.p.clone().sub(old), flat = Math.hypot(d.x, d.z); T.yaw ??= I.facing.yaw; if (flat > .01 && flat > Math.abs(d.y) * .6) T.yaw = Math.atan2(-d.x, -d.z);
  const k = 1 - Math.exp(-dt * 6), q = I.q.clone().setFromAxisAngle(V(0, 1, 0), T.yaw); I.q.slerp(q, k); I.body.copy(I.q); I.pitch = MathUtils.damp(I.pitch, 0, 6, dt); I.v.set(0, 0, 0); I.spin.set(0, 0, 0); I.mx = I.my = 0; I.thrust = null; return T.t >= T.go.T; }

// Where the feet will be in a moment: the doors there open in time.
export const ahead = T => [.12, .24, .36, .48, .6, .75, .9].map(d => { const p = ridePoint(T, T.go.at(T.t + d)); return [p.x, p.y - FEET, p.z]; });

// ---- the hologram
const flat = (x, y, z) => [x + z * .5, -y * .95 + z * .4], BOX = [260, 165], SMALL = [215, 105];
export class StationMap {
  constructor(box, touch) { const e = this.el = document.createElement('div'); e.id = 'hm-transit'; e.className = 'transit'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Transit'); box.append(e); this.room = touch ? SMALL : BOX; this.size = touch ? 4.8 : 3.7; this.isOpen = false; }
  open(s, from) {
    const reach = rooms(s, from), names = roomNames(s); this.site = s; this.from = from; this.stops = s.rooms.filter(r => names.has(r) && reach.has(r) && r !== from); if (!this.stops.length) return false;
    // As large as its rooms allow; wings and guns may reach out of the picture.
    const P = s.rooms.filter(r => isRoom(r[0])).map(r => flat(r[1], r[2], r[3])), lo = [0, 1].map(i => Math.min(...P.map(p => p[i])) - .75), hi = [0, 1].map(i => Math.max(...P.map(p => p[i])) + .75), k = this.k = Math.min(this.room[0] / (hi[0] - lo[0]), this.room[1] / (hi[1] - lo[1]), 34), w = (hi[0] - lo[0]) * k + 50, h = (hi[1] - lo[1]) * k + 12, to = (x, y, z) => { const [a, b] = flat(x, y, z); return [(a - lo[0]) * k + 25, (b - lo[1]) * k + 6]; }, f = p => p.map(v => v.toFixed(1)).join(' '), line = l => 'M' + l.map(q => f(to(...q))).join('L'); this.w = w; this.h = h;
    this.pos = new Map(s.rooms.map(r => [r, to(r[1], r[2], r[3])])); let walls = '', off = '', link = ''; const a = .34, sq = (x, y, z, q = a) => line([[x - q, y, z - q], [x + q, y, z - q], [x + q, y, z + q], [x - q, y, z + q]]) + 'Z';
    for (const r of s.rooms) { const [t, x, y, z] = r; if (!isRoom(t)) off += sq(x, y, z, t === 'solar' ? .44 : .16); else if (t !== 'tube') { walls += sq(x, y - .2, z) + sq(x, y + .2, z); for (const [i, j] of [[a, a], [a, -a], [-a, a], [-a, -a]]) walls += line([[x + i, y - .2, z + j], [x + i, y + .2, z + j]]); }
      for (const [i, j, l] of [DIRS[0], DIRS[2], DIRS[4]]) { const n = at(s, x + i, y + j, z + l); if (!n) continue; const e = t2 => t2 === 'tube' ? 0 : j ? .2 : a, u = e(t), v = e(n[0]), g = line([[x + i * u, y + j * u, z + l * u], [x + i * (1 - v), y + j * (1 - v), z + l * (1 - v)]]); if (isRoom(t) && isRoom(n[0])) link += g; else off += g; } }
    this.el.innerHTML = `<svg viewBox="0 0 ${w.toFixed(1)} ${h.toFixed(1)}" aria-hidden="true"><path class="off" d="${off}"/><path class="ship" d="${walls}"/><path class="link" d="${link}"/><path class="way"/></svg><p></p>`; this.svg = this.el.querySelector('svg'); this.el.style.setProperty('--r', (w / h).toFixed(3));
    const add = (n, o) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const [q, v] of Object.entries(o)) e.setAttribute(q, v); this.svg.append(e); return e; }; this.text = new Map([...names].map(([r, q]) => [r, tr(q.name) + (q.n ? ' ' + q.n : '')])); this.labels = new Map();
    for (const r of this.stops) { const [cx, cy] = this.pos.get(r); add('circle', { class: 'stop', cx, cy, r: 1.9 }); } this.label(add); const [cx, cy] = this.pos.get(from); add('circle', { class: 'here', cx, cy, r: 2.6 }); this.ring = add('circle', { class: 'pick', r: 4.2 }); this.cur = add('path', { class: 'cur', d: 'M-3 0H3M0-3V3' });
    this.x = cx; this.y = cy; this.sel = null; this.isOpen = true; this.el.classList.add('on'); const last = this.stops.find(r => key(r) === this.last); this.choose(last || this.stops[0], true); return true; }
  // Names beside their rooms, wherever there is a free place; the rest is read when one points at it.
  label(add) { const S = this.size, taken = [...this.pos].filter(([r]) => this.text.has(r)).map(([, [x, y]]) => [x - 2.6, y - 2.6, x + 2.6, y + 2.6]), hit = b => b[0] < 1 || b[2] > this.w - 1 || b[1] < 0 || b[3] > this.h || taken.some(t => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
    for (const [r, t] of this.text) { if (!this.pos.has(r) || r !== this.from && !this.stops.includes(r)) continue; const [x, y] = this.pos.get(r), w = t.length * S * .54, box = (l, m) => [l, m - S * .55, l + w, m + S * .55]; let b = null; for (const q of [[x + 4, y], [x - w / 2, y + 6], [x - w / 2, y - 6], [x - 4 - w, y], [x + 3, y - 5], [x + 3, y + 5], [x - 3 - w, y - 5], [x - 3 - w, y + 5], [x - w / 2, y + 10], [x - w / 2, y - 10]]) { const c = box(...q); if (!hit(c)) { b = c; break; } } if (!b) continue;
      taken.push(b); const e = add('text', { class: 'lab', x: b[0] + w / 2, y: (b[1] + b[3]) / 2, 'font-size': S }); e.textContent = t; this.labels.set(r, e); } }
  close() { this.isOpen = false; this.el.classList.remove('on'); }
  nearest(x, y, d = 1e9) { let best = null; for (const r of this.stops) { const p = this.pos.get(r), q = Math.hypot(p[0] - x, p[1] - y); if (q < d) { d = q; best = r; } } return best; }
  move(dx, dy) { if (!dx && !dy) return; this.x = MathUtils.clamp(this.x + dx * .26, 2, this.w - 2); this.y = MathUtils.clamp(this.y + dy * .26, 2, this.h - 2); this.mark(); this.choose(this.nearest(this.x, this.y)); }
  mark() { this.cur.setAttribute('transform', `translate(${this.x.toFixed(1)} ${this.y.toFixed(1)})`); }
  // The next stop that way on the picture.
  step(dx, dy) { const o = this.pos.get(this.sel); let best = null, m = 1e9; for (const r of this.stops) { const p = this.pos.get(r), x = p[0] - o[0], y = p[1] - o[1], on = x * dx + y * dy, by = Math.abs(x * dy - y * dx); if (on < 1 || by > on * 2.5) continue; const q = on + by * 1.6; if (q < m) { m = q; best = r; } } if (best) this.choose(best, true); }
  choose(r, jump) { if (!r) return; const p = this.pos.get(r); if (jump) { [this.x, this.y] = p; this.mark(); } if (r === this.sel) return; this.labels.get(this.sel)?.classList.remove('sel'); this.sel = r; this.labels.get(r)?.classList.add('sel'); this.ring.setAttribute('cx', p[0]); this.ring.setAttribute('cy', p[1]); this.svg.querySelector('.way').setAttribute('d', 'M' + rooms(this.site, this.from, r).map(q => this.pos.get(q).map(v => v.toFixed(1)).join(' ')).join('L')); this.el.querySelector('p').textContent = this.text.get(r); }
  // A finger or a free mouse on the picture.
  stopAt(cx, cy) { const m = this.svg.getScreenCTM(); if (!m) return null; const p = new DOMPoint(cx, cy).matrixTransform(m.inverse()); return this.nearest(p.x, p.y, 16); }
  take() { const r = this.sel; this.last = key(this.from); this.close(); return r; }
}
