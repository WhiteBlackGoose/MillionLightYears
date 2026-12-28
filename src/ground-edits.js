import {Vector3} from 'three';
import {N, noise} from './height.js';

// Centres are positions on the reference sphere, in the rotating frame.
// Index the whole footprint so a height query touches only one bucket.
// A cut is [x,y,z] (the rover's 10 m pit) or [x,y,z,radius,depth] for laser
// craters of any size; depth scales the bowl and raised rim together.
const SMALL=10, HC=48;
const ERODE_DIRS=(()=>{const o=[];for(const a of [-1,1]){o.push([a,0,0],[0,a,0],[0,0,a]);}for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1])o.push([a*.577,b*.577,c*.577]);return o;})();
// Large craters reach past their nominal radius where their rim bulges.
const rad=c=>c[3]?c[3]*1.35:SMALL;
function profile(x,y,z,c) {
  if(!c[3]){
    const R=SMALL,d2=(x-c[0])**2+(y-c[1])**2+(z-c[2])**2;
    if(d2>=R*R)return 0;
    const r=Math.sqrt(d2)/R,bowl=Math.max(0,1-r*r*1.72),lip=Math.max(0,1-((r-.78)/.22)**2);
    return .49*lip*lip-3.1*bowl*bowl;
  }
  const R0=c[3],dx=x-c[0],dy=y-c[1],dz=z-c[2],d2=dx*dx+dy*dy+dz*dz;
  if(d2>=R0*R0*1.82)return 0;
  // Blast craters are never round: a lobed, scalloped rim (seeded by the
  // centre), an uneven floor, slumped terraces and, when large, a central peak.
  const d=Math.sqrt(d2),S=(c[0]*7.1+c[1]*3.3+c[2]*5.7)%997;
  const ux=dx/(d||1),uy=dy/(d||1),uz=dz/(d||1);
  const lobe=.2*noise(ux*1.6,uy*1.6,uz*1.6,S|0)+.1*noise(ux*4.2,uy*4.2,uz*4.2,(S|0)+1)+.05*noise(ux*11,uy*11,uz*11,(S|0)+2);
  const R=R0*(1+lobe);
  const r=d/R;
  if(r>=1.32)return 0;
  const k=1/R0,rough=noise(x*k*3,y*k*3,z*k*3,(S|0)+3)*.12+noise(x*k*9,y*k*9,z*k*9,(S|0)+4)*.05;
  const bowl=Math.max(0,1-r*r*1.72);
  const terrace=bowl>0?.06*Math.sin(r*Math.PI*5+lobe*8)*bowl*(1-bowl):0;
  const lip=Math.max(0,1-((r-.82)/.26)**2)*(1+.6*lobe/ .2)*(.75+.5*noise(ux*3,uy*3,uz*3,(S|0)+5)*.5+.25);
  const ejecta=r>1&&r<1.32?.12*(1-(r-1)/.32)**2*Math.max(0,noise(ux*7,uy*7,uz*7,(S|0)+6)+.3):0;
  const peak=R0>250?.9*Math.exp(-r*r*55):0;
  return (.49*lip*lip+ejecta-3.1*bowl*bowl*(1+rough)+terrace*3.1+peak*bowl)*c[4]*R0/SMALL;
}
export class GroundEdits {
  constructor(body,base){
    this.body=body;
    this.base=base;
    this.cells=new Map();
    this.large=[];
    this.cuts=body.changes.cuts;
    for(const c of this.cuts)this.index(c);
    // Spherical cavities [x,y,z,r] in the body frame, cut out of the solid
    // under the height field: tunnels, holes in walls, caves.
    // dug: blasted out and saved. caves: natural, generated near the player
    // (caves.js), never saved. holes: both, what every query uses.
    this.dug=this.holes=body.changes.holes||=[];
    this.caves=[];this.qid=0;
    this.stamp=0;
  }
  // Two 3D grids over the cavities so queries only look at nearby ones:
  // fine cells for ordinary blasts, coarse ones (sized to the largest) for
  // huge cavities, which would otherwise fill millions of fine cells.
  rebuild(){this.holes=this.caves.length?this.dug.concat(this.caves):this.dug;
    const put=(g,C,h)=>{const r=h[3];
      for(let i=Math.floor((h[0]-r)/C);i<=Math.floor((h[0]+r)/C);i++)for(let j=Math.floor((h[1]-r)/C);j<=Math.floor((h[1]+r)/C);j++)for(let k=Math.floor((h[2]-r)/C);k<=Math.floor((h[2]+r)/C);k++){const key=i+','+j+','+k;let a=g.get(key);if(!a)g.set(key,a=[]);a.push(h);}};
    this.hgrid=new Map();this.bgrid=new Map();let big=0;
    for(const h of this.holes)if(h[3]>HC*2)big=Math.max(big,h[3]);
    this.BC=Math.max(HC*4,big*2);
    for(const h of this.holes)put(h[3]>HC*2?this.bgrid:this.hgrid,h[3]>HC*2?this.BC:HC,h);
    this.hn=this.holes.length;this.hcache=new Map();}
  // Cavities that come within reach of p (body frame).
  nearHoles(x,y,z,reach=HC){
    if(this.hn!==this.holes.length||!this.hgrid)this.rebuild();
    // Answers are cached per grid cell: the query covers the whole cell.
    const C=HC,ci=Math.floor(x/C),cj=Math.floor(y/C),ck=Math.floor(z/C),key=ci+','+cj+','+ck+','+reach;
    let out=this.hcache.get(key);if(out)return out;
    const q=++this.qid;out=[];
    const scan=(g,C,cx,cy,cz)=>{const n=Math.ceil(reach/C)+(C===HC?0:1);
      for(let i=cx-n;i<=cx+n;i++)for(let j=cy-n;j<=cy+n;j++)for(let k=cz-n;k<=cz+n;k++){
        const a=g.get(i+','+j+','+k);if(a)for(const h of a)if(h._q!==q){h._q=q;out.push(h);}}};
    scan(this.hgrid,HC,ci,cj,ck);
    if(this.bgrid.size){const B=this.BC;scan(this.bgrid,B,Math.floor(x/B),Math.floor(y/B),Math.floor(z/B));}
    if(this.hcache.size>4000)this.hcache.clear();
    this.hcache.set(key,out);
    return out;}
  setCaves(list){this.caves=list;this.caveSet=new Set(list);this.rebuild();this.stamp++;this.changed=null;}
  // Many cavities at once (a fracture plane): one index rebuild.
  carveMany(list){
    if(!list.length)return;
    let mx=0;for(const h of list){const [x,y,z,r]=h;this.dug.push(h.slice());mx=Math.max(mx,Math.hypot(x,y,z)+r);}
    this.rebuild();this.stamp++;this.changed=[0,0,0,mx];
  }
  // Add a cavity. One that mostly overlaps an existing one widens it instead.
  carve(c,r){
    const D=this.dug;
    for(const h of D){
      const d=Math.hypot(h[0]-c.x,h[1]-c.y,h[2]-c.z);
      if(d<Math.min(h[3],r)*.25){h[3]=Math.max(h[3],r+d*.5);this.rebuild();this.stamp++;this.changed=[c.x,c.y,c.z,h[3]];return h;}
    }
    // Swallowed by a bigger one: nothing to add. Swallowing smaller ones: drop them.
    for(const h of this.holes) if(Math.hypot(h[0]-c.x,h[1]-c.y,h[2]-c.z)+r<=h[3]) return h;
    for(let i=D.length-1;i>=0;i--){const h=D[i];if(Math.hypot(h[0]-c.x,h[1]-c.y,h[2]-c.z)+h[3]<=r)D.splice(i,1);}
    const h=[c.x,c.y,c.z,r];
    D.push(h);this.rebuild();this.stamp++;this.changed=[c.x,c.y,c.z,r];
    return h;
  }
  // After a blast at c (radius r): rock left thin around it (a pillar, a fin,
  // an overhang between earlier craters) cannot stand the shock. Wherever
  // the rock in a shell around the blast is mostly surrounded by open space,
  // it is knocked down too. Solid ground is left alone.
  erode(c,r,max=6){
    const R=this.body.R,solid=(x,y,z)=>{if(this.holeDist(x,y,z)<=0)return false;const l=Math.hypot(x,y,z)||1;return l<R+this.height(x/l,y/l,z/l,2);};
    const dirs=ERODE_DIRS,probe=r*.55;let n=0;
    for(let k=0;k<40&&n<max;k++){
      const d=dirs[k%dirs.length],s=r*(1.1+1.3*((k*.618)%1));
      const x=c.x+d[0]*s,y=c.y+d[1]*s,z=c.z+d[2]*s;
      if(!solid(x,y,z))continue;
      let m=0;for(const e of dirs)if(solid(x+e[0]*probe,y+e[1]*probe,z+e[2]*probe))m++;
      if(m/dirs.length<.45){this.carve({x,y,z},r*.5);n++;}
    }
    return n;
  }
  // Signed distance to the union of cavities (negative inside one).
  holeDist(x,y,z){
    let d=1e9;
    if(!this.holes.length)return d;
    for(const h of this.nearHoles(x,y,z)){const e=Math.hypot(x-h[0],y-h[1],z-h[2])-h[3];if(e<d)d=e;}
    return d;
  }
  // Floor radius below body-frame point p: the height-field surface, or the
  // bottom of the cavity p is in (open to the sky or not).
  floorR(ux,uy,uz,r,surface){
    let x=Math.min(r,surface);
    if(!this.holes.length)return x;
    const near=this.nearHoles(ux*x,uy*x,uz*x,200);
    if(!near.length)return x;
    // Intervals of the radial line inside cavities, merged downward from x.
    for(let moved=true,guard=0;moved&&guard<16;guard++){
      moved=false;
      for(const h of near){
        const b=ux*h[0]+uy*h[1]+uz*h[2],c=h[0]*h[0]+h[1]*h[1]+h[2]*h[2]-h[3]*h[3],q=b*b-c;
        if(q<=0)continue;
        const s=Math.sqrt(q),lo=b-s,hi=b+s;
        if(x>lo+1e-3&&x<=hi+1e-3){x=lo;moved=true;}
      }
    }
    return x;
  }
  // Solid at body-frame point p (under the surface and outside all cavities)?
  solid(px,py,pz,surfaceR){
    return Math.hypot(px,py,pz)<surfaceR && this.holeDist(px,py,pz)>0;
  }
  // Inside rock: the shortest move back into the nearest cavity, keeping
  // margin from its wall. null when free or far from any cavity.
  pushOut(p,margin,surfaceR){
    if(!this.holes.length || p.length()>=surfaceR)return null;
    let best=null,bd=Infinity;
    for(const h of this.nearHoles(p.x,p.y,p.z,160)){
      const dx=p.x-h[0],dy=p.y-h[1],dz=p.z-h[2],d=Math.hypot(dx,dy,dz),pen=d-(h[3]-margin);
      if(d<h[3]-margin)return null;
      if(pen<bd&&pen<Math.max(3,h[3]*.5)){bd=pen;best=[h,dx,dy,dz,d];}
    }
    if(!best)return null;
    const [h,dx,dy,dz,d]=best,k=(h[3]-margin)/Math.max(d,1e-6)-1;
    return {x:dx*k,y:dy*k,z:dz*k};
  }
  index(c){
    if(c[3]){this.large.push(c);return;}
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
    if(!near && !this.large.length)return h;
    let offset=0;
    if(near)for(const c of near)offset+=profile(x,y,z,c);
    for(const c of this.large)offset+=profile(x,y,z,c);
    return h+offset;
  }
  excavate(terrain,p){
    const center=p.clone().setLength(this.body.R);
    const c=center.toArray();
    this.cuts.push(c);
    this.index(c);
    this.reshape(terrain,c);
  }
  // Crater from excavated volume (m^3) at body-frame point p. The bowl keeps
  // its shape (depth about 0.3 of the radius, volume 0.189 r^3); more volume
  // at the same spot widens and deepens the existing crater.
  crater(terrain,p,volume,maxRadius=Infinity){
    const center=p.clone().setLength(this.body.R).toArray();
    const size=v=>Math.min(maxRadius,6000,Math.cbrt(v/.189));
    let c=this.cuts.find(q=>q[3] && Math.hypot(q[0]-center[0],q[1]-center[1],q[2]-center[2])<Math.max(q[3]*.35,3));
    if(c){
      const old=[...c];
      c[5]=(c[5]||.189*c[3]**3*c[4])+volume;
      const r=size(c[5]);
      if(r<=c[3]+.01)return c;
      c[3]=r;c[4]=1;
      this.reshape(terrain,c,old);
      return c;
    }
    const r=size(volume);
    if(r<1.5)return null;
    c=[...center,r,1,volume];
    this.cuts.push(c);
    this.index(c);
    this.reshape(terrain,c);
    return c;
  }
  reshape(terrain,c,old){
    this.stamp++;this.changed=[c[0],c[1],c[2],c[3]?c[3]:10];
    const delta=old?{c,old}:c;
    const visit=nd=>{
      if(!this.near(nd,c))return;
      if(nd.mesh)this.patch(nd,[delta]);
      nd.kids?.forEach(visit);
    };
    terrain.roots.forEach(visit);
    if(terrain.patch?.mesh)this.patch(terrain.patch,[delta]);
  }
  near(nd,c){
    const r=this.body.R;
    if(c.c)c=c.c;
    return nd.dir.distanceToSquared(new Vector3(c[0],c[1],c[2]).divideScalar(r))<((nd.size*1.3+rad(c)*1.2+2)/r)**2;
  }
  // Patch cached meshes and late worker replies identically, including skirts.
  patch(nd,cuts=this.cuts){
    if(!cuts.length)return;
    const here=cuts.filter(c=>nd.size<=Math.max(768,rad(c.c||c)*64) && this.near(nd,c));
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
      for(const c of here)delta+=c.c?profile(u.x,u.y,u.z,c.c)-profile(u.x,u.y,u.z,c.old):profile(u.x,u.y,u.z,c);
      if(!delta)continue;
      const h=old+delta;
      aux.setX(i,h);
      aux.setZ(i,here.some(c=>(c.c||c)[3])?Math.min(aux.getZ(i),-.18):-Math.min(1,.38+Math.abs(delta)));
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
    // Keep the level-of-detail morph targets in step with the new shape.
    const morph=g.attributes.morph;
    if(morph){
      const W=(a,b)=>(Math.max(0,Math.min(N-1,b))+1)*m+Math.max(0,Math.min(N-1,a))+1;
      const A=new Vector3(),B=new Vector3(),Q=new Vector3();
      for(let y=0;y<m;y++)for(let x=0;x<m;x++){
        const k=y*m+x,a=Math.max(0,Math.min(N-1,x-1)),b=Math.max(0,Math.min(N-1,y-1)),q=W(a,b);
        let s1=q,s2=q;
        if(a&1&&b&1){s1=W(a+1,b-1);s2=W(a-1,b+1);}else if(a&1){s1=W(a-1,b);s2=W(a+1,b);}else if(b&1){s1=W(a,b-1);s2=W(a,b+1);}
        A.fromBufferAttribute(position,s1).add(B.fromBufferAttribute(position,s2)).multiplyScalar(.5).sub(Q.fromBufferAttribute(position,q));
        morph.setXYZ(k,A.x,A.y,A.z);
      }
      morph.needsUpdate=true;
    }
    position.needsUpdate=aux.needsUpdate=normal.needsUpdate=true;
    g.computeBoundingSphere();
  }
}
