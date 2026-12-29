// Placeholder: the bare skin.
import * as THREE from 'three';
import { VOLS, SKIN, SCALE } from './plan.js';
import { skin } from './walls.js';
const k = 13 / SCALE; export const LIFT = { zd: 44 / SCALE, door: 12.6 / SCALE, pad: { x: .34 * k, y: .16 * k, out: 1.24 * k }, y: -(12.6 / SCALE + 1.08 * k), r: .105 * k, seg: 6, cap: .2 * k, cr: .084 * k, plinth: .1575 * k, ramp: .3 * k, house: { x: .17 * k, y: .13 * k, h: .24 * k, door: .085 * k } };
export function buildShip() {
  const g = new THREE.Group(), P = [], N = [];
  for (const v of VOLS) skin(v, SKIN, false, (a, b, c) => { for (const q of [a, b, c]) { P.push(q.p.x, q.p.z, -q.p.y); N.push(q.n.x, q.n.z, -q.n.y); } }, { grow: .13 });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3).applyMatrix4(new THREE.Matrix4().makeScale(1 / SCALE, 1 / SCALE, 1 / SCALE))); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.add(new THREE.Mesh(G, new THREE.MeshStandardMaterial({ color: '#c8ccd2', roughness: .5, metalness: .4 }))); g.scale.setScalar(SCALE);
  return { group: g, body: g, tips: [new THREE.Vector3(), new THREE.Vector3()], glow: { value: new THREE.Vector3(1, .7, .4) }, thrust: { value: 0 }, legCount: 0, legs: [], setLift() {}, kick() {}, setArray() {}, arrays: () => Array.from({ length: 6 }, () => ({ on: true, out: 1, exposure: .5, area: 800 })), animate() {}, setInside() {} };
}
