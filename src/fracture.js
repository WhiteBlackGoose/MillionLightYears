import {BufferGeometry,Float32BufferAttribute,Matrix4,Quaternion,Vector3} from 'three';
import {indexRows} from './contact.js';
import {balancesOn,settleRock} from './rock-fall.js';

export const cutRadius=4.2;
const vec=(...a)=>new Vector3(...a);

// Sample along local X. The open ends of pillars and the feet of arches
// are below ground. Signed crossings take the union of overlapping strata.
function sample(set,matrix) {
  const geo=set.m.geometry, pos=geo.attributes.position, index=geo.index;
  if(!geo.boundingBox)geo.computeBoundingBox();
  const origin=vec(),rotation=new Quaternion(),scale=vec();
  matrix.decompose(origin,rotation,scale);
  const size=geo.boundingBox.getSize(vec()).multiply(scale);
  // Bound both the work per impact and the loss of detail on larger cliffs.
  const extent=Math.max(size.x,size.y,size.z);
  const step=Math.max(.22,extent/84,Math.min(.62,extent/64));
  const min=geo.boundingBox.min.clone().multiply(scale).addScaledVector(vec(1.49,1.52,1.47),-step);
  const dims=size.toArray().map(n=>Math.ceil(n/step)+4);
  const [nx,ny,nz]=dims, rows=new Array(ny*nz);
  const cells=new Uint8Array(nx*ny*nz);
  const read=(out,i)=>out.fromBufferAttribute(pos,index?index.getX(i):i)
    .multiply(scale).sub(min).divideScalar(step);
  const a=vec(),b=vec(),c=vec();
  for(let i=0;i<(index?.count??pos.count);i+=3){
    read(a,i);read(b,i+1);read(c,i+2);
    const y0=Math.ceil(Math.min(a.y,b.y,c.y)),y1=Math.max(a.y,b.y,c.y);
    const z0=Math.ceil(Math.min(a.z,b.z,c.z)),z1=Math.max(a.z,b.z,c.z);
    b.sub(a);c.sub(a);
    const det=b.y*c.z-b.z*c.y;
    if(Math.abs(det)<1e-10)continue;
    for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++){
      const u=((y-a.y)*c.z-(z-a.z)*c.y)/det;
      const w=((z-a.z)*b.y-(y-a.y)*b.z)/det;
      if(u<0 || w<0 || u+w>1)continue;
      (rows[y+ny*z]??=[]).push([a.x+b.x*u+c.x*w,Math.sign(det)]);
    }
  }
  for(let i=0;i<rows.length;i++){
    const row=rows[i];
    if(!row)continue;
    row.sort((a,b)=>a[0]-b[0]);
    let winding=0;
    for(let j=0;j+1<row.length;j++){
      winding+=row[j][1];
      if(winding)cells.fill(1,i*nx+Math.ceil(row[j][0]),i*nx+Math.ceil(row[j+1][0]));
    }
  }
  const m=new Matrix4().makeRotationFromQuaternion(rotation)
    .setPosition(min.applyQuaternion(rotation).add(origin));
  return {stone:set.id,dims,step,m:m.toArray(),cells};
}

// Only damaged instances need storage. Encode alternating empty/solid runs
// in grid order so a broad slab costs roughly two bytes per scanline.
function pack(cells){
  let bytes='',last=0,len=0;
  function flush(){
    while(len>=128){bytes+=String.fromCharCode((len&127)|128);len>>=7;}
    bytes+=String.fromCharCode(len);
  }
  for(let i=0;i<cells.length;i++){
    const cell=cells[i];
    if(cell!==last){flush();len=0;last=cell;}
    len++;
  }
  flush();
  return btoa(bytes);
}
function unpack({dims:[x,y,z],runs}){
  const cells=new Uint8Array(x*y*z),bytes=atob(runs);
  let p=0,solid=false,n=0,shift=0;
  for(let i=0;i<bytes.length;i++){
    const c=bytes.charCodeAt(i);
    n|=(c&127)<<shift;
    if(c&128){shift+=7;continue;}
    if(solid)cells.fill(1,p,p+n);
    p+=n;solid=!solid;n=shift=0;
  }
  return cells;
}

function gap(body,p){
  const r=p.length();
  return r-body.R-body.terrain.hf(p.x/r,p.y/r,p.z/r,2);
}
function position(grid,i,out){
  const [nx,ny]=grid.dims;
  return out.set(i%nx,Math.floor(i/nx)%ny,Math.floor(i/(nx*ny))).multiplyScalar(grid.step);
}

// Find connected masses, stopping at a badly undercut load-bearing layer.
// A whole layer has to lose most of its area, so a scratch on one leg of a
// large arch can't sever all its other supports.
function islands(grid,body,matrix,neck){
  const {cells,dims:[nx,ny],step}=grid,plane=nx*ny;
  const offsets=[1,-1,nx,-nx,plane,-plane],queue=new Int32Array(cells.length);
  const pieces=[],rooted=[],p=vec();
  const down=vec().setFromMatrixPosition(matrix).negate().transformDirection(matrix.clone().invert());
  const floorOffset=offsets.reduce((best,d,i)=>{
    const score=down.getComponent(i>>1)*Math.sign(d);
    return score>best.score?{d,score}:best;
  },{score:-1}).d;
  for(let i=0;i<cells.length;i++){
    if(cells[i]!==1)continue;
    let end=1,embedded=0;
    const contacts=[],center=vec();
    queue[0]=i;cells[i]=2;
    for(let k=0;k<end;k++){
      const id=queue[k],y=Math.floor(id/nx)%ny;
      // Buried foundations hold fast. For shallow contacts, check that
      // the footprint actually supports the mass before anchoring it.
      if(embedded<4){
        center.add(position(grid,id,p));
        if(!cells[id+floorOffset]){
          const depth=gap(body,p.applyMatrix4(matrix));
          if(depth < -step*.5)embedded++;
          if(depth<=step*.75)contacts.push(position(grid,id,vec()));
        }
      }
      for(const d of offsets){
        if(cells[id+d]!==1)continue;
        if(neck>=0 && ((d===nx && y===neck)||(d===-nx && y===neck+1)))continue;
        cells[id+d]=2;
        queue[end++]=id+d;
      }
    }
    if(embedded>=4 || balancesOn(contacts,center.divideScalar(end),down,step)){
      for(let j=0;j<end;j++)rooted.push(queue[j]);
    }else if(end>=3 && end*step**3>.075)pieces.push(queue.slice(0,end));
  }
  return {rooted,pieces};
}

// Keep the extreme voxels along each set of parallel rays. This retains
// corners and ridges while bounding the number of terrain probes per pose.
function fall(grid,ids,body,matrix,rooted){
  const center=vec(),p=vec(),step=grid.step;
  const lo=vec(Infinity,Infinity,Infinity),hi=vec(-Infinity,-Infinity,-Infinity);
  for(const id of ids){
    position(grid,id,p);
    center.add(p);lo.min(p);hi.max(p);
  }
  center.divideScalar(ids.length);
  const span=hi.sub(lo),pitch=Math.max(step,Math.max(span.x,span.y,span.z)/16);
  const rays=new Map(),hull=new Set();
  for(const id of ids){
    position(grid,id,p).sub(lo).divideScalar(pitch);
    for(let d=0;d<3;d++){
      const key=d*1024+Math.round(p.getComponent((d+1)%3))+32*Math.round(p.getComponent((d+2)%3));
      const ray=rays.get(key),v=p.getComponent(d);
      if(!ray)rays.set(key,{low:v,high:v,a:id,b:id});
      else if(v<ray.low){ray.low=v;ray.a=id;}
      else if(v>ray.high){ray.high=v;ray.b=id;}
    }
  }
  for(const ray of rays.values()){hull.add(ray.a);hull.add(ray.b);}
  const points=Array.from(hull,id=>position(grid,id,vec()));
  const roots=function*(){for(const id of rooted)yield position(grid,id,p);};
  return settleRock(body,center.clone().applyMatrix4(matrix),new Quaternion().setFromRotationMatrix(matrix),
    center,step,step*Math.cbrt(ids.length),points,roots());
}

// radius: metres (a missile's crater); by default the hover's fixed cut.
export function fracture(set,data,matrix,impact,body,radius){
  const grid=data?{...data,cells:unpack(data),m:matrix.toArray()}:sample(set,matrix);
  const {cells,step,dims,stone}=grid,[nx,ny]=dims;
  const pose=new Matrix4().fromArray(grid.m),local=impact.clone().applyMatrix4(pose.clone().invert()),cr=radius?radius/pose.getMaxScaleOnAxis():cutRadius,ck=cr/cutRadius;
  const before=new Uint32Array(ny),lost=new Uint32Array(ny),p=vec();
  let removed=0;
  for(let i=0;i<cells.length;i++)if(cells[i]){
    const y=Math.floor(i/nx)%ny;
    before[y]++;
    const d2=position(grid,i,p).distanceToSquared(local);
    if(d2>cr**2*1.25)continue;
    const edge=cr+(.24*Math.sin(p.x*2/ck+p.y/ck)+.18*Math.cos((3*p.z-p.x)/ck))*ck;
    if(d2<edge*edge){cells[i]=0;lost[y]++;removed++;}
  }
  if(!removed)return null;
  const sections=data?.sections??Array.from(before);
  let neck=-1,weakest=.69;
  for(let y=0;y<ny;y++){
    if(!lost[y] || !sections[y])continue;
    const ratio=1-(before[y]-lost[y])/sections[y];
    if(ratio>weakest && ratio<1){weakest=ratio;neck=y;}
  }
  const {rooted,pieces}=islands(grid,body,pose,neck);
  const out=[];
  function save(ids,m,motion){
    // Crop separated blocks so a chip no longer pays for the parent's grid.
    let shape=dims;
    if(motion){
      const min=vec(Infinity,Infinity,Infinity),max=vec(-Infinity,-Infinity,-Infinity);
      for(const i of ids){
        p.set(i%nx,Math.floor(i/nx)%ny,Math.floor(i/(nx*ny)));
        min.min(p);max.max(p);
      }
      min.addScalar(-1);
      shape=max.sub(min).addScalar(2).toArray();
      const offset=min.x+nx*(min.y+ny*min.z);
      const shift=min.multiplyScalar(step);
      motion.center.sub(shift);
      m=new Matrix4().fromArray(m).multiply(new Matrix4().makeTranslation(shift)).toArray();
      const mask=new Uint8Array(shape[0]*shape[1]*shape[2]);
      for(const i of ids){
        const j=i-offset;
        mask[j%nx+shape[0]*(Math.floor(j/nx)%ny+shape[1]*Math.floor(j/(nx*ny)))]=1;
      }
      out.push({data:{stone,step,dims:shape,m,runs:pack(mask)},motion});
    }else{
      const mask=new Uint8Array(cells.length);
      for(const i of ids)mask[i]=1;
      out.push({data:{stone,step,dims,m,runs:pack(mask),sections}});
    }
  }
  if(rooted.length)save(rooted,grid.m);
  for(const ids of pieces){
    const {m,motion}=fall(grid,ids,body,pose,rooted);
    save(ids,m,motion);
  }
  return out;
}

// Surface nets. Each exposed face contributes its centre to four shared
// vertices. Averaging the crossings softens the grid without closing holes.
export function stoneMesh(data,source){
  const cells=unpack(data),{step,dims:[nx,ny]}=data;
  const strides=[1,nx,nx*ny],map=new Int32Array(cells.length).fill(-1);
  const positions=[],indices=[],count=[],p=vec();
  const rows=new Uint32Array(cells.length/nx+1),columns=[];
  function vertex(i){
    let k=map[i];
    if(k<0){
      k=map[i]=count.length;
      count.push(0);positions.push(0,0,0);
    }
    count[k]++;
    positions[k*3]+=p.x;positions[k*3+1]+=p.y;positions[k*3+2]+=p.z;
    return k;
  }
  for(let i=0;i<cells.length;i++){
    if(i%nx===0)rows[i/nx]=columns.length;
    if(!cells[i])continue;
    for(let d=0;d<3;d++)for(let sign=-1;sign<=1;sign+=2){
      const offset=strides[d];
      if(cells[i+offset*sign])continue;
      columns.push(i%nx);
      position(data,i,p);
      p.setComponent(d,p.getComponent(d)+sign*step*.5);
      const j=sign>0?i:i-offset,u=strides[(d+1)%3],w=strides[(d+2)%3];
      const a=vertex(j),b=vertex(j-u),c=vertex(j-u-w),e=vertex(j-w);
      if(sign>0)indices.push(a,b,c,a,c,e);
      else indices.push(a,e,c,a,c,b);
    }
  }
  for(let k=0;k<positions.length;k++)positions[k]/=count[Math.floor(k/3)];
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  rows[rows.length-1]=columns.length;
  indexRows(geo,rows,Uint8Array.from(columns),ny,step);
  geo.computeVertexNormals();
  // Retain the source palette and material, including the planet-specific
  // mineral inlays and procedural stone shader.
  const color=source.attributes.color;
  if(color){
    const colors=[],v=vec();
    for(let i=0;i<count.length;i++){
      const {x,y,z}=p.fromArray(positions,i*3);
      const band=Math.floor(2.4*y/step+.9*Math.sin(x+z));
      const k=Math.abs(Math.imul(band,7919))%color.count;
      v.fromBufferAttribute(color,k).multiplyScalar(.86+.1*Math.sin(x*3+z*2));
      colors.push(v.x,v.y,v.z);
    }
    geo.setAttribute('color',new Float32BufferAttribute(colors,3));
  }
  return geo;
}
