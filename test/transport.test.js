import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3,Group,Mesh,BoxGeometry } from 'three';
import { suitControls,usePack } from '../src/surface-controls.js';
import { advanceSuit } from '../src/locomotion.js';
import { shipContacts } from '../src/contact.js';
import { homeCourse } from '../src/rover.js';

const world={R:6000000,g:9.81,pos:new Vector3(),terrain:{height:()=>0}};
const empty={collide:()=>null};
function actor() {
  return {grounded:true,pos:new Vector3(0,world.R+1.75,0),velocity:new Vector3(),vy:0};
}

test('sprint and held jump preserve momentum and fuel until a second press',()=>{
  const w=actor();
  const tick=(space,running=false)=>{
    const c=suitControls(w,.016,world.g,space,false,running);
    const {jets}=advanceSuit(w,world,empty,.016,new Vector3(Number(running),0,0),c.lift,c.boost);
    usePack(w.pack,.016,jets,!space);
    return jets;
  };
  for(let i=0;i<35;i++) assert.equal(tick(false,true).length(),0);
  const speed=w.velocity.length();
  assert.ok(speed>9);
  tick(true,true);
  for(let i=0;i<32;i++) assert.equal(tick(true).length(),0);
  tick(false);
  assert.ok(!w.grounded && Math.abs(w.velocity.length()-speed)<.001);
  assert.equal(w.pack.charge,1);
  assert.ok(tick(true).y>0);
  assert.ok(w.pack.charge<1);
});

test('exhaustion enforces a delay, a reserve and release before restart',()=>{
  const w=actor();w.grounded=false;
  const tick=space=>{
    const {lift}=suitControls(w,.05,1,space,false,false);
    usePack(w.pack,.05,new Vector3(0,25*lift,0),!space);
    return lift;
  };
  while(!w.pack?.locked) tick(true);
  for(let i=0;i<20;i++) assert.equal(tick(false),0);
  assert.equal(w.pack.charge,0);
  for(let i=0;i<80;i++) assert.equal(tick(true),0);
  assert.ok(w.pack.charge>.25);
  tick(false);
  assert.equal(tick(true),1);
});

test('ship exterior blocks boosted flight in its rotated frame',()=>{
  const ship={group:new Group(),body:new Group(),pos:new Vector3(10,world.R+10,0)};
  ship.body.add(new Mesh(new BoxGeometry(50,60,.2)));
  ship.group.add(ship.body);ship.group.rotation.y=Math.PI/2;
  ship.group.position.set(123,-12,56);
  const contacts=shipContacts(ship,empty), w=actor();
  contacts.update(w.pos,ship.pos,world.pos);
  for(let i=0;i<30;i++) advanceSuit(w,world,contacts,.05,new Vector3(1,0,0),0,true);
  assert.ok(w.pos.x>9 && w.pos.x<9.6);
});

test('rover follows spherical ground back to boarding range',()=>{
  const w=actor(), ship={pos:new Vector3(0,world.R+51,0)};
  w.rover=true; w.pos.x=290;
  for(let i=0;i<400;i++) {
    const {distance,direction}=homeCourse(w,ship,world);
    if(distance<39)break;
    advanceSuit(w,world,empty,.05,direction.multiplyScalar(Math.min(1,(distance-36)/22)),0,false);
  }
  assert.ok(homeCourse(w,ship,world).distance<39);
  assert.ok(Math.abs(w.pos.length()-world.R-3.87)<.1);
});

test('sprint still works with a depleted pack, and holding jump through landing cannot relaunch',()=>{
  const w=actor();
  w.pack={charge:0,delay:1.5,locked:true};
  const move=new Vector3(1,0,0);
  for(let i=0;i<120;i++) {
    const input=suitControls(w,.016,world.g,i>=30,false,true);
    const {jets}=advanceSuit(w,world,empty,.016,move,input.lift,input.boost);
    assert.equal(jets.length(),0);
    if(i===29) assert.ok(w.velocity.length()>9);
    if(i===31) assert.ok(!w.grounded && w.vy>0);
  }
  assert.ok(w.grounded);
});

test('jet steering disengages after touchdown',()=>{
  const w=actor();
  w.flying=true;
  const input=suitControls(w,.016,world.g,false,false,true);
  const {jets}=advanceSuit(w,world,empty,.016,new Vector3(1,0,0),input.lift,input.boost);
  assert.equal(w.flying,false);
  assert.equal(jets.length(),0);
});

test('jetpack in a fall brakes first instead of kicking upward',async()=>{
  const {suitControls}=await import('../src/surface-controls.js');
  const walk={grounded:false,grace:0,vy:-12,flying:false};
  const {lift}=suitControls(walk,1/60,9.8,true,false,false);
  assert.equal(lift,1);
  assert.equal(walk.vy,-12);
});
