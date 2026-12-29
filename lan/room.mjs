// Who is here, who is the host, and passing messages on. Knows nothing about the game.
import { upgrade, refuse } from './ws.mjs';
import { isOwn, plain } from './net.mjs';

const SERVER_TYPES = new Set(['welcome', 'join', 'leave', 'host', 'refused', 'update', 'peer']), POSES = new Set(['me', 'ship']);
export const cleanText = (s, max) => typeof s === 'string' ? Array.from(s.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}]/gu, '').trim()).slice(0, max).join('') : '';
const cleanOutfit = o => { try { return o !== undefined && JSON.stringify(o).length <= 2048 ? o : null; } catch { return null; } };

export class Room {
  constructor({ info, trace = null, silence = 10000, maxPeople = 32, isLocal = isOwn }) {
    this.info = info; this.trace = trace; this.silence = silence; this.max = maxPeople; this.isLocal = isLocal;
    this.conns = new Set(); this.people = new Map(); this.host = null; this.world = null;
    this.timer = setInterval(() => this.beat(), Math.max(20, silence / 4)); this.timer.unref();
  }
  connect(req, socket, head) {
    if (this.conns.size >= this.max * 2) return refuse(socket, 503, 'Full');
    const p = { id: null, name: '', outfit: null, addr: plain(socket.remoteAddress), since: Date.now(), conn: null };
    const conn = upgrade(req, socket, head, { onText: s => { try { this.message(p, s); } catch { /* junk */ } }, onClose: () => this.left(p) });
    if (conn) { p.conn = conn; this.conns.add(p); }
  }
  all(msg, except, key) { const s = JSON.stringify(msg); for (const o of this.people.values()) if (o !== except) o.conn.send(s, key); }
  say(p, msg) { p.conn.send(JSON.stringify(msg)); }
  refuse(p, why) { this.say(p, { t: 'refused', why }); p.conn.close(1008); }
  setHost(id) { if (this.host === id) return; this.host = id; this.world = null; this.all({ t: 'host', id }); }
  message(p, s) {
    let m; try { m = JSON.parse(s); } catch { return; }
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string') return;
    if (m.t === 'hello') return this.hello(p, m);
    if (!p.id) return this.refuse(p, 'hello first');
    if (SERVER_TYPES.has(m.t)) return;
    if (m.t === 'trace') { this.trace?.take(p, m); return; } // for the log, not for the others
    if (m.t === 'world' && p.id === this.host) this.world ??= cleanText(String(m.save?.seed ?? ''), 40) || null;
    m.from = p.id;
    const out = JSON.stringify(m), key = POSES.has(m.t) ? m.t + ' ' + p.id : undefined;
    if (m.to !== undefined && m.to !== null) { const to = this.people.get(m.to); if (to && to !== p) to.conn.send(out, key); return; }
    for (const o of this.people.values()) if (o !== p) o.conn.send(out, key);
  }
  hello(p, m) {
    const mayHost = m.host === true && (this.host === null || this.host === p.id || this.isLocal(p.addr));
    if (p.id) {
      p.name = cleanText(m.name, 16) || p.name; if (m.outfit !== undefined) p.outfit = cleanOutfit(m.outfit);
      this.all({ t: 'peer', id: p.id, name: p.name, outfit: p.outfit }, p);
      if (mayHost) this.setHost(p.id); else if (m.host === false && this.host === p.id) this.setHost(null);
    } else {
      if (typeof m.id !== 'string' || !/^[\w.:-]{1,64}$/.test(m.id)) return this.refuse(p, 'bad id');
      const old = this.people.get(m.id);
      // The same browser again (reload, lost line): the new connection wins, unless a stranger uses a living player's id.
      if (old) { if (old.addr !== p.addr && !(this.isLocal(old.addr) && this.isLocal(p.addr)) && Date.now() - old.conn.seen < this.silence / 2) return this.refuse(p, 'id in use'); old.conn.close(1000); }
      if (this.people.size >= this.max) return this.refuse(p, 'full');
      p.id = m.id; p.name = cleanText(m.name, 16) || 'Traveller'; p.outfit = cleanOutfit(m.outfit);
      const peers = [...this.people.values()].map(({ id, name, outfit }) => ({ id, name, outfit }));
      this.people.set(p.id, p);
      const took = mayHost && this.host !== p.id; if (took) { this.host = p.id; this.world = null; }
      this.say(p, { t: 'welcome', id: p.id, host: this.host, peers, info: this.info() });
      this.all({ t: 'join', id: p.id, name: p.name, outfit: p.outfit }, p);
      if (took) this.all({ t: 'host', id: p.id }, p);
    }
    if (this.host === p.id && m.world !== undefined) this.world = cleanText(String(m.world), 40) || null;
  }
  left(p) {
    this.conns.delete(p);
    if (!p.id || this.people.get(p.id) !== p) return;
    this.people.delete(p.id); this.all({ t: 'leave', id: p.id });
    if (this.host === p.id) this.setHost(null);
  }
  beat() {
    const now = Date.now();
    for (const p of [...this.conns]) { if (now - p.conn.seen > this.silence || !p.id && now - p.since > this.silence) p.conn.drop(); else p.conn.ping(); }
  }
  close() { clearInterval(this.timer); for (const p of [...this.conns]) p.conn.close(1001); }
}
