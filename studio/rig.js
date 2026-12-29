// Runs in the page: finds a place, dresses it, stands the figure up, aims the lens.
// All positions are in the body frame, metres from its centre.
import * as THREE from 'three';
import { clock } from '/src/glsl.js';
import { detailU } from '/src/detail.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), g = window.__g, st = window.__studio = {}, rad = Math.PI / 180;
const B = () => g.nb, out = {};
const H = v => { const n = v.clone().normalize(); return B().terrain.hf(n.x, n.y, n.z, 2, out); };
const flat = (v, up) => v.addScaledVector(up, -v.dot(up));
const ENGINES = 10, HIDDEN = 14; // metres above the ship's feet: the engines' rims, and what has to vanish behind the ridge

// Where a ship, a rock and a camera line up: the ship behind and lower, green
// ground rising from the camera to the rock, sun from the camera's side.
export function search(o, ms) {
  const b = B(), R = b.R, base = V(), X = V(), Y = V(), sun = b.sunDir.clone().applyQuaternion(b.terrain.qi), found = [], end = performance.now() + ms, tan = Math.tan(o.fov * rad / 2);
  // Where grass grows, by the game's own rule (grass.js).
  const grassy = q => { const h = H(q); return out.moist > .5 && Math.abs(out.seam) < .12 && Math.abs(q.y) / q.length() + .42 * h / b.hs < (b.snowLine ?? 9) - .1; };
  const rise = o.tall ? o.tall * .405 : o.rock * .6; let n = 0; const why = { regions: 0, spot: 0, uneven: 0, dark: 0, rock: 0, engines: 0, blocked: 0, notGreen: 0, ridge: 0, sample: null };
  while (performance.now() < end) {
    // A green region anywhere on the planet with the sun well up but not overhead.
    if (n++ % 400 === 0) for (let k = 0; k < 4000; k++) { base.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); if (base.length() > .5) continue; base.normalize(); const e = base.dot(sun); if (Math.abs(base.y) > .5 || e < .3 || e > .72 || H(base) < 15 || out.moist < .62 || out.moist > .95 || !grassy(base)) continue; X.copy(base).cross(V(0, 1, 0)).normalize(); Y.copy(base).cross(X); why.regions++; break; }
    const S = base.clone().multiplyScalar(R).addScaledVector(X, (Math.random() - .5) * 4000).addScaledVector(Y, (Math.random() - .5) * 4000), hs = H(S);
    why.sample ??= [hs, out.moist, base.toArray(), b.name]; if (hs < 15 || out.moist < .45 || out.moist > 1.1) { why.spot++; continue; }
    if ([[22, 0], [-22, 0], [0, 22], [0, -22]].some(([x, y]) => Math.abs(H(S.clone().addScaledVector(X, x).addScaledVector(Y, y)) - hs) > 5)) { why.uneven++; continue; }
    for (let a = 0; a < 18; a++) {
      const w = a / 18 * 6.283 + Math.random() * .35, f = X.clone().multiplyScalar(Math.cos(w)).addScaledVector(Y, Math.sin(w)), rt = f.clone().cross(base).normalize(), lit = sun.dot(f); if (lit < .1) { why.dark++; continue; }
      for (const D of [130, 165, 200, 240]) {
        const p = S.clone().addScaledVector(f, D), h = H(p), m = out.moist; if (h < hs - 6 || h > hs + 45 || m < .5 || !grassy(p)) { why.rock++; continue; } const top = h + rise;
        for (const back of o.back || [400, 470]) {
          const c = p.clone().addScaledVector(f, back), hc = H(c);
          for (const up of o.up || [5, 10, 16, 24]) {
            const cy = hc + up, el = (top - cy) / back, eng = (hs + ENGINES - cy) / (D + back) - el; if (eng > -.006 || eng < -Math.max(.05, o.fov * rad * .5)) { why.engines++; continue; }
            // Walk the ground from the camera to the rock: what of it shows, and is it green?
            let max = -9, green = 0, bad = false, last = hc, lt = 0;
            for (let k = 1; k <= 40; k++) { const t = back * (k / 40) ** 1.7, q = c.clone().addScaledVector(f, -t), y = H(q), e = (y - cy) / t, low = el - o.fov * rad * (.5 - o.lift); const sl = Math.abs(y - last) / (t - lt); last = y; lt = t; if ((e + .9 / t > el - .6 * rise / back && t < back * .97) || (t < 60 && [-1, 1].some(k => (H(q.clone().addScaledVector(rt, k * t * tan)) + .8 - cy) / t > el - tan * .5))) { bad = true; break; } if (e > max) { if (e > low && sl < .5 && grassy(q)) green += e - Math.max(max, low); max = e; } }
            if (bad) { why.blocked++; continue; } if (green < o.fov * rad * (o.green ?? .07)) { why.notGreen++; continue; }
            // Behind the rock the ground drops, and hides the ship's feet.
            let ridge = -9; for (let k = 0; k < 12; k++) for (const x of [-14, 0, 14]) { const t = D * k / 13, q = p.clone().addScaledVector(f, -t).addScaledVector(rt, x); ridge = Math.max(ridge, (H(q) - cy) / (back + t)); }
            if (ridge > el - .4 * 1 / back) { why.ridge++; continue; } const hide = ridge - (hs + 4 - cy) / (D + back);
            found.push({ S: S.toArray(), f: f.toArray(), D, back, up, eng: +eng.toFixed(4), green: +(green / (o.fov * rad)).toFixed(3), hide: +hide.toFixed(4), sc: Math.min(green / (o.fov * rad), .25) * 18 + Math.max(-.02, Math.min(hide, .01)) * 90 + lit + m - Math.abs(eng + .016) * 60 });
          } } } }
  }
  found.sort((a, b) => b.sc - a.sc); const pick = [];
  for (const s of found) if (pick.length < 10 && !pick.some(q => V(...q.S).distanceTo(V(...s.S)) < 150)) pick.push(s);
  return { why, tried: n, hits: found.length, pick };
}

// Rolling country: ridge behind ridge between the rider and the ship, the last
// of them hiding the ship's feet. The ship stands o.shift degrees to the left.
export function hills(o, ms) {
  const b = B(), R = b.R, sun = b.sunDir.clone().applyQuaternion(b.terrain.qi), found = [], end = performance.now() + ms, base = V(), X = V(), Y = V(), rise = o.tall * .405, why = { regions: 0, spot: 0, rider: 0, camera: 0, near: 0, flat: 0, bare: 0 };
  const grassy = q => { const h = H(q); return out.moist > .5 && Math.abs(out.seam) < .12 && Math.abs(q.y) / q.length() + .42 * h / b.hs < (b.snowLine ?? 9) - .1; }; let n = 0;
  while (performance.now() < end) {
    if (n++ % 150 === 0) for (let k = 0; k < 4000; k++) { base.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); if (base.length() > .5) continue; base.normalize(); const e = base.dot(sun); if (Math.abs(base.y) > .5 || e < .3 || e > .72 || H(base) < 15 || out.moist < .6 || !grassy(base)) continue; X.copy(base).cross(V(0, 1, 0)).normalize(); Y.copy(base).cross(X); why.regions++; break; }
    const S = base.clone().multiplyScalar(R).addScaledVector(X, (Math.random() - .5) * 5000).addScaledVector(Y, (Math.random() - .5) * 5000), hs = H(S); if (hs < 15 || [[20, 0], [-20, 0], [0, 20], [0, -20]].some(([x, y]) => Math.abs(H(S.clone().addScaledVector(X, x).addScaledVector(Y, y)) - hs) > 6)) { why.spot++; continue; }
    for (let a = 0; a < 14; a++) { const w = a / 14 * 6.283 + Math.random() * .4, f = X.clone().multiplyScalar(Math.cos(w)).addScaledVector(Y, Math.sin(w)); if (sun.dot(f) < .1) continue;
      for (const D of o.D) { const F = S.clone().addScaledVector(f, D), h = H(F); if (!grassy(F) || h < hs - 25 || h > hs + 60) { why.rider++; continue; }
        for (const back of o.back) { const d = f.clone().applyAxisAngle(base, -Math.asin(Math.min(.9, (D + back) * Math.sin(o.shift * rad) / D))), c = F.clone().addScaledVector(d, back), eye = h + rise + o.eye; if (eye < H(c) + 5) { why.camera++; continue; }
          const sight = (to, L, from, till) => { let max = -9, ridges = 0, low = 1e9, prev = 1e9, up = false, sum = 0, green = 0, k = 0; const dir = to.clone().sub(c).normalize(); for (let t = from; t < till; t += 9) { const q = c.clone().addScaledVector(dir, t), y = H(q), e = (y - eye) / t; k++; green += out.moist > .45; if (y > prev) up = true; else if (up && prev - low > 4) { if ((prev + (t > back * 1.9 ? o.wood : 0) - eye) / (t - 9) >= max - .004) { ridges++; sum += Math.min(prev - low, 25); } low = y; up = false; } low = Math.min(low, y); prev = y; const wood = (y + (t > back * 1.9 ? o.wood : 0) - eye) / t; if (wood > max) max = wood; } return { max, ridges, sum, green: green / k }; };
          const L = S.distanceTo(c), n1 = sight(F, back, 8, back * .85); if (n1.max > (rise + h - eye - 5) / back) { why.near++; continue; }
          const m = sight(S, L, back * .9, L - 40), mid = sight(S.clone().lerp(F.clone().addScaledVector(d, -D), .5), L, back * .9, L), hid = eye + m.max * L - hs; if (m.ridges + mid.ridges < 2 || m.ridges < 1 || hid < o.bury[0] || hid > o.bury[1] || mid.max * L + eye - hs > 48 || sight(F.clone().addScaledVector(d, -D), L, back * .9, L).max * L + eye - hs > 60) { why.flat++; continue; } if (m.green < .75) { why.bare++; continue; }
          found.push({ S: S.toArray(), f: f.toArray(), D, back, up: 0, ridges: [m.ridges, mid.ridges], hidden: +hid.toFixed(1), sc: Math.min(m.ridges, 3) + Math.min(mid.ridges, 3) + (m.sum + mid.sum) / 18 + 1.5 - Math.abs(hid - (o.bury[0] + o.bury[1]) / 2) / 10 + sun.dot(f) }); } } }
  }
  found.sort((a, b) => b.sc - a.sc); const pick = []; for (const s of found) if (pick.length < 10 && !pick.some(q => V(...q.S).distanceTo(V(...s.S)) < 200)) pick.push(s); return { why, tried: n, hits: found.length, pick };
}

export async function land(s) { g.photo = null; st.focus = st.clear = st.rocks = st.pose = null; g.props.photo = null; await window.__land(V(...s.S).normalize()); g.ship.setArray(-1, false); }

// The plan of the picture, then the plants grow round it.
export function dress(s, o) {
  const b = B(), R = b.R, S = V(...s.S), f = V(...s.f), up = S.clone().addScaledVector(f, s.D).normalize(), h = H(up), F = up.clone().multiplyScalar(R + h), hs = H(S);
  const d = flat(f.clone(), up).normalize(); // shift: how many degrees the ship stands to the left of the rock, by walking round the rock
  if (o.shift) d.applyAxisAngle(up, -Math.asin(Math.min(.9, Math.hypot(s.D + s.back, 0) * Math.sin(o.shift * rad) / s.D)));
  const ax = d.clone().negate(), rt = ax.clone().cross(up).normalize();
  const cu = F.clone().addScaledVector(d, s.back).normalize(), cam = cu.clone().multiplyScalar(o.eye === undefined ? R + H(cu) + s.up : Math.max(R + H(cu) + 5, R + h + o.tall * .405 + o.eye)), hw = Math.tan(o.fov * rad / 2) * 1.6;
  detailU.uLens.value = st.lens = Math.tan(32 * rad) / Math.tan(o.fov * rad / 2);
  Object.assign(st, { o, s, F, up, d, ax, rt, cam, hw, ship: S.clone().normalize().multiplyScalar(R + hs), focus: F.clone(), trees: o.trees, dense: o.dense, woods: o.woods });
  const eye = cam.dot(up), rise = o.tall ? o.tall * .405 : o.rock * .6, top = F.dot(up) + rise;
  // Which plants may stand where: woods on both sides, before and behind the
  // rock, and an open view of the figure through the middle.
  st.clear = (q, sc, set) => {
    const v = q.clone().sub(cam), t = v.dot(ax), l = Math.abs(v.dot(rt) - (t > 0 ? 0 : 0)), box = (set.m.geometry.boundingBox || (set.m.geometry.computeBoundingBox(), set.m.geometry.boundingBox)), tall = box.max.y * sc, wide = Math.max(box.max.x, box.max.z) * sc * .8, at = q.distanceTo(F);
    if (set.studio) return false; if (o.woods && (t < (o.clear || 4) || l > hw * t * 1.1 + wide + 14)) return true; if (t < -10) return false;
    if (set.stone) return at < o.rock * 2 && sc > .8 || (sc > 1.2 && t < s.back && l < hw * Math.max(t, 0) + wide) || (sc > 5 && l < hw * t);
    const over = (q.dot(up) + tall - eye) / Math.max(t, 1) - (top - eye) / s.back; // does it reach above the rock's top?
    if (at < o.rock * 1.1 + (set.tree ? wide * .6 : 0)) return true;
    if (o.tall && !set.tree && tall > 4 && over > -.4 * rise / Math.max(t, 1)) return true; // no giant cactus
    if (o.tall && set.tree) { // the rock stands above every crown, and its upper half stays in view
      if (o.woods && t > s.back * 1.9) return false; // the far forest, as it grew
      if (over > -(o.crowns - .3) / s.back) return true;
      if (t < s.back * .4) return over > -o.fov * rad * (.42 - o.lift);
      return t < s.back && l < wide * .8 + o.rock * 1.1 * t / s.back && over > -(o.show || .45) * rise / s.back;
    }
    const w = hw * t, low = -.4 * o.rock / s.back;                                         // low: a third up the rock
    if (t < s.back * o.meadow) return tall > 1.2 && l < w * 1.02 + wide;                    // the meadow: open, only small plants
    if (t < s.back + 3) return over > low && l < wide + w * (o.gap + .25 * (1 - t / s.back)); // the woods, and the window through them
    return l < wide * .75 + 2.4 && t < s.back + 45 && tall > 1.4;                           // a clear backdrop for the figure
  };
  // Beyond the rock the forest grows taller, so the ship's feet sink into it.
  // Every tree is grown to fit under the line from the lens past the rock's top.
  st.grow = o.grow ? (n, set, sc, h, luck) => {
    if (!set.tree) return 1; const q = n.clone().multiplyScalar(R + h), t = q.clone().sub(cam).dot(ax); if (t < s.back * .4) return 1;
    const bb = set.m.geometry.boundingBox || (set.m.geometry.computeBoundingBox(), set.m.geometry.boundingBox), room = eye + (top - eye - o.crowns) / s.back * t - q.dot(up);
    if (o.woods && t > s.back * 1.9) return (st.ship.distanceTo(q) < 110 && q.distanceTo(cam) < st.ship.distanceTo(cam) ? o.feet || o.far || o.grow : o.far || o.grow) * (.75 + .5 * luck); // taller right before the ship
    return Math.min(t > s.back ? o.grow * (.8 + .4 * luck) : 1, Math.max(.1, room) * (.72 + .28 * luck) / (bb.max.y * sc * 1.2));
  } : null;
  st.rocks = () => st.rockM ? [st.rockM] : [];
  g.props.photo = F.clone(); st.rockM = null; g.props.setup(null); g.props.body = null;
}

// The big rock: turned until it offers a level place near its top for both boots.
export function rock() {
  const set = g.props.sets.find(x => x.studio), { o, F, up, d, ax, cam, s } = st, geo = set.m.geometry, m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: 2 })), ray = new THREE.Raycaster(), turn = o.pose.turn * rad;
  const head = ax.clone().applyAxisAngle(up, turn), side = head.clone().cross(up).normalize(), Q0 = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up); let best = null; const Y = o.tall || o.rock * .92;
  if (o.tall && !geo.planed) { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) > .35) a.setY(i, .35 + (a.getY(i) - .35) * .25); a.needsUpdate = true; geo.computeVertexNormals(); geo.boundingBox = geo.boundingSphere = null; geo.planed = true; }
  m.matrixAutoUpdate = false;
  for (let k = 0; k < 14; k++) {
    m.matrix.compose(F.clone().addScaledVector(up, -(o.tall ? o.tall * .04 : o.rock * .06)), Q0.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), k * .449)), V(o.rock * 1.1, Y, o.rock)); m.matrixWorld.copy(m.matrix);
    const y = p => { ray.set(p.clone().addScaledVector(up, 3 * Y), up.clone().negate()); const h = ray.intersectObject(m)[0]; return h ? h.point.clone().sub(F).dot(up) : -9; };
    for (let i = 0; i < 90; i++) {
      const r = Math.sqrt(i / 90) * o.rock * .55, a = i * 2.39996, c = F.clone().addScaledVector(ax, Math.cos(a) * r).addScaledVector(d.clone().cross(up), Math.sin(a) * r);
      const L = c.clone().addScaledVector(side, -.12), Rr = c.clone().addScaledVector(side, .17).addScaledVector(head, .24), a1 = y(L), a2 = y(Rr); if (a1 < 0 || (!o.hover && (a2 - a1 < -.03 || a2 - a1 > .24))) continue;
      const tilt = Math.max(Math.abs(y(L.clone().addScaledVector(head, .14)) - y(L.clone().addScaledVector(head, -.08))), Math.abs(y(Rr.clone().addScaledVector(head, .14)) - y(Rr.clone().addScaledVector(head, -.08)))); if (tilt > (o.hover ? .2 : .07)) continue;
      // The rim must not cover the boots, seen from the camera.
      const sl = (cam.dot(up) - F.dot(up) - a1) / s.back; let rim = 0; for (const x of [.3, .6, 1, 1.6, 2.4, 3.4]) rim = Math.max(rim, y(c.clone().addScaledVector(d, x)) - a1 - sl * x); if (rim > (o.hover ? .5 : .03)) continue;
      const sc = a1 - tilt * 5 - r * .1; if (!best || sc > best.sc) best = { sc, y: a1, step: a2 - a1, tilt, c: c.clone().addScaledVector(up, a1), M: m.matrix.clone(), foot: [L, Rr] };
    }
  }
  if (!best) return null; best.M.setPosition(V().setFromMatrixPosition(best.M).sub(g.props.base)); st.rockM = best.M; st.spot = best; st.head = head; m.matrix.copy(best.M); m.matrix.setPosition(V().setFromMatrixPosition(best.M).add(g.props.base)); m.matrixWorld.copy(m.matrix);
  st.surface = p => { ray.set(p.clone().addScaledVector(up, 6), up.clone().negate()); const h = ray.intersectObject(m)[0]; return h ? h.point.dot(up) : -1; };
  g.props.keys = {}; return { rise: +best.y.toFixed(2), step: +best.step.toFixed(3), tilt: +best.tilt.toFixed(3) };
}

// At ease: weight on one leg, the other boot a step up, a hand on the hip, the
// head turned further than the body.
function pose({ hips, chest, head, limbs, group, upper, lower }) {
  if (st.o.hover) { // in the saddle, upright, one hand off the bars, looking aside
    const p = st.o.pose; chest.rotation.set(-.16, .1, 0); head.rotation.set(-.04, p.head * rad - .1, 0);
    for (const { s, arm, elbow } of limbs) if (s * p.hip > 0) { arm.rotation.set(.3, 0, s * .3); elbow.rotation.set(1.05, 0, -s * .35); } else arm.rotation.x = .8;
    st.joints = { limbs, head, group }; return;
  }
  const p = st.o.pose, gs = group.scale, len = (upper + lower), feet = st.feet || [0, .1];
  const place = i => i ? [.17, .24, feet[1]] : [-.12, 0, feet[0]]; // side, forward, height of the rock under it
  hips.rotation.set(0, -.06, 0); hips.position.x = -.05; hips.position.y = feet[0] + .1045 + len * .982;
  chest.rotation.set(-.05, .16, .035); head.rotation.set(-.07, p.head * rad - .1, -.03);
  const c = Math.cos(hips.rotation.y), s0 = Math.sin(hips.rotation.y);
  // As tall as both legs allow: neither boot may hang in the air.
  for (const { s, thigh } of limbs) { const [x, z, y] = place(s > 0 ? 1 : 0), dx = x / gs.x - hips.position.x - thigh.position.x * c, dz = z / gs.z - thigh.position.x * s0; hips.position.y = Math.min(hips.position.y, y + .1045 + Math.sqrt((len * .985) ** 2 - dx * dx - dz * dz)); }
  for (const { s, arm, elbow, thigh, knee, foot } of limbs) {
    const [x, z, y] = place(s > 0 ? 1 : 0), dx = x / gs.x - hips.position.x - thigh.position.x * c, dz = z / gs.z - thigh.position.x * s0, drop = hips.position.y - y - .1045, L = Math.min(Math.hypot(dx, dz, drop), len * .998), L2 = L * L;
    const bend = Math.acos(THREE.MathUtils.clamp((L2 - upper * upper - lower * lower) / (2 * upper * lower), -1, 1)), roll = Math.atan2(dx, drop), flex = Math.atan2(dz, Math.hypot(dx, drop)) + Math.acos(THREE.MathUtils.clamp((L2 + upper * upper - lower * lower) / (2 * upper * L), -1, 1));
    thigh.rotation.set(flex, -hips.rotation.y, roll, 'YZX'); knee.rotation.set(-bend, 0, 0); foot.rotation.set(bend - flex, -s * .2, -roll, 'XZY');
    const hip = s * (p.hip || 1) > 0; // which hand rests on the hip
    arm.rotation.set(hip ? -.42 : .06, 0, s * (hip ? .78 : .15)); elbow.rotation.set(hip ? .75 : .34, 0, hip ? -s * 1.5 : -s * .06);
  }
  st.joints = { limbs, head, group };
}

export function stand() {
  const b = B(), W = v => v.clone().applyQuaternion(b.terrain.q), { spot, up, head, o, cam } = st, u = W(up), w = g.walk;
  w.pos.copy(W(spot.c)).addScaledVector(u, 1.8).add(b.pos); w.velocity.set(0, 0, 0); w.vy = 0; w.footing = null; w.flying = false; w.fwd.copy(W(head)); w.yaw = w.turn = 0; st.pose = pose;
  if (o.hover) { // how high the rock comes under the deck, then the hover floats above that
    const side = head.clone().cross(up).normalize(); let hi = 0; for (const z of [-1.6, -.8, 0, .8, 1.9]) for (const x of [-.9, 0, .9]) hi = Math.max(hi, st.surface(spot.c.clone().addScaledVector(head, z).addScaledVector(side, x)));
    st.deck = hi + o.hover; w.rover = true; w.home = w.flying = false;
  }
  const hold = () => { if (!o.hover) return; const b = B(), u = up.clone().applyQuaternion(b.terrain.q); w.pos.copy(spot.c).addScaledVector(up, st.deck + 1.87 - spot.c.dot(up)).applyQuaternion(b.terrain.q).add(b.pos); w.velocity.set(0, 0, 0); w.vy = 0; (w.hoverUp ??= V()).copy(u); w.fwd.copy(head).applyQuaternion(b.terrain.q); w.yaw = w.turn = 0; w.rover = true; };
  const ph = () => { hold(); const U = W(up), pos = W(cam).add(b.pos), aim = W(spot.c).add(b.pos).sub(pos).normalize(), right = aim.clone().cross(U).normalize(); aim.applyAxisAngle(right, o.fov * rad * o.lift).applyAxisAngle(U, o.fov * rad * o.side); return { position: pos, look: aim, up: U }; };
  ph.fov = o.fov; ph.from = o.from; g.photo = ph; g.fog = o.fog;
}
// Once the figure rests: how high the rock is under each boot.
export function settle() {
  if (st.o.hover) return 'hover';
  const b = B(), qi = b.terrain.qi, u = st.up, foot = g.walk.pos.clone().sub(b.pos).applyQuaternion(qi).addScaledVector(u, -1.75), side = st.head.clone().cross(u).normalize();
  const h = (x, z) => { let y = -1; for (const e of [-.07, .02, .12]) y = Math.max(y, st.surface(foot.clone().addScaledVector(side, x).addScaledVector(st.head, z + e))); return y - foot.dot(u); };
  st.feet = [h(-.12, 0), h(.17, .24)]; return st.feet.map(x => +x.toFixed(3));
}
// Then nudge each leg until its sole touches.
export function touch() { if (st.o.hover) return; const f = facts().bootGap; for (const [i, l] of st.joints.limbs.entries()) st.feet[l.s > 0 ? 1 : 0] -= f[i]; return f; }
export function facts() {
  const b = B(), qi = b.terrain.qi, u = st.up, { limbs, head, group } = st.joints; group.updateMatrixWorld(true);
  const toBody = v => v.add(g.camPos).sub(b.pos).applyQuaternion(qi), gap = st.o.hover ? null : limbs.map(({ foot }) => { let m = 9; for (const z of [-.18, 0, .08]) { const p = toBody(foot.localToWorld(V(0, -.1045, z))); m = Math.min(m, p.dot(u) - st.surface(p)); } return +m.toFixed(3); });
  const look = V(0, 0, -1).applyQuaternion(head.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(qi), yaw = Math.abs(Math.atan2(look.dot(st.rt), look.dot(st.ax))) / rad;
  let front = 0, behind = 0, crown = -99, D = st.F.distanceTo(st.ship); const q = V();
  for (const s of g.props.sets) if (s.tree && s.all) for (let i = 0; i < s.n; i++) { q.set(s.all[i * 16 + 12], s.all[i * 16 + 13], s.all[i * 16 + 14]).add(g.props.base).sub(st.cam); const t = q.dot(st.ax), l = Math.abs(q.dot(st.rt)); if (t < 10 || l > st.hw * t * 1.1) continue; if (t < st.s.back * 1.9) { const bb = s.m.geometry.boundingBox || (s.m.geometry.computeBoundingBox(), s.m.geometry.boundingBox); crown = Math.max(crown, (q.dot(u) + bb.max.y * Math.hypot(s.all[i * 16 + 4], s.all[i * 16 + 5], s.all[i * 16 + 6])) / t); } if (t < st.s.back) front++; else if (t < st.s.back + D) behind++; }
  return { hover: st.o.hover ? +(st.deck - st.spot.c.dot(u)).toFixed(2) : 0, aboveCrowns: +(((st.spot.c.dot(u) - st.cam.dot(u)) / st.s.back - crown) * st.s.back).toFixed(1), tall: !!st.o.tall, shift: st.o.shift || 0, span: 2 * Math.tan(st.o.fov * rad / 2) * st.ship.distanceTo(st.cam), ridges: st.s.ridges, rockRise: +st.spot.y.toFixed(2), bootGap: gap, headTurn: Math.round(yaw), treesFront: front, treesBehind: behind, blades: g.props.grass?.layers.map(l => l.geo.instanceCount), lens: +st.lens.toFixed(1) };
}
// For the checks: the same frame without one thing. Time stands still.
let hide = ''; const t0 = clock.value, was = [];
g.scene.onBeforeRender = (r, sc, c) => { clock.value = t0; if (!c.isPerspectiveCamera || !hide) return; const off = (o, y) => { if (o && y) { was.push([o, o.visible]); o.visible = false; } }, k = x => hide.includes(x);
  off(st.joints.group, k('figure')); off(g.rover, k('figure')); off(g.ship.group, k('ship')); off(g.props.grass?.group, k('grass')); for (const s of g.props.sets) off(s.m, s.studio ? k('boulder') : s.stone ? k('stones') : s.tree ? k('trees') : k('plants')); off(B().terrain.group, k('ground')); };
g.scene.onAfterRender = () => { while (was.length) { const [o, v] = was.pop(); o.visible = v; } };
export const without = x => { hide = x; st.freeze = !!x || st.freeze; };
export const freeze = v => { st.freeze = v; };
