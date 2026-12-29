import * as THREE from 'three';
import { wOf, shared } from './core.js';

// All weather fog, in one place: a full-screen layer drawn after the sky and
// clouds that reads the depth already laid down, so ground, trees, ship and sky
// sink into the very same air. Two parts: a layer thinning out with height
// (mist, rain haze) and an even one (inside a cloud).
const LAYER = 320; // e-folding height of the ground layer, m
export const fogU = { value: 0 }; // density at the camera, for near glass that draws over the layer

export function fogLayer() {
  const depth = { value: null }, rot = { value: new THREE.Matrix3() }, tan = { value: new THREE.Vector2() }, m4 = new THREE.Matrix4();
  const u = { uNearD: shared.uNearD, tD: depth, uRot: rot, uTan: tan, uUp: { value: new THREE.Vector3(0, 1, 0) }, uC: { value: new THREE.Vector3() }, uF: { value: 0 }, uB: { value: 0 }, uFrom: { value: 0 } };
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'uniform mat3 uRot;uniform vec2 uTan;varying vec3 vD;void main(){vD=uRot*vec3(position.xy*uTan,-1.);gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: /* glsl */`uniform highp sampler2D tD;uniform vec3 uUp,uC;uniform float uF,uB,uFrom,uNearD;varying vec3 vD;
      void main(){
        float z=texelFetch(tD,ivec2(gl_FragCoord.xy),0).r,l=length(vD);
        float D=max(0.,${wOf('z')}*l-uFrom);
        float mu=dot(vD,uUp)/l,k=clamp(D*mu/${LAYER.toFixed(1)},-20.,60.);
        // Path through air whose density falls off with height.
        float path=abs(k)<1e-3?D:${LAYER.toFixed(1)}/mu*(1.-exp(-k));
        float od=uF*min(path,2e5)+uB*min(D,900./max(mu,.02));
        gl_FragColor=vec4(uC,1.-exp(-od));}` }));
  mesh.frustumCulled = false; mesh.renderOrder = 13.5; mesh.visible = false;
  let copy = null;
  // Before the frame, never inside it: allocating a target rebinds the live one.
  mesh.prepare = (renderer, rt) => {
    if (!mesh.visible || (copy && copy.width === rt.width && copy.height === rt.height)) return;
    copy?.depthTexture.dispose(); copy?.dispose();
    copy = new THREE.WebGLRenderTarget(rt.width, rt.height, { depthTexture: new THREE.DepthTexture(rt.width, rt.height, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
    depth.value = copy.depthTexture; renderer.initRenderTarget(copy);
  };
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const rt = renderer.getRenderTarget(), gl = renderer.getContext();
    if (!rt || !copy || copy.width !== rt.width || copy.height !== rt.height) return;
    // The depth of the frame so far, resolved out of the live target.
    const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING), read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, draw);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, renderer.properties.get(copy).__webglFramebuffer);
    gl.blitFramebuffer(0, 0, rt.width, rt.height, 0, 0, rt.width, rt.height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
    rot.value.setFromMatrix4(m4.extractRotation(camera.matrixWorld));
    tan.value.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5]);
  };
  // ground: density at ground level; even: density all around the camera;
  // height: camera above the ground; from: clear air first (cabin walls).
  mesh.set = ({ ground = 0, even = 0, height = 0, from = 0, up, colour }) => {
    u.uF.value = ground * Math.exp(-Math.max(0, height) / LAYER); u.uB.value = even; u.uFrom.value = from;
    if (up) u.uUp.value.copy(up); if (colour) u.uC.value.copy(colour);
    fogU.value = from ? 0 : u.uF.value + even;
    // Seen from far above, the layer is still there below: judge it by its full depth.
    mesh.visible = ground * LAYER > .004 || even > 1e-6;
  };
  return mesh;
}
