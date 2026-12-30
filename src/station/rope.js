// The safety line as one sees it: a thin tube along the points of the chain (spacewalk.js).
import * as THREE from 'three';
const SIDES = 6, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Rope {
  constructor(rows) { const idx = []; for (let i = 0; i < rows - 1; i++) for (let j = 0; j < SIDES; j++) { const k = i * SIDES + j, l = i * SIDES + (j + 1) % SIDES; idx.push(k, l, k + SIDES, l, l + SIDES, k + SIDES); }
    const L = new THREE.BufferGeometry(); L.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rows * SIDES * 3), 3)); L.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(rows * SIDES * 3), 3)); L.setIndex(idx);
    this.mesh = new THREE.Mesh(L, new THREE.MeshStandardMaterial({ color: 0xff8a2a, roughness: .6, emissive: 0x7a2c00, emissiveIntensity: .7 })); this.mesh.frustumCulled = false; this.mesh.visible = false; }
  draw(p) { const m = this.mesh; m.visible = !!p; if (!p) return; const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, t = V(), u = V(1, .3, .2), w = V();
    for (let i = 0; i < p.length; i++) { t.copy(p[Math.min(p.length - 1, i + 1)]).sub(p[Math.max(0, i - 1)]); if (t.lengthSq() < 1e-8) t.set(0, 0, 1); t.normalize(); u.addScaledVector(t, -u.dot(t)); if (u.lengthSq() < 1e-4) u.set(t.y, -t.x, .1).addScaledVector(t, -.1 * t.z); u.normalize(); w.crossVectors(t, u);
      for (let j = 0; j < SIDES; j++) { const a = j / SIDES * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k = i * SIDES + j, x = u.x * c + w.x * s, y = u.y * c + w.y * s, z = u.z * c + w.z * s; N.setXYZ(k, x, y, z); P.setXYZ(k, p[i].x + x * .024, p[i].y + y * .024, p[i].z + z * .024); } }
    P.needsUpdate = N.needsUpdate = true; }
}
