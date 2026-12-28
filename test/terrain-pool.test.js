import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {TerrainPool} from '../src/terrain-pool.js';
import {localChunk,N} from '../src/height.js';

const P={R:8e6,seed:1,cont:100,contF:1,warp:.5,hill:.1};
const job=pr=>({node:{f:1,l:0,x:0,y:0,state:0},pr,P,done(){this.node.state=2;}});
function fake(){
  return {postMessage(data){this.last=data;},terminate(){this.stopped=true;}};
}

test('failed terrain worker releases its tiles for another worker and ignores late replies',()=>{
  const pool=new TerrainPool(2,fake);
  const a=job(1),b=job(100);
  pool.queue.push(a,b);
  pool.pump(0);
  const worker=pool.slots[0].worker;
  worker.onerror();
  assert.equal(b.node.state,0);
  assert.equal(a.node.state,1);
  worker.onmessage({data:worker.last});
  assert.equal(b.node.state,0);
  pool.queue.push(b);
  pool.pump(1);
  const other=pool.slots[1].worker;
  other.onmessage({data:other.last});
  assert.equal(b.node.state,2);
});

test('a silent terrain worker cannot permanently block the queue',()=>{
  const pool=new TerrainPool(1,fake);
  const a=job(1),b=job(10);
  pool.queue.push(a,b);
  pool.pump(0);
  pool.pump(5100);
  assert.equal(a.node.state,0);
  assert.equal(b.node.state,0);
  pool.queue.push(a,b);
  pool.pump(5110);
  assert.equal(b.node.state,2);
  assert.equal(a.node.state,0);
});

test('temporary ground is centred on the physical surface at poles and cube seams',()=>{
  for(const up of [new Vector3(0,1,0),new Vector3(-1,-1,1).normalize()]){
    const data=localChunk(P,(x,y,z,scale,out)=>{
      out.moist=out.seam=0;
      return 39;
    },up);
    const i=((N+2)**2-1)/2;
    const pos=new Vector3().fromArray(data.pos,3*i);
    assert.ok(pos.distanceTo(up.clone().multiplyScalar(39))<1e-4);
    assert.ok(new Vector3().fromArray(data.nor,3*i).dot(up)>.999);
    for(const a of [data.pos,data.tile,data.aux,data.nor])assert.ok(a.every(Number.isFinite));
  }
});

test('after a total outage generation continues and the worker pool recovers',()=>{
  let failed=true;
  const pool=new TerrainPool(2,()=>{if(failed)throw Error('offline');return fake();});
  for(let i=0;i<3;i++){
    const a=job(1);
    pool.queue.push(a);
    pool.pump(i*5000);
    assert.equal(a.node.state,2);
    failed=false;
  }
  const b=job(1);
  pool.queue.push(b);
  pool.pump(10010);
  assert.equal(b.node.state,1);
});
