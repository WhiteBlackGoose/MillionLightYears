import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Reader, frame, acceptKey, Conn } from '../lan/ws.mjs';
import { scanRange, broadcastOf, lanCards, isNear, ownHost } from '../lan/net.mjs';
import { Published, sha, LIST } from '../lan/site.mjs';
import { checkInfo, scan } from '../lan/find.mjs';
import { parse, question, answer } from '../lan/mdns.mjs';
import { serve } from '../lan/server.mjs';
import { openIn } from '../lan/firewall.mjs';
import { Room } from '../lan/room.mjs';

const tmp = async t => { const d = await mkdtemp(join(os.tmpdir(), 'lan-test-')); t.after(() => rm(d, { recursive: true, force: true })); return d; };
const until = async (fn, ms = 4000) => { const end = Date.now() + ms; for (;;) { const r = await fn(); if (r) return r; if (Date.now() > end) throw new Error('waited in vain: ' + fn); await new Promise(r => setTimeout(r, 10)); } };
// What a browser sends: always masked.
const masked = (op, data, { fin = true, mask = true } = {}) => { const d = Buffer.from(data), f = frame(op, d), at = f.length - d.length, m = Buffer.from([1, 2, 3, 4]); if (!fin) f[0] &= 0x7f; if (!mask) return f; f[1] |= 0x80; for (let i = 0; i < d.length; i++) f[at + i] ^= m[i & 3]; return Buffer.concat([f.subarray(0, at), m, f.subarray(at)]); };
const reading = max => { const got = [], r = new Reader({ text: s => got.push(s), ping: d => got.push(['ping', d.toString()]), pong: () => got.push('pong'), close: c => got.push(['close', c]), fail: c => got.push(['fail', c]) }, max); return [r, got]; };

// A published page that can change.
async function upstream(t, files, list = true) {
  const state = { files, list, hits: [], down: false };
  const s = http.createServer((req, res) => {
    const p = req.url.split('?')[0].slice(1) || 'index.html'; state.hits.push(p);
    if (state.down) { res.writeHead(502); return res.end(); }
    const body = p === LIST && state.list ? JSON.stringify({ files: Object.fromEntries(Object.entries(state.files).map(([k, v]) => [k, sha(v)])) }) : state.files[p];
    if (body === undefined || state.broken === p) { res.writeHead(404); return res.end(); }
    const etag = `"${sha(body).slice(0, 8)}"`; if (req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end(); }
    res.writeHead(200, { etag }); res.end(body);
  });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); t.after(() => { s.closeAllConnections(); s.close(); });
  state.url = `http://127.0.0.1:${s.address().port}/`; return state;
}
const V1 = { 'index.html': '<script src="./assets/index-AAAAAAAA.js"></script><link href="./assets/index-AAAAAAAA.css">', 'assets/index-AAAAAAAA.js': 'one;new Worker("worker-BBBBBBBB.js")', 'assets/worker-BBBBBBBB.js': 'work', 'assets/index-AAAAAAAA.css': 'x{src:url(./font-CCCCCCCC.woff2)}', 'assets/font-CCCCCCCC.woff2': 'font', 'voice/a.ogg': 'la' };
const V2 = { ...V1, 'index.html': '<script src="./assets/index-DDDDDDDD.js"></script>', 'assets/index-DDDDDDDD.js': 'two' }; delete V2['assets/index-AAAAAAAA.js'];

async function game(t, opts = {}) {
  const up = await upstream(t, opts.files ?? V1, opts.list), site = new Published(await tmp(t), { url: up.url, every: 1e6, seeds: ['voice/a.ogg', 'voice/gone.ogg'] });
  await site.start(); await site.first;
  const g = await serve({ site, port: 0, name: 'Test', discover: false, silence: opts.silence }); t.after(() => g.close());
  const url = `http://127.0.0.1:${g.port}`;
  const join = async (id, more = {}) => {
    const ws = new WebSocket(`ws://127.0.0.1:${g.port}/lan/ws`), got = []; ws.onmessage = e => got.push(JSON.parse(e.data));
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    const c = { ws, got, send: o => ws.send(typeof o === 'string' ? o : JSON.stringify(o)), next: (type, ms) => until(() => { const i = got.findIndex(m => m.t === type); return i >= 0 && got.splice(i, 1)[0]; }, ms) };
    if (id) { c.send({ t: 'hello', id, name: id, outfit: { suit: 'scout' }, host: false, ...more }); c.welcome = await c.next('welcome'); }
    t.after(() => ws.close()); return c;
  };
  return { ...g, up, url, join };
}
// Raw HTTP, so that nothing tidies up the path or the headers.
const raw = (port, text) => new Promise(done => { const s = net.connect(port, '127.0.0.1', () => s.write(text)); let r = ''; s.on('data', d => { r += d.toString('latin1'); if (/^HTTP\/1.1 101/.test(r)) s.destroy(); }); s.on('error', () => {}); s.on('close', () => done(r)); setTimeout(() => s.destroy(), 1500).unref(); });
const knock = (port, head = {}) => raw(port, `GET /lan/ws HTTP/1.1\r\n${Object.entries({ Host: `localhost:${port}`, Upgrade: 'websocket', Connection: 'Upgrade', 'Sec-WebSocket-Version': '13', 'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==', ...head }).filter(([, v]) => v !== null).map(([k, v]) => `${k}: ${v}\r\n`).join('')}\r\n`);

test('frames arrive whole, in single bytes, in fragments and several at once', () => {
  assert.equal(acceptKey('dGhlIHNhbXBsZSBub25jZQ=='), 's3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
  const long = 'ä€😀'.repeat(20000), all = Buffer.concat([masked(1, 'hi'), masked(1, 'x'.repeat(300)), masked(1, 'Hel', { fin: false }), masked(9, 'p'), masked(0, '', { fin: false }), masked(0, 'lo'), masked(1, long), masked(8, Buffer.from([3, 232]))]);
  const want = ['hi', 'x'.repeat(300), ['ping', 'p'], 'Hello', long, ['close', 1000]];
  for (const step of [all.length, 1, 7, 65536]) { const [r, got] = reading(); for (let i = 0; i < all.length; i += step) r.push(all.subarray(i, i + step)); assert.deepEqual(got, want); }
});
test('wrong frames end the connection with the right code', () => {
  const cases = [[masked(1, 'a', { mask: false }), 1002], [masked(2, 'a'), 1003], [masked(0, 'a'), 1002], [masked(3, 'a'), 1002], [masked(9, 'a', { fin: false }), 1002], [masked(9, 'a'.repeat(126)), 1002], [masked(1, Buffer.from([0xff, 0xfe])), 1007], [masked(1, 'a'.repeat(101)), 1009], [Buffer.concat([masked(1, 'a'.repeat(60), { fin: false }), masked(0, 'a'.repeat(60))]), 1009], [Buffer.concat([masked(1, 'a', { fin: false }), masked(1, 'b')]), 1002], [Buffer.from([0x81, 0xff, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0, 0]), 1009], [Buffer.from([0xc1, 0x80, 0, 0, 0, 0]), 1002]];
  for (const [bytes, code] of cases) { const [r, got] = reading(100); r.push(bytes); r.push(masked(1, 'later')); assert.deepEqual(got, [['fail', code]]); }
});
test('a full line keeps only the newest pose, and all other messages in order', () => {
  const on = {}, out = [], sock = { writableLength: 0, setNoDelay() {}, setTimeout() {}, on: (e, f) => { on[e] = f; }, write: b => out.push(b.subarray(b[1] === 126 ? 4 : 2).toString()), destroy() { this.destroyed = true; } };
  const c = new Conn(sock, { onText() {} });
  c.send('p1', 'me a'); sock.writableLength = 1e5; c.send('p2', 'me a'); c.send('q1', 'me b'); c.send('p3', 'me a'); c.send('word');
  assert.deepEqual(out, ['p1', 'word']); sock.writableLength = 0; on.drain(); assert.deepEqual(out, ['p1', 'word', 'q1', 'p3']);
  sock.writableLength = 1e8; c.send('too much'); assert.ok(sock.destroyed);
});
test('scan range: own net, at most the own /24, private only, never tunnels', () => {
  const r = scanRange('192.168.1.7', '255.255.255.0'); assert.equal(r.length, 253); assert.equal(r[0], '192.168.1.1'); assert.equal(r.at(-1), '192.168.1.254'); assert.ok(!r.includes('192.168.1.7'));
  const wide = scanRange('10.20.30.40', '255.0.0.0'); assert.equal(wide.length, 253); assert.ok(wide.every(a => a.startsWith('10.20.30.')));
  assert.deepEqual(scanRange('192.168.1.130', '255.255.255.252'), ['192.168.1.129']); assert.deepEqual(scanRange('10.0.0.0', '255.255.255.254'), ['10.0.0.1']); assert.deepEqual(scanRange('10.0.0.1', '255.255.255.255'), []);
  assert.deepEqual(scanRange('8.8.8.8', '255.255.255.0'), []); assert.deepEqual(scanRange('172.32.0.1', '255.255.255.0'), []);
  assert.equal(broadcastOf({ address: '172.16.5.4', netmask: '255.255.0.0' }), '172.16.255.255'); assert.equal(broadcastOf({ address: '192.168.1.130', netmask: '255.255.255.128' }), '192.168.1.255');
  const a = (address, mac = '02:00:00:00:00:01') => [{ address, netmask: '255.255.255.0', family: 'IPv4', internal: false, mac }];
  assert.deepEqual(lanCards({ wlo1: a('192.168.1.2'), docker0: a('172.17.0.1'), 'br-12ab': a('172.18.0.1'), tailscale0: a('10.1.1.1'), wg0: a('10.2.0.2'), foo: a('10.3.0.2', '00:00:00:00:00:00'), 'vEthernet (WSL)': a('172.20.0.1'), 'Wi-Fi': a('192.168.7.2'), eth0: a('5.5.5.5') }).map(c => c.name), ['wlo1', 'Wi-Fi']);
});
test('only near callers and own names', () => {
  const all = { eth0: [{ address: '192.168.1.2', family: 'IPv4' }, { address: '2001:db8:1:2::5', family: 'IPv6' }] };
  for (const a of ['127.0.0.1', '::1', '::ffff:192.168.1.9', 'fe80::1%eth0', 'fd00::1', '2001:db8:1:2:aaaa::1', '100.100.1.1']) assert.ok(isNear(a, all), a);
  for (const a of ['8.8.8.8', '::ffff:8.8.8.8', '2001:db8:1:3::5', undefined]) assert.ok(!isNear(a, all), a);
  for (const h of ['localhost:1', '127.0.0.1', '[::1]:19456', '192.168.1.2:19456', 'Million-Light-Years.local:19456']) assert.ok(ownHost(h, all), h);
  for (const h of ['evil.example', '192.168.1.3', 'localhost.evil.example', '', 'a b']) assert.ok(!ownHost(h, all), h);
});
test('scan asks everybody once and believes nothing', async () => {
  const asked = [], r = await scan([{ address: '192.168.77.5', netmask: '255.255.255.0' }], 1, async a => { asked.push(a); return a.endsWith('.9') ? { url: a } : null; });
  assert.equal(new Set(asked).size, 253); assert.equal(asked.length, 253); assert.deepEqual(r, [{ url: '192.168.77.9' }]);
  assert.equal(checkInfo({ app: 'else', v: 1 }, '10.0.0.1', 5), null);
  assert.deepEqual(checkInfo({ app: 'million-light-years', v: 1, name: 'a\u0000\u202eb'.padEnd(99, 'c'), players: 'x', port: 1e9, world: {}, version: 3 }, '10.0.0.1', 5), { name: 'ab' + 'c'.repeat(38), world: null, players: 0, url: 'http://10.0.0.1:5', version: null });
});
test('mDNS: question and answers', () => {
  const q = parse(question()).questions[0]; assert.deepEqual([q.name, q.type], ['million-light-years.local', 1]);
  const a = parse(answer(q, ['192.168.1.2'], false)); assert.ok(a.response); assert.deepEqual([...a.answers[0].data], [192, 168, 1, 2]);
  const l = parse(answer({ ...q, id: 77 }, ['10.0.0.1'], true)); assert.equal(l.id, 77); assert.equal(l.questions.length, 1);
  const six = parse(answer({ ...q, type: 28 }, ['10.0.0.1'], false)); assert.equal(six.answers[0].type, 47);
  const loop = Buffer.concat([question().subarray(0, 12), Buffer.from([0xc0, 12, 0, 1, 0, 1])]); assert.throws(() => parse(loop)); for (let i = 0; i < 40; i++) assert.throws(() => parse(question().subarray(0, i)));
});

test('firewall rules: open or not', () => {
  const nft = '  iifname "wg0" tcp dport { 19456 } accept\n  tcp dport { 22, 1714-1764 } accept\n udp dport { 5353, 19456 } accept', ipt = 'ip46tables -A nixos-fw -p tcp --dport 19400:19500 -j nixos-fw-accept\nip46tables -A nixos-fw -p udp --dport 53 -j nixos-fw-accept';
  assert.deepEqual([openIn(nft, 'tcp', 19456), openIn(nft, 'udp', 19456), openIn(nft, 'tcp', 1720)], [false, true, true]); assert.deepEqual([openIn(ipt, 'tcp', 19456), openIn(ipt, 'udp', 19456), openIn(ipt, 'udp', 53)], [true, false, true]);
});
test('handshake: accepted for own pages, refused for others', async t => {
  const g = await game(t), ok = await knock(g.port);
  assert.match(ok, /^HTTP\/1.1 101/); assert.match(ok, /Sec-WebSocket-Accept: s3pPLMBiTxaQ9kYGzzhZRbK\+xOo=/);
  assert.match(await knock(g.port, { Origin: `http://127.0.0.1:${g.port}` }), / 101 /);
  assert.match(await knock(g.port, { Origin: 'https://evil.example' }), / 403 /); assert.match(await knock(g.port, { Origin: 'null' }), / 403 /);
  assert.match(await knock(g.port, { Host: 'evil.example' }), / 403 /);
  assert.match(await knock(g.port, { 'Sec-WebSocket-Version': '8' }), / 426 /); assert.match(await knock(g.port, { 'Sec-WebSocket-Key': 'short' }), / 400 /); assert.match(await knock(g.port, { 'Sec-WebSocket-Key': null }), / 400 /);
});
test('relay: hello, join, to one, to all, peer, host, leave', async t => {
  const g = await game(t), a = await g.join('anna', { host: true });
  assert.equal(a.welcome.host, 'anna'); assert.deepEqual(a.welcome.peers, []); assert.equal(a.welcome.info.app, 'million-light-years');
  const b = await g.join('ben', { name: '  A name that is far too long \u0007' }), c = await g.join('cleo');
  assert.equal(b.welcome.host, 'anna'); assert.deepEqual(b.welcome.peers, [{ id: 'anna', name: 'anna', outfit: { suit: 'scout' } }]); assert.equal((await a.next('join')).name, 'A name that is f');
  a.send({ t: 'world', to: 'ben', save: { seed: 7, text: '€😀' } }); assert.deepEqual(await b.next('world'), { t: 'world', to: 'ben', save: { seed: 7, text: '€😀' }, from: 'anna' });
  b.send({ t: 'me', p: [1, 2, 3], from: 'anna' }); assert.equal((await a.next('me')).from, 'ben'); assert.equal((await c.next('me')).from, 'ben');
  assert.ok(!c.got.some(m => m.t === 'world')); assert.ok(!b.got.some(m => m.t === 'me'));
  c.send('not json'); c.send('[1]'); c.send('null'); c.send('{"t":5}'); c.send('['.repeat(200000)); c.send({ t: 'host', id: 'cleo' }); c.send({ t: 'x', to: 'nobody' }); c.send({ t: 'x', to: { a: 1 } }); c.send({ t: 'end' });
  await a.next('end'); assert.ok(!a.got.some(m => m.t === 'host' || m.t === 'x'));
  b.send({ t: 'hello', id: 'other', name: 'Benno', outfit: 1 }); assert.deepEqual(await a.next('peer'), { t: 'peer', id: 'ben', name: 'Benno', outfit: 1 });
  const i = await (await fetch(g.url + '/lan/info')).json(); assert.deepEqual([i.players, i.world, i.open, i.v, i.port], [3, '7', true, 1, g.port]);
  a.ws.close(); assert.equal((await b.next('leave')).id, 'anna'); assert.equal((await b.next('host')).id, null);
  assert.equal((await c.next('host')).id, null); b.send({ t: 'hello', host: true }); assert.equal((await c.next('host')).id, 'ben');
});
test('large messages pass, too large ones end only their sender', async t => {
  const g = await game(t), a = await g.join('a'), b = await g.join('b'), big = 'z'.repeat(3.9 * 1024 * 1024);
  a.send({ t: 'world', save: big }); assert.equal((await b.next('world')).save.length, big.length);
  const closed = new Promise(r => { a.ws.onclose = r; }); a.send('y'.repeat(4 * 1024 * 1024 + 1)); assert.equal((await closed).code, 1009); assert.equal((await b.next('leave')).id, 'a');
});
test('no hello, a bad id: refused; the same id again takes over', async t => {
  const g = await game(t), x = await g.join(); x.send({ t: 'me' }); assert.ok((await x.next('refused')).why);
  const y = await g.join(); y.send({ t: 'hello', id: '<b>' }); assert.ok((await y.next('refused')).why);
  const a = await g.join('a', { host: true }), b = await g.join('b'), again = await g.join('a', { host: true });
  assert.equal(again.welcome.host, 'a'); assert.deepEqual(again.welcome.peers.map(p => p.id), ['b']);
  await b.next('leave'); await b.next('join'); await until(() => a.ws.readyState === 3); assert.equal(g.room.people.size, 2); assert.equal(g.room.host, 'a');
});
test('host: from afar only while there is none', t => {
  const room = new Room({ info: () => ({}), isLocal: a => a === 'here' }); t.after(() => room.close());
  const person = addr => { const p = { id: null, addr, since: 0, got: [], conn: { seen: Date.now(), send: s => p.got.push(JSON.parse(s)), close() { room.left(p); }, drop() {} } }; return p; }, hi = (p, id, host) => room.message(p, JSON.stringify({ t: 'hello', id, host }));
  const a = person('far1'), b = person('far2'), c = person('here'); hi(a, 'a', true); assert.equal(room.host, 'a'); hi(b, 'b', true); assert.equal(room.host, 'a'); hi(c, 'c', true); assert.equal(room.host, 'c'); assert.deepEqual(a.got.at(-1), { t: 'host', id: 'c' });
  const thief = person('far2'); hi(thief, 'a', false); assert.equal(thief.got[0].t, 'refused'); assert.equal(room.people.get('a'), a);
});
test('who falls silent is dropped, who answers pings stays', async t => {
  const g = await game(t, { silence: 300 }), a = await g.join('a');
  const s = net.connect(g.port, '127.0.0.1'); s.on('error', () => {}); s.on('data', () => {});
  s.write(`GET /lan/ws HTTP/1.1\r\nHost: localhost\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`); s.write(masked(1, '{"t":"hello","id":"mute"}'));
  await a.next('join'); assert.equal((await a.next('leave')).id, 'mute'); await new Promise(r => setTimeout(r, 500)); assert.equal(a.ws.readyState, 1); s.destroy();
});
test('serves only the files of the game', async t => {
  const g = await game(t), get = (p, m = 'GET') => raw(g.port, `${m} ${p} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
  const r = await fetch(g.url + '/'); assert.equal(await r.text(), V1['index.html']); assert.match(r.headers.get('content-type'), /html/);
  assert.equal((await fetch(g.url + '/', { headers: { 'if-none-match': r.headers.get('etag') } })).status, 304);
  assert.match((await fetch(g.url + '/assets/index-AAAAAAAA.js?x')).headers.get('content-type'), /javascript/);
  for (const p of ['/../package.json', '/..%2f..%2fetc/passwd', '/%2e%2e/%2e%2e/etc/passwd', '//etc/passwd', '/assets/../versions.json', '/versions.json', '/blobs', '/assets', '/assets/', '/__proto__', '/constructor', '/%', '/%00', '/a\\..\\b', '/lan/x', 'http://x/etc/passwd']) assert.match(await get(p), /^HTTP\/1.1 404/, p);
  for (const m of ['POST', 'HEAD', 'PUT', 'DELETE', 'OPTIONS']) assert.match(await get('/', m), /^HTTP\/1.1 405/, m);
  assert.match(await raw(g.port, '\x00\x01junk\r\n\r\n'), /400/); assert.match(await raw(g.port, 'GET /lan/find HTTP/1.1\r\nHost: evil.example\r\nConnection: close\r\n\r\n'), /403/);
  const i = await fetch(g.url + '/lan/info'); assert.equal(i.headers.get('access-control-allow-origin'), '*');
});
test('version switch: complete or not at all, old assets stay, everybody is told', async t => {
  const g = await game(t), a = await g.join('a'), v1 = g.site.version;
  g.up.hits = []; await g.site.poll(); assert.deepEqual(g.up.hits, ['index.html']); assert.equal(g.site.version, v1);
  g.up.files = V2; g.up.broken = 'assets/index-DDDDDDDD.js'; await g.site.poll(); assert.equal(g.site.version, v1); assert.equal(await (await fetch(g.url)).text(), V1['index.html']);
  g.up.broken = null; g.up.hits = []; await g.site.poll(); const m = await a.next('update'); assert.notEqual(m.version, v1); assert.equal(m.version, g.site.version);
  assert.deepEqual(g.up.hits.sort(), ['assets/index-DDDDDDDD.js', LIST, 'index.html'].sort());
  assert.equal(await (await fetch(g.url)).text(), V2['index.html']); assert.match(await (await fetch(g.url + '/assets/index-AAAAAAAA.js')).text(), /^one/); assert.equal(await (await fetch(g.url + '/assets/index-DDDDDDDD.js')).text(), 'two');
  g.up.down = true; const again = new Published(g.site.dir, { url: g.up.url, every: 1e6 }); await again.start(); await again.first; again.close(); assert.equal(again.version, m.version);
});
test('without a list of files: follows the page, and fetches what it missed when asked', async t => {
  const g = await game(t, { list: false, files: { ...V1, 'voice/new.ogg': 'new' } }), names = Object.keys(g.site.current.files);
  for (const f of Object.keys(V1)) assert.ok(names.includes(f), f); assert.ok(!names.includes('voice/gone.ogg'));
  assert.equal(await (await fetch(g.url + '/voice/new.ogg')).text(), 'new'); g.up.down = true; assert.equal(await (await fetch(g.url + '/voice/new.ogg')).text(), 'new'); assert.equal((await fetch(g.url + '/voice/none.ogg')).status, 404);
  g.up.down = false; g.up.files = V2; await g.site.poll(); assert.equal(await (await fetch(g.url)).text(), V2['index.html']);
});
test('nothing saved and no internet: a waiting page, then the game', async t => {
  const g = await game(t, { files: {} }); assert.equal((await fetch(g.url)).status, 503); g.up.files = V1; await g.site.poll(); assert.equal((await fetch(g.url)).status, 200);
});
