// Afloat through every opening between the rooms of the ready stations: up and down, upright, head first and lying across.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Hull } from '../src/home/hull.js';
import { Person } from '../src/home/person.js';
import { PRESETS } from '../src/home/presets.js';
import { W, H, isRoom, at } from '../src/home/site.js';
const K = { f: 0, r: 0, u: 0, roll: 0, run: false };
function fly(h, from, yaw, pitch, keys, there) { const p = new Person(); p.turn(yaw, 0); p.p.set(...from); if (pitch) { p.body.setFromAxisAngle({ x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) }, pitch).multiply(p.q.clone()); p.q.copy(p.body); } for (let i = 0; i < 540; i++) { p.inside(h, null, { ...K, ...keys }, 1 / 60); if (there(p.p)) return null; } return p.p.toArray().map(v => +v.toFixed(2)).join(' '); }
test('nobody gets stuck in an opening between two decks', () => {
  for (const P of PRESETS) { const s = P.plan, h = new Hull(s); for (const r of s.rooms) { const q = at(s, r[1], r[2] + 1, r[3]); if (!q || !isRoom(r[0]) || !isRoom(q[0])) continue; const [x, y, z] = [r[1] * W, r[2] * H, r[3] * W];
    for (const up of [1, -1]) for (const [a, c] of [[0, 0], [0, -.5], [.5, .5]]) for (const yaw of [0, 2.6]) for (const across of [0, 1]) {
      const stuck = fly(h, [x + a, y + (up > 0 ? -.6 : H - .2), z + c], yaw, across ? up * Math.PI / 2 : 0, across ? { f: 1 } : { u: up }, p => up > 0 ? p.y - y > H - .9 : p.y - y < .3); assert.equal(stuck, null, `${r[0]} to ${q[0]}, ${up > 0 ? 'up' : 'down'}, from ${a} ${c}, across ${across}`); } } }
});
test('nor in a passage to the next room', () => {
  for (const P of PRESETS) { const s = P.plan, h = new Hull(s); for (const r of s.rooms) for (const [i, k] of [[1, 0], [0, 1]]) { const q = at(s, r[1] + i, r[2], r[3] + k); if (!q || !isRoom(r[0]) || !isRoom(q[0])) continue; const m = [r[1] * W + i * W / 2, r[2] * H - .5, r[3] * W + k * W / 2];
    for (const d of [1, -1]) for (const o of [0, .5, -.5]) { const from = [m[0] - i * d * 2.6 + k * o, m[1], m[2] - k * d * 2.6 + i * o], yaw = Math.atan2(-i * d, -k * d), stuck = fly(h, from, yaw, 0, { f: 1 }, p => ((p.x - m[0]) * i + (p.z - m[2]) * k) * d > 2.4); assert.equal(stuck, null, `${r[0]} to ${q[0]}, off by ${o}`); } } }
});
