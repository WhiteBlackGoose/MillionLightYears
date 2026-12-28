import * as THREE from 'three';
import { clock } from './glsl.js';
import { fogU } from './fog.js';

// Glass of the lift tubes: clear, with a faint hexagonal carbon lattice
// (a nanotube's honeycomb rolled into a cylinder), bright at grazing angles
// and with a slow light pulse running along it while the car moves.
// Used outside (ship units) and in the shaft (metres): rep sets the lattice
// cells round the tube and per unit of length.
// log: the scene's logarithmic depth (outside); the cabin shaders do without.
export function nanoGlass(around = 24, along = 1, log = true) {
  return new THREE.ShaderMaterial({
    defines: log ? {} : { NOLOG: 1 },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uFogD: fogU, uTime: clock, uRun: { value: 0 }, uRep: { value: new THREE.Vector2(around, along) }, uLen: { value: 1 } },
    vertexShader: /* glsl */`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv; varying vec3 vN, vV;
      uniform float uLen;
      void main() {
        vUv = vec2(uv.x, uv.y * uLen);
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
        #ifndef NOLOG
        #include <logdepthbuf_vertex>
        #endif
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vN, vV;
      uniform vec2 uRep; uniform float uTime, uRun, uFogD;
      #include <logdepthbuf_pars_fragment>
      // Distance to the edges of a hexagonal grid.
      float hexEdge(vec2 p) {
        p.x *= 1.1547; p.y += mod(floor(p.x), 2.) * .5;
        vec2 f = abs(fract(p) - .5);
        return abs(max(f.x * 1.5 + f.y, f.y * 2.) - 1.);
      }
      void main() {
        #ifndef NOLOG
        #include <logdepthbuf_fragment>
        #endif
        float fr = pow(1. - abs(dot(normalize(vN), normalize(vV))), 3.);
        vec2 p = vec2(vUv.x * uRep.x, vUv.y * uRep.y);
        float e = hexEdge(p), w = fwidth(e) * 1.5;
        float line = 1. - smoothstep(0., .06 + w, e);
        float pulse = uRun * smoothstep(.9, 1., sin(vUv.y * .6 - uTime * 5.) * .5 + .5);
        vec3 c = vec3(.55, .85, 1.) * (line * (.22 + 1.6 * pulse) + fr * .5) + vec3(.03, .05, .07);
        gl_FragColor = vec4(c, clamp(.08 + fr * .5 + line * .35, 0., .85));
        #ifndef NOLOG
        gl_FragColor.a *= exp(-uFogD * length(vV)); // drawn over the fog layer
        #endif
      }`
  });
}
