// Cavities in the ground of the body you are on. The terrain shader drops
// its surface inside them (hole-glsl.js); here each one gets an inner wall:
// the back faces of a sphere, kept only where they lie under the ground and
// outside the other cavities, with rock texture, sun shadow and headlights.
import * as THREE from 'three';
import { surf } from './flora.js';
import { holeU, NHOLE, heat, heatOf, HEATGLSL } from './hole-glsl.js';
import { noise } from './height.js';

const MAXWALLS = 120;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function wallMaterial(env, self, bury) {
  const m = surf({ rock: 1, color: '#ffffff', rough: .95, c2: new THREE.Color(.55, .5, .46), fq: .3 }, env);
  m.side = THREE.BackSide;
  m.vertexColors = true;
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    s.uniforms.uHole = holeU.uHole;
    s.uniforms.uSelf = self;
    s.uniforms.uBury = bury;
    s.uniforms.uHeatNow = heat.u.uHeatNow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float above,inner,heat;varying float vAbove,vInner,vHeat;varying vec3 vLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAbove=above;vInner=inner;vLoc=position;vHeat=heat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAbove,vInner,vHeat;varying vec3 vLoc;${HEATGLSL}
uniform vec4 uSelf;uniform float uBury;uniform vec4 uHole[${NHOLE}];`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        // A little above the ground is the raised lip at the cut; inside
        // another cavity (found per vertex when built) there is no wall.
        if(vAbove>min(uSelf.w*.04,.3)||vInner<0.)discard;
        {vec3 wp=(vec4(vWq,0.)*viewMatrix).xyz;
         for(int i=0;i<${NHOLE};i++){vec4 h=uHole[i];if(h.w<=0.)break;if(distance(h.xyz,uSelf.xyz)>.01*uSelf.w&&distance(wp,h.xyz)<h.w*.999)discard;}}`)
      // Deeper in, less light finds its way: soft cavity occlusion.
      .replace('#include <lights_physical_fragment>', 'diffuseColor.rgb*=mix(1.,.3,smoothstep(0.,uSelf.w*1.4,-vAbove));\n#include <lights_physical_fragment>')
      // Buried: sky and environment light does not get in; lamps still do.
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n{float caveF=mix(1.,.05,uBury*smoothstep(2.,12.,-vAbove));irradiance*=caveF;\n#ifdef USE_ENVMAP\niblIrradiance*=caveF;radiance*=caveF;\n#endif\n}')
      // Deep rock: faint mineral glints and a trace of glow, so a cave is
      // dark but never a black void.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {float deep=uBury*smoothstep(4.,18.,-vAbove);vec3 cell=floor(vLoc*3.1);float hs=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
         vec3 fq=fract(vLoc*3.1)-.5;float dot_=smoothstep(.2,.05,length(fq))*step(.975,hs);
         totalEmissiveRadiance+=deep*(vec3(.12,.9,.75)*dot_*2.4+diffuseColor.rgb*.05);
         totalEmissiveRadiance+=heatGlow(vHeat,vLoc)*smoothstep(1.5,-3.,vAbove);}`);
  };
  m.customProgramCacheKey = () => 'hole-wall';
  return m;
}

// Along rays from the body's centre through the cavity's footprint: is the
// ground below the far side of the sphere on any of them?
const OFF = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7], [.4, 0], [-.4, 0], [0, .4], [0, -.4]];
export function cutsSurface(h, R, E) {
  const l = Math.hypot(h[0], h[1], h[2]) || 1, cx = h[0] / l, cy = h[1] / l, cz = h[2] / l, r = h[3] * .98;
  let ax = Math.abs(cx) < .9 ? 1 : 0, ay = ax ? 0 : 1;
  let tx = cy * 0 - cz * ay, ty = cz * ax - cx * 0, tz = cx * ay - cy * ax; const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
  const bx = cy * tz - cz * ty, by = cz * tx - cx * tz, bz = cx * ty - cy * tx, a = Math.min(1.2, r / l * .95);
  for (const [p, q] of OFF) {
    let ux = cx + (tx * p + bx * q) * a, uy = cy + (ty * p + by * q) * a, uz = cz + (tz * p + bz * q) * a; const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
    const t = h[0] * ux + h[1] * uy + h[2] * uz, d2 = l * l - t * t;
    if (d2 > r * r) continue;
    const far = t + Math.sqrt(r * r - d2), near = t - Math.sqrt(r * r - d2), g = R + E.height(ux, uy, uz, 2);
    if (g < far - .5 && g > near - r) return true;
  }
  return false;
}
export class HoleView {
  constructor(scene, env) {
    this.scene = scene; this.env = env;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.walls = new Map(); // hole array -> {mesh, stamp}
    this.geo = new THREE.SphereGeometry(1, 48, 32);
    this.fine = new THREE.SphereGeometry(1, 84, 56);
  }
  // Height of every wall vertex above the ground (m), body frame.
  build(body, h) {
    const tpl = h[3] > 40 ? this.fine : this.geo, geo = tpl.clone(); geo.parameters = tpl.parameters; const P = geo.attributes.position, n = P.count;
    const above = new Float32Array(n), col = new Float32Array(n * 3), E = body.terrain.edits, R = body.R;
    const c = new THREE.Color(), pal = body.pal || [], col3 = (v, f = 1) => v ? new THREE.Color(v.x ?? v.r, v.y ?? v.g, v.z ?? v.b).multiplyScalar(f) : new THREE.Color(.35 * f, .32 * f, .3 * f);
    const rock = col3(pal[3]), rock2 = col3(pal[1] || pal[3], .8).lerp(col3(pal[3], .7), .5), soil = col3(pal[2]).lerp(col3(pal[0]), .3), scorch = col3(pal[3], .25).lerp(new THREE.Color(.05, .04, .035), .6);
    const strata = Math.max(2.5, Math.min(25, (body.P.terrace || 60) / 8));
    // Ground height under the wall on a coarse grid of the sphere's rows and
    // columns, interpolated per vertex: the height field is costly (most of
    // all on broken-off pieces), the wall's cut line needs no finer.
    const cols = geo.parameters?.widthSegments ?? (h[3] > 40 ? 112 : 48), rows = geo.parameters?.heightSegments ?? (h[3] > 40 ? 72 : 32);
    const S = 4, gc = Math.ceil(cols / S) + 1, gr = Math.ceil(rows / S) + 1, G = new Float32Array(gc * gr), rr = h[3] * 1.04;
    for (let b = 0; b < gr; b++) for (let a = 0; a < gc; a++) {
      const ix = Math.min(cols, a * S), iy = Math.min(rows, b * S), vi = iy * (cols + 1) + ix;
      const x = h[0] + P.getX(vi) * rr, y = h[1] + P.getY(vi) * rr, z = h[2] + P.getZ(vi) * rr, l = Math.hypot(x, y, z);
      G[b * gc + a] = E.height(x / l, y / l, z / l, 2);
    }
    const ground = i => { const ix = i % (cols + 1), iy = (i / (cols + 1)) | 0, fx = ix / S, fy = iy / S, a = Math.min(gc - 2, fx | 0), b = Math.min(gr - 2, fy | 0), tx = fx - a, ty = fy - b;
      return (G[b * gc + a] * (1 - tx) + G[b * gc + a + 1] * tx) * (1 - ty) + (G[(b + 1) * gc + a] * (1 - tx) + G[(b + 1) * gc + a + 1] * tx) * ty; };
    for (let i = 0; i < n; i++) {
      // Rough, blasted rock: relief pushed outward only, so the wall never
      // falls short of the cut in the surface or of the cavity used for collision.
      const ux = P.getX(i), uy = P.getY(i), uz = P.getZ(i);
      const nz = noise(ux * 2.1 + h[0] * .01, uy * 2.1, uz * 2.1, 31) * .6 + noise(ux * 5.3, uy * 5.3 + h[1] * .01, uz * 5.3, 32) * .3 + noise(ux * 13, uy * 13, uz * 13 + h[2] * .01, 33) * .12;
      // Up at the cut it keeps to the round exactly: bulging out there it came up beside the hole, as a strip standing on the ground.
      const bx = h[0] + ux * h[3], by = h[1] + uy * h[3], bz = h[2] + uz * h[3], under = Math.max(0, Math.min(1, (R + ground(i) - Math.hypot(bx, by, bz)) / (h[3] * .4)));
      const k = h[3] * (1 + .09 * Math.max(0, nz + .45) * under * under * (3 - 2 * under));
      P.setXYZ(i, ux * k, uy * k, uz * k);
      const x = h[0] + ux * k, y = h[1] + uy * k, z = h[2] + uz * k, l = Math.hypot(x, y, z);
      above[i] = l - R - ground(i);
      // Near the cut line the coarse grid is not good enough on a slope: the
      // wall stood out above the grass as a thin sliver past the rim.
      if (Math.abs(above[i]) < h[3] * .35) above[i] = l - R - E.height(x / l, y / l, z / l, 2);
      // The planet's own ground, cut open: soil and roots at the rim, then
      // bedrock in strata, glassy scorch where the blast was hottest.
      const depth = -above[i], band = Math.sin(l / strata + noise(x * .02, y * .02, z * .02, 41) * 2.5);
      c.copy(rock).lerp(rock2, .5 + .5 * band).multiplyScalar(.85 + .3 * (nz * .5 + .5));
      const top = Math.max(0, 1 - depth / Math.max(.8, h[3] * .14));
      c.lerp(soil, top);
      const burn = Math.max(0, -(ux * h[0] + uy * h[1] + uz * h[2]) / (Math.hypot(h[0], h[1], h[2]) || 1)) * Math.max(0, noise(x * .05, y * .05, z * .05, 43) + .4);
      c.lerp(scorch, Math.min(.8, burn * .9));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    // Inside another cavity (any of them, not only those near the camera).
    const inner = new Float32Array(n).fill(1), others = E.holes.filter(o => o !== h && Math.hypot(o[0] - h[0], o[1] - h[1], o[2] - h[2]) < o[3] + h[3] * 1.1);
    if (others.length) for (let i = 0; i < n; i++) {
      const x = h[0] + P.getX(i), y = h[1] + P.getY(i), z = h[2] + P.getZ(i);
      let m = 1; for (const o of others) { const e = Math.hypot(x - o[0], y - o[1], z - o[2]) - o[3] * .999; if (e < m) m = e; } inner[i] = m;
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    geo.setAttribute('inner', new THREE.BufferAttribute(inner, 1));
    geo.setAttribute('above', new THREE.BufferAttribute(above, 1));
    geo.setAttribute('heat', new THREE.BufferAttribute(new Float32Array(n).fill(heatOf(h)), 1));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  }
  clear() { for (const w of this.walls.values()) { this.group.remove(w.mesh); w.mesh.geometry.dispose(); } this.walls.clear(); for (const v of holeU.uHole.value) v.set(0, 0, 0, 0); }
  update(body, camPos) {
    const H = holeU.uHole.value;
    // Pieces of broken bodies are meshed as solids, their cavities included.
    // A body a splitting charge just cut through shows nothing of it: it is
    // about to be replaced by its pieces.
    const splitting = body?._splitT && performance.now() - body._splitT < 6000;
    if (!body?.terrain || !body.terrain.edits.holes.length || body.P?.cut?.grid || splitting) { if (body?.terrain?.solid || splitting) H[0].w = 0; if (body?.terrain) body.terrain.openNear = null; if (this.body || this.walls.size) { this.clear(); this.body = null; } return; }
    if (this.body !== body) { this.clear(); this.body = body; this.sorted = null; }
    const E = body.terrain.edits, q = body.spinQ;
    // Distances in the body frame (no allocation); world positions only for
    // the few kept. Caves put thousands of spheres in the list.
    const cb = camPos.clone().sub(body.pos).applyQuaternion(body.terrain.qi);
    const open = this.open ||= new WeakMap(), R = body.R;
    // Open: the ground surface passes through the sphere somewhere, not
    // only straight above its centre (a tunnel shot sideways into a cliff
    // has the cliff above it, and stayed drawn as solid wall).
    // Natural caves (thousands of spheres) keep the cheap test straight up.
    const cv = this._cv && this._cv.n === (E.caves?.length || 0) && this._cv.b === body ? this._cv.s : (this._cv = { b: body, n: E.caves?.length || 0, s: new Set(E.caves || []) }).s;
    const isOpen = h => { let v = open.get(h); if (!v || v.r !== h[3]) { const l = Math.hypot(h[0], h[1], h[2]) || 1; v = { r: h[3], o: cv.has(h) ? l + h[3] > R + E.height(h[0] / l, h[1] / l, h[2] / l, 2) - .5 : cutsSurface(h, R, E) }; open.set(h, v); } return v.o; };
    // The sorted order is redone only after 4 m of travel or an edit.
    const C = this.sorted;
    if (!C || C.stamp !== E.stamp || C.n !== E.holes.length || C.at.distanceTo(cb) > 4) {
      const all = [];
      for (const h of E.holes) { const d = Math.max(0, Math.hypot(h[0] - cb.x, h[1] - cb.y, h[2] - cb.z) - h[3]); if (d < Math.max(30000, h[3] * 40)) all.push({ h, d }); }
      all.sort((a, b) => a.d - b.d);
      this.sorted = { stamp: E.stamp, n: E.holes.length, at: cb.clone(), near: all.slice(0, MAXWALLS), surf: all.filter(o => o.d < 3000 && isOpen(o.h)) }; this.sorted.surfH = this.sorted.surf.map(o => o.h);
      // Blast cavities that reach open air through other cavities (a second
      // blast in a crater's floor) are seen from outside too. Caves are not.
      const lit = this.sorted.lit = new Set(), D = E.dug, q = D.filter(isOpen);
      for (const h of q) lit.add(h);
      while (q.length) { const h = q.pop(); for (const n of D) if (!lit.has(n) && Math.hypot(n[0] - h[0], n[1] - h[1], n[2] - h[2]) < n[3] + h[3]) { lit.add(n); q.push(n); } }
    }
    const list = this.sorted.near.map(o => ({ h: o.h, d: o.d })), surf = this.sorted.surf.slice(0, NHOLE).map(o => ({ h: o.h, d: o.d }));
    // The terrain only needs cavities that break its surface (and nearby):
    // with none, it runs its faster variant without the cavity test.
    const toW = o => o.w ||= V(o.h[0], o.h[1], o.h[2]).applyQuaternion(q).add(body.pos).sub(camPos);
    for (const o of list) toW(o); for (let i = 0; i < NHOLE && i < surf.length; i++) toW(surf[i]);
    body.terrain.openNear = this.sorted.surfH;
    for (let i = 0; i < NHOLE; i++) { const o = surf[i]; if (o) H[i].set(o.w.x, o.w.y, o.w.z, o.h[3]); else H[i].set(0, 0, 0, 0); }
    const keep = new Set(list.map(o => o.h));
    for (const [h, w] of this.walls) if (!keep.has(h)) { this.group.remove(w.mesh); w.mesh.geometry.dispose(); this.walls.delete(h); }
    const ch = E.changed; let built = 0; const t0 = performance.now();
    const camIn = E.holeDist(cb.x, cb.y, cb.z) < 2;
    for (const o of list) {
      let w = this.walls.get(o.h);
      const vis = isOpen(o.h) || this.sorted.lit.has(o.h) || (camIn && o.d < 150);
      if (!w && !vis) continue;
      const stale = w && w.stamp !== E.stamp && (w.r !== o.h[3] || (ch && Math.hypot(ch[0] - o.h[0], ch[1] - o.h[1], ch[2] - o.h[2]) < ch[3] + o.h[3]));
      // One wall built per frame: a stale one stays up until its turn.
      if ((!w || stale) && (built === 0 || performance.now() - t0 < 4)) {
        built++;
        if (w) { this.group.remove(w.mesh); w.mesh.geometry.dispose(); }
        const self = { value: new THREE.Vector4() };
        const bury = { value: isOpen(o.h) ? (E.caveSet?.has(o.h) ? .75 : 0) : this.sorted.lit.has(o.h) ? 0 : 1 }, mesh = new THREE.Mesh(this.build(body, o.h), wallMaterial(this.env, self, bury));
        w = { mesh, self, stamp: E.stamp, r: o.h[3] };
        this.walls.set(o.h, w); this.group.add(mesh);
      } else if (!w) continue; else if (!stale) w.stamp = E.stamp;
      // Buried walls only matter seen from inside: from the surface only the
      // walls of openings can show.
      w.mesh.visible = vis;
      w.mesh.position.copy(o.w);
      w.mesh.quaternion.copy(q);
      w.self.value.set(o.w.x, o.w.y, o.w.z, o.h[3]);
    }
  }
}
