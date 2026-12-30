import { RockMesh } from './rock-mesh.js';
import {lamps,HEADLIGHTS} from './headlights.js';
import {GroundEdits} from './ground-edits.js';
import * as THREE from 'three';
import { mat, REL, PROXY, shared } from './core.js';
import { NOISE, noiseTexture, premul, V } from './glsl.js';
import { detailU } from './detail.js';
import { groundMaps, GROUND } from './ground-maps.js';
import { shU, SHGLSL } from './shadow.js';
import {TerrainPool} from './terrain-pool.js';
import { holeU, NHOLE, HOLEGLSL, heat, HEATGLSL } from './hole-glsl.js';
import { makeHeight, faceDir, dirFace, localChunk, N } from './height.js';
// ---------- shared worker pool
const pool=new TerrainPool(Math.max(2,Math.min(6,(navigator.hardwareConcurrency||4)-2)),
  ()=>new Worker(new URL('./worker.js',import.meta.url),{type:'module'}));
export function pump(){pool.pump();}
let idx; { const M = N + 2, a = []; for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const k = j * M + i; a.push(k, k + 1, k + M, k + 1, k + M + 1, k + M); } idx = new THREE.BufferAttribute(new Uint16Array(a), 1); }

// ---------- atmosphere
export const ATM = /* glsl */`
uniform bool uEconomy;uniform vec3 uCamP,uTau,uSunDir,uSunCol;uniform float uRk,uHk,uTop,uMie,uHasAtm,uFlash;
vec2 sph(vec3 o,vec3 d,float r){float b=dot(o,d);vec3 p=o-b*d;float q=r*r-dot(p,p);if(q<0.)return vec2(1.,-1.);q=sqrt(q);return vec2(-b-q,-b+q);}
vec3 sunT(vec3 p){float l=length(p),h=max(l-uRk,0.),mu=dot(p/l,uSunDir);float dip=sqrt(2.*h/uRk);return exp(-(uTau+uMie)*exp(-h/uHk)/(max(mu+dip*.4,0.)+.035))*smoothstep(-.05,.07,mu+dip);}
vec3 scatter(vec3 o,vec3 d,float t0,float t1,int n,out vec3 T){float c=dot(d,uSunDir);float pr=.0597*(1.+c*c),pm=.0796*(1.-.58)/pow(max(1.58-1.52*c,.02),1.5);vec3 tau=vec3(0),L=vec3(0);float pv=t0;
 for(int i=0;i<n;i++){float k=(float(i)+1.)/float(n);float nt=mix(t0,t1,t0<=0.?k*k:k);float dt=nt-pv;vec3 p=o+d*(pv+dt*.5);pv=nt;float l=length(p),e=exp(-max(l-uRk,0.)/uHk)*dt/uHk;vec3 b=uTau+uMie;vec3 st=sunT(p);
  vec3 Tr=exp(-(tau+b*e*.5));float day=smoothstep(-.2,.3,dot(p/l,uSunDir));
  L+=Tr*e*(st*(uTau*pr+uMie*pm)+uTau*day*.0045+uMie*day*.003);tau+=b*e;}
 T=exp(-tau);return L*uSunCol*(length(o)>uTop?5.5:9.);}
`;
const CLOUD = /* glsl */`
uniform mat3 uRotI;uniform sampler3D uN,uDA;uniform float uCov,uCF,uCSt,uCWarp,uCSoft,uCVort;uniform vec3 uCS,uCV[3];uniform float uTime;
vec3 vortex(vec3 p){if(uCVort<.01)return p;for(int i=0;i<3;i++){vec3 c=uCV[i];float k=dot(p,c);if(k<.7)continue;float d=acos(clamp(k,-1.,1.));float a=uCVort*1.1*exp(-d*d*55.);p=p*cos(a)+cross(c,p)*sin(a)+c*k*(1.-cos(a));}return p;}
float cloudD(vec3 n,float det){vec3 p=vortex(uRotI*n);vec3 q=p*uCF*vec3(1.,uCSt,1.)+uCS+vec3(uTime*.00004,0.,uTime*.00002);vec4 a=texture(uN,q*.18),b=texture(uN,q*.6+(a.rgb-.5)*uCWarp);float v=a.r*.42+b.r*.36+b.g*.14;
 if(det>0.){vec4 c=texture(uDA,q*1.7+(b.rgb-.5)*uCWarp*.6);v+=(c.r-.5)*.3+(c.g-.3)*.1;}
 return smoothstep(.61-uCov*.36,.61-uCov*.36+uCSoft+.14,v);}
`;
// ---------- the body
const ONE = new THREE.Vector3(1, 1, 1);
export class Terrain {
  constructor(b) { // b: { P, pos, R, pal, atm, sunDir, sunCol, ... }
    this.b = b; this.q = new THREE.Quaternion(); this.qi = new THREE.Quaternion(); b.changes??={cuts:[],objects:{}};
    this.edits=new GroundEdits(b,makeHeight(b.P));
    this.hf=this.edits.height.bind(this.edits);
    this.waves=[]; this.group = new THREE.Group(); this.roots = []; this.frame = 0; this.count = 0;
    this.maxL = Math.max(1, Math.ceil(Math.log2(b.R * 1.5708 / (N - 1) / 1.1)));
    const a = b.atm, p = b.pal;
    this.u = { ...holeU, ...heat.u, uHot:{value:0}, uDive:{value:0}, uPxR:{value:1e3}, uImpactR:{value:17}, uEconomy:{value:false}, uN: { value: noiseTexture() }, uCamP: { value: V() }, uTau: { value: a ? a.tau : V() }, uMie: { value: a ? a.mie : 0 }, uSunDir: { value: b.sunDir }, uSunCol: { value: b.sunCol }, uRk: { value: b.R / 1e3 }, uHk: { value: a ? a.H / 1e3 : 1 }, uTop: { value: a ? (b.R + a.top) / 1e3 : 0 }, uHasAtm: { value: a ? 1 : 0 }, uFlash: { value: 0 },
      uMineral: { value: b.mineral || V() }, uC0: { value: p[0] }, uC1: { value: p[1] }, uC2: { value: p[2] }, uC3: { value: p[3] }, uSnow: { value: V(p[4].x, p[4].y, p[4].z) }, uWater: { value: b.water || V() }, uSea: { value: b.P.sea ? 1 : 0 }, uLava: { value: b.lava ? 1 : 0 }, uGlow: { value: b.glow || V() }, uHs: { value: b.hs }, uSnowL: { value: b.snowLine ?? 9 }, uWetk: { value: b.wet || 0 }, uRipples:{value:Array.from({length:6},()=>new THREE.Vector4(0,0,0,-1))},uImpact:{value:new THREE.Vector4(0,0,0,0)},uSwimmer:{value:new THREE.Vector4(0,0,0,0)},uSwimDir:{value:V()},uField:{value:new THREE.Vector4(0,0,0,0)}, uLamp: { value: V() }, uRest: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uRests: { value: 0 }, uLampI: { value: 0 },
      ...detailU, ...groundMaps(), ...shU, ...lamps, uFrozen: { value: b.frozen ? 1 : 0 }, uBm: { value: b.B }, uSt: { value: b.S }, uM1: { value: new THREE.Vector4(b.M.strK, b.M.strH, b.M.crack, b.M.rip) }, uM2: { value: new THREE.Vector4(b.M.vein, b.M.metal, b.M.gloss, b.M.patch) }, uLich: { value: b.M.lich }, uFor: { value: (() => { const c = b.plantC || b.B[1]; return new THREE.Vector4(c.x, c.y, c.z, b.plants && !b.frozen ? b.type === 'terran' ? 2 : 1 : 0); })() }, uCSt: { value: a?.cStretch || 1 }, uCWarp: { value: a?.cWarp || .5 }, uCSoft: { value: a?.cSoft || .1 }, uCVort: { value: a?.cVort || 0 }, uCV: { value: a?.cV || [V(0, 1, 0), V(1, 0, 0), V(0, 0, 1)] }, uCBase: { value: a?.cBase || V(.5, .5, .5) }, uCTint: { value: a?.cloudC || V(1, 1, 1) }, uCov: { value: a ? a.cloud : 0 }, uRotI: { value: new THREE.Matrix3() }, uCF: { value: a?.cloudF || 3 }, uCS: { value: V(b.P.seed % 13, b.P.seed % 7, b.P.seed % 5) } };
    this.mat = mat({ uniforms: this.u, vertexShader: REL + /* glsl */`uniform float uDive,uPxR;uniform vec3 uCamP;attribute vec4 aux,morph;attribute vec3 tile;attribute float heat;varying float vHeat;varying vec3 vP,vN,vT,vW;varying vec4 vA;varying float vLW;
      void main(){vec3 p=mat3(modelMatrix)*position+modelMatrix[3].xyz;
      // CDLOD geomorph: a tile shown at px pixels per tile width splits at 440
      // and appears at ~220. Blend toward the parent's grid as it nears 220.
      if(morph.w>0.){float px=morph.w/max(length(p),1.)*uPxR;vec3 dm=mat3(modelMatrix)*morph.xyz*(1.-smoothstep(250.,380.,px));p+=dm;}
      float sink=uDive>0.?min(0.,aux.x):0.;
      vec3 shift=normalize(uCamP+p*.001)*sink;
      p+=shift;vHeat=heat;vP=p;vN=mat3(modelMatrix)*normal;vT=tile+shift;vA=aux;vec3 q=aberr(p);vW=q;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*q,1.);vLW=gl_Position.w;
#ifdef VLOGD
gl_Position.z=(logd(gl_Position.w)*2.-1.)*gl_Position.w;
#endif
}`,
      fragmentShader: REL + 'precision highp sampler3D;\n' + ATM + CLOUD + SHGLSL + HEADLIGHTS + GROUND + HOLEGLSL + HEATGLSL + /* glsl */`
      // Relief: metres above the mesh at tile position p. The 2 m and 8 m maps
      // of the materials (weights m, triplanar w), and the mud cracks.
      const vec3 REL8=vec3(.24,.085,.07),REL2=vec3(.075,.026,.018);
      float relief(vec3 p,vec3 w,vec3 m,float ck,float lod){
        vec3 a=vec3(0),b=vec3(0);vec3 q=p*.5,o=p.zyx*vec3(-.125,.125,.125);
        if(w.x>.02){a+=textureLod(uGH,q.yz,lod).rgb*w.x;b+=textureLod(uGH,o.xy,lod-2.).rgb*w.x;}
        if(w.y>.02){a+=textureLod(uGH,q.zx,lod).rgb*w.y;b+=textureLod(uGH,o.zx,lod-2.).rgb*w.y;}
        if(w.z>.02){a+=textureLod(uGH,q.xy,lod).rgb*w.z;b+=textureLod(uGH,o.yz,lod-2.).rgb*w.z;}
        float h=dot(a-.5,m*REL2)+dot(b-.5,m*REL8);
        if(ck>.03)h-=ck*.09*(1.-smoothstep(.0,.1,textureLod(uDA,p*.125,max(0.,lod-4.)).b));
        return h;}
      uniform vec4 uRest[16];uniform int uRests;uniform float uDive,uHot;varying float vHeat;uniform vec3 uSwimDir,uMineral;uniform float uFrozen;varying vec3 vP,vN,vT,vW;varying vec4 vA;varying float vLW;uniform sampler3D uDB;uniform vec3 uC2,uC3,uSnow,uWater,uGlow,uLamp,uBm[6],uSt[4];uniform float uImpactR;uniform vec4 uRipples[6];uniform vec4 uImpact,uField,uSwimmer,uM1,uM2;uniform float uSea,uLava,uHs,uSnowL,uLampI,uLich;uniform vec4 uFor;
      void main(){
#ifdef HOLES
// The cut frays a little, and the ground leans into it: rimE 0 at the edge .. 1 away from it, rimD towards the hollow.
float rimE=1.;vec3 rimD=vec3(0.);{float fray=max(0.,texture(uDA,vT*.7).r-.35);
for(int i=0;i<${NHOLE};i++){vec4 h=uHole[i];if(h.w<=0.)break;float dc=distance(vP,h.xyz),de=dc-h.w;if(de<-fray*min(h.w*.12,.5))discard;float e=max(de,0.)/clamp(h.w*.35,.5,4.);if(e<rimE){rimE=e;rimD=(h.xyz-vP)/max(dc,1e-3);}}}
float rimQ=(1.-rimE)*(1.-rimE);
#endif
float D=length(vP);vec3 pk=uCamP+vP*.001;vec3 up=normalize(pk),N=normalize(vN),Vw=-vP/D;
       if(uDive>0. && vA.x<0.) N=normalize(cross(dFdx(vP),dFdy(vP)));
#ifdef HOLES
       N=normalize(N+(rimD-N*dot(rimD,N))*rimQ*.95);
#endif
       float f1=smoothstep(90000.,12000.,D),f2=smoothstep(16000.,2500.,D),f3=smoothstep(1800.,300.,D),f4=smoothstep(260.,45.,D),f5=smoothstep(45.,8.,D);
       vec3 ub=uRotI*up;vec4 m0=texture(uDA,ub*5.),m1=texture(uDA,ub*23.+m0.rgb*.15),a1=texture(uDA,vT/512.),a2=texture(uDA,vT/128.+a1.r*.05),a3=vec4(.5,.35,.3,.5),a4=a3,a5=a3,b2=texture(uDB,vT/128.),b3=vec4(.5,.5,.5,.45),b4=b3,b5=b3;vec3 gx=dFdx(vT),gy=dFdy(vT);
       // Ground relief. The view ray is traced down through the height maps, so
       // stones hide what lies behind them and slide against each other as you
       // move, then a second ray towards the sun gives their cast shadows. All
       // close detail below is read at X, where the view ray lands.
       vec3 X=vT;float relS=1.,relA=0.;
#ifndef FAR
       // Which way the material maps are laid on: one direction per patch, with
       // ragged borders. An even blend would melt the stones into each other.
       vec3 triw=vec3(a2.r-.5,b2.a-.45,0.);triw.z=-triw.x-triw.y;
       triw=pow(max(abs(uRotI*N)+triw*.55,.01),vec3(16.));triw/=triw.x+triw.y+triw.z;triw=max(triw-.06,0.);triw/=triw.x+triw.y+triw.z;
       float rf=smoothstep(50.,20.,D)*uGTex*(uDive>0.?0.:1.)*(uSea>.5?smoothstep(.1,.8,vA.x):1.);
       if(rf>0.){
         vec3 Nt=uRotI*N,Vt=uRotI*Vw,w=triw;
         float sl=1.-dot(N,up),hh=vA.x/uHs,k=smoothstep(.0,.16,sl-.12+(b2.a-.45)*.11+max(hh,0.)*.05);
         float s=smoothstep(.16,.03,sl)*smoothstep(.35,.05,hh+(a1.r-.5)*.15)*uM1.w*.8*(1.-k);
         float sn=smoothstep(uSnowL-.05,uSnowL+.08,vA.w+hh*.42)*smoothstep(.55,.25,sl);
         vec3 m=vec3(k,1.-k-s,s)*rf*(1.-.6*sn)*(1.-clamp(-vA.z,0.,1.)*.6);
         float c=uM1.z*smoothstep(.12,.02,sl)*smoothstep(.75,.45,vA.y+(m0.r-.5)*.5)*rf*smoothstep(35.,15.,D);
         float lod=max(2.8,log2(sqrt(length(gx)*length(gy))*256.+1e-6)+.5);
         float top=dot(m,REL8+REL2)*.5,bot=-top-c*.09,ndv=max(dot(Vt,Nt),0.);
         vec3 tv=(Vt-Nt*ndv)/max(ndv,.2);
         int n=int((uEconomy?5.:mix(12.,6.,smoothstep(3.,35.,D)))*mix(1.,.7,smoothstep(.3,.9,ndv)));
         float dh=(top-bot)/float(n),h=top,ph=top,pr=top,r=top;
         for(int i=0;i<n;i++){ph=h;pr=r;h-=dh;r=relief(vT+tv*h,w,m,c,lod);if(r>=h)break;}
         // Regula falsi between the last two samples.
         for(int i=0;i<2;i++){float t=clamp((ph-pr)/max((ph-pr)+(r-h),1e-5),0.,1.),mh2=mix(ph,h,t),mr=relief(vT+tv*mh2,w,m,c,lod);if(mr>=mh2){h=mh2;r=mr;}else{ph=mh2;pr=mr;}}
         X=vT+tv*h;relA=clamp((h-bot)/max(top-bot,.001),0.,1.);
         relA=mix(.5,relA,rf);
         vec3 Lt=uRotI*uSunDir;float ndl=dot(Lt,Nt);
         if(!uEconomy&&ndl>.01&&D<32.){
           vec3 tl=(Lt-Nt*ndl)/max(ndl,.12);float up2=top-h,o=0.;
           for(int i=1;i<=4;i++){float t=float(i)/4.;t*=t;float y=h+up2*t;o=max(o,(relief(X+tl*(y-h),w,m,c,lod+.5)-y)/(.012+.07*t));}
           relS=1.-clamp(o,0.,1.)*smoothstep(32.,20.,D)*.8;
         }
       }
#endif
       if(f3>0.){a3=textureGrad(uDA,X/32.,gx/32.,gy/32.);b3=textureGrad(uDB,X/32.,gx/32.,gy/32.);}
#ifndef FAR
if(f4>0.){a4=textureGrad(uDA,X/8.,gx/8.,gy/8.);b4=textureGrad(uDB,X/8.,gx/8.,gy/8.);}if(f5>0.){a5=textureGrad(uDA,X/2.,gx/2.,gy/2.);b5=textureGrad(uDB,X/2.,gx/2.,gy/2.);}
#endif

       float det=(m1.r-.5)*.4+(a1.r-.5)*.5*f1+(a2.r-.5)*.4*f2+(a3.r-.5)*.3*f3+(a4.r-.5)*.25*f4;
       float mh=clamp(.5+(b2.a-.45)*.5*f2+(b3.a-.45)*.6*f3+(b4.a-.45)*.6*f4+(b5.a-.45)*.4*f5,0.,1.);
       vec3 gr=((b2.rgb-.5)*.7*f2+(b3.rgb-.5)*.9*f3+(b4.rgb-.5)*.9*f4+(b5.rgb-.5)*.6*f5)*2.;
       float slope=1.-dot(N,up),h=vA.x/uHs;
       float moist=clamp(vA.y+det*.4+(m0.r-.5)*.5,0.,1.),temp=clamp(1.-vA.w*.9-max(h,0.)*.35+(m0.g-.35)*.5+det*.25,0.,1.);
       // biomes
       float bm=smoothstep(.38,.62,moist),bt=smoothstep(.36,.66,temp);
       vec3 g=mix(mix(uBm[0],uBm[2],bt),mix(uBm[1],uBm[3],bt),bm);
       g=mix(g,uC2,smoothstep(.12,.5,h+det*.2));
       float pt=smoothstep(uM2.w,uM2.w+.1,m1.b*.6+m0.r*.55+(a1.g-.3)*.35*f1);g=mix(g,uBm[4],pt*.85);
       float vn=smoothstep(.62,.8,a1.g*f1*.6+m1.g*.5+(a2.g-.3)*.4*f2);g=mix(g,uBm[5],vn*.55);
       g*=.78+.5*(a3.r*f3+(1.-f3)*.5)*.9+(a4.a-.5)*.35*f4+(a5.a-.5)*.3*f5;
       // sand in the calm low places
       float sand=smoothstep(.16,.03,slope+(mh-.5)*.1)*smoothstep(.35,.05,h+det*.3)*uM1.w;vec3 sc=mix(uBm[0],uC2,.45)*1.12;g=mix(g,sc*(.9+.2*a4.a),sand*.8);
       float rp=0.;
#ifndef FAR
if(sand>.02&&f4>0.){float w=sin((X.x*96.+X.z*64.+X.y*32.)*6.28318/512.+a2.r*9.+a3.r*4.);float w2=sin((X.x*704.-X.z*384.+X.y*256.)*6.28318/512.+a3.r*14.);rp=w*.5*f3+w2*.5*f4;gr+=vec3(.6,.2,.4)*(w*.18*f3+cos(w2*1.5)*.10*f4)*sand;g*=1.+rp*.07*sand;}
#endif

       // dried, cracked ground
       float flat_=smoothstep(.12,.02,slope)*smoothstep(.75,.45,moist);float ckA=uM1.z*flat_,nc=smoothstep(30.,6.,D)*step(.01,uM1.z),ckN=0.,ckRim=0.;vec3 ckG=vec3(0);
       // Near: analytic, anti-aliased crack network with tilted, domed plates.

#ifndef FAR
       if(nc>0.&&ckA>.01){vec3 cid,rel;float e=crackEdge(X*(9./8.),cid,rel);
         vec3 hc=hash33(cid+17.);float wc=.012+.016*hc.x,aw=min(fwidth(e),(length(gx)+length(gy))*1.2)*.8+1e-4;
         ckN=1.-smoothstep(wc-aw,wc+aw,e);ckRim=smoothstep(wc+.05,wc,e)*(1.-ckN);
         float hp=smoothstep(wc,wc+.035,e)*.65+min(e,.35)*.55+dot(hc-.5,rel)*.38;
         vec3 dpx=dFdx(vP),dpy=dFdy(vP),r1=cross(dpy,N),r2=cross(N,dpx);float det=dot(dpx,r1);
         float hm=hp*.085*(8./9.);
         if(abs(det)>1e-12)ckG=(dFdx(hm)*r1+dFdy(hm)*r2)/det*nc*ckA;ckG*=min(1.,1.6/max(length(ckG),1e-4));}
#endif

       float ckT=smoothstep(.10,.0,a4.b)*.55;
       float ck=ckA*(mix(ckT,ckN,nc)*f4+smoothstep(.07,.0,a3.b)*f3*.7);g*=1.-.72*ck;
       g*=1.+.14*ckA*nc*ckRim;// curled plate rims catch light
       // Give the dried plates relief: raised, slightly domed plates with
       // sunken cracks, from finite differences of the crack distance field.
       if(ckA>.01 && f3>0.){vec3 cg=vec3(0);
         #define HP(x) (smoothstep(0.,.1,x)+x*.6)
         const float e=.05;vec3 q4=X/8.,q3=X/32.;

#ifndef FAR
         if(f4*(1.-nc)>0.){float c0=HP(a4.b);
           cg+=vec3(HP(textureGrad(uDA,q4+vec3(e/8.,0,0),gx/8.,gy/8.).b)-c0,HP(textureGrad(uDA,q4+vec3(0,e/8.,0),gx/8.,gy/8.).b)-c0,HP(textureGrad(uDA,q4+vec3(0,0,e/8.),gx/8.,gy/8.).b)-c0)/e*.045*f4*(1.-nc);}
#endif

         {float c0=HP(a3.b);const float e3=.2;
           cg+=vec3(HP(textureGrad(uDA,q3+vec3(e3/32.,0,0),gx/32.,gy/32.).b)-c0,HP(textureGrad(uDA,q3+vec3(0,e3/32.,0),gx/32.,gy/32.).b)-c0,HP(textureGrad(uDA,q3+vec3(0,0,e3/32.),gx/32.,gy/32.).b)-c0)/e3*.09*f3;}
         ckG+=transpose(uRotI)*cg*ckA;
       }
       // bare rock with strata on slopes
       float sy=(vA.x+(a1.r-.5)*60.*f1+(a2.r-.5)*14.*f2)/uM1.y;float sw=smoothstep(.45,.1,fwidth(sy)*1.4);vec3 st=uSt[0]+uSt[1]*cos(6.28318*(uSt[2]*sy+uSt[3]))*sw;{float l=dot(max(st,0.),vec3(.3,.55,.15));st=min(mix(vec3(l),max(st,0.),.72),vec3(.62));}float thin=texture(uDA,vec3(.37,sy*.21,.71)).r;st*=.7+.6*thin;
       vec3 rock=mix(uC3*(.75+.5*a2.r),max(st,.01),uM1.x);rock*=.72+.5*mh+(a4.a-.5)*.3*f4;rock*=1.-.5*smoothstep(.10,0.,a3.b)*f3;
       float rk=smoothstep(.0,.16,slope-.12+(mh-.5)*.22+max(h,0.)*.05);
       vec3 alb=mix(g,rock,rk);float gloss=uM2.z*mix(.35,1.,rk);
       // scree
       float sr=smoothstep(.07,.14,slope)*smoothstep(.3,.18,slope)*smoothstep(.5,.75,a4.b+a5.r*.4)*f4;alb=mix(alb,rock*1.15,sr*.5);
       // lichen, moss
       float li=uLich*smoothstep(.5,.72,a2.r*.5+a3.g*.5+moist*.2)*smoothstep(.75,.3,slope)*f2;alb=mix(alb,uBm[1]*1.15,li*.7);
       float snow=smoothstep(uSnowL-.05,uSnowL+.08,vA.w+h*.42+det*.2+(mh-.5)*.12)*smoothstep(.55,.25,slope);alb=mix(alb,uSnow*(.86+.2*a4.r),snow);gloss=mix(gloss,.35,snow);
       if(uSea>.5){float beach=smoothstep(uHs*.004+7.,0.,vA.x+det*4.)*step(0.,vA.x)*(1.-uLava);alb=mix(alb,mix(uC2,vec3(.72,.62,.46),.5)*(.85+.3*a4.a),beach*.85*(1.-rk));float wet=smoothstep(3.5,0.,vA.x)*step(0.,vA.x);alb*=1.-.45*wet*(1.-uLava);gloss=mix(gloss,.6,wet);}
       alb=clamp(alb,0.,1.2);
#ifdef HOLES
       alb*=1.-.4*rimQ;
#endif
       // Close range: triplanar rock / regolith / dust maps at 2 m and 8 m,
       // fading continuously with distance into the baked 3D detail above.
       float tf1=smoothstep(80.,10.,D),tf2=smoothstep(300.,45.,D),tao=1.;

#ifndef FAR
       if(tf2>0. && uGTex>.5){
         vec3 w=triw;
         float keep=(1.-snow*.8)*(1.-clamp(-vA.z,0.,1.)*.6);
         float wr=clamp(rk+sr*.6,0.,1.),wd=sand*(1.-wr);vec3 m=vec3(wr,max(0.,1.-wr-wd),wd)*keep;
         vec3 gB=vec3(0),gF=vec3(0);vec4 nr=vec4(.5,.5,1.,.5),fr=nr;
         if(tf1>0.)nr=ground3(X*.5,w,gx*.5,gy*.5,m,gB)+vec4(.5,.5,1.,.5)*(1.-keep);
         // Third, finer octave (50 cm) for the last few metres, rotated
         // against the 2 m one so the two never line up.
         float tf0=uEconomy?0.:smoothstep(22.,3.,D);vec3 g0=vec3(0);vec4 n0=vec4(.5,.5,1.,.5);
         if(tf0>0.){n0=ground3(X.yzx*2.,w.yzx,gx.yzx*2.,gy.yzx*2.,m,g0)+vec4(.5,.5,1.,.5)*(1.-keep);gB+=vec3(g0.z,g0.x,g0.y)*tf0*.7;}
         fr=ground3(X.zyx*vec3(-.125,.125,.125),w.zyx,gx.zyx*.125,gy.zyx*.125,m,gF)+vec4(.5,.5,1.,.5)*(1.-keep);
         gF=vec3(gF.z,gF.y,-gF.x)*.5;
         vec3 gT=transpose(uRotI)*(gB*tf1*(2.5-.8*m.y)+gF*tf2*(1.5-.4*tf1));
         gr+=gT*(1.+rk);
         float th=mix(.5,nr.a,tf1)*.5+mix(.5,fr.a,tf2)*.3+mix(.5,n0.a,tf0)*.2;
         tao=mix(1.,nr.b,tf1)*mix(1.,mix(1.,fr.b,.8),tf2)*mix(1.,n0.b,tf0*.8);
         // Loose stones are stone, not soil: greyer, whatever the ground's colour.
         float pebble=m.y*max(smoothstep(.55,1.,nr.a)*tf1,smoothstep(.55,1.,fr.a)*tf2);
         {float l=dot(uC3,vec3(.3,.55,.15));float la=dot(alb,vec3(.3,.55,.15));alb=mix(alb,mix(mix(vec3(l),uC3,.3)*la/max(l,.01),alb,.45),pebble*.6);}
         alb*=mix(1.,(.58+.84*th)*mix(1.,tao,.55),tf2);
       }
#endif

       // Forest canopy where the trees grow, past the instanced trees and
       // seen from above: crowns on a 3D cell grid, each cell a tree or open
       // ground by the local density (wet forest dense, terran woodland
       // sparse), domed and lit through the normal, with a soft shadow
       // beside it; far away, the mean canopy tone.
       if(uFor.w>.5&&vA.x>(uSea>.5?2.5:-1e9)){
         float fpat=smoothstep(.25,.6,m1.g*.6+m0.b*.5+(a1.g-.4)*.3*f1);
         float dens=(smoothstep(.40,.56,moist)*.92+(uFor.w>1.5?.42*smoothstep(.03,.1,moist)*smoothstep(.5,.42,moist):0.))*fpat;
         float fd=smoothstep(.40,.22,slope)*smoothstep(.5,.3,h)*(1.-snow)*(1.-sand*.8)*(1.-rk)*smoothstep(130.,320.,D);
         if(fd*dens>.01){vec3 leafC=uFor.rgb*1.05;vec3 can=mix(alb,mix(alb*.6,leafC*.62,.75),min(1.,dens*1.1));
#ifndef FAR
           float S=mix(13.,9.,smoothstep(.4,.56,moist));vec3 q=vT/S,qi=floor(q),qf=fract(q);float fw=length(fwidth(q));float cw=smoothstep(.9,.3,fw);
           if(cw>0.){float b1=9.,b2=9.;vec3 o=vec3(0),hh=vec3(.5);
             for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){vec3 c=vec3(i,j,k),hc=hash33(qi+c);if(hc.z>dens)continue;vec3 dv=c+hc*.8+.1-qf;float dd=dot(dv,dv);if(dd<b1){b1=dd;o=-dv;hh=hc;}}
             float rr=.4+.28*hh.x,dd=sqrt(b1),dm=clamp(1.-dd/rr,0.,1.),cov=smoothstep(0.,.18,dm);
             float shade=smoothstep(rr*1.45,rr,dd)*(1.-cov);
             vec3 crown=leafC*(.7+.6*hh.y)*(.55+.6*sqrt(dm));
             can=mix(can,mix(alb*(1.-.55*shade),crown,cov),cw);
             gr-=transpose(uRotI)*(o/rr)*.9*cov*cw*fd;}
#endif
           alb=mix(alb,can,fd);gloss*=1.-.6*fd*dens;}
       }
       gr+=ckG*(1.-snow*.5);
       gr-=up*dot(gr,up);vec3 Nb=normalize(N-gr*(.55+.55*rk)*(1.-snow*.6));
       float water=uDive>0.?0.:uSea*smoothstep(.0,-1.2,vA.x),spec=0.;vec3 emi=vec3(0);
       // Exposed seams are bare rock with a hint of their mineral. No glow:
       // only molten rock shines (below).
       alb=mix(alb,vec3(.048,.031,.023),clamp(-vA.z,0.,1.)*.89);
       float ore=vA.z*(1.-water)*(1.-snow*.8);
       float band=smoothstep(.08,.68,ore+(a2.r-.5)*.24*f2);
       float rl=dot(rock,vec3(.3,.55,.15));
       alb=mix(alb,mix(vec3(rl),rock,.25)*(.75+.4*mh)*mix(vec3(1.),uMineral+.4,.2),band*.9);
       if(uLava>.5){
         float melt=smoothstep(.72,.94,ore+.12*sin(uTime*.86+a3.r*9.));
         emi+=uGlow*melt*(.55+1.6*smoothstep(.12,.58,a2.g));
         alb=mix(alb,vec3(.034,.016,.009),melt);
       }
       vec3 sT=uHasAtm>.5?sunT(pk):vec3(smoothstep(-.015,.03,dot(up,uSunDir)));float day=smoothstep(-.18,.3,dot(up,uSunDir));
       vec3 skyc=uHasAtm>.5?(uTau*.9+uMie*.5)/(.35+dot(uTau,vec3(.33))+uMie)*day*.38:vec3(0);
       vec3 H=normalize(uSunDir+Vw);
       if(water>.01){float tm=uTime;vec3 wn=(texture(uDB,vT/64.+vec3(tm*.008,0,tm*.005)).rgb-.5)*.16*f3+(texture(uDB,vT/16.-vec3(tm*.03,0,tm*.02)).rgb-.5)*.16*f4+(texture(uDB,vT/256.+tm*.002).rgb-.5)*.10*f2;
        vec3 swell=sin(vT.yzx*1.4726216+tm*1.7)+.52*sin(vT.zxy*3.043418-tm*2.2);
        wn+=.065*f3*(swell-up*dot(up,swell));
        if(uSwimmer.w>0. && D<14.){
          vec3 delta=vP-uSwimmer.xyz;
          delta-=up*dot(up,delta);
          // Stretch the disturbed patch behind the swimmer. Break up
          // the crests with the same moving normals as the open sea.
          float aft=max(0.,-dot(delta,uSwimDir))*min(1.,uSwimmer.w);
          vec3 trail=delta+uSwimDir*aft*.62;
          float r=length(trail);
          float crest=sin(17.*r-8.*tm+dot(wn,vec3(18.))+a3.r*5.);
          float wake=uSwimmer.w*smoothstep(.04,.4,r)*(1.-smoothstep(.42,1.34,r));
          wn+=trail/max(.1,r)*crest*.19*wake;
          emi+=vec3(.23,.36,.4)*wake*smoothstep(.56,1.,crest)*smoothstep(.19,.72,a3.r);
        }
        for(int i=0;i<6;i++){
          vec4 wave=uRipples[i];
          if(wave.w<0.) break;
          vec3 dp=vP-wave.xyz;
          float d=length(dp),front=d-wave.w*9.;
          float pulse=exp(-abs(front)*.56)*(1.-smoothstep(.2,3.,wave.w));
          wn+=dp/max(.1,d)*cos(front*3.1)*pulse*.85;
          emi+=vec3(.68,.89,1.)*pulse*smoothstep(.15,.95,sin(front*3.1+a3.r*2.));
        }
        vec3 Wn=normalize(up+wn);float depth=-vA.x;
        if(uLava>.5){vec4 l=texture(uDA,vT/128.+vec3(0,tm*.004,0)),l2=texture(uDA,vT/32.+vec3(tm*.01,0,0)+l.r*.1);float crust=smoothstep(.02,.2,mix(m1.b,l.b,f2)+(l2.r-.5)*.2*f3);float c=mix(m1.g,l.g,f1);alb=mix(alb,mix(vec3(.02,.012,.01),vec3(.05,.035,.03),l2.r),water);emi+=uGlow*((1.-crust)*1.5+pow(max(c,0.),3.)*.35)*water*(.75+.25*sin(tm*.7+a1.r*20.));gr*=1.-water;}
        else if(uFrozen>.5){vec4 i1=texture(uDA,vT/128.),i2=texture(uDA,vT/32.);float ck=smoothstep(.07,0.,i1.b)*f2+smoothstep(.06,0.,i2.b)*.6*f3+smoothstep(.05,0.,m1.b)*.6;vec3 ice=mix(vec3(.62,.75,.84),mix(uWater*2.,vec3(.35,.55,.68),.6),smoothstep(.35,.7,i1.r));ice=mix(ice,vec3(.9,.94,.97),smoothstep(.5,.7,i2.g+i1.g*.4));ice*=1.-.6*clamp(ck,0.,1.);alb=mix(alb,ice,water);Nb=normalize(mix(Nb,normalize(up-gr*.35),water));gloss=mix(gloss,.65,water);water=0.;}
        else{vec3 wc=mix(uWater*1.1+.004,uWater*.14,smoothstep(0.,uHs*.05+22.,depth));float fr=.03+.97*pow(1.-max(dot(Wn,Vw),0.),5.);
         wc+=vec3(.015,.16,.135)*exp(-max(depth,0.)/19.)*(.6+a2.r*.4);
         wc*=1.-.72*smoothstep(85.,450.,depth);
         spec=water*pow(max(dot(Wn,H),0.),mix(140.,420.,f2))*1.1;
         float foam=smoothstep(2.4,0.,depth)*smoothstep(.42,.62,a3.r*f3+.5*(1.-f3)+.08*sin(tm*.9+vA.x*3.+a2.r*8.));
         alb=mix(alb,mix(wc,vec3(.92),foam*.75*f2),water);Nb=normalize(mix(Nb,Wn,water));emi+=(skyc+vec3(.055,.085,.12))*fr*water*(1.-foam)*1.35;
         emi+=uSunCol*sT*water*pow(max(dot(Wn,H),0.),220.)*.72;gloss*=1.-water;}}
       float cs=1.;if(uCov>.01)cs=1.-.7*cloudD(normalize(up+uSunDir*.0012),0.)*smoothstep(0.,.1,dot(up,uSunDir));
       cs*=mix(1.,sunShadow(vP,N),smoothstep(6000.,4200.,D));
       cs*=mix(relS,1.,water);tao*=mix(1.,.55+.75*smoothstep(0.,.75,relA),relA>0.?1.:0.);
       tao=mix(tao,1.,water);
       // Rocks resting on the ground keep the sky off it where they touch.
       if(D<60.)for(int i=0;i<16;i++){if(i>=uRests)break;vec3 q=vP-uRest[i].xyz;float d2=dot(q,q)/(uRest[i].w*uRest[i].w);
         if(d2<5.){float o=smoothstep(2.2,.75,sqrt(d2))*smoothstep(60.,40.,D);tao*=1.-.62*o*o;}}
       // Crevices: cracked mud and rock fractures stay dim in ambient light,
       // and fine bumps shadow themselves where they turn from the sun.
       float cav=(1.-.5*ck)*(1.-.35*smoothstep(.12,0.,a3.b)*f3*rk)*(1.-.25*sr);
       float ao=mix(1.,.5+.65*mh,f3)*tao*mix(cav,1.,water);
       float nl=max(dot(Nb,uSunDir),0.);nl*=clamp(abs(dot(Nb,uSunDir))+2.*ao*ao-1.,0.,1.);
       vec3 lit=uSunCol*sT*nl*cs*1.65+(skyc*(.55+.45*dot(Nb,up))*mix(.6,1.,cs)+vec3(.010,.012,.018))*ao;
       lit+=uLampI*(1.-.92*day)*vec3(1.,.85,.65)/(1.+dot(vP-uLamp,vP-uLamp)/500.)*max(dot(Nb,normalize(uLamp+up*6.-vP)),0.)*1.6;
       lit+=headlight(vP,Nb);
       if(uImpact.w>.001){
         vec3 delta=uImpact.xyz-vP;
         lit+=vec3(9.,3.2,.56)*uImpact.w*pow(max(0.,1.-length(delta)/uImpactR),2.);
       }
       if(uField.w>0. && D<25.){
         vec3 delta=uField.xyz-vP;
         float field=max(0.,1.-dot(delta,delta)/36.);
         lit+=vec3(.09,.82,1.65)*field*field*uField.w*max(0.,dot(Nb,normalize(delta)));
       }
       lit+=uFlash*vec3(.6,.65,.9);
       if(uLava>.5&&water<.5)lit+=uGlow*smoothstep(uHs*.05+40.,0.,vA.x)*.12;
       // Physically based sun and sky on the ground: GGX microfacets, Smith
       // visibility, Schlick Fresnel. Rock and soil are dielectric (F0 .04);
       // the metal factor tints F0 with the albedo. The diffuse above has
       // its 1/pi folded into the light scale, hence the pi here.
       float nh=max(dot(Nb,H),0.),nv=max(dot(Nb,Vw),1e-3),nlp=max(dot(Nb,uSunDir),0.),vh=max(dot(Vw,H),0.);
       float rough=clamp(mix(.92,.28,gloss),.08,1.),a2g=rough*rough*rough*rough;
       float dd=nh*nh*(a2g-1.)+1.,Dg=a2g/(3.14159265*dd*dd),kg=rough*rough*.5;
       float Vis=.25/max((nlp*(1.-kg)+kg)*(nv*(1.-kg)+kg),1e-4);
       vec3 F0=mix(vec3(.04),alb,clamp(uM2.y,0.,1.)),Fs=F0+(1.-F0)*pow(1.-vh,5.);
       vec3 sp=3.14159265*Dg*Vis*Fs*nlp*uSunCol*sT*cs*1.65*(1.-water)*ao;
       // Sky seen in the ground's sheen (analytic split-sum fit, Karis 2014).
       vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),rr=rough*c0+c1;
       float a004=min(rr.x*rr.x,exp2(-9.28*nv))*rr.x+rr.y;vec2 AB=vec2(-1.04,1.04)*a004+rr.zw;
       sp+=(skyc+vec3(.010,.012,.018))*(F0*AB.x+AB.y)*ao*(1.-water)*(.5+.5*dot(Nb,up));
       // Light the specular takes is not also scattered diffusely.
       lit*=1.-(Fs.g*nlp*.5+(F0.g*AB.x+AB.y)*.5)*(1.-water);
       float spk=smoothstep(.86,.98,a5.a+a4.a*.12)*f5*gloss;sp+=uSunCol*sT*spk*pow(nh,6.)*1.5;
       // Fresh fracture of a splitting charge: red hot, cooling.
       vec3 hg=heatGlow(vHeat,vT); float hk=smoothstep(.01,.12,dot(hg,vec3(.33))); emi=emi*(1.-hk)+hg; sp*=1.-hk; spec*=1.-hk;
       vec3 c=alb*lit*(1.-uM2.y*.35*rk)*(1.-.8*hk)+sp+spec*uSunCol*sT*cs+emi;
       c+=skyc*uM2.y*alb*.9*rk;
       float vein=uM2.x*(1.-water)*(pow(a2.g*f2+(1.-f2)*m1.g*.7,4.)*1.6+pow(a3.g,5.)*f3*1.2);c+=uGlow*vein*(.25+.75*(1.-day))*(1.-hk);
       if(uHasAtm>.5){float t1=D*.001;vec2 a=sph(uCamP,-Vw,uTop);float t0=max(a.x,0.);vec3 T;if(a.y>t0&&t1>t0){vec3 L=scatter(uCamP,-Vw,t0,t1,D<6000.?2:D<60000.?4:6,T);c=c*T+L;}}
       if(uDive>0.){
         float wave=sin(uTime*1.7+a3.g*18.+a2.r*13.);
         c=c*vec3(.32,.83,.97)*exp(-uDive*.008)+alb*(.6+.17*wave)/(1.+D*D*.005);
         c=mix(c,vec3(.006,.078,.11)*exp(-uDive*.006),1.-exp(-D*.024));
       }
       gl_FragColor=vec4(doppler(max(c,0.),-Vw),1.);
#ifndef VLOGD
gl_FragDepth=logd(vLW);
#endif
}`, defines: { VLOGD: 1 } });
    if (a) this.makeAir(a);
  }
  makeAir(a) {
    const b = this.b, geo = new THREE.IcosahedronGeometry(1, 12), px = { uOff: { value: V() }, uScale: { value: (b.R + a.top) * 1.02 } }; this.px = px;
    this.sunRadius={value:0};
    const u = { ...this.u, ...px, uSunRadius:this.sunRadius };
    const air = new THREE.Mesh(geo, mat({ ...premul, side: THREE.BackSide, uniforms: u, vertexShader: PROXY.replace(/}\s*$/, 'gl_Position.z=gl_Position.w*.99998;}'), fragmentShader: NOISE + REL + ATM + /* glsl */`varying vec3 vP;uniform float uSunRadius;
      void main(){vec3 d=unab(normalize(vP));vec2 a=sph(uCamP,d,uTop);if(a.y<=0.||a.x>a.y)discard;vec2 g=sph(uCamP,d,uRk*.998);float t0=max(a.x,0.),t1=a.y;bool hit=g.y>0.&&g.x>0.;if(hit)discard;
       vec3 T;vec3 L=scatter(uCamP,d,t0,t1,uEconomy?9:14,T);
       vec3 up=normalize(uCamP);float alt=length(uCamP)-uRk;float mu=dot(d,uSunDir);if(!hit)L+=uSunCol*sunT(uCamP)*pow(max(mu,0.),400.)*uMie*3.*exp(-alt/uHk);
       float lum=dot(L,vec3(.3,.5,.2));float hide=1.-exp(-lum*22.);// Keep direct sunlight subject to extinction, without the faint-star fade.
       float tr=dot(T,vec3(.333))*(1.-hide*(1.-smoothstep(.998,.9999,mu)));
       // Resolve a direct stellar disc in the sky pass even when the distant
       // star mesh falls below its orbital visibility threshold.
       if(uSunRadius>0.){
         float angle=length(d-uSunDir);
         float radius=max(uSunRadius,.0038);
         float aa=max(fwidth(angle),.00005);
         float disc=1.-smoothstep(radius-aa,radius+aa,angle);
         float halo=exp(-angle/(radius*2.6));
         // Reserve highlight range for the photosphere before tone mapping.
         float peak=max(L.r,max(L.g,L.b));
         L/=1.+1.65*peak;
         tr*=1.-disc;
         vec3 direct=pow(max(T,vec3(0.)),vec3(.62))*mix(uSunCol,vec3(1.),.36);
         L+=direct*(disc*26.+halo*.32)*smoothstep(-.012,.003,dot(up,d)+sqrt(max(0.,2.*alt/uRk)));
       }
       // Depth of the far atmosphere boundary. Terrain shades its own air.
       gl_FragDepth=logd(t1*1000.*max(dot(normalize(vP),uFwd),1e-6));
       L+=uFlash*vec3(.25,.28,.4)*exp(-alt/uHk);
       gl_FragColor=vec4(doppler(L,d),1.-tr);}` })); air.renderOrder = 10; air.frustumCulled = false; this.group.add(air);
    if (a.cloud > .02) { const cl = new THREE.Mesh(geo, mat({ ...premul, side: THREE.BackSide, uniforms: { ...u, uCA: { value: (b.R + a.cloudH) / 1e3 }, uCB: { value: (b.R + a.cloudH + a.cThick) / 1e3 } }, vertexShader: PROXY, fragmentShader: NOISE + REL + 'precision highp sampler3D;\n' + ATM + CLOUD + /* glsl */`varying vec3 vP;uniform float uCA,uCB;uniform vec3 uCBase,uCTint;
      float dens(vec3 p,float cov,float det){float hr=(length(p)-uCA)/(uCB-uCA);if(hr<0.||hr>1.)return 0.;float th=uCB-uCA;
       float d=cov-mix(.75*pow(hr,1.6),0.,0.)-.35*smoothstep(.12,0.,hr);if(d<=0.)return 0.;
       vec3 q=p/(th*3.2);vec4 a=texture(uDA,q+vec3(0.,uTime*.0006,0.));d-=(1.-a.r)*.42+(1.-texture(uDA,q*.31+.37).r)*.5-.2;if(det>.5){vec4 c=texture(uDA,q*4.3+a.rgb*.25);d-=(1.-c.r)*.22+(.5-c.g)*.10;}
       return clamp(d*2.6,0.,1.);}
      void main(){vec3 d=unab(normalize(vP));float alt=length(uCamP),th=uCB-uCA;vec2 A=sph(uCamP,d,uCA),B=sph(uCamP,d,uCB),G=sph(uCamP,d,uRk*.999);
       bool gh=G.y>0.&&G.x>0.&&G.x<G.y;if(B.y<=0.||B.x>B.y)discard;float t0,t1;
       if(alt<uCA){if(gh)discard;t0=A.y;t1=B.y;}else if(alt>uCB){t0=B.x;t1=(A.x>0.&&A.x<A.y)?A.x:B.y;if(t0<0.)discard;}else{t0=0.;t1=(A.x>0.&&A.x<A.y)?A.x:B.y;}
       float far=smoothstep(uRk*.02,uRk*.25,t0);t1=min(t1,t0+th*mix(22.,60.,far));float span=t1-t0;if(span<=0.)discard;
       int NS=uEconomy?(far>.6?5:9):(far>.6?8:16);float dt=span/float(NS),t=t0+dt*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
       float mu=dot(d,uSunDir),hg=.0796*((1.-.36)/pow(1.36-1.2*mu,1.5)*.7+(1.-.0625)/pow(1.0625+.5*mu,1.5)*.6);
       vec3 col=vec3(0);float tr=1.,tw=0.,ta=0.;vec3 sunA=vec3(0);bool have=false;vec3 amb=(uTau*.6+uMie*.3+.04)/(.5+dot(uTau,vec3(.33))+uMie);float cov=0.;
       float sig=3.2/th*mix(1.,2.,far);
       for(int i=0;i<NS;i++){vec3 p=uCamP+d*t,n=p/length(p);if(i%2==0||far>.6)cov=cloudD(n,1.);
        if(cov>.01){float q=dens(p,cov,far>.6?0.:1.);
         if(q>.004){if(!have){sunA=sunT(p);have=true;}float hr=(length(p)-uCA)/th,sh=0.;float ls=th*.16;for(int k=1;k<=3;k++){vec3 s=p+uSunDir*ls*float(k*k)*.55;sh+=dens(s,cov,0.)*float(k);}
          float sun=exp(-sh*1.7)*.8+exp(-sh*.35)*.2;sun*=.55+.45*exp(-q*2.2)*2.;
          float nl=dot(n,uSunDir),dayl=smoothstep(-.15,.3,nl);vec3 tint=mix(uCBase,uCTint,smoothstep(0.,.75,hr+.25*(1.-sh)));
          vec3 c=tint*(uSunCol*sunA*sun*(.62+hg*5.)+amb*dayl*(.22+.5*hr)+vec3(.004))+uFlash*vec3(1.1,1.2,1.6)*q*exp(-sh*.3);
          float a=1.-exp(-q*dt*sig*4.);col+=tr*a*c;tw+=tr*a*t;ta+=tr*a;tr*=1.-a;if(tr<.02)break;}}
        t+=dt;}
       if(ta<.006)discard;float tm=tw/ta;float Al=1.-tr;
       float fadeN=smoothstep(0.,th*.05,tm);col*=fadeN;Al*=fadeN;
       vec2 tp=sph(uCamP,d,uTop);vec3 T;float s0=max(tp.x,0.);vec3 L=scatter(uCamP,d,s0,max(tm,s0+.001),5,T);col=col*T+L*Al;
       float hz=smoothstep(th*60.,th*20.,tm-0.)*(1.-far)+far;if(alt<uCA){float g2=smoothstep(.0,.035,dot(d,normalize(uCamP)));col*=g2;Al*=g2;}
       gl_FragColor=vec4(doppler(col,d),Al);gl_FragDepth=logd(tm*1000.*max(dot(normalize(vP),uFwd),1e-6));}` })); cl.renderOrder = 12; cl.frustumCulled = false; this.group.add(cl); this.cloud = cl; }
  }
  // density of cloud exactly at the camera, read back from a 1x1 render of the very same field
  probe(renderer, dt) {
    if (!this.cloud) return 0; const a = this.b.atm, d = this.u.uCamP.value.length() * 1e3 - this.b.R; if (d < a.cloudH || d > a.cloudH + a.cThick) { this.pr = Math.max(0, (this.pr || 0) - dt * 2); return this.pr; }
    if (!this.pm) { const fs = this.cloud.material.fragmentShader; const i = fs.indexOf('float dens('), j = fs.indexOf('void main'); this.pm = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.cloud.material.uniforms, depthTest: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp sampler3D;uniform vec3 uCamP;uniform float uCA,uCB;' + CLOUD + fs.slice(i, j) + 'void main(){vec3 p=uCamP;float c=cloudD(p/length(p),1.);gl_FragColor=vec4(dens(p,c,1.),c,0.,1.);}' })); this.pm.frustumCulled = false; this.ps = new THREE.Scene(); this.ps.add(this.pm); this.prt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); this.pb = new Uint8Array(4); this.pc = new THREE.Camera(); this.pt = 0; }
    if (!this.pw) { this.pw = true; const o = renderer.getRenderTarget(); renderer.setRenderTarget(this.prt); renderer.render(this.ps, this.pc); renderer.setRenderTarget(o); renderer.readRenderTargetPixelsAsync(this.prt, 0, 0, 1, 1, this.pb).then(() => { this.pt = this.pb[0] / 255; this.pw = false; }, () => { this.pw = false; }); }
    this.pr = (this.pr || 0) + (this.pt - (this.pr || 0)) * Math.min(1, dt * 5); return this.pr;
  }
  node(f, l, x, y) { const n = 1 << l, o = faceDir(f, -1 + (x + .5) * 2 / n, -1 + (y + .5) * 2 / n, [0, 0, 0]); return { f, l, x, y, dir: V(o[0], o[1], o[2]), size: this.b.R * 1.5708 / n, state: 0, kids: null, mesh: null, used: 0 }; }
  request(nd,pr){
    if(nd.state)return;
    pool.queue.push({node:nd,pr,P:this.b.P,done:data=>{
      if(!this.dead)this.install(nd,data);
    }});
  }
  install(nd,d){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(d.pos,3));
    g.setAttribute('normal',new THREE.BufferAttribute(d.nor,3));
    g.setAttribute('aux',new THREE.BufferAttribute(d.aux,4));
    g.setAttribute('tile',new THREE.BufferAttribute(d.tile,3));
    if(d.morph)g.setAttribute('morph',new THREE.BufferAttribute(d.morph,4));
    g.setIndex(idx);
    const m=nd.mesh=new THREE.Mesh(g,this.mat);
    m.layers.enable(2);
    m.matrixAutoUpdate=m.matrixWorldAutoUpdate=m.visible=false;
    this.group.add(m);
    Object.assign(nd,{state:2,used:this.frame,bottom:d.bottom,top:d.top,hmax:d.hmax,hmin:d.hmin});
    this.edits.patch(nd);
    this.count++;
  }
  coverGround(up,cam){
    const patch=this.patch;
    if(!patch || patch.dir.distanceTo(up)*this.b.R>10 || patch.cuts!==this.b.changes.cuts.length){
      if(patch)this.drop(patch);
      this.patch={dir:up.clone(),size:520,cuts:this.b.changes.cuts.length};
      this.install(this.patch,localChunk(this.b.P,this.edits.base,up));
    }
    this.show(this.patch,cam);
  }
  // cam: camera position relative to body centre (metres, double)
  setSpin(q) { this.q.copy(q); this.qi.copy(q).invert(); this.u.uRotI.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(this.qi)); }
  update(cam, fwd, pxPerRad, cosFov, inv) {
    const now=shared.uTime.value;
    // The cavity test (and its discard, which costs early depth rejection)
    // is compiled in only once the body has cavities.
    // Compile the cavity variant ahead of time (a few seconds in), so the
    // first cavity does not stall a frame on this large shader.
    // Tiles that a cavity opens through use a variant with the cavity test
    // (its discard costs early depth rejection, so only those tiles).
    // Variants: HOLES cuts cavities (discard), FAR drops the near-only detail
    // for tiles wholly beyond 300 m, where it contributes nothing.
    // Shared uniforms: cloning them copied every texture and warned about
    // each render target (a third of a 50 ms frame when pieces appeared).
    if (!this.matH) { const v = d => { const u = this.mat.uniforms; this.mat.uniforms = {}; const m = this.mat.clone(); this.mat.uniforms = u; m.defines = { ...this.mat.defines, ...d }; m.uniforms = u; return m; }; this.matH = v({ HOLES: 1 }); this.matF = v({ FAR: 1 }); this.matHF = v({ HOLES: 1, FAR: 1 }); }
    if (!this.warmed && Terrain.warm && now - (this.born ??= now) > 3) { this.warmed = true; Terrain.warm(this.matH); Terrain.warm(this.matF); Terrain.warm(this.matHF); }
    this.waves=this.waves.filter(w=>now-w.start<3);
    this.u.uRipples.value.forEach((v,i)=>{
      const w=this.waves[i];
      if(!w){v.w=-1;return;}
      const p=w.p.clone().applyQuaternion(this.q).sub(cam);
      v.set(p.x,p.y,p.z,now-w.start);
    });
    this.frame++; this.u.uPxR.value = pxPerRad; const d = cam.length(); this.u.uCamP.value.copy(cam).multiplyScalar(.001); if (this.px) this.px.uOff.value.copy(cam).multiplyScalar(-1); const camW = cam; cam = cam.clone().applyQuaternion(this.qi); fwd = fwd.clone().applyQuaternion(this.qi);
    // A piece of a broken body is a 3D solid, not a height field.
    if (this.b.P.cut?.grid) { this.solid ??= new RockMesh(this); if (!this.solidWarm) { this.solidWarm = 'busy'; Promise.resolve(Terrain.warmAsync?.(this.mat)).then(() => { this.solidWarm = true; }); } this.solid.update(cam, camW, pxPerRad, fwd, cosFov); this.ready = this.solid.ready; this.drawn = this.solid.drawn; return; }
    if (!this.roots.length) for (let f = 0; f < 6; f++) this.roots.push(this.node(f, 0, 0, 0));
    const R = this.b.R, hz = Math.acos(Math.min(1, (R + Math.min(0, this.b.hMin || 0)) / Math.max(d, R))) + Math.acos(R / (R + this.b.hMax)), cd = cam.clone().divideScalar(d), t = V(); let ready = true, tris = 0;
    const light=this.b.sunDir.clone().applyQuaternion(this.qi);
    const surface=d-R<6000 && light.dot(cd)>-.05;
    // Keep the entire chain containing the camera ahead of distant detail.
    // A coarse tile's elevation can differ sharply from its descendants.
    const close=d-R<this.b.hMax+600 && d>0;
    const [face,u,v]=close?dirFace(cd.x,cd.y,cd.z):[-1,0,0];
    const contains=nd=>{
      if(nd.f!==face)return false;
      const n=1<<nd.l;
      return nd.x===Math.min(n-1,Math.floor((u+1)*.5*n)) &&
             nd.y===Math.min(n-1,Math.floor((v+1)*.5*n));
    };
    let covered=false;
    const visit = nd => {
      const local=contains(nd);
      nd.used = this.frame; if (nd.state !== 2) { this.request(nd, local?1e9:1e6); ready = false; return; }
      const ang = Math.acos(Math.max(-1, Math.min(1, cd.dot(nd.dir)))), half = nd.size * .75 / R; if (!local && !this.u.uDive.value && ang - half > hz && nd.l > 0) return;
      const low=this.u.uDive.value?nd.bottom:nd.hmin,high=this.u.uDive.value?nd.top:nd.hmax;
      t.copy(nd.dir).multiplyScalar(R + (high + low) / 2).sub(cam); const cd2 = t.length(), rad = nd.size * .75 + (high - low) / 2, dd = Math.max(cd2 - rad, nd.size * .03, 1);
      // Terrain also feeds the far shadow map. Keep upstream terrain in
      // that pass as the camera turns, at roughly the shadow texel density.
      const offscreen=!local && nd.l>0 && cd2>rad*1.3 && cosFov>-1 &&
        Math.acos(THREE.MathUtils.clamp(t.dot(fwd)/cd2,-1,1))-Math.asin(rad/cd2)>cosFov;
      if(offscreen) {
        const along=t.dot(light);
        if(!surface || along < -rad || along>10400+rad ||
          cd2*cd2-along*along>(rad+650)**2) return;
      }
      const distance=dd;
      // dd has a level-of-detail floor proportional to tile size. Using
      // that floor for visibility discards even the root of a submerged world.
      if(this.u.uDive.value && !local && cd2-rad>175)return;
      const px=offscreen ? (nd.size>N*8 ? 441 : 0) : nd.size/distance*pxPerRad;
      if (px > 440 && nd.l < this.maxL) { if (!nd.kids) nd.kids = [0, 1, 2, 3].map(i => this.node(nd.f, nd.l + 1, nd.x * 2 + (i & 1), nd.y * 2 + (i >> 1))); let ok = true; for (const k of nd.kids) { k.used = this.frame; if (k.state !== 2) { ok = false; this.request(k, local?1e8:px / (1 + nd.l * .02)); } } if (ok) { for (const k of nd.kids) visit(k); return; } }
      if(offscreen) nd.mesh.layers.disable(0);
      else nd.mesh.layers.enable(0);
      if(local && (nd.size<160 || px<=440 || nd.l===this.maxL))covered=true;
      this.show(nd, camW);
      if(!offscreen) tris++;
    };
    for (const m of this.vis || []) m.visible = false; this.vis = []; for (const r of this.roots) visit(r);
    this.temporary=false;
    if(close && !covered && Math.abs(d-R-this.height(camW.clone().normalize()))<350){
      this.coverGround(cd,camW);
      this.temporary=true;
      ready=false;
      tris++;
    }else if(this.patch){
      this.drop(this.patch);
      this.patch=null;
    }
    this.ready = ready; this.drawn = tris; if (this.frame % 120 === 0) { for (const r of this.roots) this.prune(r); }
  }
  show(nd, cam) { const m = nd.mesh, R = this.b.R; m.matrixWorld.compose(nd.dir.clone().multiplyScalar(R).applyQuaternion(this.q).sub(cam), this.q, ONE); m.frustumCulled=!this.u.uDive.value && shared.uBeta.value<.001; m.visible = true; this.vis.push(m);
    // Tile centre at its real height (mountain worlds sit km above R).
    let open = false; const O = this.openNear; if (O?.length) { const hm = ((nd.hmin ?? 0) + (nd.hmax ?? 0)) / 2, cx = nd.dir.x * (R + hm), cy = nd.dir.y * (R + hm), cz = nd.dir.z * (R + hm), rr = nd.size * 1.2 + 120 + ((nd.hmax ?? 0) - (nd.hmin ?? 0)) / 2; if (nd === this.patch) open = true; else for (const h of O) if (Math.hypot(cx - h[0], cy - h[1], cz - h[2]) < rr + h[3]) { open = true; break; } }
    // Arc distance minus the tile's half-diagonal: no pixel of it is nearer.
    const cl = this._cl || (this._cl = V()); if (this._clF !== this.frame) { this._clF = this.frame; cl.copy(cam).applyQuaternion(this.qi); cl.normalize(); }
    const ang = (nd.size * .95 + 330) / R, far = this.matF && ang < 3.1 && nd.dir.dot(cl) < Math.cos(ang);
    const want = open ? (far ? this.matHF : this.matH) : (far ? this.matF : this.mat); if (m.material !== want) m.material = want; }
  drop(nd) { if (nd.mesh) { this.group.remove(nd.mesh); const g = nd.mesh.geometry; g.setIndex(null); g.dispose(); nd.mesh = null; this.count--; } nd.state = 0; if (nd.kids) { nd.kids.forEach(k => this.drop(k)); nd.kids = null; } }
  prune(nd) { if (!nd.kids) return; if (nd.kids.every(k => this.frame - k.used > 400 && k.state !== 1)) { nd.kids.forEach(k => this.drop(k)); nd.kids = null; } else nd.kids.forEach(k => this.prune(k)); }
  height(dir) { dir = dir.clone().applyQuaternion(this.qi); const h = this.hf(dir.x, dir.y, dir.z, 2); return this.b.P.sea ? Math.max(0, h) : h; }
  // Ground under a point at distance r from the centre along dir (world
  // frame): the bottom of a cavity it is in, else the surface.
  floor(dir, r) { const h = this.height(dir); if (!this.edits.holes.length) return h; const d = dir.clone().applyQuaternion(this.qi); return this.edits.floorR(d.x, d.y, d.z, r, this.b.R + h) - this.b.R; }
  // Displacement (world frame) moving body-relative point p out of rock into the cavity it pokes from.
  pushOut(p, margin = .3) { if (!this.edits.holes.length) return null; const q = p.clone().applyQuaternion(this.qi), u = q.clone().normalize(); const d = this.edits.pushOut(q, margin, this.b.R + this.height(u.applyQuaternion(this.q))); return d ? new THREE.Vector3(d.x, d.y, d.z).applyQuaternion(this.q) : null; }
  // Signed gap to solid ground at body-relative point p (world frame): cavities count as empty.
  gap(p) { const q = p.clone().applyQuaternion(this.qi), l = q.length(), u = q.clone().divideScalar(l); const above = l - this.b.R - this.hf(u.x, u.y, u.z, 2); if (!this.edits.holes.length) return above; return Math.max(above, -this.edits.holeDist(q.x, q.y, q.z)); }
  raw(dir) { dir = dir.clone().applyQuaternion(this.qi); return this.hf(dir.x, dir.y, dir.z, 2); }
  normal(dir, e = 4) { const a = V().crossVectors(dir, Math.abs(dir.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), b = V().crossVectors(dir, a), p = q => { const u = q.clone().normalize(); return u.multiplyScalar(this.b.R + this.height(u)); }, k = e / this.b.R; const o = p(dir), x = p(dir.clone().addScaledVector(a, k)).sub(o), y = p(dir.clone().addScaledVector(b, k)).sub(o); const n = x.cross(y).normalize(); return n.dot(dir) < 0 ? n.negate() : n; }
  dispose() { this.dead = true; this.solid?.dispose(); for (const m of [this.mat, this.matH, this.matF, this.matHF]) m?.dispose(); if(this.patch)this.drop(this.patch); this.roots.forEach(r => this.drop(r)); this.group.traverse(o => { if (o.material) o.material.dispose(); }); this.mat.dispose(); }
}
