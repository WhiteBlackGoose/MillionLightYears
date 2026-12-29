import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Raycaster, Vector3 } from 'three';
import { buildOutpost } from '../src/outpost-models.js';

function measure({root,radius}) {
  assert.ok(root.isGroup && Number.isFinite(radius));
  const box = new Box3(), p = new Vector3(), materials = new Set();
  let calls = 0, triangles = 0;
  root.updateMatrixWorld(true);
  root.traverse(mesh => {
    assert.ok(!mesh.isLight);
    if (!mesh.isMesh) return;
    const {geometry:g,material} = mesh;
    materials.add(material);
    calls++;
    triangles += g.index.count/3;
    assert.ok(material.vertexColors && !material.map);
    const pos = g.attributes.position;
    assert.equal(pos.count,g.attributes.color.count);
    for (let i=0; i<pos.count; i++) {
      p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
      assert.ok(Number.isFinite(p.lengthSq()) && p.length()<=radius+1e-5);
      box.expandByPoint(p);
    }
  });
  assert.equal(materials.size,2);
  assert.ok(calls<=6 && triangles<=90000, `${calls} draws, ${triangles} triangles`);
  return box;
}

for (const kind of ['ground','space']) {
  const ground = kind==='ground';
  test(`${kind} dimensions, rendering budget and clear launch paths`, () => {
    const times = [], counts = new Set();
    for (const seed of [0,1,2,3,5,7,42,12345,-17,0x7fffffff]) {
      const start = performance.now();
      const model = buildOutpost(kind,seed);
      times.push(performance.now()-start);
      const {root,core,bays,solids,radius} = model;
      const box = measure(model), size = box.getSize(new Vector3());
      if (ground) {
        assert.ok(Math.abs(box.min.y+14)<.001);
        assert.ok(box.max.y>=45 && box.max.y<=95);
        for (const span of [size.x,size.z]) assert.ok(span>=60 && span<=110);
      } else {
        const span = Math.max(size.x,size.y,size.z);
        assert.ok(span>=260 && span<=420);
        assert.ok(root.getObjectByName('drive').geometry.attributes.position.getZ(0)<0);
      }
      assert.ok(core.isVector3 && box.containsPoint(core));
      assert.ok(solids.some(({p,r}) => p.distanceTo(core)<r));
      assert.ok(solids.length>=8 && solids.length<=24);
      for (const {p,r} of solids) assert.ok(p.isVector3 && r>0 && p.length()+r<=radius);
      counts.add(bays.length);
      assert.ok(bays.length>=2 && bays.length<=4);
      for (const p of bays) {
        assert.ok(p.isVector3 && box.containsPoint(p));
        const dir = p.clone();
        dir[ground ? 'y' : 'z'] = 0;
        dir.normalize();
        // Look back at the mouth from outside, so front-face culling
        // catches even an obstruction enclosing the launch point.
        const approach = new Raycaster(p.clone().addScaledVector(dir,radius),dir.clone().negate(),0,radius);
        assert.equal(approach.intersectObject(root).length,0);
        const launch = new Raycaster(p,dir);
        for (const {p:centre,r} of solids) {
          assert.ok(launch.ray.distanceToPoint(centre)>r,`seed ${seed} launch through hull`);
        }
      }
    }
    assert.equal(counts.size,3);
    // Median excludes cold JIT and occasional garbage collection pauses.
    times.sort((a,b) => a-b);
    assert.ok(times[Math.floor(times.length/2)]<120, times.join(', '));
  });

  test(`${kind} repeats geometry, colours and attachments only for matching seeds`, () => {
    const a = buildOutpost(kind,91), b = buildOutpost(kind,92), c = buildOutpost(kind,91);
    assert.notDeepEqual(a.bays,b.bays);
    assert.notEqual(a.root.children[0].geometry.index.count,b.root.children[0].geometry.index.count);
    for (const key of ['radius','core','bays','solids']) assert.deepEqual(a[key],c[key]);
    for (const mesh of a.root.children) {
      const g = mesh.geometry, other = c.root.getObjectByName(mesh.name).geometry;
      assert.deepEqual(g.index.array,other.index.array);
      for (const key of Object.keys(g.attributes)) {
        assert.deepEqual(g.attributes[key].array,other.attributes[key].array);
      }
    }
  });

  test(`${kind} alert, failure and shutdown are reversible and local`, () => {
    const a = buildOutpost(kind,77), b = buildOutpost(kind,77);
    const lamps = a.root.getObjectByName('furnace').material;
    const paint = a.root.getObjectByName('armour').material;
    const lights = a.root.getObjectByName('running lights');
    const heat = a.root.getObjectByName('drive')?.geometry.attributes.color;
    const idle = lamps.color.r, fuel = heat?.getX(0);
    a.update(0,{alert:1,hp:.2});
    assert.ok(!lights.visible && lamps.color.r>idle);
    if (!ground) assert.ok(heat.getX(0)>fuel);
    a.update(1,{dead:true,alert:1});
    assert.equal(lamps.color.getHex(),0);
    assert.ok(paint.color.r<.25);
    assert.equal(b.root.getObjectByName('furnace').material.color.r,idle);
    a.update(0,{hp:.5});
    assert.ok(lights.visible && paint.color.r===1 && lamps.color.r===idle);
  });
}
