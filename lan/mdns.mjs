// Answers "who is million-light-years.local?" (multicast DNS, RFC 6762), beside avahi or Bonjour. Nothing but this one name.
import dgram from 'node:dgram';
import { LOCAL_NAME, lanCards, ip4, sameNet, isOwn } from './net.mjs';

const GROUP = '224.0.0.251', MPORT = 5353, A = 1, NSEC = 47, AAAA = 28, ANY = 255;
const nameBytes = n => Buffer.concat([...n.split('.').map(l => Buffer.concat([Buffer.from([l.length]), Buffer.from(l)])), Buffer.from([0])]);
const NAME = nameBytes(LOCAL_NAME);

function readName(b, at) {
  const out = []; let end = -1, hops = 0;
  for (;;) {
    if (at >= b.length) throw new Error('short');
    const n = b[at];
    if (n === 0) { if (end < 0) end = at + 1; break; }
    if ((n & 0xc0) === 0xc0) { if (at + 1 >= b.length || ++hops > 20) throw new Error('bad pointer'); if (end < 0) end = at + 2; at = (n & 0x3f) << 8 | b[at + 1]; continue; }
    if (n > 63 || at + 1 + n > b.length || out.length > 40) throw new Error('bad name');
    out.push(b.toString('latin1', at + 1, at + 1 + n)); at += 1 + n;
  }
  return [out.join('.').toLowerCase(), end];
}
export function parse(b) {
  if (b.length < 12) throw new Error('short');
  const id = b.readUInt16BE(0), response = !!(b[2] & 0x80), nq = Math.min(b.readUInt16BE(4), 64), na = Math.min(b.readUInt16BE(6), 64), questions = [], answers = []; let at = 12;
  for (let i = 0; i < nq; i++) { const [name, e] = readName(b, at), type = b.readUInt16BE(e), cls = b.readUInt16BE(e + 2); at = e + 4; questions.push({ name, type, unicast: !!(cls & 0x8000), cls: cls & 0x7fff }); }
  for (let i = 0; i < na; i++) { const [name, e] = readName(b, at), type = b.readUInt16BE(e), n = b.readUInt16BE(e + 8); at = e + 10 + n; if (at > b.length) throw new Error('short'); answers.push({ name, type, data: b.subarray(e + 10, at) }); }
  return { id, response, questions, answers };
}
export function question() { const h = Buffer.alloc(12); h.writeUInt16BE(1, 4); return Buffer.concat([h, NAME, Buffer.from([0, A, 0, 1])]); }
const record = (type, ttl, data, flush) => { const h = Buffer.alloc(10); h.writeUInt16BE(type, 0); h.writeUInt16BE(flush ? 0x8001 : 1, 2); h.writeUInt32BE(ttl, 4); h.writeUInt16BE(data.length, 8); return Buffer.concat([NAME, h, data]); };
// Asked for IPv6 only: say that there is just an IPv4 address (NSEC), else the asker waits in vain.
export function answer(q, ips, legacy) {
  const ttl = legacy ? 10 : 120, a = q.type === AAAA ? [] : ips.map(ip => { const d = Buffer.alloc(4); d.writeUInt32BE(ip4(ip)); return record(A, ttl, d, !legacy); });
  const no = record(NSEC, ttl, Buffer.concat([NAME, Buffer.from([0, 1, 0x40])]), !legacy), h = Buffer.alloc(12);
  if (legacy) { h.writeUInt16BE(q.id, 0); h.writeUInt16BE(1, 4); }
  h.writeUInt16BE(0x8400, 2); h.writeUInt16BE(a.length || 1, 6); h.writeUInt16BE(a.length ? 1 : 0, 10);
  const ask = legacy ? [NAME, Buffer.from([0, q.type, 0, 1])] : [];
  return Buffer.concat([h, ...ask, ...a, no]);
}

export class Names {
  constructor({ cards = lanCards, log = () => {} } = {}) { this.cards = cards; this.log = log; this.joined = new Set(); this.mine = false; }
  async start() {
    // Bound to the group address (Linux), the answers meant for avahi alone stay with avahi.
    for (const at of process.platform === 'linux' ? [GROUP, '0.0.0.0'] : ['0.0.0.0']) if (await this.bind(at)) break;
    if (!this.socket) { this.log(`The name ${LOCAL_NAME} is not available (UDP ${MPORT} refused); use the address with numbers.`); return this; }
    await this.claim(); this.timer = setInterval(() => this.claim(), 60000); this.timer.unref(); return this;
  }
  bind(at) {
    return new Promise(done => {
      const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      s.on('error', () => { try { s.close(); } catch { /* closed */ } if (this.socket === s) { this.socket = null; this.mine = false; } done(false); });
      s.on('message', (b, from) => { try { this.message(b, from); } catch { /* junk */ } });
      s.bind(MPORT, at, () => { this.socket = s; s.unref(); try { s.setMulticastTTL(255); } catch { /* default then */ } this.join(); done(true); });
    });
  }
  join() { for (const c of this.cards()) { try { this.socket.addMembership(GROUP, c.address); } catch { /* already in, or no multicast there */ } } }
  send(buf, card) { try { this.socket.setMulticastInterface(card.address); this.socket.send(buf, MPORT, GROUP, () => {}); } catch { /* card gone */ } }
  // Is the name in use by another machine? Then it stays with that one; if both took it at once, with the higher address.
  async claim() {
    if (!this.socket || this.asking) return; this.asking = true; this.join();
    for (let turn = 0; turn < 2; turn++) {
      this.other = null; for (let i = 0; i < 3 && this.socket; i++) { for (const c of this.cards()) this.send(question(), c); await new Promise(r => setTimeout(r, 250)); }
      this.mine = !!this.socket && (!this.other || this.mine && this.cards().some(c => ip4(c.address) > ip4(this.other)));
      if (!this.mine) break;
    }
    this.asking = false;
    if (this.mine) this.told = null;
    else if (this.other && this.told !== this.other) { this.told = this.other; this.log(`${LOCAL_NAME} already belongs to another game here (${this.other}); use the address with numbers.`); }
  }
  message(b, from) {
    if (b.length > 9000 || !this.socket) return;
    const m = parse(b);
    if (m.response) { if (!isOwn(from.address)) for (const a of m.answers) if (a.name === LOCAL_NAME && a.type === A) this.other = from.address; return; }
    if (!this.mine) return;
    const q = m.questions.find(q => q.name === LOCAL_NAME && (q.cls === 1 || q.cls === 255) && [A, AAAA, ANY].includes(q.type)); if (!q) return;
    const cards = this.cards(), near = cards.filter(c => c.address === from.address || sameNet(from.address, c)); if (!near.length) return;
    const legacy = from.port !== MPORT, ips = near.map(c => c.address), buf = answer({ ...q, id: m.id }, ips, legacy);
    if (legacy || q.unicast) this.socket.send(buf, from.port, from.address, () => {});
    else for (const c of near) this.send(buf, c);
  }
  close() { clearInterval(this.timer); try { this.socket?.close(); } catch { /* closed */ } this.socket = null; }
}
