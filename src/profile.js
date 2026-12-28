// Dev-server only. Each row summarises one short run in the same game mode.
// CPU submission times and asynchronous GPU times overlap; don't add them.
export function createProfile(renderer,send) {
  const gl=renderer.getContext();
  // GPU timing belongs to the frame-wide GpuTimer (graphics.js): one query at a time.
  const ext=null;
  const pending=[];
  let query,begin,renderStart;
  let frames=[], sums={}, activity='', elapsed=0, gpu=[], last=0;
  const session=Date.now();
  function flush() {
    if(!frames.length) return;
    const n=frames.length;
    frames.sort((a,b)=>a-b);
    const pct=p=>frames[Math.ceil(n*p)-1];
    const mean=k=>sums[k]/n;
    send({session,activity,frames:n,fps:1000*n/elapsed,medianMs:pct(.5),p95Ms:pct(.95),
      worstMs:pct(1),over50:frames.filter(x=>x>50).length,
      updateMs:mean('update'),renderMs:mean('render'),
      gpuMs:gpu.length ? gpu.reduce((a,b)=>a+b)/gpu.length : null,
      draws:mean('calls'),triangles:mean('triangles'),chunks:mean('chunks'),
      width:renderer.domElement.width,height:renderer.domElement.height,
      scale:mean('scale'),jets:mean('jets'),speed:mean('speed')});
    frames=[];sums={};elapsed=0;gpu=[];
  }
  function timer() {
    if(!ext || gl.isContextLost()) return;
    if(gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      for(const q of pending) gl.deleteQuery(q.id);
      pending.length=0;
      return;
    }
    while(pending.length && gl.getQueryParameter(pending[0].id,gl.QUERY_RESULT_AVAILABLE)) {
      const q=pending.shift();
      if(q.mode===activity) gpu.push(gl.getQueryParameter(q.id,gl.QUERY_RESULT)/1e6);
      gl.deleteQuery(q.id);
    }
    if(pending.length<4 && frames.length%5===0) {
      query=gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
    }
  }
  return {
    flush,
    start(mode) {
      if(mode!==activity) {flush();activity=mode;}
      timer();
      renderer.info.autoReset=false;
      renderer.info.reset();
      begin=performance.now();
    },
    rendering() {renderStart=performance.now();},
    end(raw,scale,chunks,speed,jets) {
      const now=performance.now();
      renderer.info.autoReset=true;
      if(query) {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
        pending.push({id:query,mode:activity});
        query=null;
      }
      const {calls,triangles}=renderer.info.render;
      if(raw>0 && last && now-last<3000) {
        frames.push(raw); elapsed+=raw;
        const values={scale,chunks,speed,jets,calls,triangles,update:renderStart-begin,render:now-renderStart};
        for(const k in values) sums[k]=(sums[k]||0)+values[k];
        if(elapsed>=3000) flush();
      }
      last=now;
    }
  };
}
