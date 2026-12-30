// Ship weapons: guided 10 Mt missiles (Z, repeating while held). The beam
// laser is kept but not bound to a key.
//
// Nothing is scripted. Each blast hollows out an irregular cavity (on
// asteroids and walls) or a crater (in level ground) from the rock it can
// remove, and throws the rock off as fast, hot shards. Bodies are never
// told to break: main.js checks whether the cavities have cut one through
// (split.js) and only then do its pieces go their own ways.
import * as T from 'three';
import { kickAt } from './split.js';
import { depthOf, shared } from './core.js';
// Log depth written per vertex: camera-facing quads have one depth, and
// without gl_FragDepth the GPU rejects hidden particle pixels early.
const VLOG = `gl_Position.z=(${depthOf('gl_Position.w')}*2.-1.)*gl_Position.w;`;
import { rock, surf } from './flora.js';
import { heat } from './hole-glsl.js';
import { gpuFx } from './gpu-fx.js';

const V = (...a) => new T.Vector3(...a);
const RANGE = 300e3, TICK = .1, MAXROCKS = 1600, MAXP = 14000, MAXSHARDS = 6000;
const POWER = 5e15;          // W, laser
const MISSILE = 4e16;        // J, about 10 Mt
const EXCAVATE = 1e9;        // J per m^3 removed (spall, melt and vapour)
const DENSITY = 2500;
const rnd = (a, b) => a + Math.random() * (b - a);
const isRock = b => b.type === 'asteroid' || b.fragment;
const ID = new T.Quaternion(), Z = new T.Vector3(0, 0, 1);

// Tiling fbm (four octaves of value noise, period 8 cells) for the puffs.
function puffNoise() {
  const N = 128, P = 8, d = new Uint8Array(N * N * 4), rnd = (x, y, o) => { let h = (x * 374761393 + y * 668265263 + o * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vn = (x, y, per, o) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), w = (a, b) => rnd(((a % per) + per) % per, ((b % per) + per) % per, o);
    return (w(i, j) * (1 - sx) + w(i + 1, j) * sx) * (1 - sy) + (w(i, j + 1) * (1 - sx) + w(i + 1, j + 1) * sx) * sy; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, a = .5, per = P;
    for (let k = 0; k < 4; k++) { s += a * vn(x / N * per, y / N * per, per, k); per *= 2; a *= .5; }
    d[(y * N + x) * 4] = Math.round(s * 255); d[(y * N + x) * 4 + 3] = 255;
  }
  const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
export function shipLaser(scene, audio, env) {
  // ---- beam: a unit cylinder along +y, scaled to the hit distance
  const beamU = { uTime: { value: 0 }, uOn: { value: 0 }, uLen: { value: 1 } };
  const beam = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, .5, 0), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: beamU,
    vertexShader: `varying vec3 vN,vV;varying float vY;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){vY=position.y;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-m.xyz);gl_Position=projectionMatrix*m;
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `uniform float uTime,uOn,uLen;varying vec3 vN,vV;varying float vY;
      #include <logdepthbuf_pars_fragment>
      void main(){
      #include <logdepthbuf_fragment>
      float f=abs(dot(normalize(vN),vV)),core=pow(f,9.),halo=pow(f,1.4);
      float pulse=.8+.2*sin(vY*uLen*.35-uTime*140.)*sin(uTime*53.);
      vec3 c=vec3(.75,.95,1.)*core*40.+vec3(.3,.5,1.)*halo*3.;
      gl_FragColor=vec4(c*pulse*uOn,1.);}`
  }));
  beam.frustumCulled = false; beam.visible = false; beam.renderOrder = 11;
  scene.add(beam);
  const glow = new T.PointLight(0xffb070, 0, 0, 1.6);
  scene.add(glow);

  // ---- particles: fireballs, sparks, shock puffs, exhaust. All on the GPU
  // (gpu-fx.js): written once when made, moved and cooled by the shader.
  const fx = gpuFx(scene, { vlog: VLOG, noise: puffNoise(), time: beamU.uTime });
  // kind: 0 glow (additive), 1 smoke (occluding), 2 ring. grow: final size factor.
  // Explosions make no smoke (blast, splitter): fire and glowing rock only.
  let noSmoke = 0;
  function puff(ref, p, v, life, size, color, o = {}) {
    if (noSmoke && o.kind === 1) return;
    fx.puff(ref, p, v, life, size, color, o);
  }

  // ---- rocks thrown out of craters and debris of broken asteroids
  const rockMat = surf({ rock: 1, color: '#ffffff', rough: .93, c2: new T.Color(.55, .5, .46), fq: .35 }, env);
  const rocksMesh = new T.InstancedMesh(rock(41, 3, 1), rockMat, MAXROCKS);
  rocksMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  rocksMesh.frustumCulled = false; rocksMesh.count = 0;
  rocksMesh.setColorAt(0, new T.Color());
  scene.add(rocksMesh);
  const rocks = [];
  function addRock(r) {
    if (rocks.length >= MAXROCKS) {
      let k = 0, s = Infinity;
      for (let i = 0; i < rocks.length; i++) if (rocks[i].mode !== 'fly' && rocks[i].s < s) { s = rocks[i].s; k = i; }
      rocks.splice(k, 1);
    }
    r.q ||= new T.Quaternion().setFromAxisAngle(V().randomDirection(), Math.random() * 6.3);
    r.w ||= V().randomDirection().multiplyScalar(rnd(1, 6) / Math.max(1, Math.sqrt(r.s)));
    r.color ||= new T.Color(.3, .28, .26);
    r.hits = 0;
    rocks.push(r);
  }
  const palette = b => {
    const c = b.pal?.[3] || b.pal?.[2] || { x: .3, y: .28, z: .26 };
    return new T.Color(c.x ?? c.r, c.y ?? c.g, c.z ?? c.b).multiplyScalar(rnd(.75, 1.25));
  };

  // ---- ray march against materialized terrain bodies, world coordinates
  const tmp = V(), tq = new T.Quaternion();
  function trace(from, dir, bodies, range = RANGE) {
    let best = null;
    for (const b of bodies) {
      if (!b.terrain) continue;
      const o = from.clone().sub(b.pos), top = b.R + Math.max(0, b.hMax || 0) + 50;
      const along = -o.dot(dir), closest = o.lengthSq() - along * along;
      if (closest > top * top) continue;
      const enter = Math.max(0, along - Math.sqrt(top * top - closest));
      if (enter > range || (best && enter > best.t)) continue;
      let t = enter, hit = false;
      // Cavities this ray can pass through (body frame), the rest ignored.
      const qi = b.terrain.qi, oL = o.clone().applyQuaternion(qi), dL = dir.clone().applyQuaternion(qi), end = Math.min(range, along + top);
      const near = b.terrain.edits.holes.filter(h => { const hx = h[0] - oL.x, hy = h[1] - oL.y, hz = h[2] - oL.z, s = Math.max(enter, Math.min(end, hx * dL.x + hy * dL.y + hz * dL.z)); return (hx - dL.x * s) ** 2 + (hy - dL.y * s) ** 2 + (hz - dL.z * s) ** 2 < (h[3] + 2) ** 2; });
      for (let i = 0; i < 400 && t < range; i++) {
        const p = o.clone().addScaledVector(dir, t), l = p.length(), u = p.clone().divideScalar(l);
        let h = l - b.R - b.terrain.height(u);
        if (near.length && h < 50) {
          const x = oL.x + dL.x * t, y = oL.y + dL.y * t, z = oL.z + dL.z * t;
          let d = Infinity; for (const c of near) { const e = Math.hypot(x - c[0], y - c[1], z - c[2]) - c[3]; if (e < d) d = e; }
          if (d < 0) h = Math.max(h, -d);
        }
        if (h < Math.max(.5, t * 2e-4)) { hit = true; break; }
        t += Math.max(.8, h * .55);
        if (l > top * 1.05 && u.dot(dir) > 0) break;
      }
      if (hit && t <= range && (!best || t < best.t)) best = { b, t, p: from.clone().addScaledVector(dir, t) };
    }
    return best;
  }

  let tick = 0, hum = 0, last = null, flash = 0, glowE = 0, cam = V();
  // A gun's flash lights what is around it for a moment: the same lamp, lent
  // out while no blast needs it. e: how strong; ref, p: the frame and place.
  const spark = { e: 0, ref: null, p: V(), c: new T.Color() }, FIRE = new T.Color(0xffb070);
  function flashAt(ref, p, col, e) { if (e < spark.e * .5) return; const m = Math.max(...col); spark.e = e; spark.ref = ref; spark.p.copy(p); spark.c.setRGB(...col.map(x => .25 + .75 * x / m)); }
  const state = { firing: false, hit: null, stress: 0, stressed: null, kick: 0 };
  const missiles = [];

  // Ground height and normal on body b at unit direction u (body frame).
  const gA = V(), gB = V(), gC = V(), t1 = V(), t2 = V();
  function groundAt(b, u, e, n) {
    const R = b.R, E = b.terrain.edits;
    t1.crossVectors(u, Math.abs(u.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(); t2.crossVectors(u, t1);
    const h0 = E.height(u.x, u.y, u.z, 2);
    gA.copy(u).multiplyScalar(R + h0);
    gB.copy(u).addScaledVector(t1, e / R).normalize(); gB.multiplyScalar(R + E.height(gB.x, gB.y, gB.z, 2));
    gC.copy(u).addScaledVector(t2, e / R).normalize(); gC.multiplyScalar(R + E.height(gC.x, gC.y, gC.z, 2));
    n.crossVectors(gB.sub(gA), gC.sub(gA)).normalize();
    if (n.dot(u) < 0) n.negate();
    return R + h0;
  }

  // Rocks resting inside a crater that just got deeper start falling again.
  function wake(b, local, radius) {
    for (const r of rocks) if (r.mode === 'rest' && r.b === b && r.p.distanceTo(local) < radius * 1.3) { r.mode = 'fly'; r.v.set(0, 0, 0); r.hits = 0; }
  }

  // An irregular blast cavity: a main bowl and lobes torn out around it,
  // deeper along the shot, never a clean sphere.
  function blastCavity(Ed, c, d, r) {
    const hot = h => { if (h) h[4] = heat.now; };
    hot(Ed.carve(c, r * .78));
    const n = 2 + Math.floor(Math.random() * 3), t1 = V().crossVectors(d, Math.abs(d.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), t2 = V().crossVectors(d, t1);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = rnd(.35, .75);
      const o = t1.clone().multiplyScalar(Math.cos(a)).addScaledVector(t2, Math.sin(a)).multiplyScalar(r * rnd(.35, .7)).addScaledVector(d, r * rnd(-.2, .55));
      hot(Ed.carve(c.clone().add(o), r * s));
    }
    Ed.erode(c, r);
  }

  // Deposit energy E (J) at world point pw on body b. Returns crater radius.
  function deposit(b, pw, E, kind, ctx) {
    const local = pw.clone().sub(b.pos).applyQuaternion(b.terrain.qi), up = local.clone().normalize();
    const liquid = b.P.sea && b.terrain.edits.height(up.x, up.y, up.z, 2) <= 0 && !b.frozen;
    const keep = ctx.keep, cap = Math.min(keep ? Math.max(0, pw.distanceTo(keep) - 30) : Infinity, isRock(b) ? b.R * .7 : Infinity);
    const volume = E * .55 / EXCAVATE;
    // A wall, or the inside of an earlier cavity: the blast hollows out the
    // rock instead of lowering the surface.
    const Ed = b.terrain.edits, e = 4 / b.R;
    const hs = [[e, 0, 0], [0, e, 0], [0, 0, e]].map(([a, bb, cc]) => { const d = up.clone().add(V(a, bb, cc)).normalize(); return Ed.height(d.x, d.y, d.z, 2); });
    const h0 = Ed.height(up.x, up.y, up.z, 2), slope = Math.max(...hs.map(h => Math.abs(h - h0))) / 4;
    const inside = Ed.holes.length && Ed.holeDist(local.x, local.y, local.z) < 3;
    let c = null, radius, blastAt = null;
    // Every blast hollows out real 3D rock: into a wall it bores in, on
    // level ground the cavity sits high and leaves a bowl with lobes and
    // overhangs. (No more pushing the height field down.)
    if (!liquid && cap >= 2) {
      radius = Math.min(cap, isRock(b) ? b.R * .5 : 3000, Math.cbrt(3 * volume / (4 * Math.PI)) * (slope > .7 || inside || isRock(b) ? 1 : 1.35));
      const d = (ctx.dir || up.clone().negate()).clone().applyQuaternion(b.terrain.qi);
      const level = !(slope > .7 || inside) && !isRock(b);
      blastAt = level ? local.clone().addScaledVector(up, radius * .38).addScaledVector(d, radius * .1) : local.clone().addScaledVector(d, radius * .4);
      blastCavity(Ed, blastAt, level ? up.clone().negate() : d, radius);
    } else radius = Math.min(cap, Math.cbrt(3 * volume / (4 * Math.PI)));
    b.recordChanges?.();
    if (c) wake(b, V(c[0], c[1], c[2]), radius);
    // Whether this cut the body through is for the body to find out.
    if (isRock(b) && !liquid) ctx.onRockHit?.(b, { c: blastAt || local.clone(), r: radius, E });
    // Rock formations, trees and ruins in the blast break too.
    if (!liquid) ctx.onImpact?.(b, blastAt || local.clone(), radius);
    // The excavated mass goes into rocks, thrown in all directions. Speed:
    // what lands them one to three crater radii out, bounded by the energy
    // left once the rock is broken; on small bodies some escape.
    const g = b.g || 1, m = Math.max(1, volume * DENSITY), vEj = Math.sqrt(2 * .05 * E / m) + 4;
    // Missiles throw everything off fast (spray below); nothing slow stays.
    const n = liquid || kind === 'missile' ? 0 : Math.round(rnd(3, 6));
    const a1 = V().crossVectors(up, Math.abs(up.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), a2 = V().crossVectors(up, a1);
    for (let i = 0; i < n; i++) {
      const az = Math.random() * 6.283, el = rnd(.35, 1.35), range = Math.max(6, radius) * rnd(.6, 3.2);
      const sp = Math.min(vEj, Math.sqrt(g * range / Math.max(.2, Math.sin(2 * el)))) * rnd(.85, 1.15);
      const dir = a1.clone().multiplyScalar(Math.cos(az)).addScaledVector(a2, Math.sin(az)).multiplyScalar(Math.cos(el)).addScaledVector(up, Math.sin(el));
      const s = Math.max(.25, Math.min(radius * .12, Math.max(1.5, radius * .05) * Math.random() ** 1.8));
      const start = local.clone().addScaledVector(a1, Math.cos(az) * radius * rnd(0, .4)).addScaledVector(a2, Math.sin(az) * radius * rnd(0, .4));
      const u = start.clone().normalize();
      start.copy(u).multiplyScalar(b.R + Math.max(b.terrain.edits.height(u.x, u.y, u.z, 2), local.length() - b.R) + s + 1);
      addRock({ mode: 'fly', b, p: start, v: dir.multiplyScalar(sp), s, color: palette(b) });
    }
    if (kind === 'missile') { blast(b, local, up, Math.max(Math.cbrt(volume / .189) * .45, 25), 3, liquid); if (!liquid) spray(b, local, up, radius); }
    else plume(b, local, up, Math.min(radius, 60), liquid);
    return radius;
  }

  // Shards blasted out at hundreds of m/s to km/s, the ones from near the
  // centre still glowing. They burn out or leave within seconds.
  const shards = [];
  const shardMesh = new T.InstancedMesh(rock(23, 2, .7), new T.MeshBasicMaterial({ color: '#ffffff' }), MAXSHARDS);
  shardMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  shardMesh.frustumCulled = false; shardMesh.count = 0;
  shardMesh.setColorAt(0, new T.Color());
  scene.add(shardMesh);
  // o: n pieces, speeds vmin..vmax (m/s), size (m) of the largest.
  function spray(b, local, up, radius, o = {}) {
    const n = o.n ?? 300, base = palette(b), vmin = o.vmin ?? 300, vmax = o.vmax ?? 3000, big = o.size ?? Math.max(.6, Math.min(40, radius * .03));
    for (let i = 0; i < n; i++) {
      if (shards.length >= MAXSHARDS) shards.shift();
      const hot = Math.random() < (o.hot ?? .45);
      const d = V().randomDirection(); if (d.dot(up) < 0) d.addScaledVector(up, -2 * d.dot(up));
      if (o.plane) { d.addScaledVector(o.plane, -d.dot(o.plane) * .985); d.normalize(); }
      d.addScaledVector(up, rnd(.1, .6)).normalize();
      // Most of it fast, the hot spall from the centre fastest.
      const sp = (vmin + (vmax - vmin) * Math.random() ** 1.5) * (hot ? 1.25 : 1);
      shards.push({ b, p: local.clone().addScaledVector(up, 1 + radius * .05).addScaledVector(d, radius * rnd(.05, .3)), v: d.multiplyScalar(sp), s: big * rnd(.08, 1) * Math.random() ** 1.2,
        t: 0, life: rnd(2.5, 6), hot: hot ? rnd(.6, 1) : 0, cool: rnd(1, 3), base: base.clone().multiplyScalar(.35),
        q: new T.Quaternion().setFromAxisAngle(V().randomDirection(), Math.random() * 6.3), w: V().randomDirection().multiplyScalar(rnd(4, 15)) });
    }
  }
  const sc2 = V(), hc = new T.Color();
  let frameN = 0;
  function stepShards(dt, camPos) {
    let k = 0; frameN++;
    for (let i = shards.length - 1; i >= 0; i--) {
      const r = shards[i], b = r.b;
      r.t += dt;
      if (!b.terrain || r.t > r.life) { shards.splice(i, 1); continue; }
      const l = r.p.length();
      r.v.addScaledVector(r.p, -(b.g || 1) * (b.R / l) ** 2 * dt / l);
      r.p.addScaledVector(r.v, dt);
      // Ground under the shard, refreshed every few frames (staggered), every
      // frame only when close; never while above the highest terrain.
      const l1 = r.p.length();
      // Only while falling back: rock thrown outward cannot land (and the
      // ground of a broken piece is costly to look up: that was 100-400 ms a
      // frame with a couple of thousand shards about).
      if (l1 < b.R + (b.hMax ?? 1e9) && (r.gh !== undefined || r.v.dot(r.p) < 0)) {
        const near = r.gh !== undefined && l1 - b.R - r.gh < 3 + r.v.length() * dt * 2;
        if (r.gh === undefined || near || ((frameN + i) & 3) === 0) { const u = up.copy(r.p).divideScalar(l1); r.gh = b.terrain.edits.height(u.x, u.y, u.z, 2); }
        if (l1 < b.R + r.gh) { shards.splice(i, 1); continue; }
      }
      r.q.premultiply(tq.setFromAxisAngle(sc2.copy(r.w).normalize(), r.w.length() * dt));
      tmp.copy(r.p).applyQuaternion(b.spinQ).add(b.pos);
      if (tmp.distanceTo(camPos) > 4e5) continue;
      tmp.sub(origin);
      // Glow: white-yellow to deep red, then plain dark rock. Shrinks out at the end.
      const heat = r.hot * Math.max(0, 1 - r.t / r.cool), end = Math.min(1, (r.life - r.t) / .5);
      if (heat > 0) hc.setRGB(30 * heat ** 1.2 + r.base.r, 9 * heat ** 2.2 + r.base.g, 2.5 * heat ** 3.5 + r.base.b); else hc.copy(r.base);
      // Fast pieces drawn as streaks along their motion (one frame's travel).
      const vw = sc2.copy(r.v).applyQuaternion(b.spinQ), sp = vw.length(), streak = sp * dt * .9;
      if (streak > r.s * .5) { wq.setFromUnitVectors(Z, vw.divideScalar(sp)); m4.compose(tmp, wq, sc2.set(r.s * end * .8, r.s * end * .8, (r.s + streak) * end)); }
      else { wq.copy(r.q).premultiply(b.spinQ); m4.compose(tmp, wq, sc2.setScalar(r.s * end)); }
      shardMesh.setMatrixAt(k, m4);
      shardMesh.setColorAt(k, hc);
      k++;
    }
    shardMesh.count = k;
    shardMesh.position.copy(origin).sub(camPos);
    shardMesh.instanceMatrix.needsUpdate = true;
    if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
  }

  // Where the beam meets rock: white-hot spot, vapour jet, sparks, dust.
  function plume(ref, p, up, radius, wet) {
    const R = Math.max(4, radius * .5), g = ref.g ?? 1;
    puff(ref, p, V(), .14, R * 1.4, [40, 34, 26], { fall: false, grow: 1.4 });
    for (let i = 0; i < 3; i++) puff(ref, p, V().randomDirection().multiplyScalar(R * .4).addScaledVector(up, R * rnd(.8, 2)), rnd(.5, 1), R * rnd(.5, .9), [24, 8, 2], { grow: 2, drag: 1.2, fall: false });
    for (let i = 0; i < 14; i++) puff(ref, p, V().randomDirection().addScaledVector(up, 1).normalize().multiplyScalar(rnd(.3, 1) * (Math.sqrt(g * R) * 4 + R * 3)), rnd(.5, 1.6), R * rnd(.02, .05), Math.random() < .4 ? [40, 32, 22] : [12, 4, .8], { drag: .25 });
    const dust = wet ? [.7, .8, .9] : [.42, .37, .32];
    puff(ref, p, V().randomDirection().multiplyScalar(R * .2).addScaledVector(up, R * rnd(.5, 1)), rnd(4, 8), R * rnd(.8, 1.4), dust, { kind: 1, grow: 3, drag: .7, fall: false, a: .7 });
    glowE = Math.max(glowE, R * 60);
    glow.userData.ref = ref; glow.userData.p = p.clone();
  }

  // Fireball, sparks, shock ring and dust plume around body-frame point p.
  // Photographic explosion: white core, boiling multi-lobed fireball that
  // cools to red and rolls into soot, incandescent grit, a dust base surge
  // along the ground and a dust column over the crater.
  function blast(ref, p, up, radius, scale, wet) { noSmoke++; try { blastFx(ref, p, up, radius, scale, wet); } finally { noSmoke--; } }
  function blastFx(ref, p, up, radius, scale, wet) {
    const g = ref.g ?? 1, R = radius, air = !!ref.atm;
    const t1 = V().crossVectors(up, Math.abs(up.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), t2 = V().crossVectors(up, t1);
    const flat = (a, k) => t1.clone().multiplyScalar(Math.cos(a) * k).addScaledVector(t2, Math.sin(a) * k);
    const hemi = () => { const d = V().randomDirection(); if (d.dot(up) < 0) d.addScaledVector(up, -1.6 * d.dot(up)); return d; };
    puff(ref, p.clone().addScaledVector(up, R * .1), V(), .18, R * 1.1, [60, 52, 40], { fall: false, grow: 1.3 });
    // One fireball, not many: a swelling turbulent shell over the crater.
    fx.fireball(ref, p.clone().addScaledVector(up, R * .5), up, R * (scale > 1 ? 3.2 : 1.4), .85, scale > 1 ? 3.2 : 1.4, 1.2);
    const dust = wet ? [.75, .8, .85] : [.45, .4, .35];
    for (let i = 0; i < (scale > 1 ? (air ? 30 : 8) : 4); i++) {
      const a = Math.random() * 6.283;
      puff(ref, p.clone().add(flat(a, R * rnd(.4, 1))).addScaledVector(up, R * .1), flat(a, R * rnd(.8, 2) * (air ? 1 : 2)).addScaledVector(up, R * rnd(0, .15)), air ? rnd(9, 18) : rnd(2, 4), R * rnd(.4, .8),
        dust.map(c => c * rnd(.85, 1.1)), { kind: 1, grow: rnd(2.5, 4), drag: air ? .45 : .1, fall: false, a: .85, delay: rnd(.1, .5) });
    }
    for (let i = 0; i < (scale > 1 ? (air ? 14 : 5) : 2); i++)
      puff(ref, p.clone().add(flat(Math.random() * 6.283, R * rnd(0, .5))), up.clone().multiplyScalar(R * rnd(.3, 1.2) * (air ? 1 : 2.5)), air ? rnd(10, 20) : rnd(2, 4), R * rnd(.5, .9), dust, { kind: 1, grow: 3, drag: air ? .3 : .02, fall: false, a: .8, delay: rnd(.2, 1) });
    { // Sparks and glowing grit at every temperature, thrown up out of the crater.
      const n = Math.min(4000, Math.round(900 * scale + R * 6));
      fx.burst(ref, n, (i, o) => { const d = hemi(); d.addScaledVector(up, .3).normalize(); o.p.copy(p).addScaledVector(d, R * Math.random() * .25);
        const hh = Math.random() ** .7; o.v.copy(d).multiplyScalar((R * (1.5 + 10 * Math.random() ** 2.5) + 60) * (hh < .4 ? .35 : 1));
        o.t = Math.random() * .12; o.life = rnd(.8, 2.5) + (1 - hh) * rnd(1, 4); o.size = Math.max(.15, R * rnd(.004, .02)); o.heat = .08 + .92 * hh; }); }
    glowE = Math.max(glowE, R * 40 * scale);
    glow.userData.ref = ref; glow.userData.p = p.clone();
    const d = p.clone().applyQuaternion(ref.spinQ).add(ref.pos).distanceTo(cam);
    state.kick = Math.max(state.kick, Math.min(.7, R * scale * 2 / Math.max(d, 1)));
  }

  const m4 = new T.Matrix4(), sc = V(), wq = new T.Quaternion(), up = V(), nrm = V(), origin = V();
  function world(r, t, out) {
    return out.copy(r.p).applyQuaternion(r.b.spinQ).add(r.b.pos);
  }

  // ---- ejecta: ballistic, bouncing and rolling to rest
  function stepRock(r, dt, i) {
    const b = r.b;
    const steps = Math.min(8, Math.max(1, Math.ceil(r.v.length() * dt / Math.max(.4, r.s * .6))));
    const h = dt / steps;
    for (let k = 0; k < steps; k++) {
      const l = r.p.length(), g = (b.g || 1) * (b.R / l) ** 2;
      r.v.addScaledVector(r.p, -g * h / l);
      r.p.addScaledVector(r.v, h);
      const u = up.copy(r.p).normalize();
      const ground = groundAt(b, u, Math.max(1, r.s), nrm);
      const pen = ground + r.s * .42 - r.p.length();
      if (pen <= 0) continue;
      if (b.P.sea && ground - b.R <= 0 && !b.frozen) { rocks.splice(i, 1); return; }
      r.p.addScaledVector(nrm, pen / Math.max(.3, nrm.dot(u)));
      const vn = r.v.dot(nrm);
      if (vn < 0) {
        const hard = -vn;
        r.v.addScaledVector(nrm, -vn * (1 + (r.hits ? .3 : .45)));
        // Friction on the tangential part; spin from rolling.
        const vt = r.v.clone().addScaledVector(nrm, -r.v.dot(nrm));
        r.v.addScaledVector(vt, -.35);
        r.w.crossVectors(nrm, vt).multiplyScalar(1 / Math.max(.3, r.s * .5));
        r.hits++;
        if (r.hits === 1 && r.s > 1 && hard > 3) puff(b, r.p, u.clone().multiplyScalar(r.s * .5), 2.2, r.s * 2.5, [.42, .37, .32], { kind: 1, grow: 2, drag: 1.5, fall: false, a: .7 });
      }
      if (r.v.length() < Math.max(.4, Math.sqrt(g * r.s) * .35) || r.hits > 12) {
        r.p.copy(u).multiplyScalar(ground + r.s * .35);
        r.v.set(0, 0, 0);
        r.mode = 'rest';
        return;
      }
    }
    if (r.p.length() > b.R * 6) { rocks.splice(i, 1); return; }
    r.q.premultiply(tq.setFromAxisAngle(sc.copy(r.w).normalize(), r.w.length() * dt));
  }

  // Splitting charge, two stages. The penetrator stops at the centre and
  // fires a disc-shaped charge: a fracture plane through the whole body,
  // containing the line of sight and tilted 25 deg from the view's vertical,
  // throwing glowing shards out along the plane. The second charge, at the
  // centre, pushes the halves apart (the break-up itself is emergent: the
  // plane of cavities is what separates the rock).
  const pending = new Map(), lastCam = V();
  function splitter(b, dirW, ctx, hitW) { noSmoke++; try { splitterFx(b, dirW, ctx, hitW); } finally { noSmoke--; } }
  function splitterFx(b, dirW, ctx, hitW) {
    const Tn = b.terrain, Ed = Tn.edits, qi = Tn.qi;
    const d = dirW.clone().applyQuaternion(qi).normalize();
    const upc = V(0, 1, 0).applyQuaternion(ctx.camera.quaternion).applyQuaternion(qi);
    const right = V().crossVectors(d, upc).normalize(), vert = V().crossVectors(right, d).normalize();
    // The cut is tilted 25° from upright and turned 22° away from the line
    // of sight: the disc is seen obliquely from the side (a thin ellipse),
    // never edge on and never face on.
    const a = 25 * Math.PI / 180, b2 = 22 * Math.PI / 180, n0 = right.clone().multiplyScalar(Math.cos(a)).addScaledVector(vert, Math.sin(a)).normalize();
    const n = n0.multiplyScalar(Math.cos(b2)).addScaledVector(d, Math.sin(b2)).normalize();
    const e1 = d.clone().addScaledVector(n, -n.dot(d)).normalize(), e2 = V().crossVectors(n, e1).normalize();
    // At most ~40x40 cavities across the disc, whatever the size (a 400 km
    // body used to ask for 10^8 and hung the game).
    const R = b.R, ext0 = R + Math.max(0, b.hMax || R * .4), sp = Math.max(Math.min(60, Math.max(3, R * .085)) * 1.15, ext0 * 2 / 40), rh = sp / 1.15, ext = ext0 + rh, list = [];
    // The surface's distance from the centre round the disc, looked up once
    // per direction when first needed (it was a lookup per cavity: 1600).
    const NR = 96, rimR = new Float32Array(NR).fill(-1), rimD = V();
    const rimAt = k => rimR[k] >= 0 ? rimR[k] : (rimD.copy(e1).multiplyScalar(Math.cos(k / NR * 6.2832)).addScaledVector(e2, Math.sin(k / NR * 6.2832)), rimR[k] = R + Ed.height(rimD.x, rimD.y, rimD.z, 2));
    const kOf = (u, v) => ((Math.round(Math.atan2(v, u) / 6.2832 * NR) % NR) + NR) % NR;
    for (let u = -ext; u <= ext; u += sp) for (let v = -ext; v <= ext; v += sp) {
      if (u * u + v * v > ext * ext) continue;
      const p = e1.clone().multiplyScalar(u).addScaledVector(e2, v).addScaledVector(n, (Math.random() - .5) * rh * .5), l = p.length() || 1;
      if (l > rimAt(kOf(u, v)) + rh * .6) continue;
      list.push([p.x, p.y, p.z, rh * rnd(.95, 1.2), heat.now]);
    }
    b._splitT = performance.now(); Ed.carveMany(list);
    b.recordChanges?.();
    // Stage one only shows as the penetrator going in: a jet of fire and
    // dust out of the entry hole, a dull thump. The charge goes off when the
    // break is worked out and the pieces are ready (detonate), so the halves
    // appear under the blast, not after it.
    const hl = hitW ? hitW.clone().sub(b.pos).applyQuaternion(qi) : d.clone().multiplyScalar(-R), hu = hl.clone().normalize();
    puff(b, hl, hu.clone().multiplyScalar(rh * 1.5), .8, Math.max(8, rh * .8), [30, 14, 3], { grow: 2, drag: 1.5, fall: false });
    puff(b, hl, hu.clone().multiplyScalar(rh), 3, Math.max(10, rh), [.4, .36, .32], { kind: 1, grow: 3, drag: .5, fall: false, a: .7 });
    { const dc0 = b.pos.distanceTo(ctx.camPos); audio.boom(Math.min(.5, 150 / (1 + dc0 / 80)), 90); }
    // Made now, during the wait for the break-up, so the frame it goes off
    // in only switches them on.
    let sheet, embers;
    { // The sheet of fire: sparks out along the plane from where it breaks the surface.
      const at = (ang, out) => out.copy(e1).multiplyScalar(Math.cos(ang)).addScaledVector(e2, Math.sin(ang));
      const tan = V(), sz = Math.max(.25, Math.min(5, rh * .01));
      sheet = fx.prepare(b, 24000, (i, o) => {
        const ang = Math.random() * 6.2832, k = Math.floor(ang / 6.2832 * NR) % NR, dk = at(ang, V());
        o.p.copy(dk).multiplyScalar(rimAt(k) + rh * rnd(-.3, .5)).addScaledVector(n, rnd(-.12, .12) * rh);
        tan.crossVectors(n, dk);
        o.v.copy(dk).addScaledVector(tan, rnd(-.35, .35)).addScaledVector(n, rnd(-.012, .012)).normalize().multiplyScalar(40 + 4500 * Math.random() ** 2.2);
        const hh = Math.random() ** .6; o.t = Math.random() * .6; o.life = rnd(1.5, 4) + (1 - hh) * rnd(1, 5); o.size = sz * rnd(.3, 1.6); o.heat = .1 + .9 * hh; if (hh < .35) o.v.multiplyScalar(.3);
      });
      // Embers: slow, lingering about the cut.
      embers = fx.prepare(b, 8000, (i, o) => {
        const ang = Math.random() * 6.2832, k = Math.floor(ang / 6.2832 * NR) % NR, dk = at(ang, V());
        o.p.copy(dk).multiplyScalar(rimAt(k) + rh * rnd(.3, 2.5)).addScaledVector(n, rnd(-.15, .15) * rh);
        o.v.copy(dk).addScaledVector(V().crossVectors(n, dk), rnd(-.6, .6)).addScaledVector(n, rnd(-.03, .03)).normalize().multiplyScalar(rnd(4, 160));
        o.t = rnd(0, .8); o.life = rnd(4, 10); o.size = sz * rnd(.4, 1.2); o.heat = rnd(.1, .75);
      });
    }
    pending.set(b, { t: 0, fx: () => {
    // The charge's energy runs out along the plane only: a shock front and a
    // glowing sheet of rock vapour, and where it breaks the surface, fire and
    // red-hot rock thrown out flat along it.
    rings.push({ ref: b, c: V(), n: n.clone(), R: ext, t: 0, life: 1.6 });
    // One massive fireball squeezed out along the cut: a disc of fire that
    // bursts out past the rock all round and swells as it cools.
    fx.fireball(b, V(), n, ext * 2.6, .035, 4.5, 1.1);
    fx.fireball(b, V(), n, ext * 1.4, .05, 2.2, 1.3);
    fx.fire(sheet); fx.fire(embers);
    const K = 18;
    for (let k = 0; k < K; k++) {
      const ang = k / K * 6.2832 + Math.random() * .25, dk = e1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(e2, Math.sin(ang));
      const h = Ed.height(dk.x, dk.y, dk.z, 2), rim = dk.clone().multiplyScalar(R + h), fs = Math.min(4000, Math.max(20, rh * 2));
      spray(b, rim, dk, Math.min(rh * 2, 400), { n: 26, vmin: 150, vmax: 2600, plane: n, hot: .85, size: Math.min(40, Math.max(1.5, rh * .35)) });
      // A slow cloud that hangs about the cut for the first seconds.
      spray(b, rim, dk, Math.min(rh * 2, 400), { n: 16, vmin: 8, vmax: 140, plane: n, hot: .7, size: Math.min(25, Math.max(1, rh * .22)) });
    }
    glowE = Math.max(glowE, ext * 25); glow.userData.ref = b; glow.userData.p = V();
    const dc = b.pos.distanceTo(lastCam);
    audio.boom(Math.min(1, 500 / (1 + dc / 80)), 120); audio.boom(Math.min(.9, 300 / (1 + dc / 80)), 420);
    state.kick = Math.max(state.kick, Math.min(.9, R * 3 / Math.max(dc, 1)));
    } });
    ctx.onRockHit?.(b, { c: V(0, 0, 0), r: rh * 1.5, E: MISSILE * 30 });
  }

  // Shock fronts of splitting charges: a thin bright ring and a fading sheet.
  const rings = [], ringGeo = new T.RingGeometry(.93, 1, 160, 1), sheetGeo = new T.CircleGeometry(1, 96);
  const ringMat = () => new T.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  // Kept in the scene for good, drawn invisible when idle: their shader is
  // compiled with the first frame, not in the frame a charge goes off.
  const idle = q => { q.ring.material.opacity = q.sheet.material.opacity = 0; q.mesh.position.set(0, 0, -1e7); q.ring.scale.setScalar(1); q.sheet.scale.setScalar(1); };
  const ringPool = Array.from({ length: 4 }, () => { const q = { mesh: new T.Group(), ring: new T.Mesh(ringGeo, ringMat()), sheet: new T.Mesh(sheetGeo, ringMat()), busy: false }; q.sheet.material.color.set('#ff7a2a'); q.mesh.add(q.ring, q.sheet); q.ring.frustumCulled = q.sheet.frustumCulled = false; scene.add(q.mesh); idle(q); return q; });
  function stepRings(dt, camPos) {
    for (let i = rings.length - 1; i >= 0; i--) {
      const g = rings[i]; g.t += dt;
      if (!g.mesh) { const q = ringPool.find(q => !q.busy); if (!q) { rings.splice(i, 1); continue; } q.busy = true; Object.assign(g, { slot: q, mesh: q.mesh, ring: q.ring, sheet: q.sheet }); }
      const b = g.ref, f = g.t / g.life;
      if (f >= 1 || !b?.spinQ) { g.slot.busy = false; idle(g.slot); rings.splice(i, 1); continue; }
      const r = g.R * (.25 + 2.4 * (1 - (1 - f) ** 2.2));
      g.mesh.position.copy(g.c).applyQuaternion(b.spinQ).add(b.pos).sub(camPos);
      g.mesh.quaternion.setFromUnitVectors(V(0, 0, 1), g.n.clone().applyQuaternion(b.spinQ));
      g.ring.scale.setScalar(r); g.sheet.scale.setScalar(r * .97);
      g.ring.material.opacity = Math.min(1, (1 - f) * 2.2) * 1.6; g.sheet.material.opacity = (1 - f) ** 2 * .55;
      g.sheet.material.color.setRGB(1, .45 + .3 * (1 - f), .15 * (1 - f));
    }
  }

  // ---- missile
  const missileGeo = new T.CylinderGeometry(.35, .35, 4.2, 10).rotateX(Math.PI / 2);
  const missileMat = new T.MeshStandardMaterial({ color: '#d8dde2', metalness: .7, roughness: .35 });
  const splitterMat = new T.MeshStandardMaterial({ color: '#7a2a1c', metalness: .6, roughness: .4, emissive: '#ff5a1e', emissiveIntensity: .35 });
  function launch(ctx, kind = 'missile') {
    const aim = trace(ctx.aimFrom, ctx.aimDir, ctx.bodies, RANGE);
    const ref = ctx.ref || aim?.b || null;
    const base = ref ? ref.pos : V();
    const mesh = new T.Mesh(missileGeo, missileMat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    // A contact near the cursor: the missile homes on it instead.
    const lock = kind === 'missile' ? ctx.lockOn?.(ctx.aimFrom, ctx.aimDir) || null : null;
    const dir = lock ? lock.pos(V()).sub(ctx.from).normalize() : aim ? aim.p.clone().sub(ctx.from).normalize() : ctx.aimDir.clone();
    const target = aim ? { b: aim.b, local: aim.p.clone().sub(aim.b.pos).applyQuaternion(aim.b.terrain.qi) } : null;
    const frame = ref ? { pos: ref.pos, spinQ: ID, g: 0, terrain: true } : null;
    if (kind === 'splitter') { mesh.scale.setScalar(2.2); mesh.material = splitterMat; }
    ctx.onLaunch?.({ kind, ref, p: ctx.from.clone().sub(base), dir, target, lock });
    missiles.push({ kind, ref, frame, p: ctx.from.clone().sub(base).addScaledVector(dir, 6), v: dir.clone().multiplyScalar(1500), dir, target, lock, age: 0, mesh, trail: 0 });
    audio.boom(.45, 1800); audio.tone(220, .8, .12, 'sawtooth', 900);
  }
  // A missile somebody else fired: from p (off the body ref) along dir, to the
  // same place on the same rock. ghost: whom it hurts is not decided here.
  function echo({ kind, ref, p, dir, target, lock }) {
    const mesh = new T.Mesh(missileGeo, kind === 'splitter' ? splitterMat : missileMat); if (kind === 'splitter') mesh.scale.setScalar(2.2); mesh.frustumCulled = false; scene.add(mesh);
    missiles.push({ kind, ref, frame: ref ? { pos: ref.pos, spinQ: ID, g: 0, terrain: true } : null, p: p.clone().addScaledVector(dir, 6), v: dir.clone().multiplyScalar(1500), dir: dir.clone(), target, lock, age: 0, mesh, trail: 0, ghost: true });
    audio.boom(.35, 1800);
  }
  function dropMissile(m) { const i = missiles.indexOf(m); if (i >= 0) { scene.remove(m.mesh); missiles.splice(i, 1); } }
  function stepMissiles(ctx) {
    const { dt, camPos } = ctx;
    for (let i = missiles.length - 1; i >= 0; i--) {
      const m = missiles[i], base = m.ref ? m.ref.pos : V();
      m.age += dt;
      // Guidance toward the aim point; 400 g up to 40 km/s in the launch frame.
      if (m.lock?.alive()) {
        const tw = m.lock.pos(V()).sub(base);
        m.dir.lerp(tw.sub(m.p).normalize(), 1 - Math.exp(-dt * 9)).normalize();
      } else if (m.target?.b.terrain) {
        const tw = m.target.local.clone().applyQuaternion(m.target.b.spinQ).add(m.target.b.pos).sub(base);
        m.dir.lerp(tw.sub(m.p).normalize(), 1 - Math.exp(-dt * 6)).normalize();
      }
      // Speed by distance flown: 50 km/s after 100 km, 100 km/s from 200 km
      // (never slower than 1.5 km/s + 4 km/s per second).
      const fl = m.flown || 0, byD = fl < 1e5 ? 1500 + 48500 * fl / 1e5 : Math.min(1e5, 5e4 + 5e4 * (fl - 1e5) / 1e5);
      const speed = Math.min(1e5, Math.max(byD, m.v.length() + 4000 * dt));
      m.flown = fl + speed * dt;
      m.v.copy(m.dir).multiplyScalar(speed);
      const step = speed * dt, from = m.p.clone().add(base);
      let hit = trace(from, m.dir, ctx.bodies, step + 2);
      // Rock formations stand in the way too.
      const ph = ctx.traceProps?.(from, m.dir, step + 2);
      if (ph && (!hit || ph.distance < hit.p.distanceTo(from))) hit = ph;
      // Craft: a proximity fuse.
      const bh = ctx.hitBots?.(from, m.dir, step + 2);
      if (bh && (!hit || bh.t < hit.p.distanceTo(from))) { scene.remove(m.mesh); missiles.splice(i, 1); ctx.onBotHit?.(bh, !!m.ghost, m.kind); continue; }
      // Exhaust spread evenly over the distance covered this frame.
      const k = Math.min(6, Math.max(2, Math.ceil(step / 120)));
      for (let j = 0; j < k; j++) {
        const back = m.p.clone().addScaledVector(m.dir, -3 - step * (j + Math.random()) / k);
        if (j < 3) puff(m.frame, m.p.clone().addScaledVector(m.dir, -3 - j * 4), m.dir.clone().multiplyScalar(-60), .08, 3.5 - j, [40, 20, 6], { fall: false, grow: .5, drag: 2 });
        puff(m.frame, back, V().randomDirection().multiplyScalar(2), rnd(1.2, 2.4), rnd(3, 5), [.62, .6, .57], { kind: 1, grow: 2.5, drag: .6, fall: false, a: .5 });
      }
      if (hit || m.age > 60) {
        scene.remove(m.mesh);
        missiles.splice(i, 1);
        if (hit) {
          if (m.kind === 'splitter' && isRock(hit.b) && hit.b.terrain) splitter(hit.b, m.dir, ctx, hit.p);
          else deposit(hit.b, hit.p, MISSILE, 'missile', { ...ctx, dir: m.dir });
          if (hit.b?.terrain) ctx.onGroundHit?.(hit.b, hit.p, !!m.ghost, m.kind);
          const d = hit.p.distanceTo(camPos);
          audio.boom(Math.min(1, 300 / (1 + d / 50)), 160); audio.boom(Math.min(.8, 200 / (1 + d / 50)), 600);
        }
        continue;
      }
      m.p.addScaledVector(m.v, dt);
      m.mesh.position.copy(m.p).add(base).sub(camPos);
      m.mesh.quaternion.setFromUnitVectors(V(0, 0, 1), m.dir);
    }
  }

  // ctx: {fire, missile, from, aimFrom, aimDir, camPos, bodies, t, dt, camera, keep, ref, onBreak}
  let lastCtx = null;
  // A small blast at a world point on b (stray shots, mining lasers).
  const impact = (b, pw, E, dir) => b.terrain && lastCtx && deposit(b, pw, E, 'laser', { ...lastCtx, dir, onRockHit: null });
  function update(ctx) {
    const { dt, camPos, t } = ctx; lastCtx = ctx;
    cam.copy(camPos);
    state.kick = 0;
    beamU.uTime.value += dt;
    state.firing = !!ctx.fire;
    if (last && last.b.terrain) last.b.terrain.u.uImpact.value.w = 0;
    if (ctx.missile) launch(ctx, ctx.missile === 'splitter' ? 'splitter' : 'missile');
    stepMissiles(ctx);
    let hitNow = null;
    if (ctx.fire) {
      // Aim through the cursor, then draw from the emitter to that point.
      const hit = trace(ctx.aimFrom, ctx.aimDir, ctx.bodies);
      const dir = hit ? hit.p.clone().sub(ctx.from).normalize() : ctx.aimDir.clone();
      const len = hit ? hit.p.distanceTo(ctx.from) : RANGE;
      beam.visible = true;
      beam.position.copy(ctx.from).sub(camPos);
      beam.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
      const w = 1.5 + Math.min(len, 3e4) * 1.5e-4;
      beam.scale.set(w, len, w);
      beamU.uOn.value = Math.min(1, beamU.uOn.value + dt * 12);
      beamU.uLen.value = len;
      hum -= dt;
      if (hum <= 0) { hum = .2; audio.tone(rnd(80, 95), .28, .08, 'sawtooth', 55); audio.tone(2400, .12, .015, 'sine', 900); }
      if (hit) {
        hitNow = hit;
        const b = hit.b;
        b.terrain.u.uImpact.value.set(hit.p.x - camPos.x, hit.p.y - camPos.y, hit.p.z - camPos.z, 2.5 + Math.random());
        tick -= dt;
        if (tick <= 0) {
          tick = TICK;
          const r = deposit(b, hit.p, POWER * TICK, 'laser', ctx);
          if (b.terrain.u.uImpactR) b.terrain.u.uImpactR.value = Math.min(500, Math.max(25, r * .9));
          audio.boom(Math.min(.6, 40 / (1 + len / 400)), 500);
        }
      }
    } else {
      beamU.uOn.value = Math.max(0, beamU.uOn.value - dt * 8);
      beam.visible = beamU.uOn.value > 0;
      if (beam.visible) beam.position.copy(ctx.from).sub(camPos);
      tick = 0;
    }
    last = hitNow;
    state.hit = hitNow;


    // Light from the impact on the ship, rocks and props.
    glowE *= Math.exp(-dt * 3);
    if (hitNow && !hitNow.b.terrain) hitNow = last = state.hit = null;
    if (hitNow) { glow.userData.ref = hitNow.b; glow.userData.p = hitNow.p.clone().sub(hitNow.b.pos).applyQuaternion(hitNow.b.terrain.qi); glowE = Math.max(glowE, 900); }
    const gr = glow.userData.ref;
    if (glowE > 1 && gr && gr.terrain) {
      glow.position.copy(glow.userData.p).applyQuaternion(gr.spinQ).add(gr.pos).sub(camPos);
      glow.intensity = glowE * 50;
    } else glow.intensity = 0;
    if (spark.e > .05) { if (glow.intensity < 1 && spark.ref) { glow.color.copy(spark.c); glow.position.copy(spark.p).applyQuaternion(spark.ref.spinQ).add(spark.ref.pos).sub(camPos); glow.intensity = spark.e * 50; } else glow.color.copy(FIRE); spark.e *= Math.exp(-dt * 20); }
    else if (spark.ref) { spark.ref = null; glow.color.copy(FIRE); }

    // ---- rocks. Instances are placed relative to a coarse origin near the
    // camera so their procedural surface stays put instead of swimming.
    if (origin.distanceTo(camPos) > 2000) origin.set(Math.round(camPos.x / 1000) * 1000, Math.round(camPos.y / 1000) * 1000, Math.round(camPos.z / 1000) * 1000);
    rocksMesh.position.copy(origin).sub(camPos);
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i];
      if (r.mode === 'fly') { if (r.b.terrain) stepRock(r, dt, i); }
    }
    let k = 0;
    for (const r of rocks) {
      if (!r.b.terrain) continue;
      world(r, t, tmp);
      const d = tmp.distanceTo(camPos);
      if (r.s / d < 2e-4 || d > 6e5) continue;
      tmp.sub(origin);
      wq.copy(r.q);
      wq.premultiply(r.b.spinQ);
      m4.compose(tmp, wq, sc.setScalar(r.s));
      rocksMesh.setMatrixAt(k, m4);
      rocksMesh.setColorAt(k, r.color);
      k++;
    }
    rocksMesh.count = k;
    stepShards(dt, camPos); stepRings(dt, camPos); lastCam.copy(camPos);
    // A charge whose break-up never came: it goes off anyway.
    for (const [b, q] of pending) if ((q.t += dt) > 4) { if (ctx.bodies.includes(b)) detonate(b); else pending.delete(b); }
    rocksMesh.instanceMatrix.needsUpdate = true;
    if (rocksMesh.instanceColor) rocksMesh.instanceColor.needsUpdate = true;

    fx.step(dt, camPos);
    return state;
  }

  function clear() {
    fx.clear(); rocks.length = shards.length = 0; rocksMesh.count = shardMesh.count = 0; beam.visible = false; glowE = 0;
    for (const m of missiles) scene.remove(m.mesh);
    missiles.length = 0;
  }
  // A body broke up: what flies about in its frame moves to a piece's.
  // A frame that moves with b's centre but never turns: debris flies free
  // in space. After a break-up b is still moved along its old path (the
  // pieces' centre of mass) for a while, so the blast stays where it was.
  function freeFrame(b) { return b._free ||= { name: b.name + ' (debris)', pos: b.pos, spinQ: b.spinQ.clone(), g: 0, R: 0, hMax: -1e18, terrain: { edits: { height: () => -1e18 } } }; }
  function rehome(b) {
    const f = freeFrame(b);
    const qa = b.spinQ, qi = f.spinQ.clone().invert(), w = V();
    const move = (p, v) => { w.copy(p).applyQuaternion(qa).add(b.pos).sub(f.pos).applyQuaternion(qi); p.copy(w); if (v) v.applyQuaternion(qa).applyQuaternion(qi); };
    for (const r of shards) if (r.b === b) { move(r.p, r.v); r.b = f; r.gh = undefined; }
    fx.rehome(b);
    for (const g of rings) if (g.ref === b) { move(g.c); g.n.applyQuaternion(qa).applyQuaternion(qi); g.ref = f; }
    if (glow.userData.ref === b) { move(glow.userData.p); glow.userData.ref = f; }
  }
  // Stage two of a splitting charge in b (now, or not at all if none).
  function detonate(b) { const q = pending.get(b); if (!q) return false; pending.delete(b); noSmoke++; try { q.fx(); } finally { noSmoke--; } return true; }
  function forget(b) {
    for (let i = rocks.length - 1; i >= 0; i--) if (rocks[i].b === b) rocks.splice(i, 1);
    for (const m of missiles) { if (m.target?.b === b) m.target = null; if (m.ref === b) { m.ref = null; m.p.add(b.pos); m.frame = null; } }
  }

  const counts = () => ({ ...fx.count(), shards: shards.length, rocks: rocks.length, rings: rings.length, missiles: missiles.length });
  const warm = (renderer, camera) => fx.warm(renderer, camera);
  return { fx, puff, flash: flashAt, warm, counts, detonate, update, clear, forget, rehome, state, missiles, echo, rocks, spray, blast, impact, trace, dropMissile };
}
