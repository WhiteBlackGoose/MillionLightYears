// Natural caves: winding tunnels, chambers and side branches hollowed out of
// the rock itself, made of the same spherical cavities a blast leaves
// (ground-edits.js), so walking, driving, collision, the cut in the surface
// and the cave walls (holes.js) all work exactly as for blasted holes.
// Deterministic per body and region; only regions near the player exist.
const CELL = 1400;          // m: one chance of a cave system per cell
const CHANCE = .5;
const hash = (a, b, c, d) => { let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791) ^ (d * 2654435761); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return (h ^ (h >>> 16)) >>> 0; };
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// ground(ux,uy,uz) -> surface height (m) above R along a unit direction.
function system(R, ground, seed, ix, iy, iz, sea) {
  const r = rng(hash(ix, iy, iz, seed));
  if (r() > CHANCE) return [];
  // Entrance: a point of this cell's patch of surface.
  const c = norm([(ix + .2 + r() * .6) * CELL, (iy + .2 + r() * .6) * CELL, (iz + .2 + r() * .6) * CELL]);
  const own = [0, 1, 2].every(k => Math.floor(c[k] * R / CELL) === [ix, iy, iz][k]);
  if (!own) return [];
  const g0 = ground(c[0], c[1], c[2]);
  if (sea && g0 < 3) return [];
  const out = [];
  const worm = (p, d, n, r0, maxDepth, depth0) => {
    for (let i = 0; i < n && out.length < 420; i++) {
      const l = Math.hypot(p[0], p[1], p[2]), u = [p[0] / l, p[1] / l, p[2] / l], surf = R + ground(u[0], u[1], u[2]), depth = surf - l;
      const rad = r0 * (.78 + .44 * r());
      out.push([p[0], p[1], p[2], rad]);
      // Now and then the passage opens into a chamber.
      if (i > 6 && r() < .035 && depth > rad * 3) { const cr = rad * (2.2 + r() * 1.8); out.push([p[0] - u[0] * cr * .35, p[1] - u[1] * cr * .35, p[2] - u[2] * cr * .35, cr]); }
      // Side passages, some climbing back out to the surface.
      if (i > 8 && depth0 === 0 && r() < .045) { const s = norm([d[0] + (r() - .5) * 1.6, d[1] + (r() - .5) * 1.6, d[2] + (r() - .5) * 1.6]); worm([...p], s, 25 + r() * 45 | 0, r0 * (.7 + r() * .3), maxDepth * (.5 + r() * .6), 1); }
      // Wander: random turns, but stay between a roof of rock and the depth limit.
      const want = depth < rad * 2.2 && i > 5 ? .35 : depth > maxDepth ? -.35 : 0; // +: dig down
      d = norm([d[0] + (r() - .5) * .45 - u[0] * want, d[1] + (r() - .5) * .45 - u[1] * want, d[2] + (r() - .5) * .45 - u[2] * want]);
      // Keep the floor walkable: limit the down / up slope.
      const vy = d[0] * u[0] + d[1] * u[1] + d[2] * u[2];
      if (Math.abs(vy) > .45) { const k = (Math.abs(vy) - .45) * Math.sign(vy); d = norm([d[0] - u[0] * k, d[1] - u[1] * k, d[2] - u[2] * k]); }
      const step = rad * .55;
      p = [p[0] + d[0] * step, p[1] + d[1] * step, p[2] + d[2] * step];
    }
  };
  // Mouth just at the surface, heading down into the slope at ~30 degrees.
  const t = norm([c[1] - c[2] * .3 + (r() - .5), c[2] - c[0] + (r() - .5), c[0] * .7 - c[1] + (r() - .5)]);
  const tt = norm([t[0] - c[0] * (t[0] * c[0] + t[1] * c[1] + t[2] * c[2]), t[1] - c[1] * (t[0] * c[0] + t[1] * c[1] + t[2] * c[2]), t[2] - c[2] * (t[0] * c[0] + t[1] * c[1] + t[2] * c[2])]);
  const d0 = norm([tt[0] * .85 - c[0] * .5, tt[1] * .85 - c[1] * .5, tt[2] * .85 - c[2] * .5]);
  const r0 = 3.4 + r() * 2.2;
  const m = R + g0 + r0 * .15;
  // The way in: a collapsed sinkhole, wide and steep enough to read as a
  // cave from a distance, with the passage leaving its side.
  const sk = R + g0 - r0 * .6; out.push([c[0] * sk, c[1] * sk, c[2] * sk, r0 * 1.7]);
  worm([c[0] * m, c[1] * m, c[2] * m], d0, 70 + r() * 90 | 0, r0, 30 + r() * 70, 0);
  return out;
}

export class Caves {
  constructor(body) { this.body = body; this.key = ''; this.cache = new Map(); this.seed = (body.P?.seed ?? 1) * 7919 + 17; }
  // p: player position in the body frame. Returns true when the set changed.
  update(p, edits) {
    const b = this.body, R = b.R;
    if (b.type === "asteroid" || b.kind === "gas" || !b.terrain) return false;
    const ix = Math.floor(p.x / CELL), iy = Math.floor(p.y / CELL), iz = Math.floor(p.z / CELL), key = ix + ',' + iy + ',' + iz;
    if (key === this.key && edits === this.edits) return false;
    this.edits = edits;
    this.key = key;
    const ground = (x, y, z) => edits.height(x, y, z, 2), list = [], keep = new Map();
    for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (let e = -1; e <= 1; e++) {
      const k = (ix + a) + ',' + (iy + c) + ',' + (iz + e);
      let s = this.cache.get(k);
      if (!s) s = system(R, ground, this.seed, ix + a, iy + c, iz + e, !!b.P.sea);
      keep.set(k, s); for (const h of s) list.push(h);
    }
    this.cache = keep;
    edits.setCaves(list);
    return true;
  }
  // The closest way in (or out), from a point in the body frame: its sinkhole,
  // as [x, y, z, radius], or null.
  nearest(p) {
    let best = null, d = Infinity;
    for (const s of this.cache.values()) if (s.length) { const q = (s[0][0] - p.x) ** 2 + (s[0][1] - p.y) ** 2 + (s[0][2] - p.z) ** 2; if (q < d) { d = q; best = s[0]; } }
    return best;
  }
}
