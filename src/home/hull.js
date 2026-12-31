// The walls of a station of one's own as the body code wants them: how far it is to the next wall, inside and outside,
// furniture as solids, the airlock and the ground. Everything in the station's metres. No graphics.
import { Quaternion, Vector3 } from 'three';
import { Solids } from '../station/body.js';
import { DIRS, W, H, FLOOR, at, isRoom, round, cellOf } from './site.js';
import { ITEMS } from './catalog.js';
import { FIT_SOLIDS } from './fit-solids.js';
import { SHAFT, DOOR, TURN, inShaft } from './walk.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), { max, min, abs, hypot } = Math, Y = V(0, 1, 0);
export const TOP = FLOOR + 4.17, IN = 3.36, LOCKER = { floor: FLOOR, in: -2.3, out: -3.55, w: 1.15, h: 2.85, dw: 1.05, dh: 2.75, far: -7.2, deep: 1.1, mid: V(0, FLOOR + 1.32, -3), hook: V(.95, FLOOR + 1.2, -3.75), front: V(0, FLOOR + 1.35, -8), apron: -4.1 };
export const HELM = [2.35, FLOOR, -2.25];
const box = (x, y, z, a, b, c) => max(abs(x) - a, abs(y) - b, abs(z) - c), tube = (u, v, w, r, l) => max(hypot(u, v) - r, abs(w) - l);
export class Hull {
  constructor(site) { this.lock = LOCKER; this.build(site); }
  build(s) {
    this.site = s; this.grid = new Map(); this.solids = new Solids(); for (const r of s.rooms) this.grid.set(r[1] + ' ' + r[2] + ' ' + r[3], { r, x: r[1] * W, y: r[2] * H, z: r[3] * W, room: isRoom(r[0]), rd: round(r[0]), way: DIRS.map(([a, b, c]) => { const q = at(s, r[1] + a, r[2] + b, r[3] + c); return !!q && isRoom(r[0]) && isRoom(q[0]); }), next: DIRS.map(([a, b, c]) => !!at(s, r[1] + a, r[2] + b, r[3] + c)) });
    const q = new Quaternion(); for (const it of s.items) { const i = ITEMS[it[0]], [w, h, d] = i.s, n = V(0, 0, 1).applyAxisAngle(Y, it[4] * TURN); q.setFromAxisAngle(Y, it[4] * TURN); if (it[0] === 'rug' || i.on === 'ceiling' || i.on === 'wall' && d < .22) continue;
      if (i.on === 'wall') { this.solids.box(V(it[1] + n.x * d / 2, it[2], it[3] + n.z * d / 2), q.clone(), w / 2, h / 2, d / 2); continue; }
      const top = i.sit || i.lie || h; if (it[0] === 'stairs') this.ramp(it, w, h, d, q.clone()); else { this.solids.box(V(it[1], it[2] + top / 2, it[3]), q.clone(), w / 2, top / 2, d / 2); if (i.sit && h > i.sit + .1) this.solids.box(V(it[1] - n.x * (d / 2 - .07), it[2] + (h + top) / 2, it[3] - n.z * (d / 2 - .07)), q.clone(), w / 2, (h - top) / 2, .07); } }
    for (const r of s.rooms) for (const [x, y, z, a, b, c] of FIT_SOLIDS[r[0]] || []) this.solids.box(V(r[1] * W + x, r[2] * H + y, r[3] * W + z), new Quaternion(), a, b, c);
    this.solids.box(V(HELM[0], HELM[1] + .5, HELM[2]), q.clone().setFromAxisAngle(Y, -Math.PI / 4), .62, .5, .3); }
  // Steps are a slope to the feet.
  ramp(it, w, h, d, q) { const qi = q.clone().invert(), t = V(), c = V(it[1], it[2] + h / 2, it[3]), l = hypot(h, d); this.solids.add({ c, reach: hypot(w, h, d) / 2, dist: (x, y, z) => { t.set(x - c.x, y - c.y, z - c.z).applyQuaternion(qi); return max(box(t.x, t.y, t.z, w / 2, h / 2, d / 2), (t.y * d + t.z * h) / l); } }); }
  near(x, y, z) { const out = [], i = Math.round(x / W), j = Math.floor((y - FLOOR) / H + 1e-3), k = Math.round(z / W); for (const [a, b, c] of NEAR) { const g = this.grid.get((i + a) + ' ' + (j + b) + ' ' + (k + c)); if (g) out.push(g); } return out; }
  // Inside: negative while there is room.
  clear(x, y, z, solids = null) {
    let d = 1e9; for (const g of this.near(x, y, z)) { if (!g.room) continue; const a = x - g.x, b = y - g.y, c = z - g.z, low = FLOOR - b;
      d = min(d, g.rd > 3 ? max(low, b > .9 ? hypot(a, (b - .9) / .7, c) - g.rd + .12 : hypot(a, c) - g.rd + .12) : g.rd ? max(low, hypot(a, b + .68, c) - g.rd + .05) : max(abs(a) - IN, abs(c) - IN, low, b - TOP));
      if (g.way[0]) d = min(d, this.pass(a, b, c)); if (g.way[1]) d = min(d, this.pass(-a, b, c)); if (g.way[4]) d = min(d, this.pass(c, b, a)); if (g.way[5]) d = min(d, this.pass(-c, b, a));
      if (g.way[2]) d = min(d, max(hypot(a, c) - SHAFT - .12, -.5 - b, b - H - .5)); if (g.way[3]) d = min(d, max(hypot(a, c) - SHAFT - .12, -H - .5 - b, b - .5)); }
    if (solids) for (const s of solids.near(x, y, z)) d = max(d, -s.dist(x, y, z)); return d; }
  // From the middle of a room through the door and the tube beyond, along u.
  pass(u, v, w) { const low = FLOOR - v, side = 1.2 - u; return min(max(abs(w) - DOOR.w / 2, low, v - FLOOR - DOOR.h, side, u - W + 1.2), max(hypot(w, v + .68) - 1.76, low, 3.75 - u, u - W + 3.75)); }
  // Outside: positive while there is room.
  out(x, y, z) { let d = this.site.kind === 'ground' ? y - FLOOR + .2 : 1e9; for (const g of this.near(x, y, z)) { const a = x - g.x, b = y - g.y, c = z - g.z; if (g.r[0] === 'truss') { const q = [abs(a), abs(b), abs(c)]; for (const i of [0, 1, 2]) if (!i || g.next[i * 2] || g.next[i * 2 + 1]) d = min(d, max(q[i] - 3.5, q[(i + 1) % 3] - .7, q[(i + 2) % 3] - .7)); } else d = min(d, g.rd > 3 ? max(hypot(a, b > .6 ? (b - .6) / .75 : 0, c) - g.rd - .12, -2.45 - b) : g.rd ? hypot(a, b + .68, c) - 2.55 : box(a, b, c, 3.78, 2.45, 3.78));
      for (const i of [0, 1, 4, 5]) if (g.next[i]) { const s = i % 2 ? -1 : 1, u = (i < 2 ? a : c) * s, w = i < 2 ? c : a; d = min(d, g.way[i] ? tube(w, b + .68, u - W / 2, 2.3, W / 2 - 2) : max(abs(w) - .7, abs(b) - .7, abs(u - W / 2) - W / 2 + 2)); } for (const i of [2, 3]) if (g.next[i]) d = min(d, tube(a, c, abs(b) - H / 2 + (i === 2 ? (b < 0 ? 99 : 0) : b > 0 ? 99 : 0), 1.7, H / 2)); }
    return d; }
  room(p) { const c = cellOf(p.x, p.y, p.z), g = this.grid.get(c.join(' ')); return g?.room ? g : null; }
  // Afloat and pushing along a (a unit vector) up or down near an opening: how far it is to its middle, so that
  // one who lies across it slips through instead of catching on the rim. Or null.
  guide(p, a) {
    const g = this.room(p), w = min(1, (abs(a.y) - .45) * 3); if (!g || w <= 0) return null;
    const x = g.x - p.x, z = g.z - p.z, b = p.y - g.y; if (hypot(x, z) > 1.8 || !(a.y > 0 ? g.way[2] : g.way[3] || g.way[2] && b > 1.4)) return null;
    return { x, z, w }; }
  // Between the decks a beam carries one: whether p is in it, and the floor to stand on there.
  beam(p) { const g = this.room(p); if (!g || !inShaft([p.x, 0, p.z])) return null; const up = g.way[2], down = g.way[3]; return up || down ? { up, down, floor: g.y + FLOOR } : null; }
}
const NEAR = []; for (const a of [0, -1, 1]) for (const b of [0, -1, 1]) for (const c of [0, -1, 1]) NEAR.push([a, b, c]);
