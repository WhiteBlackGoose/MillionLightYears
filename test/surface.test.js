import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Matrix4, BoxGeometry, IcosahedronGeometry, Quaternion } from 'three';
import { Props } from '../src/flora.js';
import { instanceSurface } from '../src/contact.js';
import { advanceSuit } from '../src/locomotion.js';

function setup() {
  const pos = new Vector3(1e10,2e10,3e10), R = 6000000;
  const body = {pos,R,g:9.81,terrain:{height:()=>0,q:new Quaternion(),qi:new Quaternion()}};
  const props=new Props();
  props.body=body;
  props.base=new Vector3(0,R,0);
  props.group.visible=true;
  const walk={pos:pos.clone().add(new Vector3(0,R+50,0)),velocity:new Vector3(),vy:-48,grounded:false};
  const step=(direction=new Vector3(),lift=0,boost=false)=>advanceSuit(walk,body,props,.05,direction,lift,boost);
  return {body,props,walk,step,alt:()=>walk.pos.y-pos.y-R-1.75};
}

for (const geometry of [new BoxGeometry(2,2,2),new IcosahedronGeometry(1,8)]) {
  test('fast descent onto tilted '+geometry.type+' stays supported',()=>{
    const {props,walk,step,alt}=setup();
    const matrix=new Matrix4().makeRotationZ(.18).scale(new Vector3(19,14,26));
    props.sets=[{surface:true,surfaces:[instanceSurface(geometry,matrix,14)]}];
    for(let i=0;i<100;i++) step(undefined,i<18?-1:0,true);
    assert.ok(alt()>13 && alt()<15,'boot elevation '+alt());
    assert.ok(walk.grounded);
    assert.equal(walk.vy,0);
    step(undefined,1);
    assert.ok(walk.vy>0);
  });
}
test('boost cannot tunnel sideways through a thin wall',()=>{
  const {props,walk,step}=setup();
  const wall=instanceSurface(new BoxGeometry(.1,140,20),new Matrix4().makeTranslation(3,0,0),1);
  props.sets=[{surface:true,surfaces:[wall]}];
  walk.vy=0; walk.flying=true;
  for(let i=0;i<24;i++)step(new Vector3(1,0,0),0,true);
  assert.ok(walk.pos.x-1e10<2.66 && walk.pos.x-1e10>2.5);
});
test('lateral acceleration, braking and descent respond in low gravity',()=>{
  const {body,walk,step}=setup();
  body.g=.002; walk.vy=0; walk.flying=true;
  const right=new Vector3(1,0,0);
  const normal=step(right).jets.x;
  assert.ok(normal>0 && step(right,0,true).jets.x>normal);
  assert.ok(step().jets.x<0);
  const initial=step(undefined,-1,true).jets.y;
  const full=step(undefined,-1,true).jets.y;
  assert.ok(initial<0 && initial>full && full < -30);
  assert.ok(walk.vy < -1);
});

for (const degrees of [8,25,40]) {
  test('idle boots stay planted on a '+degrees+' degree slab',()=>{
    const {props,walk,step}=setup();
    const matrix=new Matrix4().makeRotationZ(degrees*Math.PI/180).scale(new Vector3(30,8,26));
    props.sets=[{surface:true,surfaces:[instanceSurface(new BoxGeometry(2,2,2),matrix,8)]}];
    for(let i=0;i<30 && !walk.grounded;i++) step();
    assert.ok(walk.grounded);
    const start=walk.pos.clone();
    for(let i=0;i<600;i++) step();
    assert.ok(walk.pos.distanceTo(start)<.001,'drift in 30 seconds: '+walk.pos.distanceTo(start));
    step(new Vector3(-1,0,0));
    assert.ok(walk.pos.x<start.x);
    step(undefined,1);
    assert.ok(walk.vy>0);
  });
}

for(const g of [.08,9.81]) test('sprinting down 20 degrees keeps both traction and steering at '+g+' m/s²',()=>{
  const {body,walk,step}=setup();
  body.g=g;
  body.terrain.height=u=>-Math.tan(Math.PI/9)*u.x*body.R;
  walk.pos.copy(body.pos).add(new Vector3(0,body.R+1.75,0));
  walk.grounded=true;
  walk.vy=0;
  for(let i=0;i<80;i++){
    step(new Vector3(1,0,0),0,true);
    assert.ok(walk.grounded,'ground contact lost at '+i);
  }
  assert.ok(walk.pos.x-body.pos.x>30);
  step(new Vector3(0,0,1),0,true);
  assert.ok(walk.velocity.z>0);
});
test('a running step cannot snap across a cliff',()=>{
  const {body,walk,step}=setup();
  body.terrain.height=u=>u.x>0?-12:0;
  walk.pos.copy(body.pos).add(new Vector3(0,body.R+1.75,0));
  walk.grounded=true;
  walk.vy=0;
  step(new Vector3(1,0,0),0,true);
  assert.equal(walk.grounded,false);
  assert.ok(walk.vy<0);
});
