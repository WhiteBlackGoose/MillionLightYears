import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {parkRover,mountRover,parkedPose,parkedContacts,parkingDistance} from '../src/parking.js';
import {saveExcursion,restoreExcursion} from '../src/surface-save.js';

const v=(...args)=>new Vector3(...args);
const clear={collide:()=>null};
function scene(){
  const b={name:'Ice',pos:v(8000,200,30),R:10000,g:9.8,
    terrain:{height:()=>0,q:new Quaternion(),qi:new Quaternion()}};
  const w={pos:b.pos.clone().add(v(0,b.R+3.87,0)),rover:true,hoverUp:v(0,1,0),
    velocity:v(8,0,2),vy:0,turn:0,fwd:v(0,0,-1),yaw:0,pitch:0,home:true};
  return {w,b};
}

test('dismount parks at the original location, with collisions and a clear exit',()=>{
  const {w,b}=scene(),start=w.pos.clone();
  assert.ok(parkRover(w,b,{collide:p=>p.x>0?v(-1,0,0):null}));
  assert.ok(w.pos.x<start.x-2);
  assert.ok(!w.rover && !w.home);
  const pose=parkedPose(w.parked,b,clear,.02);
  assert.ok(pose.pos.distanceTo(v(0,b.R+2.12,0))<.001);
  const contacts=parkedContacts(clear,pose);
  assert.ok(contacts.collide(pose.pos.clone().add(v(.5,.2,0)),.3));
  assert.equal(contacts.collide(w.pos.clone().sub(b.pos),.32),null);
  w.yaw=.75;
  assert.ok(mountRover(w,b));
  assert.ok(w.pos.distanceTo(start)<.001);
  assert.ok(Math.abs(w.turn+w.yaw)<.001);
  assert.ok(w.rover && !w.parked);
});

test('parking survives a reload on a rotating planet and distant R leaves the rover in place',()=>{
  const {w,b}=scene(),ship={pos:w.pos.clone(),q:new Quaternion()};
  parkRover(w,b,clear);
  const data=JSON.parse(JSON.stringify(saveExcursion(b,ship,w,1)));
  w.parked=null;
  b.pos.set(220,88,4);
  b.terrain.q.setFromAxisAngle(v(0,0,1),Math.PI/2);
  b.terrain.qi.copy(b.terrain.q).invert();
  assert.ok(restoreExcursion(data,b,ship,w));
  const pose=parkedPose(w.parked,b,clear,.02);
  assert.ok(pose.pos.distanceTo(v(-b.R-2.12,0,0))<.01);
  w.grounded=true;
  w.pos.z+=20;
  const here=w.pos.clone();
  assert.ok(parkingDistance(w,b)>19);
  assert.equal(mountRover(w,b),false);
  assert.ok(w.parked && !w.rover);
  assert.ok(mountRover(w,b,true));
  assert.ok(w.pos.equals(here) && w.rover && !w.parked);
});

test('an unattended airborne rover settles on its suspension without following the player',()=>{
  const {w,b}=scene();
  w.pos.y+=12;w.vy=2;w.coasting=true;
  parkRover(w,b,clear);
  w.pos.x+=50;
  let pose;
  for(let i=0;i<300;i++)pose=parkedPose(w.parked,b,clear,1/60);
  assert.ok(!w.parked.settling);
  assert.ok(pose.pos.distanceTo(v(0,b.R+2.12,0))<.03);
});

test('a blocked exit keeps the rider aboard',()=>{
  const {w,b}=scene();
  assert.equal(parkRover(w,b,{collide:()=>v(0,1,0)}),false);
  assert.ok(w.rover && !w.parked);
});
