// What makes the shapes of forge.js look like the ship's rooms: round things smooth, hard edges rounded and worn, and a
// material for every colour. The look itself is the ship's own (station/surface.js).
import { BufferAttribute, Matrix4, Vector3 } from 'three';
import { edges, materialOf, grain, shader, Mirror } from '../station/surface.js';
export { shader as SURFACE };
const ROUND = Math.cos(50 * Math.PI / 180), Q = 2048;
// Flat faces that meet at a small angle were meant to be round: they share their normals. p, n: corners, three to a face.
export function smooth(p, n) {
  const N = p.length / 9, F = new Float32Array(N * 3), A = new Float32Array(N), flat = new Uint8Array(N), at = new Map();
  for (let t = 0; t < N; t++) { const j = t * 9, ax = p[j + 3] - p[j], ay = p[j + 4] - p[j + 1], az = p[j + 5] - p[j + 2], bx = p[j + 6] - p[j], by = p[j + 7] - p[j + 1], bz = p[j + 8] - p[j + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1; F[t * 3] = x / l; F[t * 3 + 1] = y / l; F[t * 3 + 2] = z / l; A[t] = l;
    let f = 1; for (let i = 0; i < 3; i++) if (n[j + i * 3] * F[t * 3] + n[j + i * 3 + 1] * F[t * 3 + 1] + n[j + i * 3 + 2] * F[t * 3 + 2] < .9995) f = 0; flat[t] = f; if (!f) continue;
    for (let i = 0; i < 3; i++) { const k = Math.round(p[j + i * 3] * Q) * 73856093 + Math.round(p[j + i * 3 + 1] * Q) * 19349663 + Math.round(p[j + i * 3 + 2] * Q) * 83492791, l = at.get(k); if (l) l.push(t); else at.set(k, [t]); } }
  for (let t = 0; t < N; t++) { if (!flat[t]) continue; const j = t * 9, a = F[t * 3], b = F[t * 3 + 1], c = F[t * 3 + 2]; for (let i = 0; i < 3; i++) { const l = at.get(Math.round(p[j + i * 3] * Q) * 73856093 + Math.round(p[j + i * 3 + 1] * Q) * 19349663 + Math.round(p[j + i * 3 + 2] * Q) * 83492791); if (l.length < 2) continue; let x = 0, y = 0, z = 0; for (const o of l) { const d = F[o * 3], e = F[o * 3 + 1], f = F[o * 3 + 2]; if (d * a + e * b + f * c > ROUND) { x += d * A[o]; y += e * A[o]; z += f * A[o]; } } const m = Math.hypot(x, y, z); if (m > 1e-9) { n[j + i * 3] = x / m; n[j + i * 3 + 1] = y / m; n[j + i * 3 + 2] = z / m; } } }
  return n; }
export function finish(g) {
  const p = g.attributes.position.array, n = smooth(p, g.attributes.normal.array), c = g.attributes.color.array, k = new Float32Array(p.length / 3); const it = edges(p, n); let r; do r = it.next(); while (!r.done);
  for (let i = 0; i < k.length; i++) k[i] = materialOf(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]); g.setAttribute('edge', new BufferAttribute(r.value, 3)); g.setAttribute('stuff', new BufferAttribute(k, 1)); return g; }
// The uniforms the look needs, shared by all its materials.
let look = null; export function looks() { if (look) return look; const g = grain(); return look = { uGrain: { value: g.a }, uSlope: { value: g.b }, uEnv: { value: null }, uEnvK: { value: 0 }, uEnvP: { value: new Vector3() } }; }
let mirror = null; export const reflect = () => mirror ||= new Mirror(looks());
// Vertex and fragment parts. In the fragment shader fill vP (m), vL (light), vD (its direction, as long as it is one-sided).
export const VERT = 'attribute vec3 edge;attribute float stuff;varying vec3 vE;varying float vStuff;\n', VERT_IN = 'vE=dot(edge,edge)<1e-9?vec3(100.):edge;vStuff=stuff;', FRAG = '\n#define SMUDGE .04\nvarying float vStuff;vec3 vP,vL,vD;\n' + shader;

// The outside: plates with seams and screws, each a little different, edges rounded, dust where it gathers. For a lit
// material (MeshStandardMaterial); in the place of its normal maps. vLo: metres in the part itself.
// Seen from a room the hull goes without: it is mostly hidden, and hidden surfaces are shaded too.
export const fine = { value: 1 };
export const HULL_HEAD = /* glsl */`uniform float uFine;
float hullH(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x);}`;
export const HULL_NORMAL = /* glsl */`if(uFine>.5){
 vec3 Vp=-vViewPosition,dx=dFdx(Vp),dy=dFdy(Vp);float px=max(length(dx),length(dy));vec3 an=abs(normalize(cross(dFdx(vLo),dFdy(vLo))));vec2 q=an.y>an.x&&an.y>an.z?vLo.xz:an.x>an.z?vLo.zy:vLo.xy;
 vec4 T=texture2D(uGrain,q*.23);float sm=T.b,near=1.-smoothstep(.004,.02,px),h=0.,big=stuff<14.||stuff>21.5?1.:0.,seen=1.-smoothstep(.015,.07,px);bool bare=stuff>10.5&&stuff<11.5;
 if(big>.5&&seen>0.&&lamp<.05){vec2 s=vec2(2.3,1.72),p=q+vec2(1.15,.86),id=floor(p/s),f=(fract(p/s)-.5)*s,e=s*.5-abs(f);float d=min(e.x,e.y),r=hullH(id),w=.011+px;
  diffuseColor.rgb*=1.+(r-.5)*.2*seen;diffuseColor.rgb*=1.-.42*seen*(1.-smoothstep(w*.5,w*1.3,d));diffuseColor.rgb*=1.-.24*seen*exp(-d*14.)*smoothstep(.35,.7,sm);roughnessFactor=clamp(roughnessFactor+(r-.5)*.22,.08,1.);h-=.006*(1.-smoothstep(0.,.02,d))*near;
  vec2 b=abs(e-.06);float sc=length(vec2(min(b.x,abs(e.x-s.x*.5)),b.y));if(px<.012){float m=1.-smoothstep(.012,.012+px,sc);diffuseColor.rgb*=1.-.45*m;h+=.004*m;}
  float st=texture2D(uGrain,vec2(q.x*.9,q.y*.05)).b;diffuseColor.rgb*=1.-.2*seen*smoothstep(.5,.85,st);}
 h+=(T.r-.5)*.0016*near;roughnessFactor=clamp(roughnessFactor+(sm-.5)*.3-(bare?.16:0.),.06,1.);if(bare||stuff>21.5)metalnessFactor=bare?.95:.55;
 vec3 N0=normal,R1=cross(dy,N0),R2=cross(N0,dx);float det=dot(dx,R1);det=abs(det)<1e-12?1e-12:det;
 if(near>0.){vec3 gr=(dFdx(h)*R1+dFdy(h)*R2)/det;normal-=gr*min(1.,1.4/max(length(gr),1e-4))*near;}
 vec3 e3=abs(vE);float d=e3.x,sg=vE.x;if(e3.y<d){d=e3.y;sg=vE.y;}if(e3.z<d){d=e3.z;sg=vE.z;}float w=max(.022,px*1.3),on=1.-smoothstep(.03,.12,px);vec2 g2=vec2(dFdx(d),dFdy(d));
 if(on>0.){if(sg<0.){if(d<.4)diffuseColor.rgb*=1.-.4*exp(-d*12.)*on;}else if(d<w*2.){vec3 g=(g2.x*R1+g2.y*R2)/det;g/=max(length(g),1.);normal-=g*(1.-smoothstep(0.,w,d))*.95*on;float ch=(1.-smoothstep(0.,.006+.03*sm*sm,d))*smoothstep(.45,.6,T.r*.5+sm*.5)*on*step(lamp,.05);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.47,.49),ch*.7);metalnessFactor=mix(metalnessFactor,.9,ch*.7);}}
 normal=normalize(normal); }`;
