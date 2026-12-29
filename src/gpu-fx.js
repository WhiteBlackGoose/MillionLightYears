// GPU particles for blasts and exhaust. Each particle is written once, when
// it is made (start point and velocity in its frame, birth, life, size,
// colour, drag, gravity), and the vertex shader works out where it is and
// how hot it still is every frame. The CPU only moves whole batches (one
// draw call each): a frame's centre and attitude per batch.
//
// Three kinds of batch:
//  - puffs: camera-facing quads (fire, smoke, shock puffs), the old CPU look;
//  - sparks: streaks along their motion, cooling white -> orange -> red;
//  - fireballs: one turbulent shell per blast, flattened if asked.
import * as T from 'three';
import { shared } from './core.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const PUFF_CAP = 2048, WINDOW = .3;

export function gpuFx(scene, { vlog, noise, time }) {
  const ID = new T.Quaternion(), m3 = new T.Matrix3(), m4 = new T.Matrix4();
  let now = 0;
  const batches = [];
  const open = new Map(); // ref -> open puff batch

  const quad = (g, corners) => {
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('corner', new T.BufferAttribute(new Float32Array(corners), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
  };
  // Shared per-batch uniforms: set just before each batch is drawn.
  const bu = { uNearD: shared.uNearD, uNow: { value: 0 }, uOrigin: { value: V() }, uRot: { value: new T.Matrix3() }, uTime: time, uNz: { value: noise } };
  const MOTION = `
    attribute vec3 p0,v0;attribute vec4 tm,kd,col;uniform float uNow,uNearD;uniform vec3 uOrigin;uniform mat3 uRot;
    vec3 where(float age,out vec3 vel){float k=kd.z,s=k>1e-4?(1.-exp(-k*age))/k:age;
      vec3 dn=length(p0)>1.?normalize(p0):vec3(0.);
      vel=v0*exp(-k*age)-dn*col.w*age;
      return uOrigin+uRot*(p0+v0*s-.5*dn*col.w*age*age);}`;

  // ---- puffs (kind 0 fire, 1 smoke, 2 shock puff)
  const puffMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    uniforms: bu,
    vertexShader: `attribute vec2 corner;varying vec3 vC;varying vec4 vS;varying vec2 vQ;${MOTION}
      void main(){float age=uNow-tm.x,life=tm.y;
        if(age<0.||age>life){gl_Position=vec4(2.,2.,2.,1.);return;}
        float f=age/life,kind=kd.x,a=kd.y;vec3 vel;
        vec4 m=modelViewMatrix*vec4(where(age,vel),1.);
        float rot=(kd.w+age*.02*(kd.w-.5))*6.2832;vec2 c=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*corner;
        float sz=tm.z*(1.+(tm.w-1.)*sqrt(f));
        m.xy+=c*max(sz*.5,-m.z*.0012);gl_Position=projectionMatrix*m;
        float h=kind<.5?pow(1.-f,1.5):1.;vC=col.rgb*vec3(h,pow(h,1.6),pow(h,2.5));
        float al=kind>1.5?a*(1.-f):kind>.5?a*(1.-f)*min(1.,f*8.):a;
        vS=vec4(sz,al,kind,kd.w);vQ=corner;
        ${vlog}
      }`,
    fragmentShader: `varying vec3 vC;varying vec4 vS;varying vec2 vQ;uniform float uTime;uniform sampler2D uNz;
      float fbm(vec2 p){return texture2D(uNz,p*.125).r;}
      void main(){
      vec2 q=vQ;float r=length(q);if(r>1.)discard;
      float kind=vS.z,a=vS.y,sd=vS.w*91.;
      if(kind>1.5){float s=exp(-abs(r-.8)*18.)*(.5+.7*fbm(q*6.+sd))*smoothstep(1.,.9,r);gl_FragColor=vec4(vC*s*a,0.);return;}
      float f=fbm(q*2.2+sd+vec2(0.,-uTime*.15)),f2=fbm(q*5.+sd*1.3+uTime*.3);
      float s=smoothstep(.95,.25,r+(f-.5)*.9)*smoothstep(1.,.65,r);
      if(kind>.5){float lit=.65+.45*f2+.2*q.y;gl_FragColor=vec4(vC*s*a*lit*.8,s*a*.85);return;}
      float core=exp(-3.5*r*r),t=s*(.45+.9*f2)+core*.7;
      vec3 c=vC*t;c*=mix(.35,1.,smoothstep(.25,.6,f2));
      gl_FragColor=vec4(c*a,s*a*.15);}`
  });

  // ---- sparks: streaks, additive
  const sparkMat = new T.ShaderMaterial({
    side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor,
    uniforms: bu,
    vertexShader: `attribute vec2 corner;varying vec2 vQ;varying vec3 vC;${MOTION}
      void main(){float age=uNow-tm.x;
        if(age<0.||age>tm.y){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec3 vel,w=where(age,vel);
        vec4 a=modelViewMatrix*vec4(w,1.),b=modelViewMatrix*vec4(w-uRot*vel*.045,1.);
        vec3 d=b.xyz-a.xyz;float wd=max(tm.z*.5,-a.z*.0016);
        vec3 side=normalize(cross(d+vec3(0.,0.,1e-4),a.xyz))*wd;
        vec4 m=mix(a,b,corner.y);m.xyz+=side*corner.x;gl_Position=projectionMatrix*m;
        ${vlog}
        float f=age/tm.y,h=clamp(kd.y*(1.-f*1.15),0.,1.);
        vC=mix(vec3(9.,1.5,.2),vec3(26.,19.,11.),h*h)*(1.-f)*(1.-f);vQ=corner;}`,
    fragmentShader: `varying vec2 vQ;varying vec3 vC;void main(){float e=1.-abs(vQ.x);e*=e;gl_FragColor=vec4(vC*e*mix(1.,.35,vQ.y),0.);}`
  });

  function makeBatch(ref, mat, cap, corners, order, live = true) {
    const g = new T.InstancedBufferGeometry(); quad(g, corners);
    const A = {};
    for (const [k, w] of [['p0', 3], ['v0', 3], ['tm', 4], ['kd', 4], ['col', 4]]) { A[k] = new T.InstancedBufferAttribute(new Float32Array(cap * w), w); g.setAttribute(k, A[k]); }
    g.instanceCount = 0;
    const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order;
    const q = { ref, rot: null, t0: now, n: 0, cap, A, mesh, end: 0, made: now, lo: 0 };
    mesh.onBeforeRender = () => {
      bu.uNow.value = now - q.t0;
      bu.uOrigin.value.copy(q.ref ? q.ref.pos : V()).sub(camPos);
      bu.uRot.value.setFromMatrix4(m4.makeRotationFromQuaternion(q.rot || q.ref?.spinQ || ID));
      mat.uniformsNeedUpdate = true;
    };
    if (live) { scene.add(mesh); batches.push(q); }
    return q;
  }
  function put(q, p, v, birth, life, size, grow, kind, a, drag, seed, c, g) {
    const i = q.n++, A = q.A;
    A.p0.array.set([p.x, p.y, p.z], i * 3); A.v0.array.set([v.x, v.y, v.z], i * 3);
    A.tm.array.set([birth - q.t0, life, size, grow], i * 4); A.kd.array.set([kind, a, drag, seed], i * 4);
    A.col.array.set([c[0], c[1], c[2], g], i * 4);
    q.end = Math.max(q.end, birth + life);
  }
  function flush(q) {
    if (q.n === q.lo) return;
    for (const k in q.A) { const at = q.A[k]; at.clearUpdateRanges(); at.addUpdateRange(q.lo * at.itemSize, (q.n - q.lo) * at.itemSize); at.needsUpdate = true; }
    q.lo = q.n; q.mesh.geometry.instanceCount = q.n;
  }

  // Same arguments as the old CPU puff.
  function puff(ref, p, v, life, size, color, o = {}) {
    let q = open.get(ref || null);
    if (!q || q.n >= q.cap || now - q.made > WINDOW || q.rot) { if (q) flush(q); q = makeBatch(ref || null, puffMat, PUFF_CAP, [-1, -1, 1, -1, 1, 1, -1, 1], 11); open.set(ref || null, q); }
    const g = ref && (o.fall ?? true) ? ref.g || 0 : 0;
    put(q, p, v, now + (o.delay || 0), life, size, o.grow ?? 1, o.kind || 0, o.a ?? 1, o.drag ?? .4, Math.random(), color, g);
  }
  // n sparks in ref's frame; spawn(i, o) fills o: {p, v, t (delay), life,
  // size, heat 0..1, drag}.
  function burst(ref, n, spawn) { fire(prepare(ref, n, spawn)); }
  // A burst made ahead of time, a few thousand sparks a frame, and only
  // switched on by fire(): a big blast costs nothing in the frame it goes off.
  const SPK = [-1, 0, 1, 0, 1, 1, -1, 1], pend = [];
  function prepare(ref, n, spawn) {
    const q = makeBatch(ref, sparkMat, n, SPK, 12, false);
    q.prep = { i: 0, n, spawn, o: { p: V(), v: V(), t: 0, life: 3, size: 1, heat: 1, drag: null } }; q.relEnd = 0;
    pend.push(q); return q;
  }
  function fill(q, k) {
    const P = q.prep, o = P.o, e = Math.min(P.n, P.i + k);
    for (; P.i < e; P.i++) { o.drag = null; o.t = 0; P.spawn(P.i, o); put(q, o.p, o.v, q.t0 + o.t, o.life, o.size, 1, 3, o.heat, o.drag ?? o.heat * .6 + .15, 0, [0, 0, 0], 0); q.relEnd = Math.max(q.relEnd, o.t + o.life); }
  }
  function fire(q) {
    if (!q?.prep) return;
    fill(q, Infinity); const i = pend.indexOf(q); if (i >= 0) pend.splice(i, 1);
    q.prep = null; q.t0 = now; q.end = now + q.relEnd; flush(q);
    scene.add(q.mesh); batches.push(q);
  }

  // ---- fireballs: a turbulent shell that swells and cools. c, n in ref's
  // frame; R its final radius; flat < 1 squashes it along n into a disc.
  const fbGeo = new T.IcosahedronGeometry(1, 5);
  const NOISE3 = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float fb3(vec3 p){return n3(p)*.55+n3(p*2.03+3.1)*.3+n3(p*4.1+7.7)*.15;}`;
  const fbMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, side: T.FrontSide,
    uniforms: { uNearD: shared.uNearD, uAge: { value: 0 }, uLife: { value: 1 }, uSeed: { value: 0 }, uHot: { value: 1 } },
    vertexShader: `uniform float uAge,uLife,uSeed,uNearD;varying vec3 vP,vN,vV;varying float vD;
      ${NOISE3}
      void main(){float t=uAge/uLife;
        // Billows: big lumps that roll outward as it grows.
        vec3 q=position*1.7+vec3(uSeed,uSeed*.7,uSeed*.3)+position*uAge*.25;
        float d=n3(q)*.62+n3(q*2.2+4.)*.28+n3(q*4.6)*.1;vD=d;
        vec3 p=position*(1.+(d-.5)*(.7+.5*t));
        vP=position;vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);
        gl_Position=projectionMatrix*mv;
        ${vlog}}`,
    fragmentShader: `uniform float uAge,uLife,uSeed,uHot;varying vec3 vP,vN,vV;varying float vD;
      ${NOISE3}
      void main(){float t=uAge/uLife;
        vec3 q=vP*3.2+vec3(-uSeed,uSeed,0.);
        vec3 w=vec3(n3(q*.7+uAge*.35),n3(q*.7+5.2-uAge*.3),0.);
        float n=fb3(q+w*2.2-vP*uAge*.6);
        float face=clamp(abs(dot(normalize(vN),vV)),0.,1.);
        // Temperature: hottest seen through the middle and in the lumps,
        // cooling with age; flames tear apart into ragged tongues at the end.
        float cool=pow(max(0.,1.-t),1.3);
        float temp=clamp(uHot*cool*(.15+1.15*n)*(.35+.8*face)+(vD-.5)*.35*cool,0.,1.3);
        vec3 c=vec3(1.2,.08,.01)*smoothstep(.02,.25,temp);
        c=mix(c,vec3(9.,2.2,.35),smoothstep(.2,.55,temp));
        c=mix(c,vec3(30.,15.,4.),smoothstep(.5,.85,temp));
        c=mix(c,vec3(60.,52.,40.),smoothstep(.85,1.2,temp));
        float tear=smoothstep(.3+.35*t,.55+.3*t,n+.2*face);
        float a=smoothstep(0.,.45,face)*tear*smoothstep(1.,.7,t)*smoothstep(0.,.03,t);
        gl_FragColor=vec4(c*a*.07,0.);}`
  });
  const balls = [];
  function fireball(ref, c, n, R, flat = 1, life = 3, hot = 1) {
    // One shared material (no new program per blast): its uniforms are set
    // just before each fireball is drawn.
    const m = new T.Mesh(fbGeo, fbMat); m.frustumCulled = false; m.renderOrder = 12;
    const f = { ref, rot: null, c: c.clone(), q: new T.Quaternion().setFromUnitVectors(V(0, 0, 1), n.clone().normalize()), R, flat, life, t: 0, m, seed: Math.random() * 50, hot };
    m.onBeforeRender = () => { const U = fbMat.uniforms; U.uAge.value = f.t; U.uLife.value = f.life; U.uSeed.value = f.seed; U.uHot.value = f.hot; fbMat.uniformsNeedUpdate = true; };
    scene.add(m); balls.push(f);
  }

  let camPos = V();
  function step(dt, cam) {
    now += dt; camPos = cam;
    { let budget = 1500; for (const q of pend) { if (budget <= 0) break; const k = Math.min(budget, q.prep.n - q.prep.i); fill(q, k); budget -= k; } }
    for (const q of open.values()) flush(q);
    for (let i = batches.length - 1; i >= 0; i--) {
      const q = batches[i];
      const dead = !q.keep && now > q.end + .05 && (q.n >= q.cap || now - q.made > WINDOW) || (!q.rot && q.ref && !q.ref.terrain);
      if (!dead) continue;
      scene.remove(q.mesh); q.mesh.geometry.dispose(); batches.splice(i, 1);
      if (open.get(q.ref) === q) open.delete(q.ref);
    }
    for (let i = balls.length - 1; i >= 0; i--) {
      const f = balls[i]; f.t += dt;
      if (f.t > f.life || (!f.rot && f.ref && !f.ref.terrain)) { scene.remove(f.m); balls.splice(i, 1); continue; }
      const k = f.t / f.life, s = f.R * (.12 + .88 * (1 - (1 - Math.min(1, k * 1.6)) ** 3)) + f.R * .15 * k;
      const rq = f.rot || f.ref?.spinQ || ID;
      f.m.position.copy(f.c).applyQuaternion(rq).add(f.ref ? f.ref.pos : V()).sub(cam);
      f.m.quaternion.copy(rq).multiply(f.q);
      f.m.scale.set(s, s, s * f.flat);
    }
  }
  // b broke up: what was in its frame stops turning with it (keeps b's
  // attitude of now) and goes on with b's centre.
  function rehome(b) {
    for (const q of batches) if (q.ref === b && !q.rot) q.rot = b.spinQ.clone();
    for (const f of balls) if (f.ref === b && !f.rot) f.rot = b.spinQ.clone();
    open.delete(b);
  }
  function clear() {
    for (const q of batches) if (!q.keep) { scene.remove(q.mesh); q.mesh.geometry.dispose(); }
    for (const f of balls) scene.remove(f.m);
    batches.splice(0, batches.length, ...batches.filter(q => q.keep)); balls.length = pend.length = 0; open.clear();
  }
  const count = () => { let n = 0; for (const q of batches) n += q.n; return { gpuParts: n, batches: batches.length, fireballs: balls.length }; };
  // One of each kind is always in the scene, drawing nothing (dead
  // particles, a spent fireball far off): their shaders are compiled in the
  // real render path with the first frame, not when the first blast goes off.
  function warm() {
    const far = V(0, 0, -1e7);
    for (const [mat, corners, order] of [[puffMat, [-1, -1, 1, -1, 1, 1, -1, 1], 11], [sparkMat, SPK, 12]]) {
      const q = makeBatch(null, mat, 1, corners, order); q.keep = true;
      put(q, far, V(), -10, .001, 1, 1, mat === sparkMat ? 3 : 0, 0, 0, 0, [0, 0, 0], 0); flush(q);
    }
    const m = new T.Mesh(fbGeo, fbMat); m.frustumCulled = false; m.renderOrder = 12; m.position.copy(far);
    m.onBeforeRender = () => { const U = fbMat.uniforms; U.uAge.value = 2; U.uLife.value = 1; fbMat.uniformsNeedUpdate = true; };
    scene.add(m);
  }
  return { puff, burst, prepare, fire, fireball, step, rehome, clear, count, warm };
}
