// The game that everybody in a world shares: what is in the hold, what is mended, how the story stands. The host's
// machine alone changes it. The others ask (ops) and are told; what one carries oneself stays with oneself.
import { GOODS, GEAR, RECIPES, SYSTEMS, HOLD, LOOT, PRICE, TRADED } from './goods.js';
import { MODES, cleanGoods, put, take, has, room, sum, whyNot } from './rules.js';
import { MISSIONS } from './story.js';
import { lodeAt, parseId } from './ores.js';
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, whole = (n, top = 1e9) => Number.isFinite(n) ? Math.max(0, Math.min(top, Math.floor(n))) : 0;
const flags = (o, known) => Object.fromEntries(Object.keys(obj(o)).filter(k => known[k] && o[k]).map(k => [k, 1]));
export const freshWorld = mode => ({ v: 1, mode: MODES[mode] ? mode : 'free', hold: {}, taken: {}, fixed: {}, done: {}, on: {}, ver: 0 });
export const freshMe = mode => ({ pack: {}, marks: 0, gear: MODES[mode]?.free ? { pistol: 1, blast: 1, laser: 1, pulse: 1 } : { pistol: 1 }, crate: null });
export function cleanWorld(o) {
  o = obj(o); const w = freshWorld(o.mode); w.hold = cleanGoods(o.hold); w.fixed = flags(o.fixed, SYSTEMS); w.done = flags(o.done, MISSIONS); w.ver = whole(o.ver);
  for (const [k, n] of Object.entries(obj(o.taken)).slice(-20000)) if (parseId(k) && whole(n, 99)) w.taken[k] = whole(n, 99);
  for (const [k, q] of Object.entries(obj(o.on))) if (MISSIONS[k] && !w.done[k]) w.on[k] = { s: whole(q?.s, MISSIONS[k].steps.length - 1), n: whole(q?.n, 1e6) }; return w;
}
export function cleanMine(o, mode) { o = obj(o); const f = freshMe(mode); const c = obj(o.crate), crate = typeof c.b === 'string' && c.b.length < 61 && Array.isArray(c.p) && c.p.length === 3 && c.p.every(Number.isFinite) && sum(cleanGoods(c.goods)) ? { b: c.b, p: [...c.p], goods: cleanGoods(c.goods) } : null; return { pack: cleanGoods(o.pack), marks: whole(o.marks), gear: { ...f.gear, ...flags(o.gear, GEAR) }, crate }; }

export class World {
  // out(op) sends to the host, tell(message, who?) to one or all others; hear(e): for the page (radio, notices, sounds).
  constructor({ out = () => { }, tell = () => { }, hear = () => { }, bodyOf = () => null, now = () => performance.now() } = {}) { Object.assign(this, { out, tell, hear, bodyOf, now }); this.guest = false; this.load(null, null); }
  load(world, me) { this.w = world ? cleanWorld(world) : freshWorld('free'); this.me = cleanMine(me, this.w.mode); this.dirty = true; this.claims = new Map(); this.fetched = new Map(); if (!this.guest) this.open(); }
  start(mode) { this.w = freshWorld(mode); this.me = freshMe(mode); this.dirty = true; this.claims = new Map(); if (!this.guest) this.open(); }
  save() { return { world: JSON.parse(JSON.stringify(this.w)), me: this.mine() }; }
  mine() { return JSON.parse(JSON.stringify(this.me)); }
  get mode() { return this.w.mode; } get free() { return !!MODES[this.w.mode].free; } get story() { return this.w.mode === 'story'; }
  // May one use it: a part of the ship, a tool in the hand?
  can(sys) { return !this.story || !SYSTEMS[sys] || !!this.w.fixed[sys]; }
  owns(g) { return this.free || !!this.me.gear[g]; }
  left(lode) { return Math.max(0, lode.n - (this.w.taken[lode.id] || 0) - (this.claims.get(lode.id)?.n || 0)); }
  get space() { return room(this.me.gear) - sum(this.me.pack); }

  // ---- what one does; `ship`: one is aboard
  gather(lode, n = 1) {
    n = Math.min(n, this.left(lode), this.space); if (!(n > 0)) { if (!this.space) this.hear({ k: 'full' }); return 0; }
    if (this.guest) { const c = this.claims.get(lode.id) || { n: 0 }; c.n += n; c.t = this.now(); this.claims.set(lode.id, c); this.out({ o: 'mine', id: lode.id, n }); } else this.apply({ o: 'mine', id: lode.id, n }, null); return n; }
  unload() { const p = this.me.pack; if (!sum(p)) return false; this.me.pack = {}; this.ask({ o: 'put', goods: p }); return true; }
  // Brought down: what one carried stays there in a crate. p: in the turning frame of world b.
  drop(b, p) { if (this.free || !sum(this.me.pack)) return false; this.me.crate = { b, p: [...p], goods: this.me.pack }; this.me.pack = {}; this.dirty = true; return true; }
  // Takes back as much as there is room for.
  reclaim() { const c = this.me.crate; if (!c) return 0; let n = 0; for (const k of Object.keys(c.goods)) { const m = put(this.me.pack, k, c.goods[k], room(this.me.gear)); n += m; if (!(c.goods[k] -= m)) delete c.goods[k]; } if (!sum(c.goods)) this.me.crate = null; this.dirty = true; if (!n) this.hear({ k: 'full' }); return n; }
  // From the hold into the pack.
  fetch(k, n) { n = Math.min(n, this.w.hold[k] || 0, this.space); if (n > 0) this.ask({ o: 'fetch', k, n }); return n; }
  craft(id, ship) {
    const no = whyNot(id, { pack: this.me.pack, hold: this.w.hold, gear: this.me.gear, done: this.w.done, ship, free: this.free }); if (no) return no; const r = RECIPES[id];
    if (ship || this.free) { this.ask({ o: 'craft', id }); return null; }
    if (!r.gear && sum(this.me.pack) - sum(r.of) + r.n > room(this.me.gear)) return 'full'; take(this.me.pack, r.of); this.got(r.gear ? { gear: id } : { pack: { [id]: r.n } }); this.happen({ k: 'craft', id }); return null; }
  get trading() { return this.free || !this.story || !!this.w.done.wheels; }
  // What n of k cost, or bring.
  price(k, n, buy) { return buy ? Math.ceil(GOODS[k].v * PRICE.buy * n) : Math.floor(GOODS[k].v * PRICE.sell * n); }
  buy(k, n = 1) { if (!this.trading) return 'locked'; if (PRICE.gear[k]) { if (this.owns(k)) return 'owned'; if (this.me.marks < PRICE.gear[k]) return 'marks'; this.me.marks -= PRICE.gear[k]; this.got({ gear: k }); this.happen({ k: 'trade' }); return null; }
    if (!TRADED.includes(k)) return 'unknown'; const c = this.price(k, n, true); if (this.me.marks < c) return 'marks'; this.me.marks -= c; this.dirty = true; this.ask({ o: 'put', goods: { [k]: n } }); this.happen({ k: 'trade' }); return null; }
  sell(k, n = 1) { if (!this.trading) return 'locked'; n = Math.min(n, this.w.hold[k] || 0); if (!(n > 0) || !TRADED.includes(k)) return 'goods'; this.ask({ o: 'sell', k, n }); return null; }
  // Is somebody waiting for this to happen? (else nobody need be told)
  waits(k) { return this.story && Object.entries(this.w.on).some(([id, q]) => MISSIONS[id].steps[q.s].on === k); }
  fix(sys) { if (!SYSTEMS[sys] || this.can(sys)) return 'done'; if (!has(this.w.hold, SYSTEMS[sys].of)) return 'goods'; this.ask({ o: 'fix', sys }); return null; }
  // Something happened that a mission may wait for: { k: 'enter', room }...
  happen(e) { this.ask({ o: 'event', e: { ...e, gear: { ...this.me.gear } } }); }
  ask(op) { if (this.guest) this.out(op); else this.apply(op, null); }

  // ---- on the host. who: the id of the one who asked, null: oneself
  apply(op, who) {
    const w = this.w, give = o => who === null ? this.got(o) : this.tell({ t: 'got', ...o }, who);
    if (op?.o === 'mine') {
      const p = typeof op.id === 'string' && parseId(op.id), b = p && this.bodyOf(p.b), l = b && lodeAt(b, p.f, p.i, p.j), n = l ? Math.min(whole(op.n, 20), l.n - (w.taken[l.id] || 0)) : 0; if (who !== null && p) this.tell({ t: 'mined', id: op.id, n: whole(op.n, 20) }, who); if (!(n > 0)) return;
      w.taken[l.id] = (w.taken[l.id] || 0) + n; this.change({ taken: { [l.id]: w.taken[l.id] } }); give({ pack: { [l.g]: n } }); this.event({ k: 'gather', g: l.g, vein: !l.loose }, n);
    } else if (op?.o === 'put') { const g = cleanGoods(op.goods); let any = 0; for (const [k, n] of Object.entries(g)) any += put(w.hold, k, n, HOLD); if (any) this.change({ hold: w.hold });
    } else if (op?.o === 'sell') { const n = whole(op.n, 500); if (!TRADED.includes(op.k) || !n || !take(w.hold, { [op.k]: n })) return; this.change({ hold: w.hold }); give({ marks: this.price(op.k, n, false) }); this.event({ k: 'trade' });
    } else if (op?.o === 'fetch') { const n = whole(op.n, 200); if (!GOODS[op.k] || !n || !take(w.hold, { [op.k]: n })) return; this.change({ hold: w.hold }); give({ pack: { [op.k]: n } });
    } else if (op?.o === 'craft') { const r = RECIPES[op.id]; if (!r || r.after && !w.done[r.after] && !this.free) return; if (!this.free && !take(w.hold, r.of)) return; if (!r.gear) put(w.hold, op.id, r.n, Infinity); this.change({ hold: w.hold }); if (r.gear) give({ gear: op.id }); this.event({ k: 'craft', id: op.id, gear: r.gear ? { [op.id]: 1 } : undefined });
    } else if (op?.o === 'fix') { const s = SYSTEMS[op.sys]; if (!s || w.fixed[op.sys] || !take(w.hold, s.of)) return; w.fixed[op.sys] = 1; this.change({ hold: w.hold, fixed: w.fixed }); this.event({ k: 'fix', sys: op.sys }); this.all({ t: 'fixed', sys: op.sys });
    } else if (op?.o === 'event') { const e = obj(op.e); if (!['enter', 'outside', 'ride', 'kill', 'post', 'craft', 'launch', 'trade'].includes(e.k)) return; if (e.k === 'post' && who !== null) return;
      if (this.story && e.k === 'kill') give({ pack: LOOT.kill, marks: LOOT.killPay }); if (this.story && e.k === 'post') { for (const [k, n] of Object.entries(LOOT.post)) put(w.hold, k, n, HOLD); this.change({ hold: w.hold }); this.all({ t: 'loot' }); } this.event(e); }
  }
  change(d) { this.w.ver++; this.dirty = true; this.tell({ t: 'world', ver: this.w.ver, ...d }); }
  all(m) { this.tell(m); this.told(m); }
  // Missions whose time has come.
  open() { if (!this.story) return; for (const [id, m] of Object.entries(MISSIONS)) if (!this.w.done[id] && !this.w.on[id] && m.after.every(a => this.w.done[a])) { this.w.on[id] = { s: 0, n: 0 }; this.change({ on: this.w.on }); this.all({ t: 'mission', id, k: 'start' }); } this.settle({}); }
  event(e, n = 1) {
    if (!this.story) return;
    for (const [id, q] of Object.entries(this.w.on)) { const s = MISSIONS[id].steps[q.s]; if (s.on !== e.k || s.room && s.room !== e.room || s.vein && !e.vein || s.g && s.g !== e.g || s.kind && s.kind !== e.kind) continue;
      q.n += n; if (q.n >= (s.n || 1)) this.step(id); else this.change({ on: this.w.on }); }
    this.settle(obj(e.gear));
  }
  // Steps that wait for something to be so may be true already.
  settle(gear) { for (let more = true; more;) { more = false; for (const [id, q] of Object.entries(this.w.on)) { const c = MISSIONS[id].steps[q.s].when; if (c && (c.fixed && this.w.fixed[c.fixed] || c.gear && (this.me.gear[c.gear] || gear[c.gear]) || c.done && this.w.done[c.done])) { this.step(id); more = true; break; } } } }
  step(id) {
    const q = this.w.on[id], M = MISSIONS[id], at = q.s; if (at + 1 < M.steps.length) { q.s++; q.n = 0; this.change({ on: this.w.on }); this.all({ t: 'mission', id, k: 'step', s: at }); return; }
    delete this.w.on[id]; this.w.done[id] = 1; this.change({ on: this.w.on, done: this.w.done }); this.all({ t: 'mission', id, k: 'done', s: at }); this.open(); }

  // ---- what comes in
  got(o) { for (const [k, n] of Object.entries(cleanGoods(o.pack))) put(this.me.pack, k, n); if (GEAR[o.gear]) this.me.gear[o.gear] = 1; if (o.marks) this.me.marks += whole(o.marks); this.dirty = true; this.hear({ k: 'got', ...o }); if (o.gear && !this.guest) this.settle({}); }
  told(m) {
    if (m.t === 'mission') { const M = MISSIONS[m.id]; if (!M) return; if (m.k === 'done') this.me.marks += M.pay || 0; this.dirty = true;
      const say = m.k === 'start' ? M.say : m.k === 'step' ? M.steps[m.s]?.say : [...M.steps[m.s]?.say || [], ...M.end || []]; this.hear({ k: 'mission', id: m.id, how: m.k, title: M.title, pay: m.k === 'done' ? M.pay : 0, say: say || [] }); }
    else if (m.t === 'loot') this.hear({ k: 'loot', goods: LOOT.post });
    else if (m.t === 'fixed' && SYSTEMS[m.sys]) this.hear({ k: 'fixed', sys: m.sys }); }
  // A message of the net. from: its sender; host: whether that is the host.
  receive(m, from, host) {
    if (!m || typeof m !== 'object') return; if (!this.guest) { if (m.o) this.apply(m, from); else if (m.t === 'hello') this.tell({ t: 'whole', world: this.w }, from); return; } if (!host) return;
    if (m.t === 'whole') { this.w = cleanWorld(m.world); this.dirty = true; } else if (m.t === 'world') { if (m.ver > this.w.ver + 1) { this.out({ t: 'hello' }); } const d = cleanWorld({ ...this.w, ...m, taken: { ...this.w.taken, ...obj(m.taken) }, mode: this.w.mode }); this.w = d; this.w.ver = whole(m.ver); this.dirty = true; }
    else if (m.t === 'mined') { const c = this.claims.get(m.id); if (c && (c.n -= whole(m.n)) <= 0) this.claims.delete(m.id); } else if (m.t === 'got') this.got(m); else this.told(m); }
}
