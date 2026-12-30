// One battle for everybody in the game: the host's game thinks for the drones
// and for the ship's wounds, the others show the same ones. Everybody tells
// the shots they fire; what they hit counts where they saw it hit.
//   foes  host -> all, ten times a second: who is about, and where
//   war   everybody -> all: shots, hits { e: [of the drones], d: [of the ship], z: [charges and missiles] }
//   ouch  host -> one: you were hit
const SHOW = 100, SEND = 50, WHOLE = 2500, KINDS = new Set(['suit', 'rover', 'drone']);
const num = (v, m = 1e9) => Number.isFinite(v) && Math.abs(v) <= m, v3 = (a, m) => Array.isArray(a) && a.length === 3 && a.every(v => num(v, m)), id = v => Number.isInteger(v) || typeof v === 'string' && v.length < 40;
// What came over the net, or null.
export function cleanEvent(e, host) {
  if (!e || typeof e !== 'object') return null;
  if (e.t === 'hurt') return id(e.id) && num(e.a, 5000) && e.a > 0 ? { t: 'hurt', id: e.id, a: e.a } : null;
  if (e.t === 'dead') return host && id(e.id) ? { t: 'dead', id: e.id } : null;
  if (e.t === 'shot') return (e.dom === 's' || e.dom === 'g') && v3(e.p) && v3(e.v, 1e6) && v3(e.col, 40) && num(e.w, 5) && num(e.len, 500) && num(e.life, 20) ? { t: 'shot', dom: e.dom, b: typeof e.b === 'string' ? e.b.slice(0, 60) : null, own: e.own ? 1 : 0, k: e.k | 0, p: e.p, v: e.v, col: e.col, w: e.w, len: e.len, life: e.life, stop: num(e.stop, 1e5) && e.stop > 0 ? e.stop : 0 } : null;
  if (e.t === 'ray') return (e.b === null || typeof e.b === 'string') && v3(e.p) && v3(e.e) && Math.hypot(e.p[0] - e.e[0], e.p[1] - e.e[1], e.p[2] - e.e[2]) < 3500 ? { t: 'ray', b: e.b === null ? null : e.b.slice(0, 60), p: e.p, e: e.e } : null;
  if (e.t === 'beam') return typeof e.b === 'string' && v3(e.p) && v3(e.e) && Math.hypot(e.p[0] - e.e[0], e.p[1] - e.e[1], e.p[2] - e.e[2]) < 600 ? { t: 'beam', b: e.b.slice(0, 60), p: e.p, e: e.e, w: e.w === 'roverlaser' ? e.w : undefined } : null;
  return null;
}
export const cleanWork = e => e?.t === 'work' && typeof e.id === 'string' && num(e.dt, 1) && e.dt > 0 ? { t: 'work', id: e.id, dt: e.dt } : null;
const cleanWound = e => e && typeof e === 'object' && (e.t === 'reset' || typeof e.id === 'string' && (e.t === 'fire' && num(e.f, 1) || e.t === 'work' && num(e.dt, 5) || e.t === 'hit' && num(e.a, 1000) && (e.at === undefined || v3(e.at)) && (e.out == null || v3(e.out)) && (e.n == null || v3(e.n)))) ? e : null;
const cleanFoe = q => q && id(q.id) && typeof q.k === 'string' && (q.d === 's' || q.d === 'g') && v3(q.p) && v3(q.v, 1e6) && Array.isArray(q.q) && q.q.length === 4 && q.q.every(v => num(v, 1.01)) && num(q.hp, 1.01) && num(q.w) && num(q.y) && num(q.e) && num(q.u);

export class Battle {
  // game: { bots, harm, HOST, hurt(a, dir, kind), charge(z) }
  constructor(net, game) { Object.assign(this, { net, game, role: '', sent: 0, shown: 0, whole: 0, e: [], z: [], had: false, wounds: -1 }); }
  // For a charge thrown by hand, the rover's gun or a missile of the ship.
  charge(z) { if (this.net.on) this.z.push(z); }
  wire(net) {
    const { game } = this, live = () => this.net.live, fromHost = who => who === this.net.net?.host;
    net.on('foes', (m, who) => { if (!live() || !this.net.guest || !fromHost(who)) return; game.HOST.on = !!m.on; if (typeof m.level === 'string') game.HOST.level = m.level;
      if (Array.isArray(m.s?.b)) game.bots.importState({ body: m.s.body, b: m.s.b.filter(cleanFoe).slice(0, 60) }); if (m.w && !(m.w.w?.length > 80)) game.harm.damage.importState(m.w); });
    net.on('war', (m, who) => { if (!live()) return; const host = fromHost(who), list = a => Array.isArray(a) ? a.slice(0, 80) : [];
      for (const e of list(m.e)) { const c = cleanEvent(e, host); if (c && (c.t !== 'hurt' || this.net.host)) { if (c.t === 'beam') c.who = who; game.bots.applyEvent(c); } }
      for (const e of list(m.d)) { if (this.net.host) { const c = cleanWork(e); if (c) game.harm.damage.work(c.id, c.dt); } else if (host) { const c = cleanWound(e); if (c) game.harm.damage.applyEvent(c); } }
      for (const z of list(m.z).slice(0, 12)) game.charge(z); });
    net.on('ouch', (m, who) => { if (live() && fromHost(who) && num(m.a, 500) && m.a > 0 && KINDS.has(m.k) && v3(m.d, 2)) game.hurt(m.a, m.d, m.k, typeof m.by === 'string' ? m.by.slice(0, 30) : undefined); });
  }
  // Somebody else on foot was hit.
  ouch(who, a, dir, k, by) { this.net.send('ouch', { by, a: Math.round(a * 100) / 100, d: dir.toArray().map(v => Math.round(v * 100) / 100), k }, who); }
  step(now) {
    const { net, game } = this, role = !net.on ? '' : net.guest ? 'guest' : 'host';
    if (role !== this.role) { this.role = role; game.bots.share(!!role); game.bots.follow(role === 'guest'); game.harm.damage.follow = role === 'guest'; this.e = []; this.z = []; this.wounds = -1; }
    const e = game.bots.take(), d = game.harm.damage.take(); if (!role || !net.live || !net.peers.size) { this.z.length = 0; return; }
    for (const q of e) this.e.push(q); this.d ||= [];
    for (const q of d) { const l = this.d.at(-1); if (q.t === 'work' && l?.t === 'work' && l.id === q.id && l.dt < .2) this.d[this.d.length - 1] = { ...l, dt: +(l.dt + q.dt).toFixed(4) }; else this.d.push(q); }
    if (now - this.sent >= SEND && (this.e.length || this.d.length || this.z.length)) { this.sent = now; net.send('war', { e: this.e.length ? this.e.slice(-80) : undefined, d: this.d.length ? this.d : undefined, z: this.z.length ? this.z : undefined }); this.e = []; this.d = []; this.z = []; }
    if (role !== 'host' || now - this.shown < SHOW) return; this.shown = now;
    // Nobody about: said now and then only, for whoever has just come in.
    const s = game.bots.exportState(), some = s.b.length > 0, all = now - this.whole > WHOLE; if (!some && !this.had && !all) return; this.had = some; if (all) this.whole = now;
    net.send('foes', { on: game.HOST.on, level: game.HOST.level, s, w: all ? game.harm.damage.exportState() : undefined });
  }
}
