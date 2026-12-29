// Works out where the ship's guns may point (src/station/hull/gun-mask.js)
// from the triangles of the hull. node studio/gun-mask.mjs writes the file.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Matrix4, Vector3 } from 'three';
import { buildShip } from '../src/station/hull.js';
import { NYAW, STEP, LOW, NPITCH, pack } from '../src/station/hull/gun-mask.js';

const OWN = 5.2;     // nearer to the trunnion than this: the mount itself
const BARREL = 11.2; // as far as the barrels reach
const WIDE = 1.9, SHOT = 1.6; // half the width of the pair of barrels, of the pair of shots
const GUNS = /Azimuth|Trunnions|Recoil/, SKIP = /Bifacial|Cabin lights/;

// Every triangle of the ship in station metres: fn(ax,ay,az, bx,.., cx,..).
export function triangles(ship, fn) {
  const plan = ship.body.children.find(o => o.children.some(m => m.name === 'Primary structure')), inv = new Matrix4(), M = new Matrix4(), I = new Matrix4(), v = [new Vector3(), new Vector3(), new Vector3()];
  ship.group.updateMatrixWorld(true); inv.copy(plan.matrixWorld).invert();
  ship.body.traverse(m => { if (!m.isMesh || m.userData.solid || m.parent.userData.solid || GUNS.test(m.name) || SKIP.test(m.name) || m.material.isShaderMaterial) return;
    const p = m.geometry.attributes.position, ix = m.geometry.index, n = m.geometry.userData.fine ?? ix?.count ?? p.count;
    for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) { M.multiplyMatrices(inv, m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(k, I); M.multiply(I); }
      for (let i = 0; i < n; i += 3) { for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(M); fn(v[0], v[1], v[2]); } } });
}
// The ship with its legs in, then out: both count.
export function bothPoses(ship, fn) { for (const state of ['fly', 'landed']) { for (let i = 0; i < 200; i++) ship.animate(.05, { acc: new Vector3(), g: -1, state }); fn(state); } }

export function masks() {
  const ship = buildShip(), out = ship.turrets.map(() => new Uint8Array(NYAW * NPITCH)), T = ship.turrets.map(t => ({ inv: t.base.clone().invert(), at: new Vector3().setFromMatrixPosition(t.base) })), q = new Vector3();
  const stamp = (m, p, d) => { const yaw = Math.atan2(p.x, p.z), pitch = Math.asin(Math.max(-1, Math.min(1, p.y / d))), near = d < BARREL, r = Math.asin(Math.min(1, (near ? WIDE : SHOT) / d)) + STEP * .72, a = near ? 2 : 1;
    const j0 = Math.max(0, Math.ceil((pitch - r - LOW) / STEP)), j1 = Math.min(NPITCH - 1, Math.floor((pitch + r - LOW) / STEP));
    for (let j = j0; j <= j1; j++) { const e = LOW + j * STEP, c = (Math.cos(r) - Math.sin(e) * Math.sin(pitch)) / Math.max(1e-6, Math.cos(e) * Math.cos(pitch)); if (c > 1) continue; const w = c < -1 ? Math.PI : Math.acos(c), i0 = Math.ceil((yaw - w) / STEP), i1 = Math.min(i0 + NYAW - 1, Math.floor((yaw + w) / STEP));
      for (let i = i0; i <= i1; i++) { const k = ((i % NYAW) + NYAW) % NYAW + NYAW * j; if (m[k] < a) m[k] = a; } } };
  T.forEach((t, i) => T.forEach((o, k) => { if (i === k) return; q.copy(o.at).applyMatrix4(t.inv); for (let a = 0; a < 40; a++) { const u = new Vector3(Math.sin(a * 2.4) * Math.sqrt(1 - ((a + .5) / 20 - 1) ** 2), (a + .5) / 20 - 1, Math.cos(a * 2.4) * Math.sqrt(1 - ((a + .5) / 20 - 1) ** 2)).multiplyScalar(4.2).add(q); stamp(out[i], u, u.length()); } }));
  const A = new Vector3(), B = new Vector3(), C = new Vector3();
  const split = (m, a, b, c, deep) => { const d = Math.min(a.length(), b.length(), c.length()), ab = a.distanceTo(b), bc = b.distanceTo(c), ca = c.distanceTo(a), l = Math.max(ab, bc, ca), fine = Math.max(.5, d * .035);
    if (l > fine && deep < 9) { const [p, r, s] = l === ab ? [a, b, c] : l === bc ? [b, c, a] : [c, a, b], h = p.clone().add(r).multiplyScalar(.5); split(m, p, h, s, deep + 1); split(m, h, r, s, deep + 1); return; }
    for (const p of [a, b, c]) { const e = p.length(); if (e > OWN) stamp(m, p, e); } };
  bothPoses(ship, () => triangles(ship, (a, b, c) => T.forEach((t, i) => { A.copy(a).applyMatrix4(t.inv); B.copy(b).applyMatrix4(t.inv); C.copy(c).applyMatrix4(t.inv);
    // All of it far below the lowest pitch: nothing to see.
    const far = Math.min(A.length(), B.length(), C.length()); if (Math.max(A.y, B.y, C.y) + 2 < Math.sin(LOW - .1) * far && far > 14) return; split(out[i], A, B, C, 0); })));
  // Pockets the barrels could only get into through the hull are closed.
  for (const m of out) { const seen = new Uint8Array(m.length), k0 = Math.round(-LOW / STEP) * NYAW, go = [k0]; seen[k0] = 1; while (go.length) { const k = go.pop(), i = k % NYAW, j = (k - i) / NYAW; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const J = j + dj, K = (i + di + NYAW) % NYAW + NYAW * J; if (J >= 0 && J < NPITCH && !seen[K] && m[K] < 2) { seen[K] = 1; go.push(K); } } } for (let k = 0; k < m.length; k++) if (!seen[k]) m[k] = 2; }
  return out;
}
const file = fileURLToPath(new URL('../src/station/hull/gun-mask.js', import.meta.url));
if (process.argv[1] === fileURLToPath(import.meta.url)) { const m = masks(), s = readFileSync(file, 'utf8').replace(/export const PACKED=\[[^\]]*\];/, `export const PACKED=[\n  ${m.map(x => `'${pack(x)}'`).join(',\n  ')}];`); writeFileSync(file, s);
  m.forEach((x, i) => { const n = [0, 0, 0]; for (const c of x) n[c]++; console.log(`turret ${i}: free ${n[0]}, held ${n[1]}, barrels ${n[2]}`); for (let j = NPITCH - 1; j >= 0; j -= 2) console.log(String(Math.round((LOW + j * STEP) * 57.3)).padStart(4), [...x.subarray(j * NYAW, (j + 1) * NYAW)].filter((_, k) => k % 2 === 0).map(c => '.-#'[c]).join('')); }); }
