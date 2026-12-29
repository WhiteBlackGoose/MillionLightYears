import test from 'node:test';
import assert from 'node:assert/strict';
import { Seat, Held, SILENCE, KEYS, HELM, keyBits, cleanHeld, cleanOrder, cleanHelm, cleanWay } from '../src/helm.js';
import { Multi } from '../src/multi.js';
import { worldFor } from '../src/net.js';
import { CAPS } from '../src/station/plan.js';

const star = { id: 'h|s1', x: 1, y: 2, z: 3, T: 5000 };
test('one seat: the first to buckle in keeps it until they stand up', () => {
  const s = new Seat(); assert.ok(s.claim('a')); assert.equal(s.claim('b'), false); assert.ok(s.claim('a')); s.free('b'); assert.equal(s.id, 'a'); s.free('a'); assert.equal(s.id, null); assert.ok(s.claim('b')); assert.equal(s.claim('a'), false);
});
test('a pilot who is gone or silent loses the seat', () => {
  const s = new Seat(); s.claim('b'); assert.equal(s.check(() => true), 'b'); assert.equal(s.check(id => id !== 'b'), null); assert.ok(s.claim('a'));
});
test('held keys: packed, unpacked, and let go after half a second of silence', () => {
  const h = new Held(), keys = { KeyW: true, ArrowLeft: true, KeyM: true, KeyX: false }, k = keyBits(keys); assert.ok(h.push({ k, x: 0, y: 0, s: false }, 1000));
  assert.deepEqual(h.now(1000 + SILENCE).keys, { KeyW: true, ArrowLeft: true }); assert.deepEqual(h.now(1001 + SILENCE).keys, {}); assert.deepEqual(h.now(1100).keys, {});
  h.push({ k: 0, x: .5, y: -1, s: true, d: [0, 0, -1] }, 2000); assert.deepEqual(h.now(2100).d, [0, 0, -1]); assert.equal(h.now(3000).s, false); assert.equal(h.now(3000).x, 0);
  h.push({ k: 1, x: 0, y: 0 }, 4000); h.clear(); assert.deepEqual(h.now(4000).keys, {});
});
test('held keys with anything wrong in them do not count', () => {
  const ok = { k: 1, x: 0, y: 0, s: false }; assert.ok(cleanHeld(ok)); for (const bad of [{ k: -1 }, { k: 1 << KEYS.length }, { k: 1.5 }, { k: '1' }, { x: 2 }, { y: NaN }, { s: true }, { s: true, d: [0, 0, 5] }, { s: true, d: [0, 0, 0] }]) assert.equal(cleanHeld({ ...ok, ...bad }), null, JSON.stringify(bad)); assert.equal(cleanHeld(null), null);
});
test('orders: only known ones, with arguments that make sense', () => {
  assert.deepEqual(cleanOrder({ c: 'gear', a: [81] }), ['gear', [81]]); assert.deepEqual(cleanOrder({ c: 'land' }), ['land', []]); assert.deepEqual(cleanOrder({ c: 'land', a: ['x'] }), ['land', []]); assert.deepEqual(cleanOrder({ c: 'auto', a: [null] }), ['auto', [null]]);
  assert.deepEqual(cleanOrder({ c: 'site', a: ['Rock', [0, 1, 0]] }), ['site', ['Rock', [0, 1, 0]]]); assert.equal(cleanOrder({ c: 'way', a: [{ b: 'Rock' }, 1] })[1][1], true);
  for (const bad of [{ c: 'gear', a: [82] }, { c: 'gear', a: [-1] }, { c: 'gear', a: ['3'] }, { c: 'gear' }, { c: 'shift', a: [5] }, { c: 'steer', a: [[0, 0, 0]] }, { c: 'steer', a: [[1, NaN, 0]] }, { c: 'site', a: ['Rock', [3, 0, 0]] }, { c: 'way', a: [null] }, { c: 'auto', a: [{ g: 'x' }] }, { c: 'constructor' }, { c: '__proto__' }, { c: 'admin' }, { c: 5 }, null]) assert.equal(cleanOrder(bad), null, JSON.stringify(bad));
});
test('waypoints carry no markup and no strange stars', () => {
  assert.deepEqual(cleanWay({ b: 'Rock', evil: 1 }), { b: 'Rock' }); const w = cleanWay({ g: 'g1', gal: false, s: star, name: '<b>Sun' }); assert.equal(w.name, 'bSun'); assert.equal(w.s.id, star.id);
  for (const bad of [{ b: 5 }, { g: 'g1', s: { ...star, x: Infinity } }, { g: 'g1', s: { x: 1, y: 1, z: 1 } }, { b: 'x'.repeat(5000) }, 'Rock']) assert.equal(cleanWay(bad), undefined, JSON.stringify(bad)?.slice(0, 60)); assert.equal(cleanWay(null), null);
});
test('the instruments', () => {
  const h = { o: 'a', n: -1, h: .4, f: HELM.coast | HELM.site, y: null }; assert.deepEqual(cleanHelm(h), h); for (const bad of [{ n: 90 }, { n: 1.5 }, { h: 3 }, { o: 5 }, { f: 'x' }]) assert.equal(cleanHelm({ ...h, ...bad }), null, JSON.stringify(bad));
});
test('somebody new stands next to the capsule, nobody starts in it', () => {
  const at = worldFor({ at: { state: 'fly' } }, null, undefined).at.aboard, d = Math.hypot(...at.p.map((v, i) => v - CAPS.getComponent(i))); assert.equal(at.buck, false); assert.ok(d > 1 && d < 3.4, 'close enough to buckle in: ' + d); assert.deepEqual(worldFor({ at: { state: 'fly' } }, null, { t: 1, k: 'out' }).at.aboard, at);
});

// The host's side with a line made of paper.
function hosting() {
  globalThis.document ??= { getElementById: () => null, body: { classList: { toggle() { } } } }; globalThis.localStorage ??= { getItem: () => null, setItem() { }, removeItem() { } }; globalThis.sessionStorage ??= globalThis.localStorage;
  const did = [], sent = [], subs = {}, m = new Multi({ toast() { }, tick() { }, battle() { }, helm: () => ({ n: -1, h: 0, f: 0, y: null }), obey: (c, a) => did.push([c, ...a]) }), now = performance.now();
  m.net = { id: 'host1', host: 'host1', peers: new Map(['bo', 'cy'].map(id => [id, { id, name: id, track: { at: now } }])), on: (t, f) => { subs[t] = f; }, send: (t, d, to) => { sent.push([t, d, to]); return true; } }; m.host = m.on = m.live = true; m.wire(); return { m, did, sent, say: (from, t, d = {}) => subs[t](d, from) };
}
test('the host obeys the pilot, and only the pilot', () => {
  const { m, did, sent, say } = hosting(); assert.ok(m.seat(true)); assert.equal(m.pilot, 'host1'); assert.equal(m.passenger, false);
  say('bo', 'claim'); assert.equal(m.pilot, 'host1'); say('bo', 'order', { c: 'gear', a: [3] }); assert.equal(did.length, 0);
  assert.ok(m.seat(false)); assert.equal(m.pilot, null); say('bo', 'claim'); assert.equal(m.pilot, 'bo'); assert.ok(m.passenger && m.remote); assert.equal(m.seat(true), false); // the host has to stand
  assert.equal(sent.filter(s => s[0] === 'helm').at(-1)[1].o, 'bo'); say('bo', 'order', { c: 'gear', a: [3] }); say('cy', 'order', { c: 'gear', a: [9] }); say('bo', 'order', { c: 'gear', a: [900] }); assert.deepEqual(did, [['gear', 3]]);
  say('cy', 'held', { k: 1, x: 0, y: 0 }); assert.deepEqual(m.held.now(performance.now()).keys, {}); say('bo', 'held', { k: 1, x: 0, y: 0 }); assert.deepEqual(m.held.now(performance.now()).keys, { KeyW: true });
  say('bo', 'free'); assert.equal(m.pilot, null); assert.deepEqual(m.held.now(performance.now()).keys, {}); say('cy', 'claim'); say('bo', 'free'); assert.equal(m.pilot, 'cy');
});
test('a guest pilot who falls silent or leaves makes the seat free', () => {
  const { m, say } = hosting(); say('bo', 'claim'); m.seat(false); assert.equal(m.pilot, 'bo'); m.peers.get('bo').heard = m.peers.get('bo').track.at = performance.now() - 5000; m.seat(false); assert.equal(m.pilot, null);
  say('cy', 'claim'); m.seat(false); assert.equal(m.pilot, 'cy'); m.net.peers.delete('cy'); m.seat(false); assert.equal(m.pilot, null); assert.ok(m.seat(true));
});
test('the host\'s own page standing still costs nobody the seat', () => {
  const { m, say } = hosting(); say('bo', 'claim'); m.seat(false); const p = m.peers.get('bo'); p.heard = p.track.at = performance.now() - 5000; m.seatT = performance.now() - 5000; m.seat(false); assert.equal(m.pilot, 'bo');
  m.grace = 0; m.seat(false); assert.equal(m.pilot, null); // but silence after that counts
});
