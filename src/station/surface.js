// What the rooms are made of, close up: metal, wood, paint, rubber, cloth.
// The rooms' shader (station.js) takes from here a small tiling texture made
// at start, the material of each colour, the hard edges of the triangles (they
// are shaded as if rounded, and worn), and the room around as a reflection.
import * as THREE from 'three';
// Phones and the Performance setting do without: rich(false).
const users = new Set(); let on = true;
export function join(mat) { users.add(mat); mat.defines = { ...mat.defines }; if (on) mat.defines.RICH = 1; return mat; }
export function rich(v) { if (v === on) return; on = v; for (const m of users) { if (v) m.defines.RICH = 1; else delete m.defines.RICH; m.needsUpdate = true; } }
export const isRich = () => on;
// Hull seen from aboard: most of it is behind a wall. Its depth is then known
// before shading, as the rooms' is (core.js: depthOf).
const hulls = new Set(); let within = false;
export function hullFrom(mat) { hulls.add(mat); return mat; }
export function hullAboard(v) { if (v === within) return; within = v; for (const m of hulls) { if (v) m.defines.ABOARD = 1; else delete m.defines.ABOARD; m.needsUpdate = true; } }
// Plates in real relief only for whoever is close to them: the rest of the time that code only costs.
let close = false;
export function hullClose(v) { if (v === close) return; close = v; for (const m of hulls) { if (v) m.defines.RELIEF = 1; else delete m.defines.RELIEF; m.needsUpdate = true; } }
export const hullIsClose = () => close;
export const LAYER = 9; // what shows in the reflections

// METAL bare and brushed; WOOD; POWDER coat; RUBBER hard, black; PAINT glossy;
// CLOTH; GLASSY polished, dark; PLASTIC moulded: buttons, housings, handles;
// SOFT silicone: gloves, grips, soft keys, seals; LEATHER; CERAMIC glazed;
// SATIN anodised or painted metal: frames, racks, most machinery. LEAF waxy foliage.
export const METAL = 11, WOOD = 12, POWDER = 13, RUBBER = 14, PAINT = 15, CLOTH = 16, GLASSY = 17, PLASTIC = 18, SOFT = 19, LEATHER = 20, CERAMIC = 21, SATIN = 22, LEAF = 23;

// A colour says what it is. of(SOFT, 0x3366aa): that colour, to the eye, but
// known as silicone; use it wherever a colour is asked for.
const known = new Map([[0x9caab5, METAL], [0x8094a6, SATIN], [0x9aa4b0, METAL], [0x8d949e, SATIN], [0xe7a454, METAL], [0xb87343, METAL], [0xd9a24a, METAL], [0x9d5736, WOOD], [0xe4ac70, WOOD], [0x4a515d, SATIN], [0xc7c5bd, CLOTH]]), made4 = new Map();
export function of(mat, colour) { const id = mat + ':' + colour; let c = made4.get(id); if (c !== undefined) return c;
  for (let d = 1; ; d++) for (const [R, G, B] of [[0, 0, 1], [1, 0, 0], [0, 1, 0], [1, 0, 1], [0, 1, 1], [1, 1, 0], [1, 1, 1]]) { const f = (sh, on) => { const v = colour >> sh & 255; return (v + d * on <= 255 ? v + d * on : v - d * on) << sh; }; c = f(16, R) | f(8, G) | f(0, B); if (!known.has(c)) { known.set(c, mat); made4.set(id, c); return c; } } }
// The same knowledge for a worker.
export const shades = () => [...known]; export function learn(list) { for (const [c, m] of list) known.set(c, m); }
const srgb = x => Math.round(255 * (x < .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055)); let lr = -1, lg = -1, lb = -1, lm = 0;
export function materialOf(r, g, b) { if (r === lr && g === lg && b === lb) return lm; lr = r; lg = g; lb = b; const m = known.get(srgb(r) << 16 | srgb(g) << 8 | srgb(b)); if (m) return lm = m; const hi = Math.max(r, g, b), lo = Math.min(r, g, b), sat = hi ? (hi - lo) / hi : 0; return lm = hi < .06 ? RUBBER : sat > .55 ? PAINT : POWDER; }

// Red: fine grain. Green: scratches. Blue: smudges. Alpha: long streaks along x.
// The second texture holds slopes: of the grain (rg) and of a weave (ba).
let made = null;
export function grain() {
  if (made) return made; const N = 512, M = N - 1, rnd = (s => () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296)(77), F = () => new Float32Array(N * N);
  const noise = (cx, cy) => { const g = Float32Array.from({ length: cx * cy }, rnd), out = F(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * cx, v = y / N * cy, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), I = (i + 1) % cx, J = (j + 1) % cy; out[y * N + x] = (g[j * cx + i] * (1 - s) + g[j * cx + I] * s) * (1 - t) + (g[J * cx + i] * (1 - s) + g[J * cx + I] * s) * t; } return out; };
  const sum = L => { const o = F(); for (const [a, k] of L) for (let i = 0; i < o.length; i++) o[i] += a[i] * k; return o; };
  const fine = sum([[noise(256, 256), .5], [noise(128, 128), .3], [noise(40, 40), .2]]), smudge = sum([[noise(5, 5), .5], [noise(11, 11), .28], [noise(29, 29), .22]]), streak = sum([[noise(3, 170), .45], [noise(6, 330), .3], [noise(2, 41), .25]]), cut = F();
  for (let k = 0; k < 420; k++) { let x = rnd() * N, y = rnd() * N, a = rnd() * 6.283, l = 8 + rnd() ** 3 * 190, w = .25 + rnd() * .75, bend = (rnd() - .5) * .01; for (let i = 0; i < l; i++) { const f = Math.sin(Math.PI * i / l) * w; const p = (y & M) * N + (x & M); cut[p] = Math.max(cut[p], f); x += Math.cos(a); y += Math.sin(a); a += bend; if (x < 0) x += N; if (y < 0) y += N; } }
  const A = new Uint8Array(N * N * 4), B = new Uint8Array(N * N * 4), at = (f, x, y) => f[(y & M) * N + (x & M)], weave = (x, y) => { const u = x / 8, v = y / 8, over = (Math.floor(u) + Math.floor(v)) % 2; return over ? Math.sin((u % 1) * Math.PI) : Math.sin((v % 1) * Math.PI); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, j = i * 4; A[j] = fine[i] * 255; A[j + 1] = cut[i] * 255; A[j + 2] = smudge[i] * 255; A[j + 3] = streak[i] * 255;
    const q = v => Math.max(0, Math.min(255, 127.5 + v * 127.5)); B[j] = q((at(fine, x + 1, y) - at(fine, x - 1, y)) * 2.4); B[j + 1] = q((at(fine, x, y + 1) - at(fine, x, y - 1)) * 2.4); B[j + 2] = q((weave((x + 1) & M, y) - weave((x - 1) & M, y)) * 1.4); B[j + 3] = q((weave(x, (y + 1) & M) - weave(x, (y - 1) & M)) * 1.4); }
  const tex = d => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  return made = { a: tex(A), b: tex(B) };
}

// Distance from each corner to the hard edges of its triangle: across the
// triangle they add up to the distance of every point. 100: a soft or open
// edge; negative: an inner corner. p: corners, three to a triangle; q: their
// normals, which agree across an edge that is meant to look round.
export function* edges(p, q) {
  const n = p.length / 9, out = new Float32Array(n * 9).fill(100), size = 1 << Math.ceil(Math.log2(Math.max(16, n * 4.5))), H1 = new Int32Array(size).fill(-1), H2 = new Float64Array(size), N = new Float32Array(n * 3), Q = 2000;
  const id = new Float64Array(n * 3); for (let i = 0; i < n * 3; i++) id[i] = ((Math.round(p[i * 3] * Q) + 4e5) * 1048576 + Math.round(p[i * 3 + 1] * Q) + 4e5) % 9007199254740881 * 3 + (Math.round(p[i * 3 + 2] * Q) + 4e5) * 1.0000001;
  for (let t = 0; t < n; t++) { const j = t * 9, ax = p[j + 3] - p[j], ay = p[j + 4] - p[j + 1], az = p[j + 5] - p[j + 2], bx = p[j + 6] - p[j], by = p[j + 7] - p[j + 1], bz = p[j + 8] - p[j + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1; N[t * 3] = x / l; N[t * 3 + 1] = y / l; N[t * 3 + 2] = z / l; }
  const mark = (e, far) => { const t = e / 3 | 0, k = e % 3, u = t * 3, A = (u + k) * 3, B = (u + (k + 1) % 3) * 3, C = (u + (k + 2) % 3) * 3, ex = p[C] - p[B], ey = p[C + 1] - p[B + 1], ez = p[C + 2] - p[B + 2], l = Math.hypot(ex, ey, ez) || 1, dx = p[A] - p[B], dy = p[A + 1] - p[B + 1], dz = p[A + 2] - p[B + 2], h = Math.hypot(dy * ez - dz * ey, dz * ex - dx * ez, dx * ey - dy * ex) / l; for (let i = 0; i < 3; i++) out[(u + i) * 3 + k] = i === k ? h * far : 0; };
  for (let e = 0; e < n * 3; e++) { if (e % 30000 === 29999) yield; const t = e / 3 | 0, k = e % 3, a = id[t * 3 + (k + 1) % 3], b = id[t * 3 + (k + 2) % 3], K = Math.min(a, b) * 1.37 + Math.max(a, b); let s = (Math.abs(Math.floor(K / 7)) % size) | 0;
    while (H1[s] >= 0 && H2[s] !== K) s = (s + 1) & (size - 1); if (H1[s] < 0) { H1[s] = e; H2[s] = K; continue; }
    const o = H1[s], T = o / 3 | 0; H1[s] = e; const dot = N[t * 3] * N[T * 3] + N[t * 3 + 1] * N[T * 3 + 1] + N[t * 3 + 2] * N[T * 3 + 2]; if (dot > .92 || dot < -.98) continue;
    const a1 = t * 3 + (k + 1) % 3, a2 = t * 3 + (k + 2) % 3, o1 = T * 3 + (o % 3 + 1) % 3, o2 = T * 3 + (o % 3 + 2) % 3, same = id[a1] === id[o1], like = (i, j) => q[i * 3] * q[j * 3] + q[i * 3 + 1] * q[j * 3 + 1] + q[i * 3 + 2] * q[j * 3 + 2] > .96; if (like(a1, same ? o1 : o2) && like(a2, same ? o2 : o1)) continue;
    const far = (T * 3 + o % 3) * 3, on = (t * 3 + (k + 1) % 3) * 3, side = (p[far] - p[on]) * N[t * 3] + (p[far + 1] - p[on + 1]) * N[t * 3 + 1] + (p[far + 2] - p[on + 2]) * N[t * 3 + 2], g = side < 0 ? 1 : -1; mark(e, g); mark(o, g); }
  return out;
}

// What the shader needs to mirror the room: the picture of the surroundings and
// the one before it (O), where each was taken (P) and the room it shows: its
// middle (C), axes (A) and half sizes (H; z below 0: a drum of radius x).
export const mirrored = () => ({ uEnv: { value: null }, uEnvO: { value: null }, uEnvK: { value: 0 }, uEnvF: { value: 1 }, ...Object.fromEntries(['', 'O'].flatMap(o => [['uEnvP' + o, { value: new THREE.Vector3() }], ['uEnvC' + o, { value: new THREE.Vector3() }], ['uEnvH' + o, { value: new THREE.Vector3(4, 4, 4) }], ['uEnvA' + o, { value: new THREE.Matrix3() }]])) });
// The surroundings for reflections: one face of a small cube each frame. The shader looks up
// where the mirrored ray meets the walls, so that a picture is right wherever in the room it
// was taken; a new one fades in.
export class Mirror {
  constructor(u) { this.u = u; this.now = 0; this.face = 6; this.at = null; this.t = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); this.cams = this.t.map(t => new THREE.CubeCamera(.08, 90, t)); for (const c of this.cams) for (const f of c.children) f.layers.set(LAYER); u.uEnv.value = u.uEnvO.value = this.t[0].texture; this.next = { C: new THREE.Vector3(), H: new THREE.Vector3(), A: new THREE.Matrix3() }; }
  stale(eye, room, stamp) { return !this.at || this.room !== room || this.stamp !== stamp || this.at.distanceTo(eye) > 2.6; }
  // Whether it looks round now, or will as soon as it is asked.
  due(eye, room, stamp) { return this.face <= 5 || this.u.uEnvF.value >= 1 && this.stale(eye, room, stamp); }
  // group: the station; eye in its metres; room or stamp: another one wants a new picture; shape(eye, { C, H, A }): the room's walls.
  step(renderer, group, eye, room, shape, stamp) {
    const u = this.u, t = performance.now(), dt = Math.min(.05, (t - (this.clock || t)) / 1000); this.clock = t;
    if (this.face > 5) { if (u.uEnvF.value < 1) { u.uEnvF.value = Math.min(1, u.uEnvF.value + dt * 3); return; } if (!this.stale(eye, room, stamp)) return; this.at = eye.clone(); this.room = room; this.stamp = stamp; this.face = 0; shape(this.at, this.next); u.uEnvO.value = u.uEnv.value; }
    const k = 1 - this.now, C = this.cams[k], T = this.t[k], first = !u.uEnvK.value;
    if (C.coordinateSystem !== renderer.coordinateSystem) { C.coordinateSystem = renderer.coordinateSystem; C.updateCoordinateSystem(); }
    group.updateWorldMatrix(true, false); C.position.copy(this.at).applyMatrix4(group.matrixWorld); C.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(group.matrixWorld)); C.updateMatrixWorld(true);
    const old = renderer.getRenderTarget(), K = u.uEnvK.value; u.uEnvK.value = 0; const auto = renderer.autoClear; renderer.autoClear = true;
    for (let n = first ? 6 : 1; n-- > 0; this.face++) { T.texture.generateMipmaps = this.face === 5; renderer.setRenderTarget(T, this.face); renderer.render(group, C.children[this.face]); }
    renderer.setRenderTarget(old); renderer.autoClear = auto; u.uEnvK.value = K;
    if (this.face > 5) { for (const q of 'PCHA') u['uEnv' + q + 'O'].value.copy(u['uEnv' + q].value); this.now = k; u.uEnv.value = T.texture; u.uEnvP.value.copy(this.at); for (const q of 'CHA') u['uEnv' + q].value.copy(this.next[q]); u.uEnvF.value = first ? 1 : 0; u.uEnvK.value = 1; }
  }
}

// The hull from close by (yard.js): plates that stand off a little, screws,
// streaks and dust in the seams, all of it gone before it could flicker.
export const hullHead = /* glsl */`
uniform sampler2D uGrain;float gH=0.;
vec3 lift(vec3 at,vec3 N,float h){vec3 a=dFdx(at),b=dFdy(at),r=cross(b,N),s=cross(N,a);float d=dot(a,r)*faceDirection;vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*s);return normalize(abs(d)*N-g);}`;
// Plates with real depth: the eye's ray is followed into the gaps (metres
// below the highest point: gaps, hatches let in, plates not quite level,
// screw heads), then a second one toward the sun, for the shadows in them.
export const hullRelief = /* glsl */`
vec3 gT=vec3(0.);float gR=0.;
float lotR(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.00584))));}
float deep(vec2 st){
 vec2 T=vec2(1.55,2.4),p=st/T;p.x+=mod(floor(p.y),2.)*.5;vec2 id=floor(p),f=fract(p)-.5,e=(.5-abs(f))*T;float d=min(e.x,e.y),r=lotR(id);
 float h=.005+.013*lotR(id+7.3)+.030*(1.-smoothstep(.008,.013,d))+.006*(1.-smoothstep(.013,.034,d));
 if(r>.42){vec2 q=abs(f*T);float w=max(q.x-T.x*.31,q.y-T.y*.275);h+=.009*(1.-smoothstep(.004,.009,abs(w)))+.016*step(.6,lotR(id+3.1))*smoothstep(.004,-.006,w);}
 if(d<.09){float o=mod(e.x<e.y?st.y:st.x,.19)-.095,s=length(vec2(o,d-.055));h-=.005*(1.-smoothstep(.007,.013,s));}
 vec2 c=e-vec2(.084,.082);h-=.005*(1.-smoothstep(.018,.026,length(c)));
 return h;}
vec2 relief(vec2 st,vec2 x,vec2 y,vec3 a,vec3 b,vec3 eye,vec3 sun,float k,out float lit){
 float det=x.x*y.y-y.x*x.y;lit=1.;if(abs(det)<1e-14)return st;
 vec3 S=(a*y.y-b*x.y)/det,B=(b*x.x-a*y.x)/det,N=normalize(cross(S,B));if(dot(N,eye)<0.)N=-N;S/=dot(S,S);B/=dot(B,B);
 float up=max(dot(eye,N),.18);vec2 go=-vec2(dot(eye,S),dot(eye,B))/up*k;float z=0.,D=.064,was=0.,h=0.;vec2 q=st;
 for(int i=0;i<14;i++){h=deep(q);if(z>=h)break;was=h-z;z+=D/14.;q=st+go*z;}
 if(z>0.&&z>=h){float o=z-h;z-=D/14.*o/max(o+was,1e-5);q=st+go*z;}
 const float s=.003;float h0=deep(q);gT=((deep(q+vec2(s,0.))-deep(q-vec2(s,0.)))*S+(deep(q+vec2(0.,s))-deep(q-vec2(0.,s)))*B)/(2.*s)*k;gT*=min(1.,1.1/max(length(gT),1e-4));
 float su=dot(sun,N);lit=mix(1.,smoothstep(0.,.05,su),k); // the plate's own back keeps the sun off its gaps
 if(su>.03){vec2 to=vec2(dot(sun,S),dot(sun,B))/max(su,.12);float dark=0.;for(int i=1;i<7;i++){float r=h0*float(i)/7.;dark=max(dark,h0-r-deep(q+to*r));}lit*=1.-k*smoothstep(.0008,.004,dark);}
 return q;}`;
export const hullBody = /* glsl */`{
 float px=max(length(dFdx(st0)),length(dFdy(st0))),near=1.-smoothstep(.004,.014,px),mid=1.-smoothstep(.02,.055,px),ld=log2(px*512.+1e-6);
 if(kind<3.){
  float dirt=px<.6?textureLod(uGrain,st*.071+.3,ld-3.8).b:.5,dust=smoothstep(.45,.8,dirt*.85+.08);diffuseColor.rgb*=1.-.26*dust*(.35+.65*mid);rough+=.16*dust;
  vec4 a=vec4(.5,0.,.5,.5);if(near>0.){a=textureLod(uGrain,st*.83,ld-.3);float cut=a.g*near;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.3+.02,cut*.5);rough+=.15*cut+.22*(a.b-.5);gH=(a.r-.5)*.00025*near;}
  if(kind==1.&&mid>0.){
   vec2 T=vec2(1.55,2.4),p=st/T;p.x+=mod(floor(p.y),2.)*.5;vec2 id=floor(p),f=fract(p),e=(.5-abs(f-.5))*T;float r=lot(id),d=min(e.x,e.y);
   float flatK=1.-gR;gH+=.006*smoothstep(.008,.03,d)*mid*flatK;
   if(r>.42){vec2 h=T*.5,q=abs((f-.5)*T);float w=max(q.x-h.x*.62,q.y-h.y*.55);diffuseColor.rgb*=1.-.45*(1.-smoothstep(.004,.009+px,abs(w)))*mid;gH+=.004*smoothstep(.006,-.006,w)*mid*flatK;}
   diffuseColor.rgb*=1.-.3*exp(-d*14.)*(.4+a.b)*mid;
   if(near>0.&&d<.08){float o=mod(e.x<e.y?st.y:st.x,.19)-.095,s=length(vec2(o,d-.055));diffuseColor.rgb*=1.-.4*(1.-smoothstep(.009,.013+px,s))*near;gH+=.002*(1.-smoothstep(.006,.012,s))*near*flatK;
    float chip=(1.-smoothstep(0.,.03*a.b,d-.012))*smoothstep(.5,.62,a.r)*smoothstep(.009,.014,d)*near;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.4,.42),chip*.7);shine=mix(shine,.9,chip);}
   // Down in a gap: dark and dull, whatever the plates around it are.
   float pit=(1.-smoothstep(.009,.014,d))*mid;diffuseColor.rgb*=1.-.75*pit;shine*=1.-pit;rough=mix(rough,.95,pit);
   diffuseColor.rgb*=1.-.22*smoothstep(.55,.85,textureLod(uGrain,vec2(st.x*.9,st.y*.03),ld-.2).b)*(1.-f.y)*mid;
  }
  rough=clamp(rough,.12,1.);
 }}`;

export const shader = /* glsl */`
#ifndef SMUDGE
#define SMUDGE .16
#endif
uniform sampler2D uGrain,uSlope;uniform samplerCube uEnv,uEnvO;uniform float uEnvK,uEnvF;uniform vec3 uEnvP,uEnvC,uEnvH,uEnvPO,uEnvCO,uEnvHO;uniform mat3 uEnvA,uEnvAO;varying vec3 vE;
#ifdef MOVING
uniform mat4 uAt;
#define AT(p) (uAt*vec4(p,1.)).xyz
#define TO(r) (mat3(uAt)*(r))
#else
#define AT(p) (p)
#define TO(r) (r)
#endif
// Where in the picture the thing lies that a ray r from p meets: on the walls of the room it was taken in.
vec3 meet(vec3 p,vec3 r,vec3 P,vec3 C,vec3 H,mat3 A){
 vec3 q=(p-C)*A,s=r*A;s+=vec3(lessThan(abs(s),vec3(1e-4)))*1e-4;vec3 h=vec3(H.xy,abs(H.z)),k;
 if(H.z<0.){float l=length(q.xz);q.xz*=min(1.,h.x*.98/max(l,1e-4));q.y=clamp(q.y,-h.y*.98,h.y*.98);k=(sign(s)*h-q)/s;float a=dot(s.xz,s.xz),b=dot(q.xz,s.xz);k.x=k.z=(-b+sqrt(max(0.,b*b+a*(h.x*h.x-dot(q.xz,q.xz)))))/max(a,1e-6);}
 else{q=clamp(q,-h*.98,h*.98);k=(sign(s)*h-q)/s;}
 return C+A*(q+s*min(k.x,min(k.y,k.z)))-P;}
// A lamp is a lit lens in a rim: brightest inside, paler where it is hottest,
// with the ribs of a diffuser up close and the room's light on the glass.
vec3 lens(vec3 al,float e,vec3 N,vec3 E){
 vec3 q=abs(vE);float d=min(q.x,min(q.y,q.z)),px=max(length(dFdx(vP)),length(dFdy(vP))),in1=smoothstep(0.,max(.007,px),d),core=smoothstep(.002,.035,d),nv=max(dot(N,E),0.);
 float rib=px<.003?sin((abs(N.y)>.7?vP.x+vP.z:vP.y)*900.)*.5+.5:.5;
 vec3 c=al*(.35+e)*mix(.28,1.,in1)*(.62+.5*core)*(.93+.14*rib)*(.7+.3*nv);
 return mix(c,vec3(dot(c,vec3(.34)))*1.25,.30*core*min(e,1.))+vL*.10*pow(1.-nv,4.);}
// al: colour. Gives the light that leaves the surface toward E.
// Each part only where it can be seen: hidden surfaces are shaded too here (the
// logarithmic depth is known only afterwards), so what is far must be cheap.
vec3 surface(vec3 al,vec3 N0,vec3 E,float kind,float gl){
 vec3 dx=dFdx(vP),dy=dFdy(vP),ex=dFdx(vE),ey=dFdy(vE);float px=max(length(dx),length(dy)),ld=log2(px*512.+1e-6),near=1.-smoothstep(.002,.007,px);vec3 an=abs(N0),U,W,N=N0;vec2 q;
 if(an.y>an.x&&an.y>an.z){q=vP.xz;U=vec3(1,0,0);W=vec3(0,0,1);}else if(an.x>an.z){q=vP.zy;U=vec3(0,0,1);W=vec3(0,1,0);}else{q=vP.xy;U=vec3(1,0,0);W=vec3(0,1,0);}
 float smud=px<.15?textureLod(uGrain,q*.29+.37,ld-1.8).b:.5,rough=.5,metal=0.,bump=.10,wear=0.;bool cloth=kind>15.5&&kind<16.5;
 if(kind<.5||kind>12.5&&kind<13.5){rough=.42+.2*smud;wear=.5;bump=.13;}
 else if(kind<1.5)rough=.40+.22*smud;
 else if(kind<2.5){rough=.30+.30*smud;bump=.16;}
 else if(kind<3.5)rough=.62;
 else if(kind<11.5){metal=1.;float br=textureLod(uGrain,q*vec2(.9,1.6),ld+.4).a;rough=.22+.24*br+.18*smud;al*=.82+.3*br;bump=.05;}
 else if(kind<12.5){float g=textureLod(uGrain,q*vec2(.42,.62),ld-1.).a,f=near>0.?textureLod(uGrain,q*vec2(1.3,2.1)+.2,ld+.7).a:.5;al*=mix(vec3(.62,.52,.44),vec3(1.14,1.1,1.02),smoothstep(.25,.75,g*.65+f*.35));rough=.30+.2*g;bump=.06;}
 else if(kind<14.5){rough=.55+.2*smud;bump=.26;al+=.006;}
 else if(kind<15.5){rough=.20+.22*smud;wear=1.;bump=.045;}
 else if(kind<16.5){rough=.95;bump=.55;al*=.97;}
 else if(kind<17.5)rough=.06;
 else if(kind<18.5){rough=.36+.16*smud;bump=.035;}
 else if(kind<19.5){rough=.74+.1*smud;bump=.03;}
 else if(kind<20.5){rough=.46+.2*smud;bump=.42;al*=.9+.2*smud;}
 else if(kind<21.5)rough=.10+.08*smud;
 else if(kind>22.5){
  rough=.34+.12*smud;bump=.075;
 }
 else{rough=.40+.18*smud;metal=.35;wear=.7;bump=.05;}
 al*=1.-SMUDGE*smoothstep(.52,.8,smud)*(1.-metal*.5);
 // hard edges: d to the nearest, rounded and worn; dirt in the inner corners
 vec3 e=abs(vE);float d=e.x,sg=vE.x;vec2 g2=vec2(ex.x,ey.x);if(e.y<d){d=e.y;sg=vE.y;g2=vec2(ex.y,ey.y);}if(e.z<d){d=e.z;sg=vE.z;g2=vec2(ex.z,ey.z);}if(kind>22.5)d=100.;
 float w=max(.007,px*1.2),grit=.5;
 if(near>0.){vec4 T=textureLod(uGrain,q*1.9,ld+.9);vec2 B=cloth?textureLod(uSlope,q*5.,ld+2.3).ba:textureLod(uSlope,q*3.1,ld+1.6).rg;B=B*2.-1.;grit=T.r;
  float cut=T.g*near;rough+=.22*cut;al=mix(al,al*1.25+.02,cut*.35*(1.-metal));N-=(B.x*U+B.y*W)*bump*near;}
 if(px<.014){float on=1.-smoothstep(.007,.014,px);
  if(sg<0.){if(d<.2)al*=1.-.42*exp(-d*26.)*on;}
  else if(d<max(w,.02)){vec3 R1=cross(dy,N0),R2=cross(N0,dx);float det=dot(dx,R1);vec3 g=(g2.x*R1+g2.y*R2)*sign(sg)/(abs(det)<1e-12?1e-12:det);g/=max(length(g),1.);
   N-=g*(1.-smoothstep(0.,w,d))*.95*on;float ch=(1.-smoothstep(0.,.004+.016*smud*smud,d))*smoothstep(.42,.62,grit*.6+smud*.4)*wear*near;al=mix(al,vec3(.42,.43,.44),ch*.8);metal=mix(metal,1.,ch*.8);rough=mix(rough,.34,ch);}}
 N=normalize(N);
 float k=length(vD);vec3 L=vD/(k+1e-4);float nv=max(dot(N,E),0.),fr=1.-nv,f2=fr*fr;
 {vec3 a=dFdx(N),b=dFdy(N);rough=min(1.,sqrt(rough*rough+min(.22,.7*(dot(a,a)+dot(b,b)))));}
 vec3 F0=mix(vec3(.04),al,metal),F=F0+(max(vec3(1.-rough),F0)-F0)*(f2*f2*fr);
 vec3 c=al*(1.-metal)*vL*max(.25,1.+(dot(N,L)-dot(N0,L))*k*1.35);
 vec3 H=normalize(L+E);float a2=rough*rough;a2=a2*a2+1e-4;float nh=max(dot(N,H),0.),D=nh*nh*(a2-1.)+1.;
 c+=vL*k*F*min(a2/(D*D)*.22,9.)*max(dot(N,L),0.)*gl*1.6;
 // the room mirrored; dull things only take its light
 vec3 env=vL*.42;float mi=uEnvK<.5?0.:max(smoothstep(.4,.6,metal),max(1.-smoothstep(.36,.48,rough),smoothstep(.7,.88,fr)));
 if(mi>0.){vec3 r=TO(reflect(-E,N)),p=AT(vP),m=textureLod(uEnv,meet(p,r,uEnvP,uEnvC,uEnvH,uEnvA),rough*5.6).rgb;if(uEnvF<1.)m=mix(textureLod(uEnvO,meet(p,r,uEnvPO,uEnvCO,uEnvHO,uEnvAO),rough*5.6).rgb,m,uEnvF);env=mix(env,m,mi);}
 c+=(env+vL*.3*metal)*F*clamp(dot(vL,vec3(.4))*2.2,.2,1.)*(1.+metal*.5)*(kind<3.5&&kind>.5?.8:1.);
 if(kind>22.5)c+=al*vL*mix(vec3(.9),vec3(.76,.92,.44),step(al.r,al.g))*max(-dot(N,L),0.)*k;
 if(cloth||kind>18.5&&kind<19.5)c+=al*vL*f2*fr*.35;
 return c;}
`;
