// The server side of a WebSocket (RFC 6455), by hand: handshake, frames, ping, close.
import { createHash } from 'node:crypto';

export const MAX_MESSAGE = 4 * 1024 * 1024;
export const acceptKey = key => createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');

export function frame(op, data = Buffer.alloc(0)) {
  const n = data.length, h = Buffer.alloc(n < 126 ? 2 : n < 65536 ? 4 : 10);
  h[0] = 0x80 | op;
  if (n < 126) h[1] = n; else if (n < 65536) { h[1] = 126; h.writeUInt16BE(n, 2); } else { h[1] = 127; h.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([h, data]);
}

// Takes bytes in pieces of any size and calls on.text / on.ping / on.pong / on.close(code) / on.fail(code).
export class Reader {
  constructor(on, max = MAX_MESSAGE) { this.on = on; this.max = max; this.list = []; this.have = 0; this.head = null; this.parts = []; this.size = 0; this.open = false; this.dead = false; }
  take(n) {
    if (!n) return Buffer.alloc(0);
    let b = this.list[0];
    if (b.length < n) { b = Buffer.concat(this.list); this.list = [b]; }
    if (b.length === n) this.list.shift(); else this.list[0] = b.subarray(n);
    this.have -= n; return b.subarray(0, n);
  }
  fail(code) { this.dead = true; this.list = []; this.parts = []; this.on.fail(code); }
  push(chunk) {
    if (this.dead || !chunk.length) return;
    this.list.push(chunk); this.have += chunk.length;
    while (!this.dead) {
      if (!this.head) {
        if (this.have < 2) return;
        // Look before taking: the header is 6 to 14 bytes long.
        if (this.list[0].length < Math.min(14, this.have)) this.list = [Buffer.concat(this.list)];
        const b = this.list[0], op = b[0] & 15, fin = !!(b[0] & 128); let n = b[1] & 127;
        if (b[0] & 0x70 || !(b[1] & 128) || ![0, 1, 2, 8, 9, 10].includes(op)) return this.fail(1002);
        if (op > 7 && (!fin || n > 125)) return this.fail(1002);
        if (op === 2) return this.fail(1003);
        if (op === 0 ? !this.open : op === 1 && this.open) return this.fail(1002);
        const ext = n === 126 ? 2 : n === 127 ? 8 : 0;
        if (this.have < 6 + ext) return;
        if (ext === 2) n = b.readUInt16BE(2); else if (ext) { const big = b.readBigUInt64BE(2); if (big > BigInt(this.max)) return this.fail(1009); n = Number(big); }
        if (op < 8 && this.size + n > this.max) return this.fail(1009);
        this.head = { op, fin, n, mask: Buffer.from(b.subarray(2 + ext, 6 + ext)) }; this.take(6 + ext);
      }
      const { op, fin, n, mask } = this.head;
      if (this.have < n) return;
      const data = Buffer.from(this.take(n)); for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
      this.head = null;
      if (op === 9) this.on.ping(data);
      else if (op === 10) this.on.pong();
      else if (op === 8) { if (n === 1) return this.fail(1002); this.dead = true; this.on.close(n ? data.readUInt16BE(0) : 1000); }
      else {
        this.open = !fin; if (n) this.parts.push(data); this.size += n;
        if (this.parts.length > 256) this.parts = [Buffer.concat(this.parts)];
        if (!fin) continue;
        const all = Buffer.concat(this.parts); this.parts = []; this.size = 0;
        let s; try { s = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(all); } catch { return this.fail(1007); }
        this.on.text(s);
      }
    }
  }
}

export function refuse(socket, code, why) { socket.on('error', () => {}); socket.end(`HTTP/1.1 ${code} ${why}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }

const SOFT = 64 * 1024, HARD = 24 * 1024 * 1024;
// One connected browser. `send(text, key)`: with a key (a pose) only the newest is kept while the line is full.
export class Conn {
  constructor(socket, { onText, onClose, max }) {
    this.socket = socket; this.seen = Date.now(); this.waiting = new Map(); this.closed = false; this.onClose = onClose;
    this.reader = new Reader({
      text: s => { if (!this.closed) onText(s); }, pong() {}, ping: d => this.write(frame(10, d)),
      close: c => this.close(c >= 1000 && c < 5000 && ![1004, 1005, 1006].includes(c) ? c : 1002), fail: c => this.close(c)
    }, max);
    socket.setNoDelay(true); socket.setTimeout(0);
    socket.on('data', d => { this.seen = Date.now(); this.reader.push(d); });
    socket.on('drain', () => this.flush());
    socket.on('error', () => this.drop()); socket.on('close', () => this.drop()); socket.on('end', () => this.drop());
  }
  write(b) { if (this.closed || this.socket.destroyed) return; this.socket.write(b); if (this.socket.writableLength > HARD) this.drop(); }
  send(text, key) {
    if (this.closed) return;
    if (key !== undefined && this.socket.writableLength > SOFT) { this.waiting.delete(key); this.waiting.set(key, text); return; }
    // An older pose must not arrive after a newer one.
    if (key !== undefined) this.waiting.delete(key);
    this.write(frame(1, Buffer.from(text)));
  }
  flush() { for (const [k, t] of this.waiting) { if (this.socket.writableLength > SOFT) return; this.waiting.delete(k); this.write(frame(1, Buffer.from(t))); } }
  ping() { this.write(frame(9)); }
  close(code = 1000) {
    if (this.closed) return;
    const b = Buffer.alloc(2); b.writeUInt16BE(code); this.write(frame(8, b)); this.end();
    this.socket.end(); setTimeout(() => this.socket.destroy(), 1000).unref();
  }
  drop() { this.socket.destroy(); this.end(); }
  end() { if (this.closed) return; this.closed = true; this.waiting.clear(); this.onClose?.(); }
}

export function upgrade(req, socket, head, handlers) {
  const key = req.headers['sec-websocket-key'];
  if (req.method !== 'GET' || !/^websocket$/i.test(req.headers.upgrade ?? '') || !/^[A-Za-z0-9+/]{22}==$/.test(key ?? '')) { refuse(socket, 400, 'Bad Request'); return null; }
  if (req.headers['sec-websocket-version'] !== '13') { socket.on('error', () => {}); socket.end('HTTP/1.1 426 Upgrade Required\r\nSec-WebSocket-Version: 13\r\nConnection: close\r\nContent-Length: 0\r\n\r\n'); return null; }
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acceptKey(key)}\r\n\r\n`);
  const c = new Conn(socket, handlers);
  // Bytes that came along with the request, once the caller has the connection in hand.
  if (head?.length) queueMicrotask(() => c.reader.push(head));
  return c;
}
