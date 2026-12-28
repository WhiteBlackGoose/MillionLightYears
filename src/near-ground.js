// The ground around the camera as a small height map, for whatever stands on
// it: a rock or a tower reads its true height above the ground at every pixel,
// on any slope, and takes on the ground's own colour where the two meet.
import * as THREE from 'three';
const N = 96, STEP = 2; // texels, metres
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class NearGround {
  constructor() {
    const tex = new THREE.DataTexture(new Float32Array(N * N * 4), N, N, THREE.RGBAFormat, THREE.FloatType);
    this.u = { uNG: { value: tex }, uNGo: { value: V() }, uNGx: { value: V() }, uNGz: { value: V() }, uNGu: { value: V() }, uNGon: { value: 0 }, uNGt: { value: V() } };
  }
  reset() { this.job = this.at = null; this.u.uNGon.value = 0; }
  // Heights relative to the centre along its vertical, moisture, height above
  // the datum, latitude: what the terrain's vertices carry. Filled in rows.
  *fill(body, cam) {
    const T = body.terrain, R = body.R, up = cam.clone().normalize(), out = {}, data = new Float32Array(N * N * 4), stamp = T.edits.stamp;
    const x = Math.abs(up.y) > .9 ? V(1, 0, 0) : V(0, 1, 0); x.cross(up).normalize(); const z = up.clone().cross(x);
    const c = up.clone().multiplyScalar(R + T.hf(up.x, up.y, up.z, 2)), p = V();
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      if (!(i & 15)) yield;
      p.copy(c).addScaledVector(x, (i - (N - 1) / 2) * STEP).addScaledVector(z, (j - (N - 1) / 2) * STEP).normalize();
      const h = T.hf(p.x, p.y, p.z, 2, out), k = (j * N + i) * 4;
      data[k + 1] = out.moist; data[k + 2] = h; data[k + 3] = Math.abs(p.y);
      data[k] = p.multiplyScalar(R + h).sub(c).dot(up);
    }
    this.u.uNG.value.image.data.set(data); this.u.uNG.value.needsUpdate = true; this.at = { c, x, z, up, stamp };
  }
  // cam: camera in the body frame; camW: the same, unrotated.
  update(cam, camW, body, alt) {
    const T = body.terrain;
    if (this.body !== body) { this.body = body; this.reset(); }
    if (alt < 150 && !this.job && (!this.at || this.at.stamp !== T.edits.stamp || this.at.c.distanceTo(cam) > 26 + alt)) this.job = this.fill(body, cam.clone());
    if (this.job) { const t = performance.now(); while (performance.now() - t < 1.2) if (this.job.next().done) { this.job = null; break; } }
    const a = this.at, u = this.u; u.uNGon.value = a ? 1 : 0; if (!a) return;
    u.uNGo.value.copy(a.c).applyQuaternion(T.q).sub(camW);
    u.uNGx.value.copy(a.x).applyQuaternion(T.q); u.uNGz.value.copy(a.z).applyQuaternion(T.q); u.uNGu.value.copy(a.up).applyQuaternion(T.q);
    const m = v => ((v % 512) + 512) % 512; u.uNGt.value.set(m(cam.x), m(cam.y), m(cam.z));
  }
}

// p: camera-relative position. groundAt: x height above the ground (large
// where unknown), y moisture, z ground height, w latitude. groundTone: the
// ground's colour there, by the terrain's biome rules (terrain.js).
export const NEARGROUND = /* glsl */`
uniform sampler2D uNG;uniform vec3 uNGo,uNGx,uNGz,uNGu,uNGt;uniform float uNGon;
uniform vec3 uBm[6],uGC2,uSnow,uCamP;uniform vec4 uM2;uniform mat3 uRotI;uniform float uHs,uSnowL;
vec4 groundAt(vec3 p){vec3 q=p-uNGo;vec2 g=vec2(dot(q,uNGx),dot(q,uNGz))/${STEP}.+${(N - 1) / 2};
 if(uNGon<.5||min(g.x,g.y)<0.||max(g.x,g.y)>${N - 1}.)return vec4(1e3,.5,0.,0.);
 ivec2 i=min(ivec2(g),ivec2(${N - 2}));vec2 f=g-vec2(i);
 vec4 a=mix(mix(texelFetch(uNG,i,0),texelFetch(uNG,i+ivec2(1,0),0),f.x),mix(texelFetch(uNG,i+ivec2(0,1),0),texelFetch(uNG,i+ivec2(1,1),0),f.x),f.y);
 vec2 e=abs(g-${(N - 1) / 2});a.x=dot(q,uNGu)-a.x+max(0.,max(e.x,e.y)-${(N * .38).toFixed(1)})*.4;return a;}
vec3 groundTone(vec3 p,vec4 a){vec3 up=normalize(uCamP+p*.001),ub=uRotI*up,t=uRotI*p+uNGt;
 vec4 m0=texture(uDA,ub*5.),m1=texture(uDA,ub*23.+m0.rgb*.15),a1=texture(uDA,t/512.),a2=texture(uDA,t/128.+a1.r*.05);
 float det=(m1.r-.5)*.4+(a1.r-.5)*.5+(a2.r-.5)*.4,h=a.z/uHs;
 float moist=clamp(a.y+det*.4+(m0.r-.5)*.5,0.,1.),temp=clamp(1.-a.w*.9-max(h,0.)*.35+(m0.g-.35)*.5+det*.25,0.,1.);
 float bm=smoothstep(.38,.62,moist),bt=smoothstep(.36,.66,temp);
 vec3 g=mix(mix(uBm[0],uBm[2],bt),mix(uBm[1],uBm[3],bt),bm);
 g=mix(g,uGC2,smoothstep(.12,.5,h+det*.2));
 g=mix(g,uBm[4],smoothstep(uM2.w,uM2.w+.1,m1.b*.6+m0.r*.55+(a1.g-.3)*.35)*.85);
 g=mix(g,uBm[5],smoothstep(.62,.8,a1.g*.6+m1.g*.5+(a2.g-.3)*.4)*.55);
 g=mix(g,uSnow*.95,smoothstep(uSnowL-.05,uSnowL+.08,a.w+h*.42+det*.2));
 return clamp(g,0.,1.2)*.9;}
`;
export const groundUniforms = u => ({ uBm: u.uBm, uGC2: u.uC2, uSnow: u.uSnow, uCamP: u.uCamP, uM2: u.uM2, uRotI: u.uRotI, uHs: u.uHs, uSnowL: u.uSnowL, uEconomy: u.uEconomy });
