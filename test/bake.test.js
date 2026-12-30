import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3, BoxGeometry, Matrix4 } from 'three';
import { bakeRoom, solidData, solidsOf } from '../src/station/bake.js';
import { BakeCrew } from '../src/station/bake-crew.js';
import { Solids } from '../src/station/body.js';
import { Bin, Row } from '../src/station/kit.js';
const V = (...a) => new Vector3(...a), all = it => { let r; do r = it.next(); while (!r.done); return r.value; };
const room = () => { const b = new Bin(true); for (let i = 0; i < 6; i++) b.put(new BoxGeometry(1, 1, 1, 3, 3, 3), new Matrix4().makeTranslation(i * 1.5, 11, 0), 0x9caab5, i === 2 ? 1 : 0); return { p: b.p.take(), n: b.n.take(), c: b.c.take(), k: b.k.take(), rich: true }; };
const idle = async c => { for (let i = 0; i < 400 && c.busy; i++) await new Promise(r => setTimeout(r, 5)); };
const lamps = [{ x: 2, y: 13, z: 1, r: 1, g: .9, b: .8, k: 1, far: 6 }];
test('a row of numbers grows and keeps its order', () => { const r = new Row(); for (let i = 0; i < 9000; i++) r.push(i, i + .5, -i); assert.equal(r.length, 27000); const a = r.take(); assert.equal(a.length, 27000); assert.equal(a[26997], 8999); assert.equal(a[26999], -8999); });
test('the solid things survive the way to a worker', () => {
  const S = new Solids(); S.box(V(1, 11, 0), new Quaternion().setFromAxisAngle(V(0, 1, 0), .7), .5, .3, 1.2); S.post(V(3, 11, 1), .4, 1); S.add({ c: V(9, 9, 9), reach: 1, dist: () => 9, data: () => null });
  const T = solidsOf(JSON.parse(JSON.stringify(solidData(S)))); assert.equal(T.list.length, 2); for (let i = 0; i < 200; i++) { const p = [Math.random() * 5, 9 + Math.random() * 4, Math.random() * 4 - 2]; for (const k of [0, 1]) assert.ok(Math.abs(S.list[k].dist(...p) - T.list[k].dist(...p)) < 1e-9); }
});
test('light: brighter towards the lamp, whole where it glows, and every corner of the same place alike', () => {
  const r = room(), o = all(bakeRoom(r, lamps, new Solids())), n = r.p.length / 3; assert.equal(o.lit.length, n * 4); assert.equal(o.normal.length, n * 4); assert.ok(o.edge); assert.ok(o.ball[3] > 4 && o.ball[3] < 6);
  const seen = new Map(); let up = 0, down = 0; for (let i = 0; i < n; i++) { const j = i * 3, key = [r.p[j], r.p[j + 1], r.p[j + 2], r.n[j], r.n[j + 1], r.n[j + 2]].map(x => x.toFixed(3)).join(); if (seen.has(key)) assert.equal(o.lit[i * 4], seen.get(key)); else seen.set(key, o.lit[i * 4]); if (r.k[i * 4] > .3) assert.equal(o.lit[i * 4], 15360); else if (r.n[j + 1] > .9) up = Math.max(up, o.lit[i * 4]); else if (r.n[j + 1] < -.9) down = Math.max(down, o.lit[i * 4]); } assert.ok(up > down);
});
test('the crew shares the rooms out, the biggest first; a broken worker leaves the rest to others', async () => {
  const mk = bad => () => { const w = { postMessage(m) { if (!m.room) return; w.first ??= m.id; setTimeout(() => bad ? w.onerror() : w.onmessage({ data: { id: m.id, out: m.id } })); }, terminate() { } }; made.push(w); return w; }; let made = [];
  const jobs = [1, 5, 3, 2, 4].map(i => ({ id: 'r' + i, room: { p: new Float32Array(i * 9) } })), got = [], c = new BakeCrew(jobs, {}, id => got.push(id), { make: mk(false), count: 2 }); assert.ok(c.busy); assert.deepEqual(made.map(w => w.first), ['r5', 'r4']); await idle(c); assert.ok(!c.busy); assert.equal(got.length, 5);
  made = []; const d = new BakeCrew(jobs, {}, () => assert.fail(), { make: mk(true), count: 2 }); await idle(d); assert.ok(!d.busy); assert.ok(!new BakeCrew(jobs, {}, () => { }, { make() { throw Error('no'); }, count: 2 }).busy);
});
