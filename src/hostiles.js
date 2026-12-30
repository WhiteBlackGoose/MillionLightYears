// Hostile and neutral craft in space, turrets and hover drones on the ground.
//
// Only a handful are ever simulated in full, all near the player. Groups are
// born far off (tens of km) and only kept, on a one-second tick, while they
// are on their way to the player; once within NEAR they become ships with
// their own minds: they sprint, make attack runs, break off, strafe, circle
// the player in formation, dodge what is aimed at them, and leave.
//
// They come for the ship (also when it stands and its pilot is aboard or away)
// and for a person on foot; how often and how hard is the world's own threat
// level (combat/threat.js). What a hit does to the ship is not decided here.
// exportState/applyEvent: one player's game thinks for all, others follow.
//
// Space craft live in the frame of the body the player is matched with (its
// position, not its spin); everything on the ground lives in the body's own
// rotating frame, like the terrain and the rover's shots.
import { outpostField } from './outpost-field.js';
import { heavyAt } from './combat/outposts.js';
import * as T from 'three';
import { buildBot } from './bot-models.js';
import { faceDir, dirFace } from './height.js';
import { groundHit } from './combat/ground-hit.js';
import { WEAPONS, BURST, burstDamage, through } from './combat/weapons.js';
import { THREAT, OPEN_SPACE } from './combat/threat.js';
import { boltView } from './combat/bolts.js';

const V = (...a) => new T.Vector3(...a);
const rnd = (a, b) => a + Math.random() * (b - a), ZERO = V(), ID = new T.Quaternion();
const NEAR = 22e3, DROP = 40e3, SHOW = 16e3, MAXB = 480;

// ---- settings: everything off with one switch, or per kind, and how hard
const DEF = { on: false, level: 'normal', traders: true, patrols: true, raiders: true, hunters: true, turrets: true, hover: true };
const KEY = 'afterlight-hostiles';
export const HOST = (() => { try { return { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEF }; } })();
if (HOST.level === 'brutal') HOST.level = 'hard'; // there were four once
export const saveHost = () => { try { localStorage.setItem(KEY, JSON.stringify(HOST)); } catch { } };
// dmg: their damage; err: aim error (rad); miss: how far beside a person a shot goes at most (m), from however far; rate: fire rate; hp: their armour;
// react: how soon they dodge what is aimed at them (s); every: time between
// encounters; max: craft at once; guns: how many fire at the same time; floor: no world is safer than this threat
// (hard: they come everywhere, also to the peaceful ones); nests: ground turrets.
export const LEVELS = {
  easy: { name: 'Easy', guns: 1, pd: .5, dmg: .6, err: .016, miss: 1.25, rate: .6, hp: .7, react: .8, every: 1.2, max: 3, turn: .7, floor: 0, nests: .6 },
  normal: { name: 'Medium', guns: 2, pd: 1, dmg: 1, err: .015, miss: .9, rate: 1, hp: 1, react: .45, every: .5, max: 5, turn: 1, floor: 0, nests: 1 },
  hard: { name: 'Hard', guns: 3, pd: 1.4, dmg: 1, err: .011, miss: .85, rate: 1.2, hp: 1.3, react: .22, every: .4, max: 6, turn: 1.3, floor: 2, nests: 1.5 },
};
// One button for all of it: off, easy, medium, hard, off.
export function nextLevel() { const k = Object.keys(LEVELS), i = HOST.on ? k.indexOf(HOST.level) : -1; HOST.on = i + 1 < k.length; HOST.level = k[HOST.on ? i + 1 : 0]; }
export const KINDS_UI = [
  ['traders', 'Freighters', 'never attack'], ['patrols', 'Patrols', 'only fire back'], ['raiders', 'Raiders', 'strike first, flee when hurt'],
  ['hunters', 'Hunters', 'never give up'], ['turrets', 'Ground turrets', 'static defences'], ['hover', 'Drones', 'on the ground: hover drones, swarms, snipers, walkers'],
];

// v: cruise, sprint: top speed (m/s, relative to the player); acc, sacc:
// m/s^2 normal and sprinting; turn: rad/s. gun: shots/s, m/s, damage, range.
const CLS = {
  dart: { name: 'Raider', hp: 60, v: 900, sprint: 2600, acc: 170, sacc: 420, turn: 3.2, gun: { rate: 5, speed: 2800, dmg: .7, range: 4200, col: [9, 1.4, .8] } },
  wasp: { name: 'Patrol', pd: .7, hp: 110, v: 800, sprint: 2300, acc: 150, sacc: 360, turn: 2.6, gun: { rate: 5, speed: 3000, dmg: 1, range: 4800, col: [1.2, 4, 10] } },
  manta: { name: 'Gunship', pd: 1.3, hp: 280, v: 650, sprint: 1800, acc: 95, sacc: 230, turn: 1.6, gun: { rate: 3.2, speed: 2500, dmg: 2.2, range: 5600, col: [10, 2.5, 6] } },
  brute: { name: 'Hunter', pd: 1.2, hp: 900, v: 520, sprint: 1400, acc: 60, sacc: 160, turn: .95, flares: true, gun: { rate: 2.6, speed: 2300, dmg: 3, range: 6800, col: [10, .8, .5] } },
  hauler: { name: 'Freighter', pd: .4, hp: 450, v: 380, sprint: 900, acc: 30, sacc: 70, turn: .5, gun: { rate: 1.2, speed: 1500, dmg: 0, range: 2500, col: [10, 7, 2], mining: true } },
  turret: { name: 'Turret', hp: 160, turn: 1.7, gun: { rate: 4.5, speed: 900, dmg: 4, range: 650, col: [10, 1.6, .6] } },
  // Two hits of the pistol bring one down, at every level (flat).
  hover: { name: 'Hover drone', flat: true, hp: 24, v: 9, sprint: 19, acc: 12, sacc: 20, turn: 3.4, gun: { rate: 5, speed: 900, dmg: 4.5, range: 480, col: [10, 3, .6] } },
};
Object.assign(CLS, {
  // A swarm of flying mines: one hit each, they burst on whom they reach.
  mite: { name: 'Mite', flat: true, hp: 10, v: 7, sprint: 11, acc: 13, sacc: 18, turn: 7, burst: 11, gun: { rate: 1, speed: 300, dmg: 6, range: 60, col: [10, 2, .5] } },
  // Stays far away, aims for a while (its red line shows where), then one hard shot.
  lancer: { name: 'Lancer', flat: true, hp: 24, v: 7, sprint: 14, acc: 9, sacc: 14, turn: 3, gun: { rate: .25, speed: 1300, dmg: 19, range: 340, col: [11, .8, 2.4], w: .09, len: 26 } },
  // A walker under armour: slow, and its heavy shots are slow enough to step aside.
  crab: { name: 'Walker', hp: 150, v: 5, sprint: 8, acc: 12, sacc: 16, turn: 1.6, gun: { rate: 2.6, speed: 120, dmg: 8, range: 220, col: [11, 5, .6], w: .3, len: 3.2 } },
});
Object.assign(CLS, {
  // Where they all come from (combat/outposts.js, outpost-field.js).
  nest: { name: 'Cinder outpost', post: true, hp: 1400, turn: 0, gun: { rate: 1, speed: 900, dmg: 4, range: 700, col: [11, 3, .6] } },
  forge: { name: 'Cinder foundry', post: true, hp: 4200, v: 0, sprint: 0, pd: .3, turn: 0, gun: { rate: 3, speed: 2600, dmg: 2.4, range: 7500, col: [11, 2.6, .5], w: .5, len: 60 } },
});
// How fast they are, all of them at once: one has to be able to follow and hit them.
// On the ground all of them stay below a sprint (9.5 m/s), and whoever flees is slower still.
export const PACE = { ground: .42, space: .38, flee: .6, fleeSpace: .35, catchUp: 350 };
for (const [k, c] of Object.entries(CLS)) if (c.sprint) { const g = ['hover', 'mite', 'lancer', 'crab'].includes(k), f = g ? PACE.ground : PACE.space; for (const q of ['v', 'sprint', 'acc', 'sacc']) c[q] *= f; c.turn *= .7; }
// What comes over the ground at once: how many of what, and how likely.
export const WAVES = [
  { w: 4, of: n => Array(n).fill('hover') }, { w: 3, of: n => Array(3 + n).fill('mite') },
  { w: 2, of: n => ['lancer', ...Array(n - 1).fill('hover')] }, { w: 2, of: n => ['crab', ...Array(n > 1 ? 2 : 0).fill('mite')] },
];
// stance: passive never fires at you; retaliate only once its group was hit;
// aggressive strikes first and flees when hurt; relentless never stops.
const GROUPS = {
  trader: { w: 3, kinds: () => ['hauler', ...(Math.random() < .5 ? ['wasp'] : [])], stance: k => k === 'wasp' ? 'retaliate' : 'passive' },
  patrol: { w: 2, kinds: () => Array(Math.random() < .5 ? 2 : 3).fill('wasp'), stance: () => 'retaliate' },
  raider: { w: 3, kinds: () => [...Array(Math.random() < .5 ? 2 : 3).fill('dart'), ...(Math.random() < .4 ? ['manta'] : [])], stance: () => 'aggressive' },
  hunter: { w: 1.4, kinds: () => Math.random() < .55 ? ['brute', 'dart', 'dart'] : ['manta', 'manta'], stance: () => 'relentless' },
};
// So many hits on the ship and one has done what it came for: a raid hurts a
// few sections and passes, also when nobody fights back.
// The guns of a craft are made for ships: a person feels each of their shots.
const CRAFT_ON_FOOT = 6;
const ENOUGH = (m, c) => m.dom === 'g' ? 5 : (c.grounded ? 9 : 34) * (m.kind === 'brute' ? 1.6 : 1);
const WILD = { raider: true, hunter: true };
const SET = { trader: 'traders', patrol: 'patrols', raider: 'raiders', hunter: 'hunters' };
const hash = (a, b, c, d) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647 + d * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const strHash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; };

// Closest approach of the segment a->b to the origin.
function segDist(a, b) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l2 = dx * dx + dy * dy + dz * dz; let t = l2 > 0 ? -(a.x * dx + a.y * dy + a.z * dz) / l2 : 0; t = Math.max(0, Math.min(1, t)); const x = a.x + dx * t, y = a.y + dy * t, z = a.z + dz * t; return [Math.sqrt(x * x + y * y + z * z), t]; }
// Time for a shot at speed s (relative to the shooter) to meet a target at r
// moving at w (relative to the shooter); the aim point is r + w t.
function lead(r, w, s) { const a = w.dot(w) - s * s, b = 2 * r.dot(w), c = r.dot(r); if (Math.abs(a) < 1e-6) return Math.max(0, -c / Math.min(-1e-6, b)); const D = b * b - 4 * a * c; if (D < 0) return r.length() / s; const q = Math.sqrt(D), t1 = (-b - q) / (2 * a), t2 = (-b + q) / (2 * a), t = Math.min(t1 > 0 ? t1 : 1e9, t2 > 0 ? t2 : 1e9); return t < 1e9 ? t : r.length() / s; }

export function hostiles(scene, audio, laser) {
  const fx = laser.fx, L = () => LEVELS[HOST.level] || LEVELS.normal;
  const bots = [], groups = [], bolts = [], pool = {};
  let ref = null, refSet = false, lpPrev = null, now = 0, spawnT = rnd(30, 55), hoverT = rnd(25, 45), scanT = 0, craterT = 0, said = 0;
  const lp = V(), vp = V(), gp = V(); let gBody = null, th = THREAT[OPEN_SPACE], follow = false, share = false, ids = 0; const out = [], arr = v => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)];
  const destroyed = new Map(), stats = { hits: 0 };
  // Particles and shards in space ride a non-rotating frame on the
  // reference body (debris frames as laser.js makes them).
  const nullFrame = { name: 'contacts', pos: ZERO, spinQ: ID, g: 0, R: 0, hMax: -1e18, terrain: { edits: { height: () => -1e18 } } };
  const frameOf = r => r ? (r._contacts ||= { name: r.name + ' (contacts)', pos: r.pos, spinQ: ID, g: 0, R: 0, hMax: -1e18, terrain: { edits: { height: () => -1e18 } } }) : nullFrame;
  const O = () => ref ? ref.pos : ZERO;
  const field = outpostField({ scene, fx, laser, audio, frameOf: () => frameOf(ref), O });

  // ---- models, reused per kind
  function takeModel(kind) { const p = pool[kind] ||= []; const m = p.pop() || buildBot(kind); scene.add(m.root); m.root.visible = true; return m; }
  // Through a drone's infrared eye everything of theirs glows.
  const HOT = new T.MeshBasicMaterial({ color: new T.Color(7, 7, 7) });
  function heat(m, on) { m.hot = on; m.root.traverse(o => { if (!o.isMesh || o.material.transparent && !o.cold) return; if (on) { o.cold = o.material; o.material = HOT; } else if (o.cold) { o.material = o.cold; o.cold = null; } }); }
  function dropModel(kind, m) { if (!m) return; if (m.hot) heat(m, false); scene.remove(m.root); (pool[kind] ||= []).push(m); }
  // One of each drawn once (far off) with the first frames: shaders compiled
  // with the real render path, not when the first raider shows up.
  const warmers = ['dart', 'wasp', 'manta', 'brute', 'hauler', 'turret', 'hover', 'mite', 'lancer', 'crab'].map(k => { const m = buildBot(k); m.root.position.set(0, -1e7, 0); m.root.traverse(o => o.frustumCulled = false); scene.add(m.root); return [k, m]; });
  let warmFrames = 4;

  // ---- bolts and muzzle flashes (combat/bolts.js)
  const boltsV = boltView(scene, MAXB + 64), flares1 = [];
  const YA = V(0, 1, 0), XA = V(1, 0, 0), m4 = new T.Matrix4(), q4 = new T.Quaternion(), s3 = V(), c3 = new T.Color(), t0 = V(), t1 = V(), t2 = V(), t3 = V(), Zp = V(0, 0, 1);

  // ---- HUD: brackets on contacts, arrows at the edge for hostiles off screen
  const hud = document.createElement('div'); hud.id = 'contacts'; document.body.append(hud);
  const marks = Array.from({ length: 12 }, () => { const e = document.createElement('div'); e.className = 'ct'; e.innerHTML = '<i></i><b></b><u><s></s></u>'; hud.append(e); return { e, lb: e.querySelector('b'), hp: e.querySelector('s'), br: e.querySelector('i') }; });
  const hitMark = document.createElement('div'); hitMark.id = 'hitmark'; hud.append(hitMark);
  const suitBar = document.createElement('div'); suitBar.id = 'suitbar'; suitBar.innerHTML = 'Suit <u><s></s></u>'; hud.append(suitBar);
  let hitShow = 0;
  const suit = { hp: 100, hitT: -1e9 };

  const stanceHostile = m => m.stance === 'aggressive' || m.stance === 'relentless' || (m.stance === 'retaliate' && m.g?.provoked) || m.dom === 'g';
  const enabledFor = m => HOST.on && (m.post ? true : m.dom === 'g' ? HOST[m.kind === 'turret' ? 'turrets' : 'hover'] : HOST[SET[m.g.type]]);

  function clearAll() { for (const m of bots) dropModel(m.kind, m.model); bots.length = groups.length = bolts.length = flares1.length = streaks.length = 0; lpPrev = null; }
  function clearSpace() { for (let i = bots.length - 1; i >= 0; i--) if (bots[i].dom === 's') { dropModel(bots[i].kind, bots[i].model); bots.splice(i, 1); } groups.length = 0; for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].dom === 's') bolts.splice(i, 1); }
  function clearGround() { for (let i = bots.length - 1; i >= 0; i--) if (bots[i].dom === 'g') { dropModel(bots[i].kind, bots[i].model); bots.splice(i, 1); } for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].dom === 'g') bolts.splice(i, 1); }

  // ---- the reference frame for space craft follows the player's
  // Where the ship and the people are and how they move, in both frames: s (space craft) and g (on the ground).
  const tracks = new Map(), shipV = { g: V() };
  function aim(c, id, kind, w, r, dt) {
    const t = tracks.get(id) || { id, s: { p: V(), p0: V(), v: V(), ref: undefined }, G: { p: V(), p0: V(), v: V() }, fresh: true }; tracks.set(id, t); t.kind = kind; t.r = r; const S = t.s, G = t.G;
    if (S.ref !== ref) { S.ref = ref; S.p.copy(w).sub(O()); } S.p0.copy(S.p); S.p.copy(w).sub(O()); if (t.fresh || S.p.distanceTo(S.p0) > Math.max(3e3, 60e3 * dt)) { S.p0.copy(S.p); S.v.copy(vp); } S.v.copy(vp);
    if (gBody) { G.p0.copy(G.p); G.p.copy(w).sub(gBody.pos).applyQuaternion(gBody.terrain.qi); if (t.fresh || t.b !== gBody || G.p.distanceTo(G.p0) > Math.max(300, 3000 * dt)) { G.p0.copy(G.p); G.v.set(0, 0, 0); } G.v.lerp(t0.copy(G.p).sub(G.p0).divideScalar(Math.max(dt, 1e-4)), 1 - Math.exp(-dt * 8)); }
    t.fresh = false; t.b = gBody; t.g = gBody ? G : null; if (kind === 'ship' && gBody) shipV.g.copy(G.v); c.targets.push(t);
  }
  function rebase(nr) {
    const d = (ref ? ref.pos : ZERO).clone().sub(nr ? nr.pos : ZERO), dv = (ref?.vel || ZERO).clone().sub(nr?.vel || ZERO);
    for (const m of bots) if (m.dom === 's') { m.p.add(d); m.pp.add(d); m.v.add(dv); if (m.cruise) m.cruise.add(dv); }
    for (const g of groups) { g.p.add(d); g.v.add(dv); }
    for (const b of bolts) if (b.dom === 's') { b.p.add(d); b.v.add(dv); }
    if (lpPrev) lpPrev.add(d);
    ref = nr;
  }

  // ---- encounters
  function spawnGroup(type, c, dist) {
    const T0 = GROUPS[type]; if (!T0) return;
    let p = null;
    for (let k = 0; k < 10 && !p; k++) {
      const u = V().randomDirection(); if (c.grounded && c.nb) { const h = c.shipPos.clone().sub(c.nb.pos).normalize(); if (u.dot(h) < .4) u.addScaledVector(h, .7 - u.dot(h)).normalize(); } const q = lp.clone().addScaledVector(u, dist ?? rnd(45e3, 80e3)); let ok = true;
      for (const b of c.bodies) { const bc = b.pos.clone().sub(O()), top = b.R + Math.max(0, b.hMax || 0) + 3000; if (q.distanceTo(bc) < top) { ok = false; break; } }
      if (ok) p = q;
    }
    if (!p) return;
    const to = lp.clone().sub(p).normalize(), side = V().randomDirection().addScaledVector(to, -1).normalize();
    let v;
    if (type === 'trader') v = lp.clone().addScaledVector(side, rnd(3e3, 7e3)).sub(p).setLength(rnd(1500, 2400)).add(vp);
    else v = to.clone().multiplyScalar(type === 'patrol' ? 2200 : 3000).add(vp);
    groups.push({ type, p, v, kinds: T0.kinds(), far: true, tick: 0, provoked: false, n: V().randomDirection(), phase: Math.random() * 6.28, losses: 0, size: 0, age: 0 });
  }
  function materialize(g, c) {
    g.far = false; g.size = g.kinds.length;
    const to = lp.clone().sub(g.p).normalize(), e1 = V().crossVectors(to, Math.abs(to.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), e2 = V().crossVectors(to, e1);
    g.kinds.forEach((kind, i) => {
      const cls = CLS[kind], a = i * 2.4, off = i ? 180 + i * 140 : 0;
      const p = g.p.clone().addScaledVector(e1, Math.cos(a) * off).addScaledVector(e2, Math.sin(a) * off).addScaledVector(to, -i * 120);
      const m = newBot(kind, 's', p, g.v.clone());
      m.g = g; m.stance = GROUPS[g.type].stance(kind); m.idx = i; m.phi = g.phase + i * 6.283 / g.kinds.length;
      if (g.type === 'trader') m.cruise = g.v.clone();
      m.q.setFromUnitVectors(Zp, to);
      bots.push(m);
    });
    const hostile = g.type === 'raider' || g.type === 'hunter';
    if (hostile) { if (now - said > 20) { c.say?.('Warning. Hostile contacts.'); said = now; } c.toast?.(`${g.kinds.length} ${g.type === 'hunter' ? 'hunters' : 'raiders'} inbound`); }
    else c.toast?.(g.type === 'trader' ? 'A freighter is passing' : 'A patrol is coming to look at you');
  }
  function newBot(kind, dom, p, v) {
    const cls = CLS[kind];
    return { kind, cls, dom, p, pp: p.clone(), v, q: new T.Quaternion(), up: V(0, 1, 0), hp: cls.hp * (cls.flat ? 1 : L().hp), maxHp: cls.hp * (cls.flat ? 1 : L().hp), stride: 0, id: ++ids, mode: 'approach', modeT: 0, cool: Math.random(), burst: 0, mi: 0, watched: 0, jinkT: 0, jink: V(), side: V(), bdir: V(), off: 0, rc: 0, hold: 0, phi: 0, alive: true, thrust: 0, boost: 0, alert: 0, model: null, R: 0, hitT: -1e9, flareT: 0, yaw: 0, pitch: 0, age: 0, locks: [] };
  }

  // ---- damage
  function damage(m, amt, fromPlayer, at) {
    if (!m.alive || !(amt > 0)) return;
    m.hitT = now; if (fromPlayer === true) struck(m, amt);
    if (follow) { out.push({ t: 'hurt', id: m.id, a: +amt.toFixed(1) }); return; }
    m.hp -= amt;
    if (fromPlayer) { stats.hits++; if (m.g) m.g.provoked = true; if (m.stance === 'passive' || (m.stance === 'retaliate' && m.hp < m.maxHp * .25) || (m.stance === 'aggressive' && m.hp < m.maxHp * .35)) m.fleeing = true; }
    if (at) sparks(m, at, 30, 1);
    if (m.hp <= 0) kill(m);
  }
  // Every hit is felt: a mark that grows with the row of hits, a rising note.
  let row = 0, rowT = -9;
  function struck(m, amt) { if (now - rowT > 2.5) row = 0; if (now - rowT > .05) { row++; audio.tone(620 * 1.09 ** Math.min(row, 12), .09, .085, 'triangle', 900 * 1.09 ** Math.min(row, 12)); audio.tone(2100, .035, .03, 'square', 1500); } rowT = now; hitShow = 1; hitMark.className = ''; hitMark.style.setProperty('--s', (1 + Math.min(row, 8) * .07).toFixed(2)); m.mine = now; }
  function kill(m) {
    m.alive = false; const i = bots.indexOf(m); if (i >= 0) bots.splice(i, 1); if (share && !follow) out.push({ t: 'dead', id: m.id }); if (m.post) fallen(m.post);
    const f = m.dom === 's' ? frameOf(ref) : m.b, R = Math.max(m.R || 5, 3);
    fx.fireball(f, m.p, m.dom === 'g' ? m.p.clone().normalize() : V(0, 1, 0), R * (m.post ? .8 : 2.4), 1, Math.min(3, 1.2 + R * .02), 1.3);
    sparks(m, m.p, Math.min(1500, 200 + R * 12), 3);
    if (m.dom === 's' && laser.spray) laser.spray(f, m.p.clone(), V().randomDirection(), R * .6, { n: Math.min(60, 10 + R | 0), vmin: 40, vmax: 400 + R * 4, size: Math.max(.4, R * .08) });
    const d = camDist(m); audio.boom(Math.min(1, 40 / (1 + d / 300)), 120); audio.boom(Math.min(.7, 30 / (1 + d / 300)), 500);
    if (m.g) { m.g.losses++; if (m.g.losses * 2 >= m.g.size) for (const o of bots) if (o.g === m.g && o.stance === 'aggressive') o.fleeing = true; }
    if (m.key) destroyed.get(m.b.name)?.add(m.key) ?? destroyed.set(m.b.name, new Set([m.key]));
    if (m.dom === 'g') { const u = V().copy(m.p).normalize(); fx.fireball(f, m.p.clone().addScaledVector(u, .4), u, R * 1.3, 1, .7, 2); laser.spray?.(f, m.p.clone(), u, R * .5, { n: m.kind === 'mite' ? 5 : 14, vmin: 4, vmax: 19, size: .16 }); }
    if (m.mine > now - 2) { hitShow = 2.2; hitMark.className = 'kill'; [0, 1, 2].forEach(i => setTimeout(() => audio.tone([523, 784, 1047][i], .16, .09, 'triangle'), 60 + i * 70)); last.reward?.(m.kind, m.cls.name); }
    dropModel(m.kind, m.model); m.model = null;
  }
  function sparks(m, at, n, k) {
    const f = m.dom === 's' ? frameOf(ref) : m.b, v0 = m.v.clone();
    fx.burst(f, n | 0, (i, o) => { o.p.copy(at); o.v.randomDirection().multiplyScalar(rnd(20, 260) * k).add(v0); o.t = Math.random() * .05 * k; o.life = rnd(.3, 1.1) * Math.sqrt(k); o.size = rnd(.3, .9) * k; o.heat = rnd(.4, 1); o.drag = .6; });
  }
  // The way from..to past m, whose middle was at q and is at p: { t, k: what a hit there counts }, or null.
  function met(m, from, to, q, p, reach, own = true) {
    const a = t0.copy(from).sub(q), b = t1.copy(to).sub(p); if (m.post) { const h = own && field.touch(m.post, a, b, Math.max(0, reach - (m.R || 0))); return h ? { t: h.t, k: h.core ? 3 : 1 } : null; }
    const [d, t] = segDist(a, b); return d < reach ? { t, k: 1 } : null;
  }
  // An outpost has fallen: what stood in the world for it goes up.
  function fallen(e) { field.fall(e); e.gone = true; last.onPost?.(e); }
  let camPos = V(), last = {};
  const worldOf = (m, out) => m.dom === 's' ? out.copy(m.p).add(O()) : out.copy(m.p).applyQuaternion(m.b.spinQ).add(m.b.pos);
  const camDist = m => worldOf(m, t3).distanceTo(camPos);

  // ---- shots
  // own: 1 the player's, 0 theirs. at: where the muzzle is now, for the flash.
  const near1 = d => Math.min(1, .14 + d / 90);
  // A fast bolt may be gone before it was ever in a picture: the streak it
  // leaves shows for a moment where it came from and where it struck.
  const streaks = [], STREAK = .13;
  let probe = null; // for tests: told where shots end
  function streak(s, end) { probe?.(end, s.b); if (!s.own || s.dom === 's' && s.age > .12) return; if (streaks.length > 60) streaks.shift(); const l = s.v.length() || 1, k = Math.min(end.distanceTo(s.from), 90); streaks.push({ dom: s.dom, b: s.b, a: end.clone().addScaledVector(s.v, -k / l), p: end.clone(), v: s.dom === 's' ? vp.clone() : null, col: s.col, w: s.w, t: 0 }); }
  function shoot(dom, b, own, p, dir, v0, gun, dmgK, at, stop = 0) {
    stats.shots = (stats.shots || 0) + 1; if (bolts.length >= MAXB) bolts.shift();
    const v = dir.clone().multiplyScalar(gun.speed).add(v0), w = gun.w || (dom === 's' ? .3 : .06);
    bolts.push({ dom, b, own, p: p.clone(), p0: p.clone(), from: p.clone(), v, age: 0, life: gun.range / gun.speed * 1.25, dmg: gun.dmg * dmgK, col: gun.col, w, len: gun.len || (dom === 's' ? 40 : 3), mining: gun.mining, heavy: gun.heavy, stop, k: gun.name, mine: !!own });
    if (flares1.length < 24) flares1.push({ dom, b, p: p.clone(), d: dir.clone(), col: gun.col, w: w * (gun.heavy ? 1.6 : 1.5), t: 0, at });
    const f = dom === 's' ? frameOf(ref) : b;
    if (own && (gun.heavy || w < .1)) laser.flash?.(f, p, gun.col, gun.heavy ? 26 : .5);
    if (share && !(follow && !own)) out.push({ t: 'shot', dom, b: dom === 'g' ? b.name : null, own: own ? 1 : 0, p: dom === 's' ? arr(t3.copy(p).sub(lp)) : arr(p), v: dom === 's' ? arr(t3.copy(v).sub(vp)) : arr(v), k: gun.id || 0, col: gun.col, w, len: gun.len || 0, life: gun.range / gun.speed * 1.25, stop: stop ? +stop.toFixed(1) : undefined });
  }

  // ---- space AI
  const nearBodies = [];
  function thinkSpace(m, dt, c) {
    const cls = m.cls, prey = preyOf(m, c), tp = aimAt(m, prey, V()), r = t0.copy(tp).sub(m.p), d = r.length(), dir = t1.copy(r).divideScalar(d || 1);
    const hostile = stanceHostile(m) && !!prey, pace = c.grounded ? .15 : .6; c0.tp.copy(tp); c0.tv.copy(prey ? prey.s.v : vp);
    const want = V(), face = V(); let sprint = false, fire = false;
    m.modeT -= dt; m.age += dt;
    if (m.fleeing || (m.leaving && hostile === false)) {
      if (m.fleeing) { // Not on top of the speed of whoever chases them: one comes nearer, by at most catchUp m/s.
        const fs = cls.sprint * PACE.fleeSpace, chase = Math.max(0, -vp.dot(dir)); want.copy(dir).multiplyScalar(Math.min(chase, fs + PACE.catchUp) - fs).add(vp);
      } else want.copy(dir).multiplyScalar(-cls.sprint).add(vp);
      sprint = true; face.copy(dir).negate();
      if (d > DROP * .8) return remove(m);
    } else if (!hostile) {
      if (m.stance === 'passive') {
        want.copy(m.cruise);
        // Freighters mine what they pass.
        if (cls.gun.mining && m.cool <= 0) { const a = nearBodies.find(b => (b.type === 'asteroid' || b.fragment) && b.pos.clone().sub(O()).distanceTo(m.p) < b.R + 2500); if (a) { const tp = a.pos.clone().sub(O()), td = tp.sub(m.p).normalize(); m.mineDir = td.clone(); m.cool = 1 / cls.gun.rate; shootFrom(m, td, 1); } }
        face.copy(m.mineDir && m.cool > 0 ? m.mineDir : m.cruise.clone().sub(vp));
        if (d > DROP * .8 && r.dot(m.v.clone().sub(vp)) < 0) return remove(m);
      } else {
        // A patrol unprovoked: come and look, keep a respectful distance, go.
        if (m.g.age > 55) m.leaving = true;
        const hold = 2200 + m.idx * 500;
        want.copy(dir).multiplyScalar((d - hold) * .5).clampLength(0, cls.v).add(vp).addScaledVector(t2.crossVectors(dir, m.g.n).normalize(), 150);
        face.copy(dir); sprint = d > 8000;
      }
    } else {
      if (d > 6500) { if (m.mode !== 'approach') m.mode = 'approach'; }
      else if (m.mode === 'approach' || m.modeT < 0) choose(m, dir, d);
      const ld = leadDir(m, cls.gun, face);
      switch (m.mode) {
        case 'approach': want.copy(dir).multiplyScalar(cls.sprint * T.MathUtils.clamp((d - 1500) / 9000, pace, 1)).add(vp); sprint = true; if (d < cls.gun.range * 1.2) fire = true; else face.copy(dir); break;
        case 'run': {
          const aim = t2.copy(tp).addScaledVector(m.side, m.off).sub(m.p).normalize();
          want.copy(aim).multiplyScalar(cls.v * 1.35 * pace).add(vp); sprint = d > 2500; fire = true;
          if (d < m.off + 200 || (d < 1500 && r.dot(t3.copy(m.v).sub(vp)) < 0)) { m.mode = 'break'; m.modeT = rnd(1.3, 2.6); m.bdir.copy(m.side).addScaledVector(dir, -.5).add(t3.randomDirection().multiplyScalar(.35)).normalize(); }
          break;
        }
        case 'break': want.copy(m.bdir).multiplyScalar(cls.sprint * pace).add(vp); sprint = true; face.copy(m.bdir); break;
        case 'circle': {
          // Circle the player in the group's plane, spaced out, guns on him.
          const n = m.g.n, e1 = t2.crossVectors(n, Math.abs(n.y) < .9 ? YA : XA).normalize(), e2 = t3.crossVectors(n, e1);
          const cv = cls.v * .9 * pace; m.phi += cv / m.rc * dt;
          const cx = Math.cos(m.phi), sx = Math.sin(m.phi);
          const goal = V().copy(tp).addScaledVector(e1, cx * m.rc).addScaledVector(e2, sx * m.rc);
          want.copy(e1).multiplyScalar(-sx * cv).addScaledVector(e2, cx * cv).add(goal.sub(m.p).multiplyScalar(1.2).clampLength(0, cls.sprint * pace)).add(vp);
          sprint = goal.length() > 600; fire = true; break;
        }
        case 'strafe': {
          if ((m.jt = (m.jt || 0) - dt) < 0) { m.jt = rnd(.7, 1.5); m.side.randomDirection().addScaledVector(dir, -m.side.dot(dir)).normalize(); }
          want.copy(dir).multiplyScalar((d - m.hold) * .9).clampLength(0, cls.sprint * pace).addScaledVector(m.side, cls.v * .8 * pace).add(vp); fire = true; break;
        }
      }
      if (!ld) fire = false;
    }
    // Dodge what is aimed at them: the player's cursor, a missile coming in.
    if (stanceHostile(m) || m.fleeing) {
      const w = worldOf(m, t2).sub(c.aimFrom), wd = w.length();
      if (wd < 7000 && w.dot(c.aimDir) > wd * .9988) m.watched += dt; else m.watched = Math.max(0, m.watched - dt * .5);
      let threat = m.watched > L().react;
      for (const mi of laser.missiles) if (mi.lock?.bot === m) { const mp = t3.copy(mi.p).add(mi.ref ? mi.ref.pos : ZERO).sub(O()); if (mp.distanceTo(m.p) < 2500) { threat = true; if (cls.flares && now - m.flareT > 5) { m.flareT = now; mi.lock.broken = true; flares(m); } } }
      if (threat && m.jinkT <= 0) { m.jinkT = rnd(.5, 1.1); m.jink.randomDirection().addScaledVector(dir, -m.jink.dot(dir)).normalize().multiplyScalar(cls.sprint * .9 * pace); m.watched = 0; }
    }
    if ((m.jinkT -= dt) > 0) { want.add(m.jink); sprint = true; }
    // Keep clear of rock and of each other.
    for (const b of nearBodies) {
      // Over the world they fight on they follow its ground, not its highest peak.
      const off = t2.copy(m.p).sub(b.pos).add(O()), l = off.length(), low = b === gBody, peak = b.R + Math.max(0, b.hMax || 0) + (m.R || 20) + 80, soft = low ? 420 : 2000; if (l > peak + soft) continue;
      const top = low ? groundUnder(b, m, off, l) + (m.R || 20) + 70 : peak;
      if (l < top + soft) { off.divideScalar(l); want.addScaledVector(off, cls.sprint * 1.5 * (1 - (l - top) / soft)); if (l < top) { m.p.addScaledVector(off, top - l); const vn = m.v.dot(off) - (b.vel ? 0 : 0); if (vn < 0) m.v.addScaledVector(off, -vn); } }
    }
    for (const o of bots) if (o !== m && o.dom === 's') { const s = t2.copy(m.p).sub(o.p), l = s.length(), k = ((m.R || 20) + (o.R || 20)) * 3; if (l < k && l > 1e-3) want.addScaledVector(s, cls.v / l * (1 - l / k)); }
    steer(m, want, sprint, dt);
    orient(m, face.lengthSq() > 1e-6 ? face : t2.copy(m.v).sub(vp).lengthSq() > 400 ? t2.copy(m.v).sub(vp) : dir, dt);
    // Guns: only when the nose is on the aim point.
    m.cool -= dt;
    if (fire && hostile && d < cls.gun.range && m.cool <= 0 && (!c.grounded || myTurn(m))) {
      const ld = leadDir(m, cls.gun, t2); const fwd = t3.set(0, 0, 1).applyQuaternion(m.q);
      if (ld && fwd.dot(t2) > .992) { m.cool = 1 / (cls.gun.rate * L().rate) * rnd(.8, 1.2); shootFrom(m, t2.add(t3.randomDirection().multiplyScalar(spread(m, L().err, d, 2.4))).normalize().clone(), L().dmg * th.dmg); }
    }
    m.boost = sprint ? 1 : 0; m.alert = hostile ? 1 : 0;
  }
  // Ground ahead of and under a low flyer (distance from the body's centre), looked up a few times a second.
  function groundUnder(b, m, off, l) {
    if ((m.gt = (m.gt || 0) - last.dt) > 0 && m.gh) return m.gh; m.gt = .12; let h = 0; const u = V(), v = V().copy(m.v).sub(b.vel || ZERO).clampLength(0, 1500);
    for (const s of [0, .25, .6]) { u.copy(off).addScaledVector(v, s).normalize(); h = Math.max(h, b.terrain.height(u)); } return m.gh = b.R + h;
  }
  // Whom one goes for: the ship, or a person on foot near it. Chosen anew with every attack.
  function preyOf(m, c) { const T = c.targets; if (!T.length) return null; return T.find(t => t.id === m.prey) || pick(m, c); }
  function pick(m, c) { const T = c.targets.filter(t => m.dom === 'g' ? t.b === m.b : t.s); if (!T.length) return null; const foot = T.filter(t => t.kind !== 'ship'), S = T.find(q => q.kind === 'ship'), at = t => t[m.dom].p.distanceTo(m.p), near = foot.length ? Math.min(...foot.map(at)) : 1e9;
    // Whoever is right there comes first; small ones and walkers go for people anyway.
    const t = foot.length && (m.dom === 'g' && (m.kind !== 'hover' || S && at(S) > near + 250) || m.did >= ENOUGH(m, c) || Math.random() < (m.dom === 'g' ? .85 : .5)) ? foot[Math.random() * foot.length | 0] : S || foot[0]; m.prey = t.id; m.sec = Math.random(); return t; }
  // The point of it to hit: somewhere on the ship, not always its middle. In m's frame.
  const secV = V();
  function aimAt(m, t, out) { if (!t) return out.copy(m.dom === 's' ? lp : gp); out.copy(t[m.dom].p); if (t.kind === 'ship' && last.shipPoint) { last.shipPoint(m.sec ??= Math.random(), secV); if (m.dom === 'g') secV.applyQuaternion(m.b.terrain.qi); out.add(secV); } return out; }
  function choose(m, dir, d) {
    pick(m, last);
    const big = m.cls.hp > 400, k = Math.random(), circ = .22 + (m.g.size > 1 ? .2 : 0);
    if (k < .4) { m.mode = 'run'; m.modeT = 10; m.side.randomDirection().addScaledVector(dir, -m.side.dot(dir)).normalize(); m.off = rnd(150, 380) + (m.R || 10) * 3; }
    else if (k < .4 + circ) { m.mode = 'circle'; m.modeT = rnd(7, 13); m.rc = rnd(700, 1500) * (big ? 1.7 : 1); m.phi = Math.atan2(rnd(-1, 1), rnd(-1, 1)) + m.idx * 6.283 / Math.max(1, m.g.size); }
    else { m.mode = 'strafe'; m.modeT = rnd(4, 7); m.hold = rnd(900, 1900) * (big ? 1.6 : 1); m.jt = 0; }
  }
  // Direction to fire in to meet the target (frame), or null.
  function leadDir(m, gun, out) {
    const r = t3.copy(c0.tp).sub(m.p), w = V().copy(c0.tv).sub(m.v), t = lead(r, w, gun.speed);
    if (!(t > 0) || t * gun.speed > gun.range * 1.3) return null;
    return out.copy(r).addScaledVector(w, t).normalize();
  }
  const c0 = { tp: V(), tv: V() };
  // The next muzzle in the bot's frame (its centre while its model is not built).
  function muzzle(m, out) {
    const mu = m.model?.muzzles, k = mu?.length ? mu[m.mi % mu.length] : null;
    out.copy(m.p); if (!k) return out;
    if (m.model.barrel) { const w = m.model.barrel.localToWorld(t3.copy(k)).add(camPos); return m.dom === 's' ? out.copy(w).sub(O()) : out.copy(w).sub(m.b.pos).applyQuaternion(m.b.terrain.qi); }
    return out.add(t3.copy(k).applyQuaternion(m.dom === 'g' && m.kind === 'turret' ? m.base : m.q));
  }
  // A person is small: a share of the shots has to come close from any distance, or nobody is ever hit.
  const onFoot = m => { const t = last.targets?.find(t => t.id === m.prey); return !!t && t.kind !== 'ship'; };
  const spread = (m, err, d, wide = 1) => onFoot(m) ? Math.min(.16, L().miss * wide / Math.max(1, d)) : err;
  // aim: a point to fire at from the muzzle itself (ground guns sit off the centre).
  function shootFrom(m, dir, dmgK, aim) {
    const p = muzzle(m, V()); m.mi++;
    if (aim) dir = aim.clone().sub(p).normalize().add(t3.randomDirection().multiplyScalar(spread(m, L().err * 1.2, aim.distanceTo(p)))).normalize();
    shoot(m.dom, m.b, 0, p, dir, m.dom === 's' ? m.v : ZERO, m.cls.gun, dmgK); bolts[bolts.length - 1].by = m;
    const d = camDist(m); if (d < 6000) audio.tone(m.kind === 'brute' ? 140 : 520 + Math.random() * 120, .09, Math.min(.06, 40 / (d + 100)), 'square', 120);
  }
  function flares(m) {
    const f = frameOf(ref);
    for (let i = 0; i < 6; i++) fx.puff(f, m.p.clone(), m.v.clone().add(V().randomDirection().multiplyScalar(120)), rnd(1.5, 2.5), 6, [30, 18, 6], { fall: false, grow: .5, drag: .3 });
  }
  function steer(m, want, sprint, dt) {
    const haste = (m.mode === 'approach' || m.mode === 'swarm') && !m.fleeing && m.haste || 1, a = (sprint ? m.cls.sacc * haste : m.cls.acc) * dt, dv = want.sub(m.v), l = dv.length();
    m.thrust = Math.min(1, l / Math.max(1e-3, a) * .5); if (l > a) dv.multiplyScalar(a / l);
    m.acc = (m.acc || V()).copy(dv).divideScalar(Math.max(dt, 1e-4));
    m.v.add(dv);
    // Never faster than their top speed, relative to the player (on the ground: to the ground).
    const rel = m.dom === 's' ? t3.copy(m.v).sub(vp) : t3.copy(m.v), top = m.cls.sprint * 1.1 * haste, rl = rel.length();
    if (rl > top) m.v.addScaledVector(rel, top / rl - 1);
  }
  const lookM = new T.Matrix4(), qT = new T.Quaternion();
  function orient(m, fwd, dt, upHint) {
    const f = t2.copy(fwd).normalize();
    // Bank into the turn: up leans toward the sideways push.
    const up = t3.copy(upHint || m.up); if (!upHint && m.acc) up.addScaledVector(m.acc, .004);
    up.addScaledVector(f, -up.dot(f)); if (up.lengthSq() < 1e-6) up.set(0, 1, 0).addScaledVector(f, -f.y); up.normalize();
    m.up.lerp(up, 1 - Math.exp(-dt * 3)).normalize();
    lookM.lookAt(f, ZERO, m.up); qT.setFromRotationMatrix(lookM);
    m.q.rotateTowards(qT, m.cls.turn * L().turn * dt * 1.5);
  }
  function remove(m) { const i = bots.indexOf(m); if (i >= 0) bots.splice(i, 1); dropModel(m.kind, m.model); m.model = null; m.alive = false; }

  // ---- ground: turrets in fixed places (outposts here and there), drones that come and go
  function scanTurrets(b, c) {
    if (!HOST.turrets) return;
    // Every outpost has its own ring of them.
    for (const e of field.list) { if (e.dead || e.space || e.body !== b || e.p.distanceTo(gp) > 1500) continue; const u = V().copy(e.p).normalize(), x = V().crossVectors(u, Math.abs(u.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), y = V().crossVectors(u, x), n = 3 + Math.min(2, th.more);
      for (let k = 0; k < n; k++) { const key = `${e.id}:${k}`; if (destroyed.get(b.name)?.has(key) || bots.some(m => m.key === key)) continue; const a = (k + hash(e.seed, k, 3, 1) * .5) * 6.283 / n, r = 125 + 60 * hash(e.seed, k, 7, 2), d = V().copy(e.p).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).normalize(), h = b.terrain.edits.height(d.x, d.y, d.z, 2); if (b.P.sea && h <= 0 && !b.frozen) continue;
        const m = newBot('turret', 'g', d.clone().multiplyScalar(b.R + h), V()); m.b = b; m.key = key; m.stance = 'relentless'; m.yaw = Math.random() * 6.28; m.base = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d); bots.push(m); } }
    const Ed = b.terrain.edits, u = gp.clone().normalize(), [f, x, y] = dirFace(u.x, u.y, u.z), C = 340, cpu = b.R * Math.PI / 4 / C;
    const i0 = Math.floor(x * cpu), j0 = Math.floor(y * cpu), seed = strHash(b.name), have = new Set(bots.filter(m => m.kind === 'turret' && m.b === b).map(m => m.key)), dead = destroyed.get(b.name), o = [0, 0, 0];
    const ship = c.shipLocal;
    for (let di = -4; di <= 4; di++) for (let dj = -4; dj <= 4; dj++) {
      const i = i0 + di, j = j0 + dj, key = f + ':' + i + ':' + j;
      if (have.has(key) || dead?.has(key)) continue;
      // Outposts: some stretches are guarded, most are not.
      const zone = hash(f, i >> 3, j >> 3, seed) < .22 ? .2 : .02;
      if (hash(f, i, j, seed + 1) > zone * th.nests * L().nests) continue;
      const fx0 = (i + .2 + .6 * hash(f, i, j, seed + 2)) / cpu, fy0 = (j + .2 + .6 * hash(f, i, j, seed + 3)) / cpu;
      if (Math.abs(fx0) > 1 || Math.abs(fy0) > 1) continue;
      faceDir(f, fx0, fy0, o); const d = V(o[0], o[1], o[2]);
      const h = Ed.height(d.x, d.y, d.z, 2); if (b.P.sea && h <= 0 && !b.frozen) continue;
      const p = d.clone().multiplyScalar(b.R + h);
      if (p.distanceTo(gp) > 1500 || (ship && p.distanceTo(ship) < 160)) continue;
      const e = 3 / b.R, hx = Ed.height(d.x + e, d.y, d.z, 2), hz = Ed.height(d.x, d.y, d.z + e, 2); if (Math.max(Math.abs(hx - h), Math.abs(hz - h)) > 2.2) continue;
      if (Ed.holes.length && Ed.holeDist(p.x, p.y, p.z) < 3) continue;
      const m = newBot('turret', 'g', p, V()); m.b = b; m.key = key; m.stance = 'relentless'; m.yaw = Math.random() * 6.28; m.burst = 0;
      m.base = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d); bots.push(m);
    }
    for (let k = bots.length - 1; k >= 0; k--) { const m = bots[k]; if (m.kind === 'turret' && (m.b !== b || m.p.distanceTo(gp) > 1900)) remove(m); }
  }
  const CHARGE = 1.5; let waves = 0;
  // The outpost they come from: the nearest that still stands on this world, and how far off (m).
  function source(b) { let e = null, d = Infinity; for (const q of field.list) if (!q.dead && !q.space && q.body === b) { const x = q.p.distanceTo(gp); if (x < d) { d = x; e = q; } } return e && { e, d }; }
  function spawnWave(b, n) { let l = WAVES[0]; if (waves++) { let r = Math.random() * WAVES.reduce((a, q) => a + q.w, 0); l = WAVES.find(q => (r -= q.w) < 0) || l; } spawnGround(b, l.of(Math.max(1, n))); }
  const spawnHover = (b, n) => spawnGround(b, Array(n).fill('hover'));
  function spawnGround(b, kinds) { const n = kinds.length;
    const u = gp.clone().normalize(), e1 = V().crossVectors(u, Math.abs(u.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), e2 = V().crossVectors(u, e1), src = source(b); let a = Math.random() * 6.28;
    if (src && src.d > 60) { const w = t0.copy(src.e.p).sub(gp); a = Math.atan2(w.dot(e2), w.dot(e1)) + rnd(-.35, .35); }
    const home = src && src.d < 1600 ? src.e : null; if (home) home.alarm = Math.max(home.alarm, 25);
    for (let i = 0; i < n; i++) {
      const kind = kinds[i], s = kind === 'crab' ? rnd(80, 120) : kind === 'mite' ? rnd(120, 180) : kind === 'lancer' ? rnd(150, 210) : rnd(150, 230), aa = a + i * (kind === 'mite' ? .05 : .035), p = gp.clone().addScaledVector(e1, Math.cos(aa) * s).addScaledVector(e2, Math.sin(aa) * s), l = p.length(), d = p.divideScalar(l);
      const h = b.terrain.edits.height(d.x, d.y, d.z, 2), pos = home ? field.gate(home, i, V()).addScaledVector(u, 3 + i * 1.5) : d.clone().multiplyScalar(b.R + Math.max(h, b.P.sea ? 0 : -1e9) + (src || !field.list.length ? 25 : 130));
      const m = newBot(kind === 'crab' && b.P.sea && !b.frozen && h <= 0 ? 'hover' : kind, 'g', pos, V()); m.b = b; m.pack = waves; m.stance = 'relentless'; m.idx = i; m.hh = kind === 'lancer' ? rnd(12, 22) : rnd(4, 8); m.phi = aa; m.life = rnd(240, 320); m.rc = rnd(12, 26); bots.push(m);
    }
    const many = {}; for (const k of kinds) many[k] = (many[k] || 0) + 1; last.toast?.(Object.entries(many).map(([k, q]) => q > 1 ? `${q} × ${CLS[k].name}` : CLS[k].name).join(' + ') + ' closing in');
  }
  const losOK = (b, a, p) => { const Ed = b.terrain.edits; for (let k = 1; k < 12; k++) { const s = t3.copy(a).lerp(p, k / 12), l = s.length(); if (l < b.R + Ed.height(s.x / l, s.y / l, s.z / l, 2) - .3 && !(Ed.holes.length && Ed.holeDist(s.x, s.y, s.z) < 0)) return false; } return true; };
  function thinkGround(m, dt, c) {
    const b = m.b, cls = m.cls, u = t1.copy(m.p).normalize();
    // Fixed turrets leave a standing ship alone: it chose its place out of their way.
    const g = m.kind === 'turret' ? c.targets.find(t => t.b === b && !(t.kind === 'ship' && c.grounded)) : preyOf(m, c), has = !!g && g.b === b, big = has && g.kind === 'ship', tp = has ? aimAt(m, g, V()) : null, tv = has ? g.g.v : ZERO, d = has ? tp.distanceTo(m.p) : 1e9;
    m.cool -= dt; m.age += dt;
    if (m.kind === 'turret') {
      const eye = t2.copy(u).multiplyScalar(4.5).add(m.p);
      if ((m.los = (m.los ?? 0) - dt) < 0) { m.los = .25; m.sees = has && d < cls.gun.range && losOK(b, eye, tp); }
      m.alert += ((m.sees ? 1 : 0) - m.alert) * Math.min(1, dt * 3);
      // Aim (yaw about the ground's up, pitch) at the lead point.
      let wy = m.yaw + dt * .35, wp = 0;
      if (m.sees) { const r = t3.copy(tp).sub(eye), t = lead(r, tv, cls.gun.speed), aim = r.addScaledVector(tv, t).applyQuaternion(qT.copy(m.base).invert()); wy = Math.atan2(aim.x, aim.z); wp = Math.atan2(aim.y, Math.hypot(aim.x, aim.z)); }
      const k = cls.turn * L().turn * dt, dy = Math.atan2(Math.sin(wy - m.yaw), Math.cos(wy - m.yaw));
      m.yaw += Math.max(-k, Math.min(k, dy)); m.pitch += Math.max(-k, Math.min(k, wp - m.pitch));
      if (m.sees && Math.abs(dy) < .06 && Math.abs(wp - m.pitch) < .06 && m.cool <= 0) {
        if (m.burst <= 0) m.burst = 3 + (Math.random() * 4 | 0);
        m.burst--; m.cool = m.burst > 0 ? 1 / (cls.gun.rate * L().rate) : rnd(.9, 1.7);
        const mp = muzzle(m, V()), r = t2.copy(tp).sub(mp), aim = r.addScaledVector(tv, lead(r.clone(), tv, cls.gun.speed)).add(mp);
        shootFrom(m, null, L().dmg * th.dmg, aim.clone());
      }
      return;
    }
    if (m.kind === 'crab') { walkCrab(m, dt, c, { b, u, has, big, tp, tv, d }); return; }
    // Hover drones.
    if ((m.life -= dt) < 0 && m.kind !== 'mite' && !(has && d < 90)) m.fleeing = true;
    if (!has && !m.fleeing) { m.idle = (m.idle || 0) + dt; m.fleeing = m.idle > 12; }
    const Ed = b.terrain.edits, l = m.p.length(), alt = l - b.R - Math.max(Ed.height(u.x, u.y, u.z, 2), b.P.sea && !b.frozen ? 0 : -1e9);
    const want = V(); let sprint = false; const face = V();
    if (m.fleeing) { const away = has ? t2.copy(m.p).sub(tp) : t2.copy(u); away.addScaledVector(u, -away.dot(u)).normalize(); want.copy(away).multiplyScalar(cls.sprint * PACE.flee); sprint = true; face.copy(away); if (!has || d > 1100) return remove(m); }
    else if (!has) { want.copy(m.v).multiplyScalar(-.5); face.copy(m.v).addScaledVector(u, -m.v.dot(u)); }
    else {
      const r = V().copy(big ? g.g.p : tp).sub(m.p), rh = r.clone().addScaledVector(u, -r.dot(u)), dh = rh.length(); rh.divideScalar(dh || 1);
      if ((m.modeT -= dt) < 0) { const k = Math.random(); m.mode = m.kind === 'mite' ? 'swarm' : m.kind === 'lancer' ? 'stand' : dh > (big ? 220 : 55) ? 'approach' : k < .45 ? 'circle' : k < .8 ? 'dash' : 'hold'; m.modeT = m.mode === 'dash' ? rnd(.6, 1.1) : rnd(2.5, 5); m.side.crossVectors(u, rh).multiplyScalar(Math.random() < .5 ? 1 : -1); m.hh = m.mode === 'dash' && Math.random() < .3 ? rnd(12, 18) : rnd(4, 8); pick(m, c); if (big) { m.hh = rnd(55, 205); if (m.rc < 95) m.rc = rnd(98, 145); } else if (m.rc > 90) m.rc = rnd(12, 26); }
      if (m.mode === 'swarm') { sprint = true; m.phi += dt * (2.4 + m.idx % 3 * .5); const near = Math.min(1, dh / 40);
        m.hh = 1.2 + near * 4 + Math.max(0, V().copy(tp).sub(m.p).dot(u) + alt - 1.2) * (1 - near); m.haste = dh > 45 ? 2 : 1; want.copy(rh).multiplyScalar(cls.sprint * m.haste).addScaledVector(t3.crossVectors(u, rh), Math.sin(m.phi) * 9 * near);
        if (d < (big ? 26 : 2.6)) { if (big) shootFrom(m, null, L().dmg * th.dmg, tp.clone()); else c.hit?.(cls.burst * L().dmg * th.dmg, V().copy(tp).sub(m.p).normalize().applyQuaternion(b.spinQ), g.kind, null, g.id, cls.name); m.mine = -9; kill(m); return; }
        if (d < 45 && (m.beep = (m.beep || 0) - dt) < 0) { m.beep = Math.max(.09, d / 90); audio.tone(1500, .05, .035, 'square', 1700); } }
      else if (m.mode === 'stand') { const w = (dh - (big ? 210 : 80)) * .5, side = t3.crossVectors(u, rh); want.copy(rh).multiplyScalar(Math.max(-cls.v, Math.min(cls.sprint, w))).addScaledVector(side, m.charge > 0 ? 0 : cls.v * .7 * (m.idx % 2 ? 1 : -1)); if (m.charge > 0) want.multiplyScalar(.15); }
      else if (m.mode === 'approach') { m.haste = dh > (big ? 260 : 60) ? 2.6 : 1; want.copy(rh).multiplyScalar(cls.sprint * m.haste); sprint = true; if (dh < (big ? 160 : 32)) m.modeT = 0; }
      else if (m.mode === 'circle') { m.phi += cls.v / m.rc * dt * (m.idx % 2 ? -1 : 1); const e1 = t3.crossVectors(u, Math.abs(u.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), e2 = V().crossVectors(u, e1); const goal = V().copy(tp).addScaledVector(e1, Math.cos(m.phi) * m.rc).addScaledVector(e2, Math.sin(m.phi) * m.rc); want.copy(goal.sub(m.p)).addScaledVector(u, -goal.dot(u)).multiplyScalar(1.4).clampLength(0, cls.sprint); sprint = want.length() > cls.v; }
      else if (m.mode === 'dash') { want.copy(m.side).multiplyScalar(cls.sprint); sprint = true; }
      else want.copy(rh).multiplyScalar((dh - (big ? 115 : 16)) * .5).clampLength(0, cls.v);
      // Clear of the rings and arrays.
      const S = c.targets.find(t => t.kind === 'ship'); if (S?.g && S.b === b && alt < 240) { const o = t2.copy(m.p).sub(S.g.p); o.addScaledVector(u, -o.dot(u)); const q = o.length(); if (q < 88 && (big || alt > 25)) want.addScaledVector(o, (88 - q) * 2 / (q || 1)); }
      face.copy(tp).sub(m.p);
    }
    if (!m.fleeing && m.kind === 'hover') herd(m, want, u);
    want.addScaledVector(u, Math.max(-cls.sprint, Math.min(cls.sprint, (m.hh - alt) * 2.5)));
    if (alt < 1.5) { m.p.addScaledVector(u, 1.5 - alt); const vn = m.v.dot(u); if (vn < 0) m.v.addScaledVector(u, -vn); }
    for (const o of bots) if (o !== m && o.dom === 'g' && !o.post && o.kind !== 'turret') { const s = t3.copy(m.p).sub(o.p), ll = s.length(); if (ll < (m.kind === 'mite' ? 3.5 : 8) && ll > 1e-3) want.addScaledVector(s, 6 / ll); }
    // Dodge when the player keeps them in his sights.
    const w = worldOf(m, t3).sub(c.aimFrom), wd = w.length();
    if (wd < 500 && w.dot(c.aimDir) > wd * .997) m.watched += dt; else m.watched = Math.max(0, m.watched - dt);
    if (m.watched > L().react && m.jinkT <= 0) { m.jinkT = rnd(.4, .8); m.jink.randomDirection().addScaledVector(u, -m.jink.dot(u)).normalize().multiplyScalar(cls.sprint); m.watched = 0; }
    if ((m.jinkT -= dt) > 0) { want.add(m.jink); sprint = true; }
    steer(m, want, sprint, dt);
    orient(m, face.lengthSq() > 1e-6 ? face : t2.copy(m.v), dt, u);
    m.boost = sprint ? 1 : 0; m.alert = has ? 1 : 0;
    if (m.kind === 'lancer') { // aims, holds the line still for a moment, fires: whoever moves then is missed
      if (m.charge > 0) { m.charge -= dt; if (!has || m.fleeing) { m.charge = 0; m.cool = 2; } else { const to = V().copy(tp).addScaledVector(tv, d / cls.gun.speed); if (m.charge > .3) (m.aimP ||= to.clone()).lerp(to, 1 - Math.exp(-dt * 7)); face.copy(m.aimP).sub(m.p); orient(m, face, dt, u);
        if (m.charge <= 0) { m.cool = rnd(2.6, 4.2) / L().rate; const mp = muzzle(m, V()), end = V().copy(m.aimP); shoot('g', b, 0, mp, end.sub(mp).normalize(), ZERO, cls.gun, L().dmg * th.dmg); bolts[bolts.length - 1].by = m; audio.tone(180, .3, Math.min(.12, 60 / (camDist(m) + 100)), 'sawtooth', 60); } } }
      else if (has && !m.fleeing && d < cls.gun.range && m.cool <= 0) { if (losOK(b, m.p, tp)) { m.charge = CHARGE; m.aimP = tp.clone(); audio.tone(300, 1.3, .035, 'sawtooth', 1300); } else m.cool = .6; }
      return; }
    if (m.kind === 'mite') return;
    if (has && !m.fleeing && d < cls.gun.range && m.cool <= 0 && myTurn(m)) {
      const r = t2.copy(tp).sub(m.p), w = t3.copy(tv).sub(m.v), t = lead(r.clone(), w, cls.gun.speed), aim = V().copy(tp).addScaledVector(w, t), dir = aim.clone().sub(m.p).normalize(), fwd = t3.set(0, 0, 1).applyQuaternion(m.q);
      if (fwd.dot(dir) > .97 && losOK(b, m.p, tp)) { m.cool = 1 / (cls.gun.rate * L().rate) * rnd(.7, 1.3); if (Math.random() < .25) m.cool += rnd(.6, 1.2); shootFrom(m, null, L().dmg * th.dmg, aim); }
    }
  }

  // They take turns: only a few fire at the same time, the others keep moving.
  function myTurn(m) { const l = bots.filter(o => o.dom === m.dom && !o.post && o.kind !== 'turret' && o.kind !== 'mite' && o.alert > 0), n = L().guns + (th.more > 1 ? 1 : 0); return l.length <= n || (l.indexOf(m) + Math.floor(now / 3) * n) % l.length < n; }
  // Loosely together: whoever strays from the pack is drawn back to it.
  function herd(m, want, u) { let n = 0; const mid = V(); for (const o of bots) if (o.dom === 'g' && o.kind === m.kind && o.pack === m.pack) { mid.add(o.p); n++; } if (n < 2) return; mid.divideScalar(n).sub(m.p); mid.addScaledVector(u, -mid.dot(u)); const l = mid.length(); if (l > 16) want.addScaledVector(mid, Math.min(1, (l - 16) / 30) * m.cls.v * .9 / l); }

  // On its feet: comes to about 50 m, walks around, three heavy shots at a time.
  function walkCrab(m, dt, c, { b, u, has, big, tp, tv, d }) {
    const cls = m.cls, Ed = b.terrain.edits, G = v => Ed.height(v.x, v.y, v.z, 2), up = V().copy(u); if ((m.life -= dt) < 0) m.fleeing = true;
    const h = G(up), want = V(); let face = null; if (!has && (m.idle = (m.idle || 0) + dt) > 25 || m.fleeing && (!has || d > 420)) return remove(m); if (has) m.idle = 0;
    if (has) { const rh = V().copy(tp).sub(m.p); rh.addScaledVector(up, -rh.dot(up)); const dh = rh.length(); rh.divideScalar(dh || 1); face = rh.clone(); if ((m.modeT -= dt) < 0) { m.modeT = rnd(3, 6); m.turnTo = Math.random() < .5 ? 1 : -1; pick(m, c); }
      const side = V().crossVectors(up, rh); if (m.fleeing) want.copy(rh).multiplyScalar(-cls.sprint * PACE.flee); else want.copy(rh).multiplyScalar(Math.max(-cls.v, Math.min(cls.sprint, (dh - (big ? 125 : 32)) * .4))).addScaledVector(side, m.turnTo * cls.v * .6);
      // Not into the water, nor down a cliff.
      const n = V().copy(m.p).addScaledVector(want, 1.2).normalize(), hn = G(n); if (b.P.sea && !b.frozen && hn < .3 || Math.abs(hn - h) > 1.2 * Math.max(3, want.length())) { want.set(0, 0, 0); m.turnTo = -(m.turnTo || 1); } }
    m.v.addScaledVector(up, -m.v.dot(up)); steer(m, want, want.length() > cls.v, dt); m.v.addScaledVector(up, -m.v.dot(up));
    m.p.copy(up).multiplyScalar(b.R + h + 1.7); if (face) orient(m, face, dt, up); m.alert = has && d < cls.gun.range ? 1 : 0; m.boost = 0;
    if (!has || m.fleeing || d > cls.gun.range || m.cool > 0) return; if (!losOK(b, V().copy(m.p).addScaledVector(up, 1), tp)) { m.cool = .5; return; }
    if (V(0, 0, 1).applyQuaternion(m.q).dot(face) < .9) return; if (m.burst <= 0) m.burst = 3; m.burst--; m.cool = m.burst ? .38 / L().rate : rnd(1.8, 3); const mp = muzzle(m, V()); shootFrom(m, null, L().dmg * th.dmg, V().copy(tp).addScaledVector(tv, lead(V().copy(tp).sub(mp), tv, cls.gun.speed)));
  }

  // ---- bolts
  function stepBolts(dt, c) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const s = bolts[i]; s.age += dt; s.p0.copy(s.p); s.p.addScaledVector(s.v, dt);
      // stop: how far off lies what the sight was on. It ends there, also on a tree or a wall.
      const last = s.stop > 0 && s.p.distanceTo(s.from) >= s.stop; if (last) s.p.copy(s.v).setLength(s.stop).add(s.from);
      if (s.age > s.life || (s.dom === 'g' && s.b !== gBody)) { bolts.splice(i, 1); continue; }
      let hit = false, end = null;
      if (s.own === 0 && (s.dmg > 0 || follow)) for (const t of c.targets) { const at = t[s.dom]; if (!at || s.dom === 'g' && t.b !== s.b) continue;
        const a = t0.copy(s.p0).sub(at.p0), b = t1.copy(s.p).sub(at.p), big = t.kind === 'ship' && c.strike; let k = -1, h = null;
        if (big) { if (segDist(a, b)[0] < 180) { if (s.dom === 'g') { a.applyQuaternion(s.b.spinQ); b.applyQuaternion(s.b.spinQ); } h = c.strike(a, b); if (h) k = h.t; } }
        else { const [dd, tt] = segDist(a, b); if (dd < t.r) k = tt; }
        if (k < 0) continue; hit = true; const w = V().copy(s.v); if (s.dom === 'g') w.applyQuaternion(s.b.spinQ); if (!follow) c.hit?.(s.dom === 's' && t.kind !== 'ship' && t.kind !== 'drone' ? s.dmg * CRAFT_ON_FOOT : s.dmg, w.normalize(), t.kind, h, t.id, s.by?.cls.name); if (t.kind === 'ship' && s.by && (s.by.did = (s.by.did || 0) + 1) >= ENOUGH(s.by, c)) { if (s.by.dom === 'g' && c.targets.length > 1) pick(s.by, c); else s.by.fleeing = true; }
        const n = h ? V().copy(h.out) : null; if (n && s.dom === 'g') n.applyQuaternion(s.b.terrain.qi); sparkAt(s.dom, s.b, t2.copy(s.p0).lerp(s.p, k), t.kind === 'ship' ? 16 : 6, s.col, t.kind === 'ship' ? (s.dom === 's' ? .5 : 2) : .35, n, at.v); break; }
      if (!hit && s.own) for (const m of bots) { if (!m.alive) continue; let p = m.p, q = m.pp; if (m.dom !== s.dom || m.b !== s.b && s.dom === 'g') { if (!gBody || !m.o) continue; p = m.o; q = m.op; }
        const mt = met(m, s.p0, s.p, q, p, Math.max(1.5, m.R || (m.dom === 's' ? 10 : 2)) + s.w, m.dom === s.dom); if (mt) { hit = true; const at = end = V().copy(s.p0).lerp(s.p, mt.t); if (m.dom === 'g' && m.kind !== 'turret' && !m.post && s.dmg > 0) m.v.addScaledVector(t2.copy(s.v).normalize(), m.kind === 'crab' ? .6 : 7); damage(m, s.dmg * mt.k * through(m.kind, s.k), true, null); sparkAt(s.dom, s.b, at, s.heavy ? 46 : 40, s.col, s.dom === 's' ? .8 : 1.2, null, m.dom === s.dom ? m.v : ZERO); break; } }
      if (s.dom === 's') {
        if (!hit) for (const b of nearBodies) {
          const w = t0.copy(s.p).add(O()).sub(b.pos), l = w.length(); if (l > b.R + Math.max(0, b.hMax || 0) + 60) continue;
          const g = b.R + b.terrain.height(w.divideScalar(l));
          if (l < g) { hit = true; const n = V().copy(w), at = t1.copy(w).multiplyScalar(g).add(b.pos).sub(O()); end = at.clone(); sparkAt('s', null, at, s.heavy ? 80 : 40, s.col, s.heavy ? 2 : 1, n); rockHit(b, at, s, c); break; }
        }
      } else {
        const b = s.b, k = hit ? -1 : groundHit(b, s.p0, s.p, s.p0.equals(s.from));
        if (k >= 0) { hit = true; { end = V().copy(s.p0).lerp(s.p, k); const u = V().copy(end).normalize(), n = u.clone(); sparkAt('g', b, u.copy(end).addScaledVector(n, .2), s.heavy ? 50 : 14, s.col, s.heavy ? 4 : .8, n); if (s.heavy) laser.flash?.(b, u, s.col, 9); } }
      }
      if (!hit && last) { hit = true; end = s.p.clone(); sparkAt(s.dom, s.b, end, 14, s.col, .8, V().copy(s.v).normalize().negate()); }
      if (hit) { bolts.splice(i, 1); if (end) { streak(s, end); if (s.own && s.k === 'rocket') { const b = s.dom === 'g' ? s.b : null; fx.fireball(b || frameOf(ref), end, b ? end.clone().normalize() : V(0, 1, 0), b ? 6 : 26, 1, 1, 1.6); audio.boom(.35, 340); splash(b, end, 'rocket', { ghost: !s.mine }); } } }
    }
  }
  // Where a bolt lands: a white-hot spot, a glow in its colour, sparks off the surface (n outward, v how that moves).
  function sparkAt(dom, b, at, n, col, kk = 1, nr = null, v = null) {
    const f = dom === 's' ? frameOf(ref) : b, k = (dom === 's' ? 4 : .6) * kk, v0 = v || ZERO;
    fx.burst(f, n, (i, o) => { o.p.copy(at); o.v.randomDirection(); if (nr) { const q = o.v.dot(nr); if (q < 0) o.v.addScaledVector(nr, -1.7 * q); } o.v.multiplyScalar(rnd(10, 90) * k).add(v0); o.t = 0; o.life = rnd(.2, .75); o.size = rnd(.3, .8) * k * .4; o.heat = rnd(.5, 1); o.drag = 1; });
    fx.puff(f, at, v0, .09, (dom === 's' ? 9 : 1) * kk, [34, 32, 30], { fall: false, grow: .3, drag: 0 });
    if (flares1.length < 24) flares1.push({ dom, b, p: at.clone(), d: (nr || V(0, 1, 0)).clone(), col, w: (dom === 's' ? 4.5 : .55) * kk, t: 0, life: .22 });
  }
  // Stray shots and mining lasers leave small craters on rock (a few a second at most).
  function rockHit(b, at, s, c) {
    if (now - craterT < (s.mining ? .35 : .5) || !(b.type === 'asteroid' || b.fragment) || !laser.impact) return;
    craterT = now; laser.impact(b, t3.copy(at).add(O()), s.mining ? 6e11 : 2.5e11, s.v.clone().normalize());
  }

  // ---- drawing
  function draw(c) {
    const cam = c.camera, cq = cam.quaternion, W = innerWidth, H = innerHeight, f = 1 / Math.tan(cam.fov * Math.PI / 360);
    let mi = 0;
    for (const m of bots) {
      const w = worldOf(m, t0), rel = t1.copy(w).sub(camPos), d = rel.length();
      // Models only where they are more than a few pixels.
      const show = d < (m.dom === 's' ? SHOW : 2500);
      if (m.post) m.R = m.post.R; else if (show && !m.model) { m.model = takeModel(m.kind); m.R = m.model.radius; }
      if (!show && m.model) { dropModel(m.kind, m.model); m.model = null; }
      if (m.model && !!m.model.hot !== !!c.hot) heat(m.model, !!c.hot);
      if (m.model) {
        const r = m.model.root; r.position.copy(rel);
        if (m.kind === 'turret') { r.quaternion.copy(m.b.spinQ).multiply(m.base); if (m.model.head) m.model.head.rotation.y = m.yaw; if (m.model.barrel) m.model.barrel.rotation.x = -m.pitch; }
        else r.quaternion.copy(m.dom === 'g' ? qT.copy(m.b.spinQ).multiply(m.q) : m.q);
        m.model.update(now, { thrust: m.thrust, boost: m.boost, damage: 1 - m.hp / m.maxHp, alert: Math.max(m.alert, m.charge > 0 ? 1.8 : 0), hit: Math.max(0, 1 - (now - m.hitT) / .16), stride: m.stride += m.v.length() * c.dt });
        // Hurt: it trails smoke and spits sparks.
        if (m.dom === 'g' && m.hp < m.maxHp * .6 && d < 500 && (m.smoke = (m.smoke || 0) - c.dt) < 0) { m.smoke = .07; fx.puff(m.b, m.p, m.v.clone().multiplyScalar(.3), .9, .5, [.5, .3, .16], { fall: false, grow: 2.2, drag: 1 }); }
        r.updateMatrixWorld();
        // Exhaust when sprinting.
        if (m.boost > .5 && m.dom === 's' && d < 8000 && m.model.engines.length) { const e = m.model.engines[(now * 60 | 0) % m.model.engines.length], ep = t2.copy(e.p).applyQuaternion(m.q).add(m.p), back = t3.set(0, 0, -1).applyQuaternion(m.q); fx.puff(frameOf(ref), ep, back.multiplyScalar(200).add(m.v), .18, e.r * 3, m.stance === 'retaliate' || m.stance === 'passive' ? [4, 8, 20] : [20, 6, 2], { fall: false, grow: 1.5, drag: 1 }); }
      }
      // Bracket and label.
      if (mi < marks.length && HOST.on && (m.dom === 's' ? d < NEAR : d < (c.drone ? 2500 : 1200) && (c.drone || m.alert > .3 || d < m.cls.gun.range * 1.2))) {
        const v = t2.copy(rel).applyQuaternion(qT.copy(cq).invert()), M = marks[mi], hostile = stanceHostile(m) && !m.fleeing;
        const cls = hostile ? 'ct hostile' : m.stance === 'passive' ? 'ct passive' : 'ct neutral';
        if (v.z < 0 && Math.abs(v.x / -v.z * f / cam.aspect) < 1 && Math.abs(v.y / -v.z * f) < 1) {
          const x = (v.x / -v.z * f / cam.aspect * .5 + .5) * W, y = (-v.y / -v.z * f * .5 + .5) * H, px = Math.max(16, Math.min(160, (m.R || 5) / d * f * H));
          M.e.className = cls; M.e.style.transform = `translate(${x | 0}px,${y | 0}px)`; M.br.style.width = M.br.style.height = (px | 0) + 'px';
          M.lb.textContent = `${m.cls.name}${m.fleeing ? ' · fleeing' : ''} · ${d < 1000 ? (d | 0) + ' m' : (d / 1000).toFixed(1) + ' km'}`; M.hp.style.width = (100 * Math.max(0, m.hp / m.maxHp) | 0) + '%'; mi++;
        } else if (hostile && (m.dom === 's' ? d < (c.drone ? NEAR : 9000) : c.drone || m.alert > .3)) {
          const a = Math.atan2(-v.y, v.x), x = W / 2 + Math.cos(a) * W * .42, y = H / 2 + Math.sin(a) * H * .4;
          M.e.className = cls + ' edge'; M.e.style.transform = `translate(${x | 0}px,${y | 0}px) rotate(${a}rad)`; mi++;
        }
      }
      m.pp.copy(m.p); if (m.o) m.op.copy(m.o);
    }
    for (; mi < marks.length; mi++) marks[mi].e.className = 'ct off';
    // Bolts, stretched along their motion as the player sees it.
    boltsV.begin();
    for (const s of bolts) {
      const w = s.dom === 's' ? t0.copy(s.p).add(O()) : t0.copy(s.p).applyQuaternion(s.b.spinQ).add(s.b.pos), rel = w.sub(camPos), d = rel.length();
      const vv = s.dom === 's' ? t1.copy(s.v).sub(vp) : t1.copy(s.v).applyQuaternion(s.b.spinQ), sp = vv.length();
      const len = Math.min(s.len * Math.max(1, d / 2500), sp * .03 + s.w * 2, s.age * sp + s.w);
      // Right before the eye a bolt is slim: its halo must not flash across the view.
      t2.copy(rel).addScaledVector(vv, -len / (sp || 1)); boltsV.put(t2, rel, s.col, s.w * near1(Math.min(d, t2.length())));
    }
    // One's own beam: drawn in every picture it was held in, however long that picture took. White inside, coloured around.
    for (let i = rays.length - 1; i >= 0; i--) { const s = rays[i], k = 1 - s.t / .2; if (k <= 0 || s.b && s.b !== gBody) { rays.splice(i, 1); continue; } s.t += c.dt; const at = q => s.b ? V().copy(q).applyQuaternion(s.b.spinQ).add(s.b.pos).sub(camPos) : V().copy(q).add(O()).sub(camPos), z = at(s.p), a = at(s.a).lerp(z, Math.max(0, Math.min(1, (s.t - .04) / .15)) ** 3), thin = Math.min(1, (c.camera?.fov || 64) / 40); boltsV.put(a, z, WEAPONS.pulse.col, WEAPONS.pulse.w * thin * (.35 + k) * near1(Math.min(a.length(), z.length()) + 25), k * k); if (k > .55) boltsV.put(a, z, [12, 9, 14], .014 * thin, k); }
    for (let i = traces.length - 1; i >= 0; i--) { const s = traces[i], k = 1 - s.t / TRACE; if (k <= 0 || s.b && s.b !== gBody) { traces.splice(i, 1); continue; } s.t += c.dt; const at = q => s.b ? V().copy(q).applyQuaternion(s.b.spinQ).add(s.b.pos).sub(camPos) : V().copy(q).add(O()).sub(camPos), W = WEAPONS.pistol;
      boltsV.put(s.at ? V().copy(s.at(t0)).sub(camPos) : at(s.from), at(s.p), W.col, .02 * (.4 + .6 * k), .3 + .7 * k); }
    for (const [who, B] of beams) { if (B.b && B.b !== gBody || (who === 'me' ? !B.held : now - B.t > .3)) { beams.delete(who); continue; } B.held = false; const at = q => B.b ? V().copy(q).applyQuaternion(B.b.spinQ).add(B.b.pos).sub(camPos) : V().copy(q).add(O()).sub(camPos), LASER = B.W, f = .94 + .06 * Math.sin(now * 40), a = at(B.a), z = at(B.p); boltsV.put(a, z, LASER.col, LASER.w * f, 1); boltsV.put(a, z, [9, 7.5, 8.5], LASER.w * .3, 1); }
    // The line of a lancer that is aiming: thin at first, bright just before it fires.
    for (const m of bots) if (m.charge > 0 && m.aimP && m.b) { const at = q => V().copy(q).applyQuaternion(m.b.spinQ).add(m.b.pos).sub(camPos), a = at(muzzle(m, V())), z = at(m.aimP), k = 1 - m.charge / CHARGE; boltsV.put(a, z, m.cls.gun.col, .006 + .012 * k * k, .12 + .7 * k * k); }
    for (let i = streaks.length - 1; i >= 0; i--) { const s = streaks[i], k = 1 - s.t / STREAK; if (k <= 0 || s.dom === 'g' && s.b !== gBody) { streaks.splice(i, 1); continue; } s.t += c.dt; if (s.v) { s.a.addScaledVector(s.v, c.dt); s.p.addScaledVector(s.v, c.dt); }
      const w = q => s.dom === 's' ? V().copy(q).add(O()).sub(camPos) : V().copy(q).applyQuaternion(s.b.spinQ).add(s.b.pos).sub(camPos), a = w(s.a), p = w(s.p); boltsV.put(a, p, s.col, s.w * k * near1(Math.min(a.length(), p.length()) + 8), k); }
    for (let i = flares1.length - 1; i >= 0; i--) { const f = flares1[i]; if ((f.t += c.dt) > (f.life || .075)) { flares1.splice(i, 1); continue; }
      const at = f.at ? f.at(t0) : null, w = at ? at.sub(camPos) : f.dom === 's' ? t0.copy(f.p).add(O()).sub(camPos) : t0.copy(f.p).applyQuaternion(f.b.spinQ).add(f.b.pos).sub(camPos), k = 1 - f.t / (f.life || .075), fw = f.w * near1(w.length()), d = f.dom === 's' ? t1.copy(f.d) : t1.copy(f.d).applyQuaternion(f.b.spinQ);
      boltsV.put(w, t2.copy(w).addScaledVector(d, fw * (f.life ? .6 : 5 + 9 * (1 - k))), f.col, fw * (.6 + .5 * k), k * 1.6); }
    boltsV.end();
    hitShow = Math.max(0, hitShow - c.dt * 4); hitMark.style.opacity = Math.min(1, hitShow).toFixed(2);
    const showSuit = (c.state === 'walk' || c.inside) && suit.hp < 99.5; suitBar.style.display = showSuit ? '' : 'none'; if (showSuit) suitBar.querySelector('s').style.width = (suit.hp | 0) + '%';
  }

  // ---- the player's guns
  let gunCool = 0, gunSide = 1;
  const HAND_GUN = WEAPONS.pistol, SPACE_BLAST = { ...WEAPONS.blast, speed: 700, range: 3500, col: [11, 4.5, 1], w: .22, len: 5, heavy: true, name: 'blast' }; WEAPONS.turret.id = 1; WEAPONS.nose.id = 2; WEAPONS.pistol.id = 3; for (const k in WEAPONS) WEAPONS[k].name = k;
  // Shots go toward the cursor; onto the nearest contact close to it, with lead.
  function assist(fromW, dirW, gun, vShooter, cone) {
    let best = null, bd = cone;
    for (const m of bots) { if (!m.alive || m.post) continue; const w = worldOf(m, t0).sub(fromW), d = w.length(); if (d > gun.range) continue; const a = Math.acos(Math.min(1, w.dot(dirW) / d)); if (a < bd) { bd = a; best = m; } }
    if (!best) return dirW;
    const w = worldOf(best, t0).sub(fromW), mv = best.dom === 's' ? t1.copy(best.v).sub(vShooter) : t1.copy(best.v).applyQuaternion(best.b.spinQ).sub(vShooter), t = lead(w, mv, gun.speed);
    return w.addScaledVector(mv, t).normalize().clone();
  }
  // Where to aim to meet the contact nearest to the line of sight, or null (for the gunner's sight).
  function leadMark(fromW, dirW, gun, cone = .3) { let near = false; for (const m of bots) { const w = worldOf(m, t0).sub(fromW), d = w.length(); if (d < gun.range && w.dot(dirW) > d * Math.cos(cone)) { near = true; break; } } return near ? assist(fromW, dirW, gun, vp, cone) : null; }
  function playerGuns(dt, c) {
    gunCool -= dt;
    if (c.shipGun && gunCool <= 0) {
      const SHIP_GUN = c.gunFrom ? WEAPONS.turret : WEAPONS.nose; gunCool = Math.max(SHIP_GUN.every + Math.max(gunCool, -.03), 0); gunSide = -gunSide; c.fired?.();
      const side = t2.set(1, 0, 0).applyQuaternion(c.shipQ), fwd = t3.set(0, 0, -1).applyQuaternion(c.shipQ);
      const gun = c.gunFrom?.(), from = gun?.p || c.shipPos.clone().addScaledVector(side, gunSide * c.shipR * .35).addScaledVector(fwd, c.shipR * .6);
      const low = gBody && c.nb === gBody && c.alt < 3000;
      // A turret's shot leaves along its barrel: helped onto a target by a degree at most.
      const dir = assist(from, gun?.dir || c.aimDir, SHIP_GUN, low ? V().copy(shipV.g).applyQuaternion(gBody.spinQ) : vp, gun ? .018 : .05);
      if (low) { const b = gBody, q = b.terrain.qi; shoot('g', b, 1, from.clone().sub(b.pos).applyQuaternion(q), dir.clone().applyQuaternion(q), shipV.g, SHIP_GUN, 1, gun?.at); }
      else shoot('s', null, 1, V().copy(from).sub(O()), dir, vp, SHIP_GUN, 1, gun?.at);
      audio.shot?.(gun ? 'turret' : 'nose');
    }
    // c.handGun: { p: the muzzle, dir } in the world, for the frame in which it fires.
    if (c.handGun?.space) { const g = c.handGun, w = WEAPONS[g.kind || 'pistol'], gun = g.kind === 'blast' ? SPACE_BLAST : w; shoot('s', null, 1, V().copy(g.p).sub(O()), assist(g.p, g.dir, gun, vp, .02), vp, gun, 1, g.at); if (g.kind !== 'blast') { const p = V().copy(g.p).sub(O()); trace(null, p, p.clone().addScaledVector(g.dir, w.range), g.at); } }
    else if (c.handGun && gBody) {
      const b = gBody, q = b.terrain.qi, { p, dir } = c.handGun, d = assist(p, dir, HAND_GUN, ZERO, .012).applyQuaternion(q), from = p.clone().sub(b.pos).applyQuaternion(q);
      shoot('g', b, 1, from, d, ZERO, HAND_GUN, 1, c.handGun.at, c.handGun.stop || 0); trace(b, from, from.clone().addScaledVector(d, c.handGun.stop || HAND_GUN.range), c.handGun.at);
    }
  }

  // ---- the outposts: each that stands near has a body in the fight
  function postsStep(dt, c) {
    field.step({ on: HOST.on && !!c.outposts && c.W < 1.5, body: c.world, seed: c.seed, camPos, dt, now, posts: c.outposts || NONE, shake: c.shake });
    for (let i = bots.length - 1; i >= 0; i--) { const m = bots[i]; if (m.post && (m.post.dead || m.post.gone || !field.list.includes(m.post))) remove(m); }
    for (const e of field.list) {
      if (e.dead) continue; const near = e.space ? e.d < 60e3 : e.body === gBody && e.d < 6e3; let m = bots.find(q => q.post === e);
      if (follow) { if (m) { e.hp = m.hp / m.maxHp; if (e.space) e.p.copy(m.p).add(O()).sub(e.body.pos); } continue; }
      if (!near) { if (m) remove(m); if (e.space && e.d < 3e5) field.dodge(e, dt, c.shipPos); continue; }
      if (!m) { m = newBot(e.space ? 'forge' : 'nest', e.space ? 's' : 'g', V().copy(e.p), V()); m.post = e; m.b = e.space ? undefined : e.body; m.hp = m.maxHp * e.hp; m.stance = 'relentless'; m.R = e.R; bots.push(m); if (e.space) { m.p.add(e.body.pos).sub(O()); m.pp.copy(m.p); } }
      if (m.hp / m.maxHp < e.hp - 1e-6) e.alarm = 45; e.hp = Math.max(0, m.hp / m.maxHp); m.q.copy(e.q); m.alert = e.alert;
      if (!e.space) continue;
      // It sees a missile leave, and moves. Its guns and its raiders keep one busy meanwhile.
      const d = m.p.distanceTo(lp); if (d < 7e3 || laser.missiles.some(q => t0.copy(q.p).add(q.ref ? q.ref.pos : ZERO).sub(O()).distanceTo(m.p) < 60e3)) { if (e.alarm < 1 && d < 40e3) c.toast?.('The foundry is moving'); e.alarm = Math.max(e.alarm, 20); }
      field.dodge(e, dt, c.shipPos); m.v.copy(e.v).add(e.body.vel || ZERO).sub(ref?.vel || ZERO); m.p.copy(e.p).add(e.body.pos).sub(O());
      if (c.dead || c.grounded) continue;
      if (d < m.cls.gun.range && (e.fireT -= dt) < 0) { if (e.burst-- <= 0) { e.burst = 4 + (Math.random() * 4 | 0); e.gate = Math.random() * 4 | 0; e.fireT = rnd(1.6, 3) / L().rate; } else { e.fireT = 1 / (m.cls.gun.rate * L().rate); const p = field.gate(e, e.gate || 0, V()).add(e.body.pos).sub(O()), r = V().copy(lp).sub(p), rel = V().copy(vp).sub(m.v), dir = r.addScaledVector(rel, lead(r.clone(), rel, m.cls.gun.speed)).normalize().add(V().randomDirection().multiplyScalar(L().err * 1.6)).normalize(); shoot('s', null, 0, p, dir, m.v, m.cls.gun, L().dmg * th.dmg); bolts[bolts.length - 1].by = m; } }
      if (d < 26e3 && HOST.raiders && (e.spawnT -= dt) < 0) { e.spawnT = rnd(38, 65) * L().every; if (bots.filter(q => q.dom === 's' && !q.post).length < Math.min(3, L().max)) { const g = { type: 'raider', p: V(), v: V(), kinds: Array(L().guns).fill('dart'), far: false, tick: 0, provoked: true, n: V(), phase: Math.random() * 6.28, losses: 0, size: L().guns, age: 0 }; groups.push(g);
        g.kinds.forEach((k, i) => { const q = newBot(k, 's', field.gate(e, i, V()).add(e.body.pos).sub(O()), V()); q.v.copy(q.p).sub(m.p).normalize().multiplyScalar(160).add(m.v); q.q.setFromUnitVectors(Zp, V().copy(q.v).sub(m.v).normalize()); q.g = g; q.stance = 'aggressive'; q.idx = i; q.phi = i * 2.1; bots.push(q); }); c.toast?.('Raiders leave the foundry'); } }
    }
  }
  const NONE = { dead: () => false };

  // ---- each frame
  // c: {dt, camPos, camera, P state, ref, nb, bodies, W, alt, inside, aimFrom, aimDir, shipPos, shipQ, shipR,
  //     walkPos, rover, shipGun, handGun, hit(amount, dirWorld, 'ship'|'suit'|'rover', strike), say, toast, threat,
  //     strike(a, b): where the way a->b (from the ship's middle, world axes) meets the hull, shipPoint(k, out),
  //     people: more persons on foot [{id, kind, pos, r}]}
  function update(c) {
    const dt = c.dt; now += dt; camPos = c.camPos; last = c;
    if (warmFrames > 0 && --warmFrames === 0) for (const [k, m] of warmers) { scene.remove(m.root); m.root.traverse(o => o.frustumCulled = true); (pool[k] ||= []).push(m); }
    // Without bots there is still a gunner in a turret, who may shoot at rocks.
    if (!HOST.on && !follow) { if (bots.length || groups.length) clearAll(); if (!c.gunFrom && !c.handGun && !c.shipGun && !rays.length && !traces.length && !beams.size && !bolts.length && !flares1.length && !streaks.length) { draw(c); return; } }
    // A freed world is safe, at every level. The fewer outposts are left, the rarer they come.
    th = c.posts?.free ? THREAT[0] : THREAT[Math.max(L().floor, c.threat ?? OPEN_SPACE)]; if (c.posts?.left && c.posts.left < c.posts.all) th = { ...th, every: th.every * c.posts.all / c.posts.left }; c.grounded = c.state === 'landed' || c.state === 'walk';
    // Craft in space: the player's frame, his place and speed in it.
    if (!refSet || c.ref !== ref) { if (refSet) rebase(c.ref); else ref = c.ref; refSet = true; }
    lp.copy(c.shipPos).sub(O());
    if (lpPrev) { const jump = lp.distanceTo(lpPrev); if (jump > Math.max(2e4, 60e3 * dt)) { clearSpace(); lpPrev = null; } }
    if (lpPrev) vp.lerp(t0.copy(lp).sub(lpPrev).divideScalar(Math.max(dt, 1e-4)), 1 - Math.exp(-dt * 10)); else vp.set(0, 0, 0);
    if (c.W > 1.5 || c.dead) { clearSpace(); if (c.W > 1.5) clearGround(); }
    nearBodies.length = 0; for (const b of c.bodies) if (b.terrain && b.pos.distanceTo(c.shipPos) < b.R + Math.max(0, b.hMax || 0) + 60e3) nearBodies.push(b);
    // Ground: the world under the ship or the person, and what stands on it.
    const nb = c.nb?.terrain && c.nb.kind === 'rock' && c.nb.type !== 'asteroid' && !c.nb.fragment && (c.grounded || c.alt < 4000) ? c.nb : null;
    if (nb !== gBody) { clearGround(); gBody = nb; tracks.clear(); shipV.g.set(0, 0, 0); }
    if (gBody) { const q = gBody.terrain.qi, onFoot = c.state === 'walk' && !c.inside; gp.copy(onFoot ? c.walkPos : c.shipPos).sub(gBody.pos).applyQuaternion(q); c.shipLocal = c.shipPos.clone().sub(gBody.pos).applyQuaternion(q); }
    if (kept) putBack(c);
    // Whom they may attack: the ship wherever it is, and everybody on foot under the open sky.
    c.targets = []; if (!c.dead) { aim(c, 'ship', 'ship', c.shipPos, c.shipR, dt);
      if (gBody && c.state === 'walk' && !c.inside && !c.cave) { const u = V().copy(c.walkPos).sub(gBody.pos).normalize(); aim(c, 'me', c.rover ? 'rover' : 'suit', u.multiplyScalar(c.rover ? -.6 : -.8).add(c.walkPos), c.rover ? 2.2 : .9, dt); }
      for (const q of c.people || []) aim(c, q.id, q.kind || 'suit', q.pos, q.r || .9, dt); }
    if (gBody) {
      for (const m of bots) if (m.dom === 's') { (m.o ||= V()).copy(m.p).add(O()).sub(gBody.pos).applyQuaternion(gBody.terrain.qi); m.op ||= m.o.clone(); } else { (m.o ||= V()).copy(m.p).applyQuaternion(gBody.spinQ).add(gBody.pos).sub(O()); m.op ||= m.o.clone(); }
      if (HOST.on && !follow && (scanT -= dt) < 0) { scanT = .5; if (th.raids) scanTurrets(gBody, c); }
      if (c.grounded && HOST.on && !follow && HOST.hover && th.raids && (c.targets.length > 1 || !c.cave) && (hoverT -= dt * ((source(gBody)?.d ?? 1e9) < 1200 ? 2.2 : 1)) < 0) { hoverT = rnd(95, 165) * L().every * th.every * (c.targets.length > 1 ? 1 : 1.8); if (bots.reduce((a, m) => a + (m.dom === 'g' && !m.post && m.kind !== 'turret' ? m.kind === 'mite' ? .34 : 1 : 0), 0) < 2 + th.more) spawnWave(gBody, 1 + Math.min(1, th.more) + (Math.random() * (HOST.level === 'easy' ? 1.5 : 2.4) | 0)); }
    }
    postsStep(dt, c);
    // Encounters in space.
    // also while the ship stands on a world: those come down for it.
    const spaceOk = HOST.on && !follow && !c.dead && c.W < 1.5 && vp.length() < 40e3 && (c.grounded ? th.raids : c.state === 'fly' && !(gBody && c.alt < 4000));
    if (spaceOk && (HOST.traders || HOST.patrols || HOST.raiders || HOST.hunters) && (spawnT -= dt) < 0) {
      spawnT = rnd(60, 130) * L().every * th.every * (!c.grounded ? 1 : c.targets.length > 1 ? 1.5 : 2.4);
      const n = bots.filter(m => m.dom === 's' && !m.post).length + groups.filter(g => g.far).reduce((a, g) => a + g.kinds.length, 0);
      const opts = Object.entries(GROUPS).filter(([t]) => HOST[SET[t]] && (WILD[t] ? th.raids : !c.grounded)), sum = opts.reduce((a, [, g]) => a + g.w, 0);
      if (n < L().max + th.more && groups.length < 3 && sum) { let r = Math.random() * sum; const [type] = opts.find(([, g]) => (r -= g.w) < 0) || opts[0]; spawnGroup(type, c); }
    }
    // Far groups: coarse steps, kept only while they will be here soon.
    for (let i = groups.length - 1; i >= 0; i--) {
      const g = groups[i]; g.age += dt;
      if (!g.far) { if (!bots.some(m => m.g === g)) groups.splice(i, 1); continue; }
      if (!HOST[SET[g.type]]) { groups.splice(i, 1); continue; }
      g.p.addScaledVector(g.v, dt);
      if ((g.tick -= dt) > 0) continue; g.tick = 1;
      const r = t0.copy(lp).sub(g.p), d = r.length(), close = r.dot(t1.copy(g.v).sub(vp)) / d;
      if (g.type !== 'trader') g.v.copy(r).multiplyScalar(g.type === 'patrol' ? 2200 / d : 3000 / d).add(vp);
      const n = bots.filter(m => m.dom === 's' && !m.post).length;
      if (d < NEAR && n + g.kinds.length <= L().max + 1 + th.more) materialize(g, c);
      else if (d > 200e3 || (close <= 0 && d > NEAR) || (d - NEAR) / Math.max(close, 1) > 120) groups.splice(i, 1);
    }
    playerGuns(dt, c);
    // Point defence: missiles that come close may be shot down.
    for (const mi of laser.missiles) {
      const mp = t0.copy(mi.p).add(mi.ref ? mi.ref.pos : ZERO).sub(O());
      for (const m of bots) {
        if (m.dom !== 's' || !m.cls.pd || !stanceHostile(m) && !m.g?.provoked && m.stance !== 'passive') continue;
        const d = mp.distanceTo(m.p); if (d > 3500 || d < (m.R || 10) * 2) continue;
        if (Math.random() < m.cls.pd * L().pd * dt) {
          shoot('s', null, 0, m.p, t1.copy(mp).sub(m.p).normalize(), m.v, { speed: 6000, range: d * 1.05, dmg: 0, col: m.cls.gun.col }, 0);
          fx.fireball(frameOf(ref), mp.clone(), V(0, 1, 0), 30, 1, .7, 1.2); sparkAt('s', null, mp.clone(), 40, [10, 6, 2]);
          laser.dropMissile?.(mi); c.toast?.(`${m.cls.name} shot down your missile`); break;
        }
      }
    }
    // Minds: craft near the player, every frame. Following another's game: only carried on.
    if (follow) for (const m of bots) { m.p.addScaledVector(m.v, dt); if (m.dom === 'g') { const u = t0.copy(m.p).normalize(); m.up.copy(u); } }
    else for (let i = bots.length - 1; i >= 0; i--) {
      const m = bots[i]; if (m.post) continue; if (!enabledFor(m) && !m.dev) { remove(m); continue; }
      if (m.dom === 's') { thinkSpace(m, dt, c); if (m.alive) { m.p.addScaledVector(m.v, dt); if (m.p.distanceTo(lp) > DROP * 1.5) remove(m); } }
      else { if (m.b !== gBody) { remove(m); continue; } thinkGround(m, dt, c); if (m.alive) m.p.addScaledVector(m.v, dt); }
    }
    stepBolts(dt, c);
    draw(c);
    lpPrev = (lpPrev || V()).copy(lp);
  }

  // ---- missiles (laser.js) home on contacts and burst near them
  // What the scope is on: the nearest to the middle, with its distance.
  function sighted(fromW, dirW, wide = .004) { let best = null, c = Infinity; for (const m of bots) { if (!m.alive || camDist(m) > 6000) continue; const w = worldOf(m, V()).sub(fromW), d = w.length(), a = Math.acos(Math.min(1, w.dot(dirW) / d)) - Math.atan((m.R || 1.5) / d); if (a < wide && a < c) { c = a; best = { m, name: m.cls.name, hp: Math.max(0, m.hp / m.maxHp), d }; } } return best; }
  function lockOn(fromW, dirW) {
    let best = null, bd = .06;
    for (const m of bots) { if (m.post) continue; const w = worldOf(m, t0).sub(fromW), d = w.length(); if (d > 40e3) continue; const a = Math.acos(Math.min(1, w.dot(dirW) / d)); if (a < bd) { bd = a; best = m; } }
    if (!best) return null;
    const lock = { bot: best, broken: false, alive: () => best.alive && !lock.broken, pos: out => worldOf(best, out) };
    return lock;
  }
  // The same for a missile of somebody else's, by number.
  function lockId(id) { const m = bots.find(q => q.id === id); if (!m) return null; const lock = { bot: m, broken: false, alive: () => m.alive && !lock.broken, pos: out => worldOf(m, out) }; return lock; }
  function hitBots(fromW, dirW, len) {
    let best = null;
    for (const m of bots) {
      if (m.post) { const w = worldOf(m, t2), qb = m.dom === 'g' ? m.b.spinQ.clone().invert() : ID, a = V().copy(fromW).sub(w).applyQuaternion(qb), h = field.touch(m.post, a, V().copy(dirW).multiplyScalar(len).applyQuaternion(qb).add(a), m.dom === 's' ? 30 : 3); if (h && (!best || h.t * len < best.t)) best = { t: h.t * len, bot: m, p: fromW.clone().addScaledVector(dirW, h.t * len) }; continue; }
      const w = worldOf(m, t0), fuse = (m.R || 5) + (m.dom === 's' ? 40 : 4), a = t1.copy(fromW).sub(w), b2 = t2.copy(a).addScaledVector(dirW, len), [d, t] = segDist(a, b2);
      if (d < fuse && (!best || t * len < best.t)) best = { t: t * len, bot: m, p: fromW.clone().addScaledVector(dirW, t * len) };
    }
    return best;
  }
  function missileHit(h, ghost = false, kind = 'missile') {
    const m = h.bot, f = m.dom === 's' ? frameOf(ref) : m.b, at = m.dom === 's' ? h.p.clone().sub(O()) : h.p.clone().sub(m.b.pos).applyQuaternion(m.b.terrain.qi);
    fx.fireball(f, at, m.dom === 'g' ? at.clone().normalize() : V(0, 1, 0), m.dom === 's' ? 260 : 40, 1, 2.4, 1.3);
    for (const o of [...bots]) { const d = worldOf(o, V()).distanceTo(h.p), R = o.dom === 's' ? WEAPONS.missile.blast : WEAPONS.missile.blastGround; if (o.post) { const k = heavyAt(kind, o === m ? 0 : d, o.R); if (k > 0 && !ghost) damage(o, o.maxHp * k, true, null); } else if (d < R && !ghost) damage(o, WEAPONS.missile.dmg * (1 - d / R) ** .8, true, null); }
    const d = h.p.distanceTo(camPos); audio.boom(Math.min(1, 300 / (1 + d / 50)), 160);
  }
  // A charge or a missile has burst at p (the body's frame) on b: everybody near is hurt and thrown back. skip: who was hit squarely.
  function splash(b, p, kind, { ghost = false, skip = null } = {}) {
    if (b && b !== gBody) return 0; const w = WEAPONS[kind], R = (kind === 'missile' ? w.blastGround : BURST[kind]) * (b ? 1 : 5); let n = 0;
    for (const m of [...bots]) { const q = !b ? m.dom === 's' ? m.p : m.o : m.dom === 'g' ? m.b === b && m.p : m.o; if (!q || m === skip || !m.alive) continue; if (m.post) { if (kind === 'missile') continue; const h = b ? m.dom === 'g' : m.dom === 's', at = h && field.touch(m.post, t0.copy(p).sub(q).clone(), t1.copy(p).sub(q).clone(), R * .5); if (at && !ghost) damage(m, w.dmg * .85 * (BURST.armour[m.kind] || 1) * (at.core ? 2 : 1), true, null); if (at) n++; continue; } const d = Math.max(0, q.distanceTo(p) - (m.R || 1.5) * .7), a = burstDamage(w.dmg * (kind === 'missile' ? 1 : BURST.armour[m.kind] || 1), d, R); if (!(a > 0)) continue; n++;
      if (m.dom === 'g' && m.kind !== 'turret') m.v.addScaledVector(t2.copy(q).sub(p).normalize(), (m.kind === 'crab' ? 1.5 : 12) * (1 - d / R)); if (!ghost) damage(m, a, true, null); }
    return n;
  }
  // Our own drones (rc.js), told in the world: a shot, what they fly into, and their end.
  const intoFrame = (b, p) => b ? V().copy(p).sub(b.pos).applyQuaternion(b.terrain.qi) : inSpace(p);
  function rcShot(b, p, dir, v, name, at) {
    const w = WEAPONS[name], gun = b ? w : { ...w, speed: w.speed * 3, range: w.range * 7, w: w.w * 4, len: w.len * 3 }, d = assist(p, dir, gun, b ? ZERO : vp, .03);
    if (b) { const q = b.terrain.qi; shoot('g', b, 1, intoFrame(b, p), d.applyQuaternion(q), V().copy(v).applyQuaternion(q), gun, 1, at); } else shoot('s', null, 1, inSpace(p), d, V().copy(vp).add(v), gun, 1, at); audio.shot?.(name === 'needle' ? 'pistol' : 'nose', name === 'needle' ? .6 : 1);
  }
  const rcTouch = (b, p, r) => { const q = intoFrame(b, p); return bots.find(m => { const o = b ? m.dom === 'g' ? m.b === b && m.p : m.o : m.dom === 's' ? m.p : m.o; return o && m.alive && (m.post ? !!met(m, q, q, o, o, (m.R || 0) + r) : o.distanceTo(q) < r + (m.R || 1.5) * (b ? .9 : 1)); }) || null; };
  function rcBoom(b, pw, kind, ghost) { const p = intoFrame(b, pw), f = b || frameOf(ref), k = kind === 'ramlarge' ? 1.9 : 1, far = pw.distanceTo(camPos); fx.fireball(f, p, b ? p.clone().normalize() : V(0, 1, 0), (b ? 5 : 16) * k, 1, 1.4, 1.6); sparkAt(b ? 'g' : 's', b, p, 70, [12, 6, 2], (b ? 2.5 : 1.6) * k, b ? p.clone().normalize() : null, b ? null : vp); audio.boom(Math.min(1, 60 / (20 + far * .2)), 260); splash(b, p, kind, { ghost }); }
  // The same for a ship's missile that struck the ground (world point).
  function missileGround(b, pw, ghost, kind = 'missile') {
    const p = V().copy(pw).sub(b.pos).applyQuaternion(b.terrain.qi);
    if (!ghost && HOST.on) for (const e of field.list) { if (e.dead || e.space || e.body !== b) continue; const k = heavyAt(kind, p.distanceTo(e.p), e.R); if (!(k > 0)) continue; const m = bots.find(q => q.post === e); if (m) damage(m, m.maxHp * k, true, null); else if (!follow) { e.hp -= k; e.alarm = 40; if (e.hp <= 0) { fallen(e); last.reward?.('nest', e.name); } } }
    return splash(b, p, 'missile', { ghost });
  }
  // Rover shots (rover-fx.js), in the body's frame.
  function roverHit(b, a, p, hand = false, ghost = false) {
    for (const m of bots) { const q = m.dom === 'g' ? m.b === b && m.p : b === gBody && m.o; if (!q) continue; const h = met(m, a, p, q, q, Math.max(1.8, (m.R || 2) + .5), m.dom === 'g'); if (h) { const at = a.clone().lerp(p, h.t); if (!ghost) damage(m, WEAPONS[hand ? 'blast' : 'rover'].dmg * h.k * (BURST.armour[m.kind] || 1), true, m.dom === 'g' ? at : null); return { p: at, bot: m }; } }
    return null;
  }
  // The hand laser: a steady beam, felt in small bites. c.beam: { p, end, dmg } in the body's frame (dmg 0: somebody else's).
  const beams = new Map();
  // b: the world in whose frame it is; null: in space, in the frame of the craft there.
  function reachOf(b, from, to, wide = 0) {
    let end = to.clone(), best = 2, on = null, k = 1; const tG = b ? groundHit(b, from, to, true) : -1; if (tG >= 0) end = from.clone().lerp(to, tG);
    for (const m of bots) { const q = !b ? m.dom === 's' ? m.p : m.o : m.dom === 'g' ? m.b === b && m.p : m.o; if (!q || !m.alive) continue; const h = met(m, from, end, q, q, Math.max(.9, m.R || 1.5) + wide, m.dom === (b ? 'g' : 's')); if (h && h.t < best) { best = h.t; on = m; k = h.k; } }
    if (on) end = from.clone().lerp(end, best); return { end, on, k };
  }
  // What the cross is on: the nearest of them along the look, or null. The eye is not where the muzzle is, so a
  // shot has to go to that one itself, not to the hill behind it. eye, dir: in the frame of b (null: in space).
  function aimed(b, eye, dir, most, slack = .012) {
    let best = null, near = most; for (const m of bots) { if (!m.alive || m.post) continue; const q = !b ? m.dom === 's' ? m.p : m.o : m.dom === 'g' ? m.b === b && m.p : m.o; if (!q) continue;
      const v = t0.copy(q).sub(eye), t = v.dot(dir); if (t < 1 || t > near) continue; if (v.addScaledVector(dir, -t).length() < Math.max(.9, m.R || 1.5) + slack * t) { near = t; best = q; } } return best ? best.clone() : null;
  }
  const inSpace = p => V().copy(p).sub(O()), rays = [];
  // A pistol shot is a line of light from the muzzle to where it goes. The bolt
  // itself is too fast to be in every picture; this always is, at least once.
  const traces = [], TRACE = .15;
  function trace(b, from, to, at = null) { if (traces.length > 7) traces.shift(); traces.push({ b, from: from.clone(), p: reachOf(b, from, to).end, at, t: 0 }); }
  // One charge of the burst laser: there at once, its tail right behind it.
  function ray(b, from, to, ghost = false) {
    if (b && b !== gBody) return null; const { end, on, k: hard } = reachOf(b, from, to, .25), W = WEAPONS.pulse, dom = b ? 'g' : 's', n = V().copy(from).sub(end).normalize(); rays.push({ b, a: from.clone(), p: end.clone(), t: 0 }); if (flares1.length < 24) flares1.push({ dom, b, p: from.clone(), d: n.clone().negate(), col: [9, 5, 15], w: .1, t: 0, life: .09 }); if (rays.length > 12) rays.shift();
    sparkAt(dom, b, end.clone().addScaledVector(n, .1), on ? 60 : 26, W.col, (on ? 1.5 : 1) * Math.min(1, (last.camera?.fov || 64) / 32), n, on && on.dom === dom ? on.v : null); laser.flash?.(b || frameOf(ref), from, W.col, 5);
    if (!ghost) { stats.shots = (stats.shots || 0) + 1; if (share || follow) out.push({ t: 'ray', b: b ? b.name : null, p: b ? arr(from) : arr(inSpace(last.shipPos).negate().add(from)), e: b ? arr(end) : arr(inSpace(last.shipPos).negate().add(end)) }); if (on) damage(on, W.dmg * hard * through(on.kind, 'pulse'), true, null); }
    return { end, on };
  }
  function beam(b, from, to, dt, who = 'me', kind = 'laser') {
    const LASER = WEAPONS[kind] || WEAPONS.laser;
    if (b && b !== gBody) return to.clone(); const { end, on } = reachOf(b, from, to); const B = beams.get(who) || { bite: 0, tell: 0 }; Object.assign(B, { W: LASER, b, a: from.clone(), p: end, t: now, held: true }); beams.set(who, B);
    if (who !== 'me') return end; B.bite += dt; if ((B.tell -= dt) <= 0) { B.tell = .1; if ((share || follow) && b) out.push({ t: 'beam', b: b.name, p: arr(from), e: arr(end), w: kind === 'laser' ? undefined : kind }); }
    if (B.bite >= LASER.every) { const bites = Math.floor(B.bite / LASER.every + 1e-6); B.bite -= bites * LASER.every; const n = V().copy(from).sub(end).normalize(); if (b || on) sparkAt(b ? 'g' : 's', b, end.clone().addScaledVector(n, .08), on ? 12 : 4, LASER.col, on ? .5 : .3, n); if (on) damage(on, LASER.dmg * bites * through(on.kind, 'laser'), true, null); }
    return end;
  }
  // The player is hit: ship hull is main.js's; the suit is kept here.
  function hurtSuit(amount) { suit.hp -= amount; suit.hitT = now; return suit.hp <= 0; }
  // A wound stays as long as there is a fight: whoever wants to be well before it is over takes the aid kit.
  const CALM = 450, inFight = () => !!gBody && HOST.on && bots.some(m => m.alive && m.dom === 'g' && !m.post && !m.fleeing && (m.kind !== 'turret' || m.sees) && m.p.distanceTo(gp) < CALM);

  function placeTurret(b, dist) {
    const u = gp.clone().normalize(), f = V(0, 0, -1).applyQuaternion(last.camera.quaternion).applyQuaternion(b.terrain.qi), e = f.addScaledVector(u, -f.dot(u)).normalize();
    const d = gp.clone().addScaledVector(e, dist).normalize(), h = b.terrain.edits.height(d.x, d.y, d.z, 2), p = d.clone().multiplyScalar(b.R + h);
    const m = newBot('turret', 'g', p, V()); m.b = b; m.key = 'dev' + Math.random(); m.stance = 'relentless'; m.dev = true; m.base = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d); bots.push(m);
  }
  const spawn = (type, c) => { if (type === 'hover') { if (gBody) spawnHover(gBody, 3); return; } if (type === 'mite' || type === 'lancer' || type === 'crab') { if (gBody) spawnGround(gBody, Array(type === 'mite' ? 5 : 1).fill(type)); return; } if (type === 'turret') { if (gBody) placeTurret(gBody, 28); return; } if (type === 'nest' || type === 'forge') return; spawnGroup(type, c, 24e3); const g = groups[groups.length - 1]; if (g) { g.tick = 0; } };
  // ---- one player's game for all: exportState() goes to the others about ten times a second, the events
  // of take() as they come; those who follow apply both and send { t: 'hurt', id, a } for what they hit.
  const q6 = q => [q.x, q.y, q.z, q.w].map(x => +x.toFixed(4)), vec = a => V(...a);
  function exportState() { return { v: 1, body: gBody?.name || null, b: bots.map(m => ({ id: m.id, k: m.kind, d: m.dom, p: arr(m.dom === 's' ? t3.copy(m.p).sub(lp) : m.p), v: arr(m.dom === 's' ? t3.copy(m.v).sub(vp) : m.v), q: q6(m.dom === 'g' && m.kind === 'turret' ? m.base : m.q), hp: +(m.hp / m.maxHp).toFixed(3), s: m.stance, f: m.fleeing ? 1 : 0, o: m.post?.id, w: +m.alert.toFixed(2), y: +m.yaw.toFixed(3), e: +m.pitch.toFixed(3), u: m.boost, c: m.charge > 0 && m.aimP ? [+m.charge.toFixed(2), ...arr(m.aimP)] : undefined })) }; }
  function importState(o) { const have = new Map(bots.map(m => [m.id, m])), seen = new Set();
    for (const q of o?.b || []) { if (!CLS[q.k] || q.d === 'g' && (!gBody || gBody.name !== o.body)) continue; seen.add(q.id); let m = have.get(q.id); if (!m) { m = newBot(q.k, q.d, V(), V()); m.id = q.id; m.b = q.d === 'g' ? gBody : undefined; if (CLS[q.k].post) { m.post = field.byId(String(q.o)); if (!m.post) continue; m.post.gone = false; } m.g = q.d === 's' ? { type: 'raider', provoked: true, size: 1, losses: 0 } : undefined; m.pp.copy(vec(q.p)).add(q.d === 's' ? lp : ZERO); bots.push(m); }
      // Between two messages they fly on by themselves: a small difference is taken up softly.
      const to = vec(q.p), known = have.has(q.id); m.v.copy(vec(q.v)); if (q.d === 's') { to.add(lp); m.v.add(vp); } const gap = to.distanceTo(m.p); if (known && gap < (q.d === 's' ? 400 : 8)) m.p.lerp(to, .4); else { m.p.copy(to); m.pp.copy(to); }
      if (q.k === 'turret') (m.base ||= new T.Quaternion()).fromArray(q.q); else if (known) m.q.slerp(qT.fromArray(q.q), .6); else m.q.fromArray(q.q); m.hp = q.hp * m.maxHp; m.stance = q.s; m.fleeing = !!q.f; m.alert = q.w; m.yaw = q.y; m.pitch = q.e; m.boost = m.thrust = q.u; if (Array.isArray(q.c) && q.c.length === 4 && q.c.every(Number.isFinite)) { m.charge = q.c[0]; m.aimP = V(q.c[1], q.c[2], q.c[3]); } else m.charge = 0; }
    for (const m of [...bots]) if (!seen.has(m.id)) remove(m); }
  // ---- the save: everybody about as they are, those still far off, the turrets shot down, what the outposts have suffered.
  // In space the places are told from the ship, on the ground in the frame of the world.
  let kept = null; const some = ['stance', 'fleeing', 'idx', 'phi', 'life', 'rc', 'hh', 'key', 'mode', 'modeT', 'pack', 'yaw', 'pitch', 'leaving', 'age'], okV = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
  function save() {
    if (follow) return undefined; if (kept) return { ...kept.o, posts: field.save() };
    const gs = groups.map(g => ({ type: g.type, kinds: g.kinds, far: g.far, provoked: g.provoked, phase: g.phase, losses: g.losses, size: g.size, age: g.age, n: arr(g.n), p: arr(t3.copy(g.p).sub(lp)), v: arr(g.v) }));
    return { body: gBody?.name || null, wait: [spawnT, hoverT].map(v => Math.round(v)), groups: gs, posts: field.save(), down: [...destroyed].slice(-60).map(([b, s]) => [b, [...s].slice(-200)]).filter(q => q[1].length),
      b: bots.filter(m => m.alive && !m.post).map(m => ({ k: m.kind, d: m.dom, p: arr(m.dom === 's' ? t3.copy(m.p).sub(lp) : m.p), v: arr(m.v), q: q6(m.q), hp: +(m.hp / m.maxHp).toFixed(3), g: m.g ? groups.indexOf(m.g) : undefined, c: m.cruise ? arr(m.cruise) : undefined, x: Object.fromEntries(some.filter(k => m[k] !== undefined && m[k] !== null).map(k => [k, typeof m[k] === 'number' ? +m[k].toFixed(3) : m[k]])) })) };
  }
  function load(o) { clearAll(); destroyed.clear(); for (const q of Array.isArray(o?.down) ? o.down : []) if (Array.isArray(q) && typeof q[0] === 'string' && Array.isArray(q[1])) destroyed.set(q[0], new Set(q[1])); field.load(o?.posts); kept = o && Array.isArray(o.b) ? { o, s: true, g: true, until: now + 20 } : null; if (kept && Array.isArray(o.wait) && o.wait.every(Number.isFinite)) [spawnT, hoverT] = o.wait; }
  // As soon as the ship, and the world they stood on, are there again.
  function putBack(c) {
    if (follow || now > kept.until) { kept = null; return; } if (c.dead || c.W > 1.5) return; const { o } = kept;
    const put = (q, g) => { if (!CLS[q?.k] || CLS[q.k].post || !okV(q.p) || !okV(q.v) || !(q.hp > 0)) return; const s = q.d === 's'; if (s && !g) return; const m = newBot(q.k, s ? 's' : 'g', vec(q.p), vec(q.v)); if (s) m.p.add(lp); m.pp.copy(m.p); if (Array.isArray(q.q) && q.q.length === 4 && q.q.every(Number.isFinite)) m.q.fromArray(q.q).normalize(); m.hp = Math.min(1, q.hp) * m.maxHp;
      for (const k of some) if (q.x?.[k] !== undefined) m[k] = q.x[k]; if (s) { m.g = g; if (okV(q.c)) m.cruise = vec(q.c); } else m.b = gBody; if (m.kind === 'turret') m.base = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), V().copy(m.p).normalize()); bots.push(m); };
    if (kept.s) { kept.s = false; const gs = (Array.isArray(o.groups) ? o.groups : []).map(g => GROUPS[g?.type] && okV(g.p) && okV(g.v) && okV(g.n) && Array.isArray(g.kinds) && g.kinds.every(k => CLS[k]) ? { ...g, tick: 0, p: vec(g.p).add(lp), v: vec(g.v), n: vec(g.n) } : null); for (const g of gs) if (g) groups.push(g); for (const q of o.b.slice(0, 80)) if (q?.d === 's') put(q, gs[q.g]); }
    if (kept.g && (!o.body || gBody?.name === o.body)) { kept.g = false; if (o.body) { for (const q of o.b.slice(0, 80)) if (q?.d === 'g') put(q); } }
    if (!kept.s && !kept.g) kept = null;
  }
  function applyEvent(e) {
    if (e.t === 'hurt') { const m = bots.find(q => q.id === e.id); if (m) damage(m, +e.a || 0, 'mate', null); }
    else if (e.t === 'dead') { const m = bots.find(q => q.id === e.id); if (m) { m.hp = 0; kill(m); } }
    else if (e.t === 'ray') { if (e.b === null) ray(null, vec(e.p).add(lp), vec(e.e).add(lp), true); else if (gBody && e.b === gBody.name) ray(gBody, vec(e.p), vec(e.e), true); }
    else if (e.t === 'beam') { if (gBody && e.b === gBody.name) beam(gBody, vec(e.p), vec(e.e), 0, e.who || 'mate', e.w === 'roverlaser' ? e.w : 'laser'); }
    else if (e.t === 'shot' && (e.dom === 's' || gBody && (!e.b || e.b === gBody.name))) { const p = vec(e.p), v = vec(e.v); if (e.dom === 's') { p.add(lp); v.add(vp); } if (bolts.length >= MAXB) bolts.shift(); { const at = p.clone(), d = V().copy(e.dom === 's' ? v.clone().sub(vp) : v).normalize(), far = (e.dom === 's' ? V().copy(at).add(O()) : V().copy(at).applyQuaternion(gBody.spinQ).add(gBody.pos)).distanceTo(camPos);
        if (flares1.length < 24) flares1.push({ dom: e.dom, b: e.dom === 'g' ? gBody : null, p: at, d, col: e.col, w: e.w * 1.5, t: 0 }); if (e.own && e.k === 3) trace(e.dom === 'g' ? gBody : null, p, p.clone().addScaledVector(d, e.stop || WEAPONS.pistol.range)); if (e.own && far < 900) audio.shot?.(e.k === 3 ? 'pistol' : e.k === 1 ? 'turret' : 'nose', 1 / (1 + far / 60)); }
      bolts.push({ dom: e.dom, b: e.dom === 'g' ? gBody : null, own: e.own ? 2 : 0, p, p0: p.clone(), from: p.clone(), v, age: 0, life: e.life, stop: e.stop || 0, dmg: 0, col: e.col, w: e.w, len: e.len || (e.dom === 's' ? 40 : 3) }); } }
  // Everything about, seen from `at`: [{ v (world axes), hostile, far, kind }].
  const contacts = at => { const l = []; for (const m of bots) if (m.alive) l.push({ v: worldOf(m, V()).sub(at), hostile: stanceHostile(m), far: false, kind: m.kind }); for (const g of groups) if (g.far) l.push({ v: V().copy(g.p).add(O()).sub(at), hostile: !!WILD[g.type], far: true, kind: g.type }); return l; };
  const counts = () => ({ shots: stats.shots || 0, now: +now.toFixed(2), bots: bots.length, far: groups.filter(g => g.far).length, bolts: bolts.length, streaks: streaks.length });
  return { save, load, field, set probe(f) { probe = f; }, update, leadMark, exportState, importState, applyEvent, take: () => out.splice(0), follow: v => { if (follow !== !!v) { follow = !!v; clearAll(); } }, share: v => { share = v; }, clear: clearAll, lockOn, lockId, hitBots, missileHit, missileGround, splash, roverHit, beam, aimed, ray, inSpace, rcShot, rcTouch, rcBoom, sighted, hurtSuit, inFight, suit, spawn, counts, contacts, bots, settingsChanged: () => { if (!HOST.on) clearAll(); else { spawnT = Math.min(spawnT, rnd(20, 40) * L().every); hoverT = Math.min(hoverT, rnd(20, 40) * L().every); } } };
}
