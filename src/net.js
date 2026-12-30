// Several people in one world, over the home network (lan/ is the server).
// This file: the connection, and everything about the messages that needs no
// picture: cleaning what others send, and playing it back a moment later so
// that it runs smoothly. Nothing from outside is used before it was checked.
import { suits, helmets } from './outfits.js';

export const APP = 'million-light-years', PORT = 19456, LATE = 120; // shown this many ms behind
const finite = Number.isFinite;
export const num = (v, lim = 1e30) => typeof v === 'number' && finite(v) && Math.abs(v) <= lim;
export const nums = (a, n, lim) => Array.isArray(a) && a.length === n && a.every(v => num(v, lim));
const quat = a => nums(a, 4, 1.01) && Math.abs(Math.hypot(...a) - 1) < .02;

// ---- names and addresses
export const cleanName = s => [...String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}<>&"`\u115f\u1160\u3164]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim();
export const cleanId = s => typeof s === 'string' && /^[a-zA-Z0-9][\w-]{3,63}$/.test(s) ? s : null;
export const cleanOutfit = o => ({ suit: (suits.find(s => s.id === o?.suit) ?? suits[0]).id, helmet: (helmets.find(h => h.id === o?.helmet) ?? helmets[0]).id });
// What was typed: an address of the home network, or null. "192.168.1.7",
// with or without http:// and port.
export function address(text) {
  const m = /^(?:http:\/\/)?([a-z0-9.-]+?)(?::(\d{1,5}))?\/?$/i.exec(String(text).trim()); if (!m) return null;
  const host = m[1].toLowerCase(), port = +(m[2] || PORT); if (port < 1 || port > 65535 || !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/.test(host)) return null;
  if (/^[\d.]+$/.test(host) && !(/^\d+(\.\d+){3}$/.test(host) && host.split('.').every(n => +n < 256))) return null;
  return `http://${host}:${port}/`;
}
// A world or a star somebody sent: plain data only, no markup in any text.
export function scrub(v, deep = 0) {
  if (typeof v === 'string') return v.slice(0, 200).replace(/[<>"`]/g, '');
  if (typeof v === 'number') return finite(v) ? v : 0;
  if (typeof v === 'boolean' || v === null) return v;
  if (typeof v !== 'object' || deep > 14) return undefined;
  if (Array.isArray(v)) return v.map(q => scrub(q, deep + 1) ?? null);
  const o = {}; for (const k of Object.keys(v)) if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') { const q = scrub(v[k], deep + 1); if (q !== undefined) o[k.replace(/[<>"`]/g, '')] = q; } return o;
}

// ---- where somebody is
const text = (s, n = 60) => typeof s === 'string' && s.length > 0 && s.length <= n;
// { c: the sender's clock (ms), k: 'in' aboard or outside on the line (ship
// metres) | 'walk' on a world (its own turning frame) | 'none', p, q, v, f:
// flags, ... } or null.
export function cleanMe(m) {
  if (!num(m?.c) || !['in', 'walk', 'none'].includes(m.k)) return null; if (m.k === 'none') return { c: m.c, k: 'none' };
  const walk = m.k === 'walk'; if (!nums(m.p, 3, walk ? 1e9 : 1e3) || !quat(m.q) || !nums(m.v, 3, 1e5) || walk && !text(m.b)) return null;
  const o = { c: m.c, k: m.k, p: [...m.p], q: [...m.q], v: [...m.v], f: num(m.f, 262143) ? m.f & 262143 : 0, s: num(m.s, 1e4) ? m.s : 0, vy: num(m.vy, 1e5) ? m.vy : 0, d: num(m.d, 1e5) ? m.d : 0, j: nums(m.j, 3, 1e3) ? [...m.j] : [0, 0, 0] };
  if (walk) { o.b = m.b; if (num(m.l, 1) && m.l >= 0) o.l = m.l; } if (quat(m.h)) o.h = [...m.h];
  if (!walk && nums(m.a, 4, 3) && [0, 1, 2, 3].includes(m.a[0]) && m.a.every(v => v >= 0) && m.a.slice(1).every(v => v <= 1)) o.a = [...m.a]; return o;
}
export const FLAG = { seat: 1, ride: 2, eva: 4, free: 8, air: 16, rover: 32, swim: 64, dive: 128, lamp: 256, lock: 512, near: 1024, cave: 2048, gun: 4096, flying: 8192, sit: 16384, aim: 32768, blast: 65536, mend: 131072 };
export const STATES = ['fly', 'descend', 'landed'];
// The ship as the host has it. y: which system; r: the body it goes with,
// null in open space; turn: in that body's turning frame (t is the message's type).
export function cleanShip(m) {
  if (!num(m?.c) || !num(m.T, 1e25) || !nums(m.p, 3, 1e24) || !quat(m.q) || !STATES.includes(m.s) || !text(m.y, 200) || !(m.r === null || text(m.r))) return null;
  const v = (a, lim) => nums(a, 3, lim) ? [...a] : [0, 0, 0], n = (x, lim, d = 0) => num(x, lim) ? x : d;
  const o = { c: m.c, T: m.T, p: [...m.p], q: [...m.q], s: m.s, y: m.y, r: m.r, t: !!m.turn && m.r !== null, w: Math.max(0, n(m.w, 1e60)), D: v(m.D, 2), a: v(m.a, 10), e: v(m.e, 1e8), ea: n(m.ea, 1e12), bk: n(m.bk, 10), W: Math.max(1, n(m.W, 1e30, 1)), hp: n(m.hp, 100, 100), st: n(m.st, 1e25), ct: n(m.ct, 1e25), x: num(m.x, 63) ? m.x | 0 : 0, L: null, el: nums(m.el, 3, 1) && m.el.every(v => v >= 0) ? [...m.el] : null };
  if (o.s === 'landed') { const L = m.L; if (!L || L.body !== m.r || !nums(L.ship, 3, 1e9) || !quat(L.orientation) || !num(L.clearance, 1e4) || !num(L.lift, 1e4)) return null; o.L = { body: L.body, ship: [...L.ship], orientation: [...L.orientation], clearance: L.clearance, lift: L.lift }; }
  return o;
}
export const SHIP = { down: 1, leaving: 2, dead: 4, glide: 8, hole: 16 };

// ---- the place somebody comes back to
export function cleanPlace(a) {
  if (!a || !num(a.t) || !['in', 'walk', 'out'].includes(a.k)) return null; const o = { t: a.t, k: a.k }; if (a.own && typeof a.own === 'object') o.own = scrub(a.own); if (a.view && typeof a.view === 'object') o.view = { pov: !!a.view.pov, arm: Number.isInteger(a.view.arm) ? a.view.arm : 0 }; if (a.rc && typeof a.rc === 'object') o.rc = scrub(a.rc);
  if (a.k === 'in') { const b = a.a; if (!b || !nums(b.p, 3, 1e3) || !quat(b.q)) return null; o.a = { p: [...b.p], q: [...b.q], pitch: num(b.pitch, 2) ? b.pitch : 0, buck: !!b.buck, pov: !!b.pov, out: !!b.out || undefined }; }
  if (a.k === 'walk') { const x = a.x; if (!x || !text(x.body) || !['ship', 'pos', 'forward', 'velocity'].every(k => nums(x[k], 3, 1e9)) || !quat(x.orientation) || !['yaw', 'pitch', 'turn', 'vy', 'elapsed'].every(k => num(x[k], 1e12))) return null; o.x = scrub(x); if (num(a.car, 1) && a.car >= 0) o.car = a.car; }
  return o;
}
// The host's list, by id; the one not seen for longest makes room.
export function remember(crew, id, place, name) {
  const p = cleanPlace(place); if (!p || !cleanId(id)) return false; if (crew[id]?.t > p.t) return false; crew[id] = { ...p, name: cleanName(name) };
  const ids = Object.keys(crew); if (ids.length > 32) delete crew[ids.sort((a, b) => crew[a].t - crew[b].t)[0]]; return true;
}
const DOCK = { p: [0, -42.95, -8.6], q: [0, 1, 0, 0], pitch: 0, buck: false, pov: false }; // just inside the airlock
const BESIDE = { p: [1.6, 140.1, 1], q: [0, 0, 0, 1], pitch: 0, buck: false, pov: false }; // standing next to the pilot's capsule
// The save for a guest: the host's world and ship, the guest's own place.
export function worldFor(save, landing, place) {
  const at = { ...save.at }, ship = at.state === 'walk' || at.state === 'landed'; at.aboard = undefined; at.excursion = undefined; at.view = at.rc = at.homing = at.foes = undefined; at.parked = undefined; at.state = ship ? 'landed' : 'fly'; at.landing = ship ? landing ?? at.landing : undefined;
  const s = { ...save, crew: undefined, at }, p = cleanPlace(place);
  if (p?.k === 'in') at.aboard = p.a;
  if (p) { at.view = p.view; at.rc = p.rc; }
  // The game's world is shared; what the host carries is not.
  if (save.game) s.game = { world: save.game.world, me: p?.own };
  // On foot only while the ship still stands there; else it took them along.
  if (p?.k === 'walk') { if (ship && at.landing?.body === p.x.body) { at.state = 'walk'; at.car = p.car; at.excursion = { ...p.x, ship: at.landing.ship, orientation: at.landing.orientation, clearance: at.landing.clearance }; } else at.board = 'taken'; }
  if (!p) at.board = 'new'; if (at.board === 'taken') at.aboard = { ...DOCK }; else if (at.board || p.k === 'out') at.aboard = { ...BESIDE };
  return s;
}
// A big landscape file must not stop anybody from joining.
export function trimWorld(save, here, max = 3.5e6) {
  if (JSON.stringify(save).length <= max) return save; const near = Object.fromEntries(Object.entries(save.landscapes || {}).filter(([k]) => k.startsWith(here)));
  const s = { ...save, landscapes: near }; return JSON.stringify(s).length <= max ? s : { ...save, landscapes: {} };
}

// ---- playback
// Samples stamped with the sender's clock. The least delay seen gives the
// clocks' difference; everything is shown LATE ms after it was so.
export class Track {
  constructor(late = LATE, keep = 40) { this.late = late; this.keep = keep; this.list = []; this.off = null; }
  push(s, now) {
    const last = this.list.at(-1); if (last && (s.c < last.c - 1000 || s.c > last.c + 5000)) { this.list.length = 0; this.off = null; } else if (last && s.c <= last.c) return false; // the sender started anew; or late mail
    const d = now - s.c; if (this.off === null || Math.abs(d - this.off) > 2000) this.off = this.want = d; else this.want = Math.min(d, this.want + .4); // drifts up slowly if the way got longer
    this.list.push(s); if (this.list.length > this.keep) this.list.shift(); this.at = now; return true;
  }
  // { a, b, u }: between a and b, u of the way (a little past b if none came).
  sample(now) {
    const L = this.list; if (!L.length) return null; const dt = Math.min(100, Math.max(0, now - (this.t ?? now))); this.t = now; this.off += Math.max(-dt * .05, Math.min(dt * .05, this.want - this.off));
    const c = now - this.off - this.late; let i = L.length - 1; while (i > 0 && L[i - 1].c > c) i--; if (i === 0) return { a: L[0], b: L[0], u: 1 };
    const a = L[i - 1], b = L[i]; return { a, b, u: Math.min(Math.max(0, (c - a.c) / (b.c - a.c)), 1 + 100 / (b.c - a.c)) };
  }
  get newest() { return this.list.at(-1); }
}
export const lerp = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
export function slerp(a, b, u) { let d = a.reduce((s, v, i) => s + v * b[i], 0); const g = d < 0 ? -1 : 1; d = Math.min(1, Math.abs(d)); u = Math.min(1.5, u); const w = Math.acos(d); let x = 1 - u, y = u; if (w > 1e-4) { const s = Math.sin(w); x = Math.sin((1 - u) * w) / s; y = Math.sin(u * w) / s; }
  const q = a.map((v, i) => v * x + b[i] * y * g), l = Math.hypot(...q) || 1; return q.map(v => v / l); }

// ---- the wire
export async function serverInfo(base = './') {
  if (globalThis.location?.protocol !== 'http:') return null;
  // A slow page may miss the answer: only a real one, or a refusal, counts.
  for (let i = 0; i < 4; i++) try { const r = await fetch(base + 'lan/info', { signal: AbortSignal.timeout(6000), cache: 'no-store' }); if (!r.ok) return null; let d; try { d = JSON.parse(await r.text()); } catch (e) { if (e instanceof SyntaxError) return null; throw e; } return d?.app === APP ? cleanInfo(d) : null; } catch (e) { if (e.name !== 'TimeoutError' && e.name !== 'AbortError') return null; }
  return null;
}
export const cleanInfo = i => ({ app: APP, v: +i.v || 1, name: cleanName(i.name), world: cleanName(i.world), players: num(i.players, 99) ? i.players | 0 : 0, ips: (Array.isArray(i.ips) ? i.ips : []).filter(a => typeof a === 'string' && /^[\d.]{7,15}$/.test(a)).slice(0, 4), port: num(i.port, 65535) ? i.port | 0 : PORT, version: String(i.version ?? '').slice(0, 80), open: i.open !== false });
export async function findGames() {
  try { const r = await fetch('./lan/find', { signal: AbortSignal.timeout(12000), cache: 'no-store' }), a = await r.json(); return (Array.isArray(a) ? a : []).slice(0, 20).map(g => ({ name: cleanName(g?.name), world: cleanName(g?.world), players: num(g?.players, 99) ? g.players | 0 : 0, url: typeof g?.url === 'string' ? address(g.url) : null })).filter(g => g.url); } catch { return []; }
}

export class Net {
  constructor(url, socket = globalThis.WebSocket) { Object.assign(this, { url, socket, ws: null, id: null, host: null, info: null, peers: new Map(), subs: new Map(), wait: 500, on_: false, open: false }); }
  get isHost() { return !!this.id && this.host === this.id; }
  // on('join'|'leave'|'peer'|'host'|'welcome'|'down'|<any message>, (data, from) => {})
  on(type, fn) { if (!this.subs.has(type)) this.subs.set(type, new Set()); this.subs.get(type).add(fn); return () => this.subs.get(type).delete(fn); }
  tell(type, data, from) { for (const fn of this.subs.get(type) || []) try { fn(data, from); } catch (e) { console.error(e); } }
  start(me) { this.me = me; if (this.on_) { this.raw({ t: 'hello', ...me }); return; } this.on_ = true; this.dial(); }
  stop() { this.on_ = false; clearTimeout(this.timer); this.ws?.close(); }
  dial() {
    let ws; const again = () => { if (this.ws !== ws) return; const was = this.open; this.open = false; this.ws = null; this.peers.clear(); this.host = null; if (was) this.tell('down'); if (this.on_) this.timer = setTimeout(() => this.dial(), this.wait = Math.min(4000, this.wait * 1.6)); };
    try { ws = this.ws = new this.socket(this.url); } catch { ws = this.ws = null; again(); return; }
    ws.onopen = () => this.raw({ t: 'hello', ...this.me }); ws.onclose = again; ws.onerror = () => { }; ws.onmessage = e => this.take(e.data);
  }
  raw(m) { if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); return true; }
  // Quick poses are dropped when the line is full, all else waits its turn.
  send(type, data, to) { if (!this.open || (type === 'me' || type === 'ship' || type === 'held') && this.ws.bufferedAmount > 65536) return false; return this.raw(to ? { ...data, t: type, to } : { ...data, t: type }); }
  take(raw) {
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
    const peer = q => { const id = cleanId(q?.id); if (!id || id === this.id) return null; const p = { id, name: cleanName(q.name) || 'Crew', outfit: cleanOutfit(q.outfit) }; this.peers.set(id, Object.assign(this.peers.get(id) || {}, p)); return this.peers.get(id); };
    if (m.from === undefined) switch (m.t) {
      case 'welcome': this.id = cleanId(m.id); this.host = cleanId(m.host); this.info = m.info ? cleanInfo(m.info) : this.info; this.peers.clear(); if (Array.isArray(m.peers)) for (const q of m.peers.slice(0, 64)) peer(q); this.open = true; this.wait = 500; this.tell('welcome'); return;
      case 'join': case 'peer': { const p = peer(m); if (p) this.tell(m.t, p, p.id); return; }
      case 'leave': { const p = this.peers.get(m.id); this.peers.delete(m.id); if (p) this.tell('leave', p, m.id); return; }
      case 'host': this.host = cleanId(m.id); this.tell('host', this.host); return;
      case 'refused': this.on_ = false; this.tell('refused', String(m.why ?? '').slice(0, 120)); this.ws?.close(); return;
      case 'update': this.tell('update', String(m.version ?? '').slice(0, 80)); return;
      default: return;
    }
    // Only from people who are here, and the ship and the world only from the host.
    if (!this.peers.has(m.from) || ['welcome', 'join', 'peer', 'leave', 'host', 'refused', 'update', 'down'].includes(m.t)) return;
    if (['ship', 'world', 'sys', 'helm', 'note'].includes(m.t) && m.from !== this.host) return;
    this.tell(m.t, m, m.from);
  }
}
