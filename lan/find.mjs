// Finding other games in the local net: a UDP call to everybody, and asking each address of our own /24.
import dgram from 'node:dgram';
import http from 'node:http';
import { APP, PORT, lanCards, broadcastOf, scanRange, isPrivate, isOwn, plain } from './net.mjs';
import { cleanText } from './room.mjs';

const CALL = 'million-light-years?1';
export function checkInfo(o, address, port) {
  if (!o || typeof o !== 'object' || o.app !== APP || o.v !== 1) return null;
  port = Number.isInteger(o.port) && o.port > 0 && o.port < 65536 ? o.port : port;
  return { name: cleanText(o.name, 40), world: cleanText(o.world, 40) || null, players: Number.isInteger(o.players) && o.players >= 0 && o.players < 1000 ? o.players : 0, url: `http://${address}:${port}`, version: cleanText(o.version, 40) || null };
}
export const ask = (address, port, timeout = 700) => new Promise(done => {
  const req = http.get({ host: address, port, path: '/lan/info', agent: false, timeout }, res => {
    let s = ''; res.setEncoding('utf8'); res.on('data', d => { s += d; if (s.length > 8192) req.destroy(); });
    res.on('end', () => { try { done(checkInfo(JSON.parse(s), address, port)); } catch { done(null); } });
  });
  const t = setTimeout(() => req.destroy(), timeout * 2); req.on('timeout', () => req.destroy()); req.on('error', () => done(null)); req.on('close', () => { clearTimeout(t); done(null); });
});
export async function scan(cards, port = PORT, asking = ask) {
  const todo = [...new Set(cards.flatMap(c => scanRange(c.address, c.netmask)))].filter(a => !isOwn(a)), out = [];
  await Promise.all(Array.from({ length: Math.min(96, todo.length) }, async () => { while (todo.length) { const r = await asking(todo.shift(), port); if (r) out.push(r); } }));
  return out;
}

export class Finder {
  constructor({ info, port = PORT, cards = lanCards, log = () => {} }) { this.info = info; this.port = port; this.cards = cards; this.log = log; this.heard = new Map(); this.last = null; }
  start() {
    return new Promise(done => {
      const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      s.on('message', (b, from) => { try { this.message(b, from); } catch { /* junk */ } });
      s.on('error', e => { if (this.socket !== s) this.log(`Others cannot find this game by calling (UDP ${this.port}: ${e.code}).`); try { s.close(); } catch { /* closed */ } if (this.socket === s) this.socket = null; done(this); });
      s.bind(this.port, () => { try { s.setBroadcast(true); } catch { /* asks one by one then */ } this.socket = s; s.unref(); done(this); });
    });
  }
  message(b, from) {
    if (b.length > 2048 || !isPrivate(from.address) || isOwn(from.address)) return;
    const s = b.toString();
    if (s === CALL) { const { name, world, players, version, app, v, port } = this.info(); this.socket.send(JSON.stringify({ app, v, name, world, players, version, port }), from.port, from.address, () => {}); return; }
    if (s[0] !== '{' || !this.listening) return;
    const r = checkInfo(JSON.parse(s), plain(from.address), this.port); if (r && this.heard.size < 256) this.heard.set(r.url, r);
  }
  // Asked again within 5 s (or while still looking): the same answer.
  find() { if (!this.last || this.last.end && Date.now() - this.last.end > 5000) { const l = this.last = { end: 0 }; l.p = this.look().finally(() => { l.end = Date.now(); }); } return this.last.p; }
  async look() {
    const cards = this.cards(); this.heard.clear(); this.listening = true;
    const call = () => { for (const c of cards) this.socket?.send(CALL, this.port, broadcastOf(c), () => {}); };
    call(); const again = setTimeout(call, 300);
    const [found] = await Promise.all([scan(cards, this.port), new Promise(r => setTimeout(r, 800))]);
    clearTimeout(again); this.listening = false;
    const all = new Map(this.heard); for (const r of found) all.set(r.url, r);
    return [...all.values()];
  }
  close() { try { this.socket?.close(); } catch { /* closed */ } this.socket = null; }
}
