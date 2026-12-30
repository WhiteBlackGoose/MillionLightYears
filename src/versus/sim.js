// The fight itself, without any picture: runs at one player's (the leader's) and in the tests.
// Everything that can be seen comes out as events; the state goes to the others a few times a second.
import { PARTS, GUNS, PLATE, ALONE, W, H, PW, PH, GAP, SUDDEN, WEAK } from './parts.js';
import { DIRS, keyOf, joined, walkable } from './plan.js';
const len = (a, b, c) => Math.sqrt(a * a + b * b + c * c), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// From a station's own metres to the arena's, and for directions. Side 1 is turned about.
export const toWorld = (s, p) => s ? [-p[0], p[1], GAP / 2 - p[2]] : [p[0], p[1], p[2] - GAP / 2];
export const toOwn = (s, p) => s ? [-p[0], p[1], GAP / 2 - p[2]] : [p[0], p[1], p[2] + GAP / 2];
export const cellAt = m => [m.x * PW, m.y * PH, m.z * PW];
// The weak spot of a part: a small glowing vent on its front, never in the middle. A hit there counts double.
export const weak = m => { const n = (m.x * 7 + m.y * 13 + m.z * 5 + 60) % 4; return toWorld(m.s, [m.x * PW + (n & 1 ? 1 : -1) * 1.9, m.y * PH + (n & 2 ? 1 : -1) * 1.15, m.z * PW + W / 2]); };
export const muzzle = m => toWorld(m.s, [m.x * PW, m.y * PH, m.z * PW + W / 2 + 2.2]);
const DRONE = { hp: 48, speed: 28, again: 13 }, FLOWN = { hp: 130, dmg: 1.9 }, CREW = { hp: 100, back: 9, mend: 42, douse: 70, step: 1.3 };
export { CREW, FLOWN };
export class Battle {
  // designs: two plans; crews: two lists of { id, name, bot: null | skill 0..1 }
  constructor(designs, crews, random = Math.random) {
    this.t = 0; this.r = random; this.ev = []; this.shots = []; this.n = 1; this.over = null; this.sudden = false; this.hold = 0; // seconds after which side 0 has won by holding out
    this.sides = designs.map((d, s) => { const mods = d.map((p, i) => { const q = PARTS[p[0]], pl = PLATE[p[4] || 0], max = Math.round(q.hp * pl.hp); return { i, s, t: p[0], x: p[1], y: p[2], z: p[3], pl: p[4] || 0, q, max, hp: max, rig: q.rig + pl.rig, fire: 0, dead: false, weld: 0, cool: 1 + random() * 3, aim: null, by: null, again: 0, mine: 0 }; }), at = new Map(mods.map(m => [keyOf(m.x, m.y, m.z), m]));
      for (const m of mods) { m.near = DIRS.map(([a, b, c]) => at.get(keyOf(m.x + a, m.y + b, m.z + c))).filter(Boolean); m.c = toWorld(s, cellAt(m)); }
      let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const m of mods) [m.x, m.y, m.z].forEach((v, k) => { lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }); const S = [PW, PH, PW], Z = [W, H, W], mid = lo.map((v, k) => (v + hi[k]) / 2 * S[k]), rad = lo.map((v, k) => ((hi[k] - v) * S[k] + Z[k]) / 2 * 1.32 + 3.5);
      const cap = mods.reduce((n, m) => n + (m.q.cap || 0), 0);
      return { s, d, mods, at, walk: walkable(d), mid: toWorld(s, mid), rad, shield: cap, cap, quiet: 9, down: 0, power: 1, target: null, drones: [], dealt: 0, crew: crews[s].map(c => ({ id: c.id, name: c.name, bot: c.bot ?? null, sure: 0, hp: CREW.hp, m: 0, on: 'foot', at: 0, work: null, out: 0, wait: 1 + random() * 2, pos: null, kills: 0, mended: 0, doused: 0 })) }; });
    this.big = Math.min(1, Math.pow(17 / Math.max(...this.sides.map(S => S.mods.length)), .75)); for (const S of this.sides) S.firm = this.big;
    for (const S of this.sides) for (const m of S.mods) if (m.q.drones) for (let i = 0; i < m.q.drones; i++) this.drone(S, m, i);
  }
  say(...e) { this.ev.push(e); }
  foe(s) { return this.sides[1 - s]; }
  who(id) { for (const S of this.sides) { const c = S.crew.find(c => c.id === id); if (c) return [S, c]; } return [null, null]; }
  drone(S, m, i) { const p = toWorld(S.s, [m.x * PW + (i - 1) * 3, m.y * PH + 1, m.z * PW + 9]); S.drones.push({ id: this.n++, s: S.s, home: m.i, p, v: [0, 0, S.s ? -8 : 8], hp: DRONE.hp, guard: i === 2, cool: this.r() * 2, a: this.r() * 6.3, goal: null, think: 0, by: null }); m.mine++; }

  // ---- what people do. All checked: it may come from another computer.
  man(id, i) { const [S, c] = this.who(id), m = S?.mods[i]; if (!c || c.out > 0 || !m || m.dead || !m.q.gun || m.by && m.by !== id) return false; this.leave(id); c.on = 'gun'; c.at = i; m.by = id; m.want = false; return true; }
  fly(id, n) { const [S, c] = this.who(id); if (!c || c.out > 0) return false; const d = n ? S.drones.find(d => d.id === n && !d.by) : S.drones.find(d => !d.by); if (!d) return false; this.leave(id); c.on = 'drone'; c.at = d.id; d.by = id; d.hp = d.hp / DRONE.hp * FLOWN.hp; return true; }
  leave(id) { const [S, c] = this.who(id); if (!c) return; if (c.on === 'gun') { const m = S.mods[c.at]; if (m?.by === id) { m.by = null; m.want = false; m.aim = null; } } if (c.on === 'drone') { const d = S.drones.find(d => d.by === id); if (d) { d.by = null; d.want = false; d.hp = Math.min(DRONE.hp, d.hp / FLOWN.hp * DRONE.hp); } } c.on = 'foot'; c.work = null; }
  aim(id, p, fire) { const [S, c] = this.who(id); if (!c || !vec(p)) return; if (c.on === 'gun') { const m = S.mods[c.at]; m.aim = p; m.want = !!fire; } else if (c.on === 'drone') { const d = S.drones.find(d => d.by === id); if (d) { d.aim = p; d.want = !!fire; } } }
  steer(id, p, v) { const [S, c] = this.who(id); if (c?.on !== 'drone' || !vec(p) || !vec(v)) return; const d = S.drones.find(d => d.by === id); if (!d) return; const far = len(p[0] - d.p[0], p[1] - d.p[1], p[2] - d.p[2]); if (far > 60) return; d.p = p.map(x => clamp(x, -260, 260)); d.v = v; }
  // Where a person stands (part number) and what they hold their tool on.
  stand(id, i, work, pos, yaw) { const [S, c] = this.who(id); if (!c || c.on !== 'foot' || !S.mods[i]) return; c.m = i; if (vec(pos)) c.pos = pos.map(r1); c.yaw = +yaw || 0; const w = work === null || work === undefined ? null : S.mods[work]; c.work = w && (w.i === i || S.mods[i].near.includes(w)) ? w.i : null; }
  mark(id, i) { const [S] = this.who(id); if (S) S.target = this.foe(S.s).mods[i] && !this.foe(S.s).mods[i].dead ? i : null; }
  drop(id) { this.leave(id); const [S, c] = this.who(id); if (c) S.crew.splice(S.crew.indexOf(c), 1); }

  // ---- a step of time
  step(dt) {
    if (this.over !== null) return; this.t += dt; const heat = this.t > SUDDEN ? 1 + (this.t - SUDDEN) / 45 : 1; if (heat > 1 && !this.sudden) { this.sudden = true; this.say('sudden'); }
    this.heat = heat; for (const S of this.sides) this.systems(S, dt); for (const S of this.sides) { this.guns(S, dt); this.fliers(S, dt); this.people(S, dt); } this.fly_(dt);
    for (const S of [...this.sides].sort((a, b) => a.dealt - b.dealt)) if (S.mods[0].dead && this.over === null) { this.over = 1 - S.s; this.say('over', this.over); }
    if (this.hold && this.t >= this.hold && this.over === null) { this.over = 0; this.say('over', 0); }
  }
  systems(S, dt) {
    let give = 0, use = 0, cap = 0, regen = 0; for (const m of S.mods) { if (m.dead) continue; const k = m.fire > 30 ? .6 : 1; give += (m.q.give || 0) * k; use += m.q.use || 0; cap += m.q.cap || 0; regen += (m.q.regen || 0) * k; } // The more of a station is lost, the harder the rest holds; and big stations bring big guns, so each hit counts for less.
    const all = S.mods.length, live = S.mods.filter(m => !m.dead).length; S.firm = this.sudden ? this.big : this.big * (.5 + .5 * live / all); S.give = give; S.use = use; S.power = use ? Math.min(1, give / use) : 1;
    S.cap = cap; S.quiet += dt; if (S.down > 0) { S.down -= dt; if (S.down <= 0 && cap) this.say('shield', S.s, 1); } else if (S.quiet > 3.5 && !this.sudden) S.shield = Math.min(cap, S.shield + regen * S.power * dt); if (S.shield > cap) S.shield = cap; if (this.sudden) S.shield = Math.max(0, S.shield - 40 * dt);
    let bay = 0; for (const m of S.mods) { if (m.dead) continue; if (m.safe > 0) m.safe -= dt; if (this.sudden) this.hurt(m, m.max * .006 * this.heat * dt, 'fire'); if (m.dead) continue;
      if (m.fire > 0) { m.fire = Math.min(100, m.fire + 7 * dt); this.hurt(m, m.fire * .062 * dt, 'fire'); if (m.dead) continue; if (m.fire > 45) for (const n of m.near) if (!n.dead && !n.fire && n.t !== 'armor' && this.r() < .035 * dt) { n.fire = 12; this.say('fire', S.s, n.i); } }
      if (m.q.mend) bay += m.q.mend * S.power * (m.fire > 30 ? .5 : 1);
      if (m.q.drones && m.mine < m.q.drones && (m.again += dt * S.power) > DRONE.again) { m.again = 0; this.drone(S, m, S.drones.some(d => d.home === m.i && d.guard) ? 0 : 2); } }
    // The robots: fires first, then what is worst off.
    if (bay) { const f = S.mods.filter(m => !m.dead && m.fire > 0).sort((a, b) => b.fire - a.fire)[0]; if (f) { f.fire = Math.max(0, f.fire - bay * 1.5 * dt); } else { const w = S.mods.filter(m => !m.dead && m.hp < m.max).sort((a, b) => a.hp / a.max - b.hp / b.max)[0]; if (w) w.hp = Math.min(w.max, w.hp + bay / this.heat ** 2 * dt); } }
  }
  // Which part of the enemy a gun without a gunner shoots at.
  pick(S, m) { const F = this.foe(S.s); if (S.target !== null && !F.mods[S.target]?.dead) return F.mods[S.target]; if (m.goal && !m.goal.dead && this.r() < .8) return m.goal; const l = F.mods.filter(o => !o.dead), w = l.map(o => (o.q.gun ? 2.4 : o.t === 'core' ? 1.6 : o.q.cap || o.q.drones ? 1.8 : 1) * (1 + (o.z + 3) * .25) * (1.6 - o.hp / o.max)); let r = this.r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < l.length; i++) if ((r -= w[i]) <= 0) return m.goal = l[i]; return m.goal = l[0]; }
  guns(S, dt) {
    const F = this.foe(S.s); for (const m of S.mods) { if (!m.q.gun || m.dead) continue; const g = GUNS[m.q.gun], c = m.by && S.crew.find(c => c.id === m.by), hand = c && c.bot === null; m.cool -= dt * S.power * (c ? 1 : ALONE) * (m.fire > 30 ? .7 : 1); if (m.cool > 0) continue;
      const from = muzzle(m); let to = null, spread = g.spread;
      if (hand) { if (!m.want || !m.aim) continue; to = m.aim; spread *= .25; } else { if (c) spread *= 1.5 - c.bot;
        if (m.q.gun === 'flak') { const o = this.prey(S, from, g.range); if (!o) continue; const v = o.v, d = len(o.p[0] - from[0], o.p[1] - from[1], o.p[2] - from[2]) / g.speed; to = o.p.map((x, k) => x + v[k] * d); m.aim = o.p; }
        else { const o = this.pick(S, m); if (!o) continue; to = c && this.r() < c.bot * .45 ? weak(o) : o.c.map((x, k) => x + (this.r() - .5) * (k === 1 ? H : W) * .7); m.aim = o.c; } }
      m.cool = g.cool * (.92 + this.r() * .16); for (let i = 0; i < (g.salvo || 1); i++) this.shoot(m.q.gun, S.s, from, to, spread, m.i, c?.id, 1, i); }
  }
  // The nearest thing in the air that is not one's own.
  prey(S, p, range) { let best = null, d = range; for (const o of this.foe(S.s).drones) { const l = len(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]); if (l < d) { d = l; best = o; } } for (const o of this.shots) if (o.g === 'missile' && o.s !== S.s) { const l = len(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]) * .7; if (l < d) { d = l; best = o; } } return best; }
  shoot(g, s, from, to, spread, m, by, k = 1, i = 0) {
    const G = GUNS[g]; let v = to.map((x, j) => x - from[j]), l = len(...v) || 1; v = v.map(x => x / l + (this.r() - .5) * 2 * spread); l = len(...v); const sp = g === 'missile' ? 30 : G.speed; v = v.map(x => x / l * sp); if (g === 'missile') v[1] += i ? -12 : 14;
    const o = { id: this.n++, g, s, p: [...from], v, life: g === 'missile' ? 9 : 420 / G.speed, k, by, hp: G.hp || 0, to: g === 'missile' ? [...to] : null, hit: new Set() }; this.shots.push(o); this.say('shot', o.id, g, s, m ?? -1, by || 0, ...from.map(r1), ...v.map(r1), ...(o.to ? o.to.map(r1) : [])); }
  fly_(dt) {
    for (const o of this.shots) { const G = GUNS[o.g], F = this.foe(o.s); o.life -= dt;
      if (o.to) { const d = o.to.map((x, k) => x - o.p[k]), l = len(...d) || 1, sp = Math.min(G.speed, len(...o.v) + 26 * dt), k = Math.min(1, dt * 1.9); o.v = o.v.map((v, j) => v + (d[j] / l * sp - v) * k); if (l < 4) o.life = 0; }
      const a = o.p, b = a.map((x, k) => x + o.v[k] * dt); o.p = b;
      if (o.g === 'flak' || o.g === 'bolt') { const near = o.g === 'flak' ? G.near : 1.9; for (const d of F.drones) if (close(a, b, d.p) < near) { this.sting(F, d, G.dmg * o.k, o); o.life = -1; break; } if (o.life > 0 && o.g === 'flak') for (const q of this.shots) if (q.g === 'missile' && q.s !== o.s && q.life > 0 && close(a, b, q.p) < near) { q.hp -= G.dmg; o.life = -1; if (q.hp <= 0) { q.life = -1; this.say('pop', q.id, ...q.p.map(r1)); } break; } if (o.life < 0) { this.say('hit', o.id, ...b.map(r1), 0, -1); continue; } }
      const E = F; // Shields: a hull of light around the station. What was fired inside it goes on.
      if (E.shield > 0 && o.in !== false) { const e = (p) => len((p[0] - E.mid[0]) / E.rad[0], (p[1] - E.mid[1]) / E.rad[1], (p[2] - E.mid[2]) / E.rad[2]); if (o.in === undefined) o.in = e(a) > 1; if (o.in) { let u = 1; if (e(b) < 1 || (u = enters(a, b, E)) < 1) { const n = Math.max(1, Math.ceil(len(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2)); for (let i = 1; i <= n; i++) { const q = a.map((x, k) => x + (b[k] - x) * i / n); if (e(q) < 1) { const dm = G.dmg * o.k * G.shield * this.heat; E.shield -= dm; E.quiet = 0; this.sides[o.s].dealt += dm; o.life = -1; this.say('hit', o.id, ...q.map(r1), 1, -1); if (E.shield <= 0) { E.shield = 0; E.down = 9; this.say('shield', E.s, 0); } break; } } if (o.life < 0) continue; } } } else if (o.in === undefined) o.in = false;
      for (;;) { const h = this.ray(E, a, b, o.hit); if (!h) break; const p = h.p; this.struck(o, G, h.m, p); if (G.through && !o.hit.size && !G.area) { o.hit.add(h.m.i); o.k *= G.through; continue; } o.life = -1; break; }
      if (o.life <= 0 && o.life > -1 && o.g === 'missile') this.say('pop', o.id, ...b.map(r1)); }
    this.shots = this.shots.filter(o => o.life > 0);
  }
  // The first living part on the way from a to b.
  ray(S, a, b, skip) { let best = null, u = 1.0001; for (const m of S.mods) { if (m.dead || skip?.has(m.i)) continue; const h = box(a, b, m.c); if (h !== null && h < u) { u = h; best = m; } } return best && { m: best, p: a.map((x, k) => x + (b[k] - x) * u), u }; }
  struck(o, G, m, p) {
    const S = this.sides[o.s], hit = (m, k) => { const raw = G.dmg * o.k * k * this.heat, d = Math.max(raw / 7, raw - m.rig * (raw < 30 ? 1 : 2.2)); S.dealt += Math.min(d, m.hp); const was = m.dead; this.hurt(m, d, o.g, o.by); if (!m.dead && m.t !== 'armor' && this.r() < G.fire * k) { if (!m.fire) this.say('fire', m.s, m.i); m.fire = Math.max(m.fire, 22); } for (const c of this.sides[m.s].crew) if (c.m === m.i && c.on === 'foot' && c.out <= 0 && !was) this.wound(this.sides[m.s], c, d * .16); };
    const w = weak(m), sure = !G.area && len(w[0] - p[0], w[1] - p[1], w[2] - p[2]) < WEAK && o.by; this.say('hit', o.id, ...p.map(r1), sure ? 3 : 2, m.i); if (sure) { const [, c] = this.who(o.by); if (c) c.sure = (c.sure || 0) + 1; } if (G.area) { for (const n of this.sides[m.s].mods) if (n !== m && !n.dead) { const l = len(n.c[0] - p[0], n.c[1] - p[1], n.c[2] - p[2]); if (l < G.area) hit(n, .55); } } hit(m, sure ? 2 : 1);
  }
  hurt(m, d, why, by) { if (m.dead || m.safe > 0) return; if (why !== 'fire') d *= this.sides[m.s].firm; m.hp -= d; if (m.t === 'core' && !m.stood && m.hp < m.max * .3) { m.stood = true; m.hp = m.max * .3; m.safe = 15; m.fire = 0; this.say('stand', m.s); return; } if (m.hp > 0) return; this.lose(m, by); const S = this.sides[m.s], k = joined(S.d, i => !S.mods[i].dead); if (S.mods[0].dead) return; for (const n of S.mods) if (!n.dead && !k.has(n.i)) { n.cut = true; this.lose(n, by); } }
  lose(m, by) { m.dead = true; m.hp = 0; m.fire = 0; m.weld = 0; const S = this.sides[m.s]; this.say('lost', m.s, m.i, m.cut ? 1 : 0); if (m.by) { const id = m.by; this.leave(id); this.say('out', id); } const [, k] = this.who(by); if (k) k.kills++;
    for (const d of S.drones) if (d.home === m.i) d.home = -1; m.mine = 0; for (const c of S.crew) if (c.m === m.i && c.out <= 0) this.wound(S, c, 60);
    if (this.sides[1 - m.s].target === m.i) this.sides[1 - m.s].target = null; if (m.q.blast && !m.cut) for (const n of m.near) if (!n.dead) { if (n.t !== 'armor' && this.r() < .5) { n.fire = Math.max(n.fire, 25); } this.hurt(n, m.q.blast); } }
  wound(S, c, d) { if (c.out > 0) return; c.hp -= d; if (c.hp > 0) return; this.leave(c.id); c.hp = 0; c.out = S.mods.some(m => m.q.mend && !m.dead) ? CREW.back / 2 : CREW.back; c.work = null; c.job = null; this.say('fell', c.id); }
  sting(S, d, dmg, o) { d.hp -= dmg * (d.by ? .5 : 1); if (d.hp > 0 || d.gone) return; d.gone = true; const m = S.mods[d.home]; if (m) m.mine = Math.max(0, m.mine - 1); if (d.by) { const id = d.by; this.leave(id); this.say('out', id); } S.drones = S.drones.filter(x => x !== d); this.say('wreck', d.id, ...d.p.map(r1)); const [, k] = this.who(o?.by); if (k) k.kills++; }

  // ---- drones that fly themselves: two of three attack, one guards
  fliers(S, dt) {
    const F = this.foe(S.s), G = GUNS.bolt; for (const d of S.drones) { d.cool -= dt; if (d.by) { if (d.want && d.aim && d.cool <= 0) { d.cool = G.cool * .75; this.shoot('bolt', S.s, d.p, d.aim, .004, -1, d.by, FLOWN.dmg); } continue; }
      if ((d.think -= dt) <= 0) { d.think = 1.2 + this.r(); const foe = this.near(F.drones, d.guard ? S.mid : d.p, d.guard ? 75 : 40); d.goal = foe || (d.guard ? null : S.target !== null ? F.mods[S.target] : F.mods.filter(m => !m.dead)[this.r() * F.mods.filter(m => !m.dead).length | 0]); }
      const o = d.goal, live = o && !o.dead && !o.gone, c = live ? o.p || o.c : S.mid, R = live ? o.p ? 9 : 21 : S.rad[0] + 12; d.a += dt * (live ? .9 : .5) * (d.id % 2 ? 1 : -1); const w = [c[0] + Math.cos(d.a) * R, c[1] + Math.sin(d.a * .7 + d.id) * R * .5 + (o?.c ? 4 : 0), c[2] + Math.sin(d.a) * R], q = w.map((x, k) => x - d.p[k]), l = len(...q) || 1, sp = Math.min(DRONE.speed, l * 1.6); d.v = d.v.map((v, k) => v + (q[k] / l * sp - v) * Math.min(1, dt * 2.2)); d.p = d.p.map((x, k) => x + d.v[k] * dt);
      if (live && d.cool <= 0 && len(c[0] - d.p[0], c[1] - d.p[1], c[2] - d.p[2]) < 48) { d.cool = G.cool * (o.p ? 2.4 : 3.1); this.shoot('bolt', S.s, d.p, o.p ? c.map((x, k) => x + o.v[k] * .12) : c.map((x, k) => x + (this.r() - .5) * 4), G.spread, -1, null, 1); } }
  }
  near(list, p, r) { let b = null; for (const o of list) { const l = len(o.p[0] - p[0], o.p[1] - p[1], o.p[2] - p[2]); if (l < r) { r = l; b = o; } } return b; }

  // ---- the people in the station
  people(S, dt) {
    for (const c of S.crew) { if (c.out > 0) { if ((c.out -= dt) <= 0) { c.out = 0; c.hp = CREW.hp; const med = S.mods.find(m => m.q.mend && !m.dead && S.walk.has(m.i)); c.m = med ? med.i : 0; this.say('back', c.id, c.m); } continue; }
      const here = S.mods[c.m]; if (c.on === 'foot') { if (here.fire > 25) this.wound(S, c, here.fire * .075 * dt * (c.work === here.i ? .55 : 1)); else c.hp = Math.min(CREW.hp, c.hp + (here.q.mend ? 22 : 3.5) * dt); } else c.hp = Math.min(CREW.hp, c.hp + 2 * dt); if (c.out > 0) continue;
      if (c.bot !== null) this.robot(S, c, dt); if (c.on === 'foot' && c.work !== null) this.tool(S, c, S.mods[c.work], dt * (c.bot === null ? 1 : .55 + .4 * c.bot)); }
  }
  tool(S, c, m, dt) { if (m.dead) { if (m.cut || !m.near.some(n => !n.dead)) { if (!m.near.some(n => !n.dead)) return; } m.weld += dt / 11 / this.heat; if (m.weld >= 1) { m.dead = false; m.cut = false; m.hp = m.max * .4; m.fire = 0; m.weld = 0; m.cool = 2; m.again = 0; this.say('mended', S.s, m.i); } return; }
    if (m.fire > 0) { const b = m.fire; m.fire = Math.max(0, m.fire - CREW.douse * dt); if (b && !m.fire) { c.doused++; this.say('doused', S.s, m.i); } return; } if (m.hp < m.max) { const n = Math.min(m.max - m.hp, CREW.mend / this.heat ** 2 * dt); m.hp += n; c.mended += n; } }
  // A computer's crew: puts out fires, mends, and otherwise sits at the best gun.
  robot(S, c, dt) {
    if ((c.wait -= dt) > 0) return; const go = i => { const n = this.way(S, c.m, i); return n; }; if (c.path?.length) { c.m = c.path.shift(); c.wait = CREW.step; return; }
    const hurt = S.mods.filter(m => (S.walk.has(m.i) || m.near.some(n => S.walk.has(n.i))) && (!m.dead ? m.fire > 0 || m.hp < m.max * (.5 + .25 * c.bot) : !m.cut && m.q.gun && c.bot > .5 && m.near.some(n => !n.dead)) && !S.crew.some(o => o !== c && o.job === m.i)).map(m => ({ m, v: m.dead ? .5 : (m.fire > 0 ? 2 + m.fire / 40 : 0) + (1 - m.hp / m.max) * 2 + (m.t === 'core' ? 1.6 : m.q.gun || m.t === 'reactor' ? .5 : 0) })).sort((a, b) => b.v - a.v)[0];
    const job = hurt && (hurt.v > .95 || hurt.m.i === c.job) ? hurt.m : null;
    if (job) { if (c.on !== 'foot') this.leave(c.id); const near = i => i === job.i || S.mods[i].near.includes(job); c.job = job.i; if (near(c.m) && (job.dead || !PARTS[job.t].room || c.m === job.i || !S.walk.has(job.i))) { c.work = job.i; c.wait = .4; return; } c.work = null; const p = this.way(S, c.m, job.i); if (p) { c.path = p; c.wait = .3 + (1 - c.bot) * 2.2; return; } }
    c.job = null; c.work = null; if (c.on === 'gun' && !S.mods[c.at].dead) { c.wait = .8 + (1 - c.bot) * 2; return; }
    const g = S.mods.filter(m => m.q.gun && m.q.gun !== 'flak' && !m.dead && !m.by && S.walk.has(m.i)).sort((a, b) => b.q.cost - a.q.cost)[0]; if (g) { if (g.i === c.m) { this.man(c.id, g.i); c.wait = 2; } else { const p = this.way(S, c.m, g.i); if (p) c.path = p; } } c.wait = Math.max(c.wait, .5 + (1 - c.bot) * 2);
  }
  // Rooms to pass through, one after the other; to a part without a room: up to its neighbour. Wrecks can be crossed.
  way(S, a, b) { const from = new Map([[a, -1]]), q = [a]; while (q.length) { const i = q.shift(), m = S.mods[i]; if (i === b || !S.mods[b].q.room && m.near.includes(S.mods[b])) { const p = []; for (let k = i; k !== a; k = from.get(k)) p.unshift(k); return p; } for (const n of m.near) if (n.q.room && !from.has(n.i)) { from.set(n.i, i); q.push(n.i); } } return null; }

  // ---- over the network: the state in few bytes, and back
  pack() { return { t: r1(this.t), S: this.sides.map(S => [Math.round(S.shield), Math.round(S.cap), Math.round(S.power * 100), S.target, S.mods.map(m => [Math.ceil(m.hp), Math.round(m.fire), m.dead ? 1 : 0, Math.round(m.weld * 100), m.by || 0, Math.max(0, Math.round(m.cool * 100)), m.aim ? m.aim.map(r1) : 0, m.safe > 0 ? 1 : 0]), S.drones.map(d => [d.id, ...d.p.map(r1), ...d.v.map(r1), Math.ceil(d.hp), d.by || 0]), S.crew.map(c => [c.id, Math.ceil(c.hp), c.on, c.at, c.m, r1(c.out), c.kills, Math.round(c.mended), c.doused, c.name, c.bot === null ? 0 : 1, c.work, c.sure, c.pos || 0, r1(c.yaw || 0)]), Math.round(S.dealt)]) }; }
  take(o) { if (!o || !Array.isArray(o.S) || o.S.length !== 2) return; this.t = +o.t || 0; this.sudden = this.t > SUDDEN; o.S.forEach((a, s) => { const S = this.sides[s]; [S.shield, S.cap, S.power, S.target] = a; S.power /= 100; a[4].forEach((q, i) => { const m = S.mods[i]; if (!m) return; [m.hp, m.fire] = q; m.dead = !!q[2]; m.weld = q[3] / 100; m.by = q[4] || null; m.cool = q[5] / 100; m.aim = vec(q[6]) ? q[6] : null; m.safe = q[7]; });
      const was = new Map(S.drones.map(d => [d.id, d])); S.drones = a[5].map(q => { const d = was.get(q[0]) || { id: q[0], s }; d.p = q.slice(1, 4); d.v = q.slice(4, 7); d.hp = q[7]; d.by = q[8] || null; return d; }); const old = new Map(S.crew.map(c => [c.id, c])); S.crew = a[6].map(q => Object.assign(old.get(q[0]) || {}, { id: q[0], hp: q[1], on: q[2], at: q[3], m: q[4], out: q[5], kills: q[6], mended: q[7], doused: q[8], name: q[9], bot: q[10] ? 1 : null, work: q[11], sure: q[12], pos: vec(q[13]) ? q[13] : null, yaw: q[14] })); S.dealt = a[7]; }); }
}
const r1 = x => Math.round(x * 10) / 10, vec = p => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
// How near the way from a to b comes to p.
function close(a, b, p) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1, u = clamp(((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l, 0, 1); return len(a[0] + d[0] * u - p[0], a[1] + d[1] * u - p[1], a[2] + d[2] * u - p[2]); }
// Where the way enters the shield (0..1), 1: not at all.
function enters(a, b, E) { const s = (p, k) => (p[k] - E.mid[k]) / E.rad[k], A = [0, 1, 2].map(k => s(a, k)), D = [0, 1, 2].map(k => s(b, k) - A[k]), q = D[0] ** 2 + D[1] ** 2 + D[2] ** 2, h = A[0] * D[0] + A[1] * D[1] + A[2] * D[2], c = A[0] ** 2 + A[1] ** 2 + A[2] ** 2 - 1, w = h * h - q * c; if (w < 0 || !q) return 1; const u = (-h - Math.sqrt(w)) / q; return u > 0 && u < 1 ? u : 1; }
// Way a → b against the box of a cell about c: 0..1 or null.
export function box(a, b, c) { let t0 = 0, t1 = 1; for (let k = 0; k < 3; k++) { const h = (k === 1 ? H : W) / 2, d = b[k] - a[k], lo = c[k] - h - a[k], hi = c[k] + h - a[k]; if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) return null; continue; } let u = lo / d, v = hi / d; if (u > v) [u, v] = [v, u]; if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return null; } return t0; }
