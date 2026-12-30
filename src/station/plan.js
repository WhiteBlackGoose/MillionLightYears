// The plan of the ship: every pressurised volume, window, hatch and stop of the
// transit cars, in metres. y points to the nose, "down" is toward the engines.
// The same plan makes the inner walls, the hull skin around them, what a body
// can bump into, where the camera can go and where a car can ride.
import { Vector3 } from 'three';
export const SCALE = 28;            // metres in one ship unit (hull.js works in ship units)
export const LEGS = 3.94 * SCALE;   // ship centre above the ground when it stands
export const SKIN = .45;            // hull skin outside the inner wall
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), D = Math.PI / 180;
export const polar = (a, r, y = 0) => V(Math.sin(a) * r, y, Math.cos(a) * r);

export const RING_A = { y: 12.6, R: 46, w: 3.3, h: 2.6 }, RING_B = { y: 72.5, R: 26, w: 2.8, h: 2.5 };
export const LIFT_AXIS = { x: 0, z: 2.75, r: 1.1, top: 140.9 }, SPINE = { r: 4.2, y0: -43, y1: 139 }, IRIS = { x: 0, z: -1.15, r: 1.75 };
export const REACH = 80;            // out to the array gimbals, along x

// ---- volumes: hollow shapes, joined where they overlap
export const VOLS = [];
const add = v => { VOLS.push(v); return v; };
const drum = (id, r, y0, y1) => add({ kind: 'drum', id, room: id, x: 0, z: 0, r, y0, y1 });
const tunnel = (id, a, b, w = 1.7, h = 1.7, c = .55) => { const t = b.clone().sub(a), L = t.length(); t.divideScalar(L);
  let up = V(0, 1, 0); up.addScaledVector(t, -up.dot(t)); if (up.lengthSq() < .01) up = V(0, 0, 1); up.normalize();
  return add({ kind: 'tunnel', id, room: id, a, b, L, t, up, side: t.clone().cross(up), w, h, c }); };
const ring = (id, o, c = .6) => add({ kind: 'ring', id, room: id, ...o, c });
const ball = (id, p, r, floor = -1e9) => add({ kind: 'ball', id, room: id, p, r, floor });

export const HUBS = [['dock', 11, -44, -36], ['core', 13, -24, -8], ['atrium', 8.5, 10, 17], ['power', 7, 44, 50], ['science', 7.5, 70, 76], ['defence', 6.5, 96, 101], ['command', 12, 116, 125]];
drum('spine', SPINE.r, SPINE.y0, SPINE.y1);
for (const h of HUBS) drum(...h);
ball('cockpit', V(0, 139, 0), 7, 138);
ring('ringA', RING_A); ring('ringB', RING_B);
for (let k = 0; k < 4; k++) tunnel('spokeA' + k, polar(k * 90 * D, 7, 11.7), polar(k * 90 * D, RING_A.R - RING_A.w + 1.7, 11.7));
for (const k of [1, 3]) tunnel('spokeB' + k, polar(k * 90 * D, 6, 71.7), polar(k * 90 * D, RING_B.R - RING_B.w + 1.6, 71.7));
for (const s of [1, -1]) tunnel(s > 0 ? 'linkN' : 'linkS', V(0, 13.6, s * 46), V(0, 71, s * 26), 1.6, 1.6);
for (const s of [1, -1]) { tunnel(s > 0 ? 'armStar' : 'armPort', V(s * 5.5, 45.7, 0), V(s * (REACH - 3.6), 45.7, 0)); ball(s > 0 ? 'starArray' : 'portArray', V(s * REACH, 45.7, 0), 5, 44); }
for (let k = 0; k < 4; k++) { const a = (45 + 90 * k) * D; tunnel('gunway' + k, polar(a, 5, 97.7), polar(a, 17.5, 97.7)); ball('turret' + k, polar(a, 19.5, 97.7), 3.5, 96); }

// ---- signed distance to the inside: negative within
const oct = (u, v, w, h, c) => { const a = Math.abs(u) - w, b = Math.abs(v) - h, k = (a + b + c) * Math.SQRT1_2; return Math.max(a, b, k); };
export function volDist(v, x, y, z, o = 0) {
  switch (v.kind) {
    case 'drum': return Math.max(Math.hypot(x - v.x, z - v.z) - v.r, v.y0 - y, y - v.y1) - o;
    case 'ring': return oct(Math.hypot(x, z) - v.R, y - v.y, v.w, v.h, v.c) - o;
    case 'ball': return Math.max(Math.hypot(x - v.p.x, y - v.p.y, z - v.p.z) - v.r, v.floor - y) - o;
    default: { const dx = x - v.a.x, dy = y - v.a.y, dz = z - v.a.z, t = dx * v.t.x + dy * v.t.y + dz * v.t.z;
      return Math.max(oct(dx * v.side.x + dy * v.side.y + dz * v.side.z, dx * v.up.x + dy * v.up.y + dz * v.up.z, v.w, v.h, v.c), -t, t - v.L) - o; }
  }
}

// ---- rooms. Ring rooms are arcs [from, to] in degrees (0 at +z, 90 at +x).
const arc = (id, name, ringId, from, to, tone) => ({ id, name, ring: ringId, from: from * D, to: to * D, tone });
export const ROOMS = [
  { id: 'dock', name: 'Dock and cargo', tone: 0xffe6c0 }, { id: 'core', name: 'Antimatter core', tone: 0x9fb4ff }, { id: 'atrium', name: 'Atrium', tone: 0xfff0dc },
  { id: 'power', name: 'Power hub', tone: 0xffdba0 }, { id: 'science', name: 'Science hub', tone: 0xdcecff }, { id: 'defence', name: 'Defence hub', tone: 0xffb8a0 },
  { id: 'command', name: 'Command centre', tone: 0xa8d0ff }, { id: 'cockpit', name: 'Cockpit', tone: 0xc8dcff }, { id: 'spine', name: 'Spine', tone: 0xe8f0ff },
  arc('galley', 'Galley', 'ringA', 8, 45, 0xffe2bc), arc('lounge', 'Lounge', 'ringA', 45, 82, 0xffcf9c),
  arc('gym', 'Gym', 'ringA', 98, 135, 0xf0f4ff), arc('medical', 'Medical bay', 'ringA', 135, 172, 0xe4fbff),
  arc('quarters', 'Crew quarters', 'ringA', 188, 225, 0xffd8b0), arc('wardrobe', 'Wardrobe', 'ringA', 225, 262, 0xf4ecff),
  arc('garden', 'Garden', 'ringA', 278, 315, 0xffe8c8), arc('workshop', 'Workshop', 'ringA', 315, 352, 0xffe0b8),
  arc('lab', 'Laboratory', 'ringB', 12, 78, 0xdaf0ff), arc('observatory', 'Observatory', 'ringB', 102, 168, 0x90a8e8),
  arc('data', 'Data core', 'ringB', 192, 258, 0x90e0ff), arc('hydro', 'Hydroponics', 'ringB', 282, 348, 0xffc8f0),
  { id: 'starArray', name: 'Starboard array', tone: 0xffe0b0 }, { id: 'portArray', name: 'Port array', tone: 0xffe0b0 },
  ...[0, 1, 2, 3].map(k => ({ id: 'turret' + k, name: 'Drone bay ' + (k + 1) + ', ' + (k < 2 ? 'starboard' : 'port'), tone: k % 2 ? 0xffb090 : 0x9adcff })),
  ...[0, 1, 2, 3].map(k => ({ id: 'lobbyA' + k, name: 'Habitat ring', ring: 'ringA', from: (k * 90 - 8) * D, to: (k * 90 + 8) * D, tone: 0xfff0e0 })),
  ...[0, 1, 2, 3].map(k => ({ id: 'lobbyB' + k, name: 'Science ring', ring: 'ringB', from: (k * 90 - 12) * D, to: (k * 90 + 12) * D, tone: 0xe0f0ff })),
];
const TUNNEL_NAME = [[/^spoke/, 'Ring spoke'], [/^link/, 'Ring link'], [/^arm/, 'Array tunnel'], [/^gunway/, 'Drone gallery']];
for (const v of VOLS) if (v.kind === 'tunnel') ROOMS.push({ id: v.id, name: TUNNEL_NAME.find(([r]) => r.test(v.id))[1], tone: 0xeef2ff, tunnel: true });
export const ROOM = Object.fromEntries(ROOMS.map(r => [r.id, r]));
const RINGS = { ringA: RING_A, ringB: RING_B }, turn = a => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
export const ringOf = r => RINGS[r.ring];
export function volAt(p) { let best = VOLS[0], d = 1e9; for (const v of VOLS) { const q = volDist(v, p.x, p.y, p.z) + (v.id === 'spine' ? .6 : 0); if (q < d) { d = q; best = v; } } return best; }
export function roomAt(p) { const v = volAt(p); if (v.kind !== 'ring') return ROOM[v.room]; const a = turn(Math.atan2(p.x, p.z));
  return ROOMS.find(r => r.ring === v.id && (a >= r.from && a < r.to || a - 2 * Math.PI >= r.from)) || ROOMS.find(r => r.ring === v.id); }
export const floorOf = r => r.ring ? RINGS[r.ring].y - RINGS[r.ring].h : (v => v.kind === 'drum' ? v.y0 : v.kind === 'ball' ? v.floor : null)(VOLS.find(v => v.id === r.id));

// ---- irises: closed under gravity, open in free fall so one can fly through.
// Each is a slab of radius R with a round opening; the lift tube passes beside it.
export const HATCHES = [
  ...[...HUBS.slice(1).map(h => h[2]), 138].map(y => ({ p: V(IRIS.x, y - .15, IRIS.z), c: V(0, y - .15, 0), R: SPINE.r + .15, r: IRIS.r })),
  ...[1, -1].map(s => { const y = 70, z = s * (46 - 20 * (y - 13.6) / 57.4); return { p: V(0, y - .15, z), c: V(0, y - .15, z), R: 2.5, r: 1.4 }; }),
];

// ---- the airlock in the dock: a chamber between two doors, and the way out
// through the hull. in, out: the doors' z; w, h: the chamber; dw, dh: doorway.
export const LOCK = { floor: -44, in: -5.9, out: -10.95, w: 1.5, h: 3.2, dw: 1.36, dh: 3.15, mid: V(0, -42.55, -8.3), hook: V(1.2, -42.75, -9.3) };
// Openings without glass, cut into wall and hull like windows.
export const PORTS = [{ p: V(0, -44 + 1.64, -11), n: V(0, 0, -1), up: V(0, 1, 0), side: V(-1, 0, 0), w: 1.4, h: 1.6, round: .3 }];

// ---- windows: p on the inner wall, n outward, up, half width and height
export const WINDOWS = [];
const win = (p, n, w, h, up = V(0, 1, 0)) => { up = up.clone().addScaledVector(n, -up.dot(n)).normalize(); WINDOWS.push({ p, n, up, side: up.clone().cross(n), w, h, round: Math.min(w, h) * .45 }); };
for (const r of ROOMS) if (r.ring && !r.id.startsWith('lobby')) { const g = ringOf(r), n = r.ring === 'ringA' ? 4 : 4, blind = { wardrobe: 1, data: 1 }[r.id]; if (blind) continue;
  for (let k = 0; k < n; k++) { const a = r.from + (r.to - r.from) * (k + .5) / n; win(polar(a, g.R + g.w, g.y + .35), polar(a, 1), r.ring === 'ringA' ? 2.4 : 2.1, 1.05); } }
for (let k = 0; k < 4; k++) { win(polar(k * 90 * D, RING_A.R + RING_A.w, RING_A.y + .3), polar(k * 90 * D, 1), 1.6, 1.3); win(polar(k * 90 * D, RING_B.R + RING_B.w, RING_B.y + .2), polar(k * 90 * D, 1), 1.4, 1.1); }
for (let k = 0; k < 4; k++) { const a = (45 + 90 * k) * D; win(polar(a, 8.5, 13.4), polar(a, 1), 2, 1.5); win(polar(a, 7.5, 73), polar(a, 1), 1.5, 1.1); win(polar(a, 7, 47), polar(a, 1), 1.3, 1); }
for (const v of VOLS) if (v.kind === 'tunnel' && v.L > 25) { const n = Math.floor(v.L / 8.5), diag = v.id.startsWith('link');
  for (let k = 0; k < n; k++) { const p = v.a.clone().addScaledVector(v.t, v.L * (k + .5) / n); for (const s of [1, -1]) win(p.clone().addScaledVector(v.side, s * v.w).addScaledVector(v.up, .1), v.side.clone().multiplyScalar(s), 1.25, .8, v.up);
    if (v.id.startsWith('arm') && k % 2) win(p.clone().addScaledVector(v.up, v.h), v.up.clone(), 1.4, .85, v.t); if (diag && k % 2) win(p.clone().addScaledVector(v.up, v.h), v.up.clone(), 1.1, .8, v.t); } }
for (const y of [1, 23, 32, 58, 85, 108]) for (const a of [90, 270, 180]) win(polar(a * D, SPINE.r, y), polar(a * D, 1), .95, 1.1);
for (let k = 0; k < 11; k++) { const a = (180 + (k - 5) * 25) * D; win(polar(a, 12, 121.3), polar(a, 1), 2.25, 1.9); }
for (const v of VOLS) if (v.kind === 'ball') { const o = v.id === 'cockpit' ? null : v.p.clone().setY(0).normalize();
  const look = (n, w, h) => win(v.p.clone().addScaledVector(n, v.r), n, w, h, Math.abs(n.y) > .95 ? (o || V(0, 0, 1)) : V(0, 1, 0));
  if (!o) { look(V(0, 1, 0), 1.7, 1.7); for (let k = 0; k < 8; k++) { const a = (22.5 + 45 * k) * D; look(polar(a, Math.cos(.95), Math.sin(.95)), 1.35, 1.35); look(polar(a, Math.cos(.33), Math.sin(.33)), 2.05, 1.5); } }
  else { const big = v.r > 4, side = V(o.z, 0, -o.x); look(o.clone(), big ? 1.7 : 1.35, big ? 1.5 : 1.1);
    for (const s of [1, -1]) look(o.clone().multiplyScalar(.42).addScaledVector(side, s * .9).normalize(), big ? 1.6 : 1.05, big ? 1.4 : 1);
    look(o.clone().multiplyScalar(.62).add(V(0, .8, 0)).normalize(), big ? 1.6 : 1.1, big ? 1.2 : .8); if (big) look(V(0, 1, 0), 1.3, 1.3); } }
export function winDist(w, x, y, z, grow = 0) { const dx = x - w.p.x, dy = y - w.p.y, dz = z - w.p.z, n = dx * w.n.x + dy * w.n.y + dz * w.n.z; if (n > 1.6 || n < -2.4) return 9;
  const r = w.round, a = Math.abs(dx * w.side.x + dy * w.side.y + dz * w.side.z) - w.w + r, b = Math.abs(dx * w.up.x + dy * w.up.y + dz * w.up.z) - w.h + r;
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r - grow; }

// ---- transit: one network for every direction. Nodes carry a stop name.
export const NODES = {}, EDGES = [];
const node = (id, p, stop) => { NODES[id] = { id, p, stop, to: [] }; }, edge = (a, b, via = []) => { const A = [NODES[a].p, ...via, NODES[b].p]; let L = 0; for (let i = 1; i < A.length; i++) L += A[i].distanceTo(A[i - 1]); EDGES.push([a, b]); NODES[a].to.push({ b, via, L }); NODES[b].to.push({ b: a, via: [...via].reverse(), L }); };
const RIDE = 1.05, lx = LIFT_AXIS.x, lz = LIFT_AXIS.z; // a rider's middle above the floor
const levels = [...HUBS.map(h => [h[0], h[2]]), ['cockpit', 138]];
levels.forEach(([id, y], i) => { node(id, V(lx, y + RIDE, id === 'cockpit' ? 4.75 : 5.2), id); node('s' + i, V(lx, y + RIDE, lz)); edge(id, 's' + i); if (i) edge('s' + (i - 1), 's' + i); });
for (const [key, g, spokes, hub] of [['A', RING_A, [0, 1, 2, 3], 'atrium'], ['B', RING_B, [1, 3], 'science']]) {
  const y = g.y - g.h + RIDE, hubP = levels.findIndex(l => l[0] === hub);
  const stops = ROOMS.filter(r => r.ring === 'ring' + key).map(r => ({ r, a: (r.from + r.to) / 2 })).sort((p, q) => p.a - q.a);
  stops.forEach(s => node(s.r.id, polar(s.a, g.R, y), s.r.id.startsWith('lobby') && key === 'B' && !(+s.r.id.at(-1) % 2) ? s.r.id : s.r.id));
  stops.forEach((s, i) => { const n = stops[(i + 1) % stops.length], a1 = n.a + (i + 1 === stops.length ? 2 * Math.PI : 0); edge(s.r.id, n.r.id, [1, 2, 3].map(k => polar(s.a + (a1 - s.a) * k / 4, g.R, y))); });
  // Out of the tube, round the hub and down the spoke.
  for (const k of spokes) { const via = k === 0 ? [] : [polar(45 * D * (k === 3 ? -1 : 1), 5.6, y), ...(k === 2 ? [polar(90 * D, 5.6, y), polar(135 * D, 5.6, y)] : [])]; edge(hub, 'lobby' + key + k, [...via, polar(k * 90 * D, 7, y)]); }
}
for (const [k, s] of [[0, 1], [2, -1]]) edge('lobbyA' + k, 'lobbyB' + k, [V(0, 13.6, s * 46), V(0, 71, s * 26)]);
for (const s of [1, -1]) { node(s > 0 ? 'starArray' : 'portArray', V(s * (REACH - 1.5), 44 + RIDE, 0), true); edge('power', s > 0 ? 'starArray' : 'portArray', [polar(s * 45 * D, 5.4, 44 + RIDE), V(s * 5.6, 44 + RIDE, 0)]); }
for (let k = 0; k < 4; k++) { const a = (45 + 90 * k) * D; node('turret' + k, polar(a, 17.3, 96 + RIDE), true); const side = a > Math.PI ? -1 : 1; edge('defence', 'turret' + k, k === 0 || k === 3 ? [polar(a, 5, 96 + RIDE)] : [polar(side * 90 * D, 5.2, 96 + RIDE), polar(a, 5, 96 + RIDE)]); }
for (const n of Object.values(NODES)) n.stop = !/^s\d/.test(n.id);
export const STOPS = ['cockpit', 'command', 'defence', 'turret0', 'turret1', 'turret2', 'turret3', 'science', 'lab', 'observatory', 'data', 'hydro', 'power', 'starArray', 'portArray', 'atrium', 'galley', 'lounge', 'gym', 'medical', 'quarters', 'wardrobe', 'garden', 'workshop', 'core', 'dock'];
// shut(node, edge): ways that must not be taken. Null when there is none left.
export function route(from, to, shut) {
  const dist = { [from]: 0 }, prev = {}, open = new Set([from]);
  while (open.size) { let u = null; for (const k of open) if (u === null || dist[k] < dist[u]) u = k; open.delete(u); if (u === to) break;
    for (const e of NODES[u].to) { if (shut?.(u, e)) continue; const d = dist[u] + e.L; if (d < (dist[e.b] ?? Infinity)) { dist[e.b] = d; prev[e.b] = [u, e]; open.add(e.b); } } }
  if (dist[to] === undefined) return null;
  const legs = []; for (let k = to; k !== from; k = prev[k][0]) legs.unshift(prev[k]);
  const pts = [NODES[from].p.clone()]; for (const [, e] of legs) pts.push(...e.via.map(p => p.clone()), NODES[e.b].p.clone());
  return { pts, L: dist[to] };
}
export const nearestStop = p => { let best = null, d = 1e9; for (const id of [...STOPS, 'lobbyA0', 'lobbyA1', 'lobbyA2', 'lobbyA3', 'lobbyB0', 'lobbyB1', 'lobbyB2', 'lobbyB3']) { const q = NODES[id].p.distanceTo(p); if (q < d) { d = q; best = id; } } return { id: best, d }; };
export const CAPS = V(0, 142, -.9); // the pilot's capsule

// Which rooms open into which: walk every edge of the network and note where
// one space gives way to the next.
export const DOORS = (() => { const D = Object.fromEntries(ROOMS.map(r => [r.id, new Set()])), p = new Vector3(); for (const e of EDGES) { const to = NODES[e[0]].to.find(t => t.b === e[1]), A = [NODES[e[0]].p, ...to.via, NODES[e[1]].p]; let last = null; for (let j = 1; j < A.length; j++) for (let i = 0; i <= 60; i++) { const r = roomAt(p.lerpVectors(A[j - 1], A[j], i / 60))?.id; if (r && last && r !== last) { D[r].add(last); D[last].add(r); } if (r) last = r; } } return D; })();
// The room behind each window, and those one sees through its open doors.
export const behind = w => w.room ??= roomAt(w.p.clone().addScaledVector(w.n, -.4)).id;
// What is to be seen through the windows from a point outside: rooms.
export function throughWindows(eye, far = 42, deep = 24) { const S = new Set(), d = new Vector3();
  for (const w of WINDOWS) { d.copy(eye).sub(w.p); const l = d.length(); if (l > far || d.dot(w.n) < .05) continue; const id = behind(w); S.add(id); if (l < deep) for (const q of DOORS[id] || []) S.add(q); } return S; }
// Rooms that may be in sight from one: two doors on, and along the spine.
export const inSight = id => { const S = new Set([id]); let edge = [id]; for (let i = 0; i < 2; i++) { const next = []; for (const a of edge) for (const b of DOORS[a] || []) if (!S.has(b)) { S.add(b); next.push(b); } edge = next; } return S; };

// The walls round a place as one simple shape, for reflections (surface.js): middle, axes, half sizes; z below 0: a drum.
export function wallsAt(p, { C, H, A }) {
  const v = VOLS.reduce((a, v) => { const d = volDist(v, p.x, p.y, p.z); return !a || d < a.d ? { v, d } : a; }, null).v; A.identity();
  if (v.kind === 'drum') { C.set(v.x, (v.y0 + v.y1) / 2, v.z); H.set(v.r, (v.y1 - v.y0) / 2, -v.r); }
  else if (v.kind === 'ball') { const lo = Math.max(v.floor, v.p.y - v.r), hi = v.p.y + v.r; C.set(v.p.x, (lo + hi) / 2, v.p.z); H.set(v.r * .9, (hi - lo) / 2, -v.r * .9); }
  else if (v.kind === 'ring') { const l = Math.hypot(p.x, p.z) || 1, x = p.x / l, z = p.z / l; C.set(x * v.R, v.y, z * v.R); A.set(x, 0, -z, 0, 1, 0, z, 0, x); H.set(v.w, v.h, 9); }
  else { const t = V().subVectors(p, v.a).dot(v.t); C.copy(v.a).addScaledVector(v.t, t); A.set(v.side.x, v.up.x, v.t.x, v.side.y, v.up.y, v.t.y, v.side.z, v.up.z, v.t.z); H.set(v.w, v.h, 12); } }
