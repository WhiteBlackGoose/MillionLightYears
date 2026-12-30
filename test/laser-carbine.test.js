import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Matrix4, Vector3 } from 'three';
import { makeLaser } from '../src/laser-carbine.js';
import { makePulse } from '../src/pulse-rifle.js';

// Include the actual tips of rotating instances, not the corners of
// their bounding boxes. Hidden muzzle effects don't count towards size.
function bounds(group) {
  const box = new Box3(), point = new Vector3(), matrix = new Matrix4();
  group.updateWorldMatrix(true, true);
  group.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.attributes.position;
    for (let i = 0; i < mesh.count; i++) {
      matrix.identity();
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i, matrix);
      matrix.premultiply(mesh.matrixWorld);
      for (let j = 0; j < pos.count; j++) {
        box.expandByPoint(point.fromBufferAttribute(pos, j).applyMatrix4(matrix));
      }
    }
  });
  return box;
}

for (const make of [makePulse, makeLaser]) {
  const rifle = make === makePulse;
  test(`${make.name} keeps the hand contacts, sight clearance and rendering budget`, () => {
    const { group, update, grip, muzzle } = make();
    assert.equal(group.name, rifle ? 'pulse' : 'laser');
    assert.deepEqual(grip.toArray(), rifle ? [-.03, .02, -.2] : [-.054, -.031, -.018]);
    update(0, { draw: 1 });
    assert.deepEqual(muzzle.toArray(), rifle ? [0, .082, -.52] : [0, .065, -.316]);
    const box = bounds(group);
    assert.ok(box.containsPoint(new Vector3()));
    assert.ok(Math.abs(box.min.z - muzzle.z) < .006);
    if (rifle) assert.ok(Math.abs(box.max.z - .13) < .02);
    else {
      assert.ok(Math.abs(box.max.z - box.min.z - .38) < .01);
      assert.equal(group.getObjectByName('slide'), undefined);
      assert.ok(group.getObjectByName('tube').material.transparent);
      for (let i = 0; i < 16; i++) {
        update(.03, { beam: true, heat: 1 });
        box.union(bounds(group));
      }
      assert.ok(box.min.y >= -.0912 && box.max.y <= .126);
      assert.ok(box.max.x - box.min.x > .13);
    }
    // The full-draw eye is 23 cm left and 34 cm above the firing hand.
    assert.ok(box.min.x > -.13 && box.max.y < .24);

    let triangles = 0, draws = 0;
    group.traverse(mesh => {
      assert.ok(!mesh.isLight);
      if (!mesh.isMesh) return;
      assert.ok(mesh.layers.isEnabled(1));
      assert.ok(mesh.material.isMeshStandardMaterial || mesh.material.isMeshBasicMaterial);
      const g = mesh.geometry;
      triangles += (g.index ?? g.attributes.position).count / 3 * mesh.count;
      draws++;
    });
    assert.ok(triangles <= 45000, String(triangles));
    assert.ok(draws <= 12, String(draws));
  });

  test(`${make.name} opens both banks of vents as it heats, and closes them on cooling`, () => {
    const { group, update } = make();
    const vents = group.getObjectByName('vents');
    const heatLight = group.getObjectByName('radiator').material.emissive;
    update(0, { heat: 0 });
    const cold = bounds(vents);
    update(.1, { heat: rifle ? .45 : 1 });
    const hot = bounds(vents);
    assert.ok(hot.min.x < cold.min.x - .01 && hot.max.x > cold.max.x + .01);
    assert.ok(heatLight.r > 1 && heatLight.g > .5);
    update(.1, { heat: .2 });
    assert.ok(bounds(vents).max.x < hot.max.x);
    update(.1, { heat: 0 });
    assert.ok(bounds(vents).equals(cold));
    assert.ok(heatLight.g < .05);
  });
}

test('beam overrides heat in both directions, with rising heat as the fallback', () => {
  const { group, update, muzzle } = makeLaser();
  const rod = group.getObjectByName('rod').material.color;
  const prongs = group.getObjectByName('prongs');
  const pose = () => {
    const matrix = new Matrix4();
    prongs.getMatrixAt(0, matrix);
    return prongs.localToWorld(new Vector3(0, 0, -.055).applyMatrix4(matrix));
  };
  const radius = p => Math.hypot(p.x - muzzle.x, p.y - muzzle.y);
  assert.equal(prongs.count, 3);
  update(.1, { heat: .2, beam: false });
  const idle = rod.r, closed = pose();
  update(.1, { heat: .1, beam: true });
  const lit = rod.r, open = pose();
  assert.ok(lit > 5 * idle && radius(open) > radius(closed) + .012);
  update(.1, { heat: .1, beam: true });
  assert.ok(pose().distanceTo(open) > .015);
  update(.5, { heat: .6, beam: false });
  assert.ok(Math.abs(radius(pose()) - radius(closed)) < .001);
  assert.equal(rod.r, idle);
  update(.1, { heat: .61 });
  assert.equal(rod.r, lit);
  update(.1, { heat: .6 });
  assert.equal(rod.r, idle);
});

test('pulse deploys, recoils through the rings and flashes once per kick', () => {
  const { group, update, muzzle } = makePulse();
  const rails = group.getObjectByName('rails'), stock = group.getObjectByName('stock');
  const flash = group.getObjectByName('flash'), rings = group.getObjectByName('rings');
  update(0, { draw: 0 });
  const folded = stock.quaternion.clone(), stowed = rails.position.z;
  update(.32, { draw: 1 });
  assert.ok(stock.quaternion.angleTo(folded) > 1 && stowed - rails.position.z > .08);
  const rest = rails.position.z;
  const shot = { kick: 1, charge: 0 };
  update(.016, shot);
  assert.ok(Math.abs(rails.position.z - rest - .09) < .001);
  assert.ok(flash.visible && flash.position.equals(muzzle));
  assert.equal(muzzle.z, -.52);
  for (let i = 0; i < rings.count; i++) {
    if (i) update(.032, shot);
    assert.equal(flash.visible, i * .032 < .12);
    assert.ok(rings.instanceColor.getY(i) > 5);
    if (i + 1 < rings.count) assert.ok(rings.instanceColor.getY(i + 1) < 1);
  }
  assert.ok(rails.position.z < rest);
  update(.3, { kick: 0, charge: .1 });
  assert.equal(rails.position.z, rest);
  update(.016, shot);
  assert.ok(flash.visible);
});

test('pulse charges from the chamber forward, pulses at full and settles', () => {
  const { group, update } = makePulse();
  const crystal = group.getObjectByName('crystal'), core = group.getObjectByName('core');
  const rings = group.getObjectByName('rings');
  update(0, { charge: 0 });
  let firstSpeed, lastSpeed, lastLight = 0;
  for (let i = 1; i <= 160; i++) {
    const angle = crystal.rotation.z;
    update(.02, { charge: i / 160 });
    if (i === 1) firstSpeed = crystal.rotation.z - angle;
    if (i === 159) lastSpeed = (crystal.rotation.z - angle + Math.PI * 2) % (Math.PI * 2);
    assert.ok(core.material.color.b > lastLight);
    lastLight = core.material.color.b;
    if (i % 32 === 0) {
      for (let j = 0; j < rings.count; j++) {
        assert.equal(rings.instanceColor.getZ(j) > 1, j < i / 32);
      }
    }
  }
  assert.ok(lastSpeed > 5 * firstSpeed);
  update(.3, { charge: 1 });
  assert.ok(core.material.color.b > 1 && core.material.color.b < lastLight / 2);
});
