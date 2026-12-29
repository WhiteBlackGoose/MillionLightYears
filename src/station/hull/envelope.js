import * as T from 'three';
import { VOLS, WINDOWS, SKIN } from '../plan.js';
import { skin, basis, windowPane, wallDepth } from '../walls.js';
import { V, Yard, W, P, S, D, K, METAL, TILE, GLASS, tau } from './yard.js';

// The skin tessellator refines a cell fivefold next to an aperture. Snap
// those extra samples to the adjacent coarse edge on curved surfaces so
// light can't leak through the tiny crescent between arc and chord.
function seal(v,b,begin) {
  const a=b.data, I=b.index, ring=v.kind==='ring';
  const key=(u,w,y)=>Math.round(u*256)*16777216+Math.round(w*256)*128+(ring?Math.round((y-v.y+4)*10):0);
  const pts=new Map();
  for(let i=begin;i<b.used;i++) {
    const j=I[i]*12;
    pts.set(key(a[j+9],a[j+10],a[j+1]),j);
  }
  for(let i=begin;i<b.used;i++) {
    const j=I[i]*12,k=I[i%3===2?i-2:i+1]*12;
    const u=a[j+9],w=a[j+10],du=a[k+9]-u,dw=a[k+10]-w;
    if(!((Math.abs(du)>.35&&dw===0)||(v.kind==='ball'&&du===0&&Math.abs(dw)>.35))) continue;
    for(let n=1;n<5;n++) {
      const t=n/5, y=a[j+1]*(1-t)+a[k+1]*t, p=pts.get(key(u+t*du,w+t*dw,y));
      if(p===undefined) continue;
      const x=a[j]*(1-t)+a[k]*t,z=a[j+2]*(1-t)+a[k+2]*t;
      if(Math.abs(x-a[p])+Math.abs(y-a[p+1])+Math.abs(z-a[p+2])>.19) continue;
      a[p]=x; a[p+1]=y; a[p+2]=z;
    }
  }
}

export function envelope(parent,material,glass) {
  const hull=Yard.sized(175000), panes=new Yard(), frames=Yard.sized(61000);
  for(const v of VOLS) {
    const col=new T.Color(v.kind==='drum'?S:v.kind==='ring'?D:v.kind==='ball'?W:P);
    const corner=q=>q.index??=hull.b.vertex(q.p,q.n,col,TILE,q.u,q.v);
    const start=hull.b.used;
    skin(v,SKIN,false,(a,b,c)=>hull.b.tri(corner(a),corner(b),corner(c)),{grow:.13});
    if(v.kind!=='tunnel') seal(v,hull.b,start);
  }
  hull.mesh(parent,material,'Pressure skin');
  for(const [i,w] of WINDOWS.entries()) {
    // Match the station's interior trim. The exterior flange overlaps its
    // outside edge and has its own dark reveal when the rooms are unloaded.
    const f=frames.at(V().copy(w.p),basis(w));
    const loop=(dr,z)=>{
      const points=[];
      for(let j=0;j<4;j++) for(let m=0;m<=3;m++) {
        const a=(j+m/3)*tau/4;
        points.push(V((j===0||j===3?1:-1)*(w.w-w.round)+Math.cos(a)*(w.round+dr),
          (j<2?1:-1)*(w.h-w.round)+Math.sin(a)*(w.round+dr),z));
        // The rim goes down to the hull where that curves away.
        if(z<.1&&dr>.2){ const p=points[points.length-1]; p.z=Math.min(z,wallDepth(w,p.x,p.y,SKIN)-.1); }
      }
      return points;
    };
    let path=loop(-.005,.06);
    for(const [r,z,c] of [[-.005,.63,K],[.18,.63,D],[.25,.5,S],[.25,.025,D]]) {
      const next=loop(r,z);
      for(let t=0;t<path.length;t++) {
        const j=(t+1)%path.length;
        f.face(c,path[j],path[t],next[t],next[j],METAL);
      }
      path=next;
    }
    const pane=windowPane(w,.18), p=pane.attributes.position, uv=pane.attributes.uv;
    for(let j=0;j<p.count;j++) {
      const pt=V().fromBufferAttribute(p,j).sub(w.p);
      uv.setXY(j,w.side.dot(pt)/w.w,w.up.dot(pt)/w.h);
    }
    const tint=[0xffcf8f,0xffe6b5,0xffd294,0xffb779,0xffdfb5,0xffc079,0xffde9d];
    panes.put(pane,panes.f,tint[(i*3+Math.floor(w.p.y+180))%tint.length],GLASS);
  }
  frames.mesh(parent,material,'Window surrounds');
  return panes.mesh(parent,glass,'Cabin lights');
}
