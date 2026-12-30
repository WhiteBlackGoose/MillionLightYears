// What the rooms are built with: a frame for each kind of room, solids that a
// body bumps into, lights baked into the vertices, things to use and things
// that float about.
import { makeSeat, makeBunk } from './sit.js';
import * as THREE from 'three';
import { VOLS, ringOf } from './plan.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = THREE.Matrix4, tmp = new THREE.Color();
export const PAL = { white: 0xd9dce0, cloth: 0xc7c5bd, grey: 0x8d949e, dark: 0x2e333c, black: 0x14171d, steel: 0x9aa4b0, orange: 0xe8662a, gold: 0xd9a24a, copper: 0xb87343, blue: 0x2f6fc4, ice: 0x8fd8ff, green: 0x5fae5a, wood: 0x8a6242, red: 0xc23b2e, warm: 0xffd9a0 };

// Numbers in a row that grow by themselves: millions of corners as an
// ordinary array would be a gigabyte. a: the numbers, of which length count.
export class Row {
  constructor() { this.a = new Float32Array(6144); this.length = 0; }
  push(x, y, z, w) { let n = this.length, a = this.a; if (n + 4 > a.length) { a = new Float32Array(a.length * 2); a.set(this.a); this.a = a; } a[n++] = x; a[n++] = y; a[n++] = z; if (w !== undefined) a[n++] = w; this.length = n; }
  set(i, v) { this.a[i] = v; }
  take() { return this.a.slice(0, this.length); }
}
// One room's geometry, flushed into a single mesh. big: of a whole room.
export class Bin {
  constructor(big = false) { const L = () => big ? new Row() : []; this.p = L(); this.n = L(); this.c = L(); this.k = L(); this.pending = []; }
  // k: glow, panel pattern, u, v
  corner(p, n, c, e, kind, u, v) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.k.push(e, kind, u, v); }
  put(g, m, col, e = 0, kind = 0) { if (g.index) g = g.toNonIndexed(); g.applyMatrix4(m); const p = g.attributes.position, n = g.attributes.normal; tmp.set(col); const flip = m.determinant() < 0;
    for (let i = 0; i < p.count; i++) { const j = flip ? i - i % 3 + [0, 2, 1][i % 3] : i; this.p.push(p.getX(j), p.getY(j), p.getZ(j)); this.n.push(n.getX(j), n.getY(j), n.getZ(j)); this.c.push(tmp.r, tmp.g, tmp.b); this.k.push(e, kind, 0, 0); } }
}

// Sides for something round of radius r (m): what looks round from as near as
// one gets. Up to six sides are meant as corners, except on a ball.
const need = r => 46 * Math.max(r, 1e-4) ** .32;
export const round = (r, n) => n <= 6 || r < .014 ? n : Math.max(n, Math.min(72, Math.ceil(need(r))));
export const ballSides = (r, n) => r < .012 ? n : Math.max(n, Math.min(44, Math.ceil(need(r) * .92)));
export const ringSides = (R, n) => Math.max(n, Math.min(96, Math.ceil(need(R) * 1.25)));
export const tubeSides = t => t > .05 ? 12 : t > .02 ? 8 : t > .008 ? 6 : 5;

export class Kit {
  constructor(station, room) {
    this.st = station; this.room = room; this.bin = new Bin(true); this.lights = []; this.group = new THREE.Group(); this.group.name = room.id; this.ticks = [];
    this.id = room.id;
    if (room.ring) { const g = ringOf(room); this.kind = 'arc'; this.g = g; this.len = (room.to - room.from) * g.R; this.w = g.w; this.h = g.h * 2; this.mid = (room.from + room.to) / 2; this.floor = g.y - g.h; }
    else { const v = this.vol = VOLS.find(q => q.id === room.id); this.kind = v.kind; if (v.kind === 'drum') { this.r = v.r; this.h = v.y1 - v.y0; this.floor = v.y0; } else if (v.kind === 'ball') { this.r = v.r; this.h = v.p.y + v.r - v.floor; this.floor = v.floor; this.c = v.p; } else { this.len = v.L; this.w = v.w; this.h = v.h * 2; } }
  }
  // Rings and tunnels: s along (0 in the middle), u across (+ outward in a
  // ring), v above the floor. Local axes: X along, Y up, Z across (+u).
  // yaw turns about Y; pitch then about X, roll about Z.
  at(s, u, v, yaw = 0, pitch = 0, roll = 0) {
    const R = new M4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), B = new M4();
    if (this.kind === 'arc') { const a = this.mid + s / this.g.R, S = Math.sin(a), C = Math.cos(a); B.makeBasis(V(C, 0, -S), V(0, 1, 0), V(S, 0, C)).setPosition(S * (this.g.R + u), this.floor + v, C * (this.g.R + u)); }
    else if (this.kind === 'tunnel') { const o = this.vol; B.makeBasis(o.t, o.up, o.side).setPosition(o.a.clone().addScaledVector(o.t, o.L / 2 + s).addScaledVector(o.side, u).addScaledVector(o.up, v - o.h)); }
    else B.makeTranslation((this.c?.x || 0) + s, this.floor + v, (this.c?.z || 0) + u);
    return B.multiply(R); }
  // Round rooms: angle in degrees (0 at +z, 90 at +x), distance from the
  // middle, height. Local axes: X tangent, Y up, Z outward from the middle.
  pol(deg, r, v, yaw = 0, pitch = 0, roll = 0) { const a = deg * Math.PI / 180, S = Math.sin(a), C = Math.cos(a);
    return new M4().makeBasis(V(C, 0, -S), V(0, 1, 0), V(S, 0, C)).setPosition((this.c?.x || 0) + S * r, this.floor + v, (this.c?.z || 0) + C * r).multiply(new M4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'))); }
  put(g, m, col, glow = 0) { this.bin.put(g, m, col, glow); }
  // Every shape is centred on its frame unless `base` puts it on top of it.
  box(m, w, h, l, col, glow = 0, x = 0, y = 0, z = 0) { this.put(new THREE.BoxGeometry(w, h, l).translate(x, y, z), m, col, glow); }
  // A box with its edges taken off, for padded and moulded things.
  soft(m, w, h, l, col, r = .06, glow = 0, x = 0, y = 0, z = 0) { r = Math.min(r, w / 2.01, h / 2.01, l / 2.01); const S = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; S.moveTo(-a, -h / 2); S.lineTo(a, -h / 2); S.lineTo(w / 2, -b); S.lineTo(w / 2, b); S.lineTo(a, h / 2); S.lineTo(-a, h / 2); S.lineTo(-w / 2, b); S.lineTo(-w / 2, -b); S.closePath();
    const g = new THREE.ExtrudeGeometry(S, { depth: l - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * .8, bevelOffset: -r * .8, bevelSegments: 2 }); this.put(g.translate(x, y, z - l / 2 + r), m, col, glow); }
  cyl(m, r0, r1, h, col, glow = 0, n = 20, x = 0, y = 0, z = 0, open = false) { n = round(Math.max(r0, r1), n); this.put(new THREE.CylinderGeometry(r1, r0, h, n, 1, open).translate(x, y, z), m, col, glow); }
  ball(m, r, col, glow = 0, n = 20, x = 0, y = 0, z = 0) { n = ballSides(r, n); this.put(new THREE.SphereGeometry(r, n, Math.ceil(n * .6)).translate(x, y, z), m, col, glow); }
  torus(m, R, r, col, glow = 0, n = 40, arc = Math.PI * 2) { this.put(new THREE.TorusGeometry(R, r, tubeSides(r), Math.ceil(ringSides(R, n * 6.2832 / arc) * arc / 6.2832), arc), m, col, glow); } // in the local XY plane
  // A pipe or cable through points given as frames or vectors in ship metres.
  pipe(points, r, col, glow = 0, n = 6) { const P = points.map(p => p.isMatrix4 ? V().setFromMatrixPosition(p) : p); this.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'catmullrom', .2), Math.max(2, P.length * (P.length > 2 ? 6 : 2)), r, r > .03 ? Math.max(n, 10) : Math.max(n, 7)), new M4(), col, glow); }
  // Hand rail between two frames, with standoffs along `out` (a frame's -Z).
  rail(a, b, col = PAL.blue) { const A = V().setFromMatrixPosition(a), B = V().setFromMatrixPosition(b), n = Math.max(2, Math.round(A.distanceTo(B) / .9) + 1); this.pipe([A, A.clone().lerp(B, .5), B], .019, col, 0, 6);
    for (let i = 0; i < n; i++) { const m = new M4().extractRotation(a).setPosition(A.clone().lerp(B, i / (n - 1))); this.box(m, .05, .05, .11, PAL.steel, 0, 0, 0, .055); } }
  // Half sizes. What a body, a floating thing or the camera cannot pass.
  solid(m, w, h, l) { const c = V(), q = new THREE.Quaternion(), s = V(); m.decompose(c, q, s); this.st.solids.box(c, q, w, h, l); }
  post(m, r, h) { this.st.solids.post(V().setFromMatrixPosition(m), r, h); }
  // power about 1 for a ceiling panel that lights 5 m around it.
  light(m, col = this.room.tone, power = 1, range = 6) { this.lights.push({ p: m.isMatrix4 ? V().setFromMatrixPosition(m) : m.clone(), c: new THREE.Color(col), k: power, r: range }); }
  // Something to use with E. act(ctx) runs on E; ctx: see station.js. hint is
  // the short text beside the key. on(ctx) false hides it.
  seat(m) { this.st.seats.push(makeSeat(m, this.id)); }
  bunk(m) { this.st.beds.push(makeBunk(m, this.id)); }
  spot(id, m, r, hint, act) { const s = { id, room: this.id, p: V().setFromMatrixPosition(m), r, hint, act }; this.st.spots.push(s); return s; }
  // A live three.js object placed on a frame; tick(dt, t, ctx) every frame
  // while the room is near.
  live(obj, m, tick) { if (m) { m.decompose(obj.position, obj.quaternion, obj.scale); } this.group.add(obj); if (tick) this.ticks.push(tick); return obj; }
  tick(f) { this.ticks.push(f); }
  // A small thing that is not fastened. Drifts in free fall, falls and rolls
  // under gravity, can be bumped and pushed. r: its size as a ball.
  loose(obj, m, r = .12, bounce = .5) { const o = this.st.loose.add(obj, V().setFromMatrixPosition(m), r, bounce, this.id); return o; }
  // Additive light that glows: beams, holograms, plasma. ShaderMaterial-free.
  glow(col, k = 1, o = {}) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o }); }
  // Screen: draw(ctx2d, w, h, t, ctx) redraws `hz` times a second when near.
  screen(m, w, h, draw, { px = 256, hz = 2, k = 1.1 } = {}) { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w); const g = c.getContext('2d'), tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(k, k, k) }));
    let wait = 0; this.live(o, m, (dt, t, ctx) => { if ((wait -= dt) > 0) return; wait = 1 / hz; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#04080e'; g.fillRect(0, 0, c.width, c.height); draw(g, c.width, c.height, t, ctx); tx.needsUpdate = true; }); return o; }
}
