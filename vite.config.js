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
