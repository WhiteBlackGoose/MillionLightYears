import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {burstMode,singleMode,reticleY,viewPoint,burstOffsets,spreadRange} from '../src/rover-view.js';
import {roverEffects} from '../src/rover-fx.js';

function setup(){
  const q=new T.Quaternion(),qi=new T.Quaternion();
  const b={R:10000,pos:new T.Vector3(),P:{},terrain:{hf:()=>0,q,qi,u:{uImpact:{value:new T.Vector4()}}}};
  const camera=new T.PerspectiveCamera(64,1,.1,5000);
  const eye=new T.Vector3(0,b.R+100,0);
  return {b,camera,eye};
}

test('the five burst picks match the displayed markers in free look on a rotating world',()=>{
  const {b,camera,eye}=setup();
  assert.equal(burstMode.xs.length,5);
  assert.deepEqual(burstMode.xs.map(Math.sign),[-1,-1,0,1,1]);
  assert.equal(new Set(burstMode.xs).size,5);
  assert.deepEqual(singleMode.xs,[0]);
  b.terrain.q.setFromAxisAngle(new T.Vector3(1,0,0),.78);
  b.terrain.qi.copy(b.terrain.q).invert();
  eye.applyQuaternion(b.terrain.qi); // viewPoint expects a planet-fixed eye and world-space camera
  for(const aspect of [1,16/9,2.4]){
    camera.aspect=aspect;
    camera.rotation.set(-.65,1.3,0,'YXZ');
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for(const width of [spreadRange.min,28,47,spreadRange.max])for(const x of burstOffsets(width)){
      const p=viewPoint(b,null,camera,eye,x);
      assert.ok(Math.abs(p.length()-b.R)<.02);
      const screen=p.sub(eye).applyQuaternion(b.terrain.q).project(camera);
      assert.ok(Math.abs(screen.x-x)<1e-6);
      assert.ok(Math.abs(screen.y-reticleY)<1e-6);
    }
  }
});

test('burst fires five together, shares reload with single and repeats only when ready',()=>{
  globalThis.innerHeight=500;globalThis.devicePixelRatio=1;
  const {b,camera,eye}=setup();
  const scene=new T.Scene(),walk={burstMode:true,velocity:new T.Vector3()};
  const rider={position:new T.Vector3(0,-2,-6),quaternion:new T.Quaternion()};
  const fx=roverEffects(scene,{boom(){},tone(){}});
  const update=(dt,held=true)=>fx.update(b,walk,rider,eye,dt,held,{shipOnly:()=>null},null,camera);
  const visible=()=>scene.children.filter(m=>m.burn&&m.visible);
  assert.ok(burstMode.reload>singleMode.reload);
  assert.equal(fx.progress,1);
  update(.01);
  assert.equal(visible().length,5);
  assert.equal(fx.progress,0);
  walk.burstMode=false;
  update(burstMode.reload*.5);
  assert.equal(fx.progress,.5);
  assert.equal(visible().length,5);
  assert.equal(new Set(visible().map(m=>m.position.x.toFixed(2))).size,5);
  update(burstMode.reload*.5);
  assert.equal(visible().length,6);
  assert.equal(fx.progress,0);
  walk.burstMode=true;
  update(singleMode.reload/2);
  assert.equal(fx.progress,.5);
  update(singleMode.reload/2);
  assert.equal(visible().length,11);
  update(burstMode.reload,false);
  assert.equal(fx.progress,1);
  assert.equal(visible().length,11);
});

test('spread is symmetric, bounded and defaults to the original width',()=>{
  assert.deepEqual(burstOffsets(),burstMode.xs);
  assert.deepEqual(burstOffsets(42),[-.42,-.21,0,.21,.42]);
  assert.equal(burstOffsets(-1)[4],spreadRange.min/100);
  assert.equal(burstOffsets(200)[4],spreadRange.max/100);
});

test('the slider changes the width of the next burst while existing shots stay on course',()=>{
  globalThis.innerHeight=500;globalThis.devicePixelRatio=1;
  function width(spread){
    const {b,camera,eye}=setup();
    const scene=new T.Scene(),walk={burstMode:true,burstSpread:spread,velocity:new T.Vector3()};
    const rider={position:new T.Vector3(0,-2,-6),quaternion:new T.Quaternion()};
    const fx=roverEffects(scene,{boom(){},tone(){}});
    const step=fire=>fx.update(b,walk,rider,eye,.05,fire,{shipOnly:()=>null},null,camera);
    step(true);
    walk.burstSpread=28;
    for(let i=0;i<20;i++)step(false);
    const xs=scene.children.filter(m=>m.burn&&m.visible).map(m=>m.position.x);
    assert.equal(xs.length,5);
    return Math.max(...xs)-Math.min(...xs);
  }
  assert.ok(width(54)>2*width(18));
});
