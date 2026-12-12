import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { chaseView } from '../src/chase-camera.js';

function setup() {
  const up=new Vector3(0,1,0), f=new Vector3(0,0,-1);
  const body={R:6000000,pos:new Vector3(1e9,0,0),terrain:{height:()=>0}};
  const walk={rover:true,pitch:0,pos:new Vector3(1e9,body.R+4,0),hoverUp:up.clone(),boom:6.1};
  const contacts={collide:()=>false};
  const step=(dt=1/60)=>chaseView(walk,body,up,f,contacts,dt);
  return {step,walk,contacts};
}

test('brief bumps move the vehicle more than the camera',()=>{
  const {step,walk}=setup();
  const base=step();
  walk.pos.y+=.4;
  walk.hoverUp.set(0,1,.35).normalize();
  for(let n=0;n<3;n++) {
    const view=step();
    assert.ok(view.position.distanceTo(base.position)<.1);
    assert.ok(view.look.angleTo(base.look)<.01);
  }
});

test('sustained hills ease into view and mouse pitch responds in the same frame',()=>{
  for(const fps of [20,60,120]) {
    const {step,walk}=setup();
    const base=step();
    walk.hoverUp.set(0,1,1).normalize();
    for(let i=0;i<fps*2;i++) step(1/fps);
    const hill=step();
    assert.ok(Math.abs(base.look.angleTo(hill.look)-Math.PI/4*.82)<.001);
    walk.pitch=.35;
    assert.ok(Math.abs(step().look.angleTo(hill.look)-.35)<.001);
  }
});

test('obstructions pull in the camera immediately and it eases back out',()=>{
  const {step,walk,contacts}=setup();
  step();
  contacts.collide=p=>p.z>=2;
  assert.ok(step().position.z<2);
  assert.ok(walk.boom>2);
  contacts.collide=()=>false;
  step();
  assert.ok(walk.boom<2.6);
  for(let i=0;i<90;i++) step();
  assert.ok(walk.boom>6);
});

for(const rover of [false,true]) test('free look turns only the camera and recenters '+(rover?'on rover':'on foot'),()=>{
  const {step,walk}=setup();
  walk.rover=rover;
  const initial=step().look;
  walk.orbit={held:true,yaw:Math.PI,pitch:.3};
  for(let i=0;i<60;i++) assert.ok(step().look.dot(initial)<-.9);
  assert.equal(walk.pitch,0);
  walk.orbit.held=false;
  assert.ok(step().look.dot(initial)<-.7);
  for(let i=0;i<70;i++) step();
  assert.ok(step().look.distanceTo(initial)<.0001);
});
