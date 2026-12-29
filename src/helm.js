// Who sits in the pilot's capsule flies, whoever that is. The host's machine
// moves the ship: a guest pilot sends named orders, and while keys are held a
// small steady message. Pure rules, nothing about the game in here.
import { num, nums, scrub } from './net.js';

// One seat. The host asks this and nobody else.
export class Seat {
  constructor() { this.id = null; }
  claim(id) { this.id ??= id; return this.id === id; }
  free(id) { if (this.id === id) this.id = null; }
  // alive(id): still here, and heard of lately.
  check(alive) { if (this.id !== null && !alive(this.id)) this.id = null; return this.id; }
}

// ---- held keys and the steering direction
export const KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyX', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
export const keyBits = keys => KEYS.reduce((b, k, i) => keys[k] ? b | 1 << i : b, 0);
const unit = a => nums(a, 3, 1.01) && Math.abs(Math.hypot(...a) - 1) < .01;
// k: keys, x y: the thumb stick, s: steering by the cursor, towards d.
export function cleanHeld(m) {
  if (!m || !Number.isInteger(m.k) || m.k < 0 || m.k >= 1 << KEYS.length || !num(m.x, 1) || !num(m.y, 1) || m.s && !unit(m.d)) return null;
  return { k: m.k, x: m.x, y: m.y, s: !!m.s, d: m.s ? [...m.d] : null };
}
export const SILENCE = 500, NONE = { keys: {}, x: 0, y: 0, s: false, d: null };
export class Held {
  constructor() { this.clear(); }
  clear() { this.v = NONE; this.at = -1e9; }
  push(m, now) { const h = cleanHeld(m); if (!h) return false; this.v = { keys: Object.fromEntries(KEYS.filter((_, i) => h.k >> i & 1).map(k => [k, true])), x: h.x, y: h.y, s: h.s, d: h.d }; this.at = now; return true; }
  // Nothing heard for half a second: everything is let go.
  now(now) { if (now - this.at > SILENCE) this.v = NONE; return this.v; }
}

// ---- orders
const text = (s, n = 80) => typeof s === 'string' && s.length > 0 && s.length <= n;
// A waypoint as the save keeps it: a body here by its name, or a star or galaxy.
export function cleanWay(w) {
  if (w === null || w === undefined) return null; if (typeof w !== 'object' || JSON.stringify(w).length > 4000) return undefined;
  if (w.b !== undefined) return text(w.b) ? { b: w.b } : undefined;
  if (!text(String(w.g ?? ''), 80) || !w.gal && !(w.s && typeof w.s === 'object' && text(w.s.id, 120) && ['x', 'y', 'z'].every(k => num(w.s[k])))) return undefined;
  return { g: scrub(w.g), gal: !!w.gal, s: w.gal ? null : scrub(w.s), body: text(w.body) ? scrub(w.body) : undefined, name: text(w.name) ? scrub(w.name) : '', label: text(w.label, 200) ? scrub(w.label) : undefined };
}
const TOP = 81, way = a => { const w = cleanWay(a[0]); return w === undefined ? null : [w]; }, none = () => [];
const ORDERS = {
  gear: a => Number.isInteger(a[0]) && a[0] >= 0 && a[0] <= TOP ? [a[0]] : null, shift: a => a[0] === 1 || a[0] === -1 ? [a[0]] : null,
  steer: a => unit(a[0]) ? [[...a[0]]] : null, site: a => text(a[0]) && unit(a[1]) ? [a[0], [...a[1]]] : null,
  way: a => { const w = cleanWay(a[0]); return w ? [w, !!a[1]] : null; }, auto: way, track: way, match: way,
  idle: none, land: none, leave: none, depart: none, escape: none,
};
// -> [name, arguments], or null when anything is wrong with it.
export function cleanOrder(m) { const c = m?.c; if (typeof c !== 'string' || !Object.hasOwn(ORDERS, c)) return null; const a = ORDERS[c](Array.isArray(m.a) ? m.a : []); return a && [c, a]; }

// ---- what the instruments show, from the host to everybody
export const HELM = { auto: 1, coast: 2, locked: 4, escape: 8, track: 16, site: 32 };
// o: who flies, n: gear set or -1, h: throttle, f: flags, y: waypoint.
export function cleanHelm(m) {
  if (!m || !(m.o === null || text(m.o, 64)) || !Number.isInteger(m.n) || m.n < -1 || m.n > TOP || !num(m.h, 1) || !num(m.f, 63)) return null; const y = cleanWay(m.y);
  return { o: m.o, n: m.n, h: Math.max(0, m.h), f: m.f, y: y || null };
}
