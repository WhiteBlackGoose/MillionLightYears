import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3, BoxGeometry, Matrix4 } from 'three';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { bakeRoom } from '../src/station/bake.js';
import { BOXES, BYTES, pack, unpack } from '../src/station/lightbox.js';
import { ROOMS } from '../src/station/plan.js';
import { lined, pieceOf } from '../src/station/linings.js';
import { BakeCrew } from '../src/station/bake-crew.js';
import { Bin, Row } from '../src/station/kit.js';
const V = (...a) => new Vector3(...a), all = it => { let r; do r = it.next(); while (!r.done); return r.value; };
const room = () => { const b = new Bin(true); for (let i = 0; i < 6; i++) b.put(new BoxGeometry(1, 1, 1, 3, 3, 3), new Matrix4().makeTranslation(i * 1.5, 11, 0), 0x9caab5, i === 2 ? 1 : 0); return { p: b.p.take(), n: b.n.take(), c: b.c.take(), k: b.k.take(), rich: true }; };
const idle = async c => { for (let i = 0; i < 400 && c.busy; i++) await new Promise(r => setTimeout(r, 5)); };
test('a row of numbers grows and keeps its order', () => { const r = new Row(); for (let i = 0; i < 9000; i++) r.push(i, i + .5, -i); assert.equal(r.length, 27000); const a = r.take(); assert.equal(a.length, 27000); assert.equal(a[26997], 8999); assert.equal(a[26999], -8999); });
test('a room packed for the graphics card', () => { const r = room(), o = all(bakeRoom(r)), n = r.p.length / 3; assert.equal(o.normal.length, n * 4); assert.ok(o.edge); assert.ok(o.ball[3] > 4 && o.ball[3] < 6); assert.ok(o.kind.some((v, i) => i % 4 === 1 && v > 0)); });
test('light: what is packed comes back the same to the eye', () => {
  const blocks = new Map(BOXES.map((b, k) => { const N = b.n[0] * b.n[1] * b.n[2], light = new Float32Array(N * 3), from = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) { light[i] = 6 * (.5 + .5 * Math.sin(i * .01 + k)) ** 2; from[i] = Math.sin(i * .37); } return [b.id, { light, from }]; })), got = unpack(pack(blocks));
  for (const b of BOXES.slice(0, 6)) { const q = got.get(b.id), w = blocks.get(b.id); for (let i = 0; i < 500; i++) for (let c = 0; c < 3; c++) { assert.ok(Math.abs(q.light[i * 4 + c] / 255 - Math.sqrt(w.light[i * 3 + c] / 6)) < .012); assert.ok(Math.abs(q.from[i * 4 + c] / 127 - 1 - w.from[i * 3 + c]) < .04); } } });
test('the light that is shipped belongs to this ship and every room has some', () => { const bytes = gunzipSync(readFileSync(new URL('../src/station/ship-light.bin', import.meta.url))); assert.equal(bytes.length, BYTES, 'run node studio/light.mjs'); for (const [id, { light }] of unpack(new Uint8Array(bytes))) { let s = 0; for (let i = 1; i < light.length; i += 4) s += light[i]; assert.ok(s / light.length * 4 > 8, id); } });
test('the lining: whole pieces, in every room', () => { const L = lined(), names = new Set(); assert.equal(L.length, ROOMS.length); for (const { id, pieces } of L) { assert.ok(pieces.size, id); for (const [n, list] of pieces) { names.add(n); for (const m of list) assert.ok(m.elements.every(Number.isFinite), id); } } for (const n of names) { const g = pieceOf(n); assert.ok(g.p.length && g.p.every(Number.isFinite), n); } });
test('the crew shares the rooms out, the biggest first; a broken worker leaves the rest to others', async () => {
  const mk = bad => () => { const w = { postMessage(m) { if (!m.room) return; w.first ??= m.id; setTimeout(() => bad ? w.onerror() : w.onmessage({ data: { id: m.id, out: m.id } })); }, terminate() { } }; made.push(w); return w; }; let made = [];
  const jobs = [1, 5, 3, 2, 4].map(i => ({ id: 'r' + i, room: { p: new Float32Array(i * 9) } })), got = [], c = new BakeCrew(jobs, {}, id => got.push(id), { make: mk(false), count: 2 }); assert.ok(c.busy); assert.deepEqual(made.map(w => w.first), ['r5', 'r4']); await idle(c); assert.ok(!c.busy); assert.equal(got.length, 5);
  made = []; const d = new BakeCrew(jobs, {}, () => assert.fail(), { make: mk(true), count: 2 }); await idle(d); assert.ok(!d.busy); assert.ok(!new BakeCrew(jobs, {}, () => { }, { make() { throw Error('no'); }, count: 2 }).busy);
});
