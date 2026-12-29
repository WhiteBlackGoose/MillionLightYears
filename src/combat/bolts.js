// Laser bolts and the flash at a muzzle: one draw for all of them. Each is a
// quad along the bolt that turns its broad side to the eye, white-hot in the
// middle with a wide coloured halo, drawn in one pass so that core and halo
// can never flicker against each other. Far off it keeps a pixel or two.
import * as T from 'three';
import { depthOf, shared } from '../core.js';
export function boltView(scene, max) {
  const g = new T.InstancedBufferGeometry(), A = {};
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3)); g.setAttribute('corner', new T.BufferAttribute(new Float32Array([-1, 0, 1, 0, 1, 1, -1, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [k, n] of [['tail', 3], ['head', 3], ['tint', 4]]) { A[k] = new T.InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(T.DynamicDrawUsage); g.setAttribute(k, A[k]); }
  g.instanceCount = 1; // one of no size: the shader is compiled with the first frames
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, uniforms: { uNearD: shared.uNearD },
    vertexShader: `attribute vec2 corner;attribute vec3 tail,head;attribute vec4 tint;uniform float uNearD;varying vec2 vQ;varying vec3 vC;varying float vA;
      void main(){vec4 a=modelViewMatrix*vec4(tail,1.),b=modelViewMatrix*vec4(head,1.);float far=max(-a.z,-b.z);
        float w=tint.w*4.5,wide=max(w,far*.0034);if(w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 d=b.xyz-a.xyz;float L=length(d);vec3 u=L>1e-4?d/L:vec3(0.,1.,0.),s=cross(u,normalize(a.xyz+b.xyz));float k=length(s);
        s=k>1e-3?s/k:vec3(1.,0.,0.);
        // Seen along its flight a bolt is a disc of light, not a thin line.
        vec3 v=normalize(cross(normalize(a.xyz+b.xyz),s));vec4 m=vec4(mix(a.xyz,b.xyz,corner.y)+s*corner.x*wide+v*(corner.y-.5)*2.*wide*(dot(v,u)<0.?-1.:1.),1.);
        gl_Position=projectionMatrix*m;gl_Position.z=(${depthOf('gl_Position.w')}*2.-1.)*gl_Position.w;
        float seen=L*k+2.*wide;vA=seen/(2.*wide);vQ=vec2(corner.x,(corner.y*2.-1.)*vA);vC=tint.rgb*min(1.,w/wide+.45);}`,
    fragmentShader: `varying vec2 vQ;varying vec3 vC;varying float vA;
      void main(){float y=max(abs(vQ.y)-(vA-1.),0.),r2=vQ.x*vQ.x+y*y;if(r2>1.)discard;float edge=(1.-r2);edge*=edge;
        float core=exp(-r2*58.),halo=exp(-r2*7.5)*edge,tip=smoothstep(-vA,vA,vQ.y)*.55+.45;
        gl_FragColor=vec4((vec3(16.,17.,18.)*core+vC*(halo*.85+core*1.5))*tip,0.);}` }));
  mesh.frustumCulled = false; mesh.renderOrder = 13; scene.add(mesh); let n = 0, frames = 4;
  return { mesh,
    begin() { n = 0; },
    // tail, head: from the camera; w: half width of the core.
    put(tail, head, c, w, k = 1) { if (n >= max) return; A.tail.array.set([tail.x, tail.y, tail.z], n * 3); A.head.array.set([head.x, head.y, head.z], n * 3); A.tint.array.set([c[0] * k, c[1] * k, c[2] * k, w], n * 4); n++; },
    end() { if (frames > 0) frames--; mesh.visible = n > 0 || frames > 0; if (!mesh.visible) return; g.instanceCount = Math.max(1, n); if (!n) A.tint.array.fill(0, 0, 4); for (const k in A) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, Math.max(1, n) * A[k].itemSize); A[k].needsUpdate = true; } } };
}
