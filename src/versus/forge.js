// Shapes for the fighting stations: the same solids the ship's rooms are made of (station/kit.js), collected into
// one geometry with baked colours. A colour of TEAM becomes the side's own colour in the picture.
import * as THREE from 'three';
import { Kit, Bin, PAL } from '../station/kit.js';
import { finish } from './finish.js';
export { PAL };
export const TEAM = 0x00ff01;
export const at = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
// box(m,w,h,l,col,glow) soft(m,w,h,l,col,r,glow) cyl(m,r0,r1,h,col,glow,n) ball(m,r,col,glow) torus(m,R,r,col,glow) pipe([Vector3…],r,col,glow) — glow 0..3: gives light.
export function forge(draw) {
  const k = Object.create(Kit.prototype); k.bin = new Bin(true); draw(k); const b = k.bin, g = new THREE.BufferGeometry(), c = b.c.take(), e = b.k.take(), t = new THREE.Color(TEAM);
  g.setAttribute('position', new THREE.BufferAttribute(b.p.take(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.n.take(), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const lit = new Float32Array(c.length / 3 * 2); for (let i = 0; i < lit.length / 2; i++) { lit[i * 2] = e[i * 4]; lit[i * 2 + 1] = Math.abs(c[i * 3] - t.r) + Math.abs(c[i * 3 + 1] - t.g) + Math.abs(c[i * 3 + 2] - t.b) < .002 ? 1 : 0; } g.setAttribute('lit', new THREE.BufferAttribute(lit, 2)); return finish(g); }
