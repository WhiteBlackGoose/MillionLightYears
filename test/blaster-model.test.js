import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Matrix4, Vector3 } from 'three';
import { makeBlaster } from '../src/blaster.js';

// Measure the actual petal vertices. Transforming the corners of a box
// around an iris leaf would overestimate its reach as it swings open.
function bounds(group) {
  const box = new Box3(), point = new Vector3(), matrix = new Matrix4();
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isMesh) return;
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < (mesh.count ?? 1); i++) {
      matrix.identity();
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i, matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (let j = 0; j < positions.count; j++) {
        box.expandByPoint(point.fromBufferAttribute(positions, j).applyMatrix4(matrix));
      }
    }
  });
  return box;
}

for (const kind of ['pistol', 'blast']) {
  const heavy = kind === 'blast';
  test(`${kind} keeps the original hand contacts, muzzle travel and clearance`, () => {
    const { group, grip, muzzle, update } = makeBlaster(kind);
    assert.equal(group.name, kind);
    assert.deepEqual(grip.toArray(), heavy ? [-.028, -.012, -.175] : [-.054, -.031, -.018]);
    for (const [draw, kick, charge] of [[0, 0, 1], [1, 0, 0], [1, 0, 1], [1, 1, 1]]) {
      update(0, { draw, kick, charge });
      const travel = .03 * kick + .012 * (1 - draw);
      const z = (heavy ? -.394 : -.259) + travel;
      assert.deepEqual(muzzle.toArray(), [0, heavy ? .104 : .081, z]);
      const width = heavy ? (draw && charge ? .0792335 : .067) : .0355;
      const { min, max } = bounds(group);
      assert.ok(min.distanceTo(new Vector3(-width, -.09118135, z)) < 1e-6);
      assert.ok(max.distanceTo(new Vector3(width, heavy ? .1965 : .126, heavy ? .22678462 : .08 + travel)) < 1e-6);
    }
  });

  test(`${kind} batches the charge displays and stays within the rendering budget`, () => {
    const { group, update } = makeBlaster(kind);
    let triangles = 0, calls = 0, display;
    group.traverse(mesh => {
      assert.ok(!mesh.isLight);
      if (!mesh.isMesh) return;
      const g = mesh.geometry;
      calls += Array.isArray(mesh.material) ? g.groups.length : 1;
      triangles += (g.index ?? g.attributes.position).count / 3 * (mesh.count ?? 1);
      if (mesh.material.name === 'charge') display = g;
    });
    assert.ok(triangles <= 40000, String(triangles));
    assert.ok(calls <= 8, String(calls));
    for (const charge of [1, .5, 0]) {
      update(0, { charge, heat: 1 - charge });
      assert.equal(display.drawRange.count, charge * display.attributes.position.count);
    }
  });
}
