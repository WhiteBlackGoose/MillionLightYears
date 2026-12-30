// Development only: look at the ship without the game. station.html
//   ?view=out | in   &at=x,y,z &to=x,y,z   (metres, ship plan)  &fov=60 &heavy=1
//   &room=galley[&s=-10&u=0&v=1.7&ts=5&tu=0&tv=1.4]   eye and target in the room's frame
//   &act=spotId   use that thing after 1 s.  Drag to look, WASD Space X to move.
// window.__v = { ready, station, ship, camera, facts }
import * as THREE from 'three';
import { clock } from '../glsl.js';
import { tagLD } from '../ship.js';
import { FAR, FAR_ABOARD, shared } from '../core.js';
import { Station } from './station.js';
import { SCALE, wallsAt } from './plan.js';
import { buildShip } from './hull.js';
import { isRich, rich } from './surface.js';
const q = new URLSearchParams(location.search), num = (k, d) => q.has(k) ? +q.get(k) : d, vec = (k, d) => new THREE.Vector3(...(q.get(k) || d).split(',').map(Number));
if (q.has('plain')) rich(false); // as on a phone
const R = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true }); R.setPixelRatio(num('dpr', 1)); document.body.append(R.domElement);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(num('fov', 60), 1, .05, FAR), inside = q.get('view') !== 'out';
const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js'); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = inside ? .5 : q.has('dark') ? .02 : .35;
const stars = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 4000; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(5e4); sp.push(v.x, v.y, v.z); } stars.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: '#cdd8ff', size: 1.5, sizeAttenuation: false })));
const sun = new THREE.DirectionalLight('#fff3e0', 3.4); sun.position.set(...(new URLSearchParams(location.search).get('sun')?.split(',').map(Number) || [.6, .5, .55])); if(new URLSearchParams(location.search).has('dark'))sun.intensity=.03; scene.add(sun, new THREE.HemisphereLight('#6f8fc0', '#1b1a20', new URLSearchParams(location.search).has('dark')?.03:.35));
const planet = new THREE.Mesh(new THREE.SphereGeometry(6e3, 96, 64), new THREE.MeshStandardMaterial({ color: '#2f6fa8', roughness: 1 })); planet.position.set(-5e3, 2e3, 6.6e3); scene.add(planet);
const t0 = performance.now(), ship = buildShip(); const hullMs = performance.now() - t0; tagLD(ship.group); scene.add(ship.group);
const station = new Station(); ship.group.add(station.group); if (inside) { station.group.visible = true; station.build(); ship.setInside?.(true); if (!q.has('olddepth')) { station.aboard(true); shared.uNearD.value = 1; cam.far = FAR_ABOARD; cam.updateProjectionMatrix(); } }
const near = new THREE.PointLight('#fff2e0', 14, 14, 1.6); scene.add(near);
// plan metres -> world: the ship group is scaled, the station lies along -z.
const world = p => new THREE.Vector3(p.x, p.z, -p.y);
let eye, to; if (q.has('room')) { const k = station.kits[q.get('room')], f = (a, b, c) => new THREE.Vector3().setFromMatrixPosition(k.at(a, b, c)); eye = f(num('s', -(k.len || k.r * 1.6) / 2 + 1), num('u', 0), num('v', 1.75)); to = f(num('ts', 2), num('tu', 0), num('tv', 1.3)); } else { eye = vec('at', inside ? '0,12,7' : '190,120,260'); to = vec('to', inside ? '0,11.5,0' : '0,35,0'); }
const up = inside ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 1, 0), m = new THREE.Matrix4(); let yaw = 0, pitch = 0; const base = new THREE.Quaternion().setFromRotationMatrix(m.lookAt(eye, to, up)), vq = new THREE.Quaternion(), toWorld = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), keys = {};
addEventListener('mousemove', e => { if (e.buttons & 1) { yaw -= e.movementX * .003; pitch -= e.movementY * .003; } }); addEventListener('keydown', e => keys[e.code] = 1); addEventListener('keyup', e => keys[e.code] = 0);
const heavy = !!num('heavy', 0), g = new THREE.Vector3(0, heavy ? -9.8 : 0, 0), ctx = { q: new THREE.Quaternion(), g, heavy, person: null, eye, tone() {}, toast: s => console.log(s), say() {}, station, power: 0, speed: 0 };
// Linear light in a float target, then tone mapping: as the game's own pipeline does.
const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), out = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D t;void main(){vec3 c=texture2D(t,u).rgb*.85;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}' })), outS = new THREE.Scene().add(out), outC = new THREE.Camera(); out.frustumCulled = false;
const fit = () => { rt.setSize(innerWidth * R.getPixelRatio(), innerHeight * R.getPixelRatio()); R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', fit); fit();
let last = performance.now(), n = 0, acted = false; const start = last;
function frame() { const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now; clock.value += dt; vq.copy(base).premultiply(new THREE.Quaternion().setFromAxisAngle(up, yaw)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch));
  const v = new THREE.Vector3((keys.KeyD || 0) - (keys.KeyA || 0), (keys.Space || 0) - (keys.KeyX || 0), (keys.KeyS || 0) - (keys.KeyW || 0)).applyQuaternion(vq).multiplyScalar(dt * (inside ? 5 : 80) * (keys.ShiftLeft ? 4 : 1)); eye.add(v); cam.position.copy(world(eye)); cam.quaternion.copy(toWorld).multiply(vq); near.position.copy(cam.position); near.visible = inside;
  ship.animate(dt, { acc: new THREE.Vector3(0, 0, num('burn', 0) ? -.7 : 0), state: q.get('state') || 'fly', final: !!num('legs', 0), g: 0, sun: sun.position.clone().normalize(), w: 0, rel: 0 }); if (inside) { station.u.uEye.value.copy(eye); station.u.uSunC.value.set(1, .95, .85); if (q.has('foes')) ctx.contacts = () => Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, d = num('foes', 3000) * (1 + i * .7); return { x: d * Math.cos(a), y: d * (i % 3 - 1) * .5, z: d * Math.sin(a), hostile: i % 3 !== 1, far: i > 6 }; }); station.update(dt, ctx); }
  if (q.has('act') && !acted && now - start > 1000) { acted = true; station.spots.filter(s => s.id === q.get('act')).forEach(s => s.act?.(ctx)); }
  if (!inside) ship.watch(cam);
  if (inside && isRich()) station.mirror?.step(R, station.group, eye, station.here, wallsAt);
  R.setRenderTarget(rt); R.render(scene, cam); const I = { ...R.info.render }; R.setRenderTarget(null); R.render(outS, outC); if (++n === 8) window.__v.ready = true; window.__v.facts = { hullMs: Math.round(hullMs), buildMs: Math.round(station.ms || 0), stationTris: Math.round(station.tris || 0), calls: I.calls, tris: I.triangles, loose: station.loose.list.length, spots: station.spots.map(s => s.id) }; requestAnimationFrame(frame); }
// To another place without loading again: a room, eye and target in its frame (as in the address).
const look = (id, s, u, v, ts, tu, tv) => { const k = station.kits[id], f = (a, b, c) => new THREE.Vector3().setFromMatrixPosition(k.at(a, b, c)); eye.copy(f(s, u, v)); base.setFromRotationMatrix(m.lookAt(eye, f(ts, tu, tv), up)); yaw = pitch = 0; };
window.__v = { ready: false, station, ship, camera: cam, eye, look, facts: {} }; frame();
