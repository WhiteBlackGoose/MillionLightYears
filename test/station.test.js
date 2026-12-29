import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Quaternion} from 'three';
import {VOLS,ROOMS,STOPS,NODES,HUBS,WINDOWS,route,roomAt,volDist,winDist,CAPS} from '../src/station/plan.js';
import {clearance,stepBody,newBody,Solids} from '../src/station/body.js';

const V=(x,y,z)=>new Vector3(x,y,z), still={f:0,r:0,u:0,roll:0,run:false,dyaw:0,dpitch:0};
function reached(open,start){
  const S=.5, seen=new Set(), rooms=new Set(), key=(i,j,k)=>i*1e6+j*1e3+k, stack=[[Math.round(start.x/S),Math.round(start.y/S),Math.round(start.z/S)]];
  while(stack.length){
    const [i,j,k]=stack.pop(), K=key(i,j,k);
    if(seen.has(K))continue;
    if(clearance(i*S,j*S,k*S,open)>-.42)continue;
    seen.add(K); rooms.add(roomAt(V(i*S,j*S,k*S)).id);
    stack.push([i+1,j,k],[i-1,j,k],[i,j+1,k],[i,j-1,k],[i,j,k+1],[i,j,k-1]);
  }
  return rooms;
}
test('in free fall every room can be flown to from the cockpit',()=>{
  const rooms=reached(1,V(0,139.5,5));
  assert.deepEqual(ROOMS.map(r=>r.id).filter(id=>!rooms.has(id)),[]);
});
test('under gravity the hatches keep the levels apart',()=>{
  const rooms=reached(0,V(0,11,5.5));
  for(const id of ['atrium','spokeA0','galley','gym','quarters','workshop'])assert.ok(rooms.has(id),id);
  for(const id of ['core','dock'])assert.ok(!rooms.has(id),id);
});
test('a car rides between any two stops, inside the ship all the way',()=>{
  for(const a of STOPS)for(const b of STOPS){
    if(a===b)continue;
    const {pts,L}=route(a,b);
    assert.ok(L>0 && L<520,a+' '+b);
    for(let i=1;i<pts.length;i++)for(let t=0;t<=1;t+=.05){
      const p=pts[i-1].clone().lerp(pts[i],t), d=Math.min(...VOLS.map(v=>volDist(v,p.x,p.y,p.z)));
      assert.ok(d<-.35,`${a} to ${b}: ${p.toArray().map(x=>x.toFixed(1))} ${d.toFixed(2)}`);
    }
  }
});
test('every stop is in the room it is named after, on free floor',()=>{
  for(const id of STOPS){assert.equal(roomAt(NODES[id].p).id,id); assert.ok(clearance(...NODES[id].p.toArray(),0)<-.42,id);}
});
test('windows look outside, not into the next room',()=>{
  for(const w of WINDOWS){const p=w.p.clone().addScaledVector(w.n,1.2); const d=Math.min(...VOLS.map(v=>volDist(v,p.x,p.y,p.z,.45))); assert.ok(d>.2,JSON.stringify(w.p)+' '+d);}
});
test('floating keeps its momentum, and a wall gives a push',()=>{
  const I=newBody(); I.buck=false; I.p.set(0,30,-1); I.v.set(0,2,0);
  for(let i=0;i<60;i++)stepBody(I,V(0,0,0),still,1/60,1);
  assert.ok(I.v.y>1.4 && I.p.y>31.6);
  for(let i=0;i<4000;i++){stepBody(I,V(0,0,0),{...still,f:1,run:true,dyaw:Math.sin(i*.07)*.05,dpitch:Math.cos(i*.031)*.04},1/60,1); assert.ok(clearance(I.p.x,I.p.y,I.p.z,1)<-.25,'inside '+i);}
});
test('feet stand on the floor under gravity and never sink in',()=>{
  const I=newBody(); I.buck=false; I.p.set(0,13,6);
  for(let i=0;i<240;i++)stepBody(I,V(0,-9.8,0),i>120?{...still,f:1}:still,1/60,0);
  assert.ok(Math.abs(I.p.y-1.045-10)<.03,'height '+I.p.y); assert.ok(I.ground);
});

test('every room has a way out and shows its neighbours',async()=>{
  const {DOORS,ROOMS,inSight}=await import('../src/station/plan.js');
  for(const r of ROOMS)assert.ok(DOORS[r.id].size>0,r.id+' has no door');
  assert.ok(inSight('lounge').has('galley') || inSight('lounge').has('gym'));
  for(const r of ROOMS)assert.ok(inSight(r.id).size>2,r.id);
});
test('seats: sitting down, looking round, and back to where one stood', async () => {
  const { makeSeat, seatNear, sitDown, stepSit } = await import('../src/station/sit.js'), { newBody } = await import('../src/station/body.js'), { Matrix4, Vector3 } = await import('three');
  const s = makeSeat(new Matrix4().makeRotationY(1).setPosition(1, .6, 2), 'x'), I = newBody(), from = new Vector3(1.4, 1.05, 2.6); I.buck = false; I.p.copy(from);
  assert.equal(seatNear([s], I.p), s); assert.equal(seatNear([s], new Vector3(9, 0, 0)), null); sitDown(I, s);
  const still = { f: 0, r: 0, u: 0, dyaw: .2, dpitch: 0 }; stepSit(I, still); assert.ok(I.sit && I.p.distanceTo(s.at) < 1e-9 && I.q.angleTo(s.q) > .19 && I.body.angleTo(s.q) < 1e-6);
  stepSit(I, { ...still, f: 1 }); assert.ok(!I.sit && I.p.distanceTo(from) < 1e-9);
});
