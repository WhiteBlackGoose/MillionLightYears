import { appendFile, mkdir, rename, stat } from 'node:fs/promises';
import { join } from 'node:path';

// Store only numeric summaries and the current activity from local dev clients.
const profile = {
  name:'local-frame-log',
  apply:'serve',
  configureServer(server) {
    const dir=join(server.config.root,'.performance');
    const file=join(dir,'frames.jsonl');
    let writing=Promise.resolve();
    // Play sessions (perf-log.js): plain POST, works without HMR.
    server.middlewares.use('/__perf',(req,res)=>{
      const ip=req.socket.remoteAddress;
      if(req.method!=='POST'||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(ip)){res.statusCode=403;res.end();return;}
      let body='';req.on('data',c=>{body+=c;if(body.length>1e6)req.destroy();});
      req.on('end',()=>{res.end('ok');let rows;try{rows=JSON.parse(body);}catch{return;}if(!Array.isArray(rows))return;
        const out=rows.map(r=>JSON.stringify(r)).join('\n')+'\n';
        writing=writing.then(async()=>{await mkdir(dir,{recursive:true});const f=join(dir,'play.jsonl');const info=await stat(f).catch(()=>null);if(info?.size>20_000_000)await rename(f,join(dir,'play-previous.jsonl'));await appendFile(f,out);}).catch(e=>server.config.logger.warn(e.message));});
    });
    server.ws.on('afterlight:frames',(data,client)=>{
      if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(client.socket._socket?.remoteAddress)) return;
      if(!['walk','rover','jets','fly','landed','descend','cabin'].includes(data?.activity)) return;
      const row={time:new Date().toISOString(),activity:data.activity};
      for(const key of ['session','frames','fps','medianMs','p95Ms','worstMs','over50',
        'updateMs','renderMs','gpuMs','draws','triangles','chunks','width','height','scale','jets','speed']) {
        if(Number.isFinite(data[key])) row[key]=Math.round(data[key]*100)/100;
      }
      if(!row.frames) return;
      writing=writing.then(async()=>{
        await mkdir(dir,{recursive:true});
        const info=await stat(file).catch(()=>null);
        if(info?.size>2_000_000) await rename(file,join(dir,'previous.jsonl'));
        await appendFile(file,JSON.stringify(row)+'\n');
      }).catch(e=>server.config.logger.warn(e.message));
    });
  }
};

export default {
  base:'./',worker:{format:'es'},plugins:[profile],
  server:{watch:{ignored:['**/.performance/**']}}
};
