// The state of the ship's sections and everything decided about it: what a
// hit does, what catches fire, where fire spreads, how mending goes. Plain
// numbers and small events, no drawing: one player (the host) decides, the
// others apply the same events and see the same ship.
//   host:   d.hit(...), d.step(dt), d.work(...)  ->  d.take(): events to send
//   others: d.applyEvent(e); d.drift(dt); d.importState(d.exportState())
import { Vector3 } from 'three';
import { NEXT, SECTIONS, middle, spotFor, beside, sectionAt } from './sections.js';
export const RULES = {
  full: 100, hurt: 70,         // below this a section counts as damaged
  catch: 58, chance: .1,      // below this every further hit may start a fire
  grow: 1 / 45, eats: .9,      // fire: full after 45 s; health it costs a second
  alone: 38, spread: 1 / 70, hot: .6, // left alone so long, then on average once in 70 s to a neighbour
  most: 5, burnt: 300,         // at most so many at once; then nothing is left to burn
  douse: 4, mend: 6,           // seconds of work for a full fire, for a wrecked section
  scald: 9,                    // what a full fire costs a person beside it a second
};
const IDS = new Set(SECTIONS), arr = v => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)], vec = a => new Vector3(...a);

export class ShipDamage {
  constructor({ random = Math.random, solids = null } = {}) { this.random = random; this.solids = solids; this.w = new Map(); this.out = []; this.version = 0; this.calm = false; }
  get any() { return this.w.size > 0; }
  state(id) { const s = this.w.get(id); return !s ? 'ok' : s.fire > 0 ? 'burning' : s.hurt ? 'damaged' : 'ok'; }
  // Sections the cars keep away from.
  get bad() { if (this.badAt !== this.version) { this.badAt = this.version; this.badSet = new Set([...this.w].filter(([, s]) => s.hurt || s.fire > 0).map(([id]) => id)); this.noStop = beside(this.badSet); } return this.badSet; }
  get closed() { this.bad; return this.noStop; }
  take() { return this.out.splice(0); }
  say(e) { this.applyEvent(e); this.out.push(e); return e; }

  // ---- decisions
  // A hit of so much on section id, from outside at p (n: outward).
  hit(id, amount, p, n) { if (!IDS.has(id) || !(amount > 0)) return; const s = this.w.get(id), left = (s ? s.hp : RULES.full) - amount;
    this.say(s ? { t: 'hit', id, a: +amount.toFixed(2) } : { t: 'hit', id, a: +amount.toFixed(2), at: arr(spotFor(id, p, this.solids)), out: arr(p), n: arr(n) });
    if (left < RULES.catch && !(this.w.get(id).fire > 0) && this.burning < RULES.most && this.random() < RULES.chance) this.say({ t: 'fire', id, f: .3 }); }
  get burning() { let n = 0; for (const s of this.w.values()) if (s.fire > 0) n++; return n; }
  // Time passes. calm: nobody attacks any more, so fires stay where they are.
  step(dt) { this.drift(dt); if (!this.w.size || this.follow) return;
    for (const [id, s] of [...this.w]) { if (!(s.fire > 0)) continue;
      if (s.t > RULES.burnt) { this.say({ t: 'fire', id, f: 0 }); continue; }
      if (this.calm || s.alone < RULES.alone || s.fire < RULES.hot || this.burning >= RULES.most || this.random() >= dt * RULES.spread) continue;
      const to = [...NEXT[id]].filter(k => { const q = this.w.get(k); return !q || !(q.fire > 0) && q.hp > 0; }); if (!to.length) continue;
      const k = to[Math.min(to.length - 1, this.random() * to.length | 0)]; if (!this.w.has(k)) { const p = middle(k), q = p.clone().lerp(middle(id), .3); this.say({ t: 'hit', id: k, a: RULES.full - RULES.hurt + 6, at: arr(spotFor(k, q, this.solids)), out: null, n: null }); } this.say({ t: 'fire', id: k, f: .25 }); s.alone = 0; } }
  // Somebody works on it for dt seconds: the fire first, then the damage.
  // Who only follows asks the host for it; the answer comes as an event.
  work(id, dt) { if (this.follow) { if (this.w.has(id)) this.out.push({ t: 'work', id, dt: +dt.toFixed(4) }); return this.w.has(id); } if (this.w.has(id)) this.say({ t: 'work', id, dt: +dt.toFixed(4) }); return this.w.has(id); }
  reset() { if (this.follow) return; this.say({ t: 'reset' }); }

  // ---- what every player does with it
  applyEvent(e) { const s = this.w.get(e.id); this.version++;
    if (e.t === 'reset') this.w.clear();
    else if (e.t === 'hit') { if (!IDS.has(e.id)) return; const q = s || { hp: RULES.full, fire: 0, hurt: false, t: 0, alone: 0, at: e.at, out: e.out, n: e.n }; if (!s) { if (!e.at) return; this.w.set(e.id, q); } q.hp = Math.max(0, q.hp - e.a); if (q.hp < RULES.hurt) q.hurt = true; }
    else if (!s) return;
    else if (e.t === 'fire') { if (e.f > 0 && !(s.fire > 0)) s.t = s.alone = 0; s.fire = e.f; if (e.f > 0) s.hurt = true; }
    else if (e.t === 'work') { s.alone = 0; if (s.fire > 0) { s.fire = Math.max(0, s.fire - e.dt / RULES.douse); if (s.fire < .02) s.fire = 0; } else { s.hp += RULES.full * e.dt / RULES.mend; if (s.hp >= RULES.full) this.w.delete(e.id); } } }
  // Between events: fire grows and eats, scratches heal by themselves.
  drift(dt) { for (const [id, s] of this.w) { if (s.fire > 0) { s.t += dt; s.alone += dt; s.fire = Math.min(1, s.fire + dt * RULES.grow); s.hp = Math.max(0, s.hp - dt * s.fire * RULES.eats); } else if (!s.hurt && (s.hp += dt * .5) >= RULES.full) { this.w.delete(id); this.version++; } } }
  // How far on the work is, 0..1 of the present task.
  progress(id) { const s = this.w.get(id); return !s ? 1 : s.fire > 0 ? 1 - s.fire : s.hp / RULES.full; }
  // The place to mend within reach of p.
  near(p, r = 1.9) { let best = null, d = r; for (const [id, s] of this.w) { if (!s.hurt) continue; const q = Math.hypot(p.x - s.at[0], p.y - s.at[1], p.z - s.at[2]); if (q < d) { d = q; best = id; } } return best; }
  // The same from outside: p is the person, eye and dir the look. The jet
  // reaches far, for mending one has to come closer. Only from its own side.
  nearOut(p, eye, dir, jet = 45, weld = 14) { let best = null, c = .94; for (const [id, s] of this.w) { if (!s.hurt || !s.out) continue; const x = s.out[0], y = s.out[1], z = s.out[2], d = Math.hypot(p.x - x, p.y - y, p.z - z); if (d > (s.fire > 0 ? jet : weld) || s.n && (p.x - x) * s.n[0] + (p.y - y) * s.n[1] + (p.z - z) * s.n[2] < -2) continue;
    const a = x - eye.x, b = y - eye.y, e = z - eye.z, k = (a * dir.x + b * dir.y + e * dir.z) / Math.max(1e-6, Math.hypot(a, b, e)); if (k > c) { c = k; best = id; } } return best; }
  // What the fire costs a person at p every second.
  scald(p) { if (!this.w.size) return 0; const s = this.w.get(sectionAt(p)); if (!s || !(s.fire > 0)) return 0; const d = Math.hypot(p.x - s.at[0], p.y - s.at[1], p.z - s.at[2]); return RULES.scald * s.fire * Math.max(.22, Math.min(1, 1.35 - d / 7)); }
  exportState() { return { v: 1, w: [...this.w].map(([id, s]) => ({ id, hp: +s.hp.toFixed(1), fire: +s.fire.toFixed(3), hurt: +s.hurt, t: Math.round(s.t), alone: Math.round(s.alone), at: s.at, out: s.out, n: s.n })) }; }
  importState(o) { this.w.clear(); this.version++; const ok = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite), num = (x, a, b) => Math.max(a, Math.min(b, +x || 0));
    for (const q of o?.w || []) if (IDS.has(q?.id) && ok(q.at)) this.w.set(q.id, { hp: num(q.hp, 0, 100), fire: num(q.fire, 0, 1), hurt: !!q.hurt || q.fire > 0, t: num(q.t, 0, 1e6), alone: num(q.alone, 0, 1e6), at: q.at, out: ok(q.out) && ok(q.n) ? q.out : null, n: ok(q.out) && ok(q.n) ? q.n : null }); }
}
export { vec };
