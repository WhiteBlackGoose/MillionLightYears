// Broken rock drawn as a 3D solid (rock-core.js): an octree of chunks, each
// n^3 surface-net cells, finer near the camera, meshed in workers. Used for
// pieces of split bodies in place of the height-field tiles, which cannot
// show their overhangs, tunnels and blasted-through shapes.
import * as THREE from 'three';
import { heatOf } from './hole-glsl.js';
const N = 32, ONE = new THREE.Vector3(1, 1, 1), V = () => new THREE.Vector3();
const pool = { workers: [], sent: [], busy: [], queue: [], jobs: new Map(), id: 0, done: 0, ms: 0 };
export const rockStats = () => ({ queue: pool.queue.length, done: pool.done, ms: pool.done ? +(pool.ms / pool.done).toFixed(1) : 0, workers: pool.workers.length });
function workers() {
  if (!pool.workers.length) {
    const k = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 3));
    for (let i = 0; i < k; i++) {
      const w = new Worker(new URL('./rock-worker.js', import.meta.url), { type: 'module' });
      w.onmessage = e => { pool.busy[i] = 0; const j = pool.jobs.get(e.data.id); if (j) { pool.done++; pool.ms += performance.now() - j.t0; } pool.jobs.delete(e.data.id); if (j) j.done(e.data, i); pump(); };
      pool.workers.push(w); pool.sent.push(new Set()); pool.busy.push(0);
    }
  }
}
function pump() {
  if (pool.queue.length > 64) pool.queue = pool.queue.filter(j => j.dead() ? (j.cancel(), false) : true);
  for (let i = 0; i < pool.workers.length; i++) {
    if (pool.busy[i] || !pool.queue.length) continue;
    let b = 0; for (let k = 1; k < pool.queue.length; k++) if (pool.queue[k].pr < pool.queue[b].pr) b = k;
    const j = pool.queue.splice(b, 1)[0];
    if (j.dead()) { j.cancel(); i--; continue; }
    const w = pool.workers[i];
    if (!pool.sent[i].has(j.key)) { w.postMessage({ key: j.key, P: j.P }); pool.sent[i].add(j.key); }
    j.id = ++pool.id; j.t0 = performance.now(); pool.jobs.set(j.id, j); pool.busy[i] = 1;
    w.postMessage({ id: j.id, key: j.key, holes: j.holes(), o: j.o, cs: j.cs, n: N, Rf: j.Rf });
  }
}

export class RockMesh {
  constructor(t) {
    workers();
    this.t = t; this.b = t.b; this.key = 'rock:' + (t.b.P.key || t.b.P.seed);
    const B = (t.b.R + Math.max(t.b.hMax || 0, t.b.R * .3)) * 1.15;
    this.minCs = Math.max(.4, B / 2e5);
    this.root = this.node(0, [-B, -B, -B], 2 * B);
    this.vis = []; this.ready = false; this.drawn = 0; this.frame = 0;
    this.known = new Map(); this.stamp = -1;
  }
  node(l, o, S) { return { l, o, S, cs: S / N, state: 0, mesh: null, kids: null, empty: false, skip: false, used: 0, gen: 0, kmask: 255 }; }
  request(nd, pr) {
    if (nd.state === 1) { nd.job.pr = pr; return; }
    const E = this.t.edits;
    nd.state = 1;
    nd.job = { key: this.key, P: this.b.P, o: nd.o, cs: nd.cs, Rf: this.b.R, pr, gen: nd.gen,
      holes: () => { const m = nd.cs * 2, lo = nd.o, S = nd.S; return E.holes.filter(h => h[0] + h[3] * 1.3 > lo[0] - m && h[0] - h[3] * 1.3 < lo[0] + S + m && h[1] + h[3] * 1.3 > lo[1] - m && h[1] - h[3] * 1.3 < lo[1] + S + m && h[2] + h[3] * 1.3 > lo[2] - m && h[2] - h[3] * 1.3 < lo[2] + S + m).map(h => h.length > 4 ? [h[0], h[1], h[2], h[3], heatOf(h)] : h); },
      dead: () => this.dead || this.frame - nd.used > 30,
      cancel: () => { nd.state = nd.mesh ? 3 : 0; },
      done: (d, wi) => {
        if (d.lost) pool.sent[wi].delete(this.key);
        if (this.dead || d.lost) { nd.state = nd.mesh || nd.empty ? 2 : 0; return; }
        if (nd.gen !== nd.job.gen) { nd.state = 0; return; }
        this.install(nd, d);
      } };
    pool.queue.push(nd.job); pump();
  }
  install(nd, d) {
    this.drop(nd, true);
    nd.empty = d.empty; nd.skip = d.skip; nd.state = 2; nd.kmask = d.kids ?? 255;
    if (d.empty) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
    g.setAttribute('aux', new THREE.BufferAttribute(d.aux, 4));
    g.setAttribute('tile', new THREE.BufferAttribute(d.tile, 3));
    if (d.heat) g.setAttribute('heat', new THREE.BufferAttribute(d.heat, 1));
    g.setIndex(new THREE.BufferAttribute(d.idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(nd.S / 2, nd.S / 2, nd.S / 2), nd.S * .9);
    const m = nd.mesh = new THREE.Mesh(g, this.t.mat);
    m.layers.enable(2);
    m.matrixAutoUpdate = m.matrixWorldAutoUpdate = m.visible = false;
    this.t.group.add(m);
  }
  drop(nd, self) {
    if (nd.mesh) { this.t.group.remove(nd.mesh); nd.mesh.geometry.dispose(); nd.mesh = null; }
    if (!self) { nd.state = 0; if (nd.kids) nd.kids.forEach(k => this.drop(k)); nd.kids = null; }
  }
  // Cavities dug since: remesh every chunk they reach (the old mesh stays up
  // until the new one is in).
  edits() {
    const E = this.t.edits; if (E.stamp === this.stamp) return; this.stamp = E.stamp;
    const fresh = [];
    for (const h of E.holes) { const r = this.known.get(h); if (r !== h[3]) { fresh.push(h); this.known.set(h, h[3]); } }
    if (!fresh.length || this.frame === 0) return;
    const hit = nd => { for (const h of fresh) { const r = h[3] * 1.3 + nd.cs * 2, cx = Math.max(nd.o[0], Math.min(nd.o[0] + nd.S, h[0])), cy = Math.max(nd.o[1], Math.min(nd.o[1] + nd.S, h[1])), cz = Math.max(nd.o[2], Math.min(nd.o[2] + nd.S, h[2])); if ((cx - h[0]) ** 2 + (cy - h[1]) ** 2 + (cz - h[2]) ** 2 < r * r) return true; } return false; };
    const walk = nd => { if (!hit(nd)) return; nd.gen++; if (nd.state === 2) { nd.state = 3; nd.skip = false; } else if (nd.state === 1) nd.state = 0; nd.kids?.forEach(walk); };
    walk(this.root);
  }
  // cam: camera in the body frame; camW: camera relative to the body, world axes.
  update(cam, camW, pxPerRad, fwd, cone) {
    this.frame++;
    if (this.frame === 1) for (const h of this.t.edits.holes) this.known.set(h, h[3]);
    this.edits();
    for (const m of this.vis) m.visible = false; this.vis = [];
    let ready = true, covered = true, tris = 0; const q = this.t.q, p = V(), c = V();
    const show = nd => {
      if (!nd.mesh) return;
      nd.mesh.matrixWorld.compose(p.set(nd.o[0], nd.o[1], nd.o[2]).applyQuaternion(q).sub(camW), q, ONE);
      nd.mesh.visible = true; this.vis.push(nd.mesh); tris++;
    };
    const dist = nd => { c.set(Math.max(nd.o[0], Math.min(nd.o[0] + nd.S, cam.x)), Math.max(nd.o[1], Math.min(nd.o[1] + nd.S, cam.y)), Math.max(nd.o[2], Math.min(nd.o[2] + nd.S, cam.z))); return Math.max(c.distanceTo(cam), nd.cs * .5); };
    // Every level the view needs is requested at once (nearest first in the
    // queue); what is drawn is the finest whose chunks are all in.
    const has = k => k.state === 2 || !!k.mesh;
    const visit = (nd, draw) => {
      nd.used = this.frame;
      const d = dist(nd);
      if (nd.state === 0 || nd.state === 3) this.request(nd, d / nd.S);
      if (nd.skip && nd.state === 2) return;
      // Finer only where it is seen (or holds the camera), and only below
      // chunks whose own mesh is in (it says which octants hold surface).
      let seen = true;
      if (cone > 0 && d > nd.cs) { const cn = cone + .2; c.set(nd.o[0] + nd.S / 2, nd.o[1] + nd.S / 2, nd.o[2] + nd.S / 2).sub(cam); const l = c.length(); seen = l < nd.S || Math.acos(Math.max(-1, Math.min(1, c.dot(fwd) / l))) - Math.asin(Math.min(1, nd.S * .87 / l)) < cn; }
      if (seen && has(nd) && nd.S / d * pxPerRad > 440 && nd.cs > this.minCs) {
        if (!nd.kids) { const h = nd.S / 2; nd.kids = []; for (let i = 0; i < 8; i++) { const k = this.node(nd.l + 1, [nd.o[0] + (i & 1) * h, nd.o[1] + (i >> 1 & 1) * h, nd.o[2] + (i >> 2 & 1) * h], h); if (!(nd.kmask >> i & 1)) Object.assign(k, { state: 2, empty: true, skip: true }); nd.kids.push(k); } }
        const ok = nd.kids.every(has);
        // Into chunks known to hold surface only: unknown ones may be solid
        // rock or empty space all through.
        for (const k of nd.kids) if (has(k) || draw && ok) visit(k, draw && ok); else { k.used = this.frame; if (k.state === 0 || k.state === 3) this.request(k, dist(k) / k.S); }
        if (ok && draw) return;
        ready = false;
      }
      if (draw) { if (nd.mesh) show(nd); else if (nd.state !== 2) { ready = false; covered = false; } }
    };
    visit(this.root, true);
    if (this.frame % 120 === 0) this.prune(this.root);
    this.ready = ready; this.covered = covered; this.drawn = tris;
  }
  prune(nd) { if (!nd.kids) return; if (nd.kids.every(k => this.frame - k.used > 300 && k.state !== 1)) { nd.kids.forEach(k => this.drop(k)); nd.kids = null; } else nd.kids.forEach(k => this.prune(k)); }
  dispose() { this.dead = true; this.drop(this.root); }
}
