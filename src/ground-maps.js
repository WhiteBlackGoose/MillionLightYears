import * as THREE from 'three';
// ---------- ground material textures (rock, regolith, dust)
// Packed offline from generated height maps: rg = surface gradient,
// b = cavity occlusion, a = height. Each tile covers 2 m.
const groundTex={};
export function groundMaps(){
  if(!groundTex.uGRock){
    const load=new THREE.TextureLoader();
    for(const [k,f] of [['uGRock','rock'],['uGGravel','gravel'],['uGDust','dust']]){
      const t=load.load(`${import.meta.env.BASE_URL}textures/${f}.webp`);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;
      t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
      groundTex[k]={value:t};
    }
    groundTex.uGTex={value:1};
    // Heights of all three materials in one small texture (r rock, g gravel,
    // b dust): tracing the relief then costs one fetch per step and axis.
    const n=512,h=groundTex.uGH={value:new THREE.DataTexture(new Uint8Array([128,128,128,255]),1,1)};
    h.value.needsUpdate=true;
    Promise.all(['rock','gravel','dust'].map(f=>new THREE.ImageLoader().loadAsync(`${import.meta.env.BASE_URL}textures/${f}.webp`))).then(images=>{
      const c=document.createElement('canvas');c.width=c.height=n;
      const g=c.getContext('2d',{willReadFrequently:true}),out=new Uint8Array(n*n*4).fill(255);
      images.forEach((image,k)=>{
        g.clearRect(0,0,n,n);g.drawImage(image,0,0,n,n);
        const d=g.getImageData(0,0,n,n).data;
        for(let y=0;y<n;y++)for(let x=0;x<n;x++)out[((n-1-y)*n+x)*4+k]=d[(y*n+x)*4+3]; // bottom row first, as uploaded images are
      });
      const t=new THREE.DataTexture(out,n,n);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
      h.value.dispose();h.value=t;
    }).catch(()=>{});
  }
  return groundTex;
}
export const GROUND=/* glsl */`
uniform sampler2D uGRock,uGGravel,uGDust,uGH;uniform float uGTex;
vec3 hash33c(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
#define hash33 hash33c
vec4 triT(sampler2D t,vec3 p,vec3 w,vec3 dx,vec3 dy,inout vec3 g,float k){vec4 s=vec4(0);
 if(w.x>.02){vec4 a=textureGrad(t,p.yz,dx.yz,dy.yz);s+=a*w.x;g+=vec3(0.,a.r-.5,a.g-.5)*w.x*k;}
 if(w.y>.02){vec4 a=textureGrad(t,p.zx,dx.zx,dy.zx);s+=a*w.y;g+=vec3(a.g-.5,0.,a.r-.5)*w.y*k;}
 if(w.z>.02){vec4 a=textureGrad(t,p.xy,dx.xy,dy.xy);s+=a*w.z;g+=vec3(a.r-.5,a.g-.5,0.)*w.z*k;}
 return s*k;}
// Distance to the nearest edge of the same periodic cells that the baked
// detail texture stores as F2-F1 (cell(p,9.) in detail.js), so close cracks
// line up with the distant ones. Returns edge distance, cell id and offset.
float crackEdge(vec3 x,out vec3 cid,out vec3 rel){vec3 i=floor(x),f=x-i,mr=vec3(0),mg=vec3(0);float md=8.;
 for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec3 o=vec3(k,y,z),r=o+hash33(mod(i+o,9.)+5.)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=o;}}
 md=8.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec3 o=mg+vec3(k,y,z),r=o+hash33(mod(i+o,9.)+5.)-f;vec3 dr=r-mr;if(dot(dr,dr)>1e-5)md=min(md,dot(.5*(mr+r),normalize(dr)));}
 cid=mod(i+mg,9.);rel=-mr;return md;}
vec4 ground3(vec3 p,vec3 w,vec3 dx,vec3 dy,vec3 m,inout vec3 g){vec4 s=vec4(0);
 if(m.x>.01)s+=triT(uGRock,p,w,dx,dy,g,m.x);
 if(m.y>.01)s+=triT(uGGravel,p,w,dx,dy,g,m.y);
 if(m.z>.01)s+=triT(uGDust,p,w,dx,dy,g,m.z);
 return s;}
`;
