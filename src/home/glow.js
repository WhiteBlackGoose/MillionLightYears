// The light in the rooms on the graphics card. Every cell of the station (a room with the halves of its tubes) has a place in
// one block of points that says how much light passes there and from where (bake.js works it out, pantry.js asks for it).
import * as THREE from 'three';
import { NX, NY, NZ } from './bake.js';
import { LIGHTS } from './lights.js';
import { W, H } from './site.js';
import { light } from './pantry.js';
const AX = 4, AY = 4, AZ = 2, SLOTS = AX * AY * AZ, IX = 11, IY = 7, IZ = 11;
const block = (x, y, z, data, type, filter) => { const t = new THREE.Data3DTexture(data, x, y, z); t.format = THREE.RGBAFormat; t.type = type; t.minFilter = t.magFilter = filter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
export class Glow {
  constructor() { const big = () => block(NX * AX, NY * AY, NZ * AZ, new Uint16Array(NX * AX * NY * AY * NZ * AZ * 4), THREE.HalfFloatType, THREE.LinearFilter); this.a = big(); this.b = big(); this.map = block(IX, IY, IZ, new Uint8Array(IX * IY * IZ * 4).fill(255), THREE.UnsignedByteType, THREE.NearestFilter); this.slots = Array.from({ length: SLOTS }, () => ({ key: null, cell: null, t: 0 })); this.mid = new Map(); this.t = 0;
    this.u = { uGA: { value: this.a }, uGB: { value: this.b }, uGI: { value: this.map }, uSunD: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(0, 0, 0) }, uLight: { value: LIGHTS.map(l => new THREE.Color(...l[1])) } }; }
  // cells: [{ c: [x, y, z], key, job(), wide, round, kind }], the nearest first. Returns how many wait.
  step(gl, cells) { this.t++; const want = cells.slice(0, SLOTS), here = new Set(want.map(q => q.c.join())), M = this.map.image.data; let wait = 0, changed = false, room = 1;
    for (const s of this.slots) if (s.cell && !here.has(s.cell)) { s.cell = null; }
    for (const q of want) { const id = q.c.join(); let s = this.slots.find(s => s.cell === id); if (s?.key === q.key) continue; const g = light(q.key, q.job); if (!g) { wait++; continue; } if (g.bad || !room) continue; room--; // one a frame
      if (!s) { s = this.slots.filter(s => !s.cell).sort((a, b) => a.t - b.t)[0]; if (!s) continue; s.cell = id; } s.key = q.key; s.t = this.t; const i = this.slots.indexOf(s), at = new THREE.Vector3(i % AX * NX, (Math.floor(i / AX) % AY) * NY, Math.floor(i / AX / AY) * NZ); for (const [from, to] of [[g.light, this.a], [g.from, this.b]]) { const t = block(NX, NY, NZ, from, THREE.HalfFloatType, THREE.LinearFilter); gl.copyTextureToTexture(t, to, null, at); t.dispose(); } this.mid.set(id, g.mid); changed = true; }
    const now = new Uint8Array(M.length).fill(255); for (const q of cells) { const [x, y, z] = q.c, i = (x + 5 + IX * (y + 3 + IY * (z + 5))) * 4, k = this.slots.findIndex(s => s.cell === q.c.join()); now[i] = k < 0 ? 255 : k; now[i + 1] = q.wide; now[i + 2] = q.round; now[i + 3] = q.kind; } if (now.some((v, i) => v !== M[i])) { M.set(now); this.map.needsUpdate = true; } return wait; }
  free() { this.a.dispose(); this.b.dispose(); this.map.dispose(); } }
// glow(place, normal, out where it mostly comes from): what falls on a surface there. sun(place, normal): what the sun sends in.
const f = n => n.toFixed(4);
export const GLOW = /* glsl */`
precision highp sampler3D;uniform sampler3D uGA,uGB,uGI;uniform vec3 uSunD,uSunC,uLight[${LIGHTS.length}];
const vec3 gC=vec3(${f(W)},${f(H)},${f(W)}),gN=vec3(${NX}.,${NY}.,${NZ}.),gT=vec3(${NX * AX}.,${NY * AY}.,${NZ * AZ}.);
vec4 gCell(vec3 p,out vec3 l){vec3 c=floor(p/gC+.5);l=p-c*gC;ivec3 i=ivec3(c)+ivec3(5,3,5);if(any(lessThan(i,ivec3(0)))||any(greaterThanEqual(i,ivec3(${IX},${IY},${IZ}))))return vec4(255.);return floor(texelFetch(uGI,i,0)*255.+.5);}
vec3 gAt(vec3 l,float s){return (clamp((l/gC+.5)*gN,vec3(.5),gN-.5)+vec3(mod(s,${AX}.),mod(floor(s/${AX}.),${AY}.),floor(s/${AX * AY}.))*gN)/gT;}
vec3 glow(vec3 p,vec3 n,out vec3 dir){vec3 l;vec4 g=gCell(p+n*.17,l);if(g.x>250.){dir=vec3(0.,.4,0.);return vec3(.42,.42,.44)*(.75+.35*n.y);}vec3 u=gAt(l,g.x);vec3 a=texture(uGA,u).rgb,b=texture(uGB,u).xyz;float m=length(b),r=min(m,.98),q=.5+.5*dot(b,n)/max(m,1e-4),e=1.+2.*r,k=(1.-r)/(1.+r);dir=b/max(m,1e-4)*r;return a*(k+(1.-k)*(e+1.)*pow(max(q,1e-4),e));}
vec3 sun(vec3 p,vec3 n){float c=dot(n,uSunD);if(c<=0.||uSunC.g<=.001)return vec3(0.);vec3 l;vec4 g=gCell(p+n*.05,l);if(g.x>250.)return vec3(0.);vec3 s=uSunD;float on=0.,t=0.;
 if(max(abs(l.x),abs(l.z))>3.52){bool x=abs(l.x)>abs(l.z);vec2 o=vec2(x?l.z:l.x,l.y+.68),d=vec2(x?s.z:s.x,s.y);float a=dot(d,d),b=dot(o,d),e=dot(o,o)-3.53;if(a>1e-4&&e<0.){t=(-b+sqrt(b*b-a*e))/a;vec2 h=o+d*t;float z=(x?abs(l.x+s.x*t):abs(l.z+s.z*t));on=step(-.35,h.y)*step(.2,abs(h.x))*step(z,6.3)*step(3.75,z)*step(.06,abs(z-5.));}}
 else if(g.w>.5){vec3 o=l-vec3(0.,g.w>1.5?-.68:-.9,0.);float R=g.w>1.5?2.4:3.42,b=dot(o,s),e=dot(o,o)-R*R;t=-b+sqrt(max(0.,b*b-e));on=e<0.?smoothstep(-.05,.05,o.y+s.y*t-(g.w>1.5?.5:-.3)):0.;}
 else{vec3 w=vec3(3.42,2.12,3.42),m=(sign(s)*w-l)/(abs(s)*sign(s)+vec3(1e-6));vec3 k=vec3(s.x>=0.?m.x:(-w.x-l.x)/min(s.x,-1e-6),s.y>=0.?m.y:(-w.y-l.y)/min(s.y,-1e-6),s.z>=0.?m.z:(-w.z-l.z)/min(s.z,-1e-6));t=min(k.x,min(k.y,k.z));vec3 h=l+s*t;float side=t==k.x?(s.x>0.?0.:1.):t==k.y?(s.y>0.?2.:3.):(s.z>0.?4.:5.),soft=.012+t*.006;bool wide=mod(floor(g.y/exp2(side)),2.)>.5,rnd_=mod(floor(g.z/exp2(side)),2.)>.5;
  if(side>1.5&&side<3.5){if(wide){vec2 q=2.1-abs(h.xz);on=smoothstep(-soft,soft,min(q.x,q.y));}}else{vec2 q=vec2(side<1.5?h.z:h.x,h.y);if(wide){vec2 e=vec2(2.3,1.15)-abs(q-vec2(0.,.35));on=smoothstep(-soft,soft,min(min(e.x,e.y),abs(abs(q.x)-.767)-.035));}else if(rnd_)on=smoothstep(-soft,soft,1.5-length(q-vec2(0.,.15)));}}
 if(on<=0.)return vec3(0.);float shade=0.;for(int i=0;i<9;i++){float d=.42+float(i)*.4;if(d>t-.45)break;shade=max(shade,texture(uGA,gAt(l+n*.06+s*d,g.x)).a);}return uSunC*c*on*(1.-smoothstep(.12,.5,shade));}`;
