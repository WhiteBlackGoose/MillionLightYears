import test from 'node:test';
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from 'three';
import {turnNose} from '../src/attitude.js';
const V=(...a)=>new Vector3(...a);
test('a landing ship turns tail down without spinning about its axis',()=>{
  // Falling almost straight down: the direction of travel wanders about the
  // vertical, which used to swing the heading round and round.
  const q=new Quaternion().setFromUnitVectors(V(0,0,-1),V(.6,-.8,0)),S={},up=V(0,1,0); let roll=0;
  for(let i=0;i<1800;i++){
    const t=i/60,n=t<12?V(.02*Math.sin(t*3),-1,.02*Math.cos(t*4.1)).normalize():up,old=q.clone();
    turnNose(q,n,up,1/60,S);
    const w=old.invert().multiply(q.clone()); roll+=Math.abs(2*w.z);
  }
  assert.ok(roll<.35,'rolled '+roll); assert.ok(V(0,0,-1).applyQuaternion(q).dot(up)>.9999);
});
test('in level flight the wings come level',()=>{
  const q=new Quaternion().setFromAxisAngle(V(0,0,1),2),S={}; for(let i=0;i<900;i++)turnNose(q,V(0,0,-1),V(0,1,0),1/60,S);
  assert.ok(V(0,1,0).applyQuaternion(q).y>.999);
});
