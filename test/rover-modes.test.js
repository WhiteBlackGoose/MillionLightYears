import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {RELOAD,reticleY,viewPoint} from '../src/rover-view.js';
import {roverEffects} from '../src/rover-fx.js';
import {RoverGuns} from '../src/rover-guns.js';
import {WEAPONS,perSecond} from '../src/combat/weapons.js';

function setup(){
  const q=new T.Quaternion(),qi=new T.Quaternion();
  const b={R:10000,pos:new T.Vector3(),P:{},terrain:{hf:()=>0,q,qi,u:{uImpact:{value:new T.Vector4()}}}};
  const camera=new T.PerspectiveCamera(64,1,.1,5000);
  const eye=new T.Vector3(0,b.R+100,0);
  return {b,camera,eye};
}

test('what is under the cross is hit, in free look on a rotating world',()=>{
  const {b,camera,eye}=setup();
  b.terrain.q.setFromAxisAngle(new T.Vector3(1,0,0),.78);b.terrain.qi.copy(b.terrain.q).invert();eye.applyQuaternion(b.terrain.qi);
  for(const aspect of [1,16/9,2.4]){
    camera.aspect=aspect;camera.rotation.set(-.65,1.3,0,'YXZ');camera.updateProjectionMatrix();camera.updateMatrixWorld();
    const p=viewPoint(b,null,camera,eye);assert.ok(Math.abs(p.length()-b.R)<.02);
    const screen=p.sub(eye).applyQuaternion(b.terrain.q).project(camera);assert.ok(Math.abs(screen.x)<1e-6&&Math.abs(screen.y-reticleY)<1e-6);
  }
});

test('one rocket at a time, the next when it is loaded',()=>{
  globalThis.innerHeight=500;globalThis.devicePixelRatio=1;
  const {b,camera,eye}=setup(),scene=new T.Scene(),walk={velocity:new T.Vector3()},rider={position:new T.Vector3(0,-2,-6),quaternion:new T.Quaternion()};
  const fx=roverEffects(scene,{boom(){},tone(){}}),update=(dt,held=true)=>fx.update(b,walk,rider,eye,dt,held,{shipOnly:()=>null},null,camera),visible=()=>scene.children.filter(m=>m.burn&&m.visible).length;
  update(.01);assert.equal(visible(),1);assert.equal(fx.progress,0);update(RELOAD/2);assert.equal(visible(),1);assert.ok(Math.abs(fx.progress-.5)<1e-9);
  update(RELOAD/2);assert.equal(visible(),2);update(RELOAD,false);assert.equal(fx.progress,1);assert.equal(visible(),2);
});

test('the laser comes first, 2 takes the rockets, H fires one whatever is picked',()=>{
  const g=new RoverGuns();assert.equal(g.pick,1);assert.equal(g.step(.1,true,true),false);assert.ok(g.beam);assert.equal(g.step(.1,true,true,true),true);
  assert.ok(g.take(2));assert.ok(!g.take(2)&&!g.take(3)&&!g.take(undefined));assert.equal(g.step(.1,true,true),true);assert.ok(!g.beam);assert.equal(g.step(.1,false,true,true),false);g.turn();assert.equal(g.pick,1);
});

test('the laser is a bit stronger than the one in the hand, weaker than the rockets, and has to rest',()=>{
  const k=perSecond('roverlaser')/perSecond('laser');assert.ok(k>1.2&&k<2);assert.ok(perSecond('roverlaser')<perSecond('rover'));assert.ok(WEAPONS.roverlaser.range>WEAPONS.laser.range);
  const g=new RoverGuns();let on=0;for(let t=0;t<10.5;t+=.05){g.step(.05,true,true);if(g.beam)on+=.05;}assert.ok(on>9.8&&on<10.2,String(on));assert.ok(g.tired);for(let t=0;t<1.1;t+=.05)g.step(.05,true,false);g.step(.05,true,true);assert.ok(g.beam);
});
