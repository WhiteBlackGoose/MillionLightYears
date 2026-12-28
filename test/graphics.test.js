import test from 'node:test';
import assert from 'node:assert/strict';
import {InstancedMesh, Matrix4, PerspectiveCamera, BoxGeometry} from 'three';
import { Quality } from '../src/graphics.js';
import { Props } from '../src/flora.js';

test('auto lowers load under sustained slow frames and waits before recovering',()=>{
  const q=new Quality();
  for(let i=0;i<10;i++) q.sample(100);
  assert.equal(q.settings.economy,true);
  const reduced=q.settings.scale;
  for(let i=0;i<300;i++) q.sample(16);
  assert.equal(q.settings.scale,reduced);
  for(let i=0;i<100;i++) q.sample(16);
  assert.ok(q.settings.scale>reduced);
  q.select('Quality');
  for(let i=0;i<40;i++) q.sample(100);
  assert.equal(q.settings.scale,1);
});

test('each view culls independently without discarding offscreen contacts',()=>{
  const props=new Props(), m=new InstancedMesh(new BoxGeometry(),undefined,2);
  const all=new Float32Array(32);
  new Matrix4().makeTranslation(0,0,-10).toArray(all,0);
  new Matrix4().makeTranslation(0,0,10).toArray(all,16);
  const bounds=[0,0,-10,1,0,0,10,1];
  props.group.visible=true;
  props.sets=[{m,all,bounds,n:2,col:[{},{}]}];
  const cam=new PerspectiveCamera(65,1,.1,100);
  for(const z of [-10,10,-10]){
    cam.lookAt(0,0,z);
    cam.updateMatrixWorld();
    props.filterView(cam);
    assert.equal(m.count,1);
    assert.equal(m.instanceMatrix.array[14],z);
    assert.equal(props.sets[0].col.length,2);
  }
});

test('auto drops resolution on slow frames even when the GPU timer reports little',()=>{
  const q=new Quality(), start=q.level;
  for(let i=0;i<40;i++) q.sample(90, 4);
  assert.ok(q.level>start);
});
