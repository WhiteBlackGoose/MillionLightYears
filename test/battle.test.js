import test from 'node:test';
import assert from 'node:assert/strict';
import { Battle, cleanEvent, cleanWork } from '../src/combat/battle.js';
import { ShipDamage } from '../src/combat/damage.js';
import { SECTIONS, middle } from '../src/combat/sections.js';
import { Vector3 as V } from 'three';
// Three games on one wire; the drones are stand-ins, the ship's wounds are real.
function table() {
  const all = [], net = id => { const subs = {}, n = { on: true, live: true, host: id === 'h', guest: id !== 'h', net: { host: 'h' }, peers: new Map([[1, 1]]), got: [],
    send(t, d, to) { const m = JSON.parse(JSON.stringify(d)); for (const o of all) if (o.id !== id && (!to || to === o.id)) { o.n.got.push(t); for (const f of o.subs[t] || []) f(m, id); } return true; } }; return { id, n, subs, wire: { on: (t, f) => (subs[t] ||= []).push(f) } }; };
  for (const id of ['h', 'a', 'b']) { const o = net(id), D = new ShipDamage({ random: () => .99 }); o.out = []; o.seen = []; o.hurt = []; o.charges = []; o.D = D; o.HOST = { on: id === 'h', level: 'hard' };
    o.bots = { share() {}, follow(v) { o.follows = v; }, take: () => o.out.splice(0), applyEvent: e => o.seen.push(e), exportState: () => ({ body: 'X', b: id === 'h' ? [{ id: 1, k: 'dart', d: 's', p: [1, 2, 3], v: [0, 0, 0], q: [0, 0, 0, 1], hp: 1, w: 0, y: 0, e: 0, u: 0 }] : [] }), importState: s => { o.foes = s.b; } };
    o.b = new Battle(o.n, { bots: o.bots, harm: { damage: D }, HOST: o.HOST, charge: z => o.charges.push(z), hurt: (...a) => o.hurt.push(a) }); o.b.wire(o.wire); all.push(o); }
  let t = 1000; return { all, h: all[0], a: all[1], b: all[2], run(n = 1) { while (n--) { t += 60; for (const o of all) { o.D.step(.06); o.b.step(t); } } } };
}
const shot = own => ({ t: 'shot', dom: 'g', b: 'X', own, k: 3, p: [1, 2, 3], v: [9, 0, 0], col: [1, 1, 1], w: .1, len: 4, life: 1 });
test('every shot reaches everybody else once; hits on drones only count with the host', () => {
  const g = table(); g.run(); g.a.out.push(shot(1), { t: 'hurt', id: 1, a: 13 }); g.run(3); assert.deepEqual(g.h.seen.map(e => e.t), ['shot', 'hurt']); assert.deepEqual(g.b.seen.map(e => e.t), ['shot']); assert.equal(g.a.seen.length, 0);
  g.h.out.push(shot(0), { t: 'dead', id: 1 }); g.run(3); assert.deepEqual(g.a.seen.map(e => e.t), ['shot', 'dead']); g.a.out.push({ t: 'dead', id: 1 }); g.run(3); assert.equal(g.h.seen.filter(e => e.t === 'dead').length, 0);
  assert.equal(g.a.foes.length, 1); assert.equal(g.a.HOST.on, true); assert.equal(g.a.follows, true); assert.equal(g.h.follows, false);
  g.b.b.charge({ k: 'rover' }); g.run(3); assert.equal(g.h.charges.length, 1); assert.equal(g.a.charges.length, 1); assert.equal(g.b.charges.length, 0);
});
test('the ship is hurt and mended the same for all, by whoever mends it', () => {
  const g = table(), id = SECTIONS[3]; g.run(); g.h.D.hit(id, 60, middle(id), new V(1, 0, 0)); g.run(3); const hp = o => o.D.w.get(id)?.hp ?? 100; for (const o of g.all) assert.ok(Math.abs(hp(o) - 40) < 1, String(hp(o)));
  for (let i = 0; i < 120 && g.h.D.any; i++) { g.a.D.work(id, .06); g.run(); assert.ok(Math.abs(hp(g.a) - hp(g.h)) < 6 && Math.abs(hp(g.b) - hp(g.h)) < 6); } g.run(3); for (const o of g.all) assert.equal(o.D.any, false);
});
test('whoever is hit is told, nobody else; rubbish is dropped', () => {
  const g = table(); g.run(); g.h.b.ouch('b', 3, new V(1, 0, 0), 'suit'); assert.equal(g.b.hurt.length, 1); assert.equal(g.a.hurt.length, 0); g.a.b.ouch('b', 3, new V(1, 0, 0), 'suit'); assert.equal(g.b.hurt.length, 1);
  for (const e of [null, {}, { t: 'shot' }, { ...shot(1), p: [NaN, 0, 0] }, { ...shot(1), v: 'x' }, { t: 'hurt', id: 1, a: -5 }, { t: 'hurt', id: 1, a: 1e9 }]) assert.equal(cleanEvent(e, true), null); assert.equal(cleanWork({ t: 'work', id: 'x', dt: 99 }), null);
});
