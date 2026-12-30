import test from 'node:test';
import assert from 'node:assert/strict';
import { World, cleanWorld, cleanMine } from '../src/game/world.js';
import { GOODS, GEAR, RECIPES, SYSTEMS, PACK, TRADED } from '../src/game/goods.js';
import { MISSIONS, VOICES } from '../src/game/story.js';
import { LODE, lodesNear, lodeAt, parseId, cells } from '../src/game/ores.js';
import { ROOM } from '../src/station/plan.js';
import { sum } from '../src/game/rules.js';
const json = o => JSON.parse(JSON.stringify(o)), B = { name: 'Ash II', type: 'barren', R: 3e6 }, bodyOf = n => n === B.name ? B : null, unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
// All places round one spot, near and far.
const field = (b = B) => { const l = [], seen = new Set(); for (let k = 0; k < 60; k++) for (const o of lodesNear(b, unit([1, .2 + k * 4e-5, .1]))) if (!seen.has(o.id)) { seen.add(o.id); l.push(o); } return l; };
test('all that is named in recipes, repairs and the script exists', () => {
  for (const [id, r] of Object.entries(RECIPES)) { assert.ok(r.gear ? GEAR[id] : GOODS[id], id); for (const k in r.of) assert.ok(GOODS[k], k); assert.ok(sum(r.of) <= PACK || r.at === 'ship'); if (r.after) assert.ok(MISSIONS[r.after]); }
  for (const s of Object.values(SYSTEMS)) { assert.ok(ROOM[s.room], s.room); for (const k in s.of) assert.ok(GOODS[k]); }
  for (const l of Object.values(LODE)) for (const k in l) assert.ok(GOODS[k]?.raw, k);
  for (const m of Object.values(MISSIONS)) { for (const a of m.after) assert.ok(MISSIONS[a]); assert.ok(m.steps.length); for (const s of m.steps) { assert.ok(s.text && (s.on || s.when || s.battle || s.choice)); if (s.room) assert.ok(ROOM[s.room]); if (s.mark) assert.ok(ROOM[s.mark]); if (s.when?.fixed) assert.ok(SYSTEMS[s.when.fixed]); if (s.when?.gear) assert.ok(GEAR[s.when.gear]); } for (const [w, x] of [...m.say || [], ...m.end || [], ...m.steps.flatMap(s => s.say || [])]) { assert.ok(VOICES[w]); assert.ok(x.length > 5 && x.length < 190, x); } }
});
test('every raw good, made good and repair can be had from what the worlds give', () => {
  const can = new Set(Object.values(LODE).flatMap(l => Object.keys(l))); for (let i = 0; i < 6; i++) for (const [id, r] of Object.entries(RECIPES)) if (Object.keys(r.of).every(k => can.has(k))) can.add(id);
  for (const id in RECIPES) assert.ok(can.has(id), id); for (const s of Object.values(SYSTEMS)) for (const k in s.of) assert.ok(can.has(k), k);
});
test('the ground gives the same to everybody, everywhere enough to begin with, on small rocks too', () => {
  assert.deepEqual(field(), field()); const l = field(); assert.ok(l.length > 20); for (const o of l) { const p = parseId(o.id); assert.deepEqual(lodeAt(B, p.f, p.i, p.j), o); }
  for (const [type] of Object.entries(LODE)) { let loose = 0, vein = 0, first = 0; const b = { name: 'T ' + type, type, R: type === 'asteroid' ? 400 : 2.5e6 }; const n = type === 'asteroid' ? 1 : 12;
    for (let k = 0; k < n; k++) { const near = lodesNear(b, unit([.3 + k * .1, 1, .2 - k * .13])); loose += near.filter(o => o.loose).length / n; vein += near.filter(o => !o.loose).length / n; first += near.filter(o => o.loose && ['iron', 'copper', 'silicon'].includes(o.g)).reduce((a, o) => a + o.n, 0) / n; }
    assert.ok(vein > (type === 'asteroid' ? 3 : 5) && vein < 80, `${type}: veins ${vein}`); assert.ok(loose > 10 || type === 'asteroid', `${type}: loose ${loose}`); if (type !== 'asteroid') assert.ok(first > 9, `${type}: ${first} to begin with`); }
  assert.equal(parseId('x/9:1:1'), null); assert.equal(lodeAt(B, 0, cells(B.R), 0), null);
});
test('the first act can be played through from beginning to end, alone', () => {
  const heard = [], w = new World({ bodyOf, hear: e => heard.push(e) }); w.start('story'); assert.deepEqual(Object.keys(w.w.on), ['wake']); assert.equal(w.can('rover'), false); assert.equal(w.owns('laser'), false);
  assert.equal(w.craft('laser', false), 'goods'); w.happen({ k: 'enter', room: 'galley' }); assert.equal(w.w.on.wake.s, 0); w.happen({ k: 'enter', room: 'command' }); w.happen({ k: 'outside' }); assert.equal(w.w.on.wake.s, 2);
  const L = field(), loose = L.filter(o => o.loose), vein = L.filter(o => !o.loose); let i = 0; const need = { iron: 4, copper: 2, silicon: 2 }; for (; i < loose.length && Object.entries(need).some(([k, n]) => (w.me.pack[k] || 0) < n); i++) if (need[loose[i].g]) w.gather(loose[i], 9); assert.ok(i < loose.length, 'laser from loose pieces');
  while (w.w.on.wake?.s === 2) w.gather(loose[i++], 9);
  assert.equal(w.craft('laser', false), null); assert.ok(w.owns('laser')); assert.ok(w.w.done.wake); assert.equal(w.me.marks, 40); assert.ok(w.w.on.wheels);
  const get = (g, n) => { let have = 0; for (const o of vein) { if (have >= n) break; if (o.g !== g) continue; if (w.space < 13) w.unload(); have += w.gather(o, 99); } assert.ok(have >= n, g); w.unload(); };
  get('iron', 26); get('copper', 8); get('silicon', 10); assert.equal(w.w.on.wheels.s, 1); assert.equal(w.fix('rover'), 'goods'); for (let k = 0; k < 9; k++) assert.equal(w.craft('plate', true), null); for (let k = 0; k < 4; k++) assert.equal(w.craft('wire', true), null);
  assert.equal(w.fix('rover'), null); assert.ok(w.can('rover')); w.happen({ k: 'ride' }); assert.ok(w.w.on.fire); assert.equal(w.craft('circuit', true), null); assert.equal(w.craft('circuit', true), null); assert.equal(w.fix('bays'), null);
  for (let k = 0; k < 3; k++) w.happen({ k: 'kill', kind: 'hover' }); assert.equal(w.w.on.fire.s, 2); w.happen({ k: 'post' }); assert.ok(w.w.done.fire); assert.equal(w.me.marks, 350); assert.deepEqual(w.w.done, { wake: 1, wheels: 1, fire: 1 }); assert.ok(w.waits('trade')); assert.equal(w.buy('iron', 2), null); assert.ok(w.w.done.trade); assert.equal(w.me.marks, 342);
  assert.equal(w.can('drive'), false); get('carbon', 4); w.unload(); assert.ok(w.w.hold.titanium >= 8, 'the outpost gives what the drive needs'); for (const [k, n] of [['alloy', 4], ['cell', 1]]) for (let i = 0; i < n; i++) assert.equal(w.craft(k, true), null, k); assert.ok(w.w.hold.circuit >= 3); assert.equal(w.fix('drive'), null); w.happen({ k: 'launch' }); assert.deepEqual(Object.keys(w.w.on), ['roof']); assert.ok(w.w.done.drive);
  assert.ok(heard.filter(e => e.k === 'mission' && e.how === 'done').length === 5); const s = json(w.save()), v = new World({ bodyOf }); v.load(s.world, s.me); assert.deepEqual(json(v.save()), s);
});
test('a full pack takes no more; what is taken is gone for good; the crate keeps what one carried', () => {
  const w = new World({ bodyOf }); w.start('story'); const v = field().filter(o => !o.loose); let i = 0; while (w.space) w.gather(v[i++], 99); assert.equal(sum(w.me.pack), PACK); assert.equal(w.gather(v[i], 1), 0); assert.equal(w.left(v[0]), 0);
  assert.ok(w.drop(B.name, [1, 2, 3])); assert.equal(sum(w.me.pack), 0); const s = json(w.save()); w.load(s.world, s.me); assert.equal(w.reclaim(), PACK); assert.equal(w.me.crate, null); assert.equal(w.left(v[0]), 0);
});
// Two or more games with a slow line between them.
function together(n = 2, mode = 'story') {
  const line = [], all = []; const post = (to, m, from) => line.push([to, json(m), from]);
  for (let i = 0; i < n; i++) { const w = new World({ bodyOf, out: op => post(0, op, i), tell: (m, who) => who != null ? post(who, m, 0) : all.forEach((_, k) => k && post(k, m, 0)) }); w.guest = i > 0; all.push(w); }
  all[0].start(mode); line.length = 0; for (let i = 1; i < n; i++) { all[i].load(null, null); all[i].me = cleanMine(null, mode); post(0, { t: 'hello' }, i); }
  const run = (k = Infinity) => { while (line.length && k-- > 0) { const [to, m, from] = line.shift(); all[to].receive(m, from, from === 0); } }; run(); return { all, run, line };
}
const same = l => l.slice(1).forEach(w => { const a = json(l[0].w), b = json(w.w); assert.deepEqual(b, a); });
test('two in one world share hold, repairs and story, and cannot dig out the same piece twice', () => {
  const { all: [h, g], run } = together(); same([h, g]); assert.equal(g.mode, 'story'); g.happen({ k: 'enter', room: 'command' }); run(); h.happen({ k: 'outside' }); run(); assert.equal(g.w.on.wake.s, 2);
  const v = field().find(o => !o.loose); const a = g.gather(v, 99), b = h.gather(v, 99); run(); assert.ok(a > 0 && b > 0); assert.equal(sum(g.me.pack) + sum(h.me.pack), v.n); assert.equal(g.left(v), 0); assert.equal(g.claims.size, 0); same([h, g]);
  g.unload(); h.unload(); run(); assert.equal(h.w.hold[v.g], v.n); same([h, g]); assert.equal(sum(g.me.pack), 0); h.w.hold = { iron: 9, copper: 9, silicon: 9, plate: 9, wire: 9 }; h.change({ hold: h.w.hold }); run();
  assert.equal(g.fix('rover'), null); assert.equal(h.fix('rover'), null); run(); assert.ok(g.can('rover') && h.can('rover')); assert.equal(h.w.hold.plate, 5, 'paid once'); g.fetch('iron', 4); g.fetch('iron', 9); run(); assert.ok((g.me.pack.iron || 0) + (h.w.hold.iron || 0) === 9); same([h, g]);
});
test('the reward goes to each, what a guest builds counts, and a message lost is made good', () => {
  const { all: [h, g], run, line } = together(3); h.happen({ k: 'enter', room: 'command' }); h.happen({ k: 'outside' }); run(); for (const o of field().filter(o => o.loose).slice(0, 8)) h.gather(o, 9); run(); assert.equal(h.w.on.wake.s, 3);
  g.me.pack = { iron: 4, copper: 2, silicon: 2 }; assert.equal(g.craft('laser', false), null); run(); assert.ok(h.w.done.wake); assert.equal(g.me.marks, 40); assert.equal(h.me.marks, 40); assert.ok(g.owns('laser') && !h.owns('laser'));
  h.w.hold.ice = 3; h.change({ hold: h.w.hold }); h.w.hold.ice = 4; h.w.fixed.drive = 1; h.change({ fixed: h.w.fixed }); line.splice(0, line.length); h.w.hold.ice = 5; h.change({ hold: h.w.hold }); run(); same([h, g]);
});
test('nonsense from the net or from a damaged save does no harm, and nothing comes from nothing', () => {
  const { all: [h, g], run } = together(); const before = json(h.w);
  for (const m of [null, 5, {}, { o: 'mine' }, { o: 'mine', id: 'Ash II/0:0:0', n: -5 }, { o: 'mine', id: 'No/0:1:1', n: 3 }, { o: 'put', goods: { iron: -4, gold: 9, copper: 1.5 } }, { o: 'fetch', k: 'iron', n: 9 }, { o: 'fetch', k: '__proto__', n: 1 }, { o: 'craft', id: 'cell' }, { o: 'craft', id: 'constructor' }, { o: 'fix', sys: 'rover' }, { o: 'event', e: { k: 'done' } }, { t: 'world', done: { fire: 1 } }]) h.receive(m, 1, false); run(); assert.deepEqual({ ...json(h.w), ver: 0 }, { ...before, ver: 0 });
  for (const m of [{ t: 'whole', world: 5 }, { t: 'got', pack: { iron: 'x' } }, { t: 'mission', id: 'nope', k: 'done' }]) { g.receive(m, 0, false); } assert.equal(g.mode, 'story');
  for (const bad of [null, [], 'x', { hold: [], taken: { x: 1 }, on: { wake: { s: 99, n: -1 }, nope: {} }, done: { nope: 1 } }]) { const w = cleanWorld(bad); assert.equal(w.mode, 'free'); assert.deepEqual(w.done, {}); if (w.on.wake) assert.ok(w.on.wake.s < MISSIONS.wake.steps.length); }
  assert.deepEqual(cleanMine({ pack: { iron: 1e99 }, gear: { rocket: 1 }, marks: NaN }, 'story'), { pack: {}, marks: 0, gear: { pistol: 1 }, crate: null });
});
test('trading: what one has not, one cannot sell, and buying and selling never makes money', () => { const w = new World({ bodyOf }); w.start('story'); assert.equal(w.buy('iron'), 'locked'); w.w.done.wheels = 1; assert.equal(w.buy('iron'), 'marks'); assert.equal(w.sell('iron', 5), 'goods'); w.me.marks = 100; for (const k of TRADED) for (const n of [1, 10]) assert.ok(w.price(k, n, true) > w.price(k, n, false), k); w.buy('titanium', 2); assert.equal(w.me.marks, 72); assert.equal(w.sell('titanium', 9), null); assert.equal(w.me.marks, 79); assert.ok(!w.w.hold.titanium);
  for (const [id, r] of Object.entries(RECIPES)) if (!r.gear) { const cost = Object.entries(r.of).reduce((a, [k, n]) => a + w.price(k, n, true), 0); assert.ok(cost > w.price(id, r.n, false), 'no endless money with ' + id); } });
test('sandbox: everything is there and nothing costs; no story runs', () => { const w = new World({ bodyOf }); w.start('sandbox'); assert.ok(w.owns('pulse') && w.can('rover') && w.can('drive')); assert.deepEqual(w.w.on, {}); assert.equal(w.craft('cell', false), null); assert.equal(w.w.hold.cell, 1); });
