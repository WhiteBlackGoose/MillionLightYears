// Fire and smoke that burn on without the CPU: each particle is born, rises
// and dies again and again by the clock, all of it in the vertex shader, one
// draw for a whole fire. In a room the smoke gathers under the ceiling; in
// free fall flames are round and smoke goes everywhere; outside the same thing
// is a jet of gas out of the hull, with smoke where there is air to carry it.
import * as T from 'three';
import { depthOf, shared } from '../core.js';
import { clock } from '../glsl.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
let geo = null, mat = null; const N = 76;
function build() {
  geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); geo.setAttribute('corner', new T.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  // Smoke first: the flames are drawn over it.
  const s = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const f = k => { const x = Math.sin((i + 1) * k) * 43758.5453; return x - Math.floor(x); }; s.set([f(12.9898), f(78.233), f(37.719), i / N], i * 4); } geo.setAttribute('seed', new T.InstancedBufferAttribute(s, 4)); geo.instanceCount = N;
  mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: { uNearD: shared.uNearD, uTime: clock, uK: { value: 0 }, uUp: { value: V(0, 1, 0) }, uN: { value: V(0, 0, 1) }, uTop: { value: 3 }, uR: { value: .8 }, uJet: { value: 0 }, uAir: { value: 1 }, uLit: { value: .3 } },
    vertexShader: `attribute vec2 corner;attribute vec4 seed;uniform float uNearD,uTime,uK,uTop,uR,uJet,uAir,uLit;uniform vec3 uUp,uN;varying vec2 vQ;varying vec4 vC;varying vec3 vS;
      void main(){float fire=step(.44,seed.w),grav=length(uUp),life=fire>.5?mix(.55,1.05,seed.x)*mix(1.,1.7,uJet):mix(2.6,5.,seed.y);
        float t=uTime/life+seed.z,age=fract(t),turn=floor(t);
        // Fewer of them while the fire is small.
        float on=step(seed.x,.25+uK);if(uK<=0.||on<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
        float a=6.2832*fract(seed.x*7.13+turn*.618),r=sqrt(fract(seed.y*5.7+turn*.381));
        vec3 up=grav>.5?uUp/grav:uN,sd=normalize(abs(up.y)>.8?cross(up,vec3(1.,0.,0.)):cross(up,vec3(0.,1.,0.))),fw=cross(up,sd),flat2=sd*cos(a)+fw*sin(a);vec3 p;float size,al;
        if(uJet<.5){
          p=flat2*r*uR*(1.-.45*age*fire);
          if(fire>.5){float h=age*(.7+1.5*uK)*(.6+.8*seed.y);p+=up*h*mix(.35,1.,step(.5,grav))+flat2*.12*sin(uTime*5.+seed.x*40.)*age;size=(.2+.34*seed.x)*(.45+.75*uK)*smoothstep(0.,.14,age)*pow(1.-age,.6)*1.5;al=smoothstep(0.,.1,age)*(1.-age);}
          else{float h=.4+age*4.2,top=max(.6,uTop-.35-.5*seed.x);float over=max(0.,h-top);p+=grav>.5?up*min(h,top)+flat2*over*1.5+flat2*age*.5:(flat2+up*(seed.z-.5)*2.)*age*2.8;size=.35+1.15*sqrt(age);al=smoothstep(0.,.18,age)*(1.-age)*(.16+.26*uK);}
        }else{
          float v=age*(2.-age);
          if(fire>.5){p=uN*v*(1.+2.6*uK)*(.5+seed.y)+flat2*r*(.25+v*.7);size=(.3+.7*seed.x)*(.5+uK)*smoothstep(0.,.1,age)*(1.-age*.6);al=smoothstep(0.,.1,age)*(1.-age);}
          else{p=uN*v*mix(16.,4.5,uAir)*(.4+.8*seed.y)+flat2*r*(.3+v*mix(4.5,1.6,uAir))+uUp*uAir*age*age*15.;size=mix(.6,.9,uAir)+age*mix(2.6,4.6,uAir);al=smoothstep(0.,.12,age)*(1.-age)*mix(.1,.42,uAir);}
        }
        vec4 m=modelViewMatrix*vec4(p,1.);float rot=6.2832*seed.z+age*(seed.x-.5)*2.4;if(fire>.5&&uJet<.5&&grav>.5)rot=(seed.x-.5)*.6;
        vec2 c=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*corner;if(fire>.5&&uJet<.5&&grav>.5)c.y*=1.7;
        al*=smoothstep(.35,1.7+size*.5,-m.z); // never a wall of smoke before the eye
        m.xy+=c*size;gl_Position=projectionMatrix*m;gl_Position.z=(${depthOf('gl_Position.w')}*2.-1.)*gl_Position.w;
        vQ=corner;vC=vec4(fire,age,al,uK);vS=vec3(seed.x*31.+turn*3.7,seed.y*17.,mix(uLit,mix(.55,.3,uAir),uJet));}`,
    fragmentShader: `varying vec2 vQ;varying vec4 vC;varying vec3 vS;uniform float uTime;
      float h2(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x);}
      float n2(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
      void main(){float r=length(vQ);if(r>1.)discard;bool fire=vC.x>.5;
        vec2 q=vQ*(fire?2.1:1.7)+vS.xy;q.y-=fire?uTime*2.6:uTime*.25;float n=n2(q)*.62+n2(q*2.3+7.)*.38;
        if(fire){float d=1.-r*r+(n-.55)*1.5;float s=smoothstep(.05,.75,d)*smoothstep(1.,.6,r),hot=clamp(s*(1.25-vC.y*1.15)*(.65+.8*n),0.,1.2);
          vec3 c=vec3(1.5,.12,.01)*smoothstep(0.,.3,hot);c=mix(c,vec3(5.2,1.25,.14),smoothstep(.22,.55,hot));c=mix(c,vec3(11.,6.2,1.9),smoothstep(.6,1.05,hot));gl_FragColor=vec4(c*s*vC.z,s*vC.z*.35);}
        else{float s=smoothstep(1.,.15,r+(n-.5)*.8)*vC.z;vec3 c=vec3(.21,.2,.2)*(.45+.9*n)*vS.z*2.2+vec3(.9,.24,.05)*vC.w*(1.-vC.y)*(1.-vC.y)*.35*step(.2,1.-vC.y);gl_FragColor=vec4(c*s,s);}}` });
  mat.userData.ld = 1; mat.uniforms.uNearD = shared.uNearD;
}
export class Blaze extends T.Mesh {
  // jet: outside, out of the hull along n; else in a room.
  constructor(jet = false) { if (!mat) build(); super(geo, mat); this.jet = jet; this.k = 0; this.up = V(0, 1, 0); this.n = V(0, 0, 1); this.top = 3; this.r = .8; this.air = 0; this.lit = .3; this.frustumCulled = false; this.renderOrder = 12; this.name = 'Blaze'; }
  onBeforeRender() { const u = mat.uniforms; u.uK.value = this.k; u.uUp.value.copy(this.up); u.uN.value.copy(this.n); u.uTop.value = this.top; u.uR.value = this.r; u.uJet.value = +this.jet; u.uAir.value = this.air; u.uLit.value = this.lit; mat.uniformsNeedUpdate = true; }
}

// ---- what a strike leaves on the hull: the hull's own triangles about the
// place once more, a finger's breadth outside, burnt black and still glowing.
export const scorchMat = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uTime: clock, uHeat: { value: 0 }, uHurt: { value: 1 } },
  vertexShader: `attribute vec3 at;varying vec3 vA;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){vA=at;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `varying vec3 vA;uniform float uTime,uHeat,uHurt;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float n3(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
    void main(){
    #include <logdepthbuf_fragment>
    float r=length(vA),n=n3(vA*3.+5.)*.6+n3(vA*8.)*.4,e=r+(n-.5)*.75;float soot=smoothstep(1.,.25,e)*uHurt;if(soot<.01)discard;
    float hole=smoothstep(.34,.24,e),crack=smoothstep(.055,.0,abs(n3(vA*5.+2.)-.5))*smoothstep(.75,.2,e),rim=smoothstep(.12,.0,abs(e-.31));
    float g=(rim*1.6+crack*.9+hole*.35)*uHeat*(.75+.25*sin(uTime*7.+vA.x*9.+vA.y*5.));
    gl_FragColor=vec4(vec3(.012,.011,.01)*soot+mix(vec3(2.6,.32,.03),vec3(9.,3.6,.7),clamp(g-.4,0.,1.))*g,max(soot*.93,hole*uHurt));}` });
// ship: buildShip(); p, n in station metres; R: how wide. Returns { geometry, p } or null when nothing is there.
export function hullPatch(ship, p, n, R = 2.6) {
  const plan = ship.plan, box = new T.Box3(p.clone().addScalar(-R - 7), p.clone().addScalar(R + 7)), a = V(), b = V(), c = V(), nn = V(), ab = V(), ac = V(), list = []; let t0 = null;
  const d = n.clone().negate(), o = p.clone().addScaledVector(n, 7);
  // The place itself: what a line from outside meets first.
  const each = fn => { for (const m of plan.children) { if (!m.isInstancedMesh || m.count !== 1) continue; const P = m.geometry.attributes.position, A = P.data?.array, st = P.data?.stride; if (!A) continue; const cells = m.children.length ? m.children : [m]; for (const s of cells) { const g = s.geometry; if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingBox.intersectsBox(box)) continue; const I = g.index.array, k = g.userData.fine ?? I.length; for (let i = 0; i < k; i += 3) { const u = I[i] * st, v = I[i + 1] * st, w = I[i + 2] * st; fn(A, u, v, w); } } } };
  each((A, u, v, w) => { const cx = (A[u] + A[v] + A[w]) / 3 - o.x, cy = (A[u + 1] + A[v + 1] + A[w + 1]) / 3 - o.y, cz = (A[u + 2] + A[v + 2] + A[w + 2]) / 3 - o.z; if (cx * cx + cy * cy + cz * cz > 900) return;
    a.fromArray(A, u); ab.fromArray(A, v).sub(a); ac.fromArray(A, w).sub(a); const pv = nn.crossVectors(d, ac), det = ab.dot(pv); if (det < 1e-9) return; const tv = b.copy(o).sub(a), x = tv.dot(pv) / det; if (x < 0 || x > 1) return; const q = c.crossVectors(tv, ab), y = d.dot(q) / det; if (y < 0 || x + y > 1) return; const t = ac.dot(q) / det; if (t > 0 && t < 22 && (t0 === null || t < t0)) t0 = t; });
  if (t0 === null) return null; const at = o.clone().addScaledVector(d, t0), pos = [], uv = [], R2 = R * 1.25;
  box.set(at.clone().addScalar(-R2), at.clone().addScalar(R2));
  each((A, u, v, w) => { if (Math.min(A[u], A[v], A[w]) > box.max.x || Math.max(A[u], A[v], A[w]) < box.min.x || Math.min(A[u + 1], A[v + 1], A[w + 1]) > box.max.y || Math.max(A[u + 1], A[v + 1], A[w + 1]) < box.min.y || Math.min(A[u + 2], A[v + 2], A[w + 2]) > box.max.z || Math.max(A[u + 2], A[v + 2], A[w + 2]) < box.min.z) return;
    a.fromArray(A, u); b.fromArray(A, v); c.fromArray(A, w); nn.crossVectors(ab.copy(b).sub(a), ac.copy(c).sub(a)); if (nn.lengthSq() < 1e-12 || nn.normalize().dot(n) < .05 || pos.length > 90000) return;
    for (const q of [a, b, c]) { pos.push(q.x + nn.x * .035, q.y + nn.y * .035, q.z + nn.z * .035); uv.push((q.x - at.x) / R, (q.y - at.y) / R, (q.z - at.z) / R); } });
  if (!pos.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('at', new T.Float32BufferAttribute(uv, 3)); g.boundingSphere = new T.Sphere(at.clone(), R * 3); return { geometry: g, p: at };
}
