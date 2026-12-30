// The ore one sees: veins that stand out of the ground, loose pieces, and a glint on each. All instanced, in the
// turning frame of the world, round a point near the player.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rock, surf } from '../flora.js';
import { depthOf, shared } from '../core.js';
import { lodesNear, NEAR } from './ores.js';
import { GOODS } from './goods.js';
const V = (...a) => new T.Vector3(...a), MOST = 500, UP = V(0, 1, 0), m4 = new T.Matrix4(), q = new T.Quaternion(), q2 = new T.Quaternion(), s = V(), v = V(), c = new T.Color();
const plain = g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); g.computeVertexNormals(); return g; };
function cluster(n, seed, spread, tall) {
  const l = []; for (let i = 0; i < n; i++) { const a = i * 2.4 + seed, r = spread * Math.sqrt((i + .3) / n), h = tall * (1 - .45 * i / n), g = new T.CylinderGeometry(.05, .17, 1, 6, 1); g.translate(0, .42, 0); g.scale(1 + (i % 3) * .25, h, 1 + ((i + 1) % 3) * .25); g.rotateY(i * 1.7); g.rotateZ(-Math.cos(a) * r * 1.1); g.rotateX(Math.sin(a) * r * 1.1); g.translate(Math.cos(a) * r * .6, .12, Math.sin(a) * r * .6); l.push(plain(g)); }
  return mergeGeometries(l); }
export class Lodes {
  // left(lode): how much is still in it.
  constructor(scene, env, left) {
    this.left = left; this.g = new T.Group(); scene.add(this.g); this.list = []; this.b = null; this.at = V(); this.ver = 0;
    const mesh = (g, m) => { const e = new T.InstancedMesh(g, m, MOST); e.frustumCulled = false; e.count = 0; e.setColorAt(0, c.set('#fff')); this.g.add(e); return e; };
    this.base = mesh(rock(77, 2, 1), surf({ rock: 1, color: '#fff', rough: .95, c2: new T.Color(.6, .55, .5), fq: .4 }, env));
    this.ore = mesh(cluster(9, 1, .75, 1.15), surf({ color: '#fff', rough: .28, metal: .45, flat: 1 }, env)); this.bits = mesh(cluster(4, 3, .7, .8), surf({ color: '#fff', rough: .32, metal: .4, flat: 1 }, env));
    const G = this.pts = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(new Float32Array(MOST * 3), 3)); G.setAttribute('color', new T.BufferAttribute(new Float32Array(MOST * 3), 3)); G.setDrawRange(0, 0);
    const N = 32, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = (x + .5) / N * 2 - 1, b = (y + .5) / N * 2 - 1, r = Math.hypot(a, b), w = Math.max(0, 1 - r) ** 2, star = Math.max(0, 1 - Math.abs(a) * 9) * Math.max(0, 1 - Math.abs(b)) + Math.max(0, 1 - Math.abs(b) * 9) * Math.max(0, 1 - Math.abs(a)); const i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.min(255, 255 * (w * .5 + star * .8)); }
    const map = new T.DataTexture(d, N, N); map.needsUpdate = true; map.magFilter = map.minFilter = T.LinearFilter;
    this.spark = new T.Points(G, new T.ShaderMaterial({ uniforms: { map: { value: map }, uT: { value: 0 }, uPx: { value: 1 }, uNearD: shared.uNearD }, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      // Small and near by large, never less than a few pixels; each twinkles in its own time.
      vertexShader: `uniform float uT,uPx,uNearD;varying vec3 vC;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float d=length(m.xyz),k=.45+.55*pow(.5+.5*sin(uT*2.1+position.x*3.7+position.z*2.3),3.);vC=color*k*1.8*smoothstep(170.,120.,d);gl_Position=projectionMatrix*m;gl_Position.z=(2.*${depthOf('gl_Position.w')}-1.)*gl_Position.w;gl_PointSize=uPx*clamp(260./d,9.,30.);}`,
      fragmentShader: `uniform sampler2D map;varying vec3 vC;void main(){gl_FragColor=vec4(vC*texture2D(map,gl_PointCoord).a,1.);}` })); this.spark.frustumCulled = false; this.spark.renderOrder = 12; this.g.add(this.spark); this.g.visible = false;
  }
  clear() { this.list = []; this.b = null; this.g.visible = false; }
  // p: where one is, in the frame of world b (m); cam: the eye there. deep: glints show through the ground.
  step(b, p, cam, qb, eye, deep) {
    if (!b?.terrain || p.length() > b.R + Math.max(0, b.hMax || 0) + 900) { this.g.visible = false; return; }
    if (this.b !== b || this.at.distanceTo(p) > 45 || b.changes?.cuts?.length !== this.cuts) this.fill(b, p); else if (this.old !== this.ver) this.draw();
    this.g.visible = true; this.g.quaternion.copy(qb); this.g.position.copy(this.at).applyQuaternion(qb).add(b.pos).sub(eye); this.spark.material.depthTest = !deep; this.spark.material.uniforms.uT.value = performance.now() / 1000 % 1000; }
  fill(b, p) {
    this.b = b; this.at.copy(p); this.cuts = b.changes?.cuts?.length; const u = p.clone().normalize(), wet = b.P.sea && !b.frozen; this.list = [];
    for (const o of lodesNear(b, u.toArray(), NEAR)) { const [x, y, z] = o.d, h = b.terrain.hf(x, y, z, 2); if (wet && h < .3) continue; const d = V(x, y, z); this.list.push({ ...o, d, p: d.clone().multiplyScalar(b.R + h) }); if (this.list.length >= MOST) break; }
    this.draw(); }
  draw() {
    this.old = this.ver; let n = 0, k = 0, j = 0; const pal = this.b.pal?.[3] || { x: .3, y: .28, z: .26 }, P = this.pts.attributes.position, C = this.pts.attributes.color;
    for (const o of this.list) { const left = this.left(o); o.left = left; if (!left) continue; const f = o.loose ? 1 : .55 + .45 * left / o.n; q.setFromUnitVectors(UP, o.d).multiply(q2.setFromAxisAngle(UP, o.turn)); v.copy(o.p).sub(this.at); c.set(GOODS[o.g].c).multiplyScalar(1.35);
      if (o.loose) { m4.compose(v, q, s.setScalar(o.size * 1.15)); this.bits.setMatrixAt(k, m4); this.bits.setColorAt(k++, c); }
      else { m4.compose(v, q, s.set(o.size * .95, o.size * .55, o.size * .95)); this.base.setMatrixAt(n, m4); this.ore.setColorAt(n, c); m4.compose(v.addScaledVector(o.d, o.size * .12), q, s.set(o.size, o.size * f, o.size)); this.ore.setMatrixAt(n, m4); this.base.setColorAt(n++, c.setRGB(pal.x ?? pal.r, pal.y ?? pal.g, pal.z ?? pal.b).multiplyScalar(1.1)); c.set(GOODS[o.g].c); }
      v.copy(o.p).sub(this.at).addScaledVector(o.d, o.size * (o.loose ? .7 : 1.25)); P.setXYZ(j, v.x, v.y, v.z); C.setXYZ(j++, c.r * .8 + .15, c.g * .8 + .15, c.b * .8 + .15); }
    this.base.count = this.ore.count = n; this.bits.count = k; this.pts.setDrawRange(0, j); P.needsUpdate = C.needsUpdate = true; for (const e of [this.base, this.ore, this.bits]) { e.instanceMatrix.needsUpdate = true; if (e.instanceColor) e.instanceColor.needsUpdate = true; } }
  // The loose piece nearest to p within reach.
  loose(p, reach) { let best = null, d = reach; for (const o of this.list) if (o.loose && o.left && o.p.distanceTo(p) < d) { d = o.p.distanceTo(p); best = o; } return best; }
  // The vein a line from `from` along dir meets first within l metres: { o, t, p }
  hit(from, dir, l) { let best = null; for (const o of this.list) { if (o.loose || !o.left) continue; const m = v.copy(o.p).addScaledVector(o.d, o.size * .45).sub(from), t = m.dot(dir), r = o.size * .95; if (t < 0 || t > l + r) continue; const off = m.lengthSq() - t * t; if (off > r * r) continue; const at = Math.max(.1, t - Math.sqrt(r * r - off) * .7); if (!best || at < best.t) best = { o, t: at }; } if (best) best.p = from.clone().addScaledVector(dir, best.t); return best; }
}
