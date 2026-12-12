import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Matrix4,Quaternion,Vector3} from 'three';
import {balancesOn,fallingPose,settleRock} from '../src/rock-fall.js';

const v=(...args)=>new Vector3(...args);
const body={R:100000,g:9.8,terrain:{hf:()=>0}};
const step=.24;
function corners(){
  return Array.from({length:8},(_,i)=>v(i&1?1:-1,i&2?6:-6,i&4?2:-2));
}

test('a detached block drops vertically under local gravity until first contact',()=>{
  const up=v(2,-4,1).normalize(),from=up.clone().multiplyScalar(body.R+18);
  const base=up.clone().multiplyScalar(body.R),rotation=new Quaternion().setFromUnitVectors(v(0,1,0),up);
  for(const g of [.4,9.8,22]){
    const {motion}=settleRock({...body,g},from,rotation,v(),step,4,corners(),[]);
    const {firstContact,duration}=motion;
    assert.ok(firstContact>0);
    for(const f of [.1,.4,.7,1]){
      const seconds=f*firstContact;
      const pose=fallingPose(new Matrix4(),motion,base,seconds*1000/duration);
      const expected=from.clone().sub(base).addScaledVector(up,-.5*g*seconds**2);
      assert.ok(v().setFromMatrixPosition(pose).distanceTo(expected)<1e-6);
      assert.ok(new Quaternion().setFromRotationMatrix(pose).angleTo(rotation)<1e-6);
    }
    assert.ok(motion.to.distanceTo(base.clone().addScaledVector(up,6+step*.44))<.001);
  }
});

test('landing on a corner or an edge continues into a supported resting pose',()=>{
  for(const [x,z] of [[.1,.91],[0,.8],[.25,.46],[.6,.91]]){
    const from=v(0,body.R+16,0),rotation=new Quaternion().setFromEuler(new Euler(x,0,z));
    const {m,motion}=settleRock(body,from,rotation,v(),step,4,corners(),[]);
    const {frames,firstContact}=motion;
    assert.ok(frames.length>2);
    assert.equal(frames[1].time,firstContact);
    assert.ok(frames[1].p.y>motion.to.y+1);
    for(let i=1;i<frames.length;i++)assert.ok(frames[i].p.y<=frames[i-1].p.y+1e-6);
    const final=new Matrix4().fromArray(m);
    const contacts=corners().map(p=>p.applyMatrix4(final)).filter(p=>p.y-body.R<step*.7);
    assert.ok(contacts.length>=3);
    assert.ok(balancesOn(contacts,motion.to,v(0,-1,0),step));
    assert.ok(fallingPose(new Matrix4(),motion,v(),1).elements.every((n,i)=>Math.abs(n-m[i])<1e-6));
  }
});

test('a single touch or a cluster entirely on one side cannot anchor a formation',()=>{
  const down=v(0,-1,0);
  assert.equal(balancesOn([v(0,-3,0)],v(),down,step),false);
  assert.equal(balancesOn([v(-2,-3,1),v(1,-3,1),v(2,-3,2)],v(),down,step),false);
  assert.equal(balancesOn([v(-2,-3,1),v(1,-3,1),v(0,-3,-2)],v(),down,step),true);
});
