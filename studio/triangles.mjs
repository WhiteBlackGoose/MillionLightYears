// The ship's own triangles, for tests of what stands in whose way.
import { Matrix4, Vector3 } from 'three';
const SKIP = /Bifacial|Cabin lights/;
// Every triangle of the ship in station metres: fn(ax,ay,az, bx,.., cx,..).
export function triangles(ship, fn) {
  const plan = ship.body.children.find(o => o.children.some(m => m.name === 'Primary structure')), inv = new Matrix4(), M = new Matrix4(), I = new Matrix4(), v = [new Vector3(), new Vector3(), new Vector3()];
  ship.group.updateMatrixWorld(true); inv.copy(plan.matrixWorld).invert();
  ship.body.traverse(m => { if (!m.isMesh || m.userData.docked || m.userData.solid || m.parent.userData.solid || SKIP.test(m.name) || m.material.isShaderMaterial) return;
    const p = m.geometry.attributes.position, ix = m.geometry.index, n = m.geometry.userData.fine ?? ix?.count ?? p.count;
    for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) { M.multiplyMatrices(inv, m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(k, I); M.multiply(I); }
      for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(M); fn(v[0], v[1], v[2]); } } });
}
// The ship with its legs in, then out: both count.
export function bothPoses(ship, fn) { for (const state of ['fly', 'landed']) { for (let i = 0; i < 200; i++) ship.animate(.05, { acc: new Vector3(), g: -1, state }); fn(state); } }

