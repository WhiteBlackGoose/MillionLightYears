import {buildChunk,makeHeight} from './height.js';

// Only this frame's requests are useful. A tile enters state 1 only while a
// live worker owns it, so a failed load cannot block a quadtree branch forever.
export class TerrainPool {
  constructor(count,create){
    this.create=create;
    this.queue=[];
    this.id=0;
    this.slots=Array.from({length:count},()=>this.open());
  }
  open(){
    let worker;
    try{worker=this.create();}catch{return null;}
    const slot={worker,pending:new Map()};
    worker.onmessage=({data})=>{
      const job=slot.pending.get(data.id);
      if(!job)return;
      slot.pending.delete(data.id);
      job.done(data);
    };
    worker.onmessageerror=worker.onerror=()=>this.fail(slot);
    return slot;
  }
  fail(slot){
    slot.worker.terminate();
    for(const job of slot.pending.values())job.node.state=0;
    slot.pending.clear();
    slot.failed=true;
  }
  pump(now=performance.now()){
    for(const slot of this.slots){
      if(!slot || slot.failed)continue;
      const oldest=slot.pending.values().next().value;
      if(oldest && now-oldest.sent>5000)this.fail(slot);
    }
    const jobs=this.queue;
    this.queue=[];
    if(!jobs.length)return;
    jobs.sort((a,b)=>b.pr-a.pr);
    const live=this.slots.filter(s=>s && !s.failed);
    if(live.length<this.slots.length){
      this.retryAt??=now+10000;
      if(now>=this.retryAt){
        this.retryAt=now+10000;
        this.slots=this.slots.map(slot=>slot && !slot.failed ? slot : this.open());
      }
    }
    if(!live.length){
      // Worker scripts can be unavailable altogether. Limit synchronous
      // generation to one tile per frame and periodically try the pool again.
      const {P,node:n}=jobs[0];
      jobs[0].done(buildChunk(P,makeHeight(P),n.f,n.l,n.x,n.y));
      return;
    }
    for(const job of jobs){
      const slot=live.reduce((a,b)=>b.pending.size<a.pending.size?b:a);
      if(slot.pending.size>=2)break;
      const n=job.node,id=++this.id;
      if(n.state)continue;
      n.state=1;
      job.sent=now;
      slot.pending.set(id,job);
      slot.worker.postMessage({id,P:job.P,f:n.f,l:n.l,x:n.x,y:n.y});
    }
  }
}
