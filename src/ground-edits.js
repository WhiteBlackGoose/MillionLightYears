import {Vector3} from 'three';
import {N} from './height.js';

// Centres are positions on the reference sphere, in the rotating frame.
// Index the whole footprint so a height query touches only one bucket.
function profile(x,y,z,c) {
  const d2=(x-c[0])**2+(y-c[1])**2+(z-c[2])**2;
  if(d2>=100)return 0;
  const r=Math.sqrt(d2)*.1;
  const bowl=Math.max(0,1-r*r*1.72);
  const lip=Math.max(0,1-((r-.78)/.22)**2);
  return .49*lip*lip-3.1*bowl*bowl;
}
export class GroundEdits {
  constructor(body,base){
    this.body=body;
    this.base=base;
    this.cells=new Map();
    this.cuts=body.changes.cuts;
    for(const c of this.cuts)this.index(c);
  }
  index(c){
    for(let i=Math.floor((c[0]-10)/32);i<=Math.floor((c[0]+10)/32);i++)
      for(let j=Math.floor((c[1]-10)/32);j<=Math.floor((c[1]+10)/32);j++)
        for(let k=Math.floor((c[2]-10)/32);k<=Math.floor((c[2]+10)/32);k++){
          const key=[i,j,k].join();
          if(!this.cells.has(key))this.cells.set(key,[]);
          this.cells.get(key).push(c);
        }
  }
  height(x,y,z,minL,out){
    const h=this.base(x,y,z,minL,out);
    if(!this.cuts.length || (this.body.P.sea && h<=0))return h;
    const r=this.body.R;
    x*=r;y*=r;z*=r;
    const near=this.cells.get([Math.floor(x/32),Math.floor(y/32),Math.floor(z/32)].join());
    if(!near)return h;
    let offset=0;
    for(const c of near)offset+=profile(x,y,z,c);
    return h+offset;
  }
  excavate(terrain,p){
    const center=p.clone().setLength(this.body.R);
    const c=center.toArray();
    this.cuts.push(c);
    this.index(c);
    const visit=nd=>{
      if(!this.near(nd,c))return;
      if(nd.mesh)this.patch(nd,[c]);
      nd.kids?.forEach(visit);
    };
    terrain.roots.forEach(visit);
  }
  near(nd,c){
    const r=this.body.R;
    return nd.dir.distanceToSquared(new Vector3(...c).divideScalar(r))<((nd.size*1.3+12)/r)**2;
  }
  // Patch cached meshes and late worker replies identically, including skirts.
  patch(nd,cuts=this.cuts){
    if(!cuts.length || nd.size>768)return;
    const here=cuts.filter(c=>this.near(nd,c));
    if(!here.length)return;
    const g=nd.mesh.geometry,{position,aux,normal}=g.attributes;
    const r=this.body.R, origin=nd.dir.clone().multiplyScalar(r),p=new Vector3(),u=new Vector3();
    const water=this.body.P.sea;
    let changed=false;
    for(let i=0;i<position.count;i++){
      const old=aux.getX(i);
      if(water && old<=0)continue;
      p.fromBufferAttribute(position,i).add(origin);
      u.copy(p).setLength(r);
      let delta=0;
      for(const c of here)delta+=profile(u.x,u.y,u.z,c);
      if(!delta)continue;
      const h=old+delta;
      aux.setX(i,h);
      aux.setZ(i,-Math.min(1,.38+Math.abs(delta)));
      p.addScaledVector(u,(water?Math.max(-old,delta):delta)/r).sub(origin);
      position.setXYZ(i,p.x,p.y,p.z);
      nd.hmin=Math.min(nd.hmin,water?Math.max(0,h):h);
      nd.hmax=Math.max(nd.hmax,h);
      nd.bottom=Math.min(nd.bottom,h);nd.top=Math.max(nd.top,h);
      changed=true;
    }
    if(!changed)return;
    const m=N+2,a=new Vector3(),b=new Vector3();
    for(let y=1;y<m-1;y++)for(let x=1;x<m-1;x++){
      const i=y*m+x;
      if(aux.getZ(i)>=0)continue;
      a.fromBufferAttribute(position,i+1).sub(p.fromBufferAttribute(position,i-1));
      b.fromBufferAttribute(position,i+m).sub(p.fromBufferAttribute(position,i-m));
      a.cross(b).normalize();
      normal.setXYZ(i,a.x,a.y,a.z);
    }
    position.needsUpdate=aux.needsUpdate=normal.needsUpdate=true;
    g.computeBoundingSphere();
  }
}
