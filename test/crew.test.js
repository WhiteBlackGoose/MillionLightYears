import {beginLook,dragLook} from '../src/free-look.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,Vector3,Quaternion} from 'three';
import {suits,helmets,outfit} from '../src/outfits.js';
import {SwimCycle} from '../src/swimming.js';
import {cabinView} from '../src/cabin-camera.js';
import {CAPS,DECKS,floorY,RAD,TUBE,WARDROBE,stepBody} from '../src/interior.js';

test('wardrobe has independent equipment, unique save IDs and a card for every piece',()=>{
  assert.ok(suits.length>=5 && helmets.length>=5);
  const items=[...suits,...helmets];
  assert.equal(new Set(items.map(item=>item.id)).size,items.length);
  for(const item of items){
    const card=readFileSync(new URL('../public/wardrobe/'+item.id+'.webp',import.meta.url));
    assert.equal(card.toString('ascii',8,12),'WEBP');
  }
  for(const suit of suits)for(const helmet of helmets){
    assert.deepEqual(outfit({suit:suit.id,helmet:helmet.id}),{suit,helmet});
  }
});

test('missing or obsolete equipment in a save only resets the missing piece',()=>{
  assert.deepEqual(outfit(),{suit:suits[0],helmet:helmets[0]});
  assert.deepEqual(outfit({suit:'unknown',helmet:helmets[2].id}),{suit:suits[0],helmet:helmets[2]});
  assert.deepEqual(outfit({suit:suits[3].id}),{suit:suits[3],helmet:helmets[0]});
});

function deck(){
  const inn={obs:DECKS.map(()=>[])};
  const I={p:new Vector3(0,floorY(WARDROBE)+.4,.75),q:new Quaternion(),v:new Vector3(),pitch:0,deck:WARDROBE};
  return {inn,I};
}
test('cabin camera clears furniture and eases back when the obstruction is gone',()=>{
  const {inn,I}=deck();
  const free=cabinView(inn,I,.05);
  assert.ok(free.visible && free.eye.z>I.p.z+2.7);
  assert.equal(free.feet.y,floorY(I.deck));
  inn.obs[I.deck].push([0,2.7,.5]);
  const near=cabinView(inn,I,.05);
  assert.ok(near.visible && near.eye.z<2.2);
  inn.obs[I.deck].pop();
  const returning=cabinView(inn,I,.05);
  assert.ok(returning.eye.z>near.eye.z && returning.eye.z<free.eye.z);
  I.p.z=RAD[I.deck]-.9;
  assert.ok(cabinView(inn,I,.05).eye.z<RAD[I.deck]-.48);
});

test('pilot and lift keep the suit in view within cabin bounds',()=>{
  const {inn,I}=deck();
  I.p.set(TUBE.x,floorY(I.deck)+2,TUBE.z);
  I.lift={to:0};
  const lift=cabinView(inn,I,.05);
  assert.ok(lift.visible && lift.eye.y>I.p.y+1);
  assert.ok(Math.hypot(lift.eye.x-TUBE.x,lift.eye.z-TUBE.z)<TUBE.r);
  I.lift=null;
  I.buck=true;
  I.deck=DECKS.length-1;
  I.p.copy(CAPS);
  const pilot=cabinView(inn,I,.1);
  assert.ok(pilot.visible && pilot.eye.z>CAPS.z+1.5);
});

test('in zero gravity the helmet stays clear of the floor and ceiling',()=>{
  const {inn,I}=deck();
  const input={f:0,r:0,u:0,roll:0,dyaw:0,dpitch:0};
  I.p.y=floorY(I.deck+1)-1;
  I.v.y=3;
  stepBody(inn,I,new Vector3(),input,.05);
  assert.ok(I.p.y+1.51<floorY(I.deck+1)-.28 && I.v.y===0);
  I.p.y=floorY(I.deck)+.6;
  I.q.setFromAxisAngle(new Vector3(1,0,0),Math.PI);
  stepBody(inn,I,new Vector3(),input,.05);
  assert.ok(I.p.y>floorY(I.deck)+1.5);
});

function swimmer(){
  const cycle=new SwimCycle();
  const hips=new Group(),chest=new Group(),head=new Group();
  const limbs=[-1,1].map(s=>({s,arm:new Group(),elbow:new Group(),thigh:new Group(),knee:new Group(),foot:new Group()}));
  function advance(speed,state){
    for(let i=0;i<60;i++)cycle.step(1/60,speed,state);
    cycle.pose(hips,chest,head,limbs);
  }
  return {cycle,hips,head,limbs,advance};
}
test('stationary treading blends into a rolling stroke with opposite kicks',()=>{
  const {cycle,hips,limbs,advance}=swimmer();
  advance(0,{swimming:true});
  assert.ok(Math.abs(hips.rotation.x)<.3 && limbs[1].arm.rotation.z>.65);
  advance(3,{swimming:true});
  assert.ok(hips.rotation.x<-1.1 && cycle.drive>.98);
  const [left,right]=limbs;
  assert.ok(left.thigh.rotation.x*right.thigh.rotation.x<0);
  assert.ok(Math.abs(left.arm.rotation.x-right.arm.rotation.x)>.7);
});
test('diver pitches with vertical speed and blends out on land',()=>{
  const {cycle,hips,head,advance}=swimmer();
  advance(5,{diving:true,vy:-5});
  const down=hips.rotation.x;
  advance(5,{diving:true,vy:5});
  assert.ok(down<-2 && hips.rotation.x>-.92 && head.rotation.x>0);
  advance(0,null);
  assert.equal(cycle.weight,0);
});

test('cabin free look orbits in local axes without turning the astronaut, then recenters',()=>{
  const {inn,I}=deck();
  I.q.setFromAxisAngle(new Vector3(0,0,1),.38);
  const heading=I.q.clone();
  const base=cabinView(inn,I,.016).view;
  beginLook(I);
  assert.ok(dragLook(I,Math.PI/.0035,-40));
  const back=cabinView(inn,I,.016).view;
  assert.ok(base.angleTo(back)>3);
  assert.ok(I.q.equals(heading));
  assert.equal(I.pitch,0);
  I.orbit.held=false;
  assert.equal(dragLook(I,100,0),false);
  assert.ok(base.angleTo(cabinView(inn,I,.016).view)>2);
  for(let i=0;i<80;i++)cabinView(inn,I,.016);
  assert.ok(base.angleTo(cabinView(inn,I,.016).view)<.0001);
  assert.ok(I.q.equals(heading));
});
