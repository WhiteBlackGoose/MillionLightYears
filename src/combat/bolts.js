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
    // Each end has the width that fits its own distance (a beam begins at the
    // hand and ends kilometres off), and depth is worked out for every pixel:
    // between the ends of a long line the GPU would guess it far too deep.
    vertexShader: `attribute vec2 corner;attribute vec3 tail,head;attribute vec4 tint;varying vec4 vP;varying vec3 vC;
      void main(){vec4 a=modelViewMatrix*vec4(tail,1.),b=modelViewMatrix*vec4(head,1.);
        float w=tint.w*4.5;if(w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float z=max(0.,-mix(a.z,b.z,corner.y)),wide=max(min(w,.02+.16*z),z*.0048);
        // Its two ends as seen from the eye span the plane it lies in. How much
        // of its length one sees is not the same at both ends: a beam into the
        // distance passes the hand sideways and ends pointing away.
        vec3 A=normalize(a.xyz),B=normalize(b.xyz),u=normalize(b.xyz-a.xyz+vec3(0.,1e-6,0.)),e=mix(A,B,corner.y),s=cross(A,B),to=B-A;float L=length(b.xyz-a.xyz),n=length(s);
        s=n>1e-5?s/n:normalize(cross(e,abs(e.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)));
        vec3 v=normalize(cross(s,e));if(dot(v,to)<0.)v=-v;float side=(corner.y-.5)*2.;
        gl_Position=projectionMatrix*vec4(mix(a.xyz,b.xyz,corner.y)+s*corner.x*wide+v*side*wide,1.);gl_Position.z=0.;
        // Past the tail and past the head, in metres; across; its width here.
        vP=vec4(corner.x*wide,mix(-wide,L*length(cross(u,A)),corner.y),mix(L*length(cross(u,B)),-wide,corner.y),wide);vC=tint.rgb*min(1.,min(w,.02+.16*z)/wide+.55);}`,
    fragmentShader: `uniform float uNearD;varying vec4 vP;varying vec3 vC;
      void main(){float x=vP.x/vP.w,y=max(max(-vP.y,-vP.z),0.)/vP.w,r2=x*x+y*y;if(r2>1.)discard;float w=1./gl_FragCoord.w,edge=(1.-r2);edge*=edge;
        float core=exp(-r2*58.),halo=exp(-r2*7.5)*edge,p=max(vP.y,0.),q=max(vP.z,0.),tip=.6+.4*p/(p+q+1e-4);
        gl_FragDepth=${depthOf('w')};
        gl_FragColor=vec4((vec3(16.,17.,18.)*core+vC*(halo*.85+core*1.5))*tip,0.);}` }));
  mesh.frustumCulled = false; mesh.renderOrder = 13; scene.add(mesh); let n = 0, frames = 4;
  return { mesh,
    begin() { n = 0; },
    // tail, head: from the camera; w: half width of the core.
    put(tail, head, c, w, k = 1) { if (n >= max) return; A.tail.array.set([tail.x, tail.y, tail.z], n * 3); A.head.array.set([head.x, head.y, head.z], n * 3); A.tint.array.set([c[0] * k, c[1] * k, c[2] * k, w], n * 4); n++; },
    end() { if (frames > 0) frames--; mesh.visible = n > 0 || frames > 0; if (!mesh.visible) return; g.instanceCount = Math.max(1, n); if (!n) A.tint.array.fill(0, 0, 4); for (const k in A) { A[k].clearUpdateRanges(); A[k].addUpdateRange(0, Math.max(1, n) * A[k].itemSize); A[k].needsUpdate = true; } } };
}
