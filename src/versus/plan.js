// A station as it is planned: a list of parts [type, x, y, z, plating]. The core is always the first.
import { PARTS, LIMIT, MOST, costOf, isPart } from './parts.js';
export const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const keyOf = (x, y, z) => x + ',' + y + ',' + z;
export const CORE = ['core', 0, 0, -1, 0];
export const fresh = () => [[...CORE]];
export const total = d => d.reduce((s, p) => s + costOf(p[0], p[4]), 0);
export const at = (d, x, y, z) => d.find(p => p[1] === x && p[2] === y && p[3] === z);
export const inside = (x, y, z) => Math.abs(x) <= LIMIT.x && Math.abs(y) <= LIMIT.y && Math.abs(z) <= LIMIT.z;
// All parts that hold together with the core.
export function joined(d, alive = () => true) { const m = new Map(d.map((p, i) => [keyOf(p[1], p[2], p[3]), i])), seen = new Set(alive(0) ? [0] : []), q = [...seen]; while (q.length) { const p = d[q.pop()]; for (const [a, b, c] of DIRS) { const i = m.get(keyOf(p[1] + a, p[2] + b, p[3] + c)); if (i !== undefined && !seen.has(i) && alive(i)) { seen.add(i); q.push(i); } } } return seen; }
export const power = d => d.reduce((s, p) => { s.give += PARTS[p[0]].give || 0; s.use += PARTS[p[0]].use || 0; return s; }, { give: 0, use: 0 });
// Why a part may not go there, or null.
export function whyNot(d, t, x, y, z, budget = Infinity) {
  if (!isPart(t) || t === 'core') return 'Not here'; if (!inside(x, y, z)) return 'Too far out'; if (at(d, x, y, z)) return 'Taken'; if (d.length >= MOST) return 'The station is full';
  if (!DIRS.some(([a, b, c]) => at(d, x + a, y + b, z + c))) return 'Has to touch another part';
  if (PARTS[t].gun && d.some(p => p[1] === x && p[2] === y && p[3] > z)) return 'A gun needs a free view ahead'; if (d.some(p => PARTS[p[0]].gun && p[1] === x && p[2] === y && p[3] < z)) return 'Blocks a gun';
  if (total(d) + costOf(t) > budget) return 'Not enough credits'; return null; }
export function put(d, t, x, y, z, budget) { if (whyNot(d, t, x, y, z, budget)) return d; return [...d, [t, x, y, z, 0]]; }
// Takes a part away, and what would no longer hold.
export function cut(d, x, y, z) { const p = at(d, x, y, z); if (!p || p[0] === 'core') return d; const n = d.filter(q => q !== p), k = joined(n); return n.filter((q, i) => k.has(i)); }
export function plate(d, x, y, z, budget = Infinity) { const p = at(d, x, y, z); if (!p) return d; const q = [...p]; q[4] = (p[4] + 1) % 3; const n = d.map(o => o === p ? q : o); if (total(n) > budget) { q[4] = 0; } return n; }
// One change, as it goes over the network too.
export const change = (d, o, budget) => o?.k === 'put' ? put(d, o.t, o.x, o.y, o.z, budget) : o?.k === 'cut' ? cut(d, o.x, o.y, o.z) : o?.k === 'plate' ? plate(d, o.x, o.y, o.z, budget) : o?.k === 'all' ? clean(o.d, budget) : d;
// Any list from outside: only what could have been built.
export function clean(list, budget = Infinity) { let d = fresh(); if (!Array.isArray(list)) return d; const rest = list.slice(0, MOST * 2).filter(p => Array.isArray(p) && isPart(p[0]) && p.slice(1, 4).every(Number.isInteger)); const c = rest.find(p => p[0] === 'core'); const lift = (p, l) => { for (let i = 0; i < l; i++) d = plate(d, p[1], p[2], p[3], budget); };
  if (c) lift(CORE, [1, 2].includes(c[4]) ? c[4] : 0); let left = rest.filter(p => p[0] !== 'core'), n; do { n = left.length; left = left.filter(p => { const b = d; d = put(d, p[0], p[1], p[2], p[3], budget); if (b === d) return true; lift(p, [1, 2].includes(p[4]) ? p[4] : 0); return false; }); } while (left.length && left.length < n); return d; }
// What a builder should know about the plan.
export function advice(d) { const w = power(d), out = []; if (w.use > w.give) out.push('power'); if (!d.some(p => PARTS[p[0]].gun && p[0] !== 'flak' || p[0] === 'bay')) out.push('guns'); const k = walkable(d); if (d.some((p, i) => PARTS[p[0]].room && !k.has(i))) out.push('way'); return out; }
export const walkable = d => { const m = new Map(d.map((p, i) => [keyOf(p[1], p[2], p[3]), i])), seen = new Set([0]), q = [0]; while (q.length) { const p = d[q.pop()]; for (const [a, b, c] of DIRS) { const i = m.get(keyOf(p[1] + a, p[2] + b, p[3] + c)); if (i !== undefined && !seen.has(i) && PARTS[d[i][0]].room) { seen.add(i); q.push(i); } } } return seen; };
// Ready plans, the most needed first: as much as the budget buys.
const L = {
  mix: 'reactor 0 -1 -1|hall 0 0 0|pulse 1 0 0|pulse -1 0 0|shield 0 1 -1|armor 0 0 1|rail 0 1 0|flak 0 -1 0|mender 1 0 -1|bay -1 0 -1|missile 1 1 0|reactor 0 -1 -2|hall 1 1 -1|hall -1 1 -1|armor 0 0 2|pulse -1 1 0|armor 0 2 -1|armor 1 -1 -1|armor -1 -1 -1|solar 0 0 -2|rail 1 -1 0|solar 1 0 -2|solar -1 0 -2|hall 2 0 -1|shield 1 1 -2|rail 2 0 0|bay -2 0 -1|flak 0 2 0|missile -2 0 0|reactor 0 -2 -1|armor 0 -1 1',
  fort: 'reactor 0 0 -2|hall 0 0 0|armor 0 0 1|rail 1 0 0|pulse -1 0 0|shield 0 1 -1|missile 0 -1 0|pulse 0 1 0|mender 0 -1 -1|armor 1 0 -1|armor -1 0 -1|armor 0 2 -1|reactor 0 -1 -2|rail 1 1 0|pulse -1 1 0|armor 0 0 2|armor 0 1 1|flak 1 -1 0|armor -1 -1 0|missile 2 0 0|mender 0 0 -3|armor 1 1 -1|armor -1 1 -1|pulse -2 0 0|shield 0 -1 -3|rail 0 2 0|solar 0 2 -1|solar 0 1 -3|armor 1 -1 -1|armor -1 -1 -1|missile -1 2 0|armor 2 0 -1|armor -2 0 -1|solar 0 -2 -1',
  hive: 'reactor 0 -1 -1|bay 1 0 -1|bay -1 0 -1|hall 0 0 0|armor 0 0 1|pulse 0 1 0|pulse 1 0 0|bay 0 1 -1|flak -1 0 0|reactor 0 0 -2|shield 0 -1 -2|mender 0 1 -2|bay 1 0 -2|pulse 0 -1 0|armor 0 0 2|bay -1 0 -2|armor 1 1 -1|armor -1 1 -1|solar 1 -1 -1|pulse 1 -1 0|bay 2 0 -1|armor 0 2 -1|solar -1 -1 -1|bay -2 0 -1|pulse 2 0 0|reactor 0 0 -3|missile -2 0 0|flak -1 -1 0|solar 1 0 -3|solar -1 0 -3',
  guns: 'reactor 0 -1 -1|hall 0 0 0|pulse 1 0 0|missile -1 0 0|rail 0 1 0|armor 0 0 1|shield 0 1 -1|missile 0 -1 0|reactor 0 0 -2|missile 1 1 0|pulse -1 1 0|armor 1 0 -1|armor -1 0 -1|rail 2 0 0|flak -2 0 0|armor 0 0 2|mender 0 1 -2|solar 1 1 -1|solar -1 1 -1|rail 1 -1 0|missile -1 -1 0|reactor 0 -1 -2|rail 0 2 0|armor 1 1 -2|missile 2 1 0|pulse -2 1 0|shield -1 0 -2|solar 2 0 -1|solar -2 0 -1|pulse 1 2 0|armor 0 2 -1' };
export const PRESETS = { mix: 'All-rounder', fort: 'Fortress', hive: 'Hive', guns: 'Broadside' };
export function preset(name, budget) { let d = fresh(); for (const s of (L[name] || L.mix).split('|')) { const a = s.replace('!', '').split(' '), n = put(d, a[0], +a[1], +a[2], +a[3], budget), w = power(n), b = power(d); if (w.use > w.give && w.use > b.use) { const free = DIRS.flatMap(([x, y, z]) => n.map(p => [p[1] + x, p[2] + y, p[3] + z])).filter(([x, y, z]) => z < 0 && !whyNot(n, 'solar', x, y, z, budget)).sort((p, q) => p[2] - q[2])[0]; if (!free) continue; let m = put(n, 'solar', ...free, budget); if (power(m).use > power(m).give) continue; d = m; continue; } d = n; }
  // The rest goes into plating: the core first, then the front.
  const order = [d[0], ...d.slice(1).filter(p => PARTS[p[0]].gun || p[0] === 'armor' || p[0] === 'reactor')]; for (const p of order) { const n = plate(d, p[1], p[2], p[3], budget); if (at(n, p[1], p[2], p[3])[4] > p[4]) d = n; } return d; }
