// The light in the ship's rooms on the graphics card: the file worked out beforehand (lightbox.js), a block for each room.
import * as THREE from 'three';
import { BOXES, BYTES, FULL, unpackOne } from './lightbox.js';
const BY = new Map(BOXES.map(b => [b.id, b])), BRIGHT = 1; // how bright a lamp's light looks beside the lamp itself
const block = (n, d) => { const t = new THREE.Data3DTexture(d, ...n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
export class Shine {
  constructor() { this.bytes = null; this.settled = false; this.rooms = new Map(); this.none = block([1, 1, 1], new Uint8Array(4).fill(128));
    this.u = { uBoxA: { value: this.none }, uBoxB: { value: this.none }, uBoxM: { value: new THREE.Matrix4() }, uBoxN: { value: new THREE.Vector3(1, 1, 1) }, uShine: { value: 0 }, uTone: { value: new THREE.Color(1, 1, 1) } }; }
  async load(url = new URL('./ship-light.bin', import.meta.url).href) { if (this.asked) return; this.asked = true; try { const r = await fetch(url); if (!r.ok) throw Error(r.status); const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); if (b.length !== BYTES) throw Error('another ship'); this.bytes = b; } catch (e) { console.warn('light of the ship', e); } this.settled = true; }
  of(id) { let q = this.rooms.get(id); if (q || !this.bytes) return q; const b = BY.get(id), d = unpackOne(this.bytes, b); this.rooms.set(id, q = { ...d, b, a: block(b.n, d.light), c: block(b.n, d.from), n: new THREE.Vector3(...b.n) }); return q; }
  // Before a room is drawn.
  use(id, tone) { const q = this.of(id), u = this.u; u.uTone.value.set(tone); u.uShine.value = q ? BRIGHT : 0; if (!q) return; u.uBoxA.value = q.a; u.uBoxB.value = q.c; u.uBoxM.value = q.b.back; u.uBoxN.value = q.n; }
  // The light at a point, for things that move: a from all around, b from the side of l (moving.js).
  at(id, p, out) { const q = this.of(id); if (!q) return null; const { n } = q.b, v = at.copy(p).applyMatrix4(q.b.back), g = [v.x * n[0] - .5, v.y * n[1] - .5, v.z * n[2] - .5].map((x, i) => Math.max(0, Math.min(n[i] - 1.001, x))), i0 = g.map(Math.floor), c = [0, 0, 0], d = [0, 0, 0];
    for (let k = 0; k < 8; k++) { let w = 1, i = 0, m = 1; for (let j = 0; j < 3; j++) { const o = k >> j & 1, f = g[j] - i0[j]; w *= o ? f : 1 - f; i += (i0[j] + o) * m; m *= n[j]; } for (let j = 0; j < 3; j++) { c[j] += q.light[i * 4 + j] / 255 * w; d[j] += (q.from[i * 4 + j] / 127 - 1) * w; } }
    const r = Math.min(1, Math.hypot(...d)), [x, y, z] = c.map(v => v * v * FULL * BRIGHT); out.a.set(x, y, z).multiplyScalar(1 - r); out.b.set(x, y, z).multiplyScalar(3 * r); out.l.set(...d); return out; }
}
const at = new THREE.Vector3();
export const SHINE = /* glsl */`
precision highp sampler3D;uniform sampler3D uBoxA,uBoxB;uniform mat4 uBoxM;uniform vec3 uBoxN,uTone;uniform float uShine;
// What falls on a surface at p that faces n; dir: where it mostly comes from.
vec3 shine(vec3 p,vec3 n,out vec3 dir){if(uShine<=0.){dir=vec3(0.,.4,0.);return vec3(.42,.42,.44)*(.75+.35*n.y);}
 vec3 u=clamp((uBoxM*vec4(p+n*.17,1.)).xyz,.5/uBoxN,1.-.5/uBoxN),a=texture(uBoxA,u).rgb,b=texture(uBoxB,u).xyz*(255./127.)-1.;float m=length(b),r=min(m,.98),q=.5+.5*dot(b,n)/max(m,1e-4),e=1.+2.*r,k=(1.-r)/(1.+r);dir=b/max(m,1e-4)*r;
 return a*a*${FULL.toFixed(1)}*uShine*(k+(1.-k)*(e+1.)*pow(max(q,1e-4),e));}`;
