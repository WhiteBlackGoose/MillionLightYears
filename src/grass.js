import * as THREE from 'three';
import { V, clock, rng } from './glsl.js';
import { depthOf, shared } from './core.js';
import { N, hash01, faceDir, noise } from './height.js';
import { detailU } from './detail.js';
import { groundMaps } from './ground-maps.js';
import { shU, SHGLSL } from './shadow.js';
import { lamps, HEADLIGHTS } from './headlights.js';

// Additive density bands. The sparse, wider blades continue all the way
// through the foreground. Only the short range band needs curved blades.
// Blades are scattered evenly over each cell (not tufts from one root), so
// the bands read as one continuous sward; farther bands use fewer, wider blades.
const bands = [
  { range: 11, spacing: .24, divisions: 8, blades: 7, curved: true, width: .05, capacity: 20000 },
  { range: 32, spacing: .4, divisions: 4, blades: 7, width: .075, capacity: 30000 },
  { range: 72, spacing: 1.05, divisions: 2, blades: 8, width: .14, capacity: 22000 }
];
// Root and growth, then each terrain corner and its weighted morph vector.
// Store the tile width in the spare component of the first corner.
const stride = 27;
function clump(band) {
  const geo = new THREE.InstancedBufferGeometry();
  const vertices = [], indices = [], r = rng(819);
  for (let k=0;k<band.blades;k++) {
    const a=k*2.4+r.range(-.5,.5), x=Math.cos(a), z=Math.sin(a);
    const bend=r.range(.19,.81), height=r.range(.55,1.2);
    const width=band.width*r.range(.75,1.25);
    // Stratified over the cell: one blade per strip, jittered inside it.
    // Growth scales the blade, not the spread: divide it back out (.36 is
    // the mean growth.z).
    const ox=((k+r.range(.1,.9))/band.blades-.5)*band.spacing/.36, oz=r.range(-.5,.5)*band.spacing/.36;
    const point=(t,w)=>{
      const lean=bend*t*t;
      vertices.push(ox+x*lean-z*w,height*t,oz+z*lean+x*w);
    };
    let i=vertices.length/3;
    point(0,-width); point(0,width);
    if (band.curved && k%2===0) {
      point(.57,-width*.64); point(.57,width*.64);
      indices.push(i,i+1,i+2,i+1,i+3,i+2);
      i+=2;
    }
    point(1,0);
    indices.push(i,i+1,i+2);
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  const buffer=new THREE.InstancedInterleavedBuffer(new Float32Array(stride*band.capacity),stride);
  buffer.setUsage(THREE.DynamicDrawUsage);
  const attribute=(name,size,start)=>
    geo.setAttribute(name,new THREE.InterleavedBufferAttribute(buffer,size,start));
  attribute('root',4,0);
  attribute('growth',4,4);
  attribute('cornerA',4,8);
  attribute('cornerB',3,12);
  attribute('cornerC',3,15);
  attribute('shiftA',3,18);
  attribute('shiftB',3,21);
  attribute('shiftC',3,24);
  geo.instanceCount=0;
  return geo;
}

function grassMaterial(body,env) {
  const leaf=body.plantC || body.B[1];
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide, lights:true,
    uniforms:{
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
      ...shU,...lamps,...detailU,...groundMaps(),
      // Clearings kept free of blades (the lift's plinth and ramp), scene frame.
      uClear:{value:[new THREE.Vector4(),new THREE.Vector4()]},
      uNearD:shared.uNearD,uTm:clock,uHz:env.haze,uHzK:env.hazeK,uPxR:body.terrain.u.uPxR,
      uEye:{value:V()},uOrigin:{value:V()},uUp:{value:V()},uRight:{value:V()},
      uLeaf:{value:leaf},uSoil:{value:body.B[1]},uDry:{value:body.B[2]},
      // The terrain's own sun and sky, so blades and ground are lit alike.
      ...Object.fromEntries(['uCamP','uTau','uSunDir','uSunCol','uRk','uHk','uMie','uHasAtm','uField','uLamp','uLampI'].map(k=>[k,body.terrain.u[k]]))
    },
    vertexShader: /* glsl */`
      precision highp sampler3D;
      uniform float uNearD;
      uniform sampler3D uDA;
      uniform sampler2D uGGravel;
      uniform float uTm,uPxR;
      uniform vec3 uUp,uRight,uOrigin,uLeaf,uSoil,uDry,uEye;
      attribute vec4 root,growth,cornerA;
      attribute vec3 cornerB,cornerC,shiftA,shiftB,shiftC;
      #include <common>
      #include <lights_pars_begin>
      ${SHGLSL}
      ${HEADLIGHTS}
      uniform vec3 uHz;
      uniform vec4 uClear[2];
      uniform vec4 uField;uniform vec3 uLamp;uniform float uLampI;
      uniform float uHzK;
      uniform vec3 uCamP,uTau,uSunDir,uSunCol;uniform float uRk,uHk,uMie,uHasAtm;
      vec3 sunT(vec3 p){float l=length(p),h=max(l-uRk,0.),mu=dot(p/l,uSunDir);float dip=sqrt(2.*h/uRk);return exp(-(uTau+uMie)*exp(-h/uHk)/(max(mu+dip*.4,0.)+.035))*smoothstep(-.05,.07,mu+dip);}
      varying vec3 vLit;
      float morphWeight(vec3 corner){
        float px=cornerA.w*uPxR/max(1.,length(corner-uEye));
        return 1.-smoothstep(250.,380.,px);
      }
      void main(){
        vec3 p=(modelMatrix*vec4(root.xyz,1.)).xyz;
        float d=length(p);
        float fade=1.-smoothstep(.65*root.w,root.w,d);
        if(fade<=0.) {gl_Position=vec4(2.,2.,2.,1.);return;}
        for(int i=0;i<2;i++) if(uClear[i].w>0.&&distance(p,uClear[i].xyz)<uClear[i].w) {gl_Position=vec4(2.,2.,2.,1.);return;}
        // Terrain morphs each corner by its own eye distance. Apply the
        // barycentric weights after that morph, even across a split.
        vec3 shift=shiftA*morphWeight(cornerA.xyz)+shiftB*morphWeight(cornerB)
                  +shiftC*morphWeight(cornerC);
        p+=mat3(modelMatrix)*shift;
        vec3 north=cross(uUp,uRight);
        vec2 blade=mat2(growth.x,growth.y,-growth.y,growth.x)*position.xz;
        vec3 tile=root.xyz+uOrigin;
        float wind=sin(dot(tile,vec3(.48,.27,.39))+uTm*2.1)
                   +.42*sin(dot(tile,vec3(1.3,-.67,.81))+uTm*3.2+growth.x);
        blade.x+=position.y*position.y*(.11*wind+.06);
        float scale=growth.z*fade;
        vec3 vWorld=p+mat3(modelMatrix)*(uUp*position.y+uRight*blade.x+north*blade.y)*scale;
        vec3 axis=abs(uUp);
        vec2 uv=axis.x>max(axis.y,axis.z)?tile.yz:(axis.y>axis.z?tile.zx:tile.xy);
        vec4 grit=textureLod(uGGravel,uv*.5,2.);
        float patchiness=textureLod(uDA,tile/32.,0.).r;
        float tint=clamp(growth.w+.55*(patchiness-.5)+.28*(grit.a-.5),0.,1.);
        // From the ground's colour at the root to the leaf at the tip, so the
        // sward and the soil under it read as one surface.
        vec3 c=mix(uDry,mix(uLeaf,uSoil,.32),.34+.66*tint);
        float tip=clamp(position.y,0.,1.);
        vec3 albedo=mix(uSoil*(.85+.3*grit.b),c,smoothstep(.0,.75,tip))*(.62+.5*tip)*(.75+.25*patchiness);
        // A blade is only a few pixels wide. Sample the cascades and
        // headlights at its vertices so overlapping blades stay cheap.
        vec3 n=mat3(modelMatrix)*uUp;
        // Same light as the terrain shader: sun through the atmosphere,
        // cascaded shadow, and the sky's ambient.
        vec3 pk=uCamP+vWorld*.001,up=normalize(pk);
        vec3 sT=uHasAtm>.5?sunT(pk):vec3(smoothstep(-.015,.03,dot(up,uSunDir)));
        float day=smoothstep(-.18,.3,dot(up,uSunDir));
        vec3 skyc=uHasAtm>.5?(uTau*.9+uMie*.5)/(.35+dot(uTau,vec3(.33))+uMie)*day*.38:vec3(0);
        float cs=sunShadow(vWorld,n),nl=max(dot(n,uSunDir),0.)*(.75+.25*tip)+.08*tip*day;
        vec3 light=uSunCol*sT*nl*cs*1.65+(skyc*mix(.6,1.,cs)+vec3(.010,.012,.018))*(.55+.45*tip);
        // The ship's floodlight and the glow of a suit's or rover's hover
        // field, as on the ground beneath.
        light+=uLampI*(1.-.92*day)*vec3(1.,.85,.65)/(1.+dot(vWorld-uLamp,vWorld-uLamp)/500.)*(.55+.45*tip)*1.3;
        if(uField.w>0.){vec3 dl=uField.xyz-vWorld;float fd=max(0.,1.-dot(dl,dl)/36.);light+=vec3(.09,.82,1.65)*fd*fd*uField.w*(.45+.55*tip);}
        vec3 lit=albedo*(light+headlight(vWorld,n));
        vLit=mix(lit,uHz,1.-exp(-d*uHzK));
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*vWorld,1.);
        gl_Position.z=(2.*${depthOf('gl_Position.w')}-1.)*gl_Position.w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vLit;
      void main(){
        gl_FragColor=vec4(vLit,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// A block always covers the same face coordinates, even when the terrain
// changes LOD. Cache the expensive edited height samples independently of
// the triangle they happen to land on this frame.
function seedBlock(block,body,deadline) {
  const {terrain:T,R,P}=body, {f,x,y,count,band}=block;
  const n=Math.max(1,Math.round(R*Math.PI/(2*count*band.spacing)));
  const seed=P.seed+f*97+band.range, d=[],o={};
  const samples=block.partial??=[];
  const shore=body.type==='ocean';
  for(let j=block.row??0;j<n;j++) {
    // Limit expensive noise queries even on the largest terrain tiles.
    if(j && performance.now()>deadline) {
      block.row=j;
      return;
    }
    for(let i=0;i<n;i++) {
      const a=x*n+i,b=y*n+j;
      const u=(i+hash01(a,b,1,seed))/n,v=(j+hash01(a,b,2,seed))/n;
      faceDir(f,2*(x+u)/count-1,2*(y+v)/count-1,d);
      const h=T.hf(d[0],d[1],d[2],2,o);
      if((P.sea && h<.65) || (shore && h>95) || Math.abs(o.seam)>.13 ||
         Math.abs(d[1])+.42*h/body.hs>(body.snowLine??9)-.055) continue;
      const px=d[0]*(R+h),py=d[1]*(R+h),pz=d[2]*(R+h);
      const patch=noise(px*.16,py*.16,pz*.16,seed);
      const vigor=THREE.MathUtils.clamp((shore ? .62 : o.moist)+patch*.54,0,1);
      if(hash01(a,b,3,seed)>.72+.75*vigor+patch*.2)continue;
      const angle=hash01(a,b,4,seed)*Math.PI*2;
      const height=(.24+.27*vigor)*(.66+.77*hash01(a,b,5,seed));
      samples.push(u,v,Math.cos(angle),Math.sin(angle),height,vigor+.35*(hash01(a,b,6,seed)-.5));
    }
  }
  block.row=0;
  block.partial=null;
  block.samples=new Float32Array(samples);
}

// hf gives the continuous surface. Correct for the actual piecewise-linear
// surface drawn by buildChunk (including its diagonal, skirts and edits).
function projectBlock(block,body,base,rocks) {
  const {node,div,x,y,samples,band}=block;
  const {position,aux,morph}=node.mesh.geometry.attributes;
  const origin=node.dir.clone().multiplyScalar(body.R);
  const a=V(),b=V(),c=V(),p=V(),normal=V(),edits=body.terrain.edits;
  const data=new Float32Array(samples.length/6*stride);
  const row=N+2;
  // Only test against stones near this block. Use the same bounds as contact.
  const nearby=[];
  for(const set of rocks)for(const surface of set.surfaces??[]) {
    if(block.bound.intersectsSphere(surface.bound))nearby.push(surface);
  }
  let offset=0;
  roots: for(let i=0;i<samples.length;i+=6) {
    const u=(x%div+samples[i])*(N-1)/div,v=(y%div+samples[i+1])*(N-1)/div;
    let j=(Math.floor(v)+1)*row+Math.floor(u)+1,du=u%1,dv=v%1,step=1;
    if(du+dv>1) { j+=row+1; du=1-du; dv=1-dv; step=-1; }
    const k=j+step,l=j+step*row;
    if(Math.min(aux.getZ(j),aux.getZ(k),aux.getZ(l))<0 ||
       Math.max(aux.getZ(j),aux.getZ(k),aux.getZ(l))>.18 ||
       (body.P.sea && Math.min(aux.getX(j),aux.getX(k),aux.getX(l))<=0))continue;
    a.fromBufferAttribute(position,j);
    b.fromBufferAttribute(position,k).sub(a);
    c.fromBufferAttribute(position,l).sub(a);
    normal.crossVectors(b,c).normalize();
    if(normal.dot(node.dir)<.934)continue;
    p.copy(origin).add(a).addScaledVector(b,du).addScaledVector(c,dv);
    if(edits.holes.length && edits.holeDist(p.x,p.y,p.z)<.4)continue;
    p.sub(base);
    for(const rock of nearby) {
      if(rock.bound.containsPoint(p) &&
         rock.geometry.boundingBox.containsPoint(a.copy(p).applyMatrix4(rock.inverse)))continue roots;
    }
    p.toArray(data,offset);
    data[offset+3]=band.range*(.72+.28*Math.abs(samples[i+2]));
    for(let n=0;n<4;n++)data[offset+4+n]=samples[i+2+n];
    a.fromBufferAttribute(position,j).add(origin).sub(base).toArray(data,offset+8);
    data[offset+11]=node.size;
    b.add(a).toArray(data,offset+12);
    c.add(a).toArray(data,offset+15);
    a.fromBufferAttribute(morph,j).multiplyScalar(1-du-dv).toArray(data,offset+18);
    b.fromBufferAttribute(morph,k).multiplyScalar(du).toArray(data,offset+21);
    c.fromBufferAttribute(morph,l).multiplyScalar(dv).toArray(data,offset+24);
    offset+=stride;
  }
  block.data=data.subarray(0,offset);
  block.geometry=node.mesh.geometry;
  block.version=position.version;
}

export class Grass {
  constructor(body,env,sets) {
    this.rocks=sets.filter(s=>s.g===0 && s.surface);
    this.body=body;
    this.group=new THREE.Group();
    this.material=grassMaterial(body,env);
    this.layers=bands.map(band=>{
      const mesh=new THREE.Mesh(clump(band),this.material);
      mesh.frustumCulled=false;
      this.group.add(mesh);
      return {band,geo:mesh.geometry,blocks:new Map(),active:[],next:[]};
    });
  }

  update(cam,base,alt,speed) {
    this.group.visible=alt<72 && speed<70;
    if(!this.group.visible)return;
    this.cam=cam;
    this.base=base;
  }

  filterView(planes) {
    if(!this.group.visible)return;
    const {cam,base,body}=this,T=body.terrain;
    const u=this.material.uniforms;
    const reset=this.anchor!==base;
    const edited=this.stamp!==T.edits.stamp;
    if(edited) {
      this.stamp=T.edits.stamp;
      // Preserve placements outside edits. Recheck caves, and resample
      // any terrain whose vertices GroundEdits actually displaced.
      for(const {blocks} of this.layers)for(const block of blocks.values()) {
        if(block.partial || block.version!==block.geometry?.attributes.position.version) {
          block.row=0;
          block.samples=block.partial=null;
        }
        block.geometry=null;
        block.data=null;
      }
    }
    if(reset) {
      this.anchor=base;
      u.uOrigin.value.copy(base).multiplyScalar(1/512).floor().multiplyScalar(-512).add(base);
      const up=u.uUp.value.copy(base).normalize();
      u.uRight.value.copy(Math.abs(up.y)>.9?V(1,0,0):V(0,1,0)).cross(up).normalize();
      for(const layer of this.layers)layer.blocks.clear();
    }
    const dir=cam.clone().normalize(),R=body.R,local=u.uEye.value.copy(cam).sub(base);
    // Visit just the nearby rendered leaves of the terrain quadtree.
    // Increase subdivisions on coarser nodes to keep block keys stable.
    const jobs=[],sphere=new THREE.Sphere(),center=V();
    const visit=node=>{
      if(node.dir.distanceToSquared(dir)*R*R>(76+node.size)**2)return;
      if(!node.mesh?.visible) {node.kids?.forEach(visit);return;}
      if(!node.mesh.layers.isEnabled(0) || node.size>128)return;
      const pos=node.mesh.geometry.attributes.position;
      center.copy(node.dir).multiplyScalar(R).sub(base);
      for(const layer of this.layers) {
        const {band,blocks}=layer,scale=2**(T.maxL-node.l);
        const div=band.divisions*scale, size=node.size/div;
        if(div>N-1)continue;
        if(node.dir.distanceToSquared(dir)*R*R>(band.range+node.size)**2)continue;
        const count=div*2**node.l;
        for(let j=0;j<div;j++) for(let i=0;i<div;i++) {
          const col=Math.round((i+.5)*(N-1)/div)+1,row=Math.round((j+.5)*(N-1)/div)+1;
          sphere.center.fromBufferAttribute(pos,row*(N+2)+col).add(center);
          sphere.radius=size*.88+1;
          const distance=sphere.center.distanceTo(local);
          if(distance>band.range+sphere.radius || !planes.intersectsSphere(sphere))continue;
          const x=node.x*div+i,y=node.y*div+j;
          const key=(node.f*count+y)*count+x;
          let block=blocks.get(key);
          if(!block) {
            block={f:node.f,x,y,count,band,bound:sphere.clone()};
            blocks.set(key,block);
          }
          block.node=node; block.div=div; block.distance=distance;
          block.last=T.frame;
          layer.next.push(block);
          if(!block.samples)jobs.push(block);
        }
      }
    };
    for(const layer of this.layers)layer.next.length=0;
    T.roots.forEach(visit);
    // Amortize arrivals, especially the first view after landing/teleport.
    // A backlog (just arrived, teleported) fills in fast; then a trickle.
    const end=performance.now()+(jobs.length>24 ? 2.5 : .8);
    jobs.sort((a,b)=>a.distance-b.distance);
    for(const block of jobs) {
      seedBlock(block,body,end);
      if(performance.now()>end)break;
    }
    for(const layer of this.layers) {
      const {geo,blocks,next,active}=layer;
      let dirty=reset || edited || active.length!==next.length;
      for(let i=0;i<next.length;i++) {
        const block=next[i];
        if(block.samples && block.geometry!==block.node.mesh.geometry) {
          projectBlock(block,body,base,this.rocks);
          dirty=true;
        }
        if(active[i]!==block)dirty=true;
      }
      if(!dirty)continue;
      layer.active=next; layer.next=active;
      for(const [key,b] of blocks)if(T.frame-b.last>240)blocks.delete(key);
      const buffer=geo.attributes.root.data;
      let offset=0;
      for(const block of next)if(block.data && offset+block.data.length<=buffer.array.length) {
        buffer.array.set(block.data,offset);
        offset+=block.data.length;
      }
      geo.instanceCount=offset/stride;
      buffer.clearUpdateRanges();
      if(offset) {buffer.addUpdateRange(0,offset);buffer.needsUpdate=true;}
    }
  }

  dispose() {
    this.group.removeFromParent();
    for(const {geo} of this.layers)geo.dispose();
    this.material.dispose();
  }
}
