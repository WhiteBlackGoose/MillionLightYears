import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Matrix4, Vector3 } from 'three';
import { buildDrone } from '../src/drone-models.js';

// Count each copy of the motor for triangles, but only one instanced
// draw. Measure transformed vertices, including the tilted nozzle lips.
function inspect({root,radius,camera},budget) {
  const box = new Box3(), mat = new Matrix4(), p = new Vector3(), materials = new Set();
  let calls = 0, triangles = 0;
  root.updateMatrixWorld(true);
  root.traverse(mesh => {
    assert.ok(!mesh.isLight);
    if (!mesh.isMesh) return;
    const {geometry:g,material} = mesh, pos = g.attributes.position;
    assert.ok(material.vertexColors && !material.map);
    materials.add(material);
    assert.equal(pos.count,g.attributes.color.count);
    calls++;
    const count = mesh.isInstancedMesh ? mesh.count : 1;
    triangles += count*g.index.count/3;
    for (let i=0; i<count; i++) {
      mat.identity();
      if (mesh.isInstancedMesh) mesh.getMatrixAt(i,mat);
      mat.premultiply(mesh.matrixWorld);
      for (let j=0; j<pos.count; j++) {
        p.fromBufferAttribute(pos,j).applyMatrix4(mat);
        assert.ok(Number.isFinite(p.lengthSq()) && p.length()<=radius+1e-6);
        box.expandByPoint(p);
      }
    }
  });
  assert.equal(materials.size,2);
  assert.ok(calls<=4 && triangles<=budget,`${calls} draws, ${triangles} triangles`);
  assert.ok(camera.isVector3 && camera.z<box.min.z);
  return box;
}

for (const kind of ['small','large']) {
  const small = kind==='small';
  test(`${kind} scale, sockets, camera and draw budget throughout flight`, () => {
    const drone = buildDrone(kind);
    const {root,radius,muzzles,engines,rotors,update} = drone;
    assert.ok(root.isGroup && Number.isFinite(radius));
    assert.equal(muzzles.length,small ? 1 : 2);
    assert.equal(engines.length,4);
    assert.equal(rotors.length,4);
    for (const p of muzzles) assert.ok(p.isVector3 && p.z<0 && p.length()<radius);
    for (const thrust of [0,.25,.5,.75,1]) {
      update(1+thrust,{thrust,boost:thrust});
      const box = inspect(drone,small ? 12000 : 25000);
      const size = box.getSize(new Vector3());
      assert.ok(Math.abs(size.x-(small ? .9 : 2.4))<.01);
      if (!small) assert.ok(Math.abs(size.z-2)<.01);
      assert.ok(box.getCenter(new Vector3()).length()<.05);
      for (const {p,r} of engines) {
        assert.ok(p.isVector3 && p.length()<radius && r>0 && r<radius);
      }
    }
  });

  test(`${kind} builds repeatably and animates independently`, () => {
    const a = buildDrone(kind), b = buildDrone(kind);
    for (const key of ['radius','camera','muzzles','engines']) assert.deepEqual(a[key],b[key]);
    for (const mesh of a.root.children) {
      const other = b.root.getObjectByName(mesh.name);
      assert.deepEqual(mesh.geometry.index.array,other.geometry.index.array);
      for (const [name,attr] of Object.entries(mesh.geometry.attributes)) {
        assert.deepEqual(attr.array,other.geometry.attributes[name].array);
      }
      if (mesh.isInstancedMesh) assert.deepEqual(mesh.instanceMatrix.array,other.instanceMatrix.array);
    }
    const motors = d => d.root.getObjectByName('motors').instanceMatrix.array;
    const gain = d => d.root.getObjectByName('optics').material.color.r;
    const idle = motors(b).slice();
    a.update(.1,{thrust:1,boost:1});
    assert.ok(gain(a)>gain(b));
    assert.notDeepEqual(motors(a),idle);
    assert.deepEqual(motors(b),idle);
    if (!small) assert.notDeepEqual(a.engines,b.engines);
    b.update(.1,{thrust:1,boost:1});
    assert.deepEqual(motors(a),motors(b));
    assert.deepEqual(a.engines,b.engines);
  });
}
