// The game meets the world one sees: what one digs, carries, mends and is told. main.js calls it; the rules are in world.js.
import { Group, Mesh, BoxGeometry, MeshStandardMaterial, MeshBasicMaterial, CylinderGeometry, Vector3, AdditiveBlending } from 'three';
import { World } from './world.js';
import { Lodes } from './lodes.js';
import { GameUi } from './ui.js';
import { SYSTEMS, GOODS, GEAR } from './goods.js';
import { MISSIONS } from './story.js';
import { has } from './rules.js';
const PICK = 3.4, SLICE = .32, v = new Vector3(), w = new Vector3();
export class Play {
  // game: { scene, env, audio, toast, puff(b, local, colour), net, bodyOf(name), roomAt(id) → rel, place(rel), shipRel(), foes(on), opened(on), persist() }
  constructor(game) {
    this.game = game; this.heat = 0; this.cutT = 0; this.now = {}; this.was = {};
    this.world = new World({ out: m => game.net.send('game', { m }, game.net.net?.host || undefined), tell: (m, who) => { if (game.net.host) game.net.send('game', { m }, who); }, hear: e => this.hear(e), bodyOf: game.bodyOf });
    this.lodes = new Lodes(game.scene, game.env, o => this.world.left(o));
    this.ui = new GameUi({ world: this.world, aboard: () => !!this.now.aboard, room: () => this.now.room, sound: k => this.sound(k), opened: on => game.opened(on) });
    const g = this.crate = new Group(), box = new Mesh(new BoxGeometry(.8, .55, .55), new MeshStandardMaterial({ color: '#d8dde2', roughness: .5, metalness: .4 })), lid = new Mesh(new BoxGeometry(.84, .1, .59), new MeshStandardMaterial({ color: '#ff9a4a', roughness: .5 })), beam = new Mesh(new CylinderGeometry(.05, .22, 26, 8, 1, true), new MeshBasicMaterial({ color: '#ffb46b', transparent: true, opacity: .22, blending: AdditiveBlending, depthWrite: false })); box.position.y = .3; lid.position.y = .58; beam.position.y = 13; g.add(box, lid, beam); g.visible = false; game.scene.add(g);
  }
  // guest: the host's world, one's own things.
  load(saved, guest) { this.ui.hush(); this.world.guest = !!guest; this.world.load(saved?.world, saved?.me); this.begun(); if (guest) this.world.out({ t: 'hello' }); }
  start(mode) { this.ui.hush(); this.world.guest = false; this.world.start(mode); this.begun(); }
  begun() { this.was = {}; this.lodes.clear(); if (this.story) this.game.foes(!!this.world.w.done.wheels); }
  save() { return this.world.save(); }
  get story() { return this.world.story; }
  receive(m, from, host) { this.world.receive(m?.m, from, host); this.lodes.ver++; }
  can(sys) { if (this.world.can(sys)) return true; this.game.toast(`${SYSTEMS[sys].name}: broken`); this.sound('no'); return false; }
  arm(kind) { return kind === 'hand' || this.world.owns(kind); }
  sound(k) { const a = this.game.audio; ({ no: () => a.tone(170, .12, .05, 'square', 130), make: () => { a.tone(420, .12, .06, 'triangle', 640); a.tone(840, .3, .05, 'sine', 860); }, coin: () => { a.tone(980, .07, .05, 'sine', 990); a.tone(1320, .16, .05, 'sine', 1330); }, radio: () => { a.tone(1180, .05, .02, 'square', 1180); a.tone(1480, .07, .018, 'square', 1480); }, pick: () => a.tone(520 + Math.random() * 120, .1, .06, 'triangle', 900), slice: () => { a.tone(300, .09, .05, 'sawtooth', 160); a.tone(1500, .05, .02, 'sine', 900); }, done: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => a.tone(f, .4, .07, 'triangle', f), i * 120)), fixed: () => [196, 294, 392].forEach((f, i) => setTimeout(() => a.tone(f, .5, .09, 'triangle', f), i * 160)) })[k]?.(); }
  hear(e) {
    if (!this.ui) return; if (e.k === 'got') { this.ui.find({ ...e.pack, ...(e.gear ? { [e.gear]: 1 } : {}), ...(e.marks ? { marks: e.marks } : {}) }); if (e.gear) { this.sound('done'); this.game.gear?.(e.gear, GEAR[e.gear]); } this.lodes.ver++; }
    else if (e.k === 'full') { const t = performance.now(); if (t > (this.fullT || 0)) { this.fullT = t + 2500; this.game.toast('The pack is full · the ship empties it'); this.sound('no'); } }
    else if (e.k === 'fixed') { this.sound('fixed'); this.game.toast(`${SYSTEMS[e.sys].name}: works again`); } else if (e.k === 'loot') this.ui.find(e.goods);
    else if (e.k === 'mission') { this.ui.say(e.say); if (e.how === 'done') { this.sound('done'); if (e.pay) this.ui.find({ marks: e.pay }); } else this.sound('coin'); if (e.id === 'fire' && e.how === 'start') this.game.foes(true); this.game.persist(); } }
  // The vein under the cross, for the laser: a point to aim at.
  aim(b, eye, dir, l) { return this.lodes.b === b ? this.lodes.hit(eye, dir, l)?.p : null; }
  // The beam goes from a to z (frame of b).
  cut(b, a, z, dt) {
    if (this.lodes.b !== b) return; const d = v.copy(z).sub(a), l = d.length(), h = this.lodes.hit(a, d.divideScalar(l || 1), l + .8); if (!h) { this.cutT = 0; return; } if ((this.cutT += dt) < SLICE) return; this.cutT = 0;
    if (this.world.gather(h.o)) { this.lodes.ver++; this.sound('slice'); this.game.puff(b, h.p, GOODS[h.o.g].c); } }
  // E on foot: true when there was something for it.
  use() { const n = this.now, p = n.p; if (this.nearCrate) { if (this.world.reclaim()) this.sound('pick'); return true; } const o = n.foot && !n.rover && this.lodes.loose(p, PICK); if (!o) return false; if (this.world.gather(o, 9)) { this.lodes.ver++; this.sound('pick'); } return true; }
  hint() { const n = this.now; if (n.foot && !n.rover) { if (this.nearCrate) return 'Take your things back'; const o = this.lodes.loose(n.p, PICK); if (o) return 'Pick up ' + GOODS[o.g].name.toLowerCase(); } const s = n.aboard && this.broken(); return s ? 'Mend: ' + SYSTEMS[s].name.toLowerCase() : null; }
  // The broken part of the ship in the room one is in.
  broken() { return this.story ? Object.keys(SYSTEMS).find(k => SYSTEMS[k].room === this.now.room && !this.world.can(k)) : null; }
  mend() { const s = this.broken(); if (!s) return false; if (has(this.world.w.hold, SYSTEMS[s].of)) this.world.fix(s); else { this.sound('no'); this.ui.show(true, 'ship'); } return true; }
  // Brought down on world b at p (its frame): what one carried stays there.
  fell(b, p) { if (this.world.drop(b.name, p.toArray())) this.game.toast('What you carried lies where you fell'); }
  goal() {
    const c = this.world.me.crate, n = this.now; if (c && c.b === n.b?.name && !n.aboard) return this.game.local(n.b, w.fromArray(c.p)); if (!this.story) return null;
    for (const [id, q] of Object.entries(this.world.w.on)) { const s = MISSIONS[id].steps[q.s]; if (!s.mark || MISSIONS[id].side) continue; if (n.aboard) { if (n.room === s.mark) return null; return this.game.roomAt(s.mark); } if (n.foot && s.on !== 'outside') { const r = this.game.shipRel(); return r.length() > 60 ? r : null; } } return null; }
  // n: { on, b, p, eye, foot, rover, aboard, room, flying } — p in the frame of b; eye in the world.
  step(dt, n) {
    const o = this.was, W = this.world; this.now = n;
    if (n.on && this.story) { if (n.aboard && n.room !== o.room && W.waits('enter')) W.happen({ k: 'enter', room: n.room }); if (n.foot && !o.foot && W.waits('outside')) W.happen({ k: 'outside' }); if (n.rover && W.waits('ride')) W.happen({ k: 'ride' }); if (n.flying && W.waits('launch')) W.happen({ k: 'launch' }); }
    if (n.on) { if (n.aboard && Object.keys(W.me.pack).length) { this.ui.find(W.me.pack); W.unload(); this.sound('coin'); } this.was = { room: n.aboard ? n.room : null, foot: n.foot }; }
    if (n.b && n.p) this.lodes.step(n.b, n.p, null, n.b.terrain.q, n.eye, W.owns('deepscan')); else this.lodes.g.visible = false;
    const c = W.me.crate, here = c && n.b?.name === c.b; this.crate.visible = !!here; this.nearCrate = false; if (here) { w.fromArray(c.p); this.nearCrate = !!n.foot && n.p.distanceTo(w) < PICK + .6; this.crate.position.copy(this.game.local(n.b, w)); this.crate.quaternion.setFromUnitVectors(v.set(0, 1, 0), w.clone().normalize().applyQuaternion(n.b.terrain.q)); }
    const to = n.on ? this.goal() : null; this.ui.step(dt, n.on, to && { rel: to }, this.game.place);
    if (this.world.dirty && (this.saveT = (this.saveT || 0) - dt) < 0) { this.saveT = 2; this.world.dirty = false; this.lodes.ver++; } }
}
