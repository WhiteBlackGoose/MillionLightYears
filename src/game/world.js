// The game that everybody in a world shares: what is in the hold, what is mended, how the story stands. The host's
// machine alone changes it. The others ask (ops) and are told; what one carries oneself stays with oneself.
import { GOODS, GEAR, RECIPES, SYSTEMS, LOOT, PRICE, TRADED } from './goods.js';
import { MODES, cleanGoods, put, take, has, room, sum, whyNot } from './rules.js';
import { MISSIONS } from './story.js';
import { lodeAt, parseId } from './ores.js';
import * as Site from '../home/site.js';
import { ENGINES, CREW, THAW, FOLK, JOBS, ALERT, RAID, offer, raidOf, reach } from './more.js';
const obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {}, whole = (n, top = 1e9) => Number.isFinite(n) ? Math.max(0, Math.min(top, Math.floor(n))) : 0;
const flags = (o, known) => Object.fromEntries(Object.keys(obj(o)).filter(k => known[k] && o[k]).map(k => [k, 1]));
export const freshWorld = mode => ({ v: 1, mode: MODES[mode] ? mode : 'free', hold: {}, taken: {}, fixed: {}, done: {}, on: {}, homes: {}, engine: 0, crew: {}, folk: {}, jobs: { n: 0, open: [], on: [], done: 0 }, alert: 0, raid: null, quiet: 0, won: 0, pick: {}, seen: {}, ver: 0 });
export const freshMe = mode => ({ pack: {}, marks: 0, gear: MODES[mode]?.free ? { pistol: 1, blast: 1, laser: 1, pulse: 1 } : { pistol: 1 }, crate: null });
export function cleanWorld(o) {
  o = obj(o); const w = freshWorld(o.mode); w.hold = cleanGoods(o.hold); w.fixed = flags(o.fixed, SYSTEMS); w.done = flags(o.done, MISSIONS); w.ver = whole(o.ver);
  for (const k of ['space', 'ground']) { const s = Site.clean(obj(o.homes)[k]); if (s && s.kind === k) w.homes[k] = s; }
  for (const k of Object.keys(obj(o.seen)).slice(-4000)) if (k.length < 90) w.seen[k] = 1;
  w.engine = whole(o.engine, ENGINES.length - 1); w.crew = flags(o.crew, CREW); for (const k of Object.keys(FOLK)) if (whole(obj(o.folk)[k], 999)) w.folk[k] = whole(o.folk[k], 999); w.alert = Number.isFinite(o.alert) ? Math.max(0, Math.min(100, o.alert)) : 0; w.quiet = whole(o.quiet, 9999); w.won = whole(o.won, 1e5);
  { const j = obj(o.jobs), one = q => q && JOBS[q.kind] && whole(q.n, 1e4) && (q.kind !== 'bring' || GOODS[q.g]) ? { id: whole(q.id), kind: q.kind, ...(q.g && GOODS[q.g] ? { g: q.g } : {}), n: whole(q.n, 1e4), at: whole(q.at, 1e4), pay: whole(q.pay, 1e5) } : null, l = a => (Array.isArray(a) ? a : []).slice(0, 6).map(one).filter(Boolean); w.jobs = { n: whole(j.n), open: l(j.open), on: l(j.on), done: whole(j.done) }; }
  if (obj(o.raid).foe) { const r = o.raid; w.raid = { foe: ['mix', 'hive', 'guns', 'fort'].includes(r.foe) ? r.foe : 'mix', size: whole(r.size, 2600), skill: Math.max(0, Math.min(1, +r.skill || 0)), left: Math.max(0, Math.min(9999, +r.left || 0)) }; } for (const [k, v] of Object.entries(obj(o.pick))) if (MISSIONS[k] && typeof v === 'string' && MISSIONS[k].steps.some(s => s.choice?.some(c => c[0] === v))) w.pick[k] = v;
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
  price(k, n, buy) { const f = (this.w.folk.tether || 0) >= 3 ? .1 : 0; return buy ? Math.ceil(GOODS[k].v * PRICE.buy * (1 - f) * n) : Math.floor(GOODS[k].v * PRICE.sell * (1 + f) * (this.w.crew.hessa ? 1.25 : 1) * n); }
  buy(k, n = 1) { if (!this.trading) return 'locked'; if (PRICE.gear[k]) { if (this.owns(k)) return 'owned'; if (this.me.marks < PRICE.gear[k]) return 'marks'; this.me.marks -= PRICE.gear[k]; this.got({ gear: k }); this.happen({ k: 'trade' }); return null; }
    if (!TRADED.includes(k)) return 'unknown'; const c = this.price(k, n, true); if (this.me.marks < c) return 'marks'; this.me.marks -= c; this.dirty = true; this.ask({ o: 'put', goods: { [k]: n } }); this.happen({ k: 'trade' }); return null; }
  sell(k, n = 1) { if (!this.trading) return 'locked'; n = Math.min(n, this.w.hold[k] || 0); if (!(n > 0) || !TRADED.includes(k)) return 'goods'; this.ask({ o: 'sell', k, n }); return null; }
  // Is somebody waiting for this to happen? (else nobody need be told)
  waits(k) { return this.story && Object.entries(this.w.on).some(([id, q]) => MISSIONS[id].steps[q.s].on === k); }
  fix(sys) { if (!SYSTEMS[sys] || this.can(sys)) return 'done'; if (!has(this.w.hold, SYSTEMS[sys].of)) return 'goods'; this.ask({ o: 'fix', sys }); return null; }
  // Something happened that a mission may wait for: { k: 'enter', room }...
  happen(e) { this.ask({ o: 'event', e: { ...e, gear: { ...this.me.gear } } }); }
  // ---- stations and ground bases of one's own (home/site.js)
  get size() { return Site.holdSize(this.w.homes); }
  get homeOpen() { return this.free || !this.story || !!this.w.done.wheels; }
  found(kind, body, type) { if (!this.homeOpen) return 'locked'; if (this.w.homes[kind]) return 'owned'; this.ask({ o: 'found', kind, body, type }); return null; }
  // A change of the plan. The one who asks sees at once whether it can be; the host decides.
  build(kind, e) { const s = this.w.homes[kind]; if (!s) return 'Not here'; const no = Site.change(JSON.parse(JSON.stringify(s)), e, this.free ? null : { ...this.w.hold }); if (!no) this.ask({ o: 'home', kind, e }); return no; }
  // ---- engines, crew, jobs, the Choir's temper (more.js)
  get wide() { return !this.story || !!this.w.done.drive; }
  reach(ly, other) { return this.free || !this.story || reach(this.w.engine, this.w.crew.yara ? ly / 2 : ly, other); }
  room(t) { return Object.values(this.w.homes).some(s => Site.state(s)[t]); }
  get beds() { return Object.values(this.w.homes).reduce((a, s) => a + Site.state(s).beds, 0); }
  engine() { const e = ENGINES[this.w.engine + 1]; if (!e) return 'owned'; if (!this.room('lab')) return 'lab'; if (!has(this.w.hold, e.of)) return 'goods'; this.ask({ o: 'engine', n: this.w.engine + 1 }); return null; }
  get thawCost() { return this.w.crew.anneke ? { biomass: 4, ice: 3, cell: 1 } : THAW; }
  thaw(id) { if (!CREW[id] || this.w.crew[id]) return 'owned'; if (!this.has('medbay')) return 'medbay'; if (Object.keys(this.w.crew).length >= this.beds) return 'beds'; if (!has(this.w.hold, this.thawCost)) return 'goods'; this.ask({ o: 'thaw', id }); return null; }
  job(id) { const J = this.w.jobs; if (J.on.length >= 3) return 'busy'; if (!J.open.some(q => q.id === id)) return 'unknown'; this.ask({ o: 'job', id }); return null; }
  deliver(id) { const q = this.w.jobs.on.find(q => q.id === id && q.kind === 'bring'); if (!q) return 'unknown'; if ((this.w.hold[q.g] || 0) < q.n) return 'goods'; this.ask({ o: 'deliver', id }); return null; }
  // What one is to fight now for this mission, job or raid: { foe, size, skill } or null.
  battle(id) { if (id === 'raid') return this.w.raid; if (id === 'test') return this.free ? { foe: ['mix', 'hive', 'guns', 'fort'][this.w.won % 4], size: Math.min(2100, 900 + this.w.won * 110), skill: Math.min(.85, .12 + this.w.won * .07) } : null; if (this.w.on[id]) { const b = MISSIONS[id].steps[this.w.on[id].s].battle, n = this.w.on[id].n; return b ? { ...b, n, skill: Math.max(.03, b.skill - n * .07) } : null; } const q = this.w.jobs.on.find(q => 'job' + q.id === id); return q && JOBS[q.kind].battle ? { ...JOBS[q.kind].battle, size: JOBS[q.kind].battle.size + Math.min(700, this.w.jobs.done * 30) } : null; }
  fought(id, won) { this.ask({ o: 'fought', id, won: !!won }); }
  choose(id, c) { const s = this.w.on[id] && MISSIONS[id].steps[this.w.on[id].s]; if (!s?.choice?.some(q => q[0] === c) || this.barred(id, c)) return 'locked'; this.ask({ o: 'choose', id, c }); return null; }
  // Why an answer is not open yet, as the need itself, or null.
  barred(id, c) { const s = this.w.on[id] && MISSIONS[id].steps[this.w.on[id].s], q = s?.choice?.find(q => q[0] === c), n = q?.[2]; if (!n) return null; return n.crew && Object.keys(this.w.crew).length < n.crew || n.pick && this.w.pick[n.pick[0]] !== n.pick[1] || n.folk && (this.w.folk[n.folk[0]] || 0) < n.folk[1] ? n.why : null; }
  temper(d) { if (!this.story) return; this.w.alert = Math.max(0, Math.min(100, this.w.alert + d)); }
  jobs() { const J = this.w.jobs, can = k => k !== 'bug' || this.w.done.voices, k2 = k => can(k) && (k !== 'guard' || !!this.w.homes.space); if (!this.wide || !this.story) return false; let any = false; while (J.open.length < 3) { J.open.push(offer(J.n++, k2)); any = true; } return any; }
  // Time passes for everything that works by itself. On the host only.
  work(dt) { if (this.guest) return; let any = false; const C = this.w.crew; for (const s of Object.values(this.w.homes)) any = Site.work(s, this.w.hold, dt * (C.maro ? 1.5 : 1), this.size, C.lio ? { biomass: 2, fibre: 2 } : {}) || any; if (this.jobs()) this.change({ jobs: this.w.jobs });
    if (this.story) { const w = this.w; w.quiet = Math.max(0, w.quiet - dt); this.temper(-ALERT.ease * dt); if (w.raid) { w.raid.left -= dt; if (w.raid.left <= 0) this.raided(false, true); } else if (w.alert >= RAID.at && !w.quiet && w.homes.space && w.done.siege) { const heard = this.room('spy'); w.raid = { ...raidOf(w.alert, w.won, heard), left: heard ? RAID.heard : RAID.wait }; this.change({ raid: w.raid }); this.all({ t: 'raid', left: w.raid.left }); } } if (any) this.change({ hold: this.w.hold }); this.settle({}); }
  ask(op) { if (this.guest) this.out(op); else this.apply(op, null); }

  // ---- on the host. who: the id of the one who asked, null: oneself
  apply(op, who) {
    const w = this.w, give = o => who === null ? this.got(o) : this.tell({ t: 'got', ...o }, who);
    if (op?.o === 'mine') {
      const p = typeof op.id === 'string' && parseId(op.id), b = p && this.bodyOf(p.b), l = b && lodeAt(b, p.f, p.i, p.j), n = l ? Math.min(whole(op.n, 20), l.n - (w.taken[l.id] || 0)) : 0; if (who !== null && p) this.tell({ t: 'mined', id: op.id, n: whole(op.n, 20) }, who); if (!(n > 0)) return;
      w.taken[l.id] = (w.taken[l.id] || 0) + n; this.change({ taken: { [l.id]: w.taken[l.id] } }); give({ pack: { [l.g]: n } }); this.event({ k: 'gather', g: l.g, vein: !l.loose }, n);
    } else if (op?.o === 'put') { const g = cleanGoods(op.goods); let any = 0; for (const [k, n] of Object.entries(g)) any += put(w.hold, k, n, this.size); if (any) this.change({ hold: w.hold });
    } else if (op?.o === 'sell') { const n = whole(op.n, 500); if (!TRADED.includes(op.k) || !n || !take(w.hold, { [op.k]: n })) return; this.change({ hold: w.hold }); give({ marks: this.price(op.k, n, false) }); this.event({ k: 'trade' });
    } else if (op?.o === 'fetch') { const n = whole(op.n, 200); if (!GOODS[op.k] || !n || !take(w.hold, { [op.k]: n })) return; this.change({ hold: w.hold }); give({ pack: { [op.k]: n } });
    } else if (op?.o === 'craft') { const r = RECIPES[op.id]; if (!r || r.after && !w.done[r.after] && !this.free) return; if (!this.free && !take(w.hold, r.of)) return; if (!r.gear) put(w.hold, op.id, r.n, Infinity); this.change({ hold: w.hold }); if (r.gear) give({ gear: op.id }); this.event({ k: 'craft', id: op.id, gear: r.gear ? { [op.id]: 1 } : undefined });
    } else if (op?.o === 'fix') { const s = SYSTEMS[op.sys]; if (!s || w.fixed[op.sys] || !take(w.hold, s.of)) return; w.fixed[op.sys] = 1; this.change({ hold: w.hold, fixed: w.fixed }); this.event({ k: 'fix', sys: op.sys }); this.all({ t: 'fixed', sys: op.sys });
    } else if (op?.o === 'engine') { const e = ENGINES[op.n]; if (op.n !== w.engine + 1 || !e || !this.room('lab') || !take(w.hold, e.of)) return; w.engine = op.n; this.change({ hold: w.hold, engine: w.engine }); this.all({ t: 'engine', n: op.n }); this.settle({});
    } else if (op?.o === 'thaw') { if (!CREW[op.id] || w.crew[op.id] || !this.has('medbay') || Object.keys(w.crew).length >= this.beds || !take(w.hold, this.thawCost)) return; w.crew[op.id] = 1; this.change({ hold: w.hold, crew: w.crew }); this.all({ t: 'thaw', id: op.id }); this.open();
    } else if (op?.o === 'job') { const J = w.jobs, i = J.open.findIndex(q => q.id === op.id); if (i < 0 || J.on.length >= 3) return; J.on.push(...J.open.splice(i, 1)); this.jobs(); this.change({ jobs: J });
    } else if (op?.o === 'deliver') { const q = w.jobs.on.find(q => q.id === op.id && q.kind === 'bring'); if (!q || !take(w.hold, { [q.g]: q.n })) return; this.change({ hold: w.hold }); this.paid(q);
    } else if (op?.o === 'choose') { const s = w.on[op.id] && MISSIONS[op.id].steps[w.on[op.id].s]; if (!s?.choice?.some(q => q[0] === op.c) || this.barred(op.id, op.c)) return; w.pick[op.id] = op.c; this.change({ pick: w.pick }); this.step(op.id);
    } else if (op?.o === 'fought') { const id = String(op.id); if (!this.battle(id)) return; if (id === 'raid') return this.raided(!!op.won); if (!op.won) { if (w.on[id]) { w.on[id].n++; this.change({ on: w.on }); this.all({ t: 'lent' }); } return; } w.won++; this.temper(ALERT.won / 2); this.change({ won: w.won, alert: w.alert }); if (w.on[id]) this.step(id); else { const q = w.jobs.on.find(q => 'job' + q.id === id); if (q) this.paid(q); }
    } else if (op?.o === 'found') { if (!['space', 'ground'].includes(op.kind) || w.homes[op.kind] || !this.homeOpen) return; w.homes[op.kind] = Site.clean({ kind: op.kind, body: op.body, type: op.type }); this.change({ homes: w.homes }); this.settle({});
    } else if (op?.o === 'home') { const s = ['space', 'ground'].includes(op.kind) && w.homes[op.kind]; if (!s || Site.change(s, obj(op.e), this.free ? null : w.hold)) return; this.change({ hold: w.hold, homes: { [op.kind]: s } }); this.settle({});
    } else if (op?.o === 'event') { const e = obj(op.e); if (!['enter', 'outside', 'ride', 'kill', 'post', 'craft', 'launch', 'trade', 'land', 'star', 'bug'].includes(e.k)) return; if (['land', 'star', 'bug'].includes(e.k)) { const key = e.k + ':' + String(e.name).slice(0, 80); if (typeof e.name !== 'string' || w.seen[key]) return; w.seen[key] = 1; this.change({ seen: { [key]: 1 } }); if (e.first) return; } if (ALERT[e.k]) { this.temper(ALERT[e.k]); this.change({ alert: w.alert }); } this.count(e.k); if (e.k === 'post' && who !== null) return;
      if (this.story && e.k === 'kill') give({ pack: LOOT.kill, marks: LOOT.killPay }); if (this.story && e.k === 'post') { for (const [k, n] of Object.entries(LOOT.post)) put(w.hold, k, n, this.size); this.change({ hold: w.hold }); this.all({ t: 'loot' }); } this.event(e); }
  }
  // Jobs that wait for something to happen.
  count(k) { const J = this.w.jobs; let any = false; for (const q of [...J.on]) if (JOBS[q.kind].on === k && !JOBS[q.kind].battle) { any = true; if (++q.at >= q.n) this.paid(q); } if (any) this.change({ jobs: J }); }
  paid(q) { const J = this.w.jobs, who = JOBS[q.kind].who; J.on = J.on.filter(p => p !== q); J.done++; this.w.folk[who] = (this.w.folk[who] || 0) + 1; this.change({ jobs: J, folk: this.w.folk }); this.all({ t: 'paid', kind: q.kind, pay: q.pay }); this.settle({}); }
  raided(won, late) { const w = this.w; if (!w.raid) return; w.raid = null; w.quiet = RAID.again; this.temper(won ? ALERT.won : ALERT.lost); const lost = {}; if (won) { w.won++; for (const [k, n] of Object.entries(LOOT.post)) put(w.hold, k, n * 2, this.size); } else for (const k of Object.keys(w.hold)) { const n = Math.floor(w.hold[k] * RAID.takes); if (n) { lost[k] = n; take(w.hold, { [k]: n }); } } this.change({ raid: null, quiet: w.quiet, alert: w.alert, won: w.won, hold: w.hold }); this.all({ t: 'raided', won, late: !!late, lost }); this.settle({}); }
  change(d) { this.w.ver++; this.dirty = true; this.tell({ t: 'world', ver: this.w.ver, ...d }); }
  all(m) { this.tell(m); this.told(m); }
  // Does any home have n of this room (or just stand: 'space', 'ground')?
  has(t, n = 1) { const H = this.w.homes; return !!H[t] || Object.values(H).reduce((a, s) => a + s.rooms.filter(r => r[0] === t).length, 0) >= n; }
  furnished() { return Object.values(this.w.homes).reduce((a, s) => a + s.items.length, 0); }
  // Missions whose time has come.
  open() { if (!this.story) return; for (const [id, m] of Object.entries(MISSIONS)) if (!this.w.done[id] && !this.w.on[id] && m.after.every(a => this.w.done[a]) && (!m.crew || this.w.crew[m.crew]) && (!m.pick || this.w.pick[m.pick[0]] === m.pick[1])) { this.w.on[id] = { s: 0, n: 0 }; this.change({ on: this.w.on }); this.all({ t: 'mission', id, k: 'start' }); } this.settle({}); }
  event(e, n = 1) {
    if (!this.story) return;
    for (const [id, q] of Object.entries(this.w.on)) { const s = MISSIONS[id].steps[q.s]; if (s.on !== e.k || s.room && s.room !== e.room || s.vein && !e.vein || s.g && s.g !== e.g || s.kind && s.kind !== e.kind || s.id && s.id !== e.id) continue;
      q.n += n; if (q.n >= (s.n || 1)) this.step(id); else this.change({ on: this.w.on }); }
    this.settle(obj(e.gear));
  }
  // Steps that wait for something to be so may be true already.
  settle(gear) { for (let more = true; more;) { more = false; for (const [id, q] of Object.entries(this.w.on)) { const c = MISSIONS[id].steps[q.s].when; if (c && (c.fixed && this.w.fixed[c.fixed] || c.gear && (this.me.gear[c.gear] || gear[c.gear]) || c.done && this.w.done[c.done] || c.home && this.has(c.home, c.n) || c.item && this.furnished() >= c.item || c.engine && (this.w.engine >= c.engine) || c.crew && Object.keys(this.w.crew).length >= c.crew || c.jobs && this.w.jobs.done >= c.jobs)) { this.step(id); more = true; break; } } } }
  step(id) {
    const q = this.w.on[id], M = MISSIONS[id], at = q.s; if (at + 1 < M.steps.length) { q.s++; q.n = 0; this.change({ on: this.w.on }); this.all({ t: 'mission', id, k: 'step', s: at }); return; }
    delete this.w.on[id]; this.w.done[id] = 1; this.change({ on: this.w.on, done: this.w.done }); this.all({ t: 'mission', id, k: 'done', s: at }); this.open(); }

  // ---- what comes in
  got(o) { for (const [k, n] of Object.entries(cleanGoods(o.pack))) put(this.me.pack, k, n); if (GEAR[o.gear]) this.me.gear[o.gear] = 1; if (o.marks) this.me.marks += whole(o.marks); this.dirty = true; this.hear({ k: 'got', ...o }); if (o.gear && !this.guest) this.settle({}); }
  told(m) {
    if (m.t === 'mission') { const M = MISSIONS[m.id]; if (!M) return; if (m.k === 'done') this.me.marks += M.pay || 0; this.dirty = true;
      const say = m.k === 'start' ? M.say : m.k === 'step' ? M.steps[m.s]?.say : [...M.steps[m.s]?.say || [], ...M.end || []]; this.hear({ k: 'mission', id: m.id, how: m.k, title: M.title, pay: m.k === 'done' ? M.pay : 0, say: say || [] }); }
    else if (m.t === 'paid') { this.me.marks += whole(m.pay, 1e5); this.dirty = true; this.hear({ k: 'paid', kind: m.kind, pay: m.pay }); } else if (['raid', 'raided', 'engine', 'thaw', 'lent'].includes(m.t)) this.hear({ ...m, k: m.t });
    else if (m.t === 'loot') this.hear({ k: 'loot', goods: LOOT.post });
    else if (m.t === 'fixed' && SYSTEMS[m.sys]) this.hear({ k: 'fixed', sys: m.sys }); }
  // A message of the net. from: its sender; host: whether that is the host.
  receive(m, from, host) {
    if (!m || typeof m !== 'object') return; if (!this.guest) { if (m.o) this.apply(m, from); else if (m.t === 'hello') this.tell({ t: 'whole', world: this.w }, from); return; } if (!host) return;
    if (m.t === 'whole') { this.w = cleanWorld(m.world); this.dirty = true; } else if (m.t === 'world') { if (m.ver > this.w.ver + 1) { this.out({ t: 'hello' }); } const d = cleanWorld({ ...this.w, ...m, taken: { ...this.w.taken, ...obj(m.taken) }, homes: { ...this.w.homes, ...obj(m.homes) }, seen: { ...this.w.seen, ...obj(m.seen) }, mode: this.w.mode }); this.w = d; this.w.ver = whole(m.ver); this.dirty = true; }
    else if (m.t === 'mined') { const c = this.claims.get(m.id); if (c && (c.n -= whole(m.n)) <= 0) this.claims.delete(m.id); } else if (m.t === 'got') this.got(m); else this.told(m); }
}
