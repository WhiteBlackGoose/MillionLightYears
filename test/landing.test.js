import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {anchorShip,placeAnchoredShip,validLanding} from '../src/landing.js';
import {saveExcursion} from '../src/surface-save.js';

const v=(...p)=>new Vector3(...p);
const clearance=51.22;
function scene(){
  const body={name:'Ice',pos:v(8e13,1e12,5e13),R:8e6,spinQ:new Quaternion()};
  const site=v(.2,.8,-.4).normalize();
  const terrain=body.terrain={q:body.spinQ,qi:new Quaternion(),
    height:up=>500*up.clone().applyQuaternion(terrain.qi).z};
  const ship={pos:v(),q:new Quaternion(),w:1,drift:v(2,1,-1)};
  anchorShip(body,ship,clearance,site);
  return {body,ship,site};
}

test('landed ship keeps its body-fixed site, heading and height over many rotations',()=>{
  const {body,ship,site}=scene();
  const local=site.clone().multiplyScalar(body.R+body.terrain.height(site)+clearance);
  const localQ=ship.q.clone(),axis=v(1,.7,.2).normalize();
  for(let i=1;i<=20000;i++){
    body.pos.set(8e13*Math.cos(i*.0002),1e12,8e13*Math.sin(i*.0002));
    body.spinQ.setFromAxisAngle(axis,i*.002);
    body.terrain.qi.copy(body.spinQ).invert();
    placeAnchoredShip(body,ship);
    const actual=ship.pos.clone().sub(body.pos).applyQuaternion(body.terrain.qi);
    // At this orbital radius absolute coordinates have centimetre precision.
    assert.ok(actual.distanceTo(local)<.02);
    assert.ok(ship.q.clone().premultiply(body.terrain.qi).angleTo(localQ)<1e-6);
  }
  assert.equal(ship.w,0);
  assert.equal(ship.drift.length(),0);
  const saved=saveExcursion(body,ship,{pos:ship.pos,fwd:v(1,0,0),velocity:v()},0);
  assert.deepEqual(saved.ship,ship.landing.ship);
  assert.deepEqual(saved.orientation,ship.landing.orientation);
});

test('restore uses saved local coordinates and repairs a buried hull even after the orbit advances',()=>{
  const {body,ship,site}=scene();
  const saved=JSON.parse(JSON.stringify(ship.landing));
  assert.ok(validLanding(saved,body));
  assert.ok(!validLanding(saved,{name:'Elsewhere'}));
  body.spinQ.setFromAxisAngle(v(0,1,0),Math.PI);
  body.terrain.qi.copy(body.spinQ).invert();
  body.pos.set(-1e12,3e11,0);
  body.terrain.height=()=>81;
  ship.pos.copy(body.pos);
  anchorShip(body,ship,clearance,v().fromArray(saved.ship),new Quaternion().fromArray(saved.orientation));
  const local=ship.pos.clone().sub(body.pos).applyQuaternion(body.terrain.qi);
  assert.ok(local.distanceTo(site.clone().multiplyScalar(body.R+81+clearance))<.001);
  assert.ok(v(0,0,-1).applyQuaternion(ship.q).applyQuaternion(body.terrain.qi).distanceTo(site)<1e-8);
});

test('recovery raises a buried ship clear of the uphill landing pads and is repeatable',()=>{
  const {body,ship}=scene();
  const site=v(0,0,-1);
  body.terrain.height=up=>up.x*body.R;
  ship.pos.copy(body.pos).addScaledVector(site,body.R-170);
  ship.q.identity();
  anchorShip(body,ship,clearance);
  // On this 45° slope the two +X pads sit about 21 metres uphill.
  assert.ok(ship.landing.lift>16 && ship.landing.lift<17);
  const local=v().fromArray(ship.landing.ship);
  assert.ok(local.distanceTo(site.clone().multiplyScalar(body.R+clearance+ship.landing.lift))<1e-6);
  anchorShip(body,ship,clearance,local);
  assert.ok(v().fromArray(ship.landing.ship).distanceTo(local)<1e-5);
});
