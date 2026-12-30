// Things that move aboard (rotors, levers, robots, all that is loose) in the
// same materials as the rooms (surface.js). The rooms' light is baked into
// their corners; here it is taken from the lamps around where the thing is
// now, once for the whole of it.
import * as THREE from 'three';
import { edges, materialOf, join } from './surface.js';
import { roomAt } from './plan.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const moving = new THREE.ShaderMaterial();
let st = null; const inv = new THREE.Matrix4(), d = V(), at = V();
export function setupMoving(station, vertex, fragment) {
  st = station; const own = { uEye: { value: V() }, uSunD: { value: V(0, 1, 0) }, uAt: { value: new THREE.Matrix4() }, uA: { value: V() }, uB: { value: V() }, uL: { value: V() } };
  Object.assign(moving, { uniforms: { ...station.u, ...own }, vertexShader: vertex, fragmentShader: fragment, defines: { MOVING: 1 } }); if (station.rich) join(moving);
}
// Light at p: a from all around, b from the side of l (longer: more from one side).
export function lightAt(lamps, p, out) {
  out.a.set(.055, .06, .07); out.b.set(0, 0, 0); out.l.set(0, 0, 0);
  for (const { p: q, c, k, r } of lamps) { d.copy(q).sub(p); const s = d.length(), far = r * 1.7; if (s > far) continue; const f = k * (1 - (s / far) ** 2) ** 2 / (1 + (s / r) ** 2 * 2.2); out.a.addScaledVector(V(c.r, c.g, c.b), f * .2); out.b.addScaledVector(V(c.r, c.g, c.b), f * .82); out.l.addScaledVector(d, f / (s || 1)); }
  if (out.l.length() > 1) out.l.normalize(); return out;
}
export class Moving extends THREE.Mesh {
  constructor(geometry) { super(geometry, moving); }
  onBeforeRender() { if (!st?.lamps) return; const u = moving.uniforms; if (st.mood && this.light) st.mood(roomAt(this.light.p)?.id); const M = u.uAt.value.copy(st.group.matrixWorld).invert().multiply(this.matrixWorld); at.setFromMatrixPosition(M);
    if (!this.light || this.light.p.distanceToSquared(at) > .06) this.light ||= { p: V(), a: V(), b: V(), l: V() }, st.shine.at(roomAt(at)?.id, at, this.light) || lightAt(st.lamps, at, this.light), this.light.p.copy(at);
    inv.copy(M).invert(); u.uEye.value.copy(st.u.uEye.value).applyMatrix4(inv); const n = this.light.l.length(); u.uL.value.copy(this.light.l).transformDirection(inv).multiplyScalar(n); u.uSunD.value.copy(st.u.uSunD.value).transformDirection(inv);
    u.uA.value.copy(this.light.a); u.uB.value.copy(this.light.b); moving.uniformsNeedUpdate = true; }
}
// bin: the triangles as the builders leave them (kit.js Bin).
export function movingMesh(bin) {
  const g = new THREE.BufferGeometry(), n = bin.p.length / 3, set = (name, a, s) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, s)), k = bin.k.length ? Float32Array.from(bin.k) : new Float32Array(n * 4);
  for (let i = 0; i < n; i++) if (!k[i * 4 + 1] && !k[i * 4]) k[i * 4 + 1] = materialOf(bin.c[i * 3], bin.c[i * 3 + 1], bin.c[i * 3 + 2]);
  set('position', bin.p, 3); set('normal', bin.n, 3); set('col', Float32Array.from(bin.c, Math.sqrt), 3); set('kind', k, 4);
  if (st?.rich) { const it = edges(bin.p, bin.n); let r; do r = it.next(); while (!r.done); set('edge', r.value, 3); }
  return new Moving(g);
}
