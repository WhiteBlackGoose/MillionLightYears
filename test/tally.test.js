import test from 'node:test';
import assert from 'node:assert/strict';
import { Tally, KINDS, FACE, cleanTally } from '../src/combat/tally.js';
import { ToolHand, makeTool } from '../src/extinguisher.js';
import { newSuit, stepSuit, useBelt } from '../src/suit.js';
import { ShipDamage } from '../src/combat/damage.js';
const store = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
test('downed enemies are counted by kind and are still there the next time', () => { const s = store(), t = new Tally(s); t.add('mite'); t.add('mite', 2); t.add('crab', 3); assert.equal(t.add('nonsense', 9), 0); const u = new Tally(s); assert.deepEqual([u.n.mite, u.n.crab, u.all, u.best, u.now], [2, 1, 3, 3, 0]); for (const [k] of KINDS) assert.ok(FACE[k], k); });
test('a damaged count or no storage does no harm', () => { const s = store(); s.setItem('afterlight-downed', '{"n":{"mite":-3,"crab":"x"},"best":1.5}'); assert.equal(new Tally(s).all, 0); assert.equal(new Tally(null).add('dart'), 1); assert.deepEqual([cleanTally({ n: 4 }), cleanTally({ n: -1 }), cleanTally(null), cleanTally({ n: '4' })], [4, null, null, null]); });
test('a fire on the hull can be put out from outside: near enough, looked at, from its own side', () => {
  const d = new ShipDamage(); d.applyEvent({ t: 'hit', id: 'cockpit', a: 50, at: [0, 0, 0], out: [0, 5, 0], n: [0, 1, 0] }); d.applyEvent({ t: 'fire', id: 'cockpit', f: .5 });
  const at = (p, dir) => d.nearOut(p, p, dir), v = (x, y, z) => ({ x, y, z });
  assert.equal(at(v(0, 35, 0), v(0, -1, 0)), 'cockpit'); assert.equal(at(v(0, 35, 0), v(1, 0, 0)), null); assert.equal(at(v(0, 90, 0), v(0, -1, 0)), null); assert.equal(at(v(0, -20, 0), v(0, 1, 0)), null);
  for (let i = 0; i < 60; i++) d.work('cockpit', .1); assert.equal(d.state('cockpit') === 'burning', false); assert.equal(at(v(0, 35, 0), v(0, -1, 0)), null, 'mending takes going closer'); assert.equal(at(v(0, 14, 0), v(0, -1, 0)), d.state('cockpit') === 'ok' ? null : 'cockpit');
});
test('the extinguisher comes out for work, stays for a short pause, then goes away; the torch follows it', () => {
  const h = new ToolHand(), run = (t, w) => { for (let i = 0; i < t / .02; i++) h.step(.02, w); }; run(.4, 'foam'); assert.ok(h.busy && h.kind === 'foam'); run(.3, null); assert.equal(h.on, 1); assert.equal(h.busy, false); run(.6, null); assert.equal(h.on, 0); run(.4, 'foam'); run(.8, 'weld'); assert.ok(h.busy && h.kind === 'weld');
  for (const k of ['foam', 'weld']) { const g = makeTool(k); g.update(.1, { draw: 1, heat: 1 }); let n = 0; g.group.traverse(o => { const p = o.geometry?.attributes.position; if (p) { n += p.count; assert.ok([...p.array].every(Number.isFinite)); } }); assert.ok(n > 500 && n < 60000, String(n)); assert.ok(g.muzzle.z < -.2); }
});
test('aid kit and oxygen from the belt: work once, then take time to fill up again; aboard faster', () => {
  const s = newSuit({ o2: .2 }), out = { aboard: false, breathable: false, temp: 20 }; let hp = 30; assert.equal(useBelt(s, 'kit', 100), 'full'); assert.equal(useBelt(s, 'kit', hp), 'ok'); assert.equal(useBelt(s, 'gen', hp), 'ok'); assert.equal(useBelt(s, 'gen', hp), 'full');
  for (let i = 0; i < 80; i++) hp += stepSuit(s, .1, out, hp); assert.ok(hp > 78, String(hp)); assert.ok(s.o2 > .7 && s.o2 < .8, String(s.o2)); assert.equal(useBelt(s, 'kit', hp), 'wait'); assert.equal(useBelt(s, 'gen', hp), 'wait');
  const again = newSuit(JSON.parse(JSON.stringify(s))); assert.ok(again.kit < .2, 'a reload does not refill it'); for (let i = 0; i < 1250; i++) stepSuit(s, .1, out, 100); assert.equal(s.kit, 1); assert.equal(s.gen, 1); for (let i = 0; i < 450; i++) stepSuit(again, .1, { aboard: true }, 100); assert.equal(again.kit, 1); assert.equal(again.gen, 1);
});

test('a ration from the belt fills half the stomach, once, then takes its time', () => {
  const s = newSuit({ food: .3 }); assert.equal(useBelt(s, 'ration', 100), 'ok'); assert.ok(Math.abs(s.food - .8) < 1e-9); assert.equal(useBelt(s, 'ration', 100), 'wait'); s.food = .95; assert.equal(useBelt(s, 'ration', 100), 'full');
  s.food = .5; for (let i = 0; i < 2500; i++) stepSuit(s, .1, { aboard: false, breathable: false, temp: 20 }, 100); assert.equal(s.ration, 1); assert.equal(newSuit(JSON.parse(JSON.stringify({ ration: 0 }))).ration, 0);
});
