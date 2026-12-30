// A station (or a ground base) of one's own as it is planned. rooms: [type, x, y, z, wall, floor, windows, wide], the dock first;
// items: [kind, x, y, z, turn, tint], in the station's metres, turn in steps of 15 degrees. No graphics, no network.
import { ROOMS, ITEMS, WALLS, FLOORS, TINTS } from './catalog.js';
import { put as store, take, has, sum } from '../game/rules.js';
import { MOST_LIGHT } from './lights.js';
import { HOLD } from '../game/goods.js';
const int = Number.isInteger;
export const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], W = 10, H = 6.4, SIZE = 7, FLOOR = -2.1; // rooms are SIZE wide and stand W (and H) apart; tubes join them
export const KINDS = { space: { x: 5, y: 3, z: 5 }, ground: { x: 5, y: 3, z: 5 } }, MOST = 90, MOST_ITEMS = 400;
// Parts with a front, and which way it is: r[8], quarters to the left from +z (none: 0).
export const FACING = new Set(['pulse', 'rail', 'missile', 'flak', 'bay']), WAYS = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]], wayOf = n => Math.max(0, WAYS.findIndex(w => w[0] === n[0] && w[2] === n[2] && !n[1])); // Behind it the light of the room (lights.js): r[9].
const extra = (r, d, l) => { d = FACING.has(r[0]) && int(d) && d > 0 && d < 4 ? d : 0; l = int(l) && l > 0 && l < MOST_LIGHT ? l : 0; r.length = 8; if (d || l) r.push(d); if (l) r.push(l); };
export const DOCK = ['core', 0, 0, 0, 0, 0, 0, 0];
const of = (l, i) => int(i) && i >= 0 && i < l.length, near = (v, l) => Number.isFinite(v) && Math.abs(v) <= l, own = (o, k) => typeof k === 'string' && !!o[k];
export const fresh = kind => ({ v: 2, kind: kind === 'ground' ? kind : 'space', rooms: [[...DOCK]], items: [], due: {} });
export const at = (s, x, y, z) => s.rooms.find(r => r[1] === x && r[2] === y && r[3] === z);
export const isRoom = t => t === 'core' || !!ROOMS[t]?.room;
// Round ones: the glass observatory, and the small crossing of tubes.
export const round = t => t === 'dome' ? 3.4 : t === 'tube' ? 2.35 : 0;
// Which window a side has: null, 'round' or 'wide' (a bit turns the usual one round). i: see DIRS.
export function pane(r, i) { const q = ROOMS[r[0]]; if (((r[6] >> i & 1) === 1) === !!(q?.view && i !== 3)) return null; return (r[7] >> i & 1) !== (q?.view ? 1 : 0) ? 'wide' : 'round'; }
export function paned(r, i, how) { const now = pane(r, i), q = ROOMS[r[0]], w = !!now !== !!how ? r[6] ^ (1 << i) : r[6], o = how ? (how === 'wide') !== !!q?.view ? r[7] | (1 << i) : r[7] & ~(1 << i) : r[7]; return { w, o }; }
export const cellOf = (x, y, z) => [Math.round(x / W), Math.floor((y - FLOOR) / H + 1e-3), Math.round(z / W)];
export const within = (kind, x, y, z) => { const k = KINDS[kind]; return Math.abs(x) <= k.x && Math.abs(z) <= k.z && y <= k.y && y >= (kind === 'ground' ? 0 : -k.y); };
// What holds together with the dock. through: only by way of rooms one can walk.
export function joined(s, through = false) { const seen = new Set([s.rooms[0]]), q = [s.rooms[0]]; while (q.length) { const r = q.pop(); if (through && !isRoom(r[0])) continue; for (const [a, b, c] of DIRS) { const n = at(s, r[1] + a, r[2] + b, r[3] + c); if (n && !seen.has(n)) { seen.add(n); q.push(n); } } } return seen; }
export function whyNot(s, t, x, y, z) {
  if (!own(ROOMS, t) || ![x, y, z].every(int)) return 'Not here'; const q = ROOMS[t]; if (!within(s.kind, x, y, z)) return s.kind === 'ground' && y < 0 ? 'Not under the ground' : 'Too far out'; if (at(s, x, y, z)) return 'Taken'; if (s.rooms.length >= MOST) return 'The station is full';
  if (t === 'dome' && at(s, x, y + 1, z) || at(s, x, y - 1, z)?.[0] === 'dome') return 'Not on top of the glass'; if (q.ground && (s.kind !== 'ground' || y !== 0)) return 'Only on the ground'; if (!DIRS.some(([a, b, c]) => at(s, x + a, y + b, z + c))) return 'Has to touch another part'; return null; }
export const inRoom = (it, r) => { const c = cellOf(it[1], it[2] + .05, it[3]); return c[0] === r[1] && c[1] === r[2] && c[2] === r[3]; };
const off = (v, k) => Math.abs(v - Math.round(v / W) * W);
export function whyNotItem(s, k, x, y, z) { if (!own(ITEMS, k) || ![x, y, z].every(v => near(v, 60))) return 'Not here'; if (s.items.length >= MOST_ITEMS) return 'Enough furniture'; const r = at(s, ...cellOf(x, y + .05, z)); return r && isRoom(r[0]) && off(x) <= 3.5 && off(z) <= 3.5 ? null : 'Not here'; }
// How it goes: power, air, and what works. A station without air for a room or without power works slower.
export function state(s) {
  const o = { give: 4, use: 0, air: 3, rooms: 0, beds: 0, store: 0, craft: false, lab: false, spy: false, capsule: 0, mend: 0, guns: 0, makes: {} }, way = joined(s, true); // the dock itself: a little power and air
  for (const r of s.rooms) { const q = ROOMS[r[0]]; if (isRoom(r[0]) && r[0] !== 'tube') o.rooms++; if (!q) continue; o.give += q.give || 0; o.use += q.use || 0; if (q.room && !way.has(r)) continue; o.air += q.air || 0; o.beds += q.beds || 0; o.store += q.store || 0; o.craft ||= !!q.craft; o.lab ||= !!q.lab; o.spy ||= !!q.spy; o.capsule += q.capsule ? 2 : 0; o.mend += q.mend || 0; if (['pulse', 'rail', 'missile', 'flak', 'bay'].includes(r[0])) o.guns++; for (const [g, t] of Object.entries(q.makes || {})) o.makes[g] = (o.makes[g] || 0) + 1 / t; }
  for (const i of s.items) o.beds += ITEMS[i[0]].bed || 0;
  o.power = o.use > o.give ? o.give / o.use : 1; o.fresh = o.rooms > o.air ? o.air / o.rooms : 1; o.pace = o.power * o.fresh; if (o.power < 1) o.lab = o.spy = false; return o; }
const back = (hold, of) => { for (const [k, n] of Object.entries(of)) store(hold, k, n); };
// One change of the plan. hold: pays for it and gets it back; null: free. Gives why not, or null.
export function change(s, o, hold) {
  if (!o || typeof o !== 'object') return 'Not here'; const pay = cost => !hold || take(hold, cost);
  if (o.k === 'room') { const w = whyNot(s, o.t, o.x, o.y, o.z); if (w) return w; if (!pay(ROOMS[o.t].of)) return 'Not enough material'; s.rooms.push([o.t, o.x, o.y, o.z, of(WALLS, o.a) ? o.a : 0, of(FLOORS, o.b) ? o.b : 0, 0, 0]); extra(s.rooms.at(-1), o.d, o.l); return null; }
  // Moves a part with all that is in it, or lays a whole plan (only where building is free).
  if (o.k === 'shift') { const r = at(s, o.x, o.y, o.z), q = Array.isArray(o.to) ? o.to : []; if (!r) return 'Not here'; if (r[0] === 'core') return 'The dock stays'; const t = { ...s, rooms: s.rooms.filter(p => p !== r) }; if (joined(t).size < t.rooms.length) return 'Other parts hang on it'; const w = whyNot(t, r[0], ...q); if (w) return w; const d = [(q[0] - r[1]) * W, (q[1] - r[2]) * H, (q[2] - r[3]) * W]; s.items = s.items.map(i => inRoom(i, r) ? [i[0], cm(i[1] + d[0]), cm(i[2] + d[1]), cm(i[3] + d[2]), ...i.slice(4)] : i); s.rooms = s.rooms.map(p => p === r ? [r[0], ...q, ...r.slice(4)] : p); return null; }
  if (o.k === 'plan') { if (hold) return 'Not here'; const c = clean({ v: 2, kind: s.kind, rooms: o.rooms, items: o.items }); s.rooms = c.rooms; s.items = c.items; return null; }
  if (o.k === 'grav') { s.grav = !!o.on; return null; } // plates in the floors that pull even in free fall
  if (o.k === 'cut') { const r = at(s, o.x, o.y, o.z); if (!r) return 'Not here'; if (r[0] === 'core') return 'The dock stays'; const t = { ...s, rooms: s.rooms.filter(q => q !== r) }; if (joined(t).size < t.rooms.length) return 'Other parts hang on it';
    for (const i of s.items.filter(i => inRoom(i, r))) if (hold) back(hold, ITEMS[i[0]].of); s.items = s.items.filter(i => !inRoom(i, r)); s.rooms = t.rooms; if (hold) back(hold, ROOMS[r[0]].of); return null; }
  if (o.k === 'look') { const r = at(s, o.x, o.y, o.z); if (!r) return 'Not here'; if (o.d !== undefined || o.l !== undefined) extra(r, o.d ?? r[8], o.l ?? r[9]); if (!isRoom(r[0])) return FACING.has(r[0]) ? null : 'Not here'; if (of(WALLS, o.a)) r[4] = o.a; if (of(FLOORS, o.b)) r[5] = o.b; if (int(o.w) && o.w >= 0 && o.w < 64) r[6] = o.w; if (int(o.o) && o.o >= 0 && o.o < 64) r[7] = o.o; return null; } // w: a bit per side that has a window
  if (o.k === 'item') { const w = whyNotItem(s, o.t, o.x, o.y, o.z); if (w) return w; if (!pay(ITEMS[o.t].of)) return 'Not enough material'; s.items.push(item(o)); return null; }
  if (o.k === 'move') { const i = find(s, o.id); if (i < 0) return 'Not here'; const n = { ...o, t: s.items[i][0], l: s.items[i][6] }; if (whyNotItem({ ...s, items: [] }, n.t, o.x, o.y, o.z)) return 'Not here'; s.items[i] = item(n); return null; }
  if (o.k === 'glow') { const i = find(s, o.id); if (i < 0 || !ITEMS[s.items[i][0]].lamp) return 'Not here'; s.items[i].length = 6; if (int(o.l) && o.l > 0 && o.l < MOST_LIGHT) s.items[i].push(o.l); return null; } // the light of a lamp
  if (o.k === 'drop') { const i = find(s, o.id); if (i < 0) return 'Not here'; if (hold) back(hold, ITEMS[s.items[i][0]].of); s.items.splice(i, 1); return null; }
  return 'Not here'; }
const cm = v => Math.round(v * 100) / 100, item = o => [o.t, cm(o.x), cm(o.y), cm(o.z), int(o.r) ? ((o.r % 24) + 24) % 24 : 0, of(TINTS, o.c) ? o.c : 0, ...(int(o.l) && o.l > 0 && o.l < MOST_LIGHT && ITEMS[o.t].lamp ? [o.l] : [])];
// An item is known by what it is and where it stands (two players may change the list at once).
export const idOf = i => i.slice(0, 4).join(' '), find = (s, id) => s.items.findIndex(i => idOf(i) === id);
export function clean(o) {
  if (!o || typeof o !== 'object') return null; const s = fresh(o.kind), rest = (Array.isArray(o.rooms) ? o.rooms : []).slice(0, MOST * 2).filter(r => Array.isArray(r)), look = r => change(s, { k: 'look', x: r[1], y: r[2], z: r[3], a: r[4], b: r[5], w: r[6], o: r[7], ...(r[8] ? { d: r[8] } : {}), ...(r[9] ? { l: r[9] } : {}) }); const old = o.v !== 2; const c = rest.find(r => r[0] === 'core'); if (c) look(['core', 0, 0, 0, c[4], c[5], c[6], c[7]]);
  const over = (r, d) => rest.some(q => q[1] === r[1] && q[2] === r[2] + d && q[3] === r[3]); let left = rest.filter(r => r[0] !== 'core').map(r => old && r[0] === 'dome' && over(r, 1) ? ['hall', ...r.slice(1, 6), 63] : r), n; do { n = left.length; left = left.filter(r => { if (change(s, { k: 'room', t: r[0], x: r[1], y: r[2], z: r[3] })) return true; look(r); return false; }); } while (left.length && left.length < n);
  for (const i of (Array.isArray(o.items) ? o.items : []).slice(0, MOST_ITEMS)) if (Array.isArray(i)) change(s, { k: 'item', t: i[0], x: i[1] + (old ? 3 * Math.round(i[1] / 7) : 0), y: i[2] + (old ? 1.8 * Math.floor((i[2] + 2.101) / 4.6) : 0), z: i[3] + (old ? 3 * Math.round(i[3] / 7) : 0), r: i[4], c: i[5], l: i[6] });
  for (const [k, v] of Object.entries(o.due && typeof o.due === 'object' ? o.due : {})) if (own(ALL, k) && v > 0 && v < 1) s.due[k] = v; if (typeof o.body === 'string' && o.body.length < 61) s.body = o.body; if (typeof o.type === 'string' && o.type.length < 25) s.type = o.type; if (o.grav === true) s.grav = true; return s; }
const ALL = Object.assign(Object.create(null), ...Object.values(ROOMS).map(r => r.makes || {}));
export const holdSize = sites => HOLD + Object.values(sites).reduce((a, s) => a + (s ? state(s).store : 0), 0);
// Works for dt seconds: goods into the hold. True when something was made.
export function work(s, hold, dt, size = HOLD, faster = {}) { const q = state(s); let any = false; for (const [g, r] of Object.entries(q.makes)) { const n = (s.due[g] || 0) + r * q.pace * dt * (faster[g] || 1), w = Math.floor(n); s.due[g] = n - w; if (w && store(hold, g, w, size)) any = true; } return any; }
export { has, sum };
