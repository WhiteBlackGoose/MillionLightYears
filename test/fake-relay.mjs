// The least of a server that speaks the LAN protocol, for tests only: attach
// it to a node http server. The real one is lan/.
import { createHash } from 'node:crypto';
export function relay(server, { version = '1' } = {}) {
  const all = new Set(); let host = null; const info = () => ({ app: 'million-light-years', v: 1, name: 'Test', world: 'Test world', players: all.size, ips: ['127.0.0.1'], port: server.address()?.port, version, open: true });
  const send = (c, m) => { const d = Buffer.from(typeof m === 'string' ? m : JSON.stringify(m)), n = d.length, h = n < 126 ? Buffer.from([129, n]) : n < 65536 ? Buffer.from([129, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 129; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })(); if (!c.s.destroyed) c.s.write(Buffer.concat([h, d])); };
  const rest = (c, m) => { for (const o of all) if (o !== c) send(o, m); }, face = c => ({ id: c.id, name: c.name, outfit: c.outfit });
  const text = (c, raw) => { const m = JSON.parse(raw);
    if (m.t === 'hello') { const again = !!c.id; Object.assign(c, { id: m.id, name: m.name, outfit: m.outfit }); if (again) { rest(c, { t: 'peer', ...face(c) }); return; } all.add(c); if (m.host && host === null) { host = c.id; rest(c, { t: 'host', id: host }); } send(c, { t: 'welcome', id: c.id, host, peers: [...all].filter(o => o !== c).map(face), info: info() }); rest(c, { t: 'join', ...face(c) }); return; }
    m.from = c.id; const s = JSON.stringify(m); for (const o of all) if (o !== c && (!m.to || o.id === m.to)) send(o, s); };
  server.on('upgrade', (q, s) => { if (q.url !== '/lan/ws') return; s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
    const c = { s }; let buf = Buffer.alloc(0), parts = []; const gone = () => { if (!all.delete(c)) return; rest(c, { t: 'leave', id: c.id }); if (host === c.id) { host = null; rest(c, { t: 'host', id: null }); } }; s.on('close', gone); s.on('error', gone);
    s.on('data', d => { buf = Buffer.concat([buf, d]); for (;;) { if (buf.length < 6) return; let n = buf[1] & 127, o = 2; if (n === 126) { n = buf.readUInt16BE(2); o = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10; } if (buf.length < o + 4 + n) return; const k = buf.subarray(o, o + 4), b = Buffer.from(buf.subarray(o + 4, o + 4 + n)), op = buf[0] & 15, fin = buf[0] & 128; buf = buf.subarray(o + 4 + n); for (let i = 0; i < n; i++) b[i] ^= k[i & 3]; if (op === 8) { s.end(); return; } if (op > 2) continue; parts.push(b); if (fin) { const t = Buffer.concat(parts).toString(); parts = []; text(c, t); } } }); });
  return { info, all, get host() { return host; }, say: m => { for (const c of all) send(c, m); }, drop: id => { for (const c of all) if (c.id === id) c.s.destroy(); } };
}
