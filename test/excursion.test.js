import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Quaternion, Vector3 } from 'three';
import { saveExcursion, restoreExcursion } from '../src/surface-save.js';
import { exhaust, makeWake } from '../src/exhaust.js';

test('a saved excursion stays fixed to a moving and rotating planet',()=>{
  const body={name:'Ice',pos:new Vector3(1e9,0,0),terrain:{q:new Quaternion(),qi:new Quaternion()}};
  const ship={pos:new Vector3(1e9,100,0),q:new Quaternion()};
  const walk={pos:new Vector3(1e9,90,30),fwd:new Vector3(1,0,0),velocity:new Vector3(2,0,0),
    yaw:1,pitch:.4,turn:.3,vy:4,grounded:false,headlights:false,burstMode:true,burstSpread:43};
  const data=JSON.parse(JSON.stringify(saveExcursion(body,ship,walk,83)));
  walk.burstSpread=28;walk.burstMode=false;walk.headlights=true;
  body.pos.set(0,0,1e9);
  body.terrain.q.setFromAxisAngle(new Vector3(0,1,0),Math.PI/2);
  assert.ok(restoreExcursion(data,body,ship,walk));
  assert.equal(ship.state,'walk');
  assert.equal(ship.ref,body);
  assert.ok(walk.pos.distanceTo(new Vector3(30,90,1e9))<1e-5);
  assert.ok(Math.abs(walk.velocity.z+2)<1e-6);
  assert.equal(data.elapsed,83);
  assert.equal(walk.vy,4);
  assert.equal(walk.pitch,.4);
  assert.equal(walk.burstSpread,43);
  assert.equal(walk.headlights,false);
  assert.equal(walk.burstMode,true);
  assert.equal(restoreExcursion(null,body,ship,walk),false);
});

test('jet rises and decays gradually, particles outlive ignition and vacuum has no smoke',()=>{
  const suit=new Group(), wake=makeWake(), motion=new Vector3();
  const fire=exhaust(suit,new Vector3(),new Vector3(0,-1,0),.05,wake);
  const step=(force,air)=>{
    fire(force,0,.016);
    wake.update(.016,suit,motion,air);
    return wake.ports[0].level;
  };
  const initial=step(35,0);
  assert.ok(initial>0 && initial<.3);
  for(let i=0;i<20;i++) step(35,0);
  assert.ok(wake.ports[0].level>.95);
  const geo=wake.points.geometry;
  assert.ok(geo.drawRange.count>0);
  for(let i=0;i<geo.drawRange.count;i++) assert.equal(geo.attributes.life.getZ(i),0);
  assert.ok(step(0,0)>.6);
  for(let i=0;i<90;i++) step(0,0);
  assert.equal(wake.points.visible,false);
  assert.equal(wake.ports[0].mesh.visible,false);
});

test('headlights follow the rover nose and bank and switch off without moving it',async()=>{
  const {aimLights,lamps}=await import('../src/headlights.js');
  const pose=new Group();
  pose.position.set(1,-2,5);
  pose.rotation.set(.65,-1.7,.3);
  const local=v=>v.applyQuaternion(pose.quaternion.clone().invert());
  aimLights(pose,true);
  const p=new Vector3().copy(lamps.uLampOrigin.value).sub(pose.position);
  assert.ok(local(p).distanceTo(new Vector3(0,.22,-1.76))<1e-6);
  assert.ok(local(lamps.uLampForward.value.clone()).distanceTo(new Vector3(0,0,-1))<1e-6);
  assert.equal(lamps.uLampOrigin.value.w,1);
  aimLights(pose,false);
  assert.equal(lamps.uLampOrigin.value.w,0);
  assert.deepEqual(pose.position.toArray(),[1,-2,5]);
});
