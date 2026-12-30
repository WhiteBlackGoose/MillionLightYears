// Where the guns once stood: four decks from which the ship's own drones start.
// Each holds a large one and three small ones.
import * as T from 'three';
import { polar, VOLS } from '../plan.js';
import { buildDrone } from '../../drone-models.js';
import { placeOf } from '../../bays.js';
import { V, both, deg, W, P, S, D, K, O, G, C, I, TILE, METAL, LAMP } from './yard.js';
// Places on a deck, seen from above: x across, z outward.
export const PADS = { small: [[.95, -1], [2.3, .95], [2.85, -1]], large: [[-1.75, 0]] };
export function droneDecks(plan, b) {
  const kinds = { small: [], large: [] }, decks = [];
  for (let i = 0; i < 4; i++) {
    const a = deg * (45 + 90 * i), top = !(i % 2), s = top ? 1 : -1, ball = VOLS.find(v => v.id === 'turret' + i);
    // The upper decks are set back to clear the inclined observation glass.
    const bearing = polar(a, top ? 17.68 : 19.5, ball.p.y + (top ? 6.85 : -5.72)), base = new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeRotationZ(top ? 0 : Math.PI)).setPosition(bearing), f = b.at(bearing, base.clone());
    if (top) { f.cyl(D, -2.94, .69, 1.37, 1.75, 16); f.rod(S, V(0, -4.22, -4.26), V(0, -2.87, -1.69), .76, .73, 12); f.cyl(O, -3.11, .31, 1.92, 1.92, 16); }
    else { f.cyl(P, -3.09, 1.22, 3.31, 2.42, 20, TILE); f.cyl(O, -3.3, .28, 3.11, 3.11, 20); }
    f.cyl(K, -2.47, .45, 2.28, 2.28, 20);
    const blister = b.at(ball.p, a); if (top) { blister.cyl(S, -2.44, .62, 2.79, 3.33, 18); blister.cyl(D, -2.93, .44, 1.65, 2.67, 18); blister.cyl(I, -3.21, .16, 1.22, 1.22, 16, LAMP); }
    const root = b.rad(a, 11.89, 97.7);
    for (const d of both) { root.plate(d === s ? W : D, 0, 2.48 * d, 0, 5.51, 1.08, 7.71, .32, TILE); root.box(O, 0, 2.77 * d, .39, 5.67, .42, 1.01); root.box(K, 2.39 * d, 0, .26, .61, 4.28, 5.98); for (let j = 0; j < 4; j++) root.box(P, 2.75 * d, 0, j * 1.41 - 1.82, .33, 3.48, .78); }
    // The deck: a plate with cut corners, ribs beneath, a coaming with lights, a catapult rail down the middle.
    f.cyl(D, -2.2, .34, 2.5, 4.1, 8); f.plate(P, 0, -1.86, 0, 8.9, .3, 6.6, 1.5, TILE, .12); f.plate(K, 0, -1.68, 0, 8.1, .08, 5.9, 1.3);
    for (const d of both) { f.box(S, d * 4.36, -1.6, 0, .16, .3, 3.5, METAL); f.box(O, d * 3.3, -1.62, 3.12, 1.6, .06, .16); for (let j = 0; j < 6; j++) f.box(I, d * 4.36, -1.42, -1.5 + j * .6, .1, .07, .16, LAMP); f.rod(S, V(d * 2.1, -2.2, 0), V(d * 4, -1.95, 0), .16, .16, 8); f.box(G, d * .42, -1.6, .6, .1, .1, 5.2, METAL); }
    for (let j = 0; j < 7; j++) f.box(I, 0, -1.625, -1.5 + j * .74, .2, .03, .3, LAMP); f.box(O, 0, -1.6, -2.75, 2.6, .34, .3); f.box(D, 0, -1.4, -3, 3.4, .7, .24);
    for (const kind of ['small', 'large']) { for (const [x, z] of PADS[kind]) { const r = kind === 'small' ? .62 : 1.62; f.at(V(x, 0, z)).turn(C, [[-1.63, r], [-1.6, r + .07], [-1.57, r + .07], [-1.55, r]], 24, METAL); f.at(V(x, 0, z)).cyl(G, -1.6, .1, .2, .14, 12, METAL); }
    const lift = kind === 'small' ? .19 : .62, places = PADS[kind].map(([x, z]) => base.clone().multiply(new T.Matrix4().makeTranslation(x, -1.55 + lift, z)).multiply(new T.Matrix4().makeRotationY(Math.PI)));
    kinds[kind].push({ i, places }); }
    decks[i] = { start: V(0, 1.6, 4.4).applyMatrix4(base), out: V(0, 0, 1).transformDirection(base), up: V(0, 1, 0).transformDirection(base) };
  }
  // The drones themselves: every part of the model once, for all places.
  const crowd = new T.Group(); crowd.name = 'Drones on deck'; plan.add(crowd); const sets = {}, none = new T.Matrix4().makeScale(0, 0, 0), m = new T.Matrix4(), one = new T.Matrix4();
  for (const kind of ['small', 'large']) { const { root } = buildDrone(kind); root.updateMatrixWorld(true); const per = kinds[kind].flatMap(d => d.places.map((at, n) => ({ i: d.i, n, at }))), parts = [];
    root.traverse(o => { if (!o.isMesh) return; const k = o.isInstancedMesh ? o.count : 1, mesh = new T.InstancedMesh(o.geometry, o.material, k * per.length), own = Array.from({ length: k }, (_, j) => { const t = o.matrixWorld.clone(); if (o.isInstancedMesh) { o.getMatrixAt(j, one); t.multiply(one); } return t; }); mesh.name = 'Docked ' + kind; mesh.boundingSphere = new T.Sphere(V(0, 97, 0), 40); mesh.userData.docked = true; crowd.add(mesh); parts.push({ mesh, own }); }); sets[kind] = { per, parts }; }
  function show(n) { for (const [kind, { per, parts }] of Object.entries(sets)) for (const { mesh, own } of parts) { per.forEach((p, a) => own.forEach((t, j) => mesh.setMatrixAt(a * own.length + j, p.n < n[placeOf(p.i, kind)] ? m.multiplyMatrices(p.at, t) : none))); mesh.instanceMatrix.needsUpdate = true; } }
  show([3, 1, 3, 1, 3, 1, 3, 1]); return { decks, show, crowd };
}
