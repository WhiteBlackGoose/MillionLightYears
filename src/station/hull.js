// Placeholder: the bare skin.
import * as THREE from 'three';
import { VOLS, SKIN, SCALE } from './plan.js';
import { skin } from './walls.js';
export function buildShip() {
  const g = new THREE.Group(), P = [], N = [];
  for (const v of VOLS) skin(v, SKIN, false, (a, b, c) => { for (const q of [a, b, c]) { P.push(q.p.x, q.p.z, -q.p.y); N.push(q.n.x, q.n.z, -q.n.y); } }, { grow: .13 });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3).applyMatrix4(new THREE.Matrix4().makeScale(1 / SCALE, 1 / SCALE, 1 / SCALE))); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.add(new THREE.Mesh(G, new THREE.MeshStandardMaterial({ color: '#c8ccd2', roughness: .5, metalness: .4 }))); g.scale.setScalar(SCALE);
  return { group: g, animate() {}, setInside() {} };
}
