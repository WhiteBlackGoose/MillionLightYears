// The outposts about: their buildings, how they move, defend themselves and
// fall. hostiles.js asks for them each step and lets their craft come out.
import * as T from 'three';
import { buildOutpost } from './outpost-models.js';
import { outpostsOf, siteOf, NAMES } from './combat/outposts.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), ZERO = V(), rnd = (a, b) => a + Math.random() * (b - a), UP = V(0, 1, 0), Zp = V(0, 0, 1);
export const SEEN = { ground: 9e3, space: 9e4 };
const ACC = 12, FAST = 60, HOME = 18e3; // how a station dodges: m/s², m/s, and how far it strays
export function outpostField({ scene, fx, laser, audio, frameOf, O }) {
  let body = null, list = [], seen = '', seed = null; const blasts = [], a = V(), b1 = V(), q1 = new T.Quaternion();
  // What was done to them, by id: kept when one leaves the world, and in the save.
  const wear = new Map(), note = () => { for (const e of list) if (!e.dead && (e.hp < 1 || e.space && e.home && e.p.distanceTo(e.home) > 50)) wear.set(e.id, [+e.hp.toFixed(4), e.space ? e.p.toArray().map(Math.round) : 0, Math.round(e.alarm)]); else wear.delete(e.id); };
  const save = () => { note(); return Object.fromEntries(wear); };
  function load(o) { clear(); wear.clear(); for (const [k, v] of Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 500)) if (Array.isArray(v) && v[0] > 0 && v[0] <= 1) wear.set(k, v); }
  const drop = e => { if (e.model) { scene.remove(e.model.root); e.model.root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); e.model = null; } };
  function clear() { note(); for (const e of list) drop(e); list = []; body = null; seen = ''; blasts.length = 0; }
  // Where one is: ground: in the body's frame; space: beside the body, its axes the system's.
  function settle(b, e0) {
    const e = { ...e0, body: b, p: V(...e0.dir), v: V(), q: new T.Quaternion(), hp: 1, alert: 0, alarm: 0, jink: V(), jinkT: 0, spawnT: rnd(6, 14), fireT: 3, burst: 0, model: null, R: e0.space ? 185 : 80, name: '' };
    if (!e.space) { const s = siteOf(e0, (x, y, z) => b.terrain.hf(x, y, z, 2), b.R, !!b.P.sea && !b.frozen); if (s) { e.p.set(...s.dir); e.q.setFromUnitVectors(UP, e.p); e.q.multiply(q1.setFromAxisAngle(UP, (e.seed % 628) / 100)); e.p.multiplyScalar(b.R + s.h - 1.3 - Math.min(3, (s.h - s.lo) * .5)); } else e.space = true; }
    if (e.space) { e.p.set(...e0.dir).multiplyScalar(b.R + (b.atm?.top || 0) + e0.high); e.home = e.p.clone(); e.q.setFromUnitVectors(Zp, V(-e.p.z, 0, e.p.x).normalize()); e.R = 185; }
    { const w = wear.get(e.id); if (w) { e.hp = w[0]; e.alarm = Math.min(45, +w[2] || 0); if (e.space && Array.isArray(w[1]) && w[1].length === 3 && w[1].every(Number.isFinite) && e.home.distanceTo(b1.set(...w[1])) < HOME * 2) e.p.set(...w[1]); } }
    e.name = NAMES[e.space ? 'space' : 'ground'];
    // What the autopilot and the marks take for a place to go to.
    e.place = { kind: 'post', name: `${e.name} ${'I'.repeat(e.i) || 'I'}`, label: 'Cinder Choir', post: e, home: b, at: V(), get pos() { return world(e, this.at); }, R: e.R, get vel() { return b.vel; } }; return e;
  }
  const world = (e, out) => e.space ? out.copy(e.p).add(e.body.pos) : out.copy(e.p).applyQuaternion(e.body.spinQ).add(e.body.pos);
  // c: { on, body, seed, camPos, dt, now, posts }
  function step(c) {
    const b = c.on && c.body?.terrain ? c.body : null; if (!b) { if (body) clear(); return list; }
    if (b !== body || seed !== c.seed) { clear(); body = b; seed = c.seed; list = outpostsOf(seed, b).map(e => settle(b, e)); }
    let built = false;
    for (const e of list) {
      e.dead = c.posts.dead(e.id); const w = world(e, a), d = w.distanceTo(c.camPos), show = d < SEEN[e.space ? 'space' : 'ground']; e.d = d;
      if (show && !e.model && !built) { built = true; e.model = buildOutpost(e.space ? 'space' : 'ground', e.seed); e.R = e.place.R = e.model.radius; e.model.root.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; }); scene.add(e.model.root); }
      else if (!show && e.model && d > SEEN[e.space ? 'space' : 'ground'] * 1.15) drop(e);
      e.alarm = Math.max(0, e.alarm - c.dt); e.alert += ((e.alarm > 0 ? 1 : 0) - e.alert) * Math.min(1, c.dt * 1.5);
      if (e.model) { const r = e.model.root; r.position.copy(w).sub(c.camPos); if (e.space) r.quaternion.copy(e.q); else r.quaternion.copy(b.spinQ).multiply(e.q); e.model.update(c.now, { hp: e.hp, alert: e.alert, dead: e.dead }); r.updateMatrixWorld();
        if (e.dead) smoulder(e, c); }
      if (e.dead && e.space && e.model) { e.p.addScaledVector(e.v, c.dt); e.q.premultiply(q1.setFromAxisAngle(b1.set(.3, .8, .5).normalize(), c.dt * .03)); }
    }
    for (let i = blasts.length - 1; i >= 0; i--) { const s = blasts[i]; if ((s.t -= c.dt) > 0) continue; blasts.splice(i, 1); boom(s, c); }
    return list;
  }
  const inFx = (e, local, out) => { out.copy(local).applyQuaternion(e.q).add(e.p); if (e.space) out.add(e.body.pos).sub(O()); return out; };
  function smoulder(e, c) { if ((e.smokeT = (e.smokeT || 0) - c.dt) > 0 || e.d > 3000) return; e.smokeT = .22; const s = e.model.solids[Math.random() * e.model.solids.length | 0], p = inFx(e, s.p, V()), u = e.space ? V().randomDirection() : V().copy(e.p).normalize(); p.addScaledVector(u, s.r * .7); fx.puff(e.space ? frameOf() : e.body, p, u.multiplyScalar(e.space ? 4 : 5), e.space ? 1.4 : 2.6, s.r * .3, Math.random() < .4 ? [7, 2, .4] : [.3, .13, .08], { fall: false, grow: 1.8, drag: .4 }); }
  // It goes up piece by piece, from the furnace outward.
  function fall(e) {
    const m = e.model, S = m ? [...m.solids].sort((p, q) => p.p.length() - q.p.length()) : [{ p: V(), r: e.R }], n = Math.min(12, S.length); e.hp = 0;
    for (let i = 0; i < n; i++) { const s = S[Math.floor(i * S.length / n)]; blasts.push({ e, p: s.p.clone(), r: s.r * 1.9, t: i * .24 + Math.random() * .2 }); }
    blasts.push({ e, p: V(), r: e.R * 1.5, t: 3.3, last: true }); if (e.space) { e.v.multiplyScalar(.3).add(V().randomDirection().multiplyScalar(6)); }
  }
  function boom({ e, p, r, last }, c) {
    const at = inFx(e, p, V()), f = e.space ? frameOf() : e.body, u = e.space ? V().randomDirection() : V().copy(e.p).normalize(), k = Math.min(1, 900 / (300 + e.d));
    fx.fireball(f, at, u, r, 1, last ? 3.4 : 1.8, 1.6); laser.spray?.(f, at.clone(), u, r * .4, { n: last ? 60 : 16, vmin: 10, vmax: last ? 170 : 70, size: Math.max(.5, r * .045) }); audio.boom(Math.min(1, k * (last ? 1.2 : .6)), last ? 70 : 190); c.shake?.(k * (last ? 1 : .35));
  }
  // A station moves away from what comes at it: sideways, never the same way for long.
  function dodge(e, dt, from) {
    if (e.alarm > 0) { if ((e.jinkT -= dt) < 0) { e.jinkT = rnd(2.6, 5.5); const u = a.copy(e.p).add(e.body.pos).sub(from).normalize(), old = b1.copy(e.jink); do e.jink.randomDirection().addScaledVector(u, -e.jink.dot(u)).normalize(); while (old.dot(e.jink) > .35); if (e.p.distanceTo(e.home) > HOME) e.jink.copy(e.home).sub(e.p).normalize(); }
      e.v.addScaledVector(e.jink, ACC * dt).clampLength(0, FAST); }
    else { const h = a.copy(e.home).sub(e.p), l = h.length(); if (l > 30) h.multiplyScalar(Math.min(40, l * .1) / l); e.v.lerp(h, 1 - Math.exp(-dt * .3)); }
    e.p.addScaledVector(e.v, dt); if (e.v.length() > 8) { q1.setFromUnitVectors(Zp, b1.copy(e.v).normalize()); e.q.slerp(q1, 1 - Math.exp(-dt * .15)); }
  }
  // The way a..b, seen from its middle in its own frame: { t: 0..1 of the way, core } or null.
  function touch(e, from, to, extra = 0) {
    const m = e.model, qi = q1.copy(e.q).invert(), p = a.copy(from).applyQuaternion(qi), q = b1.copy(to).applyQuaternion(qi); let best = null;
    for (const s of m ? [...m.solids, { p: m.core, r: 7 * (e.space ? 3.4 : 1), core: true }] : [{ p: ZERO, r: e.R * .7 }]) { const t = enter(p, q, s.p, s.r + extra); if (t >= 0 && (!best || t < best.t - 1e-9)) best = { t, core: !!s.core }; } return best;
  }
  // Pushes a ball out of its walls: p in the frame of the body (ground) or beside it (space).
  function push(e, p, r) {
    if (!e.model || p.distanceTo(e.p) > e.R + r + 5) return null; const qi = q1.copy(e.q).invert(), x = a.copy(p).sub(e.p).applyQuaternion(qi); let n = null;
    for (const s of e.model.solids) { const d = b1.copy(x).sub(s.p), l = d.length(); if (l < s.r * .92 + r && l > 1e-3) { d.divideScalar(l); x.addScaledVector(d, s.r * .92 + r - l); n = d.clone(); } }
    if (!n) return null; p.copy(x).applyQuaternion(e.q).add(e.p); return n.applyQuaternion(e.q);
  }
  const collide = (p, r) => { let n = null; for (const e of list) if (!e.space) n = push(e, p, r) || n; return n; };
  // Out of which gate, in the frame of e.p.
  const gate = (e, i, out) => { const m = e.model, l = m?.bays; if (!l?.length) return out.copy(e.p).addScaledVector(a.copy(e.p).normalize(), 20); return out.copy(l[i % l.length]).multiplyScalar(1.12).applyQuaternion(e.q).add(e.p); };
  const byId = id => list.find(e => e.id === id) || null;
  return { save, load, step, clear, fall, dodge, touch, push, collide, gate, byId, world, get list() { return list; } };
}
// Where the way p..q first meets the ball, as a part of the way; inside already: 0; never: -1.
export function enter(p, q, c, r) {
  const px = p.x - c.x, py = p.y - c.y, pz = p.z - c.z, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, A = dx * dx + dy * dy + dz * dz, B = px * dx + py * dy + pz * dz, C = px * px + py * py + pz * pz - r * r;
  if (C <= 0) return 0; if (A < 1e-12) return -1; const D = B * B - A * C; if (D < 0) return -1; const t = (-B - Math.sqrt(D)) / A; return t >= 0 && t <= 1 ? t : -1;
}
