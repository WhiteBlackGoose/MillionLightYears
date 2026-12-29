// Model everything on the station survey grid (metres). Local +Y is the
// shaft of a lathe, +Z the face of a cabinet, +X along a tunnel.
import { flood, FLOOD } from './flood-light.js';
import { lamps, HEADLIGHTS } from '../../headlights.js';
import * as T from 'three';
import { polar } from '../plan.js';
import { clock } from '../../glsl.js';
import { NEARZ } from '../../core.js';
import { join, hullFrom, grain, hullHead, hullRelief, hullBody } from '../surface.js';

export const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z);
export const tau = Math.PI*2, deg = tau/360, both = [-1,1];
export const W=0xeeeade, P=0xb9c6d1, S=0x8796a7, D=0x3c4958, K=0x141d2a,
  O=0xf15b22, G=0xe7a446, C=0xb96b40, I=0x7adfff, R=0xff4121, M=0x5bf4ca;
export const TILE=1, METAL=2, LAMP=3, BLINK=4, CELL=5, HOT=6, GLASS=7, CORE=8;

// A single material per rigid part, including its running lights. UVs are
// in metres, except on panes (normalised). Fade seams before they alias.
// clear: for the window panes. { value: 1 } lets one see through those nearby
// (the rooms behind them are there then); further off they only glow.
export const CLEAR = { from: 26, to: 38 };
export function paint(thrust, clear) {
  const mat = hullFrom(join(new T.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.45})));
  mat.onBeforeCompile = shader => {
    shader.uniforms.uThrust = thrust; shader.uniforms.uGrain = { value: grain().a };
    shader.uniforms.uSeconds = clock; Object.assign(shader.uniforms, flood, lamps); if (clear) shader.uniforms.uClearPane = clear;
    shader.vertexShader = 'attribute float finishId; varying vec3 vSurface,vPlace;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vSurface = vec3(uv,finishId);')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vec4 placed=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n placed=instanceMatrix*placed;\n#endif\n vPlace=(modelMatrix*placed).xyz;')
      .replace('#include <logdepthbuf_vertex>', `#ifdef ABOARD\n${NEARZ}\n#else\n#include <logdepthbuf_vertex>\n#endif`);
    shader.fragmentShader = /* glsl */`
    varying vec3 vSurface,vPlace;
${FLOOD}
${HEADLIGHTS}
    uniform float uThrust,uSeconds;${clear ? 'uniform float uClearPane;' : ''}
    float lot(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
    float seam(vec2 p,float w){
      vec2 a=fwidth(p)+.0001,d=abs(fract(p+.5)-.5);
      vec2 q=(1.-smoothstep(vec2(w),vec2(w)+a*.8,d))*min(vec2(1.),w*2./a);
      return max(q.x,q.y);
    }

#ifdef RICH
${hullHead.replace('faceDirection', '1.')}
#ifdef RELIEF
${hullRelief}
#else
const float gR=0.;
#endif
#endif
    `+shader.fragmentShader.replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
      vec2 st=vSurface.xy,st0=st;
      float kind=floor(vSurface.z+.5),shine=.33,rough=.44,glow=.033,sunIn=1.;
#if defined(RICH) && defined(RELIEF)
      vec2 sx=dFdx(st),sy=dFdy(st);vec3 ax=-dFdx(vViewPosition),ay=-dFdy(vViewPosition);
      if(kind==1.){float q=max(length(sx),length(sy));gR=1.-smoothstep(.007,.013,q);
        if(gR>0.)st=relief(st,sx,sy,ax,ay,normalize(vViewPosition),
#if NUM_DIR_LIGHTS > 0
          directionalLights[0].direction
#else
          vec3(0.)
#endif
          ,gR,sunIn);}
#endif
      if(kind==1.){
        vec2 p=st/vec2(1.55,2.4);
        float px=max(fwidth(p.x),fwidth(p.y));
        p.x+=mod(floor(p.y),2.)*.5;
        float id=lot(floor(p));
        float line=seam(p,.007);
        vec2 e=.5-abs(fract(p)-.5);
        float fastener=1.-smoothstep(.012,.019+px,length(e-vec2(.054,.034)));
        vec2 tag=abs(fract(p)-vec2(.76,.11));
        float mark=step(max(tag.x*.31,tag.y),.016)*step(.73,id);
        diffuseColor.rgb*=(1.-(.56*line+.53*fastener+.48*mark)*(1.-smoothstep(.03,.23,px)))
                    *(1.+(id-.5)*.18*(1.-smoothstep(.26,1.,px)));
        rough=.42+.15*id;
      } else if(kind==2.){shine=.75;rough=.32;}
      else if(kind==3.)glow=2.7;
      else if(kind==4.)glow=.27+7.*step(.82,cos(uSeconds*4.9));
      else if(kind==5.){
        vec2 p=st/vec2(.29,.325);
        float px=max(fwidth(p.x),fwidth(p.y));
        vec2 id=floor(p);
        diffuseColor.rgb*=1.+(lot(id)-.5)*.46*(1.-smoothstep(.3,1.,px));
        float grid=seam(p,.017)+seam(p/vec2(4.,7.),.016);
        diffuseColor.rgb+=vec3(.11,.155,.19)*grid;
        shine=.62;rough=.23;glow=.17;
      }
      else if(kind==6.)glow=.02+min(uThrust*1.35,1.3);
      else if(kind==7.){
        vec2 q=abs(st);
        float top=smoothstep(.04,.9,st.y);
        float rib=seam(vec2(st.x*2.5+.25,st.y*1.4+.12),.026);
        glow=(.34+.97*top)*(1.-.45*rib)*(1.-.67*smoothstep(.72,1.,max(q.x,q.y)));
        shine=.55;rough=.16;
        ${clear ? `diffuseColor.a=1.-uClearPane*(1.-smoothstep(${CLEAR.from}.,${CLEAR.to}.,length(vViewPosition)));if(diffuseColor.a<.01)discard;` : ''}
      }
      else if(kind==8.){diffuseColor.rgb*=.067+min(uThrust*2.,1.);glow=6.*uThrust;}
#ifdef RICH
${hullBody}
#endif
    `).replace('#include <logdepthbuf_fragment>', '#ifndef ABOARD\n#include <logdepthbuf_fragment>\n#endif')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=sunIn;reflectedLight.directSpecular*=sunIn;\n{vec3 nw=inverseTransformDirection(normal,viewMatrix);reflectedLight.directDiffuse+=diffuseColor.rgb*floods(vPlace,nw);if(uLampOrigin.w>.5)reflectedLight.directDiffuse+=diffuseColor.rgb*headlight(vPlace,nw);}')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=shine;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(rough,.05,1.);diffuseColor.rgb=max(diffuseColor.rgb,vec3(0.));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#ifdef RICH\nif(gH!=0.)normal=lift(-vViewPosition,normal,gH);\n#ifdef RELIEF\nnormal=normalize(normal+gT);\n#endif\n#endif')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*glow;');
  };
  if (clear) { mat.transparent = true; mat.customProgramCacheKey = () => 'pane'; }
  return mat;
}

const tint = new Map(), yAxis=V(0,1,0), tmp=V(), norm=V();
function colour(c) {
  if (!tint.has(c)) tint.set(c,new T.Color(c));
  return tint.get(c);
}
// Sides for something round of radius r, so that its outline stays within 14 mm
// of a true circle (thin struts: as they are). A multiple of n: corners that meet other parts stay put.
export function sides(r,n,part=1) {
  if(r<.13) return n;
  const want=Math.min(56,Math.PI/Math.acos(1-.014/r))*part;
  return n*Math.max(1,Math.ceil(want/n-.15));
}
const shapes = new Map();
function cached(key,make) {
  if (!shapes.has(key)) shapes.set(key,make());
  return shapes.get(key);
}
class Buffer {
  constructor(size) {
    this.count=0; this.used=0;
    this.data=new Float32Array(size*12);
    this.index=new Uint32Array(size*4);
    this.coarse=[]; // the same shapes from far off, by fewer of their corners
  }
  vertex(p,n,col,kind,u,v) {
    let i=this.count*12;
    if (i===this.data.length) {
      const d=new Float32Array(i*2); d.set(this.data); this.data=d;
    }
    const a=this.data;
    a[i++]=p.x; a[i++]=p.y; a[i++]=p.z;
    a[i++]=n.x; a[i++]=n.y; a[i++]=n.z;
    a[i++]=col.r; a[i++]=col.g; a[i++]=col.b;
    a[i++]=u; a[i++]=v; a[i]=kind;
    return this.count++;
  }
  tri(a,b,c,far=true) {
    if(this.used+3>this.index.length) {
      const idx=new Uint32Array(this.index.length*2); idx.set(this.index); this.index=idx;
    }
    this.index[this.used++]=a; this.index[this.used++]=b; this.index[this.used++]=c;
    if(far) this.coarse.push(a,b,c);
  }
  geometry() {
    const g=new T.BufferGeometry(), data=new T.InterleavedBuffer(this.data.subarray(0,this.count*12),12);
    for(const [name,n,k] of [['position',3,0],['normal',3,3],['color',3,6],['uv',2,9],['finishId',1,11]])
      g.setAttribute(name,new T.InterleavedBufferAttribute(data,n,k));
    g.setIndex(new T.BufferAttribute(this.index.slice(0,this.used),1));
    return g;
  }
}

// The triangles of the plainer shape, by the corners of the finer one: those are among them.
function thinned(g,plain) {
  if(!plain) return g;
  const key=(a,i)=>['position','normal'].map(k=>[0,1,2].map(j=>Math.round(a.attributes[k].getComponent(i,j)*1e4)||0)).join(), at=new Map();
  for(let i=0;i<g.attributes.position.count;i++) at.set(key(g,i),i);
  const thin=Array.from(plain.index.array,i=>at.get(key(plain,i)));
  if(!thin.includes(undefined)) g.userData.thin=thin;
  return g;
}
// Both sets of triangles in one list; how far off the camera is says which is drawn.
const eye=V(), box=new T.Box3(), back=new T.Matrix4(), PLAIN=30;
function simplify(m,coarse) {
  const g=m.geometry, fine=g.index.array;
  if(coarse.length>fine.length*.85) return;
  const all=new Uint32Array(fine.length+coarse.length); all.set(fine); all.set(coarse,fine.length);
  g.setIndex(new T.BufferAttribute(all,1)); g.computeBoundingBox(); g.setDrawRange(0,fine.length); g.userData.fine=fine.length;
  m.onBeforeRender=(r,s,camera)=>{
    // Straight from the middle line of the ship: masts and booms reach further, but are thin.
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(back.copy(m.matrixWorld).invert());
    box.copy(g.boundingBox); box.min.x=Math.max(box.min.x,-22); box.max.x=Math.min(box.max.x,22); box.min.z=Math.max(box.min.z,-22); box.max.z=Math.min(box.max.z,22);
    if(box.distanceToPoint(eye)>PLAIN) g.setDrawRange(fine.length,coarse.length); else g.setDrawRange(0,fine.length);
  };
}

export class Yard {
  constructor(buffer=new Buffer(8192), frame=new T.Matrix4()) {
    this.b=buffer; this.f=frame;
  }
  static sized(n) { return new Yard(new Buffer(n)); }
  at(p, yaw=0, pitch=0, roll=0) {
    const rot=typeof yaw==='number' ? new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ')) : yaw;
    return new Yard(this.b,this.f.clone().multiply(rot.setPosition(p)));
  }
  rad(a,r=0,y=0) { return this.at(polar(a,r,y),a); }
  axis(p,d) { return this.at(p,new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(yAxis,d))); }
  mesh(parent,material,name) {
    const g=this.b.geometry();
    const m=this.b.used>60000?spatialBatch(g,material):new T.Mesh(g,material);
    simplify(m,this.b.coarse);
    m.name=name; parent.add(m); return m;
  }
  put(g,m,c,k=0,u=1,v=1) {
    const {position:p,normal:n,uv}=g.attributes, col=colour(c);
    const base=this.b.count, normal=new T.Matrix3().getNormalMatrix(m);
    for (let i=0;i<p.count;i++) {
      tmp.fromBufferAttribute(p,i).applyMatrix4(m);
      norm.fromBufferAttribute(n,i).applyNormalMatrix(normal);
      this.b.vertex(tmp,norm,col,k,uv.getX(i)*u,uv.getY(i)*v);
    }
    const idx=g.index, thin=g.userData.thin;
    if(thin) for(const i of thin) this.b.coarse.push(base+i);
    for(let i=0;i<(idx?.count??p.count);i+=3)
      if(idx) this.b.tri(base+idx.getX(i),base+idx.getX(i+1),base+idx.getX(i+2),!thin);
      else this.b.tri(base+i,base+i+1,base+i+2);
  }
  box(c,x,y,z,w,h,d,k=0) {
    const m=this.f.clone().multiply(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
    this.put(cached('box',()=>new T.BoxGeometry()),m,c,k,w,h);
  }
  ball(c,x,y,z,r,h=r,n=20,k=METAL) {
    n=sides(Math.max(r,h),n);
    const m=this.f.clone().multiply(new T.Matrix4().makeScale(r,h,r).setPosition(x,y,z));
    this.put(cached('b'+n,()=>new T.SphereGeometry(1,n,Math.ceil(n*.6))),m,c,k,tau*r,Math.PI*h);
  }
  cyl(c,y,h,r,top=r,n=16,k=0) {
    const few=n;
    if(n>6) n=sides(Math.max(r,top),n); // up to six: meant to have corners
    const m=this.f.clone().multiply(new T.Matrix4().makeScale(r,h,r).setPosition(0,y,0));
    this.put(cached('c'+n+':'+top/r+':'+few,()=>thinned(new T.CylinderGeometry(top/r,1,1,n),n>few?new T.CylinderGeometry(top/r,1,1,few):null)),m,c,k,tau*r,h);
  }
  rod(c,a,b,r,top=r,n=7,k=METAL) {
    const d=b.clone().sub(a), l=d.length();
    n=Math.max(7,n);
    this.axis(a,d.divideScalar(l)).cyl(c,l*.5,l,r,top,n,k);
  }
  pipe(c,points,r,n=5) {
    this.put(new T.TubeGeometry(new T.CatmullRomCurve3(points,false,'catmullrom',.23),points.length*6,r,sides(r,Math.max(7,n))),this.f,c,METAL);
  }
  // Flat or smoothly turned quad. Points wound CCW when viewed from outside.
  face(c,a,b,d,e,k=0,ns=null) {
    const col=colour(c), l=a.distanceTo(b), h=a.distanceTo(e);
    const N=ns||[b.clone().sub(a).cross(e.clone().sub(a)).normalize()];
    const start=this.b.count;
    let i=0;
    for(const p of [a,b,d,e]) {
      this.b.vertex(tmp.copy(p).applyMatrix4(this.f),norm.copy(N[i]||N[0]).transformDirection(this.f),
        col,k,i===1||i===2?l:0,i>1?h:0); i++;
    }
    this.b.tri(start,start+1,start+2); this.b.tri(start,start+2,start+3);
  }
  // Clockwise closed section in (height, radius), starting up the outer wall.
  turn(c,profile,n=32,k=METAL,angle=tau) {
    const b=this.b, col=colour(c), few=n;
    n=sides(Math.max(...profile.map(p=>p[1])),n,angle/tau);
    const skip=Math.max(1,Math.round(n/few));
    for(let j=0;j<profile.length;j++) {
      const [y,r]=profile[j], [Y,R]=profile[(j+1)%profile.length];
      const len=Math.hypot(Y-y,R-r), u=(Y-y)/len, v=(r-R)/len;
      for(let i=0;i<=n;i++) {
        const a=angle*(i/n-.5), sa=Math.sin(a), ca=Math.cos(a);
        norm.set(sa*u,v,ca*u).transformDirection(this.f);
        const t=b.vertex(tmp.set(sa*r,y,ca*r).applyMatrix4(this.f),norm,col,k,a*r,y);
        b.vertex(tmp.set(sa*R,Y,ca*R).applyMatrix4(this.f),norm,col,k,a*R,Y);
        if(i) { b.tri(t-2,t,t+1,false); b.tri(t-2,t+1,t-1,false); }
        if(i&&i%skip===0) { const q=t-2*skip; b.coarse.push(q,t,t+1,q,t+1,q+1); }
      }
    }
    if(angle<tau) for(const s of both) {
      const pts=profile.map(([y,r])=>polar(s*angle/2,r,y));
      if(s>0) pts.reverse();
      this.face(c,...pts,k);
    }
  }
  band(c,y,r,h,d,n=32,k=METAL) {
    this.turn(c,[[y-h/2,r],[y+h/2,r],[y+h/2,r-d],[y-h/2,r-d]],n,k);
  }
  // Clipped corners in the local XY plane. An inset front makes a chamfer.
  plate(c,x,y,z,w,h,d,clip,k=0,inset=0) {
    const pts=(a,b,t)=>[[-a+clip,-b],[a-clip,-b],[a,-b+clip],[a,b-clip],[a-clip,b],[-a+clip,b],[-a,b-clip],[-a,-b+clip]].map(([u,v])=>V(x+u,y+v,z+t));
    const A=pts(w/2,h/2,-d/2), B=pts(w/2-inset,h/2-inset,d/2);
    for(let i=0;i<8;i++) {const j=(i+1)%8; this.face(c,A[i],A[j],B[j],B[i],k);}
    const col=colour(c);
    for(const side of both) {
      const start=this.b.count;
      norm.set(0,0,side).transformDirection(this.f);
      for(const p of side===1?B:A.reverse())
        this.b.vertex(tmp.copy(p).applyMatrix4(this.f),norm,col,k,p.x,p.y);
      for(let i=1;i<7;i++) this.b.tri(start,start+i,start+i+1);
    }
  }
}

// Moving members share their render geometry. The hidden rigid copies
// give shipContacts the same triangles and transforms, including hinges.
export function fleet(parent,yard,material,name,count,reach) {
  const g=yard.b.geometry(), mesh=new T.InstancedMesh(g,material,count);
  mesh.name=name; mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.boundingSphere=new T.Sphere(V(),reach);
  parent.add(mesh);
  const solid=new T.Group(); solid.visible=false; solid.userData.solid=true; parent.add(solid);
  for(let i=0;i<count;i++) {
    const m=new T.Mesh(g,material); m.matrixAutoUpdate=false; solid.add(m);
  }
  return (i,m)=>{
    solid.children[i].matrix.copy(m);
    mesh.setMatrixAt(i,m);
    if(i===count-1) mesh.instanceMatrix.needsUpdate=true;
  };
}

// shipContacts builds a triangle tree lazily per mesh. A single tree for a
// 250 m hull stalls the first step off the elevator. Partition the same
// triangles for collision only, retaining a single draw for the whole batch.
// Coordinates here are station metres. Each cell's bounds include the full
// extent of triangles crossing its edges.
function spatialBatch(g,material) {
  const mesh=new T.InstancedMesh(g,material,1);
  const a=g.attributes.position.data.array, idx=g.index.array;
  const cells=new Map(), buckets=new Uint16Array(idx.length/3);
  const size=18;
  for(let i=0;i<idx.length;i+=3) {
    const u=idx[i]*12,v=idx[i+1]*12,w=idx[i+2]*12;
    const x=Math.floor((a[u]+a[v]+a[w])/(3*size));
    const y=Math.floor((a[u+1]+a[v+1]+a[w+1])/(3*size));
    const z=Math.floor((a[u+2]+a[v+2]+a[w+2])/(3*size));
    // Keep broad-phase boxes off the lift walkway and vertical shaft.
    const bay=y<-1&&z<1 ? Math.min(a[u],a[v],a[w])>4.5?1:
      Math.max(a[u],a[v],a[w])< -4.5?2:Math.min(a[u+2],a[v+2],a[w+2])> -12.6?3:4 : 0;
    const key=bay*32768+x*1024+y*32+z;
    let cell=cells.get(key);
    if(!cell) {
      cell={index:cells.size,count:0,box:new T.Box3()};
      cells.set(key,cell);
    }
    const box=cell.box;
    box.expandByPoint(tmp.fromArray(a,u)); box.expandByPoint(tmp.fromArray(a,v)); box.expandByPoint(tmp.fromArray(a,w));
    buckets[i/3]=cell.index;
    cell.count+=3;
  }
  const parts=[...cells.values()], elements=new Uint32Array(idx.length);
  let start=0;
  for(const part of parts) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',g.attributes.position);
    geo.setIndex(new T.BufferAttribute(elements.subarray(start,start+part.count),1));
    geo.boundingBox=part.box;
    geo.boundingSphere=part.box.getBoundingSphere(new T.Sphere());
    const m=new T.Mesh(geo,material);
    m.userData.solid=true; m.visible=false; mesh.add(m);
    part.at=start; start+=part.count;
  }
  for(let i=0;i<idx.length;i+=3) {
    const part=parts[buckets[i/3]];
    elements[part.at++]=idx[i]; elements[part.at++]=idx[i+1]; elements[part.at++]=idx[i+2];
  }
  return mesh;
}

// Bake soft contact shade into the fixed structure. A blurred occupancy
// field lets neighbouring batches shade one another without shadow maps.
// The two-metre cells are in plan space. Leave all luminous finishes alone.
export function shade(plan) {
  const N=100, H=150, stride=N*H;
  const density=new Float32Array(stride*64), other=new Float32Array(density.length);
  const parts=plan.children.filter(m=>m.isInstancedMesh&&m.count===1);
  for(const {geometry:g} of parts) {
    const p=g.attributes.position.data.array;
    for(let i=0;i<p.length;i+=12) {
      const k=Math.floor(p[i]*.5+50)+N*Math.floor(p[i+1]*.5+57)+stride*Math.floor(p[i+2]*.5+32);
      density[k]=1;
    }
  }
  for(const d of [1,N,stride]) {
    for(let i=d;i<density.length-d;i++) other[i]=(density[i-d]+2*density[i]+density[i+d])*.25;
    density.set(other);
  }
  for(const {geometry:g} of parts) {
    const p=g.attributes.position.data.array;
    for(let i=0;i<p.length;i+=12) {
      if(p[i+11]>2) continue;
      const x=p[i]*.5+49.5+p[i+3]*1.33, y=p[i+1]*.5+56.5+p[i+4]*1.33, z=p[i+2]*.5+31.5+p[i+5]*1.33;
      const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
      const u=x-a,v=y-b,w=z-c;
      const k=a+N*b+stride*c, l=k+stride;
      const lower=(density[k]*(1-u)+density[k+1]*u)*(1-v)+(density[k+N]*(1-u)+density[k+N+1]*u)*v;
      const upper=(density[l]*(1-u)+density[l+1]*u)*(1-v)+(density[l+N]*(1-u)+density[l+N+1]*u)*v;
      const open=1-Math.max(0,lower*(1-w)+upper*w-.14);
      const ao=.14+.86*open*open;
      p[i+6]*=ao; p[i+7]*=ao; p[i+8]*=ao;
    }
  }
}
