// The ship as sections that can be hit: which one a shot strikes, which are
// neighbours, where the crew has to stand to mend one, and where the transit
// cars may still go. Station metres (plan.js); no state here.
import { Vector3 } from 'three';
import { VOLS, ROOMS, HUBS, NODES, EDGES, DOORS, SKIN, STOPS, volDist, roomAt, ringOf, route } from '../station/plan.js';
import { clearance } from '../station/body.js';
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), VOL = Object.fromEntries(VOLS.map(v => [v.id, v]));
// The spine and the steep links have no floor to stand on: what hits them
// counts for the deck or the ring next to it.
const NOT = new Set(['spine', 'linkN', 'linkS']);
export const SECTIONS = ROOMS.map(r => r.id).filter(id => !NOT.has(id)), IS = new Set(SECTIONS), ROOMOF = Object.fromEntries(ROOMS.map(r => [r.id, r]));
export const DECKS = [...HUBS.map(h => ({ id: h[0], y: h[2] })), { id: 'cockpit', y: 138 }];
export const deckOf = y => { let k = 0; while (k < DECKS.length - 1 && DECKS[k + 1].y <= y + .3) k++; return DECKS[k].id; };

// Next to each other: through a door, or through the hatch between two decks.
export const NEXT = (() => { const N = Object.fromEntries(SECTIONS.map(id => [id, new Set()])); for (const a of SECTIONS) for (const b of DOORS[a] || []) if (IS.has(b)) { N[a].add(b); N[b].add(a); }
  for (let i = 1; i < DECKS.length; i++) { N[DECKS[i].id].add(DECKS[i - 1].id); N[DECKS[i - 1].id].add(DECKS[i].id); } return N; })();

export function sectionAt(p) { const id = roomAt(p).id; if (id === 'spine') return deckOf(p.y); if (id === 'linkN' || id === 'linkS') return 'lobby' + (p.y < 42 ? 'A' : 'B') + (id === 'linkN' ? 0 : 2); return id; }
const mids = {};
export function middle(id) { if (mids[id]) return mids[id]; const v = VOL[id], r = ROOMOF[id]; if (r.ring) { const g = ringOf(r), a = (r.from + r.to) / 2; return mids[id] = V(Math.sin(a) * g.R, g.y, Math.cos(a) * g.R); }
  return mids[id] = v.kind === 'drum' ? V(v.x, (v.y0 + v.y1) / 2, v.z) : v.kind === 'ball' ? v.p.clone() : v.a.clone().lerp(v.b, .5); }

// ---- what a shot meets: the rooms' skin, and the plating that stands further out
const PLATE = [[-92, -58, 27, 'dock'], [-58, -30, 31, 'dock'], [-30, -5, 29, 'core'], [112, 127, 16.5, 'command']];
const plate = (q, x, y, z) => Math.max(Math.hypot(x, z) - q[2], q[0] - y, y - q[1]);
const skinDist = (x, y, z) => { let d = 1e9; for (const v of VOLS) { const q = volDist(v, x, y, z, SKIN); if (q < d) d = q; } for (const q of PLATE) { const k = plate(q, x, y, z); if (k < d) d = k; } return d; };
const MID = V(0, 34, 0), REACH = 130, H = .05;
// Where the way from a to b first meets the ship: { p, n, id, t } or null.
export function strike(a, b) {
  const d = b.clone().sub(a), L = d.length(); if (!(L > 0)) return null; d.divideScalar(L);
  const m = MID.clone().sub(a), along = m.dot(d), off = m.lengthSq() - along * along; if (off > REACH * REACH) return null;
  const h = Math.sqrt(REACH * REACH - off); let t = Math.max(0, along - h); const end = Math.min(L, along + h), p = V();
  for (let i = 0; i < 90 && t <= end; i++) { p.copy(a).addScaledVector(d, t); const q = skinDist(p.x, p.y, p.z);
    if (q < .06) { const n = V(skinDist(p.x + H, p.y, p.z) - skinDist(p.x - H, p.y, p.z), skinDist(p.x, p.y + H, p.z) - skinDist(p.x, p.y - H, p.z), skinDist(p.x, p.y, p.z + H) - skinDist(p.x, p.y, p.z - H)); if (n.lengthSq() < 1e-9) n.copy(d).negate(); n.normalize();
      const s = PLATE.find(o => plate(o, p.x, p.y, p.z) < .2); return { p, n, id: s ? s[3] : sectionAt(p), t: t / L }; }
    t += Math.max(q, .05); }
  return null;
}

// Where one stands to mend the damage done at p: on the section's own floor,
// near the wall that was hit, out of the way of the transit ring.
export function spotFor(id, p, solids = null) {
  const v = VOL[id], r = ROOMOF[id], c = [], up = 1.05, a0 = Math.atan2(p.x - (v?.x || 0), p.z - (v?.z || 0));
  const fan = f => { for (let k = 0; k < 24; k++) f((k % 2 ? 1 : -1) * Math.ceil(k / 2)); };
  if (r.ring) { const g = ringOf(r), pad = 1.7 / g.R, mid = (r.from + r.to) / 2; let a = Math.atan2(p.x, p.z); a = mid + Math.atan2(Math.sin(a - mid), Math.cos(a - mid)); a = clamp(a, r.from + pad, r.to - pad);
    for (const u of [g.w - 1.1, g.w - 1.7, -(g.w - 1.1), .8]) fan(k => { const b = clamp(a + k * .9 / g.R, r.from + pad, r.to - pad); c.push(V(Math.sin(b) * (g.R + u), g.y - g.h + up, Math.cos(b) * (g.R + u))); }); }
  else if (v.kind === 'drum') for (const off of [1.1, 1.8, 2.8]) fan(k => { const a = a0 + k * .16, R = v.r - off; c.push(V(v.x + Math.sin(a) * R, v.y0 + up, v.z + Math.cos(a) * R)); });
  else if (v.kind === 'ball') { const a = Math.atan2(p.x - v.p.x, p.z - v.p.z), y = v.floor + up, R = Math.sqrt(Math.max(1, v.r ** 2 - (v.floor - v.p.y) ** 2)); for (const off of [1, 1.4, 1.9]) fan(k => { const b = a + k * .2; c.push(V(v.p.x + Math.sin(b) * (R - off), y, v.p.z + Math.cos(b) * (R - off))); }); }
  else { const t = clamp(p.clone().sub(v.a).dot(v.t), 1.2, v.L - 1.2), s = Math.sign(p.clone().sub(v.a).dot(v.side)) || 1; for (const u of [s * (v.w - .75), 0]) fan(k => c.push(v.a.clone().addScaledVector(v.t, clamp(t + k * .8, 1.2, v.L - 1.2)).addScaledVector(v.side, u).setY(v.a.y - v.h + up))); }
  let best = null, score = 1e9;
  c.forEach((q, i) => { const free = -clearance(q.x, q.y, q.z, 0, solids); if (free < .4 || roomAt(q).id !== id) return; let s = i * .02; const stop = NODES[id]; if (stop) s += Math.max(0, 2.6 - stop.p.distanceTo(q)) * 3; if (s < score) { score = s; best = q; } });
  return best || (solids ? spotFor(id, p) : (NODES[id]?.p || middle(id)).clone());
}
// The wall beside such a place, at chest height: where it burns and sparks.
export function wallAt(id, at) {
  const v = VOL[id], r = ROOMOF[id], d = V(at.x - (v?.p?.x ?? v?.x ?? 0), 0, at.z - (v?.p?.z ?? v?.z ?? 0)); if (v?.kind === 'tunnel') { const s = at.clone().sub(v.a).dot(v.side); d.copy(v.side).multiplyScalar(s < 0 ? -1 : 1); }
  else if (r.ring && Math.hypot(at.x, at.z) < ringOf(r).R) d.negate(); d.normalize();
  const p = at.clone(); for (let i = 0; i < 60; i++) { p.addScaledVector(d, .08); let q = 1e9; for (const o of VOLS) q = Math.min(q, volDist(o, p.x, p.y, p.z)); if (q > -.12) break; } return { p, n: d.negate() };
}

// ---- transit: not through a section that is hurt, no stop in it or beside it
const pass = new Map();
export function passes(a, e) { const k = a + '>' + e.b; if (pass.has(k)) return pass.get(k); const S = new Set(), A = [NODES[a].p, ...e.via, NODES[e.b].p], p = V(); for (let j = 1; j < A.length; j++) for (let i = 0; i <= 40; i++) { const id = roomAt(p.lerpVectors(A[j - 1], A[j], i / 40)).id; if (IS.has(id)) S.add(id); } pass.set(k, S); return S; }
export const beside = bad => { const S = new Set(bad); for (const id of bad) for (const n of NEXT[id] || []) S.add(n); return S; };
// The way of a car round everything in bad (section ids), or null.
export function safeRoute(from, to, bad) { if (!bad?.size) return route(from, to); const no = beside(bad); if (no.has(from) || no.has(to)) return null; return route(from, to, (a, e) => { for (const id of passes(a, e)) if (bad.has(id)) return true; return false; }); }
// By hand along the same way: never refused. To the deck of the stop wanted;
// from there every room can be walked to.
export const climbTo = to => deckOf(NODES[to].p.y);
export const openStops = (from, bad) => STOPS.filter(id => id !== from && safeRoute(from, id, bad));
export { EDGES };
