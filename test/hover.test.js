import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { advanceSuit } from '../src/locomotion.js';

const R=6e6, forward=new Vector3(1,0,0), idle=new Vector3();
function scene(surface,x=0,gap=2,speed=0,vy=0,g=9.81) {
  const pos=new Vector3(x,R+1.87+gap+surface(x,0),0);
  const w={pos,rover:true,velocity:forward.clone().multiplyScalar(speed),vy};
  const b={R,pos:new Vector3(),g,terrain:{height:n=>surface(n.x*R,n.z*R)}};
  const props={collide:()=>null};
  const step=(input=idle,dt=1/60)=>advanceSuit(w,b,props,dt,input,0,true,forward);
  return {w,step,gap:()=>w.pos.length()-R-1.87-surface(w.pos.x,w.pos.z)};
}
test('pitch and roll match a compound slope at two metres normal clearance',()=>{
  const {step,w,gap}=scene((x,z)=>.5*x-.3*z);
  for(let i=0;i<180;i++) step();
  const normal=new Vector3(-.5,1,.3).normalize();
  assert.ok(w.hoverUp.distanceTo(normal)<.001);
  assert.ok(Math.abs((gap()+.12)*normal.y-.12-2)<.01);
});

test('landing compresses lift, clears the ground and settles without sustained bounce',()=>{
  for(const dt of [1/120,1/30,.05]){
    const {step,gap}=scene(()=>0,0,24);
    let low=Infinity;
    for(let i=0;i<6/dt;i++) {step(idle,dt);low=Math.min(low,gap());}
    assert.ok(low>.12 && low<1.6,'lowest gap '+low);
    assert.ok(Math.abs(gap()-2)<.02);
  }
});

test('a fast uphill departure carries momentum across a drop, including after releasing drive',()=>{
  const {step,w}=scene(x=>x<0?.35*x:-30,-40,2,32,11.2);
  for(let i=0;i<200 && w.pos.x<3;i++) step(forward);
  assert.ok(w.pos.x>=3);
  const initial=w.vy, speed=w.velocity.length();
  assert.ok(initial>7);
  for(let i=0;i<30;i++) step();
  assert.ok(Math.abs(w.vy-(initial-9.81*.5))<.1);
  assert.ok(Math.abs(w.velocity.length()-speed)<.1);
  for(let i=0;i<75;i++) step();
  assert.ok(w.vy<0);
});

for (const angle of [55,60,61,75]) test('boost at '+angle+' degrees respects the climb limit',()=>{
  const grade=Math.tan(angle*Math.PI/180);
  const {step,w}=scene(x=>grade*x,0,2.12*Math.hypot(1,grade)-.12);
  for(let i=0;i<120;i++) step(forward);
  if(angle<=60) assert.ok(w.pos.x>8,'progress '+w.pos.x);
  else assert.ok(w.pos.x<.05,'progress '+w.pos.x);
});

test('a vertical ledge cannot be climbed by the skid clearance guard',()=>{
  const {step,w}=scene(x=>x>=0?20:0,-20,2,40);
  for(let i=0;i<70;i++) step(forward,.05);
  assert.ok(w.pos.x<0 && w.pos.y<R+5,'height '+(w.pos.y-R));
  const stop=w.pos.x;
  for(let i=0;i<30;i++) step(new Vector3(-1,0,0));
  assert.ok(w.pos.x<stop-1);
});

test('deployment settles in low gravity instead of launching from the ground',()=>{
  const {step,w,gap}=scene(()=>0,0,-.12,0,0,.01);
  for(let i=0;i<240;i++) {step();assert.ok(gap()<2.6);}
  assert.ok(Math.abs(gap()-2)<.01 && Math.abs(w.vy)<.01);
});

test('steep face stops a boosted approach from flat ground',()=>{
  const {step,w}=scene(x=>Math.max(0,x)*Math.tan(61*Math.PI/180),-25,2,40);
  for(let i=0;i<100;i++) step(forward,.05);
  assert.ok(w.pos.x<1 && w.pos.y<R+6);
});

test('a skid caught high on a canyon wall slides free and can steer away',()=>{
  const {step,w}=scene(x=>Math.max(0,4*x),2,8);
  for(let i=0;i<240;i++) step(new Vector3(-1,0,0));
  assert.ok(w.pos.x<-5 && w.pos.y<R+5);
});
test('jump vessel stores pressure, fires once on release and locks during refill',()=>{
  const {step,w,gap}=scene(()=>0);
  w.spaceHeld=true;
  for(let i=0;i<65;i++) step();
  assert.equal(w.pressure,1);
  assert.ok(gap()<2.01);
  w.spaceHeld=false;
  step();
  assert.ok(w.vy>10 && w.burst>0 && w.vent>2);
  w.spaceHeld=true;
  for(let i=0;i<110;i++) step();
  assert.equal(w.pressure,0);
  assert.equal(w.burst,0);
  for(let i=0;i<120;i++) step();
  assert.equal(w.pressure,1);
});

test('airborne rear thrust accelerates along the nose, with boost and no vertical lift',()=>{
  for(const boost of [false,true]){
    const pos=new Vector3(0,R+50,0);
    const w={pos,rover:true,velocity:new Vector3(0,0,4),vy:7};
    const b={R,pos:new Vector3(),g:9.81,terrain:{height:()=>0}};
    const step=input=>advanceSuit(w,b,{collide:()=>null},1/60,input,0,boost,forward);
    for(let i=0;i<30;i++)step(forward);
    assert.ok(Math.abs(w.velocity.x-(boost?6.5:3.5))<.01);
    assert.ok(Math.abs(w.velocity.z-4)<.01);
    assert.ok(Math.abs(w.vy-(7-9.81*.5))<.01);
    assert.ok(w.airDrive>0);
    const speed=w.velocity.length();
    for(let i=0;i<10;i++)step(idle);
    assert.ok(Math.abs(w.velocity.length()-speed)<.01);
    assert.equal(w.airDrive,0);
  }
});
