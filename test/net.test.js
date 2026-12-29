import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Quaternion, Vector3 } from 'three';
import { relay } from './fake-relay.mjs';
import { Net, Track, LATE, address, cleanName, cleanId, cleanOutfit, cleanMe, cleanShip, cleanPlace, remember, worldFor, trimWorld, scrub, slerp } from '../src/net.js';
import { blend } from '../src/crewmates.js';
import { Gate } from '../src/multi.js';

const near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
const me = o => ({ c: 1, k: 'in', p: [0, 1, 2], q: [0, 0, 0, 1], v: [0, 0, 0], s: 0, f: 0, ...o });
const ship = o => ({ c: 1, T: 5, y: 'h|a', r: 'Rock', turn: true, s: 'fly', p: [1, 2, 3], q: [0, 0, 0, 1], D: [0, 0, -1], ...o });

test('names: sixteen characters, no markup, nothing invisible', () => {
  assert.equal(cleanName('  Bo <b>x</b>  '), 'Bo bx/b'); assert.equal(cleanName('a'.repeat(40)).length, 16); assert.equal(cleanName('a\u202eb\u0000c\u200bd'), 'abcd');
  assert.equal([...cleanName('🚀'.repeat(20))].length, 16); assert.equal(cleanName('Jörg Ødegård'), 'Jörg Ødegård'); for (const v of [null, undefined, {}, '   ']) assert.ok(typeof cleanName(v) === 'string' && !cleanName(v).includes('<'));
});
test('ids and suits: only what there is', () => {
  assert.equal(cleanId('__proto__'), null); assert.equal(cleanId('a"b<c>d'), null); assert.equal(cleanId('c0a1b2'), 'c0a1b2');
  assert.deepEqual(cleanOutfit({ suit: 'flare', helmet: 'javascript:' }), { suit: 'flare', helmet: 'orbit' }); assert.deepEqual(cleanOutfit(null), { suit: 'horizon', helmet: 'orbit' });
});
test('addresses typed by hand', () => {
  assert.equal(address(' 192.168.1.7 '), 'http://192.168.1.7:19456/'); assert.equal(address('http://10.0.0.2:8080/'), 'http://10.0.0.2:8080/'); assert.equal(address('million-light-years.local'), 'http://million-light-years.local:19456/');
  for (const bad of ['', 'javascript:alert(1)', '300.1.1.1', '1.2.3', 'a b', 'user@host', 'x/../y', '10.0.0.1:99999', 'https://a.b']) assert.equal(address(bad), null, bad);
});
test('poses with anything wrong in them are dropped', () => {
  assert.ok(cleanMe(me())); for (const bad of [{ p: [0, NaN, 0] }, { p: [0, 0] }, { p: ['1', 0, 0] }, { p: [1e9, 0, 0] }, { q: [0, 0, 0, 0] }, { q: [1, 1, 1, 1] }, { v: null }, { k: 'x' }, { c: null }, { k: 'walk' }]) assert.equal(cleanMe(me(bad)), null, JSON.stringify(bad)); assert.equal(cleanMe(null), null);
  assert.equal(cleanMe(me({ f: 1e9 })).f, 0); assert.equal(cleanMe(me({ evil: 1 })).evil, undefined);
  assert.ok(cleanShip(ship())); for (const bad of [{ T: Infinity }, { s: 'walk' }, { s: 'landed' }, { q: [0, 0, 0, 2] }, { r: 5 }, { y: '' }]) assert.equal(cleanShip(ship(bad)), null, JSON.stringify(bad));
  const L = { body: 'Rock', ship: [1, 2, 3], orientation: [0, 0, 0, 1], clearance: 110, lift: 0 }; assert.deepEqual(cleanShip(ship({ s: 'landed', L })).L, L); assert.equal(cleanShip(ship({ s: 'landed', L: { ...L, body: 'Other' } })), null);
});
test('a save from somebody else carries no markup and no prototype', () => {
  const s = scrub(JSON.parse('{"a":"<img onerror=x>","__proto__":{"bad":1},"n":[1,null,{"b":"\\"q\\""}]}')); assert.equal(s.a, 'img onerror=x'); assert.equal(s.bad, undefined); assert.deepEqual(s.n, [1, null, { b: 'q' }]);
});
test('playback is late by a set time, even, and forgiving of a wobbly network', () => {
  const t = new Track(), P = 66; let worst = 0, sent = 0, last = null; const mail = []; let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let now = 0; now < 6000; now += 16) { while (sent <= now) { mail.push({ at: sent + 20 + rnd() * 40, s: { c: sent + 5e5, x: sent } }); sent += P; } for (const m of mail.splice(0)) m.at <= now ? t.push(m.s, now) : mail.push(m);
    const s = t.sample(now); if (now < 1500 || !s) continue; const x = s.a.x + (s.b.x - s.a.x) * s.u; if (last !== null) worst = Math.max(worst, Math.abs(x - last - 16)); last = x; assert.ok(now - x > LATE && now - x < LATE + 80, `late by ${now - x}`); }
  assert.ok(worst < 2, 'step off by ' + worst);
});
test('a sender that starts again is followed at once; old mail is not', () => {
  const t = new Track(); t.push({ c: 9e5 }, 1000); t.push({ c: 9e5 + 66 }, 1066); assert.equal(t.push({ c: 9e5 + 10 }, 1070), false); assert.ok(t.push({ c: 100 }, 5000)); assert.equal(t.list.length, 1); assert.equal(t.sample(5000).b.c, 100);
});
test('turning between two poses takes the short way', () => {
  const a = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 3), b = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -3), q = new Quaternion().fromArray(slerp(a.toArray(), b.toArray(), .5)); near(q.angleTo(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI)), 0, 1e-6);
});
test('between two bodies, or from ship to ground, nobody is drawn half way', () => {
  const a = cleanMe(me({ k: 'walk', b: 'A', p: [0, 0, 0] })), b = cleanMe(me({ k: 'walk', b: 'A', p: [2, 0, 0], c: 2 })); assert.deepEqual(blend({ a, b, u: .5 }).p, [1, 0, 0]);
  assert.equal(blend({ a: cleanMe({ c: 1, k: 'none' }), b: cleanMe({ c: 2, k: 'none' }), u: .5 }).k, 'none'); // still arriving: no place at all
  assert.deepEqual(blend({ a, b: { ...b, b: 'B' }, u: .5 }).p, [2, 0, 0]); assert.deepEqual(blend({ a: cleanMe(me()), b, u: .5 }).p, [2, 0, 0]);
});

const foot = { body: 'Rock', ship: [1, 2, 3], orientation: [0, 0, 0, 1], pos: [100.123456789, 2, 3], forward: [0, 0, 1], velocity: [0, 0, 0], yaw: .1, pitch: 0, turn: 0, vy: 0, elapsed: 3, grounded: true };
const L = { body: 'Rock', ship: [7, 8, 9], orientation: [0, 1, 0, 0], clearance: 110, lift: .2 }, save = { seed: 4, crew: { other: 1 }, at: { state: 'walk', excursion: { body: 'Rock', pos: [5, 5, 5] }, aboard: { p: [1, 1, 1] } } };
test('the host remembers where each one was, the latest word counts', () => {
  const crew = {}; assert.ok(remember(crew, 'guest1', { t: 5, k: 'walk', x: foot }, 'Bo<')); assert.equal(crew.guest1.name, 'Bo'); assert.equal(remember(crew, 'guest1', { t: 4, k: 'out' }), false); assert.equal(remember(crew, '__proto__', { t: 9, k: 'out' }), false); assert.equal(remember(crew, 'guest1', { t: 9, k: 'in', a: { p: [1, 2], q: [0, 0, 0, 1] } }), false); assert.equal(crew.guest1.k, 'walk');
  for (let i = 0; i < 40; i++) remember(crew, 'person' + i, { t: 10 + i, k: 'out' }, ''); assert.equal(Object.keys(crew).length, 32); assert.ok(crew.person39 && !crew.guest1);
});
test('a guest comes back exactly to their place, not the host\'s', () => {
  const on = worldFor(save, L, { t: 1, k: 'walk', x: foot, car: .5 }); assert.equal(on.at.state, 'walk'); assert.deepEqual(on.at.excursion.pos, foot.pos); assert.deepEqual(on.at.excursion.ship, L.ship); assert.equal(on.at.aboard, undefined); assert.equal(on.crew, undefined); assert.equal(on.at.car, .5);
  const a = { p: [1.25, -40.5, 2], q: [0, 0, 0, 1], pitch: .3, buck: false }, ab = worldFor(save, L, { t: 1, k: 'in', a }); assert.equal(ab.at.state, 'landed'); assert.deepEqual(ab.at.aboard.p, a.p); assert.deepEqual(ab.at.landing, L);
  assert.equal(save.at.state, 'walk'); // the host's own save is untouched
});
test('somebody new comes in by the airlock; so does who was on foot when the ship left', () => {
  assert.equal(worldFor(save, L, undefined).at.board, 'new'); const gone = worldFor({ ...save, at: { state: 'fly' } }, null, { t: 1, k: 'walk', x: foot }); assert.equal(gone.at.board, 'taken'); assert.equal(gone.at.state, 'fly'); assert.ok(gone.at.aboard.p); assert.equal(cleanPlace({ t: 1, k: 'walk', x: { ...foot, pos: [NaN, 0, 0] } }), null);
});
test('a huge landscape does not keep anybody out', () => {
  const big = { seed: 1, landscapes: { 'h|a|1': 'x'.repeat(900), 'h|b|1': 'y'.repeat(9000) } }; assert.deepEqual(Object.keys(trimWorld(big, 'h|a', 2000).landscapes), ['h|a|1']); assert.deepEqual(trimWorld(big, 'h|b', 2000).landscapes, {}); assert.equal(trimWorld(big, 'h|a', 1e6), big);
});
test('the ship waits for who is outside, asked twice it leaves', () => {
  const g = new Gate(); assert.ok(g.pass([], 0)); assert.equal(g.pass(['Bo'], 0), false); assert.ok(g.pass(['Bo'], 2000)); assert.ok(g.pass(['Bo'], 2500)); assert.equal(g.pass(['Bo'], 9000), false); assert.equal(g.pass(['Bo'], 20000), false);
});

test('two connections: who is here, who flies, and who may say what', { skip: typeof WebSocket === 'undefined' }, async () => {
  const server = http.createServer(), R = relay(server); await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = `ws://127.0.0.1:${server.address().port}/lan/ws`, once = (n, t) => new Promise(r => { const off = n.on(t, (d, f) => { off(); r([d, f]); }); });
  const a = new Net(url), b = new Net(url), o = cleanOutfit({ suit: 'pulse' }); let p = once(a, 'welcome'); a.start({ id: 'host1', name: 'Anna', outfit: o, host: true }); await p; assert.ok(a.isHost);
  p = Promise.all([once(b, 'welcome'), once(a, 'join')]); b.start({ id: 'guest1', name: 'Bo', outfit: o, host: false }); const [, [j]] = await p; assert.equal(j.name, 'Bo'); assert.equal(b.isHost, false); assert.equal(b.host, 'host1'); assert.equal(b.peers.get('host1').outfit.suit, 'pulse');
  for (const turn of [false, true]) { p = once(b, 'ship'); a.send('ship', ship({ turn })); assert.equal(cleanShip((await p)[0]).t, turn, 'the frame survives the way'); }
  p = once(b, 'shot'); a.send('shot', { x: 3 }); const [m, from] = await p; assert.equal(m.x, 3); assert.equal(from, 'host1');
  let fake = 0; a.on('ship', () => fake++); a.on('leave', () => fake++); b.send('ship', {}); b.raw({ t: 'leave', id: 'guest1' }); p = once(a, 'after'); b.send('after', {}, 'host1'); await p; assert.equal(fake, 0); // only the host moves the ship
  p = once(b, 'host'); a.stop(); assert.deepEqual((await p)[0], null); p = once(b, 'welcome'); R.drop('guest1'); await p; assert.ok(b.open); b.stop(); server.closeAllConnections(); await new Promise(r => { setTimeout(r, 50); server.close(); });
});
