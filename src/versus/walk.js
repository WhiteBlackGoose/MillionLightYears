// Walking through one's own station: rooms, doors, and the lifts of light between the decks.
// In the station's own metres; y is that of the feet.
import { PARTS, W, PW, PH } from './parts.js';
import { keyOf } from './plan.js';
export const FLOOR = -2.1, TALL = 1.8, EYE = 1.65, SHAFT = 1.12, DOOR = { w: 2.4, h: 2.9 }, R = .35, CORNER = 1.62;
export const cellOf = p => [Math.round(p[0] / PW), Math.floor((p[1] - FLOOR) / PH + 1e-4), Math.round(p[2] / PW)];
export const roomAt = (at, x, y, z) => { const m = at.get(keyOf(x, y, z)); return m && PARTS[m.t].room ? m : null; };
export const inShaft = p => Math.hypot(p[0] - Math.round(p[0] / PW) * PW, p[2] - Math.round(p[2] / PW) * PW) < SHAFT;
// May the feet be there?
export function free(at, p) {
  const [x, y, z] = cellOf(p), m = roomAt(at, x, y, z); if (!m) return false; const lx = p[0] - x * PW, lz = p[2] - z * PW, ly = p[1] - (y * PH + FLOOR), ax = Math.abs(lx), az = Math.abs(lz);
  if (ly + TALL > 4.15) { if (Math.hypot(lx, lz) > SHAFT || !roomAt(at, x, y + 1, z)) return false; return true; }
  if (ax > CORNER && az > CORNER) return false; const lim = W / 2 - R - .12, door = (a, b, o) => o < DOOR.w / 2 - R && ly + TALL < DOOR.h && roomAt(at, x + a, y, z + b);
  if (ax > lim && !door(Math.sign(lx), 0, az)) return false; if (az > lim && !door(0, Math.sign(lz), ax)) return false; return true; }
// b: { p, vy }; dir: [x, z] wanted speed; up: -1..1. Returns the room one is in.
export function walk(at, b, dir, up, dt) {
  const n = Math.max(1, Math.ceil(Math.hypot(dir[0], dir[1]) * dt / .12)); for (let i = 0; i < n; i++) for (const k of [0, 2]) { const q = [...b.p]; q[k] += dir[k ? 1 : 0] * dt / n; if (free(at, q)) b.p = q; else { q[1] += .5; if (free(at, q) && inShaft(b.p)) b.p = q; } }
  const [x, y, z] = cellOf(b.p), ly = b.p[1] - (y * PH + FLOOR), below = roomAt(at, x, y - 1, z), above = roomAt(at, x, y + 1, z), sh = inShaft(b.p) && (below || above); b.lift = !!sh && (ly > .02 || up !== 0);
  if (sh && (up || ly > .02)) { b.vy = 0; let v = up > 0 && !above && ly > .3 ? 0 : up * 4.6; if (!up) v = ly < .8 ? -1.6 : ly > PH - 1 ? 1.6 : 0; const q = [b.p[0], b.p[1] + v * dt, b.p[2]]; if (!up && ly < .8 && q[1] < y * PH + FLOOR) q[1] = y * PH + FLOOR; if (free(at, q)) b.p = q; else if (v < 0) b.p[1] = y * PH + FLOOR; }
  else { if (up > 0 && ly < .02 && !b.air) { b.vy = 3.6; b.air = true; } if (ly > 0 || b.vy > 0) { b.vy = (b.vy || 0) - 9.5 * dt; const q = [b.p[0], b.p[1] + b.vy * dt, b.p[2]]; if (b.vy < 0 && q[1] < y * PH + FLOOR) { q[1] = y * PH + FLOOR; b.vy = 0; } if (free(at, q)) b.p = q; else b.vy = Math.min(0, b.vy); } if (up <= 0) b.air = false; }
  const c = cellOf(b.p); return roomAt(at, ...c); }
// What the tool works on: the part one looks at through a wall if that needs it, else the room one stands in.
export function toolAt(at, m, look) { const need = o => o && (o.dead ? !o.cut : o.fire > 0 || o.hp < o.max - .5); const k = Math.abs(look[1]) > .75 ? 1 : Math.abs(look[0]) > Math.abs(look[2]) ? 0 : 2, d = [0, 0, 0]; d[k] = Math.sign(look[k]); const n = at.get(keyOf(m.x + d[0], m.y + d[1], m.z + d[2])); if (need(m) && (m.fire > 0 || m.dead || !need(n))) return m; if (need(n)) return n; return need(m) ? m : null; }
// The way for the arrow: the next room towards a part.
export function wayTo(mods, a, b) { const from = new Map([[a, null]]), q = [a]; while (q.length) { const m = q.shift(); if (m === b || !PARTS[b.t].room && m.near.includes(b)) { let k = m; while (from.get(k) && from.get(k) !== a) k = from.get(k); return k; } for (const n of m.near) if (PARTS[n.t].room && !from.has(n)) { from.set(n, m); q.push(n); } } return null; }
