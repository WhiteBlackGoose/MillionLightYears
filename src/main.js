import { LANGS, choice, setLang } from './i18n.js';
import {beginAim,beginLook,dragLook,endLook,looking} from './free-look.js';
import {fittingRoom} from './wardrobe.js';
import {aimLights} from './headlights.js';
import {newSuit,stepSuit,surroundings,useKit, useBelt } from './suit.js';
import {SuitHud} from './suit-hud.js';
import {flood} from './station/hull/flood-light.js';
import {reticleY,viewPoint} from './rover-view.js';
import { RoverGuns } from './rover-guns.js';
import {forecastEvening} from './daylight.js';
import {strutReach,anchorShip,placeAnchoredShip,validLanding} from './landing.js';
import {roverEffects} from './rover-fx.js';
import {createCave} from './cavern.js';
import {swim,swimmable,waterHaze} from './dive.js';
import {openAtlas} from './atlas.js';
import { way, surfaceHUD } from './surface-hud.js';
import { wounds } from './combat/wounds.js';
import { threatOf, threatIcon, OPEN_SPACE } from './combat/threat.js';
import { WEAPONS } from './combat/weapons.js';
import { climbTo } from './combat/sections.js';
import { survey as scopeSurvey } from './combat/scope.js';
import { chaseView } from './chase-camera.js';
import { createProfile } from './profile.js';
import { Quality, GpuTimer } from './graphics.js';
import { Cruise, ahead } from './cruise.js';
import { suitControls, usePack } from './surface-controls.js';
import { shipContacts } from './contact.js';
import { makeRover, homeCourse } from './rover.js';
import { Play } from './game/play.js';
import {parkRover,mountRover,parkedPose,readPose,parkedContacts,parkingDistance,boardingRange,loadParking} from './parking.js';
import { saveExcursion, restoreExcursion } from './surface-save.js';
import { advanceSuit } from './locomotion.js';
import { FallWatch, fallHurt } from './fall.js';
import { fogLayer } from './fog.js';
import { SolarHolo, icon } from './holo.js';
import { Title } from './title.js';
import { Saves, cleanTitle } from './saves.js';
import { Multi } from './multi.js';
import { Lobby } from './lobby.js';
import { HELM, NONE as IDLE, keyBits } from './helm.js';
import { FLAG, SHIP, cleanOutfit } from './net.js';
import { makeAstronaut } from './astronaut.js';
import '@fontsource/italiana'; import '@fontsource/tenor-sans'; import '@fontsource-variable/martian-mono'; import '@fontsource-variable/inter'; import './style.css';
import * as THREE from 'three';
import { clock, V, C, rng } from './glsl.js';
import { C0, LY, AU, FAR, shared, mat, REL, dist, span, FAR_ABOARD } from './core.js';
import { Post } from './post.js';
import { Patient, Slots } from './patient.js';
import { consume, EDIBLE, GARDENS, PICK } from './food.js';
import { tellPlace, takePlace } from './ship-place.js';
import { Loader, tick } from './loader.js';
import { Scope } from './scope.js';
import { RoverRack } from './rover-rack.js';
import { Rack, Bays, kindOf, placeOf, EVERY } from './bays.js';
import { Posts, outpostsOf, siteOf, RELOAD, NAMES } from './combat/outposts.js';
import { Diary, DiaryView, SIGN } from './diary.js';
import { shipPlain, RcDrone, RcView, DRONES, cleanRc, IN_SPACE } from './rc.js';
import { buildDrone } from './drone-models.js';
import { StatusBar, shipState } from './ship-status.js';
import { Ledger, EndScreen, cleanRun, ENDS } from './ledger.js';
import { Tally, KINDS, FACE } from './combat/tally.js';
import { ToolHand } from './extinguisher.js';
import { GroundMap } from './ground-map.js';
import { groundHit } from './combat/ground-hit.js';
import { Battle } from './combat/battle.js';
import { Sky, skyMesh } from './sky.js';
import { Universe } from './universe.js';
import { Galaxies } from './galaxies.js';
import { GMap } from './map.js';
import { Stars, starName, starClass, starRadius } from './stars.js';
import { buildSystem, materialize, dematerialize, WEATHER } from './system.js';
import { shipLaser } from './laser.js';
import { hostiles, HOST, saveHost, LEVELS, KINDS_UI } from './hostiles.js';
import { HoleView } from './holes.js';
import { splitBody, spinAt, kickAt, components, pieceBodies } from './split.js';
import { pump, Terrain } from './terrain.js';
import { Caves } from './caves.js';
import { traceProps } from './landscape-damage.js';
import { rockStats } from './rock-mesh.js';
import { heat } from './hole-glsl.js';
import { perfLog } from './perf-log.js';
import { Props } from './flora.js';
import { Shadows } from './shadow.js';
import { bakeDetail } from './detail.js';
import { noise } from './height.js';
import { groundBlast } from './craft.js';
import { buildShip, LIFT } from './station/hull.js';
import { rich, isRich } from './station/surface.js';
import { Station } from './station/station.js';
import { SCALE, LEGS, CAPS, NODES, ROOM, VOLS, LOCK, nearestStop, roomAt, wallsAt } from './station/plan.js';
import { liftTime, smooth, unsmooth } from './station/motion.js';
import { stepSpace, spaceView, inLock, spaceDist, LINE } from './station/spacewalk.js';
import { stepBody, newBody, clearance } from './station/body.js';
import { seatNear, sitDown, standUp, stepSit, lieDown } from './station/sit.js';
import { Trace } from './trace.js';
import { setWay } from './shuffle.js';
import { makeHeight } from './height.js';
import { MateMarks, place as placeOn } from './mate-marks.js';
import { Vitals, playVitals } from './vital-sounds.js';
import { Sidearm } from './sidearm.js';
import { weight, NONE } from './station/felt.js';
import { apart, inSeat, atGun, yields } from './station/apart.js';
import { cabinView, startRide, stepRide, rideView, TransitHolo } from './station/aboard.js';
import { turnNose } from './attitude.js';
import { phone, withoutKeys } from './device.js';
import { Touch, press } from './touch.js';
import './touch.css';
import { Tutorial } from './tutorial.js';
import { Trails, dustField, Sparks, weatherField, tagLD } from './ship.js';
import { Audio } from './audio.js';
import { bodyRows, starObjRows, html, bodyMass, AIR } from './data.js';
import { turnResult, turnStep } from './course.js';
import { Dial } from './dial.js';
import { tidal, properDist, dilation, timeLeft, fallStep } from './hole.js';
import { Radar } from './radar.js';
import { sci, kinetic, rapidity, gees, MASS, si, mass, compare, ships } from './energy.js';

const $ = s => document.querySelector(s), body = document.body;
const LIGHTS = [
  { id: 'blackhole', hue: '#b06cff', name: 'Violet light', how: 'Fall through the event horizon of a black hole', line: 'It fell for a thousand years, and you were there for six seconds of it.' },
  { id: 'quasar', hue: '#6f8cff', name: 'Blue light', how: 'Ride a jet of the Heart, the galactic core', line: 'Older than every world you have seen.' },
  { id: 'pulsar', hue: '#4fe6ff', name: 'Cyan light', how: "Let a pulsar's beam sweep over you 3 times, within 48,000 km", line: 'A dead star, still keeping time.' },
  { id: 'planet', hue: '#86f29b', name: 'Green light', how: 'Step outside on a world that has weather', line: 'Someone might have called it home.' },
  { id: 'star', hue: '#ffd45e', name: 'Golden light', how: "Hold inside a star's corona for 4 seconds", line: 'Eight minutes old, and still warm.' },
  { id: 'asteroid', hue: '#ff9440', name: 'Amber light', how: 'Land on an asteroid', line: 'Sealed since before there were planets.' },
  { id: 'nebula', hue: '#ff4d7e', name: 'Red light', how: 'Fly slowly into a nebula', line: 'Every sun begins as weather.' }];

const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', logarithmicDepthBuffer: true });
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
bakeDetail(renderer);
const post = new Post(renderer), cam = new THREE.PerspectiveCamera(64, 1, .1, FAR), mapCam = new THREE.PerspectiveCamera(50, 1, 1, 20000);
const scene = new THREE.Scene(); const hazeShell=waterHaze();scene.add(hazeShell); const mist=fogLayer();scene.add(mist); scene.add(skyMesh()); const stars = new Stars(), sky = new Sky(renderer); scene.add(stars.group); const gals = new Galaxies(); scene.add(gals.mesh);
const ship = buildShip(), trails = new Trails(ship.glow), dust = dustField(), sparks = new Sparks(), weather = weatherField(), props = new Props(), audio = new Audio();
const exterior=shipContacts(ship,props), rover=makeRover(); scene.add(rover);
const roverRack=new RoverRack(rover);
const salvo=roverEffects(scene,audio);
const laser=shipLaser(scene,audio,props.env), holeView=new HoleView(scene,props.env), bots=hostiles(scene,audio,laser); salvo.botHit=bots.roverHit; salvo.botSplash=bots.splash;
salvo.debris=(b,p,u,r,o)=>laser.spray(b,p,u,r,o);
{ const prev = renderer.getRenderTarget(); renderer.setRenderTarget(post.rt); laser.warm(renderer, cam); renderer.setRenderTarget(prev); }
const crosshair=document.getElementById('rover-aim');
crosshair.style.top=(50-reticleY*50)+'%';
const reloadRing=crosshair.querySelector('.reload'),gunMarks=[...crosshair.querySelectorAll('span i')];
let roverHum=0;
function takeRoverGun(n){ if(!walk.guns.take(n))return; keys.roverTap=false; updateRoverAim(); audio.tone(n===1?620:360,.07,.04,'triangle',n===1?880:240); }
function updateRoverAim(){
  const g=walk.guns,progress=g.pick===1?1-g.warm:salvo.progress;
  gunMarks.forEach((e,i)=>e.classList.toggle('now',i===g.pick-1));
  crosshair.classList.toggle('reloading',g.pick===1?g.tired:progress<1);
  reloadRing.style.strokeDashoffset=1-progress;
}
// The laser under the rover's nose, along what the cross shows.
function roverBeam(b,suit,dt){
  const {q,qi}=b.terrain,eye=camPos.clone().sub(b.pos).applyQuaternion(qi),target=onFoe(b,eye,viewPoint(b,props,cam,eye)),from=V(0,.372,-1.95).applyQuaternion(suit.quaternion).add(suit.position).applyQuaternion(qi).add(eye),d=target.clone().sub(from),l=d.length();
  if(l<1.2)return; d.divideScalar(l);
  bots.beam(b,from,from.clone().addScaledVector(d,Math.min(WEAPONS.roverlaser.range,l+.4)),dt,'me','roverlaser');
  if((roverHum-=dt)<0){ roverHum=.11; const w=walk.guns.warm; audio.tone(150+50*w,.15,.04,'sawtooth',146+50*w); audio.tone(1240,.13,.012,'sine',1270); }
}
const astronaut = makeAstronaut(); astronaut.group.visible = false; scene.add(astronaut.group,astronaut.wake.points);
const fx = new THREE.Group(); const blast = groundBlast(); fx.add(ship.group, blast.mesh, trails.mesh, dust.mesh, sparks.mesh, weather.mesh); tagLD(fx); scene.add(fx, props.group);
const shadows = new Shadows(); ship.group.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial && o.geometry.attributes.position.count > 160) o.layers.enable(1); });
const sunL = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#8fa4c8', '#2a2622', .25); scene.add(sunL, sunL.target, hemi);
// Lights the crew and loose things around the camera, inside only.
// Light of the system's star at distance d, 1 where Earth would be.
let sunNow = 3;
const starShare = d => Math.min(1.7, Math.pow((anchor?.k === 'star' ? anchor.L : 1) * (AU / Math.max(d, 1e9)) ** 2, .3));
const cabinLamp = new THREE.PointLight('#fff0de', 22, 13, 1.5); cabinLamp.visible = false; cabinLamp.name = 'Cabin lamp'; scene.add(cabinLamp);
// plasma sheath on atmospheric entry
const plasma = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20).scale(6.6, 2.6, 7), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: clock, uI: { value: 0 } }, vertexShader: 'varying vec3 vP,vN,vV;void main(){vP=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 vP,vN,vV;uniform float uTime,uI;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));float n=.6+.4*sin(vP.x*3.+uTime*31.)*sin(vP.z*2.-uTime*47.);float e=pow(f,3.)*smoothstep(3.,-6.,vP.z)*n;gl_FragColor=vec4(mix(vec3(1.,.25,.05),vec3(1.,.7,.4),e)*e*uI*1.8,1.);}' })); ship.group.add(plasma); tagLD(plasma);
// unresolved planets and the local star's glare
const PN = 160, pg = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['color', 3], ['ps', 1]]) pg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(PN * n), n).setUsage(THREE.DynamicDrawUsage));
const pts = new THREE.Points(pg, mat({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { uPx: { value: 1 } }, vertexShader: REL + 'attribute float ps;uniform float uPx;varying vec3 vC;varying float vLW,vS;void main(){vec3 p=aberr(position);vC=doppler(color,normalize(position));vS=ps;gl_PointSize=ps*uPx;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);vLW=gl_Position.w;}', fragmentShader: REL + 'varying vec3 vC;varying float vLW,vS;void main(){vec2 q=abs(gl_PointCoord-.5)*2.;float d=length(q);float a=exp(-d*d*9.);if(vS>14.)a=exp(-d*d*60.)*2.+exp(-d*6.)*.5+(exp(-q.x*40.)*exp(-q.y*3.)+exp(-q.y*40.)*exp(-q.x*3.))*.3;gl_FragColor=vec4(vC*a*smoothstep(1.,.6,d),1.);gl_FragDepth=logd(vLW);}' })); pts.frustumCulled = false; pts.renderOrder = -7; scene.add(pts);

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); const pr = renderer.getPixelRatio(); post.size(w * pr, h * pr); for (const c of [cam, mapCam]) { c.aspect = w / h; c.updateProjectionMatrix(); } }
addEventListener('resize', resize); resize();

// ---------- state
const KEY = 'afterlight-2'; let save = null; try { save = JSON.parse(localStorage.getItem(KEY)); } catch { }
const epoch0 = () => { const d = new Date(); d.setFullYear(d.getFullYear() + 100); return d.getTime(); };
const fresh = (n = 1) => ({ landscapes:{}, epoch: epoch0(), shipT: 0, crewT: 0, earthT: 0, leg: { ship: 0, crew: 0, earthT: 0 }, seed: (Math.random() * 1e9) | 0, got: [], n, landed: 0, years: 0, spent: 0 });
const st = Object.assign(fresh(), save || { gen: 'v8' }); // st.origin: universe position (ly) where this game began if (!st.epoch) Object.assign(st, { epoch: epoch0(), shipT: 0, crewT: 0 }); if (st.earthT === undefined) { st.earthT = 0; st.leg = { ship: st.shipT, crew: st.crewT, earthT: 0 }; } if (!st.leg) st.leg = { ship: st.shipT, crew: st.crewT, earthT: st.earthT };
astronaut.equip(st.outfit);
const P = { pos: V(), q: new THREE.Quaternion(), w: 0, thr: .4, drift: V(), hull: 100, roll: 0, inv: 0, boostT: 0, state: 'fly' };
const bare = s => ({ ...s, c: undefined, G: undefined });
function saveTarget() { if (!target) return null; const s = target.star; if (!s) return { b: target.name }; return { g: s.G ? s.G.id : cur.id, gal: !!s.isGal, s: s.isGal ? null : bare(s), body: target.body, name: target.name, label: target.label }; }
function loadTarget(t) { if (!t) return; if (t.b) { target = bodies.find(b => b.name === t.b) || bots.field.list.find(e => e.place.name === t.b)?.place || target; return; } const G = uni.byId(t.g); uni.pin(G); if (t.gal) target = { star: G.star, name: G.name }; else { if (G === cur && t.s.id === anchor.id) { target = (t.body && bodies.find(b => b.name === t.body)) || sys.main; return; } target = { star: (G === cur && stars.marks.find(q => q.id === t.s.id)) || { ...t.s, G }, body: t.body, name: t.name, label: t.label }; } }
// speed is only put back once everything is loaded
function restoreMotion(a) {
  if (!a || a.w === undefined) return; P.pos.fromArray(a.pos); takePlace(a.near, bodies, P); loadTarget(a.way); picked = !!a.picked; shared.uMeas.value = a.meas || 0; P.thr = a.thr ?? P.thr; F.set(0, 0, -1).applyQuaternion(P.q); lockCourse();
  const surface=a.state==='walk' || a.state==='landed';
  const savedSite=a.state==='walk'?a.excursion:a.landing;
  if(surface && nb?.terrain){
    const fixed=validLanding(savedSite,nb,LEGS);
    fixLanding(nb,fixed?V().fromArray(savedSite.ship):null,
      fixed?new THREE.Quaternion().fromArray(savedSite.orientation):null);
  }
  if (a.state === 'walk' && restoreExcursion(a.excursion,nb,P,walk)) {
    placeAnchoredShip(nb,P);
    const localUp=upAt(nb,walk.pos);
    const ground=nb.R+(walk.diving?nb.terrain.raw(localUp):nb.terrain.height(localUp))+1.75;
    if(a.excursion.caveEntry) openCave(a.excursion.caveEntry,true);
    else if(walk.pos.distanceTo(nb.pos)<ground) walk.pos.copy(nb.pos).addScaledVector(localUp,ground);
    walkT=a.excursion.elapsed; elev.out = 1; if (a.car >= 0 && a.car <= 1) elev.car = a.car;
    props.update(walk.pos.clone().sub(nb.pos),nb,0,0);
    mouse.y=-walk.pitch/1.1;
    return;
  }
  if(surface && nb?.terrain){
    walk.parked=loadParking(a.parked);
    P.state='landed';
    return;
  }
  P.ref = a.ref ? bodies.find(b => b.name === a.ref) || null : null; tracking = a.track && target?.name === a.track ? target : null; P.w = a.w; P.drift.fromArray(a.drift || [0, 0, 0]); D.fromArray(a.D); takePlace(a.near, bodies, P, D); if (D.lengthSq() < .5) D.copy(F); if (P.w > LOWV && turnAngle(D, F)[1] > .012) unlock(); else if (P.w > LOWV) lockCourse();
  if (studio() && !multi.guest && P.state === 'fly' && pullAt(P.pos) > .02) openSpace(P.ref); // a creator's station always begins weightless
  if (a.hold) hold = { n: a.hold.n, w: SET[a.hold.n][0], t: SET[a.hold.n][1], auto: a.hold.auto }; if (a.glide) { glide = true; gaze = false; } EN.last = kinetic(P.w); EN.eta = rapidity(P.w); EN.skip = true;
}
// Where one stands or floats aboard. On a transit ride: where it leads.
function savedPlace() { const I = inside || (gaze && gazeFrom?.I) || outFrom; if (!I) return undefined; return { p: (I.ride ? I.ride.pts[I.ride.pts.length - 1] : I.sit ? I.sit.from : I.p).toArray(), q: I.q.toArray(), pitch: I.pitch, buck: I.buck, pov: walk.pov, out: !!I.eva || undefined }; }
function restorePlace(a) { const ok = v => Array.isArray(v) && v.every(Number.isFinite); if (!a || P.state === 'walk' || !ok(a.p) || !ok(a.q) || a.p.length !== 3 || a.q.length !== 4) return;
  ship.interior.build(); const I = newBody(); I.buck = !!a.buck; const p = V().fromArray(a.p); if (!I.buck && !(clearance(p.x, p.y, p.z, 1, null) < 0)) I.buck = true; if (!I.buck) I.p.copy(p);
  I.q.fromArray(a.q).normalize(); I.body.copy(I.q); I.pitch = THREE.MathUtils.clamp(+a.pitch || 0, -1.45, 1.45); walk.pov = !!a.pov; inside = I; setAboard(true);
  if (a.out && P.state === 'fly' && spaceDist(p.x, p.y, p.z) < 0 && p.distanceTo(LOCK.hook) < LINE + 9) { I.buck = false; I.p.copy(p); I.coast = P.w; lock.jump(I.p); evaBegin(I); } }
// First person or from behind, and what is in the hand.
const savedView = () => ({ pov: scope.on ? scope.pov : !!walk.pov, arm: arm.pick });
function restoreView(a) { if (!a) return; walk.pov = !!a.pov; if (Number.isInteger(a.arm) && a.arm >= 0 && a.arm <= 4) arm.pick = a.arm; }
// The drone one is flying: it flies on where it was.
let rcBack = null; // waits until the arrival is over: a drone turns home while the ship jumps
const savedRc = () => rcBack ? rcBack.a : rc && !rcEnd ? { ...rc.save(), b: rc.space ? null : nb?.name, rover: !!rc.rover } : undefined;
function restoreRc(a, back) {
  for (const h of Array.isArray(back) ? back : []) if (h && Number.isFinite(h.t) && (DRONES[h.i] || Number.isInteger(h.i))) homing.push({ i: h.i, t: h.t });
  const d = RcDrone.load(a); if (!d) return; const ok = !dead && (a.rover ? P.state === 'walk' && walk.rover && !inside && !d.space : inside && !inside.buck && !inside.eva && d.space === (P.state !== 'landed' || !nb?.terrain)) && (d.space || nb?.terrain && nb.name === a.b);
  if (!ok) { if (a.rover) rack.back(d.kind); else bayBack(d.bay); return; }
  rc = d; rc.rover = !!a.rover; rcStart(a.rover ? null : d.bay >> 1);
}
function persist() { if (multi.guest) { multi.keepPlace(); return; } try { localStorage.setItem(KEY, JSON.stringify(saveData())); } catch { } }
function saveData() { return { gen: st.gen, title: st.title, game: play.save(), posts: posts.save(), diary: diary.save(), bays: bays.save(), rack: rack.save(), crew: st.crew, outfit:st.outfit, suit:st.suit, landscapes:st.landscapes, splits:st.splits, seed: st.seed, got: st.got, n: st.n, landed: st.landed, origin: st.origin, years: st.years, spent: st.spent, epoch: st.epoch, shipT: st.shipT, crewT: st.crewT, earthT: st.earthT, leg: st.leg, at: anchor && { g: cur.id, star: { ...anchor, c: undefined, G: undefined, land: anchor.land }, pos: (gazeFrom && gaze ? gazeFrom.ref.pos.clone().add(gazeFrom.rel) : P.pos).toArray(), q: (gazeFrom && gaze ? gazeFrom.q : P.q).toArray(), near: gazeFrom && gaze ? tellPlace(gazeFrom.ref, gazeFrom.ref.pos.clone().add(gazeFrom.rel), gazeFrom.q, D) : tellPlace(P.ref, P.pos, P.q, D, !!P.ref && !!corotates(P.ref)), aboard: savedPlace(), view: savedView(), rc: savedRc(), homing: homing.length ? homing.map(h => ({ ...h })) : undefined, foes: bots.save(), wounds: harm.save(), ref: P.ref?.name || null, track: tracking?.name || null, w: P.w, D: D.toArray(), drift: P.drift.toArray(), thr: P.thr, hold: hold && { n: hold.n, auto: hold.auto }, glide, picked, state: P.state === 'descend' ? 'fly' : P.state,
    car: P.state === 'walk' ? elev.car : undefined, landing:P.state==='landed'?P.landing:undefined,
    parked:P.state==='landed'?walk.parked:undefined,
    excursion: P.state === 'walk' && nb?.terrain ? saveExcursion(nb,P,walk,walkT) : undefined, way: saveTarget(), meas: shared.uMeas.value } }; }
const saveNow = () => { if ((mode === 'flight' || mode === 'map') && !warp && !dead && started && anchor) persist(); };
setInterval(saveNow, 3000); addEventListener('pagehide', saveNow); document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });
let hover = null, hovT = 0, sheetOn = true, sheetKey = null, sheetHost = false, infoAt = 0, infoOf = '';
const INFO = 11000; // ms the facts about a place stay in view; I brings them back
let mode = 'title', uni, cur, anchor, sys, bodies = [], target = null, gaze = false, glide = false, warp = null, dead = 0, started = false;
const gal = V(), sysG = new THREE.Group(); scene.add(sysG);
let flash = 0, flashC = V(1, 1, 1), shake = 0, near = [], nb = null, alt = Infinity, nearD = Infinity, gamma = 1, beta = 0, yearsShip = 0;
let dialDt = 1, paused = false, hold = null, trip = null, freeExit = false; const radar = new Radar($('#radar')), EN = { last: 0, power: 0, burn: 0, total: 0, idle: 9, sign: 0, prev: null, eta: 0, a: 0, gmax: 0 };
// 1 cruise, 2..4 ordinary speeds, 5..9 = c minus 10^-3, 10^-6 ... 10^-15 of c (stored as proper velocity)
const CRUISE = 2500, near1 = k => { const e = 10 ** -k; return C0 * (1 - e) / Math.sqrt(e * (2 - e)); };
const SUP = n => [...String(n)].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join(''), TOP = 81, cel = b => b * C0 / Math.sqrt(1 - b * b);
// index: 0 stop, 1 cruise, then gears 2.0 ... 9.9. Entries: [proper velocity, text, dial text]
const gid = (g, s) => (g - 2) * 10 + s + 2, gearName = i => i === 0 ? 'Stop' : i === 1 ? 'Cruise' : `${Math.floor((i - 2) / 10) + 2}.${(i - 2) % 10}`;
const SET = [[0, 'full stop', ['0 m/s', '', '']], [CRUISE, '2.5 km/s', ['2.5 km/s', '', '']]];
{ const km = v => SET.push([v * 1000, `${v} km/s`, [`${v} km/s`, '', '']]); for (let s = 0; s < 10; s++) km((s + 1) * 10); for (const v of [125, 160, 200, 250, 320, 400, 500, 630, 800, 1000]) km(v);
  for (const b of [.005, .01, .02, .05, .1, .2, .4, .6, .8, .9]) SET.push([cel(b), `${b} c`, [`${b} c`, '', '']]);
  for (let k = 2; k <= 51; k++) SET.push([near1(k), `c − 10⁻${SUP(k)} c`, ['c − 10', '−' + k, ' c']]); }
function setSpeed(n, shift) {
  // With somebody on the line the engines rest: say so at every try.
  if (P.state === 'fly' && (multi.out || inside && lock.phase !== 'in')) { const o = multi.out && [...multi.peers.values()].find(p => p.now?.k === 'in' && p.now.f & FLAG.lock); toast(o || multi.remote ? `${o ? o.name : multi.me.name || 'The host'} is outside · no engines until they are back in` : 'Close the airlock first'); return; }
  if (P.state !== 'fly' || hole) return; gaze = false;
  if (n === 0) { hold = { n: 0, w: 0, t: SET[0][1] }; glide = false; P.thr = 0; toast('Full stop'); audio.tone(110, .5, .06, 'sine', 60); return; }
  if (!shift && n > 1 && hold?.n === n) { hold = null; toast(glide ? 'Autopilot speed: automatic' : 'Gear off'); return; }
  coast = false; const was = hold?.n ?? 0; hold = { n, w: SET[n][0], t: SET[n][1] }; if (n === 1) P.thr = 1; audio.tone(150 + n * 9, .16, .05, 'triangle', (150 + n * 9) * (n >= was ? 1.35 : .75)); toast((glide ? 'Autopilot, gear ' : 'Gear ') + gearName(n) + ': ' + hold.t);
}
// present speed on the gear scale
const gearPos = () => gearAt(P.w);
const gearBase = d => hold ? hold.n : d > 0 ? Math.floor(gearPos() + .02) : Math.ceil(gearPos() - .02);
function shiftGear(d) { setSpeed(Math.max(0, Math.min(TOP, gearBase(d) + d)), true); }
const dial = new Dial($('#dial')), segE = [2, 3, 4, 5, 6, 7, 8, 9].map(g => kinetic(SET[gid(g, 0)][0]));
function drawDial(dt) { const gp = gearPos(), g = hold ? hold.n : Math.max(gp > .02 ? 1 : 0, Math.min(TOP, Math.floor(gp + .02))), E = kinetic(P.w), b = gearBase(1), c = gearBase(-1); const busy = EN.idle < .3 && EN.power > 0 ? Math.min(1, .25 + Math.log10(1 + EN.a / 9.8) / 12) : 0;
  dial.draw(dt, { gp, sel: hold ? hold.n : -1, label: hole ? 'Fall' : hold ? gearName(hold.n) : gearName(g), speed: SET[g][2], energy: kinetic(SET[g][0]), segE, power: busy, sign: EN.sign, up: b < TOP ? Math.abs(kinetic(SET[b + 1][0]) - E) : null, down: c > 0 ? Math.abs(E - kinetic(SET[c - 1][0])) : null, mode: hole ? 'NO WAY BACK' : escapeG ? 'ESCAPING' : leaving ? 'LEAVING' : coast ? 'COASTING' : !locked && P.w > LOWV ? 'CHANGING COURSE' : glide ? (hold ? 'AUTOPILOT, GEAR SET' : 'AUTOPILOT') : hold ? 'GEAR SET' : 'MANUAL' }); }
const drawGears = () => { $('#spent').innerHTML = `<b>Energy spent ${si(st.spent || 0, 'J')}</b><br>= ${mass(st.spent || 0)} of mass`; };
function startGlide() { tracking = null; AP = null; say(`Autopilot engaged. Destination, ${target.name}`); coast = false; leaving = null; if (hold && (hold.n < 2 || hold.auto)) hold = null; glide = true; gaze = false; head = null; if (target.star) startTrip(target.name); }
function startTrip(name) { legStart(); const A = target.star ? starRel(target.star, V()) : target.pos; trip = { name, E: 0, g: 0, crew: 0, t: 0, y0: st.years, d: A.distanceTo(P.pos), peak: 0 }; }
function endTrip() { trip = null; }
function energyStep(dt) {
  const E = kinetic(P.w), dE = E - EN.last, freeBrake = (nb?.atm && P.pos.distanceTo(nb.pos) - nb.R < nb.atm.top && dE < 0 && !PK.KeyX) || dead || P.state !== 'fly'; EN.last = E;
  // proper acceleration: what is felt on board, exact near c as well
  const eta = rapidity(P.w), skip = dead || gaze || P.state !== 'fly' || EN.skip, acc = skip ? 0 : (P.dEta ?? Math.abs(eta - EN.eta)) * C0 / Math.max(dt, 1e-3); EN.eta = eta; EN.skip = dead || gaze || P.state !== 'fly'; if (skip) { EN.a = P.state === 'fly' ? EN.a * Math.exp(-dt * 10) : 0; return; } EN.a += (acc - EN.a) * (1 - Math.exp(-dt * 10));
  const use = freeBrake ? 0 : Math.abs(dE), p = Math.abs(dE) / Math.max(dt, 1e-3); EN.power += (use / Math.max(dt, 1e-3) - EN.power) * (1 - Math.exp(-dt * 8)); EN.total += use; st.spent = (st.spent || 0) + use;
  if (p > Math.max(2e5, E * .02)) { const sg = Math.sign(dE); if (EN.idle > 1.2 || sg !== EN.sign) { if (EN.burn > 0 || EN.gmax > 0) EN.prev = { E: EN.burn, s: EN.sign, g: EN.gmax }; EN.burn = 0; EN.gmax = 0; } EN.sign = sg; EN.idle = 0; } else EN.idle += dt; if (EN.idle < 1.2) { EN.burn += use; EN.gmax = Math.max(EN.gmax, acc); }
  if (trip) { trip.E += use; trip.g = Math.max(trip.g, acc); trip.t += dt; trip.peak = Math.max(trip.peak, gamma); if (!glide) endTrip(trip.arrived); }
}
const tut = new Tutorial(on => { paused = on; body.classList.toggle('flying', !on && mode === 'flight'); if (on) { freeExit = true; document.exitPointerLock?.(); setTimeout(() => freeExit = false, 300); } else document.activeElement?.blur?.(); for (const k in keys) keys[k] = false; });
const wardrobe=fittingRoom(astronaut,post,data=>{
  if(data){
    st.outfit=data;
    if (multi.on) multi.setMe({ outfit: data });
    saveNow();
  }
  mouse.x=mouse.y=inside.mx=inside.my=0;
  setPause(false);
  if(data)toast('Outfit equipped');
});
// The touch buttons for the two places one goes to most.
function toWardrobe() {
  if (!inside) goInside('pilot'); if (!inside) return; transit.close(); if (inside.eva) evaEnd(inside); lock.reset();
  Object.assign(inside, { buck: false, ride: null, gun: null, sit: null, pitch: 0, mx: 0, my: 0, boom: undefined }); inside.p.copy(NODES.wardrobe.p); inside.v.set(0, 0, 0); inside.q.identity(); toast('Wardrobe');
}
function toSeat() { transit.close(); goInside('pilot'); }
function fitOutfit(){
  if(!inside || inside.room?.id!=='wardrobe' || inside.ride || dead)return;
  setPause(true);
  if(!paused)return;
  $('#pause').hidden=true;
  wardrobe.open(st.outfit);
}
function settings(on) { $('#pause .menu').hidden = on; $('#pause .set').hidden = !on; $('#pause h1').textContent = on ? 'Settings' : 'Paused'; (on ? $('#pback') : $('#pset')).focus?.(); }
// A button that counts where it was pressed: the list of players above may push it away before the finger is up again.
function onPress(b, f) {
  let at = null, did = -1e9; b.addEventListener('pointerdown', e => { if (e.button === 0) at = [e.clientX, e.clientY]; });
  addEventListener('pointerup', e => { const a = at; at = null; if (a && Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 40) { did = performance.now(); f(); } });
  b.onclick = () => { if (performance.now() - did > 500) f(); };
}
function setPause(v) {
  if(v)cancelFreeLook();
  if(v===paused || (v && (mode!=='flight' || warp)))return;
  if(v){
    $('#pship').hidden = !home || studio();
    showShipActions();
    settings(false);
  }
  paused=v; $('#pause').hidden = !v; body.classList.toggle('flying', !v && mode === 'flight'); for (const k in keys) keys[k] = false; if (v) { profile?.flush(); freeExit = true; document.exitPointerLock?.(); setTimeout(() => freeExit = false, 300); saveNow(); audio.x?.suspend(); $('#resume').focus(); } else { audio.x?.resume(); document.activeElement?.blur?.(); resumeT = performance.now(); if (escDown) recapture = true; else capture(); } }
// The mouse is caught again only once Escape is up: held any longer the key would let it go at once, and the menu would open again.
let escDown = false, recapture = false, resumeT = -1e9;
function capture() { recapture = false; if (paused) return; if (home) home.lock(); else if (P.state === 'walk' || inside) { freeExit = true; setTimeout(() => freeExit = false, 900); lockPtr(); } }
addEventListener('keydown', e => { if (e.code === 'Escape') escDown = true; }, true);
addEventListener('keyup', e => { if (e.code !== 'Escape') return; escDown = false; if (recapture) setTimeout(capture, 60); }, true); addEventListener('blur', () => { escDown = false; });
// Going to the full screen lets go of the mouse too: that is no wish to pause.
let fullT = -1e9; document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) { fullT = performance.now(); setTimeout(() => { if (mouseLooks() && !document.pointerLockElement) lockPtr(); }, 1500); } });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && !$('#admin').hidden) { document.exitPointerLock(); return; } if (!document.pointerLockElement && $('#admin').hidden && performance.now() - adminT > 400 && !home && (P.state === 'walk' || inside) && mode === 'flight' && !freeExit && performance.now() - fullT > 1500 && document.hasFocus() && performance.now() - shutAt > 350 && performance.now() - resumeT > 700 && !closeTop() && helpHidden()) setPause(true); });
const keys = {}, mouse = { x: 0, y: 0, down: false };
const tmp = V(), tmp2 = V(), F = V(), A = V(), dq = new THREE.Quaternion(), eul = new THREE.Euler(), m4 = new THREE.Matrix4(), camPos = V();

function galPos() { return gal.set(anchor.x + P.pos.x / LY, anchor.y + P.pos.y / LY, anchor.z + P.pos.z / LY); }
// st.gen: which browser's way of shuffling this universe was made with (shuffle.js).
function loadGalaxy() { st.gen = setWay(st.gen); uni = new Universe(st.seed); stars.uni = uni; setGalaxy(uni.home); gmap.setUniverse(uni); }
function setGalaxy(G) { cur = G; uni.pin(G); stars.setGalaxy(G); sky.setGalaxy(); }
// metres from the anchor to a star (or galaxy centre), also across galaxies
const starRel = (s, o) => { const g = s.G && s.G !== cur ? s.G : null; return o.set((s.x - anchor.x + (g ? g.pos[0] - cur.pos[0] : 0)) * LY, (s.y - anchor.y + (g ? g.pos[1] - cur.pos[1] : 0)) * LY, (s.z - anchor.z + (g ? g.pos[2] - cur.pos[2] : 0)) * LY); };
const uniPos = () => { galPos(); return V(gal.x + cur.pos[0], gal.y + cur.pos[1], gal.z + cur.pos[2]); };
function switchGalaxy(G) { galPos(); const u = V(gal.x + (cur.pos[0] - G.pos[0]), gal.y + (cur.pos[1] - G.pos[1]), gal.z + (cur.pos[2] - G.pos[2])); keepTarget(anchor); setGalaxy(G); const h = stars.marks[12]; anchor = null; P.pos.set((u.x - h.x) * LY, (u.y - h.y) * LY, (u.z - h.z) * LY); near = []; setAnchor(h); if (!glide && !dead) banner(G.name, G.label); }
let picked = false; // the player chose this target: keep it whatever system or galaxy we pass
function keepTarget(a) { if (picked && a && target && !target.star && bodies.includes(target)) target = { star: a, body: target === sys.main ? null : target.name, name: target.name, label: target.label }; }
function choose(h) { if (!h || !helm()) return; if (h.s?.G) uni.pin(h.s.G); target = h.b || { star: h.s, name: starName(h.s) }; picked = true; toast(`Waypoint: ${target.name}. F flies there, K tracks, J matches its velocity`); say(`Course set for ${target.name}`); if (multi.guest) { multi.order('way', [saveTarget(), true]); return; } if (glide) glide = false; pointAt(target); }
// ---------- mining laser: craters, split and shattered asteroids
const splitKey = () => [cur.id, anchor.id].join('|');
function landscapeKey(b) { return [cur.id, anchor.id, b.P.seed, b.name].join('|'); }
// Replace b by its two halves (or nothing, if it is small enough to be
// pulverized). live: a real event now, not the replay of a saved one.
// Put new bodies (pieces of b) in place of b, now or replaying a save.
const ghosts = [], phantoms = [];
let wHold = 0;
function replaceBody(b, frags, t, live = false) {
  const i = bodies.indexOf(b); if (i < 0) return false;
  bodies.splice(i, 1, ...frags);
  // Place them now, so frame-to-frame motion (which carries the ship with
  // its reference body) starts from the right place.
  for (const f of frags) { if (f.parent) f.pos.copy(f.orbR).applyAxisAngle(f.orbN, (f.orbW * t) % TAU).add(f.parent.pos); f.pos.add(kickAt(f, t)); f.prev.copy(f.pos); f.vel.copy(b.vel).add(f.kick.v).sub(b.kick?.v || V()); spinAt(f, t, f.spinQ); f.spinQp.copy(f.spinQ); f.terrain?.setSpin(f.spinQ); }
  for (const f of frags) { const key = landscapeKey(f), fresh = f.changes; f.changes = st.landscapes[key] || fresh || { cuts: [], objects: {} }; f.changes.holes ||= fresh?.holes || []; f.recordChanges = () => { st.landscapes[key] = f.changes; }; }
  if (perf) for (const f of frags) perf.event('place', { from: b.name, to: f.name, d: Math.round(f.pos.distanceTo(b.pos)), c: Math.round(Math.hypot(...f.P.cut.c)), bk: b.kick ? Math.round(b.kick.v.length()) : null, fk: Math.round(f.kick.v.length()), dt: +(t - f.kick.t0).toFixed(2), bt: b.kick ? +(t - b.kick.t0).toFixed(1) : null });
  if (live) phantoms.push({ b, until: performance.now() + 20000 });
  for (const f of frags) laser.rehome(b, f);
  laser.forget(b);
  if (props.body === b) props.setup(null);
  // Live: the rock as it was stays drawn until every piece is meshed, then
  // they take its place in one frame (no gap, no coarse first draft).
  if (live && b.group && frags.length) {
    const now = performance.now(); if (b._splitT && now - b._splitT < 8000) for (const f of frags) f.hotT0 = now;
    for (const f of frags) { if (!f.group) { materialize(f); sysG.add(f.group); } f.group.visible = false; }
    ghosts.push({ b, frags, off: frags[0].pos.clone().sub(b.pos), t0: now });
  } else { if (laser.detonate(b)) for (const f of frags) laser.rehome(b, f); dematerialize(b); }
  // Whatever followed b follows the biggest piece.
  if (target === b) target = frags[0] || sys.main;
  if (P.ref === b) P.ref = frags[0] || null;
  if (tracking === b) tracking = null;
  if (nb === b) nb = null;
  return true;
}
// Legacy saves: the plane splits of earlier versions.
function breakBody(b, n, off, t, live = true, speed = null, rubble = b.R < 150) {
  replaceBody(b, rubble ? [] : splitBody(b, n, off, t, 1, speed), t);
}
// Has b been cut through? Then its connected pieces go their own ways.
// Crumbs too small to be bodies fly off as hot shards.
// blast: {c, r, E} of the explosion that just hit it; its pressure shatters
// rock out to 1.8 cavity radii, which breaks any bridge thin enough.
// The connectivity check runs in a worker for live hits (it takes ~0.1 s);
// replays on load run it here, synchronously.
let splitWorker = null, splitId = 0; const splitWait = new Map();
function breakApartAsync(b, t, blast) {
  if (typeof Worker === 'undefined') return breakApart(b, t, true, blast);
  if (b._splitBusy) { b._splitAgain = blast; return; }
  splitWorker ||= Object.assign(new Worker(new URL('./split-worker.js', import.meta.url), { type: 'module' }), { onmessage: e => { const w = splitWait.get(e.data.id); splitWait.delete(e.data.id); w?.(e.data.res); } });
  const F = blast ? [blast.c.x, blast.c.y, blast.c.z, blast.r * 1.8] : null, id = ++splitId, holes = (b.changes?.holes || []).map(h => h.slice(0, 4)), n = holes.length;
  b._splitBusy = true;
  splitWait.set(id, res => {
    b._splitBusy = false; perf?.event('splitDone', { body: b.name, ms: Math.round(performance.now() - tw), pieces: res?.comps?.length ?? 0 });
    let split = false;
    if (res && bodies.includes(b) && (b.changes?.holes || []).length >= n) { res.comps = res.comps.map(c => ({ ...c, c: V().fromArray(c.c), contact: c.contact ? V().fromArray(c.contact) : null })); split = breakApart(b, t, true, blast, res); }
    if (!split && bodies.includes(b)) laser.detonate(b);
    const again = b._splitAgain; b._splitAgain = null; if (again && bodies.includes(b)) breakApartAsync(b, st.earthT || 0, again);
  });
  const tw = performance.now(); perf?.event('splitStart', { body: b.name, R: Math.round(b.R), holes: n });
  splitWorker.postMessage({ id, key: b.name + '|' + (b.P.key || b.P.seed), P: b.P, R: b.R, hMax: b.hMax, holes, F });
}
function breakApart(b, t, live = true, blast = null, pre = null) {
  const F = blast ? [blast.c.x, blast.c.y, blast.c.z, blast.r * 1.8] : null;
  const ta = performance.now(), found = pre || components(b, F);
  if (!found) return false;
  const tb = performance.now(), { parts, crumbs } = pieceBodies(b, found, t, blast), tc = performance.now();
  if (!live) perf?.event('replayParts', { body: b.name, comps: Math.round(tb - ta), pieces: Math.round(tc - tb), holes: (b.changes?.holes || []).length });
  // Place the pieces where they are now: a split computed off-thread lands
  // seconds after the hit, and placing them at the hit time made the
  // reference body (and so the ship) jump by orbital speed x delay.
  if (!replaceBody(b, parts, live ? motionT : t, live)) return false;
  if (live) {
    const host = parts[0];
    if (host) for (const c of crumbs) laser.spray(host, c.c.clone().sub(V().fromArray(host.P.cut.c)), c.c.clone().normalize(), c.r, { n: Math.min(120, 20 + c.r), vmin: 20, vmax: 300, size: Math.max(.5, c.r * .4) });
    (st.splits ||= {})[splitKey()] ||= [];
    st.splits[splitKey()].push({ name: b.name, t, v: 2, blast: blast && { c: blast.c.toArray(), r: blast.r, E: blast.E } });
    buildMarkers();
    const msg = parts.length > 1 ? `${b.name} broke into ${parts.length} pieces` : `Pieces broke off ${b.name}`, gh = ghosts.find(g => g.b === b);
    if (gh) gh.msg = msg; else toast(msg);
    saveNow();
  }
  return true;
}
const weaponsReady = () => mode === 'flight' && !paused && !dead && !warp && !inside && P.state !== 'walk' && helpHidden() && !multi.guest && !multi.passenger;
// A press waits here until the tube is loaded, it is never lost: the reload
// runs on the clock, not on frames (they get long while a rock breaks up).
let shotQ = []; const tubeAt = { missile: 0, splitter: 0 };
function pressMissile(kind) { if (!helm()) return; if (multi.guest) { toast('Weapons: only for the host so far'); return; } if (performance.now() < tubeAt[kind]) { tubes.classList.remove('no'); void tubes.offsetWidth; tubes.classList.add('no'); audio.tone(170, .12, .05, 'square', 130); return; } if (!shotQ.includes(kind)) shotQ.push(kind); }
// Each missile takes its time to be made: a ring closes round its picture.
const tubes = document.createElement('div'); tubes.id = 'tubes'; tubes.innerHTML = [['missile', 'H', '<path d="M12 2c3 3 3.500 7 3.500 12h-7C8.500 9 9 5 12 2zM8.500 11L5.500 15v3l3-2M15.500 11l3 4v3l-3-2M12 17v4"/>'], ['splitter', '⇧H', '<path d="M12 2c2 2 2.500 4 2.500 7h-5C9.500 6 10 4 12 2zM12 9v4M12 13l-5 8M12 13l5 8M12 13v8"/>']].map(([k, key, d]) => `<b class="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg><kbd>${key}</kbd><i></i></b>`).join(''); $('#ours').append(tubes);
function tubesStep() { const on = mode === 'flight' && !dead && !warp && !inside && P.state !== 'walk' && !multi.guest; tubes.hidden = !on; if (!on) return; const now = performance.now(); ['missile', 'splitter'].forEach((k, i) => { const e = tubes.children[i], left = Math.max(0, (tubeAt[k] - now) / 1000), v = (1 - left / RELOAD[k]).toFixed(3), t = left > 0 ? String(Math.ceil(left)) : ''; if (e.style.getPropertyValue('--v') !== v) { if (!left && e.classList.contains('busy')) audio.tone(660, .16, .06, 'triangle', 990); e.style.setProperty('--v', v); e.classList.toggle('busy', left > 0); } if (e.lastChild.textContent !== t) e.lastChild.textContent = t; }); }

function laserStep(dt) {
  const from = ship.group.position.clone().add(camPos).addScaledVector(F, 9 * SCALE), now = performance.now();
  if (!weaponsReady()) shotQ.length = 0;
  // H: a missile per press, repeating while held. Shift+H: the splitting charge.
  else if (!shotQ.length && keys.KeyH && !keys.ShiftLeft && !keys.ShiftRight && now >= tubeAt.missile) shotQ.push('missile');
  const shot = shotQ.length && now >= tubeAt[shotQ[0]] ? shotQ.shift() : null, fireMissile = shot === 'missile', fireSplit = shot === 'splitter';
  if (shot) ledger.shot();
  if (shot) tubeAt[shot] = now + RELOAD[shot] * 1000; tubesStep();
  if (perf && (fireMissile || fireSplit)) perf.event(fireSplit ? 'splitter' : 'missile', { target: target?.name, R: target ? Math.round(target.R) : null, d: target ? Math.round(target.pos.distanceTo(P.pos)) : null });
  const s = laser.update({ dt, fire: false, missile: fireMissile ? 'missile' : fireSplit ? 'splitter' : false, from, aimFrom: camPos.clone(), aimDir: cursorDir(true), keep: P.state === 'landed' ? P.pos.clone() : null, camPos, bodies, t: st.earthT || 0, camera: cam, ref: P.ref || nb,
    onLaunch: m => battle.charge({ k: 'missile', w: m.kind, r: m.ref?.name ?? null, p: m.p.toArray(), d: m.dir.toArray(), tb: m.target?.b.name, tl: m.target?.local.toArray(), l: m.lock?.bot.id }),
    onRockHit: (b, blast) => { if (bodies.includes(b)) breakApartAsync(b, st.earthT || 0, blast); },
    lockOn: bots.lockOn, hitBots: bots.hitBots, onBotHit: bots.missileHit, onGroundHit: bots.missileGround,
    traceProps: (fromW, dirW, range) => { const b = props.body; if (!b?.terrain || !props.base) return null; const qi = b.terrain.qi, h = traceProps(props, fromW.clone().sub(b.pos).applyQuaternion(qi), dirW.clone().applyQuaternion(qi), range); return h ? { b, p: fromW.clone().addScaledVector(dirW, h.distance), distance: h.distance } : null; },
    onImpact: (b, local, r) => { if (props.body === b && props.ruins) props.ruins.impact(local, null, r); } });
  if (s.kick > .01) { flash = Math.max(flash, s.kick); flashC.set(1, .78, .55); shake = Math.max(shake, s.kick * 1.4); }
}
// ---------- what one carries on foot (sidearm.js): the wheel changes it, the left button fires
const arm = new Sidearm(), handSight = document.createElement('div'); let handShot = null, lastArmScroll = 0, armTired = false, beamT = 0; handSight.id = 'handsight';
handSight.innerHTML = '<svg viewBox="-40 -40 80 80"><circle class="track" r="17"/><circle class="load" r="17" pathLength="1" transform="rotate(-90)"/><g class="pistol"><path d="M-27 0h7M27 0h-7M0-27v7M0 27v-7"/><circle class="dot" r="1.7"/></g><g class="laser"><path d="M-25 0h12M25 0h-12"/><path d="M0-6l6 6-6 6-6-6z"/></g><g class="blast"><path d="M-25-14v-11h11M25-14v-11h-11M-25 14v11h11M25 14v11h-11"/><circle r="6"/></g><g class="pulse"><path d="M-30 0h15M30 0h-15M0 30v-15M-22-16v-6h6M22-16v-6h-6"/><circle class="dot" r="1.4"/></g></svg>'; $('#hud').append(handSight);
const scope = new Scope($('#hud')), statusBar = new StatusBar($('#ours'));
const armLoad = handSight.querySelector('.load');
const AID = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.500"/><path d="M9 7V4.500h6V7M12 10.500v6M9 13.500h6"/></svg>', AIRGEN = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8.500a4 4 0 0 1 8 0V20H8zM10.500 4.500V2.500h3v2M16 10h3v6"/><circle cx="12" cy="13.500" r="2.200"/></svg>';
// 6, 7 and 8: from the belt, in every place where one wears the suit in earnest.
const beltOn = () => mode === 'flight' && !dead && !warp && (P.state === 'walk' && !inside || !!inside && !inside.buck && inside.gun == null && !inside.survey);
// Weapons work on foot under the sky and on the line outside the ship, never aboard.
const armsOut = () => mode === 'flight' && !dead && !warp && (P.state === 'walk' && !inside ? !walk.rover && !walk.diving && !walk.swimming : !!inside?.eva && !inLock(inside.p));
function setScope(on) { on = !!on && arm.kind === 'pulse' && arm.on > .9 && armsOut(); if (on === scope.on) return; scope.on = on; if (on) { scope.pov = walk.pov; walk.pov = true; } else walk.pov = scope.pov; audio.tone(on ? 700 : 480, .07, .035, 'sine', on ? 1150 : 300); }
function takeBelt(k) { const s = suitOf(), r = useBelt(s, k, bots.suit.hp), e = armSlots.querySelector('.' + k);
  if (r === 'ok') { toast({ kit: 'Patching up', gen: 'Fresh oxygen', ration: 'Ration eaten' }[k]); audio.tone(k === 'kit' ? 420 : 300, .5, .08, 'sine', k === 'kit' ? 840 : 620); if (k === 'gen') audio.boom(.05, 2600); } else audio.tone(170, .12, .05, 'square', 130);
  e.classList.remove('used', 'no'); void e.offsetWidth; e.classList.add(r === 'ok' ? 'used' : 'no'); }
// The three things the wheel goes through, as a row of small pictures.
const armSlots = document.createElement('div'); armSlots.id = 'arms'; armSlots.setAttribute('role', 'img');
armSlots.innerHTML = [icon('hand'), '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h16.500l1.500 1.500V11h-9.500l-1 3H8l-1.500 5.500H3L4.500 11 3 10z"/><path d="M7 9h9"/></svg>', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.500 8.500h4l1.500-2h8l1 1.500h5v5.500h-5l-1 1.500H11l-1 4H7l.8-4H5.500l-2.500 1.500H1.500z"/><circle cx="19" cy="10.800" r="1.300"/><path d="M8.500 9v3M11 9v3M13.500 9v3"/></svg>'].concat('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h9l1.500 1.500V14H8l-1.500 5H3l1.500-5H2z"/><path d="M14 11.500h8" stroke-width="2.600"/><path d="M5 11.500h4M16 8l1.500-2M16 15l1.500 2M19.500 8.500L21 7"/></svg>', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 12h9v3H7l-1 4H3.500l.8-4H1z"/><path d="M10 13.500h13M5 8.500h8M4 7v3M14 6.800v3.400M8 10v2M15 11.800v3.400M18.500 11.800v3.400"/></svg>').map((s, i) => `<i>${s}<b>${i + 1}</b><s></s></i>`).join('') + '<svg class="wheel" viewBox="0 0 14 22" aria-hidden="true"><rect x="1.500" y="1.500" width="11" height="19" rx="5.500"/><path d="M7 5.500v4"/></svg>' + [['kit', AID], ['gen', AIRGEN], ['ration', icon('food')]].map(([k, d], i) => `<i class="belt ${k}">${d}<b>${i + 6}</b><s></s></i>`).join(''); $('#hud').append(armSlots);
function showArms() { const on = armsOut(), belt = beltOn(), k = (on ? 'on p' + arm.pick : belt ? 'on safe' + (walk.rover && !inside ? ' ride' : '') : '') + (scope.on ? ' scoped' : ''); if (belt) for (const w of ['kit', 'gen', 'ration']) { const e = armSlots.querySelector('.' + w), v = suitOf()[w], t = v.toFixed(2), bar = e.lastChild; if (bar.style.getPropertyValue('--v') !== t) bar.style.setProperty('--v', t); e.classList.toggle('empty', v < 1); }
  if (armSlots.className !== k) { armSlots.className = k; [...armSlots.querySelectorAll('i')].forEach((e, i) => e.classList.toggle('now', i === arm.pick)); armSlots.setAttribute('aria-label', 'In hand: ' + ['nothing', 'pistol', 'blast gun', 'laser', 'burst laser'][arm.pick]); }
  if (on) ['pistol', 'blast', 'laser', 'pulse'].forEach((w, i) => { const v = (w === 'laser' ? 1 - arm.warm : 1 - arm.cool[w] / WEAPONS[w].every).toFixed(2), s = armSlots.children[i + 1].lastChild; if (s.style.getPropertyValue('--v') !== v) s.style.setProperty('--v', v); }); }
function takeArm(i) { if (arm.pick !== i) { keys.handTap = false; arm.pick = i; armSound(); } }
function pickArm(d) { if (scope.on) { if (scope.turn(-d)) audio.tone(620, .04, .03, 'sine', 760); return; } arm.turn(d); armSound(); }
// The number keys while one is on one's own feet, anywhere.
function useSlot(n) {
  if (walk.rover && !inside && n < 6) { if (n === 1 || n === 2) takeRoverGun(n); return; }
  if (n > 5 && n < 9) { takeBelt(['kit', 'gen', 'ration'][n - 6]); return; } if (n < 1 || n > 5) return;
  if (n > 1 && !play.arm(['pistol', 'blast', 'laser', 'pulse'][n - 2])) { audio.tone(170, .12, .05, 'square', 130); return; }
  if (!armsOut()) { if (n > 1 && inside) { const e = armSlots.querySelectorAll('i')[n - 1]; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); audio.tone(170, .12, .05, 'square', 130); } return; }
  if (n === 5 && arm.pick === 4) setScope(!scope.on); else takeArm(n - 1);
}
function armSound() { audio.tone(arm.pick ? 300 + arm.pick * 90 : 210, .09, .04, 'triangle', arm.pick ? 520 : 150); }
// Against fire and damage: the extinguisher or the torch in both hands, at what is being worked at.
const tool = new ToolHand(); let toolDir = null;
function toolStep(dt) { const w = harm.task, s = astronaut.group; if (w) toolDir = w.at.sub(s.position).addScaledVector(V(0, 1, 0).applyQuaternion(s.quaternion), -1.35).normalize();
  if (!tool.step(dt, w?.kind || null) || !toolDir) return; astronaut.view.hold = 0; astronaut.view.aim = { kind: tool.kind, on: tool.on, dir: toolDir.clone().applyQuaternion(s.quaternion.clone().invert()), kick: tool.busy ? .12 * Math.random() : 0, heat: tool.busy ? 1 : 0, charge: 1 }; }
const nozzle = () => tool.busy ? astronaut.muzzle(V()) : null;
// Outside in space: the same weapons, in the frame of the craft there.
let spaceFire = null;
function armSpace(dt, able) {
  const shot = arm.step(dt, able, !!(keys.handFire || keys.handTap)), { kind } = arm, view = astronaut.view; if (shot || arm.beam || arm.tired || !able || !arm.pick) keys.handTap = false; sightStep(able, null); if (!kind) { view.aim = null; return; }
  const suit = astronaut.group, line = () => { const look = V(0, 0, -1).applyQuaternion(cam.quaternion), eye = camPos.clone(), on = bots.sighted(eye, look, .002), goal = eye.clone().addScaledVector(look, on ? on.d : 3000), chest = suit.position.clone().add(camPos).addScaledVector(V(0, 1, 0).applyQuaternion(suit.quaternion), 1.35); return { look, eye, on, goal, chest, dir: goal.clone().sub(chest).normalize() }; };
  view.aim = { kind, on: arm.on, dir: line().dir.applyQuaternion(suit.quaternion.clone().invert()), kick: arm.kick, heat: arm.heat, charge: arm.charge, beam: arm.beam };
  // The planet nearby has moved on by now, a kilometre a frame, the camera not
  // yet: it fires once both are where this picture shows them (botsStep).
  const beam = arm.beam; if (shot || beam) spaceFire = () => {
    const { look, eye, on, goal, chest, dir } = line(), muzzle = out => { const m = astronaut.muzzle?.(out); return m ? m.add(camPos) : out.copy(chest).addScaledVector(dir, .75); }, from = muzzle(V()), inS = bots.inSpace;
    if (beam) bots.beam(null, inS(from), inS(from.clone().addScaledVector(goal.clone().sub(from).normalize(), WEAPONS.laser.range)), dt);
    if (!shot) return; shake = Math.max(shake, .05); audio.shot?.(shot); ledger.shot();
    if (shot === 'pulse') { const e = scope.on ? eye.clone().addScaledVector(look, .4).addScaledVector(V(0, -.12, 0).applyQuaternion(cam.quaternion), 1) : from; bots.ray(null, inS(e), inS(goal.clone().addScaledVector(look, on ? 40 : 0))); }
    else handShot = { space: true, kind: shot, p: from, dir: goal.sub(from).normalize(), at: muzzle };
  };
}
let sightAt = null, sightWait = 0;
// The mark in the middle of the view, or the picture in the scope.
function sightStep(able, range) {
  const { kind } = arm; if (scope.on && !(able && kind === 'pulse')) setScope(false);
  handSight.className = kind && able && !scope.on ? kind + ' on' + ((kind === 'laser' ? arm.tired : arm.charge < 1) ? ' wait' : '') : ''; if (kind) { armLoad.style.strokeDashoffset = 1 - arm.charge; handSight.style.setProperty('--kick', arm.kick.toFixed(2)); }
  if (scope.on && --sightWait < 0) { sightWait = 2; sightAt = bots.sighted(camPos, V(0, 0, -1).applyQuaternion(cam.quaternion)); } scope.draw({ charge: arm.charge, at: sightAt?.d ?? range, foe: sightAt });
}
// With an enemy under the cross the weapon points at it. (The pistol leads its target by itself.)
function onFoe(b, eye, target, not = false) { if (not) return target; const v = target.clone().sub(eye), l = v.length(), q = l > 1 && bots.aimed(b, eye, v.divideScalar(l), l + 1.5); return q || target; }
// The laser cuts the vein under the cross, which stands out of the ground behind it.
function onLode(b, eye, target) { if (arm.kind !== 'laser') return target; const v = target.clone().sub(eye), l = v.length(); return l > .5 && play.aim(b, eye, v.divideScalar(l), Math.min(l, CUT)) || target; }
const CUT = 60; // m: so far the laser cuts ore
function armStep(dt, b, suit, able) {
  const shot = arm.step(dt, able, !!(keys.handFire || keys.handTap)), { kind } = arm, view = astronaut.view;
  if (shot || arm.beam || arm.tired || !able || !arm.pick) keys.handTap = false; // a click shorter than a picture still counts
  if (!kind || !able) sightStep(able, null); if (!kind) { view.aim = null; return; }
  // The hand points at what the middle of the view shows.
  const q = b.terrain.q, qi = b.terrain.qi, eye = camPos.clone().sub(b.pos).applyQuaternion(qi), target = onLode(b, eye, onFoe(b, eye, viewPoint(b, props, cam, eye, 0, 0), arm.kind === 'pistol')), up = upAt(b, walk.pos), chest = walk.pos.clone().addScaledVector(up, -.3);
  const goal = target.clone().applyQuaternion(q).add(b.pos), away = goal.distanceTo(chest), dir = away > 2.5 ? goal.sub(chest).normalize() : cursorDir(true, true);
  if (able) { const l = target.distanceTo(eye); sightStep(able, l < 2990 ? l : null); }
  view.aim = { kind, on: arm.on, dir: dir.clone().applyQuaternion(suit.quaternion.clone().invert()), kick: arm.kick, heat: arm.heat, charge: arm.charge, beam: arm.beam };
  if (arm.tired !== armTired) { armTired = arm.tired; if (armTired) audio.tone(500, .4, .06, 'sawtooth', 120); }
  if (arm.beam) { const m = astronaut.muzzle?.(V()), from = (m ? m.add(camPos) : chest.clone().addScaledVector(dir, .75)).sub(b.pos).applyQuaternion(qi), d = target.clone().sub(from), l = d.length(); if (away > 1.2) { d.divideScalar(l || 1); if (l < CUT + 4) play.cut(b, from, target, dt); bots.beam(b, from, from.clone().addScaledVector(d, Math.min(WEAPONS.laser.range, l + .4)), dt); if ((beamT -= dt) < 0) { beamT = .11; audio.tone(196 + 60 * arm.warm, .15, .035, 'sawtooth', 190 + 60 * arm.warm); audio.tone(1560, .13, .012, 'sine', 1590); } } }
  if (!shot) return;
  const muzzle = out => { const m = astronaut.muzzle?.(out); return m ? m.add(camPos) : out.copy(chest).addScaledVector(V().crossVectors(dir, up).normalize(), .24).addScaledVector(dir, .75); }, from = muzzle(V());
  // The eye sees over a ledge that the hand is still behind: then it leaves from as far up towards the eye as it must.
  if (away > 2.5) { const own = v => v.clone().sub(b.pos).applyQuaternion(qi), low = own(from), head = own(walk.pov ? camPos.clone().addScaledVector(up, -.06) : walk.pos.clone().addScaledVector(up, .1)), p = V(), e = V(); for (const k of [0, .35, .7, 1]) { p.copy(low).lerp(head, k); e.copy(target).sub(p); const l = e.length(); e.multiplyScalar(Math.max(0, l - .6) / l).add(p); if (groundHit(b, p, e) < 0) { if (k) from.copy(p).applyQuaternion(q).add(b.pos); break; } } }
  const d = away > 2.5 ? target.clone().applyQuaternion(q).add(b.pos).sub(from).normalize() : dir.clone();
  shake = Math.max(shake, shot === 'blast' ? .16 : .04); audio.shot?.(shot); ledger.shot();
  if (shot === 'pulse') { const p = from.sub(b.pos).applyQuaternion(qi), v = (scope.on ? target.clone().sub(p).normalize() : d.applyQuaternion(qi)); bots.ray(b, p, p.clone().addScaledVector(v, scope.on ? Math.min(WEAPONS.pulse.range, target.distanceTo(p) + 60) : WEAPONS.pulse.range)); return; }
  if (shot === 'pistol') handShot = { p: from, dir: d, at: muzzle, stop: away > 2.5 && target.distanceTo(eye) < 2990 ? target.clone().applyQuaternion(q).add(b.pos).distanceTo(from) + .1 : 0 };
  else { const p = from.sub(b.pos).applyQuaternion(qi), v = d.applyQuaternion(qi); salvo.lob(p, v, target); tellCharge(b, 'blast', p, v, target); }
}
// Charges by hand, out of the rover and the ship's missiles, told to the others (combat/battle.js).
const tellCharge = (b, k, p, d, g, v) => battle.charge({ k, b: b.name, p: p.toArray(), d: d.toArray(), g: g?.toArray(), v });
salvo.fired = (p, d, g, v) => { ledger.shot(); if (nb) tellCharge(nb, 'rover', p, d, g, v); };
// Somebody else's: seen, and it digs the same hole; whom it hits their own game says.
function otherCharge(m) {
  const v3 = a => Array.isArray(a) && a.length === 3 && a.every(v => Number.isFinite(v) && Math.abs(v) < 1e13) ? V().fromArray(a) : null, p = v3(m?.p), d = v3(m?.d); if (!p || !d || !(d.lengthSq() > .1)) return; d.normalize();
  if (m.k === 'missile') { const by = n => bodies.find(b => b.name === n), ref = m.r == null ? null : by(m.r), tb = m.tb && by(m.tb), tl = v3(m.tl); if (ref === undefined) return;
    laser.echo({ kind: m.w === 'splitter' ? 'splitter' : 'missile', ref, p, dir: d, target: tb?.terrain && tl ? { b: tb, local: tl } : null, lock: m.l != null ? bots.lockId(m.l) : null }); return; }
  const g = v3(m.g); if (g && nb?.terrain && nb.name === m.b && salvo.body === nb) salvo.lob(p, d, g, { ghost: true, rover: m.k === 'rover', speed: Math.min(100, Math.abs(+m.v) || 0) });
}
// Who else of the crew is outside under the open sky, for the attackers.
function crewOut() {
  if (!nb?.terrain) return null; const l = [];
  for (const [id, p] of multi.peers) { const n = p.now; if (!n || p.away || n.k !== 'walk' || n.b !== nb.name || n.f & (FLAG.cave | FLAG.dive)) continue; const pos = V().fromArray(n.p), r = n.f & FLAG.rover; pos.addScaledVector(pos.clone().normalize(), r ? 1.1 : .95).applyQuaternion(nb.spinQ).add(nb.pos); l.push({ id, kind: r ? 'rover' : 'suit', pos, r: r ? 2.2 : .9 }); }
  return l;
}
// Hostile and neutral craft, turrets and drones (hostiles.js).
const SHIP_R = 2.3 * SCALE;
function botsStep(dt) {
  document.body.classList.toggle('scoped', scope.on); ledgerStep(dt); showArms(); statusBar.draw(!dead && !warp ? shipState(P.hull, harm.damage, { small: bays.ready('small'), large: bays.ready('large') }) : null); bayStep(dt); if (tallySeen !== tally.all) drawTally();
  if (!paused && mode === 'flight') suitStep(dt);
  { const u = nb?.terrain && alt < 2e5 ? upAt(nb, P.pos) : null, air = nb?.atm ? Math.min(1, Math.exp(-Math.max(0, P.pos.distanceTo(nb.pos) - nb.R) / nb.atm.H) * nb.atm.press * 2) : 0;
    const burn = harm.step({ dt, I: inside, nozzle, foot: P.state === 'walk' && !inside && !walk.rover && !walk.diving && !cave ? walk.pos.clone().sub(P.pos) : null, hold: !!keys.KeyE && !paused && !dead, on: mode === 'flight' && !dead && !warp, cam, up: u, air }); if (burn > 0) pain('Burnt by the fire aboard', burn); if (burn > 0 && !dead && bots.hurtSuit(burn)) { bots.suit.hp = 100; carried(); toBed(); } }
  const walking = P.state === 'walk', free = !paused && !dead && !warp && helpHidden();
  const near0 = nb?.terrain && (P.state !== 'fly' || alt < 3e6) ? nb : null, ps = near0 ? posts.of(st.seed, near0) : null;
  if (spaceFire) { const f = spaceFire; spaceFire = null; f(); }
  bots.update({ outposts: posts, posts: ps, world: near0, seed: st.seed, onPost: postFell, shake: k => { shake = Math.max(shake, k * .8); }, dt, camPos, camera: cam, state: P.state, ref: P.ref || null, nb, bodies, W, alt, inside: !!inside, dead: !!dead || !!warp || !!hole, cave: !!cave,
    aimFrom: camPos, aimDir: cursorDir(true), shipPos: P.pos, shipQ: ship.group.quaternion, shipR: SHIP_R, threat: worldThreat(), strike: harm.strike, shipPoint: harm.shipPoint, reward, walkPos: walk.pos, rover: !!walk.rover,
    ...(rc ? { drone: true, aimDir: V(0, 0, -1).applyQuaternion(cam.quaternion) } : {}), fired: () => ledger.shot(), shipGun: weaponsReady() && !!keys.Space && !gaze, handGun: handShot,
    people: [...(multi.host && multi.live ? crewOut() || [] : []), ...rcTargets()], hit: (a, dir, kind, h, id, by) => { if (id === 'rc') rcHurt(a); else if (kind === 'drone') battle.ouch(id.slice(3), a, dir, kind, by); else if (kind !== 'ship' && id !== 'me') battle.ouch(id, a, dir, kind, by); else playerHit(a, dir, kind, h, by); }, say, toast }); handShot = null; battle.step(performance.now()); postsHud(near0);
}
// What one brings down gives something back: its cell charges the suit and the jets, its plates patch it.
const GAIN = { mite: .05, hover: .16, lancer: .22, crab: .5, turret: .4 }, prize = document.createElement('div'); prize.id = 'prize'; prize.setAttribute('role', 'status'); $('#hud').append(prize); let downed = 0, downT = -1e9;
const ledger = new Ledger((() => { try { return localStorage; } catch { return null; } })());
const tally = new Tally((() => { try { return localStorage; } catch { return null; } })());
// The count in the pause menu: a picture for every kind, the best row, all of them.
let tallySeen = -1;
function drawTally() { const e = $('#downed'), n = tallySeen = tally.all; e.hidden = !n; if (!n) return; e.innerHTML = `<b class="sum" title="All enemies downed">${FACE.hover}<span>${n}</span></b>` + KINDS.filter(([k]) => tally.n[k]).map(([k, name]) => `<span title="${name}">${FACE[k]}<i>${tally.n[k] || 0}</i></span>`).join(''); }
function reward(kind, name) { const g = GAIN[kind] ?? .3, s = suitOf(), t = performance.now(); downed = t - downT < 9000 ? downed + 1 : 1; downT = t; const count = tally.add(kind, downed); ledger.kill(kind); if (play.story) play.world.happen({ k: 'kill', kind }); multi.send('tally', { n: tally.all });
  s.power = Math.min(1, s.power + g); s.heal = Math.max(s.heal || 0, Math.min(40, (s.heal || 0) + g * 50)); if (walk.pack) { walk.pack.charge = Math.min(1, walk.pack.charge + g * 2); if (walk.pack.charge >= .25) walk.pack.locked = false; }
  const e = document.createElement('div'); e.innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/></svg><b></b>${downed > 1 ? `<em>×${downed}</em>` : ''}<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="#ffc766"><path d="M13.500 2L5 13.500h5.500L9.500 22 19 9.500h-6z"/></svg><i>+${Math.round(g * 100)}</i>`; e.querySelector('svg').outerHTML = FACE[kind] || FACE.hover; e.querySelector('b').textContent = name + (count > 1 ? ' ' + count : ''); prize.append(e); while (prize.children.length > 3) prize.firstChild.remove(); setTimeout(() => e.remove(), 2600); }
// ---------- the suit (suit.js): air, power, health, and the place around it
const visor = new SuitHud($('#hud')), suitOf = () => st.suitNow ||= newSuit(st.suit);
let around = null;
const cityOf = b => (b.P?.seed ?? 7) | 0;
function lookAround(b) { const u = upAt(b, walk.pos), s = u.dot(b.sunDir), hh = Math.max(0, walk.pos.distanceTo(b.pos) - b.R), a = b.atm, press = a ? a.press * Math.exp(-hh / a.H) : 0;
  return surroundings({ type: b.type, press, temp: (b.T ?? 0) + (s > 0 ? s * 14 : s * 22) * (a ? 1 : 5), seed: cityOf(b), sea: !!b.P?.sea, wx, sun: Math.max(0, s), t: st.earthT % 1e5 }); }
// What one lacks closes in from the edge of the view, each in its own way:
// health beats red, air narrows with the breath, hunger sways in amber.
const lack = document.createElement('div'); lack.id = 'lack'; lack.setAttribute('aria-hidden', 'true'); lack.innerHTML = '<i class="food"></i><i class="air"></i><i class="hp"></i>'; document.body.append(lack);
const lackOf = { hp: [lack.querySelector('.hp'), 65], o2: [lack.querySelector('.air'), .35], food: [lack.querySelector('.food'), .3] };
const vitals = new Vitals();
function drawLack() { const s = suitOf(), on = mode === 'flight' && !dead && !warp && !paused; { const t = performance.now(); playVitals(vitals.step(Math.min(.5, (t - (vitals.at ?? t)) / 1000), { hp: bots.suit.hp, o2: s.o2, food: s.food, power: s.power }, on), audio, say); vitals.at = t; } for (const [k, v] of [['hp', bots.suit.hp], ['o2', s.o2], ['food', s.food]]) { const [e, from] = lackOf[k], w = on ? Math.max(0, Math.min(1, 1 - v / from)) : 0, t = w > .01 ? (.45 + .55 * Math.min(1, w * 1.3)).toFixed(2) : '0'; if (e.dataset.k === t) continue; e.dataset.k = t; e.style.setProperty('--k', t); e.classList.toggle('on', t !== '0'); e.classList.toggle('bad', w > .6); } }
function suitStep(dt) {
  const s = suitOf(), out = !home && P.state === 'walk' && !inside && nb, eva = home ? home.view === 'eva' && home.kind === 'space' : evaOn() && !inLock(inside.p); if (dead || warp) return;
  around = out ? lookAround(nb) : eva ? surroundings({ type: '', press: 0, temp: 21 }) : null;
  const d = stepSuit(s, dt, { aboard: !out && !eva, rover: out && !!walk.rover, breathable: !!around?.breathable, temp: around?.temp, radiation: around?.radiation, lamp: !!walk.torch, fight: out && bots.inFight() }, bots.suit.hp);
  st.suit = { o2: s.o2, power: s.power, rover: s.rover, food: s.food, kit: s.kit, gen: s.gen, ration: s.ration };
  if (d > 0) bots.suit.hp = Math.min(100, bots.suit.hp + d);
  if (d < 0) pain(!out && !eva && s.food <= 0 ? 'Hunger' : s.o2 <= 0 ? 'No air left' : s.power <= 0 ? 'Suit without power' : around?.radiation > 60 ? 'Radiation' : around?.temp > 45 ? 'Heat' : around?.temp < -10 ? 'Cold' : 'Suit failure', -d);
  if (d < 0 && (bots.suit.hp += d) <= 0) { bots.suit.hp = 25; if (home) { s.o2 = Math.max(s.o2, .5); s.power = Math.max(s.power, .5); s.food = Math.max(s.food ?? 1, .3); if (home.view === 'eva') home.see('walk'); toast('Brought back inside'); } else if (cave || walk.diving) { s.o2 = Math.max(s.o2, .1); s.power = Math.max(s.power, .1); } else { carried(); toBed(); } }
  if (s.power <= 0 && walk.torch) { walk.torch = false; toast('Batteries empty'); }
  for (const [k, w] of [['o2', 'Oxygen low'], ['power', 'Suit power low'], ['food', 'Hungry']]) { const low = s[k] < .2; if (low && !s['said' + k]) { say(w); audio.tone(620, .18, .06, 'square', 480); } if (low || s[k] > .5) s['said' + k] = low; }
}
// The others of the crew, in ship metres aboard or in the turning frame of the ground.
const others = k => !multi.on ? [] : [...multi.peers.entries()].filter(([, p]) => p.now?.k === k && (k === 'in' || p.now.b === nb?.name)).map(([id, p]) => ({ id, name: p.name, p: { x: p.now.p[0], y: p.now.p[1], z: p.now.p[2] }, sit: !!(p.now.f & FLAG.sit), gun: !!(p.now.f & FLAG.gun), still: !!(p.now.f & (FLAG.ride | FLAG.seat | FLAG.rover)) }));
const seatTaken = s => !!inSeat(s, others('in'));
// Nobody inside anybody else: one steps aside where there is room.
function keepApart(dt) {
  const I = inside, me = multi.me.id, host = multi.net?.host, k = Math.min(1, dt * 8); if (!multi.on || dead || warp) return;
  if (I) { if (I.buck || I.ride) return; const L = others('in');
    if (I.sit && !I.sit.seat.lie) { const o = inSeat(I.sit.seat, L); if (o && yields(me, o.id, host)) { standUp(I); toast(`${o.name} sits here`); } return; }
    if (I.gun != null) { const o = atGun(I.gun, L, roomAt); if (o && yields(me, o.id, host)) { recall(); toast(`${o.name} sits here`); } return; }
    const d = apart(I.p, L.filter(o => !o.still && !o.sit && !o.gun), I.free ? null : V(0, 1, 0).applyQuaternion(I.body), me); if (!d) return;
    const q = I.p.clone().addScaledVector(d, k); if (I.eva || clearance(q.x, q.y, q.z, 1, ship.interior.solids) < Math.min(-.3, clearance(I.p.x, I.p.y, I.p.z, 1, ship.interior.solids) + .02)) I.p.copy(q); return; }
  if (P.state !== 'walk' || !nb?.terrain || walk.rover || elev.ride) return;
  const L = others('walk').filter(o => !o.still); if (!L.length) return; const up = upAt(nb, walk.pos), qi = nb.spinQ.clone().invert(), feet = walk.pos.clone().sub(nb.pos).addScaledVector(up, -1.75).applyQuaternion(qi), d = apart(feet, L, up.clone().applyQuaternion(qi), me);
  if (d) walk.pos.addScaledVector(V(d.x, d.y, d.z).applyQuaternion(nb.spinQ), k);
}
function shipMap() {
  const mates = []; if (multi.on) for (const p of multi.peers.values()) if (p.now?.k === 'in') mates.push({ name: p.name, p: { x: p.now.p[0], y: p.now.p[1], z: p.now.p[2] } });
  return { me: inside.p, mates, hurt: [...harm.bad].map(id => ({ id, state: harm.state(id) })), foe: foeNear };
}
// ---------- where everybody and everything is (ground-map.js): small at the left on foot, large with M
const areaMap = new GroundMap(document.body); let areaBig = false;
const canArea = () => (P.state === 'walk' || P.state === 'landed') && !!nb?.terrain && !cave;
function bigArea(v = !areaBig) { areaBig = v && canArea(); audio.tone(areaBig ? 520 : 390, .08, .035, 'triangle', areaBig ? 780 : 260); }
function areaStep() {
  const foot = P.state === 'walk' && !inside; if (areaBig && !canArea()) areaBig = false;
  const on = canArea() && mode === 'flight' && !paused && !dead && !warp && helpHidden() && (areaBig || foot && !body.classList.contains('nohud')); if (on !== areaMap.on) areaMap.toggle(on); if (!on) return; areaMap.size(areaBig);
  const b = nb, qi = b.terrain.qi, own = p => p.clone().sub(b.pos).applyQuaternion(qi), at = own(foot ? walk.pos : P.pos), pins = [];
  pins.push({ id: 'ship', kind: 'ship', p: own(P.pos) });
  if (walk.parked && !walk.rover) { const p = readPose(walk.parked, b)?.pos; if (p) pins.push({ id: 'rover', kind: 'rover', p: own(p) }); }
  for (const o of others('walk')) pins.push({ id: 'p' + o.id, kind: 'person', name: o.name, p: V(o.p.x, o.p.y, o.p.z) });
  for (const m of bots.bots) { const p = m.dom === 'g' ? m.b === b && m.p : m.o; if (p && m.alive) pins.push({ id: 'f' + m.id, foe: true, kind: 'foe', p }); }
  for (const e of bots.field.list) if (!e.dead && !e.space && e.body === b && !bots.bots.some(m => m.post === e)) pins.push({ id: 'o' + e.id, foe: true, kind: 'foe', p: e.p });
  const F = areaMap.F; let turn = 0; if (F) { const d = (foot ? cam.getWorldDirection(V()) : V(0, 0, -1).applyQuaternion(P.q)).applyQuaternion(qi); turn = Math.atan2(d.dot(F.e), d.dot(F.n)); }
  pins.push({ id: 'me', kind: 'me', p: at, turn });
  areaMap.step({ body: { name: b.name, R: b.R, sea: !!b.P.sea, lava: !!b.lava, pal: b.pal?.length ? b.pal : [V(.2, .2, .2), V(.5, .5, .5)], water: b.water || V(.05, .15, .3) }, height: (x, y, z) => b.terrain.hf(x, y, z, 2), at, pins });
}
const cabinAir = surroundings({ type: 'terran', press: 1, temp: 21 }); Object.assign(cabinAir, { wind: 0, humidity: .4, radiation: 0 });
function drawVisor() {
  const H = home && !home.helm && home.view !== 'orbit' && !home.open ? home : null, body = home ? H : P.state === 'walk' && !inside || inside && !inside.survey && inside.gun == null, walking = !home && P.state === 'walk' && !inside && nb, s = suitOf(); let wind = 0;
  if (walking && around) { const u = upAt(nb, walk.pos), f = V(0, 0, -1).applyQuaternion(cam.quaternion), n = V(0, 1, 0).addScaledVector(u, -u.y), e = n.clone().cross(u); wind = around.windTo - Math.atan2(f.dot(e), f.dot(n)); }
  visor.draw({ on: !!body && !dead && mode === 'flight', suit: s, hp: bots.suit.hp, jet: (H ? H.me.pack : walk.pack)?.charge ?? 1, locked: !!(H ? H.me.pack : walk.pack)?.locked, rover: walking && !!walk.rover, seat: !!inside?.buck, env: phone ? null : H ? H.view === 'eva' ? around : cabinAir : around || (inside && !inside.eva ? cabinAir : null), g: H ? (H.felt?.length() || 0) / 9.80665 : walking ? nb.g / 9.80665 : inside?.eva ? 0 : (inside?.g || 0) / 9.80665, wind,
    down: H ? { v: (H.felt?.length() > .15 ? H.felt.clone().normalize() : V(0, -1, 0)).applyQuaternion(H.pic.cam.quaternion.clone().invert()), by: { world: H.kind === 'ground', engine: false } } : inside && !inside.eva && inside.pull && inside.look ? { v: (inside.g > 0 ? inside.pull.clone().normalize() : V(0, -1, 0)).applyQuaternion(inside.look.clone().invert()), by: inside.by } : null,
    map: inside && !home && !inside.buck && !phone ? shipMap() : null,
    ways: walking && !cave ? props.guide(walk.pos, cam.getWorldDirection(V()), upAt(nb, walk.pos), P.pos, nb.caves?.nearest(walk.pos.clone().sub(nb.pos).applyQuaternion(nb.terrain.qi))).map(way).join('') + threatMark(nb) : '' });
}
const heldKit = () => { const H = ship.interior.hands; return H?.held?.obj.userData.what === 'first-aid kit' ? H.held.obj.userData : null; };
function healUp() { const k = heldKit(); if (!k) return false; if (!useKit(suitOf(), k, performance.now() / 1000, bots.suit.hp)) return false; toast('Patching up'); audio.tone(420, .5, .08, 'sine', 840); return true; }
// ---------- eating and drinking (food.js): what one holds, or something ripe in the gardens
let pickAt = 0; const heldFood = () => { const o = ship.interior.hands?.held; return o && EDIBLE[o.obj.userData.what] ? o : null; };
const ripe = () => !!inside && !inside.ride && !inside.eva && GARDENS.has(inside.room?.id) && suitOf().food < .97;
function eat() { const o = heldFood(), s = suitOf(), now = performance.now() / 1000; if (!o) return false; const what = o.obj.userData.what, r = consume(s, o.obj.userData, now); if (!r) { toast('Empty · it fills up again'); return true; }
  if (r === 'eaten') { ship.interior.hands.drop(); ship.interior.loose.eat(o, EDIBLE[what].gone); audio.tone(190, .09, .07, 'triangle', 120); setTimeout(() => audio.tone(170, .09, .06, 'triangle', 110), 190); } else audio.tone(300, .35, .05, 'sine', 520); return true; }
function pickRipe() { if (!ripe()) return false; const now = performance.now(); if (now < pickAt) { toast('Nothing ripe here just now'); return true; } pickAt = now + PICK.wait * 1000; const s = suitOf(); s.food = Math.min(1, s.food + PICK.fill); audio.tone(420, .07, .05, 'triangle', 260); setTimeout(() => audio.tone(180, .09, .06, 'triangle', 115), 220); toast('Fresh from the plant'); return true; }
// How dangerous it is here, 0..4 (combat/threat.js).
const worldThreat = () => nb?.name && posts.of(st.seed, nb).free && alt < 1e6 ? 0 : nb?.name && (P.state === 'landed' || P.state === 'walk' || alt < 1e6) ? threatOf(st.seed, nb.name) : OPEN_SPACE;
// How dangerous a world is, and what still stands on it: a hill for every outpost, hollow once it is gone; a wreath when all are.
const postMark = b => { const l = outpostsOf(st.seed, b), q = posts.of(st.seed, b); return !l.length ? '' : q.free ? `<span class="freed" role="img" aria-label="Liberated" title="Liberated">${SIGN.free}</span>` : `<span class="posts" role="img" aria-label="${q.left} of ${q.all} outposts" title="${q.left} of ${q.all} outposts">${l.map(e => `<svg viewBox="0 0 12 12" class="${posts.dead(e.id) ? 'gone' : ''}" aria-hidden="true">${e.space ? '<circle cx="6" cy="6" r="4.200"/><path d="M6 0v12M0 6h12"/>' : '<path d="M1 11h10L8.500 6 7.500 1.500h-3L3.500 6z"/>'}</svg>`).join('')}</span>`; };
const threatMark = b => HOST.on && b?.terrain ? (posts.of(st.seed, b).free ? '' : threatIcon(threatOf(st.seed, b.name))) + postMark(b) : '';
// ---------- the outposts of the Cinder Choir: what falls, what is free then, and how one gets there
const posts = new Posts(), diary = new Diary(), diaryView = new DiaryView(document.body, diary, t => date(st.epoch + t * 1000));
const note = (k, b) => { const e = diary.add({ k, b, s: sys?.name || '', at: st.earthT || 0, p: galPos().toArray().map(v => Math.round(v * 100) / 100), g: cur.id }); return e; };
function postFell(e) { postGone(e.id); if (multi.on) multi.send('post', { id: e.id }); }
function postGone(id) {
  if (!posts.fall(id, st.earthT)) return; if (!multi.guest) play.world.happen({ k: 'post' }); const name = id.replace(/#\d$/, ''), b = bodies.find(q => q.name === name); ledger.run.outposts++; note('post', name); sheetKey = null;
  const q = b && posts.of(st.seed, b); if (q?.free) { ledger.run.freed++; note('free', name); setTimeout(() => { banner(`${name} is free`, 'No outpost of the Cinder Choir is left here. Nothing will attack any more.'); say(`${name} is liberated.`); [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => audio.tone(f, .5, .09, 'triangle', f), i * 150)); }, 4200); }
  else { toast(q ? `Outpost destroyed · ${q.left} left on ${name}` : 'Outpost destroyed'); say('Outpost destroyed.'); } persist();
}
// Marks on the view: where they are, also behind the horizon (dim). A click: fly there.
const postEls = [], postBox = document.createElement('div'); postBox.id = 'postmarks'; document.body.append(postBox);
const POST_LAND = 2850; // m: out of its sight, within reach of a drone
function goPost(e) {
  if (!helm() || P.state !== 'fly' || inside) return; if (e.space) { choose({ b: e.place }); return; } const b = e.body, u = e.p.clone().normalize(), x = V().crossVectors(u, Math.abs(u.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), y = V().crossVectors(u, x); let best = null, bs = 1e9;
  // The flattest dry spot some way off, out of reach of its turrets.
  for (let k = 0; k < 24; k++) { const a = k * .2618, r = (POST_LAND + k % 3 * 160) / b.R, d = u.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).normalize(), h = b.terrain.hf(d.x, d.y, d.z, 2); if (b.P.sea && h < 3) continue; let s = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = d.clone().addScaledVector(x, i * 25 / b.R).addScaledVector(y, j * 25 / b.R).normalize(); s = Math.max(s, Math.abs(b.terrain.hf(q.x, q.y, q.z, 2) - h)); } if (s < bs) { bs = s; best = d; } }
  if (!best) return; if (multi.guest) multi.order('site', [b.name, best.toArray()]); else DO.site(b.name, best.toArray()); toast('Landing site 3 km from the outpost · L lands there'); audio.chime(2);
}
function postsHud(b) {
  const l = b && !rc && !scope.on && !paused && mode === 'flight' && !dead ? bots.field.list : [], F0 = bots.field.list; props.clrs = F0.filter(e => !e.space).map(e => ({ d: (e.up ||= e.p.clone().normalize()), r: 100 })); props.posts = bots.field.collide;
  if (target?.kind === 'post' && (!F0.includes(target.post) || target.post.dead)) { target = bodies.includes(target.home) ? target.home : sys.main; glide = false; AP = null; }
  while (postEls.length < l.length) { const e = document.createElement('button'), i = postEls.length; e.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"></svg><b></b>'; e.onmousedown = ev => { ev.stopPropagation(); ev.preventDefault(); }; e.onclick = ev => { ev.stopPropagation(); e.blur(); if (e.post) goPost(e.post); }; postBox.append(e); postEls.push(e); }
  const foot = P.state === 'walk' || P.state === 'landed'; postEls.forEach((el, i) => {
    const e = l[i]; let s = null; if (e && !e.dead && e.d > (e.space ? 4e3 : 700) && !(foot && e.d > 60e3) && (!inside || inside.buck)) { const w = bots.field.world(e, V()); if (!e.space) w.addScaledVector(V().copy(w).sub(b.pos).normalize(), 60); s = project(w.clone().sub(camPos)); if (s.ok) { const o = camPos.clone().sub(b.pos), r = w.clone().sub(b.pos).sub(o), L = r.length(), t = Math.max(0, Math.min(1, -o.dot(r) / (L * L))); s.hid = o.addScaledVector(r, t).length() < b.R * .9995 - 50; } }
    if (!s?.ok) { if (el.className !== 'off') el.className = 'off'; return; } el.post = e; const c = (e.space ? 'space' : 'ground') + (s.hid ? ' hid' : ''); if (el.className !== c) { el.className = c; el.firstChild.innerHTML = e.space ? '<circle cx="12" cy="12" r="7.500"/><path d="M12 1v22M1 12h22"/>' : '<path d="M3 20h18l-4-8-2-8H9L7 12z"/>'; el.setAttribute('aria-label', e.name); }
    el.style.transform = `translate(${s.x | 0}px,${s.y | 0}px)`; const t = dist(Math.max(0, e.d - e.R)); if (el.lastChild.textContent !== t) el.lastChild.textContent = t; });
}
// What took one's health lately, so that being carried home is never a riddle.
let pains = [];
function pain(what, a) { const t = clock.value, l = pains.at(-1); if (l && l.what === what && t - l.t < 3) { l.a += a; l.t = t; } else pains.push({ what, a, t }); if (pains.length > 12) pains.shift(); }
// Large and for a while: what it was, with its picture; below, what else had a part.
const fate = document.createElement('div'); fate.id = 'fate'; fate.setAttribute('role', 'alert'); document.body.append(fate); let fateT = 0;
const FATES = [['No air', AIRGEN, '#8fd3ff'], ['Burnt', icon('flame'), '#ff9a4c'], ['Hunger', '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 3v18M17 3c-2 2-2.500 5-2.500 9H17zM17 12v9"/></svg>', '#ffc766'], ['Fell', icon('down'), '#ffd0b0'], ['Radiation', icon('sun'), '#e6ff7a'], ['Heat', icon('sun'), '#ff8a4c'], ['Cold', icon('snow'), '#bfe9ff']];
function showFate(l, rest) { const what = l[0] || 'Suit failure', foe = KINDS.find(k => what.endsWith(k[1].toLowerCase())), f = FATES.find(q => what.startsWith(q[0])); fate.innerHTML = `<div>${foe ? FACE[foe[0]] : f?.[1] || icon('skull')}</div><h1></h1><p class="also"></p><p></p>`; fate.style.setProperty('--c', foe ? '#ff7a6a' : f?.[2] || '#ff8a6a');
  fate.querySelector('h1').textContent = what; fate.querySelector('.also').textContent = l[1] ? '+ ' + l[1] : ''; fate.lastChild.textContent = rest; fate.classList.remove('on'); void fate.offsetWidth; fate.classList.add('on'); clearTimeout(fateT); fateT = setTimeout(() => fate.classList.remove('on'), 7500); }
function carried() { if (P.state === 'walk' && !inside && !cave && nb?.terrain) play.fell(nb, walk.pos.clone().sub(nb.pos).applyQuaternion(nb.terrain.qi).setLength(nb.R + nb.terrain.height(upAt(nb, walk.pos)))); const n = ledger.near(), rest = `Heavily injured · ${play.story ? 'Wren brought you home' : 'the crew saved you'} · near-death ${n}`; const sum = {}; for (const p of pains) if (clock.value - p.t < 40) sum[p.what] = (sum[p.what] || 0) + p.a; const l = Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 2); pains = [];
  trace.tell({ k: 'down', by: l.map(([w, a]) => w + ' ' + Math.round(a)) }); showFate(l.map(e => e[0]), rest); say(`Heavily injured: ${l[0]?.[0] || 'suit failure'}.`); }
// ---- the end of the ship, and of a voyage
let shipPains = [], spentWas = null, runT = 0; const shipHit = (by, a) => { const t = clock.value; shipPains = shipPains.filter(q => t - q.t < 90); shipPains.push({ by, a, t }); };
const crewRuns = () => [{ name: multi.me?.name || 'You', me: true, run: ledger.run }, ...(multi.on ? [...multi.peers.values()].filter(p => p.run).map(p => ({ name: p.name, run: p.run })) : [])];
const endScreen = new EndScreen(document.body, { dist, joule: x => si(x, 'J'), closed() { const back = respawn; respawn = null; back?.(); ledger.reset(); tally.clear(); shipPains = []; toBed(); saveNow(); } }); let respawn = null;
function theEnd(why, more, by) { fate.classList.remove('on'); areaBig = false; endScreen.show({ why, more, by, people: crewRuns() }); trace.tell({ k: 'lost', why, by: by.map(b => b[0]) }); }
function ledgerStep(dt) {
  ledger.open(st.seed); endScreen.step(); const spent = st.spent || 0, used = spentWas === null || spent < spentWas ? 0 : spent - spentWas; spentWas = spent; if (paused || dead || warp || mode === 'title' || endScreen.open) return;
  ledger.step(dt, { ship: P.state === 'fly' || P.state === 'descend' ? P.w * dt : 0, foot: P.state === 'walk' && !inside ? walk.velocity.length() * dt : 0, energy: used }, clock.value);
  if (multi.on && (runT -= dt) < 0) { runT = 4; const r = ledger.news(); if (r) multi.send('run', r); }
}
// In the medical bay, on the back: the lids open slowly.
const lids = document.createElement('div'); lids.id = 'lids'; lids.setAttribute('aria-hidden', 'true'); document.body.append(lids);
function toBed() {
  if (inside?.eva) { inside.p.copy(LOCK.mid); inside.v.set(0, 0, 0); lock.reset(); evaEnd(inside); } goInside('bed'); const I = inside; if (!I) return; I.buck = false; I.ride = null; I.gun = null;
  const free = ship.interior.beds.filter(b => !others('in').some(o => Math.hypot(o.p.x - b.at.x, o.p.y - b.at.y, o.p.z - b.at.z) < 1.2)), b = free[Math.random() * free.length | 0] || ship.interior.beds[0]; if (!b) return;
  lieDown(I, b); lids.classList.remove('on'); if (rc) rcClose('home'); void lids.offsetWidth; lids.classList.add('on'); toast('Medical bay · U gets up');
}
// So many times what a raider's shot says it costs is what the hull stands.
const SHIP_TOUGH = 8;
const SUIT_HIT = 1.3; // a hit on somebody in a suit; the rover keeps half of it away
function playerHit(a, dir, kind, h, by) {
  if (dead || warp) return;
  // Away from the ship one hears and sees it from there; it is hurt but never lost while it stands.
  if (kind === 'ship' && P.state === 'walk') { harm.hit(a / SHIP_TOUGH * 2, h); return; }
  flashC.set(1, .25, .15); flash = Math.max(flash, Math.min(.12, .03 + a * .015)); shake = Math.max(shake, Math.min(.8, a * .08)); audio.boom(Math.min(.45, .08 + a * .02), 260);
  if (kind === 'ship') { if (P.inv > 0) return; shipHit(by || 'Raider', a); harm.hit(a / SHIP_TOUGH * 2, h); P.hull -= a / SHIP_TOUGH; P.hitT = performance.now(); if (P.state === 'landed') P.hull = Math.max(20, P.hull); if (P.hull <= 0) die('shot'); return; }
  suitOf().hurt = 0; a *= kind === 'rover' ? .8 : SUIT_HIT;
  pain((by === 'Mite' ? 'Blown up by a ' : 'Shot by a ') + (by || 'drone').toLowerCase(), a);
  if (bots.hurtSuit(a)) {
    bots.suit.hp = 100;
    if (cave || walk.diving) { bots.suit.hp = 8; return; }
    carried(); toBed();
  }
}
function setAnchor(s) {
  site = null; laser.clear(); bots.clear(); const old = anchor; if (old && old.id !== s.id) keepTarget(old); for (const b of bodies) dematerialize(b); if (props.body) props.setup(null); nb = null;
  if (old) P.pos.set(P.pos.x + (old.x - s.x) * LY, P.pos.y + (old.y - s.y) * LY, P.pos.z + (old.z - s.z) * LY);
  const wasTarget = target && target.star && target.star.id === s.id, wantBody = wasTarget && target.body;
  anchor = s; sys = buildSystem(s); bodies = sys.bodies;
  for(const b of bodies) if(b.P) {
    const key=[cur.id,s.id,b.P.seed,b.name].join('|');
    b.changes=st.landscapes[key] || {cuts:[],objects:{}};
    b.recordChanges=()=>{st.landscapes[key]=b.changes;};
  }
  if (!target || wasTarget || !target.star) target = wasTarget || !target ? sys.main : target; if (target && !target.star && !bodies.includes(target)) target = sys.main;
  if (wantBody) target = bodies.find(b => b.name === wantBody) || sys.main;
  { const rn = P.ref?.name; initMotion(); for (const s0 of st.splits?.[splitKey()] || []) { const b = bodies.find(q => q.name === s0.name); const tr = performance.now(); if (b) { if (s0.v === 2) breakApart(b, s0.t, false, s0.blast && { c: V().fromArray(s0.blast.c), r: s0.blast.r, E: s0.blast.E }); else breakBody(b, V().fromArray(s0.n), s0.off, s0.t, false, s0.speed ?? null, s0.rubble ?? b.R < 260); } perf?.event('replay', { body: s0.name, ms: Math.round(performance.now() - tr) }); } motionStep(true); P.ref = rn ? bodies.find(b => b.name === rn) || null : null; if (tracking && !tracking.star && !bodies.includes(tracking)) tracking = null; }
  hover = null; buildMarkers(); $('#place h2').textContent = sys.name; $('#place p').textContent = `${starClass(s)}, ${bodies.length - 1} known bodies, ${cur.name}`; audio.chord(s.k === 'star' ? ['star', 'binary', 'nebula'][s.seed % 3] : s.k);
}
// ---- the story begins on a living world of the first system that the Choir has an outpost on: the ship stands some
// way from it, in the morning. A few seeds are tried until there is such a world.
function beginStory(mode = 'story') {
  let b = null; for (let i = 0; i < 60 && !b; i++) { st.seed = (Math.random() * 1e9) | 0; setWay(st.gen); uni = new Universe(st.seed); stars.uni = uni; setGalaxy(uni.home); b = storyWorld(); }
  gmap.setUniverse(uni); newMode = mode; homeFirst = mode === 'sandbox'; begin(true, b && { mark: stars.marks[0], body: b.name, name: b.name, label: b.label, how: mode === 'sandbox' ? 'far' : 'landed', still: mode === 'sandbox', story: mode === 'story' });
}
// Peaceful but for the outposts: threat 1 or 2.
const storyWorld = () => buildSystem(stars.marks[0]).bodies.find(b => ['terran', 'mesa', 'fungal', 'exotic'].includes(b.type) && b.R > 1e6 && [1, 2].includes(threatOf(st.seed, b.name)) && outpostsOf(st.seed, b)[0]?.space === false) || null;
// Where the ship stands then (frame of the world): dry and even, four to six km from the outpost.
const STORY_AWAY = [4000, 4700, 5400, 6200];
function storySite(b) {
  const e = outpostsOf(st.seed, b).find(e => !e.space), hf = makeHeight(b.P), wet = !!b.P.sea && !b.frozen, s = e && siteOf(e, hf, b.R, wet); if (!s) return dryGround(b, P.pos.clone().sub(b.pos).normalize());
  const u = V(...s.dir), x = V().crossVectors(u, Math.abs(u.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(), y = V().crossVectors(u, x); let best = u, bs = 1e9;
  for (let k = 0; k < 96; k++) { const a = k * .7, r = STORY_AWAY[k & 3] / b.R, d = u.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r).normalize(), h = hf(d.x, d.y, d.z); if (wet && h < 6) continue; let q = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const m of [22, 60]) { const g = d.clone().addScaledVector(x, i * m / b.R).addScaledVector(y, j * m / b.R).normalize(); q = Math.max(q, Math.abs(hf(g.x, g.y, g.z) - h) / (m > 30 ? 2.5 : 1)); } if (q < bs) { bs = q; best = d; } }
  // The clock goes on to the morning there.
  const day = TAU / Math.max(1e-9, Math.abs(b.spinW || 0)); if (day < 4e7) for (let i = 0, t0 = st.earthT; i < 96; i++) { const t = t0 + day * i / 96, h = best.clone().applyQuaternion(spunAt(b, t)).dot(b.sunDir), h2 = best.clone().applyQuaternion(spunAt(b, t + day / 200)).dot(b.sunDir); if (h > .3 && h < .62 && h2 > h) { st.earthT = t; break; } }
  return best;
}
// Down on the world picked under "Start from", before the picture opens.
async function settle(dest) {
  const b = target, db = dest.story ? storySite(b) : dryGround(b, P.pos.clone().sub(b.pos).normalize()), u = db.clone().applyQuaternion(b.spinQ);
  P.pos.copy(b.pos).addScaledVector(u, b.R + Math.max(0, b.terrain.raw(u)) + 2500); P.w = 0; P.ref = b;
  for (let i = 0; i < 400; i++) { simulate(.0001); if (nb === b && b.terrain.ready) break; await new Promise(r => setTimeout(r, 20)); }
  if (nb !== b) return; devLand(db); if (dest.how === 'walk') stepOut();
}
function enterSystem(saved) { const G = uni.byId(saved.g); if (G !== cur || !anchor) { anchor = null; setGalaxy(G); } const sid = saved.star.id.split('|').pop(), m = stars.marks.find(m => m.id.split('|').pop() === sid); setAnchor(m || { ...saved.star, G: cur }); }
function spawn(saved, dest) { if (saved) play.load(st.game, multi.guest); else play.start(newMode); newMode = 'free'; harm.load(saved?.wounds); bays.load(saved?.bays); rack.load(saved?.rack); posts.load(saved?.posts); diary.load(saved?.diary); tubeAt.missile = tubeAt.splitter = 0; const setOrigin = () => { if (!st.origin) { const u = uniPos(); st.origin = [u.x, u.y, u.z]; } };
  target = null; anchor = null; P.landing=null;
  if (saved) { enterSystem(saved); P.pos.fromArray(saved.pos); P.q.fromArray(saved.q); target = sys.main;
    // An older save knows only the place in the system: the planet is found where the clock of that save has it.
    saved.near ||= tellPlace(bodies.find(b => b.name === saved.ref), P.pos, P.q, V().fromArray(saved.D?.length === 3 ? saved.D : [0, 0, -1])); P.ref = takePlace(saved.near, bodies, P);
    // Load terrain around the current location of the saved site, even when
    // the orbit has advanced between saving the world clock and the pose.
    const pose=saved.state==='walk'?saved.excursion:saved.landing;
    const host=pose && bodies.find(b=>b.name===pose.body);
    if(validLanding(pose,host,LEGS)){
      P.landing=pose;
      placeAnchoredShip(host,P);
      P.landing=null;
      P.ref=host;
    }
    else if (studio() && !multi.guest && !pose && pullAt(P.pos) > .02) openSpace(P.ref);
  }
  else if (dest) {
    setAnchor(stars.marks.find(m => m.id === dest.mark.id) || stars.marks[0]);
    const b = bodies.find(b => b.name === dest.body) || sys.main, lit = b.sunDir?.lengthSq() > .5;
    const n = lit ? b.sunDir.clone().applyAxisAngle(V(0, 1, 0), .9) : V(.35, .25, 1); if (lit) n.y += .2; n.normalize();
    const k = { asteroid: 4, blackhole: 22, quasar: 26, pulsar: 40, nebula: 60, binary: 14, star: 7, gas: 3.4 }[dest.kind] || 2.7;
    P.pos.copy(b.pos).addScaledVector(n, b.R * k); m4.lookAt(P.pos, b.pos, V(0, 1, 0)); P.q.setFromRotationMatrix(m4); target = b; P.ref = b; if (dest.still) openSpace(b); // a station begins at rest, far from every world
  }
  else { setAnchor(stars.marks[0]); const b = bodies.find(b => b.type === 'terran' && !b.moon), n = b.sunDir.clone().applyAxisAngle(V(0, 1, 0), .95); n.y = .22; n.normalize(); P.pos.copy(b.pos).addScaledVector(n, b.R * 2.7); m4.lookAt(P.pos, b.pos, V(0, 1, 0)); P.q.setFromRotationMatrix(m4); target = b; P.ref = b; }
  F.set(0, 0, -1).applyQuaternion(P.q); head = null; lockCourse(); trip = null; picked = false; hold = null; EN.last = 0; EN.skip = true; setTimeout(setOrigin); P.w = 0; P.thr = dest?.still && !saved ? 0 : .3; P.drift.set(0, 0, 0); P.hull = 100; P.state = 'fly'; P.inv = 3; galPos(); stars.update(gal, 0, px()); sky.bakeNow(stars, gal); envMap(); trails.reset();
}
const px = () => post.scale * renderer.getPixelRatio() * innerHeight / 900;
// The surroundings as the ship's metal reflects them. One generator for good: a
// new one every time would build its shaders anew, which takes seconds.
const envGen = new THREE.PMREMGenerator(renderer);
function envMap() { const t = envGen.fromCubemap(sky.rts[sky.cur].texture, scene.userData.pm || null); scene.userData.pm = t; scene.environment = t.texture; scene.environmentIntensity = 2; }
// Behind the title already: the browser builds these shaders beside the game, and they are there when it starts.
function warmEnv() { const g = envGen, was = renderer.getRenderTarget(); try { g._setSize(sky.rts[sky.cur].width); renderer.setRenderTarget(g._getSourceTarget(), 0); g._renderCube = (t, l, m) => g._compileMaterial(m); g.compileCubemapShader(); g._applyPMREM(scene.userData.pm ||= g._allocateTarget()); } catch (e) { console.warn(e); } finally { delete g._renderCube; renderer.setRenderTarget(was); } }
function setMode(m) { keys.roverTap=keys.roverFire=false; $('#atlas').hidden=true; cancelFreeLook(); mode = m; body.classList.toggle('flying', m === 'flight'); body.classList.toggle('mapping', m === 'map'); if (m === 'map') $('#maplights').innerHTML = '';
  if (m === 'map') gmap.open({ at: P.pos.clone().divideScalar(LY), bodies, p: galPos().clone(), anchor, G: cur, way: target && (target.star ? { star: target.star, name: target.name } : { star: anchor, name: target.name }) }); }
const roman = n => { let s = ''; for (const [v, r] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { s += r; n -= v; } return s; };
const loader = new Loader();
// The first pictures of a place are the slow ones: they pass behind the tunnel.
// In the Creator one arrives at the station, never in the ship: the curtain falls only once the station stands there.
async function stationUp() { if (!loader.on || !studio()) return; warp = null; const u = post.u.uWarp; for (let t0 = performance.now(), n = 0; performance.now() - t0 < 9000 && n < 3;) { await tick(); u.value = 1; n = home?.pic.lvKey != null && !home.pic.lacking ? n + 1 : 0; } for (let t0 = performance.now(), t = 0; t < 1; u.value = 1 - t) { await tick(); t = Math.min(1, (performance.now() - t0) / 450); if (t > .3) loader.close(); } u.value = 0; }
async function warmUp() { if (!loader.on) return; let calm = 0, t = performance.now(); const t0 = t; loader.stage(3, .1); while (performance.now() - t0 < 7000) { await tick(); const n = performance.now(), slow = n - t; t = n; calm = slow < 110 && !post.patient?.waiting.size && !post.patient?.rest ? calm + 1 : 0; loader.stage(3, calm / 8); if (calm >= 8) break; } }
function goWarp(fn, dur = 2.6, sound = 'warp') { if (warp) return; warp = { t: 0, dur, fn, done: false, ready: false }; audio[sound]?.(); }

// ---------- interface
let bt, tt;
function banner(h, p, c) { if (phone) p = withoutKeys(p || ''); const b = $('#banner'); b.querySelector('h1').textContent = h; b.querySelector('p').textContent = p; b.style.setProperty('--c', c || '#f2ead9'); b.classList.add('on'); clearTimeout(bt); bt = setTimeout(() => b.classList.remove('on'), 4800); }
let ear = null; // on the host: a guest at the controls hears of it too
function toast(s) { if (ear?.(s)) return; if (phone && !(s = withoutKeys(s))) return; const t = $('#toast'); t.textContent = s.replace(/<sup>(.*?)<\/sup>/g, (_, d) => d.replace(/./g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c] || (c === '-' || c === '−' ? '⁻' : c))); t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2800); }
const specX = [6, 19, 34, 48, 62, 76, 92];
$('#spectrum').innerHTML = LIGHTS.map((l, i) => `<i data-id="${l.id}" style="left:${specX[i]}%;--c:${l.hue}"></i>`).join('');
function drawSpectrum() { const n = st.got.length; $('#speccap').textContent = n === 7 ? 'All seven lights: fall into the Heart' : `Lights gathered ${n} of 7`; document.querySelectorAll('#spectrum i').forEach(e => e.classList.toggle('on', st.got.includes(e.dataset.id))); const l = LIGHTS.find(l => l.id === st.got.at(-1)); ship.glow.value.copy(l ? C(l.hue) : V(1, .68, .35)); }
let mk = []; const hueOf = b => ({ star: '#ffd45e', blackhole: '#b06cff', quasar: '#ffffff', pulsar: '#4fe6ff', gas: '#ffc9a0' })[b.kind] || (b.type === 'asteroid' ? '#ff9440' : b.atm ? '#86f29b' : '#c8c2ba');
function mkOne(hue) { const e = document.createElement('div'); e.className = 'mk'; e.innerHTML = '<i></i><span><b style="font-weight:400"></b><em></em></span>'; e.style.setProperty('--c', hue); $('#markers').append(e); return { e, sp: e.querySelector('span'), nm: e.querySelector('b'), em: e.querySelector('em') }; }
let starMk, hovMk; function buildMarkers() { $('#markers').innerHTML = ''; mk = bodies.map(b => { const m = mkOne(hueOf(b)); m.b = b; m.nm.textContent = b.name; return m; }); starMk = mkOne('#cfe3ff'); hovMk = mkOne('#ffffff'); hovMk.e.classList.add('hv'); }
const relV = V();
function aberrJS(v) { const b = shared.uBeta.value; if (b < 1e-4) return v; const l = v.length(), B = shared.uBDir.value; v.divideScalar(l); const c = v.dot(B), g = 1 / Math.sqrt(1 - b * b); relV.copy(v).addScaledVector(B, -c); if (shared.uMeas.value > .5) v.copy(relV).addScaledVector(B, c / g).normalize(); else { const k = 1 + b * c; v.copy(relV).divideScalar(g * k).addScaledVector(B, (c + b) / k); } return v.multiplyScalar(l); }
function project(rel) { tmp.copy(aberrJS(tmp.copy(rel))).normalize(); tmp2.copy(tmp).applyQuaternion(cam.quaternion.clone().invert()); if (tmp2.z > -.05) return { ok: false }; const f = 1 / Math.tan(cam.fov * Math.PI / 360), x = tmp2.x / -tmp2.z * f / cam.aspect, y = tmp2.y / -tmp2.z * f; return { x: (x * .5 + .5) * innerWidth, y: (-y * .5 + .5) * innerHeight, ok: Math.abs(x) < 1.02 && Math.abs(y) < 1.02 }; }
// distance in the ship's frame: the component along the motion is Lorentz contracted
function contracted(rel, d = rel.length()) { if (gamma < 1.001) return d; const c = rel.dot(D); return Math.sqrt(Math.max(0, d * d - c * c) + c * c / (gamma * gamma)); }
const r0 = V();
const both = (r, d = r.length()) => { const c = contracted(r, d); return dist(d) + (gamma > 1.02 && Math.abs(c - d) > d * .01 ? ` (aboard ${dist(c)})` : '') + (P.w >= 1 ? `, ${span(d / P.w)} at this speed` : ''); }; // d / celerity = time on the ship's own clock
let occ = [];
// is direction n (unit, galaxy frame) at distance d hidden behind some body?
function hidden(n, d, self) { for (const o of occ) if (o.b !== self && o.d < d && o.a > .0015 && n.dot(o.n) > o.c) return true; return false; }
function drawMarkers() {
  const busy = P.state !== 'fly' || !!inside; occ = bodies.map(b => { const n = b.pos.clone().sub(camPos), d = n.length(), a = b.R / d; return { b, n: n.divideScalar(d), d: d - b.R, a, c: d > b.R ? Math.sqrt(Math.max(0, 1 - a * a)) : -1 }; });
  const hb = hover?.b; for (const m of mk) { const b = m.b; r0.copy(b.pos).sub(camPos); const d = r0.length(), s = project(r0), isT = b === target, isH = b === hb, ang = b.R / d; let show = s.ok && !busy && (isT || isH || (ang < .25 && (b.swarm ? d < 4e7 : b.moon ? d < 4e9 : d < 400 * AU) && !hidden(tmp2.copy(r0).divideScalar(d), d - b.R, b))); if (isH && !busy && (!s.ok || ang > .25)) { show = true; s.x = mouse.px; s.y = mouse.py; } m.e.style.display = show ? '' : 'none'; if (!show) continue; m.e.style.transform = `translate(${s.x | 0}px,${s.y | 0}px)`; m.e.classList.toggle('t', isT); m.e.classList.toggle('hv', isH && !isT); m.e.style.opacity = isT && !isH && hidden(tmp2.copy(r0).divideScalar(d), d - b.R, b) ? .45 : 1; m.sp.style.display = isT || isH ? '' : 'none'; if (isT || isH) { const nm = isH ? `${b.name}, ${b.label}` : b.name; if (m.nm.textContent !== nm) m.nm.textContent = nm; m.em.textContent = both(r0, Math.max(0, d - b.R)); } }
  const put = (mk, s, isT) => { if (!s || busy) { mk.e.style.display = 'none'; return; } starRel(s, r0).sub(camPos); const p = project(r0); mk.e.style.display = p.ok ? '' : 'none'; if (!p.ok) return; mk.e.style.transform = `translate(${p.x | 0}px,${p.y | 0}px)`; mk.e.classList.toggle('t', isT); mk.nm.textContent = isT && target.body ? `${target.name}, ${target.label || starName(s)}` : `${starName(s)}, ${starClass(s)}`; mk.em.textContent = both(r0); };
  { const t = $('#tdir'); let on = false; if (target && !busy && !gaze) { if (target.star) starRel(target.star, r0).sub(camPos); else r0.copy(target.pos).sub(camPos); const p = project(r0); if (!p.ok) { tmp2.copy(aberrJS(tmp.copy(r0))).applyQuaternion(cam.quaternion.clone().invert()); const a = Math.atan2(-tmp2.y, tmp2.x); t.style.transform = `translate(${Math.cos(a) * 82}px,${Math.sin(a) * 82}px) rotate(${a}rad)`; on = true; if (t.title !== target.name) { t.title = target.name; } } } t.classList.toggle('on', on); }
  { const pm = $('#prograde'); const on = !busy && !gaze && P.w > 20 && turnAngle(D, F)[1] > .012; pm.classList.toggle('on', on); if (on) { const p = project(D.clone().multiplyScalar(1e9)); pm.style.display = p.ok ? '' : 'none'; if (p.ok) pm.style.transform = `translate(${p.x | 0}px,${p.y | 0}px)`; } }
  { const e = $('#site'); const on = site && site.b === nb && !busy || (site && P.state === 'descend' && !inside); e.classList.toggle('on', !!on); if (on) { r0.copy(site.pos).sub(camPos); const p = project(r0); e.style.display = p.ok ? '' : 'none'; if (p.ok) { e.style.transform = `translate(${p.x | 0}px,${p.y | 0}px)`; e.children[1].textContent = 'Landing site, ' + dist(r0.length()); } } }
  put(starMk, target?.star, true); put(hovMk, hover?.s && hover.s.id !== target?.star?.id ? hover.s : null, false);
}
// what is under the cursor: a body the ray really hits (nearest first), then one close beside it, then a visible star
// world direction under the cursor; with aberration undone it is where that thing really is
function cursorDir(real, center) {
  const cx = center ? 0 : (mouse.px ?? innerWidth / 2) / innerWidth * 2 - 1, cy = center ? 0 : 1 - (mouse.py ?? innerHeight / 2) / innerHeight * 2, t = Math.tan(cam.fov * Math.PI / 360), n = V(cx * t * cam.aspect, cy * t, -1).normalize().applyQuaternion(cam.quaternion); const B = shared.uBeta.value;
  if (real && B > 1e-4) { const D = shared.uBDir.value, c = n.dot(D), g = 1 / Math.sqrt(1 - B * B), q = n.clone().addScaledVector(D, -c); if (shared.uMeas.value > .5) n.copy(q).addScaledVector(D, c * g).normalize(); else { const k = 1 - B * c; n.copy(q).divideScalar(g * k).addScaledVector(D, (c - B) / k).normalize(); } } return n; }
// course state: D is where the ship really moves, F where the nose points, head the heading the pilot asked for
const D = V(0, 0, -1), LOWV = 3000; let coast = false, locked = true, head = null, steerT = -1, turn = null;
// where a moving target will be when we get there (relative to our reference frame)
// where a body will be at earth time t, following its orbit (and its parent's)
function bodyAt(b, t) { if (!b.parent) return b.pos.clone(); return b.orbR.clone().applyAxisAngle(b.orbN, (b.orbW * t) % TAU).add(bodyAt(b.parent, t)); }
// coordinate time to cover d from rest and stop again at the engine limit
const tripTime = d => 2 * Math.sqrt((d / 2) ** 2 / (C0 * C0) + d / AMAX);
// intercept: where the target will be when we get there, in our reference frame; the trip time is planned, not taken from the present speed
function aimAt(t) { if (t.star) return starRel(t.star, V()); if (!t.parent) return t.pos.clone(); const T = st.earthT || 0, ref = P.ref && P.ref.parent ? P.ref : null; let p = t.pos.clone(), dt = tripTime(p.distanceTo(P.pos));
  for (let i = 0; i < 5; i++) { p = bodyAt(t, T + dt); if (ref) p.sub(bodyAt(ref, T + dt).sub(ref.pos)); dt = tripTime(p.distanceTo(P.pos)); } return p; }
function pointAt(t) { if (!t || multi.guest || P.state !== 'fly' || gaze || hole || leaving) return; const r = aimAt(t); r.sub(P.pos); if (r.lengthSq() < 1) return; head = r.normalize(); steerT = -1; if (P.w > LOWV) { coast = true; unlock(); toast(`Nose on ${t.name}, still coasting. Pick a gear to burn that way`); } }
const lockCourse = () => { coast = false; locked = true; turn = null; D.copy(F); };
const gearAt = w => { if (w < 1) return 0; if (w < CRUISE) return w / CRUISE; if (w >= SET[TOP][0]) return TOP; let lo = 1, hi = TOP; while (hi - lo > 1) { const c = lo + hi >> 1; if (SET[c][0] <= w) lo = c; else hi = c; } return lo + Math.log(w / SET[lo][0]) / Math.log(SET[lo + 1][0] / SET[lo][0]); };
const speedAt = g => { if (g <= 1) return Math.max(0, g) * CRUISE; const i = Math.min(TOP - 1, Math.floor(g)); return SET[i][0] * Math.pow(SET[i + 1][0] / SET[i][0], g - i); };
// speed left after a turn: gears fall with (1 - angle/90)^4 (45 degrees: 5.1 -> 2.1, 90 or more: cruise), or what relativity allows if that is less
const ROTT = 3600, phys = (w, c, s) => c > 0 ? Math.max(turnResult(w / C0, c, s) * C0, Math.min(w, AMAX * ROTT / Math.max(Math.atan2(s, c), 1e-12))) : 0;
function afterTurn(w, c, s) { if (w <= LOWV) return w; const a = Math.atan2(s, c), f = c <= 0 ? 0 : Math.pow(1 - a / (Math.PI / 2), 4); return Math.min(w, Math.max(CRUISE, Math.min(speedAt(1 + (gearAt(w) - 1) * f), phys(w, c, s)))); }
const turnAngle = (a, b) => [a.dot(b), tmp2.crossVectors(a, b).length()];
function unlock() { if (locked) { locked = false; turn = { w0: P.w, from: D.clone(), goal: P.w }; } }
function steerOn(dir) { coast = false; if (tracking) { tracking = null; toast('Tracking off'); } escapeG = null; head = dir; if (glide) { glide = false; toast('Autopilot off'); } }
function pickHover() {
  if (P.state !== 'fly' || gaze || inside) return null; const n = cursorDir(true);
  let hit = null, side = null, sb = .02; for (const o of occ) { const dot = n.dot(o.n); if (dot >= o.c) { if (!hit || o.d < hit.d) hit = o; continue; } if (o.b.swarm && o.d > 4e7 || o.b.moon && o.d > 4e9) continue; const sep = Math.acos(Math.min(1, dot)) - Math.asin(Math.min(1, o.a)); if (sep < sb && !hidden(o.n, o.d, o.b)) { sb = sep; side = o; } }
  if (hit) return { b: hit.b }; if (side) return { b: side.b }; if (nb && alt < 5000) return null;
  const s = P.w < LY * 5 ? stars.pick(gal, n, .9997) : null; if (s && s.id !== anchor.id) return { s }; const up = uniPos(); let bg = null, ba = .012; for (const [G, d] of uni.near(up, 25)) { if (d < G.R * 1.6) continue; const r = V(G.pos[0] - up.x, G.pos[1] - up.y, G.pos[2] - up.z).divideScalar(d), sep = Math.acos(Math.min(1, r.dot(n))) - Math.min(.3, G.R * .5 / d); if (sep < ba) { ba = sep; bg = G; } } if (bg) uni.pin(bg); return bg ? { s: bg.star } : null;
}
const mapTarget = t => { if (t.star?.G) uni.pin(t.star.G); target = t.here ? (t.body && bodies.find(b => b.name === t.body)) || sys.main : t; picked = true; };
const flyToMapTarget=t=>{
  if(!helm()){ setMode('flight'); return; }
  mapTarget(t);
  setMode('flight');
  if(multi.guest) act('auto',saveTarget());
  else if(autoGo()) startTrip(target.name);
  else toast('Waypoint: '+target.name);
};
for(const event of ['mousedown','mouseup','mousemove','wheel','dblclick']) {
  $('#atlas').addEventListener(event,e=>e.stopPropagation());
  $('#nearby').addEventListener(event,e=>e.stopPropagation());
}
$('#nearby').onclick=()=>{
  const panel=$('#atlas');
  panel.hidden=!panel.hidden;
  if(!panel.hidden) {
    // At relativistic speed the renderer unloads nearby star layers.
    stars.update(galPos(),0,px());
    const near=stars.nearest(galPos(),32);
    near.push([anchor,P.pos.length()/LY]);
    openAtlas(near.sort((a,b)=>a[1]-b[1]),anchor,flyToMapTarget);
  }
};
const gmap = new GMap(mapCam, flyToMapTarget,
  t => { if (!helm()) return; const was = target; mapTarget(t); if (multi.guest) multi.order('way', [saveTarget(), true]); if (glide && target !== was) { glide = false; toast('Autopilot off, new waypoint: ' + target.name); } else toast('Waypoint: ' + target.name); if (!glide) pointAt(target); });

// ---------- input
function cancelFreeLook(){
  walk.orbit=null;
  if(inside)inside.orbit=null;
}
// Ctrl keeps a free view where it is after the button is let go.
function unpinLook(){
  look.pinned=false;
  for(const a of [walk,inside])if(a?.orbit)a.orbit.pinned=false;
}
addEventListener('keyup',e=>{ if(e.key==='Control')unpinLook(); });
function freeLookActor(){
  if(mode!=='flight' || paused || dead || !helpHidden() || inside?.survey)return null;
  return inside ?? (P.state==='walk'&&!rc?walk:null); // at a drone's controls the mouse is the drone's
}
addEventListener('mousemove', e => {
  const actor=freeLookActor();
  if(!e.ctrlKey)unpinLook();
  // Never read e.buttons here: with the mouse captured Firefox says 0 while a
  // button is down. Only mouseup and blur let go of the trigger.
  if(pressAt) pressAt.d+=Math.abs(e.movementX||0)+Math.abs(e.movementY||0);
  if(actor && dragLook(actor,e.movementX || 0,e.movementY || 0))return;
  if(actor?.orbit?.pinned)return;
  if (phone) return; const x = e.clientX, y = e.clientY; if (inside?.survey) { if ((e.buttons & 3) && !e.target.closest?.('#solar')) turnSurvey(e.movementX || 0, e.movementY || 0); return; } if (look.on) { if (!(e.buttons & 1)) look.on = false; else { look.moved = (look.moved || 0) + Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); look.yaw -= (e.movementX || 0) * .0055; look.pitch = Math.max(-1.35, Math.min(1.35, look.pitch - (e.movementY || 0) * .0055)); return; } } if (mode === 'map') gmap.move(x, y, mouse.down, e.movementX || 0, e.movementY || 0, e.buttons > 1 || e.shiftKey || e.ctrlKey); if (document.pointerLockElement) { if (inside) { inside.mx += e.movementX || 0; inside.my += e.movementY || 0; return; } if (rc) { rcTurn.x += e.movementX || 0; rcTurn.y += e.movementY || 0; return; } walk.yaw -= e.movementX * .0022; walk.pitch = Math.max(-1.5, Math.min(1.5, walk.pitch - e.movementY * .0022)); return; } mouse.px = x; mouse.py = y;
  // Not captured (the browser may refuse for a moment): the view still follows
  // the movement, never the place of the cursor.
  if (mouseLooks()) { const dx = THREE.MathUtils.clamp(e.movementX || 0, -150, 150), dy = THREE.MathUtils.clamp(e.movementY || 0, -150, 150); if (inside) { inside.mx += dx * scope.slow; inside.my += dy * scope.slow; } else if (rc) { rcTurn.x += dx; rcTurn.y += dy; } else { const k = .0022 * scope.slow; walk.yaw -= dx * k; walk.pitch = THREE.MathUtils.clamp(walk.pitch - dy * k, -1.5, 1.5); } return; }
  const s = Math.min(innerWidth, innerHeight) * .42; mouse.x = Math.max(-1, Math.min(1, (x - innerWidth / 2) / s)); mouse.y = Math.max(-1, Math.min(1, (y - innerHeight / 2) / s)); });
document.addEventListener('mouseleave', () => { mouse.x = mouse.y = 0; });
addEventListener('blur', () => { cancelFreeLook(); look.on = look.pinned = false; steerT = -1; for (const k in keys) keys[k] = false; mouse.down = false; mouse.x = mouse.y = 0; });
addEventListener('mousedown', e => {
  if (phone || home && !home.helm) return;
  // The admin menu takes the mouse: no steering, firing or pointer lock.
  if (!$('#admin').hidden) return;
  // On the hologram a click goes there: to what the cross is at, or, with a free pointer, to what is under it.
  if (inside && transit.isOpen && mode === 'flight' && !paused && !dead && helpHidden()) { e.preventDefault(); if (e.button !== 0) return; if (!document.pointerLockElement) { const id = transit.stopAt(e.clientX, e.clientY); if (!id) return; transit.choose(id, true); } if (transit.sel) transitGo(transit.take()); return; }
  // The left button fires: the rover's gun, or the weapon in the hand (the
  // right one then looks around). The right button is for things one takes.
  const outside=mode==='flight' && P.state==='walk' && !inside && !paused && !dead && !warp && helpHidden(), floats=inside?.eva && armsOut() && arm.pick>0 && !paused && helpHidden(), armed=outside && (walk.rover || arm.pick>0) || floats;
  if(armed && e.button===0 && !document.pointerLockElement) lockPtr();
  if(e.button===0 && armed && walk.rover && !rc) {
    // Keep quick clicks that start and end between rendered frames.
    keys.roverFire=keys.roverTap=true;
    return;
  }
  if(rc) { if(!document.pointerLockElement) lockPtr(); if(e.button===0) keys.handFire=true; if(e.button===2) keys.rcRocket=true; return; }
  if(e.button===2 && armed && arm.kind==='pulse' && !walk.rover) { setScope(!scope.on); return; }
  if(e.button===2 && mouseLooks() && inside && inside.gun==null){ pressAt={t:performance.now(),d:0}; if(ship.interior.hands.held)windT=performance.now(); return; }
  if(e.button===0 && armed && !e.ctrlKey) { e.preventDefault(); /* no text selection or drag: it would swallow the movement */ keys.handFire=true; keys.handTap=arm.ready; const who=freeLookActor(); if(who) beginAim(who); return; }
  const actor=freeLookActor();
  if(actor && inside?.gun==null && (e.button===0 || e.button===2 && armed)){
    beginLook(actor);
    if(inside)inside.mx=inside.my=0;
    mouse.x=0;
    mouse.y=inside?0:-walk.pitch/1.1;
    if(!document.pointerLockElement) lockPtr();
    return;
  }
  if (e.button === 2 && mode === 'flight') { if (!inside && (P.state === 'fly' || P.state === 'descend') && !paused && !dead && !warp && !gaze && helpHidden()) { if (act('steer', cursorDir(true).toArray())) steerT = 0; } return; } mouse.down = true; gmap.moved = 0; if (e.button === 0 && mode === 'flight' && P.state !== 'walk' && !inside && !paused && !dead && !gaze && helpHidden()) { look.on = true; look.pinned = false; look.moved = 0; } if (mouseLooks()) lockPtr(); });
addEventListener('mouseup', e => {
  if (phone || home && !home.helm) return;
  if(e.button===0) keys.roverFire=keys.handFire=false; if(e.button===2) keys.rcRocket=false;
  if(e.button===2 && windT){ throwIt(); pressAt=null; return; }
  // A click, not a drag: take what one looks at, or put down what one holds.
  if(e.button===2 && inside && inside.gun==null && mouseLooks() && pressAt) handAct();
  if(e.button===2) pressAt=null;
  if(e.button===0 || e.button===2 && walk.orbit){
    endLook(inside??walk,e.ctrlKey);
    if(look.on)look.pinned=e.ctrlKey;
  }
  if (e.button === 2) steerT = -1; else if (e.button === 0) { if (look.on && (look.moved || 0) < 5 && mode === 'flight' && P.state === 'fly' && !inside && !paused && helpHidden()) { const hv = pickHover(); if (!hv || hv.b === nb) pickSite(); } look.on = false; }  const was = mouse.down; mouse.down = false; if (was && mode === 'map' && !warp && helpHidden() && e.button === 0) gmap.click(); });
addEventListener('dblclick', () => { if (phone || home && !home.helm) return; if (mode === 'map') gmap.dbl(); else if (mode === 'flight' && P.state === 'fly' && !paused && !dead && !warp && !gaze && helpHidden() && !inside) { const hv = pickHover(); if (hv?.b && hv.b === nb && pickSite()) return; const was = target; choose(pickHover()); if (glide && target !== was) { glide = false; toast('Autopilot off, new waypoint: ' + target.name); } } });
const turnSurvey = (dx, dy) => { const S = inside.survey; S.yaw -= dx * .005; S.pitch = THREE.MathUtils.clamp(S.pitch + dy * .005, -1.6, 1.3); };
const look = { on: false, pinned: false, yaw: 0, pitch: 0, q: new THREE.Quaternion() }, camBase = new THREE.Quaternion();
let wheelA=0,lastRoverScroll=-Infinity,scrollDirection=0;
addEventListener('wheel',e=>{
  if(home && !home.helm)return;
  const delta=e.deltaY*(e.deltaMode?30:1);
  if(areaBig && mode==='flight'){ areaMap.zoom(delta); return; }
  if(inside && transit.isOpen){ transit.step(delta<0?-1:1); return; }
  if(inside?.survey && mode==='flight'){ inside.survey.zoom=THREE.MathUtils.clamp(inside.survey.zoom*Math.exp(delta*.001),.35,2.5); return; }
  if(mode==='map'){
    e.preventDefault();
    gmap.zoom(delta);
    return;
  }
  if(mode!=='flight' || paused || dead || !helpHidden())return;
  if(P.state==='walk' && walk.rover && !warp && (delta || e.deltaX)){
    e.preventDefault();
    const horizontal=e.deltaX*(e.deltaMode?30:1);
    const sideways=Math.abs(horizontal)>Math.abs(delta);
    if(sideways)return;
    // Coalesce the tail of a trackpad gesture. Reversing is immediate.
    const direction=Math.sign(delta);
    const repeat=e.timeStamp-lastRoverScroll<120 && direction===scrollDirection;
    lastRoverScroll=e.timeStamp;
    scrollDirection=direction;
    if(!repeat){
      takeRoverGun(3-walk.guns.pick);
    }
  }else if((P.state==='walk' && !inside || inside?.eva && armsOut()) && !warp && delta){ // through the weapons, or the scope's powers
    e.preventDefault(); if(e.timeStamp-lastArmScroll>140) pickArm(Math.sign(delta)); lastArmScroll=e.timeStamp;
  }else if(P.state==='fly'){
    e.preventDefault();
    wheelA+=delta;
    if(Math.abs(wheelA)>=60){act('shift',wheelA<0?1:-1);wheelA=0;}
  }
},{passive:false});
addEventListener('contextmenu', e => e.preventDefault());
// Aboard and on foot the mouse is the view, unless a panel needs the cursor.
const mouseLooks = () => mode === 'flight' && !play.ui.isOpen && !home && !inside?.survey && (P.state === 'walk' || !!inside) && !paused && !dead && !warp && helpHidden() && $('#admin').hidden && !tut.on && !wardrobe.active && !title.on;
let lockT = 0, lockAsk = -1e9;
const lockPtr = () => { if (phone || document.pointerLockElement || performance.now() - lockAsk < 3000) return; lockAsk = performance.now(); clearTimeout(lockT); const again = () => { clearTimeout(lockT); lockT = setTimeout(() => { if (mouseLooks() && !document.pointerLockElement && document.hasFocus()) try { $('#c').requestPointerLock()?.catch?.(() => { }); } catch { } }, 1400); }; const done = () => { lockAsk = -1e9; }; try { const r = $('#c').requestPointerLock(); if (r?.then) r.then(done, () => { done(); again(); }); else done(); } catch { done(); again(); } };
// A panel closed or the browser refused: the next key captures the mouse again.
addEventListener('keydown', e => { if (!phone && e.code !== 'Escape' && !e.repeat) setTimeout(() => { if (mouseLooks() && !document.pointerLockElement) lockPtr(); }, 0); });
// Escape closes what is on top, one thing at a time; only then it pauses.
// With the mouse captured the browser keeps the key and just lets the mouse go.
let shutAt = -1e9;
function closeTop() {
  const done = f => { f(); shutAt = performance.now(); return true; };
  if (paused) return $('#pause .set').hidden ? false : done(() => settings(false));
  if (mode === 'map') return !$('#atlas').hidden ? done(() => { $('#atlas').hidden = true; }) : helpHidden() ? done(() => setMode('flight')) : done(() => showHelp(false));
  if (mode !== 'flight') return false;
  if (!$('#admin').hidden) return done(() => adminMenu(false));
  if (!helpHidden()) return done(() => showHelp(false));
  if (inside && transit.isOpen) return done(() => transit.close());
  if (areaBig) return done(() => bigArea(false));
  if (scope.on) return done(() => setScope(false));
  if (inside?.survey) return done(() => survey(false));
  if (gaze && !inside && !dead) return done(() => endGaze());
  return false;
}
const helpHidden = () => $('#help').hidden, showHelp = v => { if(v)cancelFreeLook(); keys.roverTap=keys.roverFire=false; $('#help').hidden = !v; if (v) { freeExit = true; document.exitPointerLock?.(); setTimeout(() => freeExit = false, 300); body.classList.remove('flying'); } else if (mode === 'flight') body.classList.add('flying'); };
$('#closehelp').onclick = () => showHelp(false);
addEventListener('keydown', e => {
  // F2 anywhere: a screenshot of the next frame.
  if (e.code === 'F2') { e.preventDefault(); if (!e.repeat) shotWanted = true; return; }
  if(wardrobe.active){wardrobe.key(e);return;}
  if (tut.key(e)) return;
  if (e.code === 'Escape' && (e.repeat || performance.now() - shutAt < 350 || !e.repeat && closeTop())) { e.preventDefault(); return; }
  const br = e.key === '[' || e.code === 'BracketLeft' ? -1 : e.key === ']' || e.code === 'BracketRight' ? 1 : 0; if (br && mode === 'flight' && !paused && !dead && helpHidden() && !(inside && lock.phase !== 'in')) { e.preventDefault(); if (P.state === 'fly') act('shift', br); return; }
  if (mode === 'flight' && (e.code === 'Insert' || (e.code === 'Escape' && !$('#admin').hidden)) && !paused) { e.preventDefault(); if (!e.repeat) adminMenu(e.code === 'Insert' ? undefined : false); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.getModifierState?.('AltGraph')) return; if ((e.code === 'Space' || e.code.startsWith('Arrow')) && mode !== 'title') e.preventDefault(); if (e.repeat) return; keys[e.code] = true;
  if (mode === 'flight' && inside?.survey && !paused && helpHidden() && ['KeyE', 'KeyO', 'Escape', 'KeyV'].includes(e.code)) { survey(false); return; }
  if (mode === 'flight' && gaze && !inside && !paused && !dead && helpHidden() && ['KeyE', 'KeyC', 'KeyV', 'Escape'].includes(e.code)) { endGaze(); return; }
  if (areaBig && mode === 'flight' && e.code === 'Escape') { bigArea(false); return; }
  if (mode === 'title' || mode === 'warp') return; if ((e.code === 'Escape' || e.code === 'KeyP') && helpHidden() && mode === 'flight') { setPause(!paused); return; } if (paused) { keys[e.code] = false; return; } if (e.key === '?' || (e.key === 'Escape' && !helpHidden())) { showHelp(helpHidden()); return; } if (!helpHidden()) return;
  if (mode === 'map') { if (e.code === 'KeyM' || e.code === 'Escape') setMode('flight'); return; } if (dead) return;
  // Transit: the mouse or the wheel picks a stop on the hologram, E goes.
  if (inside && transit.isOpen) { if (e.code === 'KeyE' || e.code === 'Enter') transitGo(transit.take()); else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowLeft') transit.step(-1); else if (e.code === 'KeyX' || e.code === 'ArrowDown' || e.code === 'ArrowRight') transit.step(1); if (e.code !== 'KeyV' && e.code !== 'KeyN') return; }
  if (inside?.survey && !['KeyM', 'KeyN', 'KeyZ'].includes(e.code)) return; if (inside?.survey && e.code === 'KeyM') survey(false);
  if (inside?.eva && e.code === 'KeyL') { suitLamp(); return; }
  // With the airlock in use the ship keeps still: only the suit's own keys.
  if (inside && lock.phase !== 'in' && !lock.led && (/^(Digit|Numpad|Bracket)/.test(e.code) && !(beltOn() && /\d$/.test(e.code)) || ['KeyC', 'KeyG', 'KeyL', 'KeyB', ...(inside.buck || inside.sit ? [] : ['KeyU']), 'KeyO', 'KeyH'].includes(e.code))) { if (!/^Key[BH]$/.test(e.code)) toast('Close the airlock first'); return; }
  // A drone from the rover: the keys fly it, E brings it back.
  if (e.code === 'Tab') { e.preventDefault(); if (!rc && !transit.isOpen) play.ui.show(true); return; }
  if (rc?.rover) { if (e.code === 'KeyE') recall(); if (e.code !== 'KeyN' && e.code !== 'KeyZ') return; }
  const dg = /^(?:Digit|Numpad)(\d)$/.exec(e.code); if (dg && (beltOn() || P.state === 'walk' && !inside)) { useSlot(+dg[1]); return; } if (dg) { const d = +dg[1]; if (P.state === 'fly' && !rc) act('gear', d < 2 ? d : gid(d, 0)); return; }
  if (multi.passenger && !inside && P.state !== 'walk' && /^(Key[WASDX]|Arrow\w+)$/.test(e.code)) { helm(); return; }
  switch (e.code) {
    case 'KeyM': if (canArea() && !e.shiftKey) { bigArea(); break; } areaBig = false; freeExit = true; document.exitPointerLock?.(); setTimeout(() => freeExit = false, 300); setMode('map'); break;
    case 'KeyT': pickTarget(); break;
    case 'Space':
      if (P.state==='walk') walk.jumpPressed=true;
      break;
    case 'KeyR':
      if(cave) {toast('E · Leave the cavern first');break;}
      if (P.state==='walk' && !warp) {
        if(walk.rover){
          if(!parkRover(walk,nb,exterior)){toast('No room to get off · Move to a clear spot');break;}
          toast('Rover parked · R to remount');
        }else{
          if(walk.diving){toast('Surface before boarding the rover');break;}
          if(!play.can('rover'))break;
          if(!mountRover(walk,nb,e.shiftKey)){
            toast(walk.parked && !e.shiftKey ? 'Rover '+dist(parkingDistance(walk,nb))+' away · Shift+R to recall' : 'Land before deploying the rover');
            break;
          }
          toast('Space · Tap to hop anytime · Hold and release for a charged jump');
        }
        saveNow();
      }
      break;
    case 'KeyF':
      if(P.state==='walk') {
        if (!walk.rover) { toast('Press R to deploy the hover rover first'); break; }
        walk.home=!walk.home;
        toast(walk.home ? 'Returning to ship · F cancels' : 'Manual steering');
        break;
      }
      if (evaOn()) { reelIn(); break; }
      if (glide) act('idle'); else act('auto', wayNow()); break;
    case 'KeyC': if (!helm()) break; if (multi.guest) { toast('Orbit view: only for the host'); break; } if (P.state === 'fly' && !hole && !target.star) { gazeFrom = null; gaze = true; glide = false; gz = null; P.w = 0; hudT = 0; } break;
    case 'KeyG': if (P.state !== 'walk') act('land'); break;
    case 'KeyE':
      if(cave) {leaveCave();break;}
      if (inside) useSpot(); else if (P.state === 'walk') { if (harm.near) break; if (walk.rover) launchRover(e.shiftKey ? 'large' : 'small'); else if (!play.use()) board(); } else if (P.state === 'fly' || P.state === 'landed' || P.state === 'descend') goInside(); break;
    // V: the other view, whatever you are in.
    case 'KeyV':
      if (P.state === 'walk' || (inside && !inside.buck)) { if (walk.pov && inside && multi.passenger && !inside.ride && !inside.eva && inside.gun == null) { walk.pov = false; lookOut(); toast('Outside view'); break; } walk.pov = !walk.pov; toast(walk.pov ? 'First person' : 'Chase view'); }
      else if (inside) { lookOut(); toast('Outside view'); }
      else if (P.state === 'fly' || P.state === 'landed' || P.state === 'descend') goInside();
      break;
    case 'Period': if (P.state === 'walk') break;
      shared.uMeas.value = 1 - shared.uMeas.value; toast(shared.uMeas.value ? 'Measured: pure length contraction' : 'Seen: aberration and Doppler shift'); break;
    case 'KeyZ': body.classList.toggle('nohud'); break;
    case 'KeyO': if (inside) survey(true); else solarOpen(); break;
    // H: missile (held: keeps firing). Shift+H: the two-stage splitting charge.
    case 'KeyH': if (!e.repeat && P.state === 'walk' && walk.rover && !inside && !dead && !warp) { keys.rocketTap = true; break; }
      if (!e.repeat && P.state !== 'walk' && !inside) pressMissile(e.shiftKey ? 'splitter' : 'missile'); break;
    case 'KeyI': infoAt = performance.now() - infoAt < INFO ? -1e9 : performance.now(); break;
    case 'KeyL':
      if(P.state==='walk' && walk.rover){
        walk.headlights=walk.headlights===false;
        toast(walk.headlights?'Headlights on':'Headlights off');
        saveNow();
        break;
      }
      // On foot: the suit's flashlight, the same lamp as the rover's, aimed where you look.
      if(P.state==='walk' && !inside){ suitLamp(); break; }
      act('leave'); break;
    case 'KeyY': act('escape'); break;
    case 'KeyB':
      if (!nb?.terrain || gaze || hole || warp) break;
      if (P.state === 'walk') board(true);
      else if (P.state === 'landed') stepOut();
      break;
    case 'KeyU': if (inside) buckle(); break;
    case 'KeyK': if (target) act('track', wayNow()); break;
    case 'KeyJ': if (target) act('match', wayNow()); break;
    case 'Enter': if (play.world.mode === 'sandbox' && play.world.w.homes.space) { e.preventDefault(); openHome('space', true); } break;
    case 'KeyN': toast(audio.mute() ? 'Sound off' : 'Sound on'); break;
  }
});
// A clicked button keeps the focus, and Enter or Space would press it again
// much later ("Fly there", at full speed). In flight no button keeps it.
addEventListener('click', e => { if (e.detail > 0 && mode === 'flight' && !paused) e.target.closest?.('button,[tabindex]')?.blur(); });
let tabbed = false; // reached with Tab on purpose: then Enter is meant for it
addEventListener('pointerdown', () => { tabbed = false; }, true);
addEventListener('keydown', e => { if (e.code === 'Tab') tabbed = true; if (!tabbed && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && mode === 'flight' && !paused && helpHidden() && $('#admin').hidden && !tut.on && !wardrobe.active && document.activeElement?.closest?.('button,a,[role=button],[tabindex]')) { e.preventDefault(); document.activeElement.blur(); } }, true);
addEventListener('keyup', e => { keys[e.code] = false; });
let lastPick = 0;
function pickTarget() { if (!helm()) return; const f = V(0, 0, -1).applyQuaternion(P.q), now = performance.now(); const s = bodies.filter(b => !b.swarm || b.pos.distanceTo(P.pos) < 1e8).map(b => { const r = b.pos.clone().sub(P.pos), d = r.length(); return [b, Math.acos(Math.max(-1, Math.min(1, r.dot(f) / d))) - Math.min(.6, b.R / d)]; }).sort((a, b) => a[1] - b[1]); const st0 = stars.pick(galPos(), f, .9992);
  if (hover && now - lastPick > 600 && (hover.b ? hover.b !== target : hover.s.id !== target?.star?.id)) target = hover.b || { star: hover.s, name: starName(hover.s) }; else if (now - lastPick < 2500 && s.length) { const i = s.findIndex(x => x[0] === target); target = s[(i + 1) % s.length][0]; } else if (s[0] && s[0][1] < .035) target = s[0][0]; else if (st0 && st0.id !== anchor.id) target = { star: st0, name: starName(st0) }; else if (s[0]) target = s[0][0]; lastPick = now; picked = true; toast('Target: ' + target.name); if (multi.guest) multi.order('way', [saveTarget(), !glide]); else if (!glide) pointAt(target); }

// ---------- landing, walking
let cave=null;
function openCave(entry,restore=false) {
  cave=createCave(nb,entry);
  scene.add(cave.group);
  walk.caveEntry=entry;
  if(!restore) {
    walk.pos.copy(cave.relative(V(0,1.8,0))).add(nb.pos);
    walk.velocity.set(0,0,0);
    walk.vy=0;walk.footing=null;walk.flying=false;
    toast('Cavern · E to return to the entrance');
    saveNow();
  }
}
function leaveCave() {
  walk.pos.fromArray(walk.caveEntry).applyQuaternion(nb.terrain.q);
  walk.pos.setLength(walk.pos.length()+1.75).add(nb.pos);
  walk.velocity.set(0,0,0);walk.vy=0;walk.footing=null;walk.flying=false;
  cave.dispose();cave=null;walk.caveEntry=null;
  saveNow();
}
// Dev only: a camera for the pictures, up => ({ position, look, up? }); photo.fov: its lens.
let photo = null;
const walk = { velocity: V(), grounded:true, pos: V(), yaw: 0, pitch: 0, vy: 0, fwd: V(), guns: new RoverGuns() }; let land = null;
const upAt = (b, p) => p.clone().sub(b.pos).normalize();
const LH = LEGS, K9 = SCALE / 9; // height of the ship's centre when it stands on its legs
let site = null, inside = null;
const canLand = () => nb && nb.terrain && P.state === 'fly' && !hole && !leaving && alt < Math.min(nb.R * .6, 400000) && P.w < 3e5;
// where a ray from the camera meets the ground
function groundRay(b, n) { const o = camPos.clone().sub(b.pos); let t = 0; for (let i = 0; i < 260; i++) { const p = o.clone().addScaledVector(n, t), l = p.length(), u = p.divideScalar(l), h = l - b.R - b.terrain.height(u); if (h < Math.max(1, t * .0004)) return u; t += Math.max(1.5, h * .6); if (t > b.R * 4 || (l > b.R + b.hMax * 2 && u.dot(n) > 0)) return null; } return null; }
function pickSite() { if (!inside && P.state === 'fly' && !helm()) return false; if (!nb?.terrain || alt > nb.R * 2.5 || inside || P.state !== 'fly') return false; const u = groundRay(nb, cursorDir(true)); if (!u) return false; site = { b: nb, d: u, db: u.clone().applyQuaternion(nb.spinQ.clone().invert()), pos: nb.pos.clone().addScaledVector(u, nb.R + nb.terrain.height(u)) }; toast(`Landing site on ${nb.name}, ${dist(u.distanceTo(upAt(nb, P.pos)) * nb.R)} away. Press L to land there`); if (multi.guest) multi.order('site', [nb.name, site.db.toArray()]); audio.chime(2); say('Landing site selected. Press L to land'); return true; }
function startLanding() { if (home?.real || studio()) { toast('A station does not land'); return; } if (P.ref !== nb) matchRef(nb, true); say('Beginning automatic landing'); const here = upAt(nb, P.pos), d = site && site.b === nb ? site.d.clone() : here.clone(); P.state = 'descend'; head = null; lockCourse(); glide = gaze = false; hold = null; leaving = null; let h = F.clone().addScaledVector(here, -F.dot(here)); if (h.lengthSq() < .01) h.set(1, 0, 0).applyQuaternion(P.q); land = { b: nb, d, db: d.clone().applyQuaternion(nb.spinQ.clone().invert()), h: h.normalize(), phase: 'go' }; toast(site && site.b === nb ? 'Flying to the landing site' : 'Landing here'); }
function stopLanding(msg) { if (P.state === 'descend') say('Landing cancelled'); site = null; props.clr = null; if (P.state !== 'descend') return; P.state = 'fly'; lockCourse(); P.w = Math.min(P.w, 60); P.thr = .2; if (msg) toast(msg); }
function landStep(dt) { const L = land, b = L.b, R0 = P.pos.distanceTo(b.pos), u = upAt(b, P.pos), gh = b.terrain.height(u), th = b.terrain.height(L.d), gd = Math.acos(Math.max(-1, Math.min(1, u.dot(L.d)))) * b.R, cd = u.distanceTo(L.d) * b.R, ground = cd < 1e5 ? cd : gd, above = R0 - b.R - gh, hT = R0 - b.R - th; let t = L.d.clone().addScaledVector(u, -L.d.dot(u)); if (t.lengthSq() > 1e-16) t.normalize(); const v = D.clone().multiplyScalar(P.w).add(matchV), want = V(), v0 = v.clone(), atmTop = b.atm ? b.atm.top : 0, entry = Math.max(atmTop, 4000), aimP = L.d.clone().multiplyScalar(b.R + th + entry).add(b.pos), dAim = aimP.distanceTo(P.pos), far = L.phase === 'go' && !L.near && (dAim > 6000 || P.w > 1500) && hT > entry * .7, lim = hT > atmTop ? AMAX : GENTLE; matchV.set(0, 0, 0); matching = null; if (L.phase === 'go' && !far && !L.near) { L.near = true; if (b.atm) say('Entering the atmosphere'); }
  if (far) { const r = aimP.clone().sub(P.pos), dd = r.length(); want.copy(r).divideScalar(Math.max(dd, 1)).multiplyScalar(Math.min(dd * .45, 3e6, Math.sqrt(2 * AMAX * .5 * dd) + 800)); const dv = want.clone().sub(v).multiplyScalar(1 - Math.exp(-dt * 2.5)); if (dv.length() > lim * dt) dv.setLength(lim * dt); v.add(dv); if (v.length() > 20) { turnNose(P.q, v.clone().normalize(), u, dt, L, 1); } if (t.lengthSq() && ground > 3000) L.h.copy(t); }
  else if (L.phase === 'go') { const vt = Math.max(0, Math.min(ground * .34, Math.max(420, ground * .22), above < 900 ? 500 : 6000, Math.sqrt(2 * GENTLE * .55 * ground))), ha = 520 + ground * .3; let vr = Math.max(-Math.max(90, Math.min(vt * .9 + hT * .12, Math.sqrt(2 * GENTLE * .55 * Math.max(0, hT - LH - 300)))), Math.min(Math.max(80, vt), (ha - hT) * .5)); if (above < 320) vr = Math.max(vr, (320 - above) * .8); want.copy(t).multiplyScalar(vt).addScaledVector(u, vr); { const dv = want.clone().sub(v).multiplyScalar(1 - Math.exp(-dt * 1.3)); if (dv.length() > lim * dt) dv.setLength(lim * dt); v.add(dv); } // Tail down in good time, and for good: once the way leads steeply down, or
    // the site is close, the ship tips back over its tail and stays upright.
    const vl = v.length(); L.flip = L.flip || (ground < 2600 && hT < 4500) || (hT < 26000 && vl > 1 && v.dot(u) / vl < -.55); if (L.flip) turnNose(P.q, u, u, dt, L, .55); else if (vl > 20) { turnNose(P.q, v.clone().normalize(), u, dt, L, .8); if (t.lengthSq() && ground > 3000) L.h.copy(t); }
    if (ground < 25 && hT < 1000 && v.length() < 60 && F.dot(u) > .985) { L.phase = 'down'; props.clr = { d: L.db.clone(), r: 110 }; say('Final descent'); props.keys = {}; toast('Final descent'); } }
  else { const left = hT - LH; want.copy(t).multiplyScalar(Math.min(6, ground * .6)).addScaledVector(u, -Math.max(1.3, Math.min(75, left * .42))); { const dv = want.clone().sub(v).multiplyScalar(1 - Math.exp(-dt * 2.2)); if (dv.length() > GENTLE * dt) dv.setLength(GENTLE * dt); v.add(dv); } turnNose(P.q, u, u, dt, L, .5); L.left = left; if (left < .25) { P.pos.copy(b.pos).addScaledVector(u, b.R + th + LH); P.w = 0; D.copy(F); site = null; touchDown(); return; } }
  ENG.copy(v).sub(v0).divideScalar(Math.max(dt, 1e-3)); P.w = v.length(); if (P.w > 1e-6) D.copy(v).divideScalar(P.w); { const st0 = P.pos.clone(); P.pos.addScaledVector(D, P.w * dt); const u2 = upAt(b, P.pos), g2 = b.R + b.terrain.height(u2) + LH * .9; if (P.pos.distanceTo(b.pos) < g2 && L.phase === 'go') P.pos.copy(b.pos).addScaledVector(u2, g2); } F.set(0, 0, -1).applyQuaternion(P.q); if (L.phase === 'down' || F.dot(u) > .8) ACC.lerp(V(0, 0, -(.45 + .4 * Math.min(1, P.w / 60))), 1 - Math.exp(-dt * 6)); }
function showShipActions(){
  const off=!!(dead || hole || multi.guest || !nb?.terrain || home?.real || (P.state!=='landed' && P.state!=='walk'));
  $('#recover-ship').hidden=$('#evening').hidden=off;
  if(off)return;
  const b=nb,pose=validLanding(P.landing,b,LEGS)?P.landing:null;
  const site=pose?V().fromArray(pose.ship).normalize():upAt(b,P.pos).applyQuaternion(b.terrain.qi);
  $('#recover-ship').onclick=()=>{
    if(!paused || b!==nb)return;
    fixLanding(b,site,pose?new THREE.Quaternion().fromArray(pose.orientation):null);
    shadows.f=0;
    saveNow();
    setPause(false);
    toast('Ship recovered at the landing site');
  };
  // On foot the sun is forecast where the walker is (the rover can be far from the ship).
  const here=P.state==='walk'?upAt(b,walk.pos).applyQuaternion(b.terrain.qi):site;
  const times=forecastEvening(b,here,st.earthT);
  for(const name of ['sunrise','sunset','dusk']){
    const button=$('#wait-'+name),seconds=times[name];
    button.disabled=seconds===null;
    button.querySelector('small').textContent=button.disabled?'–':span(seconds);
    button.onclick=()=>{
      if(!paused || b!==nb || (P.state!=='landed' && P.state!=='walk') || !seconds)return;
      setPause(false);
      // Advance the clocks and rebuild the rotating frame exactly once.
      // Running a multi-hour physics step would also advance local controls.
      const proper=seconds/(GH.dil || 1);
      st.earthT+=seconds;
      st.years+=seconds/3.156e7;
      yearsShip+=proper/3.156e7;
      clockStep(proper);
      motionStep();
      rideStep();
      shadows.f=0;
      saveNow();
      toast(`${{sunrise:'Sunrise',sunset:'Sunset',dusk:'Dusk'}[name]} on ${b.name} · Waited ${span(proper)}`);
    };
  }
}
function fixLanding(b,site,orientation){
  anchorShip(b,P,LH,site,orientation);
  matchV.set(0,0,0);matching=null;
  F.set(0,0,-1).applyQuaternion(P.q);
  lockCourse();
  props.clr={d:V().fromArray(P.landing.ship).normalize(),r:110};
  props.keys={};
  props.t0=props.t1=props.t2=-Infinity;
}
function touchDown() { fixLanding(land.b,land.db); land=null; legStart(); say(`Touchdown. Welcome to ${nb.name}`); P.state = 'landed'; P.thr = 0; P.roll = 0; ACC.set(0, 0, 0); audio.boom(.5, 260); shake = .5; st.landed++; note('land', nb.name); const u = upAt(nb, P.pos); if (nb.type === 'asteroid') gain('asteroid'); banner(nb.name, `${nb.label}. E to walk through the ship, G to take off.`); persist(); }
let leaving = null; const leaveGoal = b => 1.4 * b.R; // 0.7 diameters above the ground
function leavePlanet() { if (grounded() && !play.can('drive')) return; if(cave || walk.diving || (P.state === 'landed' || P.state === 'walk') && !multi.clear()) return; if (!nb || dead || hole) return; if (P.state === 'walk') { if (footDist() > 90) { toast('Board the ship first'); return; } board(); } if (P.state === 'descend') return; if (P.state === 'landed') takeOff(); glide = gaze = false; hold = null; head = null; coast = false; lockCourse(); leaving = { b: nb, t: 0 }; props.clr = null; toast(`Leaving ${nb.name}`); say(`Leaving ${nb.name}`); audio.tone(40, 3.5, .18, 'sawtooth', 160); }
// autopilot from whatever we are doing: board, abort a landing, lift off, then fly
function autoGo() { if (grounded() && !play.can('drive')) return false; if(cave || walk.diving || (P.state === 'landed' || P.state === 'walk') && !multi.clear()) return false; if (!target || hole || dead || gaze || !inReach()) return false;
  if (P.state === 'walk') { if (footDist() > 90) { toast('Walk back to the ship first: ' + dist(footDist())); return false; } board(); }
  if (P.state === 'descend') stopLanding('Landing cancelled');
  if (P.state === 'landed') { P.landing=null; walk.parked=null; say('Lift off'); takeT = 3.2; P.state = 'fly'; audio.boom(.3, 800); }
  if (P.state !== 'fly') return false; leaving = null; head = null; steerT = -1; hold = null; startGlide(); toast('Autopilot: ' + target.name); return true; }
const grounded = () => P.state === 'landed' || P.state === 'walk';
function takeOff() { if (!play.can('drive') || !multi.clear()) return; P.landing=null; walk.parked=null; say('Lift off'); takeT = 3.2; P.state = 'fly'; const u = upAt(nb, P.pos); P.drift.copy(u).multiplyScalar(9); P.thr = .25; lockCourse(); leaving = { b: nb, t: 0, short: true }; audio.boom(.3, 800); toast('Lift off'); }
const transit = new TransitHolo(); let roomsWait = 0;
if (phone) rich(false); ship.interior = new Station({ rich: !phone }); ship.group.add(ship.interior.group);
const harm = wounds({ ship, laser, audio, HOST, place: () => P.pos });
// The rooms are built once, behind the first step inside, or while the ship
// idles in space (about a second, never in the middle of anything).
function goInside(at) { if (gaze || dead || hole || warp || studio()) return; cancelFreeLook(); ship.interior.build(); inside = !at && outFrom || newBody(); outFrom = null; if (at === 'hatch') { inside.buck = false; inside.p.set(0, -44 + 1.05, -8.6); inside.q.setFromAxisAngle(V(0, 1, 0), Math.PI); } if (P.state === 'walk') P.state = 'landed'; setAboard(true); look.on = false; look.yaw = look.pitch = 0; steerT = -1; if(!paused)lockPtr(); if (inside.buck || at) toast(inside.buck ? 'In the pilot capsule. Look around, U unbuckles, E back to the outside view' : 'Dock. A ring of light on the floor calls a transit car'); }
// Standing at the solar desk (or O anywhere aboard): the whole ship from
// outside with the hologram that works its arrays. E goes back to the desk.
function survey(on) { const I = inside; if (!I || !!I.survey === on || on && (I.ride || I.gun != null)) return; I.survey = on ? { yaw: 0, pitch: 0, zoom: 1, t: 0 } : null; ship.setInside(!on); ship.interior.group.visible = !on; $('#sol-grid').hidden = !on; solarT = 0; I.orbit = null; I.mx = I.my = 0; body.classList.toggle('survey', on); hudT = 0; if (on) freePtr(); else { const g = $('#sol-grid'); g.contains(document.activeElement) && document.activeElement.blur(); lockPtr(); } }
function surveyView(dt) {
  const S = inside.survey, up = V(0, 1, 0).applyQuaternion(ship.group.quaternion), nose = V(0, 0, -1).applyQuaternion(ship.group.quaternion), stands = nb?.terrain && alt < 3e4 && Math.abs(nose.dot(upAt(nb, P.pos))) > .6;
  // Standing on its tail: from the side its arrays face. Flying: from above.
  const U = stands ? upAt(nb, P.pos) : up, from = stands ? up : nose.clone().negate(); from.addScaledVector(U, -from.dot(U)).normalize();
  const yaw = S.yaw + (stands ? .4 : .65), pitch = THREE.MathUtils.clamp(S.pitch + (stands ? .2 : .72), stands ? .02 : -1.45, 1.45), R = V().crossVectors(U, from);
  S.t = Math.min(1, S.t + dt / .9); const D = (stands ? 350 : 285) * S.zoom * Math.max(1, .95 / cam.aspect) * (1.35 - .35 * (1 - (1 - S.t) ** 3));
  const off = from.clone().multiplyScalar(Math.cos(yaw) * Math.cos(pitch)).addScaledVector(R, Math.sin(yaw) * Math.cos(pitch)).addScaledVector(U, Math.sin(pitch)).multiplyScalar(D), mid = P.pos.clone().addScaledVector(nose, 22);
  camPos.copy(mid).add(off); if (nb?.terrain && alt < 3000) { const u = upAt(nb, camPos), g = nb.R + nb.terrain.height(u) + 4, d = camPos.distanceTo(nb.pos); if (d < g) camPos.addScaledVector(u, g - d); }
  cam.quaternion.setFromRotationMatrix(m4.lookAt(V(), mid.sub(camPos), U)); shipRel.copy(P.pos).sub(camPos);
}
function setAboard(v) { if (multi.on && lock.led) lock.drop(); else lock.reset(); body.classList.remove('survey'); if (inside) inside.survey = null; ship.interior.hands.drop(); ship.setInside(v); ship.interior.group.visible = v; if (!v) transit.close(); }
// The telescope: E, Esc, C or V bring one back to where one stood, and the
// ship to where it was (the orbit view carries it along).
let gazeFrom = null;
function telescope() { const ref = nb || sys.main; gazeFrom = { I: inside, ref, rel: P.pos.clone().sub(ref.pos), q: P.q.clone(), w: P.w }; leaveInside(); gaze = true; glide = false; gz = null; P.w = 0; hudT = 0; }
function endGaze() { gaze = false; gz = null; hudT = 0; const G = gazeFrom; gazeFrom = null; if (!G) return; P.pos.copy(G.ref.pos).add(G.rel); P.q.copy(G.q); P.w = G.w; camBase.copy(P.q); inside = G.I; setAboard(true); inside.mx = inside.my = 0; lockPtr(); }
// Not from the pilot's seat: one keeps standing where one was.
let outFrom = null;
function lookOut() { const I = inside; leaveInside(); if (multi.on && !I.buck) outFrom = I; }
const CAPREACH = 4.3; // from the floor below the capsule, too
const beside = I => { I.buck = false; I.p.copy(CAPS).add(V(1.6, -1.9, 1.9)); I.boom = undefined; I.v.set(0, 0, 0); return I; };
// One seat, one pilot: once a frame, whatever brought one here.
function seatStep() {
  if (P.state === 'walk' || inside) outFrom = null; if (dead || warp || hole) return; if (gaze && multi.remote) endGaze();
  const sits = home?.real ? home.helm : P.state !== 'walk' && (inside ? inside.buck : !outFrom && !(gaze && gazeFrom)); const sat = multi.seat(sits); if (sat) homeWait = 0; if (sat) return; if (home?.real) { if (home.helm && (homeWait ||= performance.now()) && performance.now() - homeWait > 1200) { homeWait = 0; home.steer(false); multi.hint(true); } return; } // somebody else flies: a moment for them to get up
  if (inside) beside(inside); else outFrom = beside(newBody()); multi.hint(true);
}
function leaveInside() { inside = null; setAboard(false); freeExit = true; document.exitPointerLock?.(); setTimeout(() => freeExit = false, 300); camBase.copy(P.q); }
const freePtr = () => { freeExit = true; document.exitPointerLock?.(); setTimeout(() => freeExit = false, 300); };
// The stop whose floor ring one stands on or floats over.
const atStop = () => { const I = inside; if (!I || I.buck || I.ride || I.gun != null) return null; const n = nearestStop(I.p); return n.d < 1.35 ? n.id : null; };
// On a transit ring with something to use beside it: what one faces counts.
const atDesk = I => { const d = I.spot.p.clone().sub(I.p); if (d.length() < 1) return true; return d.setY(0).normalize().dot(V(0, 0, -1).applyQuaternion(I.q).setY(0).normalize()) > .72; };
function transitGo(to) { const hand = transit.shut, on = transit.walk; transit.close(); if (hand && on) { audio.tone(150, .2, .07, 'square', 120); return; }
  if (startRide(inside, hand ? climbTo(to) : to, { bad: harm.bad, climb: hand, from: transit.from })) { audio.tone(180, .5, .09, 'sine', 420); inside.eye0 = inside.view0 = null; } }
// ---------- taking, letting go of and throwing loose things (station/hands.js)
let pressAt = null, windT = 0;
// A short press lets go, a longer one winds up for a throw.
const TAP = 200, windUp = () => windT ? THREE.MathUtils.clamp((performance.now() - windT - TAP) / 900, 0, 1) : 0;
function handAct() { const I = inside, H = ship.interior.hands; if (!I || I.ride || I.buck || I.gun != null || transit.isOpen) return false; windT = 0;
  if (H.held) { H.drop(); audio.tone(300, .08, .03, 'sine', 240); return true; }
  if (H.take()) { audio.tone(520, .06, .05, 'triangle', 640); return true; } return false; }
function throwIt() { const k = windUp(); if (!k) { handAct(); return; } windT = 0; if (ship.interior.hands.throw(k)) audio.tone(260 + 160 * k, .16, .07, 'triangle', 90); }
ship.interior.hands.onset = () => audio.tone(210, .05, .06, 'sine', 120);
const thing = o => 'the ' + (o.obj.userData.what || 'thing');
// ---------- the airlock and going outside in flight (station/airlock.js, spacewalk.js)
const lock = ship.interior.lock, evaOn = () => !!inside?.eva;
lock.sound = k => { if (k === 'door') { audio.tone(95, .35, .12, 'triangle', 48); audio.tone(420, .07, .03, 'square', 210); } else audio.boom(.16, k === 'drain' ? 2600 : 1500); };
// Why the outer door must stay shut in flight, or null.
function lockShut() { if (hole || warp) return 'Not here'; if (P.state !== 'fly') return 'Not while landing'; const h = nb ? P.pos.distanceTo(nb.pos) - nb.R : 1e12;
  if (nb?.atm && Math.exp(-Math.max(h, 0) / nb.atm.H) * nb.atm.press > 1e-4) return 'Too much wind outside. Climb out of the air first'; if (nb && h < 3000) return 'Too close to the ground. Climb higher or land'; return null; }
function lockUse() { const I = inside; if (!inLock(I.p)) { toast('Step into the airlock'); return; }
  if (lock.phase === 'open' || lock.phase === 'drain') { lock.go(false); return; }
  if (P.state === 'landed') { lock.go(true, true); return; }
  const no = lockShut(); if (no) { toast(no); return; }
  glide = false; AP = null; hold = null; leaving = null; I.coast = P.w; lock.go(true); toast('Engines off · Airlock closing'); }
function evaBegin(I) { I.eva = { reel: false, t: 0 }; I.v.multiplyScalar(.5); ship.setInside(true, true); if (!lock.line) lock.clip(I.p); exterior.update(P.pos, P.pos, P.pos); }
function evaEnd(I) { I.eva = null; lock.drop(); ship.setInside(true); ship.interior.group.visible = true; I.boom = undefined; astronaut.wake.reset(); }
function reelIn() { const E = inside?.eva; if (!E) return; E.reel = !E.reel; E.stuck = 0; audio.tone(E.reel ? 160 : 120, .3, .07, 'sawtooth', E.reel ? 240 : 80); toast(E.reel ? 'The winch pulls you in · F stops it' : 'Winch stopped'); }
// The suit's flashlight, on the ground and in space: L, aimed where you look.
function suitLamp() { walk.torch = !walk.torch; toast(walk.torch ? 'Flashlight on' : 'Flashlight off'); audio.tone?.(880, .05, .03, 'square', 880); }
// Weightless aboard: the same jets as outside, in the suit's own axes.
const cabinJets = I => { if (I.buck || I.ride || I.sit || !I.jets) return null; const t = I.jets.twist; I.jets.applyQuaternion(I.body.clone().invert()); I.jets.twist = t; return I.jets; };
const evaIn = V(), evaOut = V();
// The finer parts of the hull: station metres to the ship's place and back.
const touchHull = (p, r) => { evaIn.set(p.x, p.z, -p.y).applyQuaternion(camQ); const n = exterior.shipOnly(evaIn, r); if (!n) return false; evaIn.applyQuaternion(evaOut.q); p.set(evaIn.x, -evaIn.z, evaIn.y); return true; };
evaOut.q = new THREE.Quaternion();
function evaStep(I, inp, dt) { const E = I.eva; E.t += dt; if (hole || P.state !== 'fly') { I.p.copy(LOCK.mid); I.v.set(0, 0, 0); lock.reset(); evaEnd(I); return; }
  evaOut.q.copy(camQ).invert(); exterior.update(P.pos, P.pos, P.pos);
  if (E.reel && (inp.f || inp.r || inp.u) && E.t - (E.t0 || 0) > .4 && !inLock(I.p)) { E.reel = false; toast('Winch stopped'); }
  const n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; let jets = null;
  for (let i = 0; i < n; i++) { jets = stepSpace(I, i ? { ...inp, dyaw: 0, dpitch: 0 } : inp, h, lock.line, { reel: E.reel, touch: i ? null : touchHull }); lock.line.step(V(0, -.12, .16).applyQuaternion(I.body).add(I.p), h, E.reel ? 9 : 0); }
  { const t = jets.twist || 0; E.jets = jets.multiplyScalar(5).applyQuaternion(I.body.clone().invert()); E.jets.twist = t; }
  if (E.reel && inLock(I.p) && I.p.z > LOCK.out + 1.2) { E.reel = false; lock.go(false); }
  if (lock.phase !== 'open' && lock.outer < .7) evaEnd(I); }
let bigDrone = false; // the touch button for the large one
function useSpot() { const I = inside; if (I.ride) return; if (I.eva && harm.near) return; if (healUp()) return; if (!transit.isOpen && !harm.near && eat()) return; if (I.eva && !inLock(I.p)) { reelIn(); return; } if (transit.isOpen) { transitGo(transit.take()); return; } if (harm.near) return; /* held: mends */ if (I.gun != null) { recall(); return; } if (I.buck) { leaveInside(); toast('Outside view'); return; }
  const s = I.spot, stop = atStop();
  if (s && (!stop || atDesk(I))) { if (s.act) { s.act(ship.interior.ctx); return; }
    if (s.id === 'wardrobe') fitOutfit(); else if (s.id === 'map') { freePtr(); setMode('map'); } else if (s.id === 'solar') survey(true); else if (s.id === 'gaze') { if (P.state === 'fly' && target && !target.star) { if (multi.guest) toast('Telescope: only for the host'); else if (multi.remote) multi.hint(true); else { telescope(); toast('Telescope on ' + target.name); } } else toast(target ? 'The telescope needs a planet or moon as waypoint, in flight' : 'Choose a waypoint first: T or the map'); }
    else if (s.id === 'hatch') lockUse(); else if (s.id.startsWith('turret')) { const n = +s.id.slice(6), o = atGun(n, others('in'), roomAt); if (o) { toast(`${o.name} sits here`); return; } launch(n, keys.ShiftLeft || keys.ShiftRight || bigDrone ? 'large' : 'small'); bigDrone = false; }
    return; }
  if (stop) { transit.open(stop, harm.damage.any ? harm.damage : null); return; }
  if (handAct()) return; if (pickRipe()) return; if (play.mend()) return;
  toast('Nothing to use here'); }
// ---------- our own drones: bays.js counts them, rc.js flies one, here they meet the world
const leadEl = document.createElement('div'); leadEl.id = 'lead'; document.body.append(leadEl);
// What flies about the ship, in its own metres (the defence hub shows it).
const contacts = () => { if (!HOST.on) return []; const q = ship.group.quaternion.clone().invert(); return bots.contacts(P.pos).map(c => { const v = plan(c.v.applyQuaternion(q)); return { x: v.x, y: v.y, z: v.z, hostile: c.hostile, far: c.far, kind: c.kind }; }); };
let foeNear = false, foeT = 0; const nearFoe = () => { const t = performance.now(); if (t > foeT) { foeT = t + 250; foeNear = scopeSurvey(contacts()).alarm; } };
const plan = v => v.set(v.x, -v.z, v.y), DECKS = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2), homeQ = new THREE.Quaternion(); // the decks lie across the way of flight
// All round; the view goes with the barrels, which stop or rise where the ship is in the way.
const rack = new Rack(), rcTurn = { x: 0, y: 0 }; let rackVer = -1;
const bays = new Bays(), rcView = new RcView(document.body), rcMates = new Map(), homing = []; let rc = null, rcEnd = 0, rcTold = 0, bayTold = 0, bayVer = -1, rcVoice = null;
// From here on one sees through it. g: the bay it left, or null for the rover's.
function rcStart(g) {
  rcEnd = 0; rcTurn.x = rcTurn.y = 0; for (const k of ['handFire', 'rcRocket', 'KeyH']) keys[k] = false; if (g !== null) { inside.gun = g; inside.mx = inside.my = 0; ship.setInside(false); ship.interior.group.visible = false; } else walk.orbit = null;
  body.classList.add('rc'); flashC.set(1, 1, 1); flash = .5; hudT = 0;
}
// g: the bay, 0..3. One key starts a small one, with Shift the large one.
const bayWait = k => `${Math.ceil((1 - bays.progress(k)) * EVERY[k])} s`, bayHint = g => ['small', 'large'].map(k => { const n = bays.n[placeOf(g, k)]; return `${k === 'large' ? 'Shift+E large' : 'Small'} ${n > 0 ? '×' + n : 'in ' + bayWait(k)}`; }).join(' · ');
const planPoint = p => fromShip(V(p.x, p.z, -p.y).divideScalar(SCALE)), planDir = d => V(d.x, d.z, -d.y).applyQuaternion(ship.group.quaternion);
const rcFrame = d => d.space || !nb?.terrain ? { p: P.pos, q: ID0 } : { p: nb.pos, q: nb.terrain.q }, ID0 = new THREE.Quaternion();
const rcWorld = (d, p = d.p) => { const f = rcFrame(d); return p.clone().applyQuaternion(f.q).add(f.p); };
function bayTake(i) { if (!bays.take(i)) return false; if (multi.guest) multi.send('bay', { do: 'take', i }); return true; }
function bayBack(i) { bays.back(i); if (multi.guest) multi.send('bay', { do: 'back', i }); }
function launch(g, kind = 'small') {
  const i = placeOf(g, kind);
  const I = inside; if (!I || I.gun != null || rc || !play.can('bays')) return; if (warp || P.state === 'fly' && P.w > 3e6) { toast('Too fast for a drone'); return; }
  if (!bayTake(i)) { toast(`${DRONES[kind].name}: next one in ${bayWait(kind)}`); audio.tone(170, .12, .05, 'square', 130); return; }
  const bay = ship.bays[g], space = P.state !== 'landed' || !nb?.terrain, w = planPoint(bay.start), out = planDir(bay.out), up = planDir(bay.up), q = new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(V(), out, up));
  if (space) rc = new RcDrone(kindOf(i), i, true, w.sub(P.pos), q); else { const qi = nb.terrain.qi; rc = new RcDrone(kindOf(i), i, false, w.sub(nb.pos).applyQuaternion(qi), qi.clone().multiply(q)); }
  rc.v.copy(out).multiplyScalar(14); if (!space) rc.v.applyQuaternion(nb.terrain.qi); rcStart(g); audio.boom(.3, 900); audio.tone(240, .5, .08, 'sawtooth', 900); if (!document.pointerLockElement) lockPtr(); hudT = 0;
}
// From the rover: over its own nose, the signal comes from there. The rider stays in the saddle.
const rcBase = () => rc?.rover ? walk.pos : P.pos, rackHint = () => ['small', 'large'].map(k => `${k === 'large' ? 'Shift+E large' : 'Small drone'} ${rack.n[k] > 0 ? '×' + rack.n[k] : 'in ' + rack.wait(k) + ' s'}`).join(' · ');
function launchRover(kind) {
  if (rc || P.state !== 'walk' || !walk.rover || inside || dead || warp || !nb?.terrain) return; if (cave) { toast('No room for a drone in here'); return; }
  if (!rack.take(kind)) { toast(`${DRONES[kind].name}: next one in ${rack.wait(kind)} s`); audio.tone(170, .12, .05, 'square', 130); return; }
  const u = upAt(nb, walk.pos), f = walk.fwd.clone().addScaledVector(u, -walk.fwd.dot(u)).normalize().applyAxisAngle(u, walk.yaw), qi = nb.terrain.qi, q = new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(V(), f, u));
  rc = new RcDrone(kind, -1, false, walk.pos.clone().addScaledVector(u, 2.6).addScaledVector(f, 1.5).sub(nb.pos).applyQuaternion(qi), qi.clone().multiply(q)); rc.rover = true; rc.v.copy(f).multiplyScalar(6).addScaledVector(u, 9).applyQuaternion(qi);
  rcEnd = 0; rcTurn.x = rcTurn.y = 0; walk.orbit = null; walk.jumpPressed = false; for (const k in keys) keys[k] = false; body.classList.add('rc'); flashC.set(1, 1, 1); flash = .5; audio.boom(.3, 900); audio.tone(240, .5, .08, 'sawtooth', 900); if (!document.pointerLockElement) lockPtr(); hudT = 0;
}
// Back from the picture to the chair. how: 'home' it flies back by itself, 'lost' it is gone.
function rcClose(how) {
  const d = rc; if (!d) return; rc = null; post.u.uRc.value.set(0, 0, 0); body.classList.remove('rc'); rcView.draw(d, { on: false }); keys.handFire = keys.rcRocket = false; rcSound(null); if (multi.on) multi.send('rc', how === 'lost' ? { boom: 1 } : {});
  if (inside && !d.rover) { inside.gun = null; inside.mx = inside.my = 0; inside.boom = undefined; ship.setInside(true); ship.interior.group.visible = true; }
  if (how === 'home') { homing.push({ i: d.rover ? d.kind : d.bay, t: Math.min(60, 2 + (d.far || 0) / (d.D.boost * (d.space ? IN_SPACE : 1))) }); toast('It flies back by itself'); }
}
const recall = () => { if (rcEnd) return; rcClose('home'); };
function rcHurt(a) { if (!rc || rcEnd) return; audio.boom(.3, 420); if (rc.hurt(a)) rcCrash(); }
function rcCrash() { if (!rc || rcEnd) return; rcEnd = 1.5; bots.rcBoom(rc.space ? null : nb, rcWorld(rc), rc.D.ram, false); shake = .6; }
const rcTargets = () => [...(rc && !rcEnd ? [{ id: 'rc', kind: 'drone', pos: rcWorld(rc), r: rc.D.r * (rc.space ? 4 : 1) }] : []), ...(multi.host ? [...multi.peers.entries()].filter(([, p]) => p.rc && performance.now() - p.rc.t < 1000).map(([id, p]) => ({ id: 'rc:' + id, kind: 'drone', pos: rcMatePos(p.rc), r: DRONES[p.rc.k].r })).filter(q => q.pos) : [])];
// What is solid on the way from a to b (in the drone's frame): 0..1, or -1.
function rcHit(a, b) {
  const wa = rcWorld(rc, a), wb = rcWorld(rc, b); { const h = rc.t > .8 && harm.strike(wa.clone().sub(P.pos), wb.clone().sub(P.pos)); if (h) return h.t; }
  if (!rc.space) { const g = groundHit(nb, a, b); if (g >= 0) return g; const e = wb.clone().sub(nb.pos); return props.collide(e, rc.D.r) ? 1 : -1; }
  for (const o of bodies) { const d = wb.distanceTo(o.pos), top = o.R + Math.max(0, o.hMax || 0); if (d < top + 50 && d < o.R + (o.terrain ? o.terrain.height(upAt(o, wb)) : 0)) return .5; } return -1;
}
function rcEye(I, dt) {
  const d = rc, cq = camQ.clone().multiply(ship.interior.group.quaternion); if (!d) { I.gun = null; return cabinView(I, ship.interior, dt, walk.pov); }
  const { eyeW, wq } = rcFly(d, dt, I.mx, I.my); I.mx = I.my = 0;
  const l = eyeW.sub(P.pos).applyQuaternion(camQ.clone().invert()); return { feet: I.p.clone(), eye: V(l.x, -l.z, l.y), view: cq.invert().multiply(wq), visible: false };
}
// One frame of flight, from the bay or from the rover. mx, my: the mouse since. Gives back the lens: place and turn in the world.
function rcFly(d, dt, mx, my) {
  const frame = rcFrame(d), ok = helpHidden() && !paused && !dead, sk = keys.ShiftLeft || keys.ShiftRight;
  if (dead || warp || hole || !d.space && (!nb?.terrain)) { setTimeout(() => rcClose('home')); }
  if (rcEnd) { if ((rcEnd -= dt) <= 0) { rcEnd = 0; setTimeout(() => { rcClose('lost'); toast('Drone lost'); }); rcEnd = 1e-6; } }
  else { const s = fingers?.stick, inp = { f: ok ? (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) || s?.y || 0 : 0, r: ok ? (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) || s?.x || 0 : 0, u: ok ? (keys.Space ? 1 : 0) - (keys.KeyX ? 1 : 0) : 0, roll: (keys.KeyQ ? 1 : 0) - (keys.KeyR ? 1 : 0), boost: !!sk, dyaw: -mx * .0021, dpitch: -my * .0021 };
    const n = Math.max(1, Math.ceil(dt / .02)); let end = null; for (let i = 0; i < n && !end; i++) end = d.step(dt / n, i ? { ...inp, dyaw: 0, dpitch: 0 } : inp, rcHit);
    const w = rcWorld(d); if (end || bots.rcTouch(d.space ? null : nb, w, d.D.r)) rcCrash(); else {
      // Along the picture, which leans with the flight, and over the ground to what the cross was on: only the speed that way adds to the shot's.
      const q = frame.q.clone().multiply(d.view), dir = V(0, 0, -1).applyQuaternion(q), v = d.v.clone().applyQuaternion(frame.q); if (!d.space) v.copy(dir).multiplyScalar(Math.max(0, d.v.clone().applyQuaternion(frame.q).dot(dir))); const side = d.kind === 'large' ? (d.ammo % 2 ? 1 : -1) * .3 : 0, from = () => rcWorld(d).add(V(side, -.32, -d.D.r).applyQuaternion(q)), eyeAt = rcWorld(d).add(V(0, 0, -d.D.r * .55).applyQuaternion(q)), to = eyeAt.addScaledVector(dir, d.space ? 1500 : 150).sub(from()).normalize(), b = d.space ? null : nb;
      const g = ok && d.fire(keys.handFire); if (g) { ledger.shot(); bots.rcShot(b, from(), to, v, g); shake = Math.max(shake, d.kind === 'large' ? .05 : .02); } if (ok && d.rocket(keys.rcRocket || keys.KeyH)) { ledger.shot(); bots.rcShot(b, from(), to, v, 'rocket'); audio.boom(.25, 900); }
      d.far = w.distanceTo(rcBase()); if (d.lost(d.far)) { setTimeout(() => { rcClose('home'); toast('Signal lost'); }); } } }
  // The way home on the picture, the state of the link.
  const wq = frame.q.clone().multiply(d.view), eyeW = rcWorld(d).add(V(0, 0, -d.D.r * .55).applyQuaternion(wq)), h = rcBase().clone().sub(eyeW).applyQuaternion(wq.clone().invert()), noise = rcEnd ? 1 : d.noise(d.far || 0);
  post.u.uRc.value.set(2, noise, 0); rcSound(d, noise); rcView.draw(d, { on: true, noise, far: d.far || 0, home: shipPlain(h, d.space) ? null : Math.atan2(h.x, h.y), warn: rcEnd ? 'NO SIGNAL' : noise > .6 ? 'WEAK SIGNAL' : '', len: dist });
  if (multi.on && performance.now() - rcTold > 90) { rcTold = performance.now(); if (!rcEnd) multi.send('rc', { k: d.kind, b: d.space ? null : nb.name, p: d.p.toArray(), q: d.q.toArray(), v: d.v.toArray() }); }
  return { eyeW, wq };
}
// Its motors, as the microphone on board hears them.
function rcSound(d, noise = 0) {
  const x = audio.x; if (!x || !audio.out) return; if (!d) { if (rcVoice) rcVoice.g.gain.setTargetAtTime(0, x.currentTime, .06); return; }
  if (!rcVoice) { const g = x.createGain(), f = x.createBiquadFilter(), a = x.createOscillator(), b = x.createOscillator(), n = x.createBufferSource(), ng = x.createGain(); a.type = b.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = .7; g.gain.value = 0; ng.gain.value = 0; n.buffer = audio.noise; n.loop = true; a.connect(f); b.connect(f); f.connect(g); n.connect(ng); ng.connect(g); g.connect(audio.out); a.start(); b.start(); n.start(); rcVoice = { g, f, a, b, ng }; }
  const t = x.currentTime, k = d.thrust + d.boost * .6, base = d.kind === 'small' ? 210 : 92, { g, f, a, b, ng } = rcVoice; a.frequency.setTargetAtTime(base * (1 + k * .8), t, .05); b.frequency.setTargetAtTime(base * (1.013 + k * .83), t, .05); f.frequency.setTargetAtTime(base * 5 * (1 + k), t, .05); ng.gain.setTargetAtTime(.05 + noise * .8, t, .05); g.gain.setTargetAtTime(.05, t, .08);
}
// Drones of the others: seen where they say.
const mateMarks = new MateMarks(document.body);
// Where the others are: on foot, outside, or the drone one of them flies; aboard the ship's plan shows it.
function mateMarksStep() {
  const l = []; if (multi.on && mode === 'flight' && !dead && !warp) for (const [id, p] of multi.peers) { const D = rcMates.get(id), n = p.now; if (D) l.push({ name: p.name, rel: D.root.position, drone: true }); if (n && p.where && (n.k === 'walk' || n.f & FLAG.eva || (P.state === 'walk' || rc || evaOn()) && !D)) l.push({ name: p.name, rel: p.where, drone: false }); }
  mateMarks.draw(l, cam, innerWidth, innerHeight);
}
const rcMatePos = s => { const v = V().fromArray(s.v).multiplyScalar(Math.min(.4, (performance.now() - s.t) / 1000)).add(V().fromArray(s.p)); if (s.b === null) return v.add(P.pos); const b = bodies.find(o => o.name === s.b); return b?.terrain ? v.applyQuaternion(b.terrain.q).add(b.pos) : null; };
function rcOtherEnd(p) { const s = p.rc, w = s && rcMatePos(s); if (w) bots.rcBoom(s.b === null ? null : nb, w, DRONES[s.k].ram, true); }
function rcMatesStep() {
  for (const [id, p] of multi.peers) { const s = p.rc, w = s && performance.now() - s.t < 2500 && rcMatePos(s); let m = rcMates.get(id); if (!w || m && m.k !== s.k) { if (m) { scene.remove(m.root); rcMates.delete(id); } if (!w) continue; m = null; } if (!m) { m = { k: s.k, ...buildDrone(s.k), q: new THREE.Quaternion().fromArray(s.q), at: null }; rcMates.set(id, m); scene.add(m.root); }
    const b = s.b === null ? null : bodies.find(o => o.name === s.b), q = new THREE.Quaternion().fromArray(s.q); if (b) q.premultiply(b.terrain.q); m.q.slerp(q, .25); const r = w.sub(camPos); m.at = m.at ? m.at.lerp(r, .4) : r.clone(); m.root.position.copy(r); m.root.quaternion.copy(m.q); m.update(clock.value, { thrust: .6, boost: 0 }); }
  for (const id of [...rcMates.keys()]) if (!multi.peers.has(id)) { scene.remove(rcMates.get(id).root); rcMates.delete(id); }
}
function bayStep(dt) {
  if (rcBack && !warp && !dead && mode === 'flight') { const o = rcBack; rcBack = null; restoreRc(o.a, o.back); }
  if (!paused && !warp && mode !== 'title') { const k = rack.step(dt); if (k && P.state === 'walk' && walk.rover) toast(`${DRONES[k].name} on the rover ready`); } if (rackVer !== rack.version) { rackVer = rack.version; roverRack.show(rack.n); }
  if (rc?.rover && (P.state !== 'walk' || !walk.rover || inside || mode !== 'flight' && mode !== 'map')) rcClose('home');
  bays.follow = multi.guest; if (!paused && !warp && mode !== 'title') bays.step(dt); ship.interior.bays = bays;
  for (let i = homing.length - 1; i >= 0; i--) if ((homing[i].t -= dt) <= 0) { const h = homing[i].i; if (typeof h === 'string') rack.back(h); else bayBack(h); homing.splice(i, 1); }
  let fresh; for (const n of bays.news()) { fresh = n.bay; const D = DRONES[n.kind]; toast(`${D.name} ready`); say(`${D.name} ready.`); [660, 880, 1320].forEach((f, i) => setTimeout(() => audio.tone(f, .22, .07, 'triangle', f), i * 110)); }
  if (bayVer !== bays.version) { bayVer = bays.version; ship.dock(bays.n); bayTold = 0; } if (multi.host && multi.on && performance.now() - bayTold > 3000) { bayTold = performance.now(); multi.send('bays', { ...bays.save(), new: fresh }); } else if (multi.host && multi.on && fresh !== undefined) multi.send('bays', { ...bays.save(), new: fresh });
  rcMatesStep(); mateMarksStep();
}
function leadStep(on) { let s = 0;
  if (on && HOST.on) { const dir = V(0, 0, -1).applyQuaternion(cam.quaternion), w = bots.leadMark(camPos.clone(), dir, WEAPONS[rc.D.gun]), v = w && w.clone().applyQuaternion(cam.quaternion.clone().invert()); if (v && v.z < 0 && w.angleTo(dir) > 1e-4) { const t = Math.tan(cam.fov * Math.PI / 360); s = 1; leadEl.style.transform = `translate(${(1 - v.x / v.z / t / cam.aspect) / 2 * innerWidth}px,${(1 + v.y / v.z / t) / 2 * innerHeight}px)`; } }
  leadEl.className = s ? 'on' : ''; }
function buckle() { const I = inside; if (!I || I.ride || I.gun != null) return; if (I.sit) { standUp(I); return; } if (!I.buck && !I.eva && I.p.distanceTo(CAPS) >= CAPREACH) { const s = seatNear(ship.interior.seats, I.p, seatTaken); if (s) { sitDown(I, s); audio.tone(150, .12, .06, 'sine', 90); return; } } if (I.buck) { beside(I); toast(I.weight ? 'Unbuckled. You stand in the felt gravity' : 'Unbuckled. WASD pushes you where you look, Space up, X down, Shift harder, Q R roll'); } else if (I.p.distanceTo(CAPS) < CAPREACH) { if (multi.passenger && multi.pilot) { multi.hint(true); return; } I.buck = true; I.boom = undefined; toast('Buckled in'); } else toast('Go to the capsule in the cockpit to buckle in'); }
function showParked(pose,b,dt){
  rover.position.copy(b.pos).sub(camPos).add(pose.pos);
  rover.quaternion.copy(pose.q);
  rover.visible=rover.position.lengthSq()<1000**2;
  rover.drive(dt,0,false,0,0,0,true);
}
function stepOut() { if (elev.out > .99 && nb?.terrain) { stepOutDeck(); return; } hudT=0; walk.swimming=walk.diving=false; walk.orbit=null; const u = upAt(nb, P.pos), s = V(0, -1, 0).applyQuaternion(P.q); s.addScaledVector(u, -s.dot(u)).normalize(); const p = P.pos.clone().addScaledVector(s, 2.7 * SCALE), v = upAt(nb, p); setAboard(false); inside = null; walk.pos.copy(nb.pos).addScaledVector(v, nb.R + nb.terrain.height(v) + 1.75); walk.fwd.copy(s); walk.yaw = 0; walk.pitch = 0; walk.boom = 4.5; walk.turn = 0; walk.rover=walk.home=walk.spaceHeld=false; walk.jumpPressed=walk.flying=false; walk.grace=0; walk.pack=undefined; walk.ignition=0; walk.liftSign=0; walk.velocity.set(0,0,0); walk.footing=null; walk.grounded=true; walk.vy = 0; P.state = 'walk'; lockPtr(); if (nb.weather.length) gain('planet'); saveNow(); toast('Space jump · Press again for jets · R rover · B board'); }
// ---------- the airlock deck and the glass lift to the ground
// out: 0 stowed .. 1 deployed (rolls out after touchdown, in before lift-off);
// car: 0 at the deck .. 1 at the ground; len: deck to ground, ship units.
const elev = { out: 0, car: 1, len: 4.8, door: 0, ride: null, dwell: 0, armed: true, moving: false };
const shipQi = () => ship.group.quaternion.clone().invert();
// A world point in ship units (+z toward the engines, i.e. down when standing).
const toShip = p => p.clone().sub(P.pos).applyQuaternion(shipQi()).divideScalar(SCALE);
const fromShip = l => l.clone().multiplyScalar(SCALE).applyQuaternion(ship.group.quaternion).add(P.pos);
// Deck-relative height of the ground below a point beside the tube (units).
function elevDepth(x, y) { const W = fromShip(V(x, y, LIFT.zd)), d = W.clone().sub(nb.pos), r = d.length(); d.divideScalar(r); return (r - nb.R - nb.terrain.height(d)) / SCALE; }
// Ground under each landing foot: how far the piston must run (units along
// the strut, which leans .62 rad) and the ground's normal there, ship frame.
const legGround = [];
function legStep(dt) {
  const near = nb?.terrain && (P.state === 'landed' || P.state === 'walk' || (P.state === 'descend' && P.pos.distanceTo(nb.pos) - nb.R < 400));
  if (!near) { legGround.length = 0; return; }
  if ((legStep.t = (legStep.t || 0) - dt) > 0 && legGround.length) return; legStep.t = .2;
  const qi = shipQi(), hAt = d => nb.R + nb.terrain.height(d);
  for (let i = 0; i < ship.legCount; i++) {
    const rel = e => fromShip(ship.footAt(i, e)).sub(nb.pos), gap = e => { const p = rel(e), r = p.length(); return r - hAt(p.divideScalar(r)); };
    const e = strutReach(gap), d = rel(e).normalize();
    // Normal from the slope over 2 m around the foot.
    const t1 = V(1, 0, 0).cross(d); if (t1.lengthSq() < .01) t1.set(0, 1, 0).cross(d); t1.normalize(); const t2 = d.clone().cross(t1), k = 2 / nb.R;
    const h1 = hAt(d.clone().addScaledVector(t1, k).normalize()) - hAt(d.clone().addScaledVector(t1, -k).normalize());
    const h2 = hAt(d.clone().addScaledVector(t2, k).normalize()) - hAt(d.clone().addScaledVector(t2, -k).normalize());
    const n = d.clone().multiplyScalar(4).addScaledVector(t1, -h1).addScaledVector(t2, -h2).normalize().applyQuaternion(qi);
    legGround[i] = { e, n };
  }
}
function elevStep(dt) {
  legStep(dt);
  const ground = (P.state === 'landed' || P.state === 'walk') && nb?.terrain && !dead;
  elev.out = ground ? Math.min(1, elev.out + dt / 4) : Math.max(0, elev.out - dt / 1.6);
  // One and the same deck, door and lift for everybody: the host's, a little eased.
  const theirs = multi.guest && ground && multi.track.newest?.s === 'landed' ? multi.track.newest.el : null; if (theirs) { elev.out = Math.abs(theirs[0] - elev.out) > .3 ? theirs[0] : elev.out + (theirs[0] - elev.out) * Math.min(1, dt * 8); if (multi.crew.lift === null && !elev.ride && !elev.moving) elev.car += (theirs[1] - elev.car) * Math.min(1, dt * 12); }
  if (ground && (elev.sampled = (elev.sampled || 0) - dt) <= 0) {
    // The plinth stands 30 cm above the highest ground under it.
    elev.sampled = .5; let hi = Infinity;
    for (let k = 0; k < 13; k++) { const a = k * Math.PI * 2 / 12, rr = k ? LIFT.plinth * 1.05 : 0; hi = Math.min(hi, elevDepth(Math.cos(a) * rr, LIFT.y + Math.sin(a) * rr)); }
    elev.len = Math.max(.3, hi - .3 / SCALE);
    elev.drop = Math.max(0, elevDepth(0, LIFT.y - LIFT.plinth - LIFT.ramp * .95) - elev.len);
  }
  let near = false;
  if (P.state === 'walk' && !walk.rover) { const l = toShip(walk.pos); near = Math.hypot(l.x, l.y + LIFT.door) * SCALE < 7 && Math.abs(l.z - LIFT.zd) * SCALE < 5; }
  if (multi.on && multi.crew?.feet) for (const f of multi.crew.feet) { const l = toShip(f.clone().add(camPos)); near ||= Math.hypot(l.x, l.y + LIFT.door) * SCALE < 7 && Math.abs(l.z - LIFT.zd) * SCALE < 5; }
  elev.door += ((near && elev.out > .99 ? 1 : 0) - elev.door) * Math.min(1, dt * 4);
  // No grass through the plinth or the ramp.
  const gu = props.grass?.material.uniforms.uClear?.value;
  if (gu) { const on = elev.out > .3 && nb?.terrain; for (const [k, y] of [[0, LIFT.y], [1, LIFT.y - LIFT.plinth - LIFT.ramp * .55]]) { const c = fromShip(V(0, y, LIFT.zd + elev.len)).sub(camPos); gu[k].set(c.x, c.y, c.z, on ? (k ? LIFT.ramp * .62 : LIFT.plinth * 1.15) * SCALE : 0); } }
  // The lift-house doors stand open while the capsule waits at the top.
  const cabWant = elev.out > .99 && elev.car < .004 && !elev.leaving ? 1 : 0;
  elev.cab = THREE.MathUtils.clamp((elev.cab || 0) + Math.sign(cabWant - (elev.cab || 0)) * dt * 4, 0, 1);
  ship.setLift({ out: elev.out, len: elev.len, car: elev.car, door: Math.max(elev.door, inside || multi.on ? lock.outer : 0), moving: elev.moving, drop: elev.drop || 0, cab: elev.cab });
}
// The walker and the capsule, after the suit's own step. Step into the
// capsule and stand: it goes to the other end. Stand on the empty landing
// and it comes to you. Heights are deck-relative, +down, ship units.
// Shown right of the view after a hard landing: what that fall would have
// done to a person. The suit takes most of it.
function fallHit(f) {
  suitOf().hurt = 0; const a = fallHurt(f.speed, f.water); shake = Math.max(shake, Math.min(.7, a * .012)); flashC.set(1, .2, .1); flash = Math.max(flash, Math.min(.14, .03 + a * .002));
  pain('Fell too hard', a);
  if (bots.hurtSuit(a)) { if (cave || P.state !== 'walk') { bots.suit.hp = 8; return; } bots.suit.hp = 100; carried(); toBed(); }
}
const falls = new FallWatch();
function fallHud() {
  if (falls.fresh) { falls.fresh = false; if (falls.shown) fallHit(falls.shown); }
  const e = $('#fall'), f = P.state === 'walk' && !walk.rover && !dead && !inside ? falls.shown : null;
  if (P.state !== 'walk') { falls.reset(); falls.shown = null; }
  e.classList.toggle('on', !!f); if (!f) return;
  const key = [f.level, Math.round(f.speed), Math.round(f.height), f.water].join(); if (e.dataset.k === key) return; e.dataset.k = key;
  e.classList.toggle('lethal', f.level === 2);
  e.setAttribute('aria-label', `${f.level === 2 ? 'Lethal' : 'Injury-risk'} fall: ${Math.round(f.speed)} metres per second`);
  e.innerHTML = `${icon(f.level === 2 ? 'skull' : 'injury')}<div><b>${Math.round(f.speed)}<small> m/s</small></b><p>${icon(f.water ? 'water' : 'drop')}${Math.max(1, Math.round(f.height))} m</p></div>`;
}
function elevRide(dt) {
  elev.moving = false; walk.liftView = null;
  if (P.state !== 'walk' || walk.rover || elev.out < .99) { elev.ride = null; return; }
  const l = toShip(walk.pos), feet = l.z - LIFT.zd + 1.75 / SCALE, carZ = elev.car * elev.len;
  const col = Math.hypot(l.x, l.y - LIFT.y) < LIFT.cr * .95;
  // Leaving the top, the capsule first waits for the lift-house doors to shut.
  const moveCar = to => { elev.leaving = to > .5; if (to > .5 && elev.car < .004 && (elev.cab || 0) > .02) { elev.moving = true; return false; }
    // Soft at both ends (station/motion.js); an empty capsule may hurry.
    const m = elev.len * SCALE; if (Math.abs(to - elev.car) * m < .01) { elev.car = to; return true; }
    const T = liftTime(m, elev.ride ? 30 : 60), u = THREE.MathUtils.clamp(unsmooth(elev.car) + Math.sign(to - elev.car) * dt / T, 0, 1);
    elev.car = smooth(u); elev.moving = true; return Math.abs(to - elev.car) * m < .01; };
  if (elev.ride) {
    const done = moveCar(elev.ride.to), z = elev.car * elev.len;
    const p = V(THREE.MathUtils.clamp(l.x, -.4 / SCALE, .4 / SCALE), LIFT.y + THREE.MathUtils.clamp(l.y - LIFT.y, -.4 / SCALE, .4 / SCALE), LIFT.zd + z - 1.75 / SCALE);
    // Drop any footing anchor: it would pull the rider back to where they boarded.
    walk.pos.copy(fromShip(p)); walk.velocity.set(0, 0, 0); walk.vy = 0; walk.grounded = true; walk.footing = null;
    // The chase view holds still outside the glass, level with the rider.
    if (!done) walk.liftView = fromShip(V(3.6 / SCALE, LIFT.y - 5.2 / SCALE, p.z - .4 / SCALE));
    if (done) { elev.ride = null; elev.stay = true; audio.tone(330, .2, .06, 'sine', 330); toast(elev.car < .5 ? 'Airlock deck · walk through the door to board' : 'Ground level · down the ramp'); }
    return;
  }
  if (!col) { elev.dwell = 0; elev.stay = false;
    // Waiting on the deck at the lift-house doors calls the capsule up.
    const H = LIFT.house, front = LIFT.y + H.y;
    if (Math.abs(l.x) < H.x && l.y > front - .26 / SCALE && l.y < front + 2.6 / SCALE && Math.abs(feet) * SCALE < 1.5) moveCar(0); }
  else {
    const onCar = Math.abs(feet - carZ) * SCALE < 1.2;
    if (onCar && !elev.stay) { if ((elev.dwell += dt) > .25) { elev.ride = { to: elev.car > .5 ? 0 : 1 }; audio.tone(220, .25, .07, 'sine', 440); } }
    else if (!onCar) { elev.dwell = 0; elev.stay = false; moveCar(feet < elev.len / 2 ? 0 : 1); }
  }
  // At the door: aboard. Stepping out arms it again once clear of the door.
  const atDoor = Math.abs(l.x) < 1.8 / SCALE && l.y > -LIFT.door - .8 / SCALE && l.y < -LIFT.door + 1.3 / SCALE && Math.abs(feet) * SCALE < 1.5;
  if (!atDoor && Math.hypot(l.x, l.y + LIFT.door) * SCALE > 2.5) elev.armed = true;
  if (atDoor && elev.armed) { elev.armed = false; board(); }
}
const footDist = () => Math.min(walk.pos.distanceTo(P.pos.clone().addScaledVector(upAt(nb, P.pos), 1.75 - LH - (P.landing?.lift || 0))), elev.out > .99 ? walk.pos.distanceTo(fromShip(V(0, -LIFT.door, LIFT.zd - 1.75 / SCALE))) : Infinity);
function stepOutDeck() { hudT=0; walk.swimming=walk.diving=false; walk.orbit=null; setAboard(false); inside = null;
  // A few metres out on the deck, so the camera behind starts outside the hull.
  walk.pos.copy(fromShip(V(0, -LIFT.door - 1.6 / SCALE, LIFT.zd - 1.75 / SCALE))); const s = V(0, -1, 0).applyQuaternion(ship.group.quaternion), u = upAt(nb, walk.pos); s.addScaledVector(u, -s.dot(u)).normalize();
  walk.fwd.copy(s); walk.yaw = 0; walk.pitch = 0; walk.boom = 1.6; walk.turn = 0; walk.rover=walk.home=walk.spaceHeld=false; walk.jumpPressed=walk.flying=false; walk.grace=0; walk.pack=undefined; walk.ignition=0; walk.liftSign=0; walk.velocity.set(0,0,0); walk.footing=null; walk.grounded=true; walk.vy = 0;
  P.state = 'walk'; elev.armed = false; elev.car = 0; lockPtr(); if (nb.weather.length) gain('planet'); saveNow(); toast('Airlock deck · step into the glass lift to go down'); }
function board(direct = false) { if(cave || walk.diving) {toast(cave?'E · Return to the entrance':'Surface first');return;} if (footDist() > 90) { toast('Too far from the ship: ' + dist(footDist())); return; } goInside(direct ? 'pilot' : 'hatch'); saveNow(); say('Welcome aboard'); }

// ---------- flight
let gz = null, beamHits = 0, beamWas = false, coronaT = 0, holeT = 0, jetT = 0, scanT = 0, hudT = 0, envT = 0, wx = { k: 'clear', i: 0, f: 0 }, lit = 0;
// No objectives for now: discoveries no longer award lights.
function gain() {}
// Far from every world, as far from the star as body b is: its light, and no weight. The station of the creator begins there.
const pullAt = p => { const g = V(); for (const b of bodies) { const r = b.pos.clone().sub(p), d = Math.max(r.length(), b.R); g.addScaledVector(r, GN * (b.mass ||= bodyMass(b)) / d ** 3); } return g.length(); };
function openSpace(b) { const main = sys.main, all = bodies.filter(q => q.kind === 'rock' || q.kind === 'gas'), by = q => q.pos.distanceTo(main.pos); b = all.includes(b) ? b : all.find(q => ['terran', 'mesa', 'fungal', 'exotic'].includes(q.type)) || all[0]; const d = Math.max(b ? by(b) : 0, main.R * 60, safeR(main) * 3); let best = null, far = -1;
  for (let i = 0; i < 48; i++) { const u = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), i * TAU / 48); u.y = .35; const p = main.pos.clone().addScaledVector(u.normalize(), d), near = Math.min(...bodies.filter(q => q !== main).map(q => q.pos.distanceTo(p)), Infinity); if (near > far) { far = near; best = p; } }
  P.pos.copy(best); P.ref = target = main; m4.lookAt(V(), main.pos.clone().sub(best).normalize().applyAxisAngle(V(0, 1, 0), .8), V(0, 1, 0)); P.q.setFromRotationMatrix(m4); F.set(0, 0, -1).applyQuaternion(P.q); head = null; lockCourse(); P.w = 0; P.drift.set(0, 0, 0); }
function backToOrbit(near0) { dead = 0; bots.clear(); ship.group.visible = true; const b = bodies.includes(near0) ? near0 : sys.main, k0 = b.kind === 'star' ? 4 : b.kind === 'blackhole' || b.kind === 'quasar' ? 24 : b.kind === 'pulsar' ? 200 : 2.4; const u = b.sunDir && b.sunDir.lengthSq() ? b.sunDir.clone().applyAxisAngle(V(0, 1, 0), .8) : V(.3, .25, 1).normalize(); P.pos.copy(b.pos).addScaledVector(u, Math.max(b.R * k0, safeR(b) * 1.5)); m4.lookAt(P.pos, b.pos, V(0, 1, 0)); P.q.setFromRotationMatrix(m4); F.set(0, 0, -1).applyQuaternion(P.q); head = null; lockCourse(); P.w = 0; P.drift.set(0, 0, 0); P.hull = 100; P.inv = 3; P.state = 'fly'; P.thr = 0; hold = null; EN.last = 0; EN.skip = true; if (studio()) openSpace(b); trails.reset(); }
function die(why, more = '') { if (dead || warp || multi.guest) return; harm.reset(); if (studio()) { flashC.set(1, .9, .8); flash = .8; backToOrbit(nb || sys.main); toast('The station is back in open space'); return; } if (inside) leaveInside(); site = null; leaving = null; dead = 1; flashC.set(1, .9, .8); flash = 1.2; audio.boom(.9, 900); ship.group.visible = false; glide = gaze = false; const near0 = nb || sys.main, all = shipPains.reduce((s, q) => s + q.a, 0), sum = {}; if (why === 'shot') for (const q of shipPains) sum[q.by] = (sum[q.by] || 0) + q.a / all; const by = Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 4); if (multi.on) { multi.send('run', ledger.run); multi.send('end', { why, more, by }); }
  setTimeout(() => theEnd(why, more, by), 1100); respawn = () => backToOrbit(near0); }
function ascend() { if (warp) return; setMode('warp'); flashC.set(1, 1, 1); flash = 2; goWarp(async () => { Object.assign(st, fresh(st.n + 1), { origin: undefined, epoch: st.epoch, shipT: st.shipT, crewT: st.crewT, earthT: st.earthT }); loadGalaxy(); drawSpectrum(); spawn(); await ready(); setMode('flight'); banner('Universe ' + roman(st.n), 'The light you carried becomes its first dawn.'); }, 5); }
async function ready() {
  loader.open(P.ref?.name || sys?.name || ''); await tick();
  // The land comes from the workers; meanwhile the rooms are built here (their shaders too, not at the door).
  let rooms = phone || studio() || ship.interior.built, made = 0; const t0 = performance.now();
  for (let i = 0, land = false; !land || !rooms; i++) {
    if (!land) { simulate(0.0001); const l = bodies.filter(b => b.terrain), n = l.filter(b => b.terrain.ready).length; land = n === l.length || i >= 260 && performance.now() - t0 > 8000; loader.stage(0, land ? 1 : Math.max(n / l.length, 1 - Math.exp(-i / 60))); if (land) loader.lap('land'); }
    if (!rooms) { try { ship.interior.prepare(land ? 60 : 30); rooms = ship.interior.built; } catch (e) { console.error(e); rooms = true; } made++; if (land) loader.stage(1, loader.share('rooms', made)); if (rooms) loader.lap('rooms'); }
    if (!land || !rooms) await tick();
  }
  // With the lamps as they will be, and for the picture they will be drawn in.
  const pt = post.patient ||= new Patient(renderer, undefined, new Slots(scene)), was = renderer.getRenderTarget(), into = f => { renderer.setRenderTarget(post.rt); try { return f(); } finally { renderer.setRenderTarget(was); } };
  loader.stage(2, 0); await pt.load(scene, cam, { into, wait: tick, tell: f => loader.stage(2, f) }); loader.lap('light');
}

function scanBodies() { // materialise what is big enough to see, rank the nearest surfaces
  let best = Infinity; nb = null; nearD = Infinity; const list = [];
  for (const b of bodies) { const d = b.pos.distanceTo(P.pos), a = b.R / d; const lim = b.kind === 'quasar' || b.kind === 'blackhole' ? 4e-5 : b.kind === 'pulsar' ? 2e-6 : b.kind === 'star' ? 6e-4 : .0014; if (a > lim && !b.group) { materialize(b); sysG.add(b.group); } else if (a < lim * .5 && b.group) dematerialize(b); let s = d - b.R; if (b.terrain && a > .25) { const u = upAt(b, P.pos); s -= b.terrain.height(u); } list.push({ name: b.name, d: Math.max(0, s), b }); const eff = b.kind === 'blackhole' || b.kind === 'quasar' ? Math.max(0, d - b.R * .5) : s; if (eff < nearD) nearD = eff; if ((b.kind === 'rock' || b.kind === 'gas') && s < best && d < b.R * 4 + 4e5) { best = s; nb = b; } }
  alt = nb ? best : Infinity; return list;
}
function endTurn() { const t = turn; const was = t ? gearAt(t.w0) : 0; lockCourse(); D.copy(F); if (glide || !t) return; const g = gearAt(P.w); if (t.goal < t.w0 * .98 && (!hold || hold.w > P.w * 1.02)) { if (g >= 1.98) { const n = Math.max(2, Math.min(TOP, Math.floor(g + .05))); hold = { n, w: Math.min(SET[n][0], P.w), t: SET[n][1], auto: true }; } else { hold = { n: 1, w: CRUISE, t: SET[1][1], auto: true }; P.thr = 1; } } if (was - g > .4) toast(`Course changed, down to ${g < 1 ? 'cruise' : 'gear ' + gearName(Math.max(1, Math.floor(g + .05)))}`); }
// engine thrust in the ship's own axes (x right, y up, z back), 0 to 1 each way. Nothing when velocity is constant.
const ACC = V(), ENG = V(), FELT = V(), PULL = V(), vPrev = V(); let vSkip = true;
function thrustStep(dt, drag) { const eta = rapidity(P.w), v = D.clone().multiplyScalar(eta), dv = v.clone().sub(vPrev), speed0 = Math.sinh(vPrev.length()) * C0; vPrev.copy(v); if (vSkip || (P.state !== 'fly' && P.state !== 'descend') || gaze || dead || hole) { vSkip = false; ACC.set(0, 0, 0); if (P.state !== 'descend') ENG.set(0, 0, 0); return; }
  const a = (P.dEta ?? dv.length()) * C0 / Math.max(dt, 1e-3), rel = dv.length() * C0 * Math.cosh(Math.min(eta, 300)) / Math.max(dt, 1e-3) / Math.max(P.w, speed0, 8), s = Math.max(0, Math.min(1, (rel - .02) / .1)) * (drag ? 0 : 1), mag = s * (a < .6 ? 0 : Math.min(1, .08 + Math.log10(1 + a / 8) / 8)); if (dv.lengthSq() > 0) dv.normalize(); if (mag > 0 && dv.lengthSq() > 0) ENG.copy(dv).multiplyScalar(Math.min(a, 1e7)); else ENG.multiplyScalar(Math.exp(-dt * 10)); dv.applyQuaternion(P.q.clone().invert()).multiplyScalar(mag); ACC.lerp(dv, 1 - Math.exp(-dt * 14)); if (mag === 0 && ACC.lengthSq() < 1e-4) ACC.set(0, 0, 0); }
const GN = 6.674e-11;
// ---------- one limit for everything the engines do: 10^5 g. Long burns are shown with time running faster.
const AMAX = 1e5 * 9.80665; let W = 1, Wshow = 1, Wlim = Infinity; const cruise = new Cruise();
const safeR = b => Math.sqrt(GN * (b.mass ||= bodyMass(b)) / (.06 * AMAX)); // where gravity is a comfortable 6 % of the limit
const stopW = x => { const g = 1 + Math.max(0, x) * AMAX / (C0 * C0) * .92; return C0 * Math.sqrt(g * g - 1); }; // fastest speed that can still stop in x metres
// ---------- board computer voice
// recorded lines (neural voice, public domain LJSpeech model, processed for a board computer sound); names stay on screen
const VMAP = [[/^Welcome back/, 'welcomeback'], [/^Welcome aboard\. All/, 'welcome'], [/^Welcome aboard/, 'board'], [/^Course set/, 'course'], [/^Autopilot engaged/, 'autopilot'], [/^Arrived/, 'arrived'], [/^Matching velocity/, 'matching'], [/^Velocity matched/, 'matched'], [/^Already matched/, 'already'], [/^Tracking off/, 'trackoff'], [/^Tracking/, 'tracking'], [/^Landing site/, 'site'], [/^Beginning automatic landing/, 'landing'], [/^Entering the atmosphere/, 'atmosphere'], [/^Final descent/, 'final'], [/^Touchdown/, 'touchdown'], [/^Landing cancelled/, 'cancel'], [/^Lift off/, 'liftoff'], [/^Leaving/, 'leaving'], [/^Warning\. Strong gravity/, 'gravwarn'], [/^Danger\. Gravity/, 'gravdanger'], [/^Crew entering cryo/, 'cryo'], [/^Crew awake/, 'awake'], [/^Event horizon/, 'horizon'], [/^Escaping/, 'escape']];
const VOICE = { buf: {}, last: '', t: 0, src: null };
async function voiceBuf(id) { if (VOICE.buf[id] !== undefined) return VOICE.buf[id]; VOICE.buf[id] = null; try { const r = await fetch(`./voice/${id}.ogg`); VOICE.buf[id] = await audio.x.decodeAudioData(await r.arrayBuffer()); } catch { VOICE.buf[id] = false; } return VOICE.buf[id]; }
function say(text, force) { try { if (!audio.x || audio.m || mode === 'title') return; const hit = VMAP.find(([r]) => r.test(text)); if (!hit) return; const id = hit[1], now = performance.now(); if (!force && id === VOICE.last && now - VOICE.t < 5000) return; VOICE.last = id; VOICE.t = now; voiceBuf(id).then(b => { if (!b || audio.m) return; try { VOICE.src?.stop(); } catch { } const x = audio.x, s = x.createBufferSource(), g = x.createGain(); s.buffer = b; g.gain.value = 1.25; s.connect(g).connect(audio.out); audio.tone(1320, .08, .03); audio.tone(1760, .06, .018); s.start(x.currentTime + .12); VOICE.src = s; }); } catch { } }
// ---------- motion: planets and moons orbit, everything spins, the ship rides in a chosen reference frame
const TAU = Math.PI * 2;
function initMotion() { const main = sys.main; for (const b of bodies) { b.pos0 = b.pos.clone(); b.prev = b.pos.clone(); b.vel = V(); b.spinQ = new THREE.Quaternion(); b.spinQp = new THREE.Quaternion(); }
  for (const b of bodies) { if (b === main || b.kind === 'star') continue; let par = main; if (b.moon) { let bd = Infinity; for (const q of bodies) if ((q.kind === 'rock' || q.kind === 'gas') && !q.moon && !q.swarm) { const d = q.pos0.distanceTo(b.pos0); if (d < bd) { bd = d; par = q; } } }
    b.parent = par; b.orbR = b.pos0.clone().sub(par.pos0); b.orbA = b.orbR.length(); const rh = b.orbR.clone().normalize(); b.orbN = V(0, 1, 0).addScaledVector(rh, -rh.y).normalize(); b.orbW = Math.sqrt(GN * ((par.mass ||= bodyMass(par)) + (b.mass ||= bodyMass(b))) / b.orbA ** 3);
    let h = 7; for (const c of b.name) h = (h * 31 + c.charCodeAt(0)) % 9973; const f = h / 9973, hours = b.kind === 'gas' ? 9 + f * 8 : b.type === 'asteroid' ? 2 + f * 18 : 10 + f * 34;
    if (b.moon) { b.spinW = b.orbW; b.spinAx = b.orbN; } else { b.spinW = (f < .1 ? -1 : 1) * TAU / (hours * 3600); b.spinAx = (b.up || V(0, 1, 0)).clone(); } }
  motionStep(true); }
// Pieces are meshed while the whole rock is still drawn; they come in with
// the blast. Their parting and tumbling start then, not when the charge went
// in: else they appeared already apart and the blast followed.
function restartParting(g) {
  const ts = motionT, pv = g.b.kick?.v, was = V(), now = V();
  for (const f of g.frags) { if (!f.kick || ts <= f.kick.t0) continue;
    kickAt(f, ts, was); if (pv) f.kick.off.addScaledVector(pv, ts - f.kick.t0); f.kick.t0 = ts; kickAt(f, ts, now);
    f.pos.add(now.sub(was)); f.prev.copy(f.pos);
    if (f.spin0) { f.spin0 = g.b.spinQ.clone(); f.spinT0 = ts; f.spinQ.copy(f.spin0); f.spinQp.copy(f.spinQ); f.terrain?.setSpin(f.spinQ); } }
}
// Time of the positions now in bodies[].pos (the clock runs ahead of it
// between frames: at orbital speeds one frame is hundreds of metres).
let motionT = 0;
function motionStep(first) { const t = motionT = st.earthT || 0, main = sys.main; heat.now = t; if (heat.epoch === null || Math.abs(t - heat.epoch) > 5e5) heat.epoch = t; heat.u.uHeatNow.value = t - heat.epoch + 1e6;
  // Broken-up bodies keep moving along their old path for a while: their
  // blasts' debris flies in their frame (the pieces' centre of mass).
  for (let i = phantoms.length - 1; i >= 0; i--) if (performance.now() > phantoms[i].until) phantoms.splice(i, 1);
  for (const b of phantoms.length ? [...bodies, ...phantoms.map(q => q.b)] : bodies) { if (!b.prev) continue; b.prev.copy(b.pos); b.spinQp.copy(b.spinQ);
    if (b.parent) { b.pos.copy(b.orbR).applyAxisAngle(b.orbN, (b.orbW * t) % TAU).add(b.parent.pos); b.vel.crossVectors(b.orbN, b.pos.clone().sub(b.parent.pos)).multiplyScalar(b.orbW).add(b.parent.vel); }
    if (b.kick) { b.pos.add(b.kick.off).addScaledVector(b.kick.v, t - b.kick.t0); b.vel.add(b.kick.v); }
    if (b.spin0) { spinAt(b, t, b.spinQ); b.terrain?.setSpin(b.spinQ); } else if (b.spinW) { b.spinQ.setFromAxisAngle(b.spinAx, (b.spinW * t) % TAU); b.terrain?.setSpin(b.spinQ); if (b.u?.uSpin) b.u.uSpin.value = (b.spinW * t) % TAU; }
    if (b.sunDir && b !== main) b.sunDir.copy(main.pos).sub(b.pos).normalize(); if (first) { b.prev.copy(b.pos); b.spinQp.copy(b.spinQ); } }
  for (const s of [site, land]) if (s?.db) { s.d.copy(s.db).applyQuaternion(s.b.spinQ); if (s.pos) s.pos.copy(s.b.pos).addScaledVector(s.d, s.b.R + (s.b.terrain ? s.b.terrain.height(s.d) : 0)); } }
// carry the ship along with its reference; in the air or on the ground it also turns with the surface
// Direction to the star, and whether the ship is in its light (not behind
// the body it is at). Drives the solar arrays.
function shipSun() {
  const star = sys?.main; if (!star?.pos) return {};
  const sun = star.pos.clone().sub(P.pos); const d = sun.length(); if (!(d > 0)) return {}; sun.divideScalar(d);
  let day = true;
  if (nb && nb !== star) { const c = nb.pos.clone().sub(P.pos), tc = c.dot(sun); if (tc > 0 && c.addScaledVector(sun, -tc).length() < nb.R * .999) day = false; }
  return { sun, day };
}
const corotates=(r,hh=P.pos.distanceTo(r.pos)-r.R)=>r.spinW && (P.state!=='fly' || (r.atm?hh<r.atm.top:hh<r.R*.05+5000));
function rideStep() {
  const r=P.ref;
  if(!r?.prev || hole || dead)return;
  const fixed=P.landing && (P.state==='landed' || P.state==='walk');
  const hh=P.pos.distanceTo(r.pos)-r.R;
  const corot=corotates(r,hh);
  if(fixed)placeAnchoredShip(r,P);
  if(corot){
    const q=r.spinQ.clone().multiply(r.spinQp.clone().invert());
    if(!fixed){
      P.pos.sub(r.prev).applyQuaternion(q).add(r.pos);
      P.q.premultiply(q);
    }
    walk.pos.sub(r.prev).applyQuaternion(q).add(r.pos);
    D.applyQuaternion(q);F.applyQuaternion(q);
    walk.fwd.applyQuaternion(q);walk.velocity.applyQuaternion(q);walk.hoverUp?.applyQuaternion(q);
    camBase.premultiply(q);
  }else{
    const d=r.pos.clone().sub(r.prev);
    if(!fixed)P.pos.add(d);
    walk.pos.add(d);
  }
}
// matching: the reference changes at once, your real motion does not; the leftover velocity is burnt off by the thrusters
const matchV = V(); let matching = null;
const homeOf = t => t?.kind === 'post' ? t.home : t;
function matchRef(b, auto) { b = homeOf(b); if (P.state==='landed' || P.state==='walk')return; if (b === P.ref) { if (!auto) say(`Already matched with ${b ? b.name : sys.name}`); return; } const vO = P.ref?.vel || V(), vN = b?.vel || V(); P.ref = b; matchV.add(vO.clone().sub(vN)); const nm = b ? b.name : sys.name; if (matchV.length() < .5) { matchV.set(0, 0, 0); return; } matching = { name: nm, dv: matchV.length(), E: 0, t: 0 }; toast(`${auto ? 'Entering the frame of' : 'Matching velocity with'} ${nm}: Δv ${dist(matching.dv)}/s`); say(`Matching velocity with ${nm}`); }
function matchStep(dt, inAir) { const l = matchV.length(); if (!l || P.state !== 'fly' || dead || gaze || hole) return 0; const a = inAir ? GENTLE * .95 : l <= GENTLE * 600 ? GENTLE * .95 : AMAX, r = apB ? l : l * (1 - Math.exp(-dt * 2)) + .02; W = Math.min(Math.max(W, r / (a * dt)), Math.max(Wlim, 1)); const step = Math.min(r, a * dt * W, l), E = kinetic(l) - kinetic(l - step); matchV.setLength(l - step); EN.total += E; st.spent = (st.spent || 0) + E; EN.burn += E; EN.idle = 0; if (trip) trip.E += E; if (matching) { matching.E += E; matching.t += dt * W; }
  if (matchV.length() < .3) { matchV.set(0, 0, 0); if (matching) { toast(`Velocity matched with ${matching.name}: Δv ${dist(matching.dv)}/s in ${span(matching.t)}, ${si(matching.E, 'J').replace(/<[^>]+>/g, '')}`); say('Velocity matched'); matching = null; } } return step / (dt * W) * (l > 0 ? 1 : 0); }
let tracking = null, autoNear = null, dbgG = null;
function track(t) { if (tracking && (!t || tracking === t)) { tracking = null; head = null; toast('Tracking off'); say('Tracking off'); return; } if (!t) return; tracking = t; glide = false; toast('Tracking ' + t.name); say(`Tracking ${t.name}`); }
// ---------- autopilot: scripted, not physical. A fixed timeline moves the ship along a straight line (around anything in the way),
// covering the distance on a log scale so light years and kilometres both take a few seconds, easing in and out, and always placed
// relative to where the target is now, so it can never overshoot or miss
let AP = null;
const ease = s => s * s * s * (s * (s * 6 - 15) + 10);
// the lift: step into the shaft, choose a deck, and it whisks you there
function apLeg(goal, arr) { const x0 = Math.max(1, goal.distanceTo(P.pos) - arr); return { x0, t: 0, T: Math.min(12, 2.5 + .55 * Math.log10(Math.max(x0, 1e3) / 1e3)) }; }
function apDetour(A) { const L = A.distanceTo(P.pos), u = A.clone().sub(P.pos).divideScalar(Math.max(L, 1)); let best = null;
  for (const b of bodies) { if (b === target) continue; const m = target?.kind === 'post' && b === target.home ? b.R + (b.atm?.top || 0) + 2e4 : b.kind === 'blackhole' || b.kind === 'quasar' ? b.R * 30 : b.kind === 'star' || b.kind === 'pulsar' ? b.R * 2 : (b.R + (b.atm ? b.atm.top : 0)) * 1.15; const o = b.pos.clone().sub(P.pos), t = o.dot(u); if (t <= 0 || t >= L) continue; const off = u.clone().multiplyScalar(t).sub(o), q = off.length(); if (q > m) continue; if (!best || t < best.t) best = { t, b, m, off: q > 1 ? off.divideScalar(q) : V(0, 1, 0).cross(u).normalize() }; }
  // To a station behind its world: up first, then round it in steps of 45 degrees.
  if (best && target?.kind === 'post' && best.b === target.home) { const b = best.b, m = best.m, r = P.pos.clone().sub(b.pos), l = r.length(); r.divideScalar(l); if (l < m * 1.1) return b.pos.clone().addScaledVector(r, m * 1.12); const ax = r.clone().cross(A.clone().sub(b.pos)); if (ax.lengthSq() < 1) ax.set(-r.z, 0, r.x); return b.pos.clone().addScaledVector(r.applyAxisAngle(ax.normalize(), .785), Math.min(l, m * 1.12)); }
  return best ? best.b.pos.clone().addScaledVector(best.off, best.m * 1.8) : null; }
function autoStep(dt, A, arr) {
  if (!AP || AP.target !== target) { if (!target.star && homeOf(target) !== P.ref) { P.ref = homeOf(target); matchV.set(0, 0, 0); matching = null; } P.drift.set(0, 0, 0); let wp = null; if (nb && nb !== target) { const top = nb.R + (nb.atm ? nb.atm.top * 1.3 : 0) + 2e4, r = P.pos.clone().sub(nb.pos); if (r.length() < top) wp = nb.pos.clone().addScaledVector(r.normalize(), top); } AP = { target, wp, climb: !!wp, done: false, leg: null }; if (!wp) AP.wp = apDetour(A); AP.leg = apLeg(AP.wp || A, AP.wp ? 0 : arr); }
  const goal = AP.wp || A, ga = AP.wp ? 0 : arr, L = AP.leg; L.t += dt; const s = Math.min(1, L.t / L.T), x = Math.expm1(Math.log1p(L.x0) * (1 - ease(s))), cur0 = Math.max(0, goal.distanceTo(P.pos) - ga), xn = Math.min(cur0, x);
  const out = P.pos.clone().sub(goal); if (out.lengthSq() < 1e-6) out.copy(F).negate(); out.normalize(); const np = goal.clone().addScaledVector(out, ga + xn), mv = np.sub(P.pos), ml = mv.length();
  // the generic integrator moves the ship by D * P.w * dt; feed it exactly this step
  W = 1; matchV.set(0, 0, 0); P.drift.set(0, 0, 0); if (ml > 1e-9) { D.copy(mv).divideScalar(ml); P.w = ml / Math.max(dt, 1e-4); } else P.w = 0;
  m4.lookAt(P.pos, AP.wp || A, V(0, 1, 0).applyQuaternion(P.q)); dq.setFromRotationMatrix(m4); P.q.slerp(dq, 1 - Math.exp(-dt * 4)); F.set(0, 0, -1).applyQuaternion(P.q);
  if (s >= 1) { if (AP.wp) { AP.wp = AP.climb || target?.kind === 'post' ? apDetour(A) : null; AP.climb = false; AP.leg = apLeg(AP.wp || A, AP.wp ? 0 : arr); } else { P.pos.add(mv); P.w = 0; D.copy(F); AP.done = true; } }
  dbgG = { x: cur0, want: P.w, w: P.w, W, Wlim, align: 1, mv: 0, s }; }
// ---------- autopilot to a body: match its velocity, then a straight line with a planned speed profile, flown at full power in ship time
let apB = false, apW = 0;
function bodyGlide(dt, A, arr, capW) { const r = A.clone().sub(P.pos), d = r.length(); let x = Math.max(0, d - arr); const u = r.divideScalar(Math.max(d, 1e-9));
  m4.lookAt(P.pos, P.pos.clone().add(u), V(0, 1, 0).applyQuaternion(P.q)); dq.setFromRotationMatrix(m4); P.q.slerp(dq, 1 - Math.exp(-dt * 2.5)); F.set(0, 0, -1).applyQuaternion(P.q);
  if (target.star && x > 1e6 * LY) x *= Math.exp(Math.min(2.27e-18 * tripTime(x), 5)); const FIN = 2e7, gv = q => Math.sqrt(2 * GENTLE * .8 * q) + 2, along = P.w > 1 ? D.dot(u) : 1;
  let vt = matchV.length() > 1 ? 0 : x > FIN ? Math.max(stopW(x - FIN), gv(FIN)) : gv(x); vt = Math.min(vt, capW); if (along < .995 && P.w > 50) vt = Math.min(vt, P.w * Math.max(0, along)); // off line: slow down first, then swing
  const est = (x > FIN ? 2 * C0 / AMAX * Math.acosh(1 + AMAX * (x - FIN) / (2 * C0 * C0)) + 2 * FIN / gv(FIN) : 2 * x / Math.max(gv(x), 1)) + rapidity(P.w) * C0 / AMAX, est2 = Math.max(est, isFinite(capW) ? x / Math.max(capW, 1) : 0); apW = Math.max(apW, est2 / 8); W = Math.min(Math.max(1, apW), Math.max(1, .3 * x / (Math.max(P.w, 1) * dt)), Math.max(Wlim, 1));
  const a = Math.max(P.w, vt) > 5e4 ? AMAX : GENTLE, e0 = rapidity(P.w), cap = a * dt * W / C0, step = Math.max(-cap, Math.min(cap, rapidity(vt) - e0)); P.w = Math.sinh(e0 + step) * C0; P.dEta = Math.abs(step); if (P.w * dt * W > .3 * x + 1) W = Math.max(1, (.3 * x + 1) / (Math.max(P.w, 1) * dt));
  const [c, s] = turnAngle(D, u), ang = Math.atan2(s, c), mr = AMAX * dt * W / Math.max(P.w, 1); if (P.w < 1 || ang <= mr) D.copy(u); else { const ax = V().crossVectors(D, u); if (ax.lengthSq() > 1e-24) D.applyAxisAngle(ax.normalize(), mr); }
  dbgG = { x, want: vt, w: P.w, W, Wlim, align: along, mv: matchV.length() }; return Math.max(0, d - arr); }
// ---------- clocks. Ship time is the ship's proper time. The crew sleeps in cryo above 10 g and their clock stops then.
// Above CRYO g the crew's clock stands still. It keeps nobody from doing anything.
const CRYO = 10, CREW = { frozen: false, calm: 0, g: 0 };
const legStart = () => { st.leg = { ship: st.shipT, crew: st.crewT, earthT: st.earthT }; };
function clockStep(dt) { if (mode !== 'flight' && !multi.on || paused && !multi.on || warp) return; const tau = hole ? dt / hole.slow : dt; st.shipT += tau;
  const g = hole ? Infinity : Math.max(EN.a, GH.on ? GH.hold : 0) / 9.80665; CREW.g = g;
  // On the ground nothing is pushing: wake at once.
  if ((P.state === 'landed' || P.state === 'walk') && !hole) { if (CREW.frozen) { CREW.frozen = false; toast('Crew thawed and awake'); } CREW.calm = 0; CREW.g = 0; if (!CREW.frozen) { st.crewT += tau; if (trip) trip.crew += tau; } return; }
  if (g > CRYO) { CREW.calm = 0; if (!CREW.frozen) { CREW.frozen = true; say('Crew entering cryo sleep'); toast(hole ? 'Crew frozen: the tides are deadly' : `Crew frozen in cryo sleep: ${gees(g * 9.80665)}`); } } else if (CREW.frozen && !glide && (CREW.calm += tau) > 5) { CREW.frozen = false; toast('Crew thawed and awake'); say('Crew awake'); }
  if (!CREW.frozen) { st.crewT += tau; if (trip) trip.crew += tau; } }
const date = ms => { const d = new Date(ms); return isNaN(d) ? 'beyond the calendar' : d.toLocaleString('sv-SE'); };
const supT = s => s.replace(/<sup>(.*?)<\/sup>/g, (_, e) => [...e].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'['0123456789'.indexOf(c)] || (c === '−' ? '⁻' : c)).join(''));
const earthDate = () => { const y = st.earthT / 3.156e7; if (y < 1e5) return date(st.epoch + st.earthT * 1000); const Y = new Date(st.epoch).getFullYear() + y; return 'year ' + (Y < 1e12 ? Math.floor(Y).toLocaleString('en') : supT(sci(Y))); };
const GENTLE = 8 * 9.80665; // slow manoeuvres stay below cryo level
// ---------- gravity: every body pulls; the ship holds against it with its thrusters, up to what they can give
const HOLDMAX = AMAX, FMAX = MASS * HOLDMAX, GH = { a: 0, hold: 0, b: null, n: V(), on: false, over: false, E: 0, P: 0, acc: V() };
function gravityStep(dt) { const g = V(); let top = null, ta = 0, pot = 0; GH.on = GH.over = false; GH.P = 0; GH.acc.set(0, 0, 0);
  for (const b of bodies) { const d = Math.max(b.pos.distanceTo(P.pos), b.R); pot += 2 * GN * (b.mass ||= bodyMass(b)) / (d * C0 * C0); } GH.dil = 1 / Math.sqrt(Math.max(1e-12, 1 - Math.min(pot, .999999)));
  if (P.state !== 'fly' && P.state !== 'descend' || gaze || dead || hole) { GH.a = 0; return; }
  for (const b of bodies) { const r = b.pos.clone().sub(P.pos), d = r.length(); if (d < b.R * .5) continue; let a = GN * (b.mass ||= bodyMass(b)) / (d * d); if (b.kind === 'blackhole' || b.kind === 'quasar') a /= Math.sqrt(Math.max(1e-9, 1 - b.R / d)); g.addScaledVector(r, a / d); if (a > ta) { ta = a; top = b; } }
  const a = g.length(); GH.a = a; GH.b = top; if (a < .05) return; GH.n.copy(g).divideScalar(a); const hold = Math.min(a, HOLDMAX); GH.hold = hold; GH.on = true;
  if (a > HOLDMAX) { GH.over = true; P.drift.addScaledVector(GH.n, (a - HOLDMAX) * dt); if (P.drift.length() > C0 * .6) P.drift.setLength(C0 * .6); }
  GH.P = MASS * hold * C0; const e = GH.P * dt; GH.E += e; EN.total += e; st.spent = (st.spent || 0) + e; if (trip) trip.E += e;
  const k = Math.min(1.2, .1 + Math.log10(1 + hold / 8) / 8); GH.acc.copy(GH.n).negate().applyQuaternion(P.q.clone().invert()).multiplyScalar(k); }
// ---------- escaping a gravity field too strong to hold
let escapeG = null;
function startEscape() { if (!GH.b || hole || dead || (P.state !== 'fly' && P.state !== 'descend')) return; if (P.state === 'descend') stopLanding(); glide = gaze = false; leaving = null; hold = null; coast = false; escapeG = { b: GH.b }; toast(`Escaping the gravity of ${GH.b.name}`); audio.tone(70, 1.5, .2, 'sawtooth', 220); }
function escapeStep() { const e = escapeG, away = P.pos.clone().sub(e.b.pos).normalize(); head = away; steerT = -1; const al = F.dot(away); if (GH.a < HOLDMAX * .06 || e.b !== GH.b && GH.a < HOLDMAX * .1) { escapeG = null; head = null; toast('Out of the strong field'); return null; } return al > .9 ? Math.max(P.w, 4e7) : Math.min(P.w, 3000); }
// gravity as the people aboard feel it, world axes: toward the ground when landed, against the thrust when the engines push
function feltStep(dt) { const f = V(); if (dead || hole || gaze) { FELT.set(0, 0, 0); PULL.set(0, 0, 0); return; } const pull = V(); if ((P.state === 'landed' || P.state === 'walk') && nb) f.copy(upAt(nb, P.pos)).multiplyScalar(-nb.g), pull.copy(f); else { if (GH.on) pull.copy(GH.n).multiplyScalar(GH.hold); f.copy(ENG).negate().add(pull); } const k = 1 - Math.exp(-dt * 5); FELT.lerp(f, k); PULL.lerp(pull, k); }
// ---------- inside an event horizon
let hole = null;
function enterHole(b, d) { say('Event horizon crossed. There is no way back.', true); leaving = null; const u = P.pos.clone().sub(b.pos).divideScalar(d), vr = -D.dot(u), tv = D.clone().addScaledVector(u, D.dot(u)), side = D.clone().addScaledVector(u, vr); let ax = V().crossVectors(u, side); if (ax.lengthSq() < 1e-8) ax = V(0, 1, 0).applyQuaternion(P.q); ax.normalize(); const E = Math.max(1, Math.min(40, gamma)), L = Math.min(3, side.length() * Math.min(3, P.w / C0)); hole = { b, s: { x: Math.min(.9999, d / b.R), E, L, phi: 0 }, u0: u, ax, t: 0, t0: 0 }; const T = timeLeft(b.R, hole.s.x, E, L); hole.slow = Math.max(1, 40 / T); hole.left = T; glide = gaze = false; hold = null; head = null; locked = true; turn = null; P.drift.set(0, 0, 0); P.w = 0; flashC.set(.5, .45, 1); flash = .5; audio.tone(48, 4, .25, 'sine', 24); audio.chord('blackhole'); banner('Inside the event horizon', 'Every direction you can travel now leads inward. Space itself is falling.'); if (b.kind === 'blackhole') gain('blackhole'); }
function leaveHole() { const b = hole.b; hole = null; b.uFall && (b.uFall.value = 0); flashC.set(1, 1, 1); flash = 2.2; audio.boom(.8, 1800);
  // nobody knows what is past the singularity; the game lets you out of another one
  const near = uni.near(uniPos(), 30, 2).map(q => q[0]).filter(g => g !== cur), g = near[(Math.random() * Math.min(12, near.length)) | 0] || cur; glide = true; if (g !== cur) switchGalaxy(g); glide = false; const h = stars.marks[[12, 3, 9][(Math.random() * 3) | 0]]; if (h.id !== anchor.id) { P.pos.set(0, 0, 0); setAnchor(h); } const q = sys.main, u = V().randomDirection(); P.pos.copy(q.pos).addScaledVector(u, Math.max(q.R * 30, safeR(q) * 1.5)); m4.lookAt(V(), u, V(0, 1, .01)); P.q.setFromRotationMatrix(m4); F.set(0, 0, -1).applyQuaternion(P.q); D.copy(F); locked = true; P.w = C0 * .2; P.thr = .5; P.drift.set(0, 0, 0); picked = false; target = q; trails.reset(); banner('Beyond the singularity', `Known physics ends in there. You came out near ${sys.name}, in ${cur.name}.`); persist(); }
function holeStep(dt) { const h = hole, b = h.b, u = P.pos.clone().sub(b.pos).normalize(), s = h.s; // thrust: outward lowers E towards 0 (longest life) and beyond that only hurts
  const thr = PK.KeyW ? 1 : 0; if (thr && (rem || helpHidden())) { s.E -= F.dot(u) * thr * dt * .22; s.E = Math.max(-40, Math.min(40, s.E)); const t = V().crossVectors(u, F).dot(h.ax); s.L += t * thr * dt * .12; }
  const dtau = dt / h.slow; h.t += dtau; fallStep(s, b.R, dtau); h.left = timeLeft(b.R, Math.max(s.x, 1e-6), s.E, s.L); if (s.x < .012 || h.left < 1e-9) return leaveHole();
  P.pos.copy(h.u0).applyAxisAngle(h.ax, s.phi).multiplyScalar(s.x * b.R).add(b.pos); if (b.uFall) b.uFall.value = 1; gamma = 1; beta = 0; shared.uBeta.value = 0; shared.uLogG.value = 0; const td = tidal(b.R, s.x * b.R) / 9.8; shake = Math.max(shake, Math.min(1.1, Math.max(0, Math.log10(td)) * .07)); post.u.uBend.value += (.12 - post.u.uBend.value) * dt * 2; }
// Whose hands are on the controls: these keys, or those of a guest (rem).
let PK = keys, rem = null;
function simulate(dt) {
  if (multi.guest) return follow(dt);
  rem = multi.remote ? multi.held.now(performance.now()) : null; PK = rem ? rem.keys : multi.passenger ? IDLE.keys : keys; ear = rem && (s => { multi.note(s); });
  W = 1; apB = false; motionStep(); rideStep(); { const a = Math.exp(Math.min((st.earthT || 0) * 2.27e-18, 40)); if (Math.abs(Math.log(a / uni.a)) > 1e-6) uni.setA(a); }
  P.inv -= dt; const ctl = !gaze && !dead && (helpHidden() || multi.on) && (mode === 'flight' || multi.on) && P.state === 'fly'; let pitch = 0, yaw = 0, roll = 0;
  const list = scanBodies(); galPos();
  if (P.state === 'fly' && !hole && !dead && !gaze && !glide) { let best = null, bd = 1; for (const b of bodies) if (b.parent && (b.kind === 'rock' || b.kind === 'gas')) { const q = b.pos.distanceTo(P.pos) / Math.max(arrive(b) * 3, b.R * 6); if (q < bd) { bd = q; best = b; } } if (best !== autoNear) { autoNear = best; if (best && best !== P.ref) matchRef(best, true); } } Wlim = Math.max(1, Math.max(nearD, 1) * .25 / (Math.max(P.w, 1) * dt));
  // air
  const atm = nb?.atm, h = nb ? P.pos.distanceTo(nb.pos) - nb.R : 0, dens = atm ? Math.exp(-Math.max(h, 0) / atm.H) : 0, inAir = atm && h < atm.top;
  const man = ctl && (!!rem || !inside && !homeAway() && mode === 'flight' && helpHidden() && !multi.passenger), stick = rem || (man && fingers ? fingers.stick : IDLE); if (rem) steerT = rem.s ? .3 : -1; else if (multi.passenger) steerT = -1;
  if (man) { if (steerT >= 0) { steerT += dt; if (steerT > .25) head = rem ? V().fromArray(rem.d) : cursorDir(false); } if (PK.ArrowLeft) yaw = 1; if (PK.ArrowRight) yaw = -1; if (PK.ArrowUp) pitch = 1; if (PK.ArrowDown) pitch = -1; if (stick.x || stick.y) { yaw = -stick.x; pitch = stick.y; } if (pitch || yaw) { head = null; if (glide) glide = false; } roll = (PK.KeyA ? 1 : 0) - (PK.KeyD ? 1 : 0); if (PK.KeyW) P.thr = Math.min(1, P.thr + dt * .7); if (PK.KeyS) P.thr = Math.max(0, P.thr - dt * .7); }
  let escW = null; if (escapeG && (P.state !== 'fly' || gaze || dead)) escapeG = null; if (escapeG) escW = escapeStep();
  // Holding W at full throttle boosts (as Shift used to): past the
  // altitude-based cruise cap, still slowing by itself near surfaces.
  wHold = man && PK.KeyW && P.thr >= 1 ? wHold + dt : 0;
  const boost = wHold > .5, brake = man && PK.KeyX; if (brake) { P.thr = Math.max(0, P.thr - dt * 2); glide = false; hold = null; } if (man && (PK.KeyS || PK.KeyW) && !glide) hold = null;
  P.boostT = boost ? P.boostT + dt : 0;
  if (near[0]) { const dn = Math.hypot(near[0].s.x - gal.x, near[0].s.y - gal.y, near[0].s.z - gal.z) * LY; if (dn > .01 * LY) nearD = Math.min(nearD, dn); }
  const far = nearD > .05 * LY; const over = far ? 1 + Math.max(0, P.boostT - 4) ** 2 * 3 : 1; const dGal = galPos().length() - cur.R; let cap = Math.min(Math.max(400, dGal * .25) * LY, Math.max(70, nearD * .9 + 60) * over); const airCap = inAir ? 290 / (dens * Math.min(1.6, atm.press) + .012) : Infinity; cap = Math.min(cap, Math.max(airCap, 60));
  let want = Math.min(Math.max(120, Math.min(2500, alt * .12)) * P.thr, cap); const free = escW !== null && !!escapeG || hold && hold.n > 1 && !inAir && (far || P.w > LY); if (hold && !glide && hold.n !== 1) want = free ? hold.w : Math.min(hold.w, cap); if (boost) { want = cap; if (hold?.n < 2) hold = null; } if (brake) want = 0; const stop = hold?.n === 0 && !boost; if (stop) P.drift.multiplyScalar(Math.exp(-dt * 4));
  if (glide && target && ctl) {
    A.copy(target.star ? starRel(target.star, V()) : target.pos);
    const d = A.distanceTo(P.pos), arr = target.star ? (target.star.isGal ? target.star.G.R * 1.9 * LY : .004 * LY) : arrive(target);
    pitch = yaw = 0; apB = true; autoStep(dt, A, arr);
    if (apB ? AP?.done : (d < arr * 1.04 || P.w * dt * W > d - arr)) { AP = null; if (!apB && d > arr * 1.04) { const tp = target.star ? starRel(target.star, V()) : target.pos.clone(), u2 = tp.clone().sub(P.pos).normalize(); P.pos.copy(tp).addScaledVector(u2, -arr); } P.w = apB ? 0 : Math.min(P.w, 2000); EN.eta = rapidity(P.w); EN.skip = true; vSkip = true; glide = false; mouse.x = mouse.y = 0; mouse.px = innerWidth / 2; mouse.py = innerHeight / 2; P.thr = .2; if (target.star?.isGal) { toast('Arrived: ' + target.name); say(`Arrived at ${target.name}`); if (!target.star && target !== P.ref) matchRef(target, true); if (trip) trip.arrived = true; hold = null; banner(target.name, target.star.G.label); target = sys.main; } else if (!target.star) { toast('Arrived: ' + target.name); say(`Arrived at ${target.name}`); if (!target.star && target !== P.ref) matchRef(target, true); if (trip) trip.arrived = true; hold = { n: 0, w: 0, t: SET[0][1] }; P.thr = 0; tracking = target; toast(`Holding position ${dist(Math.max(0, target.pos.distanceTo(P.pos) - target.R))} from ${target.name}, nose on target`); } else { setAnchor(target.star); banner(sys.name, $('#place p').textContent); glide = true; } }
  }
  if (leaving && (leaving.b !== nb || P.state !== 'fly' || glide || steerT >= 0 || brake || hold || (man && (PK.ArrowLeft || PK.ArrowRight || PK.ArrowUp || PK.ArrowDown || stick.x || stick.y)))) { leaving = null; }
  if (leaving) { leaving.t += dt; const u = upAt(nb, P.pos), goal = leaving.short ? 620 : leaveGoal(nb), f = V(0, 0, -1).applyQuaternion(P.q), side = f.clone().addScaledVector(u, -f.dot(u)); if (side.lengthSq() < .001) side.set(1, 0, 0).applyQuaternion(P.q); side.normalize(); const side0 = side.clone(); const el = alt < 1500 || leaving.short ? 1.5 : 1.3, dir = side.multiplyScalar(Math.cos(el)).addScaledVector(u, Math.sin(el)); m4.lookAt(V(), dir, u); dq.setFromRotationMatrix(m4); P.q.slerp(dq, 1 - Math.exp(-dt * 1.6)); pitch = yaw = roll = 0; if (alt < 140) P.drift.addScaledVector(u, dt * 16); want = leaving.t < 2 ? 14 : leaving.short ? 75 : Math.min(airCap, Math.max(60, Math.min(alt * .9 + 80, (goal - alt) * .8 + 30))); if (leaving.short && alt > goal) { leaving = null; props.clr = null; head = side0.clone().addScaledVector(u, .1).normalize(); P.thr = .35; } else if (!leaving?.short && leaving && alt > goal * .985) { leaving = null; P.thr = .15; P.w = Math.min(P.w, LOWV); toast(`${dist(alt)} above ${nb.name}`); } }
  if (escW !== null) want = escW;
  if (gaze || dead || P.state !== 'fly') want = 0;
  // The airlock is in use: no thrust, unless something is close ahead.
  if (inside && lock.phase !== 'in' && P.state === 'fly') { glide = false; hold = null; leaving = null; want = Math.min(inside.coast ??= P.w, cap); }
  if (multi.out && P.state === 'fly') { glide = false; hold = null; leaving = null; want = Math.min(multi.coast ??= P.w, cap); } else multi.coast = undefined; // somebody is out on the line
  if (ctl && nb && alt < Math.min(60000, nb.R * .2) && !roll) { const u = upAt(nb, P.pos), r = V(1, 0, 0).applyQuaternion(P.q), f = V(0, 0, -1).applyQuaternion(P.q); if (Math.abs(f.dot(u)) < .9) roll = -r.dot(u) * .9; } // gently level with the horizon
  if (tracking && tracking !== target) { tracking = null; head = null; }
  if (tracking && ctl && !glide && steerT < 0) { const tp = aimAt(tracking); tp.sub(P.pos); if (tp.lengthSq() > 1) head = tp.normalize(); }
  if (!ctl) { head = null; steerT = -1; }
  if (head && !glide) { const f = V(0, 0, -1).applyQuaternion(P.q), ax = V().crossVectors(f, head), s = ax.length(), a = Math.atan2(s, f.dot(head)); if (a < .0015) { if (steerT < 0) head = null; } else { if (s < 1e-6) ax.set(0, 1, 0).applyQuaternion(P.q); else ax.divideScalar(s); const st = Math.min(a, Math.min(a * 3.2, 1.2) * dt); yaw = -Math.max(-1, Math.min(1, V(1, 0, 0).applyQuaternion(P.q).dot(head) * 2.5)) * .999; P.q.premultiply(dq.setFromAxisAngle(ax, st)).normalize(); } }
  const bank = yaw; if (head) yaw = 0; const steering = !!head || steerT >= 0 || pitch !== 0 || yaw !== 0;
  P.roll += (bank * .75 - P.roll) * (1 - Math.exp(-dt * 4)); eul.set(pitch * 1.25 * dt, yaw * 1.25 * dt, roll * 1.7 * dt); dq.setFromEuler(eul); P.q.multiply(dq).normalize(); F.set(0, 0, -1).applyQuaternion(P.q);
  if (hole) { holeStep(dt); D.copy(F); lastList = list; EN.skip = true; EN.last = 0; vSkip = true; ACC.set(0, 0, 0); { const k = PK.KeyW ? .9 : 0; ACC.z = -k; } weatherStep(dt, 0, false, 0, V()); camera(dt, V()); return; }
  const rate = leaving ? Math.min(1.4, GENTLE / Math.max(1, Math.abs(want - P.w))) : want > P.w ? (boost || glide ? 1.1 : 1.6) : brake || stop || (hold && !boost && P.w > Math.max(hold.w, 120) * 1.1) ? 5.5 : glide || inAir ? 3 : 1.7; P.dEta = null;
  if (P.w > LOWV && P.state === 'fly' && !gaze && !dead) { const [c, s] = turnAngle(D, F); const big = s > .02 || c < 0 || Math.atan2(s, c) * P.w / AMAX > ROTT; if (locked && big && !apB && (steering || (glide && (s > .03 || c < 0)))) unlock(); }
  { let way = nearD; if (P.w > 1e6 && nearD < .05 * LY) { way = .05 * LY; for (const b of bodies) way = Math.min(way, ahead(tmp2.copy(b.pos).sub(P.pos), D, b.R)); }
    const k = cruise.step(dt, P.state === 'fly' && !apB && !glide && !gaze && !dead && !escapeG && !stop && !brake && !inAir && locked && lock.phase === 'in' && !multi.out, gearAt(P.w), P.w, way); if (k > 1) W = Math.min(k, Math.max(Wlim, 1)); } // cruise.js: a high speed held gets somewhere
  const slow = P.w <= LOWV;
  const aiming = !!head && steerT <= .25 && turnAngle(F, head)[1] > .12 || (!!head && steerT <= .25 && F.dot(head) < 0), goal = head && steerT <= .25 ? head : F;
  if (P.state === 'descend') { /* flown by the landing computer */ }
  else if (apB) { /* flown by the autopilot */ }
  else if (!locked && !slow && coast && !brake && !stop && P.state === 'fly') { /* nose on the waypoint, still on the old course */ }
  else if (!locked && !slow && !brake && !stop && P.state === 'fly') { // course change: first brake along the old course, then swing the velocity round at the lower speed
    const [c, s] = turnAngle(D, goal), ang = Math.atan2(s, c), cap = AMAX * dt / C0; if (turn && !glide) { const [c0, s0] = turnAngle(turn.from, goal); turn.goal = Math.min(turn.goal, afterTurn(turn.w0, c0, s0)); }
    const vGoal = turn && !glide ? turn.goal : phys(P.w, c, s);
    if (P.w > vGoal * 1.003 + 1) { const e0 = rapidity(P.w), e1 = rapidity(vGoal), step = Math.min((e0 - e1) * (1 - Math.exp(-dt * 3)) + 1e-12, cap * Wlim); W = Math.min(Math.max(W, step / cap), Math.max(Wlim, 1)); P.w = Math.sinh(e0 - step) * C0; P.dEta = step; if (turn) turn.swing = false; }
    else if (ang > 1e-4) { const w = Math.max(P.w, 1); if (turn && !turn.swing) { turn.swing = true; const E = kinetic(2 * w * Math.sin(ang / 2)); EN.total += E; st.spent = (st.spent || 0) + E; EN.burn += E; if (trip) trip.E += E; }
      // perpendicular proper acceleration a turns proper velocity w at a / w radians per second of ship time
      const want = ang * (1 - Math.exp(-dt * 2.5)); W = Math.min(Math.max(W, want * w / (AMAX * dt)), Math.max(Wlim, 1)); const rot = Math.min(want, AMAX * dt * W / w), ax = V().crossVectors(D, goal); if (ax.lengthSq() > 1e-20) D.applyAxisAngle(ax.normalize(), rot); P.dEta = rot * w / C0; }
    const [c2, s2] = turnAngle(D, F); if (glide && c2 > 0 && s2 < .004) endTurn(); else if (!steering && c2 > 0 && s2 < .012 && (glide || !turn || P.w < turn.goal * 1.03)) endTurn();
  } else if (slow && P.state === 'fly') { // ordinary flight: thrusters push the velocity vector round, so the ship drifts a little
    if (!locked) { endTurn(); want = Math.min(want, Math.max(P.w, CRUISE)); } const v = D.clone().multiplyScalar(P.w), k = 1 - Math.exp(-dt * (want > LOWV ? rate : Math.max(rate, inAir ? 3 : 2))), dv = F.clone().multiplyScalar(want).sub(v).multiplyScalar(k); if (want <= LOWV && !boost && !escapeG && dv.length() > GENTLE * dt * W) dv.setLength(GENTLE * dt * W); if (dv.length() > AMAX * dt * W) dv.setLength(AMAX * dt * W); v.add(dv); P.w = v.length(); if (P.w > 1e-6) D.copy(v).divideScalar(P.w); else D.copy(F); if (P.w > LOWV) lockCourse();
  } else { const e0 = rapidity(P.w), e1 = rapidity(Math.max(0, want)), cap = AMAX * dt / C0, step = Math.max(-cap * Wlim, Math.min(cap * Wlim, (e1 - e0) * (1 - Math.exp(-dt * rate)))); W = Math.min(Math.max(W, Math.abs(step) / cap), Math.max(Wlim, 1)); P.w = Math.sinh(e0 + step) * C0; if (locked) { const [c, s] = turnAngle(D, F), ang = Math.atan2(s, c), mr = AMAX * dt * W / Math.max(P.w, 1); if (ang <= mr || P.w <= LOWV) D.copy(F); else { const ax = V().crossVectors(D, F); if (ax.lengthSq() > 1e-24) D.applyAxisAngle(ax.normalize(), mr); } } }
  if (ctl && !glide && !free && locked && !escapeG) P.w = Math.min(P.w, Math.max(cap * 1.4, 120)); if (P.w < .02 || (stop && P.w < .5)) { P.w = 0; D.copy(F); if (stop && P.drift.length() < .5) P.drift.set(0, 0, 0); }
  const mDir = matchV.clone().normalize().negate(), mA = matchStep(dt, inAir);
  thrustStep(dt * W, inAir && P.w > 260 && !brake && want < P.w);
  energyStep(dt * W);
  if (mA > 0) { EN.a = Math.max(EN.a, mA); ENG.copy(mDir).multiplyScalar(mA); ACC.copy(mDir.applyQuaternion(P.q.clone().invert())).multiplyScalar(Math.min(1, .08 + Math.log10(1 + mA / 8) / 8)); }
  // relativity: P.w is proper velocity (celerity), so speed stays below c while ship time shrinks every journey
  const cw = P.w / C0; gamma = Math.sqrt(1 + cw * cw); beta = cw / gamma; st.years += dt * W * gamma * (GH.dil || 1) / 3.156e7; st.earthT += dt * W * gamma * (GH.dil || 1); yearsShip += dt / 3.156e7;
  const gv = 1 + (gamma - 1) / (1 + (gamma - 1) / 2); const bv = Math.sqrt(Math.max(0, 1 - 1 / (gv * gv))); shared.uBeta.value += (bv - shared.uBeta.value) * (1 - Math.exp(-dt * 6)); if (shared.uBeta.value < 1e-3 && bv < 1e-3) shared.uBeta.value = 0; shared.uBDir.value.copy(D); shared.uLogG.value = Math.log(gamma);
  for (const b of bodies) if (b.uFall) { const x = P.pos.distanceTo(b.pos) / b.R, k = Math.max(0, Math.min(1, (2.2 - x) / 1.17)), f = k * k * (3 - 2 * k); b.uFall.value = f; if (f > 0) shared.uBeta.value *= 1 - f; }
  gravityStep(dt * W);
  P.drift.multiplyScalar(Math.exp(-dt * (GH.over ? .05 : .9))); const move = D.clone().multiplyScalar(P.w * dt * W).addScaledVector(P.drift, dt * W).addScaledVector(matchV, dt * W); if (P.state === 'fly' && !gaze) { // never pass through a body within one frame
    const L = move.length(); if (L > 1) { const u = move.clone().divideScalar(L); for (const b of bodies) { const o = b.pos.clone().sub(P.pos), t = o.dot(u); if (t < 0 || t > L + b.R) continue; const q = o.clone().addScaledVector(u, -t).length(); if (q < b.R && o.length() > b.R) { const k = t - Math.sqrt(b.R * b.R - q * q); if (k < L) move.setLength(Math.max(0, k + (b.kind === 'blackhole' || b.kind === 'quasar' ? b.R * .002 : -b.R * .001))); } } } P.pos.add(move); } else move.set(0, 0, 0);
  // surfaces
  const heat = inAir && !apB ? Math.min(1, dens * Math.pow(P.w / 1500, 2) * 1.1) : 0; plasma.material.uniforms.uI.value += (heat - plasma.material.uniforms.uI.value) * dt * 3; plasma.visible = plasma.material.uniforms.uI.value > .01; if (heat > .3) shake = Math.max(shake, heat * .35);
  let star01 = 0, bend = 0; nearHole = null;
  for (const b of bodies) { const r = b.pos.clone().sub(P.pos), d = r.length();
    if (b.kind === 'star') { star01 = Math.max(star01, 1 - (d / b.R - 1.1) / .8); if (d < b.R * 1.01) die('star'); else if (d < b.R * 1.9 && !dead) { coronaT += dt; if (coronaT > 4) gain('star'); } }
    if (b.kind === 'pulsar') { if (d < b.R * 1.05) die('pulsar'); if (b.beam && d < b.R * 4000) { const on = Math.abs(r.dot(b.beam) / d) > Math.cos(.16); if (on && !beamWas) { flashC.set(.4, .8, 1); flash = .3; audio.tone(90, .7, .3, 'sine', 45); if (d < b.R * 4000 && ++beamHits >= 3) gain('pulsar'); } beamWas = on; } }
    if (b.kind === 'blackhole' || b.kind === 'quasar') { bend = Math.max(bend, Math.max(0, 1 - (d / b.R - 1) / 8)); if (d < b.R * 60) nearHole = { b, d }; if (d < b.R * 9 && b.kind === 'blackhole') { holeT += dt; if (holeT > 5) gain('blackhole'); } if (b.jet) { const y = -r.dot(b.jet), rad = r.clone().addScaledVector(b.jet, y).length(), hh = Math.abs(y) / b.jetLen; if (hh > .02 && hh < 1 && rad < b.R * (.5 + 3.9 * hh)) { shake = Math.max(shake, .3); P.drift.addScaledVector(b.jet, Math.sign(y) * b.R * .5 * dt); jetT += dt; if (jetT > 2) gain('quasar'); } } if (d < b.R && !dead && P.state === 'fly' && !warp) return enterHole(b, d); } }
  if (nb?.terrain && P.state === 'fly' && !dead && alt < 20000 && move.length() > 3) { const st0 = P.pos.clone().sub(move); for (let k = 1; k <= 6; k++) { const q = st0.clone().addScaledVector(move, k / 6), u = upAt(nb, q); const qd = q.distanceTo(nb.pos); if (qd < nb.R + nb.terrain.floor(u, qd) + 15 * K9) { P.pos.copy(q); break; } } }
  if (nb && P.state === 'fly' && !dead) { const u = upAt(nb, P.pos);
    if (nb.kind === 'gas') { const dep = nb.R - P.pos.distanceTo(nb.pos); if (dep > nb.atm.H * .5) { shake = Math.max(shake, .4); if (dep > nb.atm.H * 3) die('gas'); } }
    else if (nb.terrain) { const d = P.pos.distanceTo(nb.pos), g = nb.R + nb.terrain.floor(u, d) + (leaving || takeT > 0 ? 24 : 15) * K9; /* cavity-aware: the ship can fly into craters */ if (d < g) { const vn = D.dot(u) * P.w + P.drift.dot(u); P.pos.copy(nb.pos).addScaledVector(u, g); if (vn < -140 && P.inv < 0) { die('crash', 'Hit the ground at ' + dist(-vn) + '/s'); } else if (vn < -45) { P.hull -= Math.min(45, -vn * .12); audio.boom(.4); shake = 1; P.w *= .35; P.drift.addScaledVector(u, 18 + -vn * .1); if (P.hull <= 0 && P.inv < 0) die('crash'); } else { P.drift.addScaledVector(u, Math.max(0, 3 - P.drift.dot(u))); } } } }
  if (nb?.terrain && !dead && alt < 400 && (P.state === 'fly' || P.state === 'descend')) { const rp = P.pos.clone().sub(nb.pos), hitN = props.collide(rp, SCALE, 2); if (hitN) { P.pos.copy(rp).add(nb.pos); const vn = D.dot(hitN) * P.w + P.drift.dot(hitN); if (vn < -8) { P.hull -= Math.min(40, -vn * .12); audio.boom(.4); shake = Math.max(shake, .8); P.w *= .45; P.drift.addScaledVector(hitN, 8 - vn * .25); if (P.hull <= 0 && P.inv < 0) die('rock'); } else P.drift.addScaledVector(hitN, 2); } }
  if (nb && P.state === 'fly' && !dead) for (const e of bots.field.list) if (e.space && e.model && e.d < e.R * 3 + 400) { const rp = P.pos.clone().sub(e.body.pos), n = bots.field.push(e, rp, SCALE); if (n) { P.pos.copy(rp).add(e.body.pos); const vn = D.dot(n) * P.w + P.drift.dot(n) - e.v.dot(n); if (vn < -8) { P.hull -= Math.min(40, -vn * .12); audio.boom(.4); shake = Math.max(shake, .8); P.w *= .45; P.drift.addScaledVector(n, Math.min(60, 8 - vn * .25)); if (P.hull <= 0 && P.inv < 0) die('rock', 'Flew into the foundry'); } else P.drift.addScaledVector(n, 2); } }
  if (P.state === 'descend') { if (land.b !== nb && !land.b.terrain) stopLanding('Landing cancelled'); else { if (steerT >= 0 || PK.KeyX && (rem || !inside)) stopLanding('Landing cancelled'); else landStep(dt); } }
  if (P.hull < 100 && performance.now() - (P.hitT || -1e9) > 6000) P.hull = Math.min(100, P.hull + dt * 4);
  post.u.uHeat.value += (Math.max(0, Math.min(1, star01)) * .5 - post.u.uHeat.value) * dt * 3; post.u.uBend.value += (Math.min(1, bend) * .5 - post.u.uBend.value) * dt * 3;
  // re-anchor to whichever star is nearest
  if ((scanT -= dt) < 0) { scanT = .2; if (P.state === 'fly') { const u = uniPos(); galNear = uni.nearest(u, 24); const n = uni.near(u, 1)[0]; if (n[0] !== cur && (P.w < 2e4 * LY || (target?.star && target.star.G === n[0])) && n[1] / n[0].R < gal.length() / cur.R * .8) switchGalaxy(n[0]); $('#place').classList.toggle('void', gal.length() > cur.R * 1.5); if (gal.length() > cur.R * 1.5) { $('#place h2').textContent = 'Intergalactic space'; $('#place p').textContent = `${dist((gal.length()) * LY)} from ${cur.name}`; voidT = true; } else if (voidT) { voidT = false; $('#place h2').textContent = sys.name; $('#place p').textContent = `${starClass(anchor)}, ${bodies.length - 1} known bodies, ${cur.name}`; } }
    const ns = stars.nearest(galPos(), 14); near = ns.map(([s, d]) => ({ name: starName(s), d: d * LY - starRadius(s), s })); if (ns[0] && ns[0][0].id !== anchor.id && P.state === 'fly') { const dA = P.pos.length() / LY; if (ns[0][1] < dA * .6 && dA > .05 && P.w < (glide ? 8 : 1500) * LY) { setAnchor(ns[0][0]); } } for (const n of sky.nebs || []) if (Math.hypot(n.x - gal.x, n.y - gal.y, n.z - gal.z) < n.R * .75) { if (P.w < 100 * LY) gain('nebula'); } }
  if (voidT) list.length = 0; { const u = uniPos(); for (const [G] of galNear) { const d = Math.hypot(G.pos[0] - u.x, G.pos[1] - u.y, G.pos[2] - u.z); if (G === cur && !voidT) continue; list.push({ name: G.name, d: Math.max(0, d - G.R) * LY, g: G }); } }
  list.push(...near.filter(n => n.s.id !== anchor.id).map(n => ({ name: n.name, d: n.d, s: n.s }))); list.sort((a, b) => a.d - b.d); lastList = list;
  weatherStep(dt, dens, inAir, h, move); camera(dt, move);
}
let nearHole = null, lastList = [], voidT = false, galNear = [];
const arrive = b => b.kind === 'post' ? b.R + 3000 : Math.max(safeR(b), arrive0(b)); // a station has no pull of its own
const arrive0 = b => b.type === 'asteroid' ? b.R * 2.2 + 120 : b.kind === 'rock' ? b.R * 1.35 + (b.atm ? b.atm.top : 0) + 300 : b.kind === 'gas' ? b.R * (b.ring ? 3 : 1.9) : b.kind === 'star' ? b.R * 3.2 : b.kind === 'pulsar' ? b.R * 60 : b.R * 18;
// Set from the Insert menu: a fixed weather (kind, intensity) and extra fog.
let wxOver = null, fogOver = 0, shotWanted = false, fogNow = 0, cloudFog = 0;
// Inside the hull, away from the big windows: no rain, no dust, no haze, and hardly a sound of it.
const shelter = () => !!inside && !inside.survey && inside.gun == null && inside.room?.id !== 'cockpit';
function weatherStep(dt, dens, inAir, h, move) {
  const b = nb; let k = 'clear', i = 0; const here = P.state === 'walk' ? walk.pos : P.pos;
  if (b && inAir && b.weather.length && h < b.atm.cloudH * 1.2 + 500 && b.kind === 'rock') { const u = upAt(b, here), n = noise(u.x * 7 + clock.value * .004, u.y * 7, u.z * 7 + clock.value * .003, 5) + .12; k = b.weather[Math.min(b.weather.length - 1, Math.floor((noise(u.x * 3, u.y * 3, u.z * 3, 9) * .7 + .5) * b.weather.length))] || b.weather[0]; i = Math.max(0, Math.min(1, (n + .25) * 2.2)) * Math.max(0, Math.min(1, (b.atm.cloudH * 1.2 + 500 - h) / 1500)); if (k === 'clear') i = 0; }
  if (wxOver && b?.atm && b.kind === 'rock') { k = wxOver.k; i = k === 'clear' ? 0 : wxOver.i; } else if (k === 'mist') i *= .55;
  if (k !== wx.k) { wx.f -= dt * .8; if (wx.f <= 0) { wx.k = k; wx.f = 0; } } else wx.f += (i - wx.f) * dt * .8; const f = Math.max(0, wx.f), K = wx.k, u = weather.u;
  const S = { rain: [34, .022, [.6, .7, .85], .4, .00009, 0], storm: [44, .026, [.6, .68, .8], .55, .00016, 0], snow: [3.5, .03, [1, 1, 1], .9, .00018, 1.2], blizzard: [16, .016, [1, 1, 1], .9, .0009, 1.5], dust: [22, .02, [.8, .55, .32], .5, .00045, .8], ash: [2.5, .03, [.5, .42, .4], .8, .00012, 1.2], acid: [32, .032, [.74, .94, .29], .76, .009, 0], mist: [0, 0, [1, 1, 1], 0, .03, 0], diamond: [1.2, .04, [.8, .95, 1], 1, .00003, 1.5] }[K];
  let fog = 0, fl = 0;
  if (S && f > .01 && b?.terrain && b.atm) { const up = upAt(b, here), side = V().crossVectors(up, Math.abs(up.y) < .9 ? V(0, 1, 0) : V(1, 0, 0)).normalize(); const wind = K === 'dust' || K === 'blizzard' ? 1.4 : .25; u.uVel.value.copy(up).multiplyScalar(-S[0] * (wind > 1 ? .15 : 1)).addScaledVector(side, S[0] * wind); u.uLen.value = S[1]; u.uCol.value.set(...S[2]); const day = Math.max(.05, Math.min(1, up.dot(b.sunDir) * 2 + .5)); u.uCol.value.multiplyScalar(.25 + .75 * day); if (K === 'lava' || K === 'ash') u.uCol.value.addScalar(.02); u.uInt.value = f * S[3]; u.uSway.value = S[5]; const v = u.uVel.value; u.uCam.value.x = ((u.uCam.value.x + camMove.x - v.x * dt) % 70 + 70) % 70; u.uCam.value.y = ((u.uCam.value.y + camMove.y - v.y * dt) % 70 + 70) % 70; u.uCam.value.z = ((u.uCam.value.z + camMove.z - v.z * dt) % 70 + 70) % 70; weather.mesh.visible = S[0] > 0 && P.w < 400 && !shelter(); u.uMin.value = inside ? 9.5 : 1; /* past the widest deck (8 m): rain shows only through the windows */ fog = S[4] * (K === 'mist' ? f * f : f); if (K === 'storm') { lit -= dt; if (lit < -2 - Math.random() * 9) { lit = .35; setTimeout(() => inside && !inside.survey ? audio.boom(.05, 90) : audio.boom(.5, 260), 500 + Math.random() * 1500); } if (lit > 0) fl = Math.random() * lit * 4; } const t = b.atm.tau, m = Math.max(t.x, t.y, t.z); u_fog.copy(K === 'dust' || K === 'ash' || K === 'acid' ? V(...S[2]).multiplyScalar(.5) : V(.5, .52, .55).multiplyScalar(.7).addScaledVector(t, .3 / m)).multiply(b.sunCol).multiplyScalar(day * .75); }
  else weather.mesh.visible = false;
  const inC = b?.terrain ? b.terrain.probe(renderer, dt) : 0; cloudIn = inC;
  if (inC > .01 && b?.atm) { const up = upAt(b, here), mu = up.dot(b.sunDir), d = Math.max(.03, Math.min(1, mu * 2.2 + .35)), c = b.atm.cloudC, g = inC / (inC + .25); u_fog.lerp(V(c.x * b.sunCol.x, c.y * b.sunCol.y, c.z * b.sunCol.z).multiplyScalar(.62 * d), g); }
  // Extra fog: down to ~100 m of visibility at full, coloured like the haze.
  if (fogOver > 0 && b?.atm && b.terrain) { const d = .03 * fogOver ** 2.5; if (d > fog) { const up = upAt(b, here), day = Math.max(.05, Math.min(1, up.dot(b.sunDir) * 2 + .5)), t = b.atm.tau, m = Math.max(t.x, t.y, t.z);
      const c = V(.5, .52, .55).multiplyScalar(.7).addScaledVector(t, .3 / m).multiply(b.sunCol).multiplyScalar(day * .75); u_fog.lerp(c, fog > 0 ? Math.min(1, (d - fog) / d) : 1); fog = d; } }
  fogNow = fog; cloudFog = inC * .02;
  for (const q of bodies) { const tu = q.terrain?.u || q.u; if (!tu) continue; if (tu.uFog) tu.uFog.value = 0; if (tu.uCov && q.atm && q.terrain) { const wet = q === b && ['rain', 'storm', 'snow', 'blizzard', 'acid'].includes(K) ? f : 0, want = q.atm.cloud + (1.05 - q.atm.cloud) * Math.min(1, wet * 1.3) * (q.atm.cloud > .02 ? 1 : 0); tu.uCov.value += (want - tu.uCov.value) * Math.min(1, dt * .6); } tu.uFlash.value = q === b ? fl : 0; if (q.kind === 'gas' && q === b) { const dep = Math.max(0, 1 - h / (q.atm.H * 1.2)); tu.uFog.value = dep > 0 ? dep * dep * .0012 : 0; tu.uFogC.value.copy(q.pal[0]).multiplyScalar(.5 * Math.max(.05, upAt(q, P.pos).dot(q.sunDir))); } }
}
let gravSaid = '', walkT = 0, THR = 0, cloudIn = 0, takeT = 0, kickF = 0; const shipRel = V(), u_fog = V(), camMove = V(), lastCam = V(), camQ = new THREE.Quaternion();
function camera(dt, move) { ear = null;
  ship.group.quaternion.copy(P.q).multiply(dq.setFromEuler(eul.set(0, 0, P.state === 'fly' ? P.roll : 0)));
  if (P.state !== 'walk' && !evaOn() && !((inside?.free || inside?.fly) && !inside.buck) && astronaut.wake.points.visible) astronaut.wake.reset();
  rover.visible=false; hazeShell.visible=false;
  if((P.state!=='walk' || inside || dead) && !inside?.eva) { sightStep(false,null); arm.step(dt,false,false); astronaut.view.aim=null; }
  crosshair.hidden=P.state!=='walk' || !walk.rover || dead || !helpHidden();
  if(P.state!=='walk' || dead) salvo.clear();
  if(P.state!=='walk' || !walk.rover || dead) keys.roverTap=keys.roverFire=keys.rocketTap=false;
  if (P.state!=='walk') audio.propulsion(0,0);
  if(body.classList.contains('aboard')!==!!inside){
    hudT=0;
    $('#land').classList.remove('on');
    $('#land span').textContent='';
    body.classList.toggle('aboard',!!inside);
  }
  
  astronaut.group.visible = P.state === 'walk' && !dead;
  if (P.state === 'walk') {
    const b = nb, u = upAt(b, walk.pos);
    walk.fwd.addScaledVector(u,-walk.fwd.dot(u)).normalize();
    const f = walk.fwd.clone().applyAxisAngle(u,walk.yaw), right = V().crossVectors(f,u);
    const active = helpHidden() && mode === 'flight' && !rc; // with a drone in the air the keys are its
    const axis = (plus,minus) => active ? Number(!!plus)-Number(!!minus) : 0;
    const forward = axis(keys.KeyW || keys.ArrowUp,keys.KeyS || keys.ArrowDown) || (active && fingers?.stick.y || 0);
    const side = axis(keys.KeyD,keys.KeyA) || (active && fingers?.stick.x || 0);
    const space=active && !!keys.Space, down=active && !!keys.KeyX;
    const shift=active && !!(keys.ShiftLeft || keys.ShiftRight);
    const wet=!cave && !walk.rover && swimmable(b) &&
      walk.pos.distanceTo(b.pos)<=b.R+1.79 && b.terrain.raw(u)<-.04;
    const splash=wet && !walk.swimming && !walk.diving ? Math.max(0,-walk.vy) : 0;
    if(wet && !walk.diving && walk.vy<=0 && !walk.flying) walk.swimming=true;
    if(walk.swimming && down) {
      walk.diving=true;
      walk.swimming=false;
    }
    if(walk.swimming && (walk.jumpPressed || (space && !walk.spaceHeld))) {
      walk.swimming=false;
      walk.grounded=true;
    }
    walk.pack ??= {charge:1,delay:0,locked:false};
    const controls=walk.diving||walk.swimming?{boost:shift}:suitControls(walk,dt,b.g,space,down,shift);
    const motion=f.clone().multiplyScalar(forward).addScaledVector(right,side).clampLength(0,1);
    if (walk.rover && walk.home) {
      const course=homeCourse(walk,P,b);
      if (motion.lengthSq()) { walk.home=false; toast('Manual steering'); }
      else if (course.distance<39) {
        walk.home=false; walk.velocity.set(0,0,0);
        toast('Ship reached · B to board');
      } else {
        motion.copy(course.direction).multiplyScalar(Math.min(1,(course.distance-36)/22));
        controls.boost=false;
      }
    }
    exterior.update(walk.pos,P.pos,b.pos);
    const parked=walk.parked && !cave ? parkedPose(walk.parked,b,exterior,dt) : null;
    const contacts=parked ? parkedContacts(exterior,parked) : cave||exterior;
    const heading=walk.rover ? f.clone().applyAxisAngle(u,walk.turn) : null;
    const world=cave?{pos:b.pos,R:b.R,g:b.g,terrain:cave.terrain}:b;
    const {up,jets,blocked}=walk.diving||walk.swimming?swim(walk,b,contacts,motion,dt,space,down,shift):advanceSuit(walk,world,contacts,dt,motion,controls.lift,controls.boost,heading);
    if(!cave) elevRide(dt);
    if(walk.rover || walk.diving || dead || elev.ride) falls.reset();
    else falls.shown=falls.step(dt,{pos:walk.pos.clone().sub(b.pos),grounded:walk.grounded || walk.swimming,thrusting:controls.lift>0 || walk.brake>0,impact:walk.impact,splash}), falls.shown && falls.shown !== falls.felt && (falls.felt = falls.shown, falls.fresh = true);
    if(walk.rover) {
      walk.obstructed=blocked ? (walk.obstructed||0)+dt : 0;
      if(walk.home && walk.obstructed>.45) {
        walk.home=false;
        toast('Return route blocked · Steer around the obstacle');
      }
    }
    if (!walk.rover && !(walk.brake > 0)) usePack(walk.pack,dt,jets,!space && !down && !shift && !motion.lengthSq());
    const suit = astronaut.group;
    // Turn toward the travel direction without snapping on a strafe or stop.
    const desired = walk.pov && !walk.rover ? 0 : walk.rover ? (motion.lengthSq() ? Math.atan2(-motion.dot(right),motion.dot(f)) : walk.turn) : walk.grounded || ((walk.swimming || walk.diving) && motion.lengthSq()) ? Math.atan2(-side,forward) : walk.flying ? 0 : walk.turn;
    const delta = desired - walk.turn;
    walk.turn += Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*13));
    if (walk.pov && !walk.rover) walk.turn = 0;
    const facing = f.clone().applyAxisAngle(up,walk.turn);
    const deckUp=walk.rover ? walk.hoverUp : up;
    if(walk.rover) facing.addScaledVector(deckUp,-facing.dot(deckUp)).normalize();
    suit.quaternion.setFromRotationMatrix(m4.lookAt(V(),facing,deckUp));
    if (walk.rover) {
      const bank=THREE.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-1,1)*Math.min(1,walk.velocity.length()/12);
      walk.bank=THREE.MathUtils.damp(walk.bank||0,bank,6,dt);
      suit.rotateZ(walk.bank*.19);
      rover.drive(dt,walk.velocity.length(),walk.home,walk.burst,walk.pressure,walk.airDrive);
    }
    toolStep(dt);
    astronaut.animate(dt,walk.velocity.length(),!walk.grounded,jets.applyQuaternion(suit.quaternion.clone().invert()),walk.rover,false,walk);
    multi.jets = jets;
    const firing=astronaut.wake.ports.reduce((peak,p)=>Math.max(peak,p.level),0);
    const drive=walk.rover ? Math.max(walk.airDrive,Math.min(1,walk.velocity.length()/40)) : 0;
    audio.propulsion(walk.rover ? .012+.043*drive+walk.burst*3 : firing,walk.rover ? .11+.23*drive+walk.pressure*.26 : 0);
    walk.riderEye = walk.rover && walk.pov ? astronaut.eye(V()).applyQuaternion(suit.quaternion).add(walk.pos).addScaledVector(up,-1.75) : null;
    const {position,look}=photo?.(up) ?? chaseView(walk,world,up,f,contacts,dt);
    camPos.copy(position);
    cave?.update(camPos,walk.pos);
    if(walk.diving) {
      hazeShell.visible=true;
      hazeShell.material.uniforms.up.value.copy(up);
      hazeShell.material.uniforms.depth.value=walk.depth;
    }
    if(cave || walk.diving) weather.mesh.visible=false;
    cam.quaternion.setFromRotationMatrix(m4.lookAt(V(),look,up));
    const lens=rc?.rover ? rcFly(rc,dt,rcTurn.x,rcTurn.y) : null; rcTurn.x=rcTurn.y=0;
    if(lens) { camPos.copy(lens.eyeW); cam.quaternion.copy(lens.wq); }
    suit.position.copy(walk.pos).sub(camPos).addScaledVector(up,-1.75);
    suit.visible = !dead && (walk.boom>.65 || walk.pov || !!lens);
    astronaut.view.pov += ((walk.pov && !lens ? 1 : 0) - astronaut.view.pov) * Math.min(1, dt * 10);
    rover.visible=walk.rover && suit.visible;
    if(rover.visible) {
      rover.position.copy(suit.position);
      rover.quaternion.copy(suit.quaternion);
    }else if(parked)showParked(parked,b,dt);
    if(walk.rover && !dead) {
      const rocket=walk.guns.step(dt,active,keys.roverTap || keys.roverFire,keys.rocketTap || keys.KeyH);
      salvo.update(b,walk,suit,camPos,dt,rocket,exterior,props,cam);
      if(walk.guns.beam)roverBeam(b,suit,dt);
      updateRoverAim();
      keys.roverTap=keys.rocketTap=false;
    } else if(!dead && (salvo.busy || arm.kind==='blast' || multi.on)) salvo.update(b,walk,suit,camPos,dt,false,exterior,props,cam);
    if(scope.on) suit.visible=false;
    armStep(dt,b,suit,active && !dead && !walk.rover && !walk.diving && !walk.swimming);
    const pressure=b.atm ? b.atm.press*Math.exp(-Math.max(0,walk.pos.distanceTo(b.pos)-b.R)/b.atm.H) : 0;
    astronaut.wake.update(dt,suit,walk.velocity.clone().addScaledVector(up,walk.vy),pressure);
    astronaut.wake.points.visible &&= suit.visible;
  }
  else if (homeAway()) { eul.set(0, 0, P.roll); camQ.copy(P.q).multiply(dq.setFromEuler(eul)); homeQ.copy(camQ).multiply(DECKS); home.frame(dt); const c = home?.pic.cam; if (!c) return; cam.quaternion.copy(homeQ).multiply(c.quaternion); A.copy(c.position).applyQuaternion(homeQ); camPos.copy(P.pos).add(A); shipRel.copy(A).negate(); }
  else if (inside?.survey) surveyView(dt);
  else if (inside) { const I = inside, inn = ship.interior, ok = helpHidden() && mode === 'flight'; eul.set(0, 0, P.state === 'fly' ? P.roll : 0); dq.setFromEuler(eul); camQ.copy(P.q).multiply(dq);
    // The planet pulls from where it is, as hard as it is near (station/felt.js).
    const cq = camQ.clone().invert(), aboard = v => plan(v.clone().applyQuaternion(cq)), pulled = aboard(PULL), w = weight(pulled, aboard(FELT).sub(pulled), I.weight), gI = (w || NONE).clone(); I.weight = !!w;
    if (transit.isOpen) { transit.move(I.mx, I.my); I.mx = I.my = 0; I.v.multiplyScalar(Math.exp(-dt * 4)); /* no drifting off meanwhile */ if (I.buck || I.ride || I.gun != null || I.eva) transit.close(); }
    const afloat = !!I.eva || I.free && !I.buck;
    const mv = ok && !I.ride && !transit.isOpen && I.gun == null, look0 = I.gun == null && !transit.isOpen;
    const inp = { f: mv ? (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) : 0, r: mv ? (keys.KeyD && !afloat || keys.ArrowRight ? 1 : 0) - (keys.KeyA && !afloat || keys.ArrowLeft ? 1 : 0) : 0, u: mv ? (keys.Space ? 1 : 0) - (keys.KeyX ? 1 : 0) : 0, roll: mv ? (keys.KeyQ || keys.KeyA && afloat ? 1 : 0) - (keys.KeyR || keys.KeyD && afloat ? 1 : 0) : 0, // weightless, A and D roll, as they do the ship
      run: keys.ShiftLeft, dyaw: look0 ? -I.mx * .0022 : 0, dpitch: look0 ? -I.my * .0022 : 0 };
    if (look0) I.mx = I.my = 0; // used up: the view stops when the mouse does
    if (mv && fingers) { inp.f ||= fingers.stick.y; inp.r ||= fingers.stick.x; }
    I.pov = walk.pov; if (I.sit && (I.buck || I.ride || I.eva || I.gun != null)) I.sit = null;
    walk.pack ??= { charge: 1, delay: 0, locked: false }; inp.dry = walk.pack.locked;
    const was = I.room; I.g = gI.length(); I.pull = gI; I.by = { world: pulled.length() > .3, engine: aboard(FELT).sub(pulled).length() > 1 };
    { if (multi.on) lock.follow(multi.crew.lock); const now = lock.step(dt); if (now === 'open' && inLock(I.p)) { if (P.state === 'landed') { lock.reset(); stepOut(); return camera(dt, move); } evaBegin(I); toast(`Outside on a ${LINE} m line · F reels you in`); } }
    if (I.ride) { const p0 = I.p.clone(); stepBody(I, gI, { ...inp, f: 0, r: 0, u: 0 }, dt, inn.iris, inn.solids); I.p.copy(p0); if (stepRide(I, dt)) { audio.tone(330, .2, .07, 'sine', 330); I.boom = undefined; } }
    else if (I.sit) stepSit(I, inp);
    else if (I.eva) evaStep(I, inp, dt);
    else if (I.gun == null) stepBody(I, gI, inp, dt, inn.iris, inn.solids);
    // Heavy, the jets drink from the same tank as outside; weightless a breath of gas is enough.
    { const on = I.fly && I.jets && !I.ride && !I.sit && !I.eva; if (!on && I.fly && (I.ride || I.sit)) I.fly = false; usePack(walk.pack, dt, on ? I.jets : V(), !inp.u); audio.propulsion(on ? Math.min(.75, I.jets.length() / 34) : 0, 0); }
    if (inn.car) { inn.car.visible = !!I.ride && !I.ride.climb; inn.car.position.copy(I.p); inn.liftGlass.uniforms.uRun.value = I.ride ? 1 : 0; }
    if (I.room !== was && I.room && !I.buck && !I.ride && !I.room.tunnel && I.room.name !== was?.name) toast(I.room.name);
    if (I.bump > 1.5) { audio.tone(70 + Math.random() * 30, .12, Math.min(.12, I.bump * .02), 'sine', 45); I.bump = 0; }
    I.idleT = I.free ? (I.idleT || 0) + dt : 0; I.spot = I.buck || I.ride || (I.eva && !inLock(I.p)) ? null : inn.reach(I.p);
    const {feet,eye,view:qc,visible}=I.gun!=null?rcEye(I,dt):I.eva?spaceView(I,dt,walk.pov):I.ride && !walk.pov?rideView(I,I.ride,dt):cabinView(I,inn,dt,walk.pov||!!I.sit?.seat.lie);
    I.look = qc.clone();
    const cabinQ=camQ.clone().multiply(inn.group.quaternion);
    const suit=astronaut.group;
    suit.visible=visible && !dead;
    suit.position.copy(feet).sub(eye).applyQuaternion(cabinQ);
    suit.quaternion.copy(cabinQ).multiply(I.body);
    const speed=I.buck || I.ride || I.free||I.fly?0:Math.hypot(I.v.x,I.v.z);
    astronaut.view.free=I.free && !I.buck && !I.ride?{speed:I.v.length(),stroke:I.stroke,near:I.near}:null;
    astronaut.view.pov += (((walk.pov || I.sit?.seat.lie) && !I.buck ? 1 : 0) - astronaut.view.pov) * Math.min(1, dt * 10); astronaut.view.hold = inn.hands.hold;
    if(I.eva) armSpace(dt, ok && !dead && armsOut());
    toolStep(dt);
    if(scope.on) suit.visible=false;
    astronaut.animate(dt,speed,!!I.fly&&!I.ride&&!I.sit,I.eva?.jets||cabinJets(I),I.buck||!!I.sit&&!I.sit.seat.lie,I.buck||!!I.sit&&!I.sit.seat.lie);
    if(I.eva) lock.drawLine();
    if(I.eva || (I.free || I.fly) && !I.buck){ astronaut.wake.update(dt,suit,V(I.v.x,I.v.z,-I.v.y).applyQuaternion(camQ),0); astronaut.wake.points.visible&&=suit.visible; }
    { const H = inn.hands, able = ok && !I.buck && !I.eva && I.gun == null && !dead; if (!able && H.held) { H.drop(); windT = 0; }
      if (able && !I.ride) H.look(I, eye, V(0, 0, -1).applyQuaternion(qc), feet.clone().addScaledVector(V(0, 1, 0).applyQuaternion(I.body), 1.5), dt); else H.aimed = null;
      const back = cabinQ.clone().invert(), palm = astronaut.palm(V()).applyQuaternion(back).add(eye); H.step(dt, palm, I.body); $('#grabdot').className = able && !I.ride && !transit.isOpen && walk.pov ? H.aimed || H.held ? 'on near' : 'on' : ''; $('#grabdot').style.setProperty('--w', H.held ? windUp() : 0); }
    $('#deck-name').textContent=I.eva && !inLock(I.p) ? 'Outside · ' + Math.round(I.p.distanceTo(LOCK.hook)) + ' m' : !I.buck && inLock(I.p) ? 'Airlock' : I.room?.name || '';
    inn.u.uEye.value.copy(eye); const sd = (nb ? nb.sunDir : sys.main.pos.clone().sub(P.pos).normalize()).clone().applyQuaternion(P.q.clone().invert()); inn.u.uSunD.value.set(sd.x, -sd.z, sd.y); inn.u.uSunC.value.set(sys.main.color.r, sys.main.color.g, sys.main.color.b); if (hole) inn.u.uAlarm.value = 1; else inn.u.uAlarm.value = (nearFoe(), foeNear) && I.p.y > 95 && I.p.y < 102 ? 1.6 : 0; inn.wasHole = !!hole; inn.update(dt, { outside: !!I.eva, q: I.buck ? I.body : multi.on && multi.crew?.pilot ? new THREE.Quaternion().fromArray(multi.crew.pilot) : null, g: gI, heavy: !I.free, person: I.buck || I.ride ? null : { p: I.p, v: I.v, up: V(0, 1, 0).applyQuaternion(I.body) }, eye, tone: (...a) => audio.tone(...a), toast, say, station: inn, power: THR, speed: P.w, planet: nb, arrays: ship.arrays?.(), state: P.state, contacts });
    if ((inn.tt -= dt) < 0) { inn.tt = .25; const [n, un] = speedText(P.w); inn.text([P.state === 'landed' ? `Landed on ${nb?.name}` : `${n} ${un}`, hold ? `Gear ${gearName(hold.n)}, ${hold.t}` : glide ? 'Autopilot' : 'Manual', `Waypoint: ${target?.name || 'none'}`, `Felt gravity ${gees(gI.length())}`, `Energy spent: ${si(st.spent || 0, 'J').replace(/<sup>/g, '^').replace(/<[^>]+>/g, '')}`]); }
    cam.quaternion.copy(cabinQ).multiply(qc); A.set(eye.x, eye.z, -eye.y).applyQuaternion(camQ); camPos.copy(P.pos).add(A); shipRel.copy(A).negate(); }
  else if (gaze && target && !target.star) { if (!gz) { const l = target.sunDir && target.sunDir.lengthSq(); const d = P.pos.clone().sub(target.pos); gz = { a: l ? Math.atan2(target.sunDir.x, target.sunDir.z) + .8 : Math.atan2(d.x, d.z), p: 0 }; } gz.a += dt * .05; gz.p += dt * .1; const D = target.kind === 'rock' ? target.R * 2.6 : arrive(target) * 1.15; camPos.set(Math.sin(gz.a) * D, D * (.16 + .12 * Math.sin(gz.p)), Math.cos(gz.a) * D).add(target.pos); m4.lookAt(camPos, target.pos, V(0, 1, 0)); cam.quaternion.setFromRotationMatrix(m4); P.w = 0; P.pos.copy(camPos); P.q.copy(cam.quaternion); }
  else { const tall = nb && (P.state === 'landed' || (P.state === 'descend' && land && (land.phase === 'down' || F.dot(upAt(nb, P.pos)) > .55)) || (leaving && alt < 800)); if (tall) { const u = upAt(nb, P.pos), hh = (land?.h || V(1, 0, 0).applyQuaternion(P.q)).clone(); hh.addScaledVector(u, -hh.dot(u)); if (hh.lengthSq() < .01) hh.set(1, 0, 0).applyQuaternion(P.q).addScaledVector(u, -u.x); hh.normalize().addScaledVector(u, P.state === 'landed' ? -.02 : -.12); m4.lookAt(V(), hh, u); camQ.setFromRotationMatrix(m4); } else camQ.copy(P.q); camBase.slerp(camQ, 1 - Math.exp(-dt * 5.5)); if (!look.on && !look.pinned) { look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)) * Math.exp(-dt * 4); look.pitch *= Math.exp(-dt * 4); } look.q.setFromEuler(eul.set(look.pitch, look.yaw, 0, 'YXZ')); eul.order = 'XYZ'; cam.quaternion.copy(camBase).multiply(look.q); A.set(0, tall ? 1.2 : 3.4, tall ? 15 : 19).multiplyScalar(home?.real ? home.span : SCALE).applyQuaternion(cam.quaternion); camPos.copy(P.pos).add(A); shipRel.copy(A).negate(); if (nb?.terrain && alt < 400) { const u = upAt(nb, camPos), g = nb.R + nb.terrain.height(u) + 1.2, d = camPos.distanceTo(nb.pos); if (d < g) { camPos.addScaledVector(u, g - d); shipRel.addScaledVector(u, d - g); } } }
  if (photo && P.state !== 'walk' && !inside) { const u = nb?.terrain ? upAt(nb, P.pos) : V(0, 1, 0).applyQuaternion(P.q), v = photo(u); camPos.copy(v.position); cam.quaternion.setFromRotationMatrix(m4.lookAt(V(), v.look, v.up || u)); shipRel.copy(P.pos).sub(camPos); }
  if(P.state==='landed' && walk.parked && nb?.terrain)showParked(parkedPose(walk.parked,nb,exterior,dt),nb,dt);
  if (P.state === 'walk' || (gaze && !inside)) shipRel.copy(P.pos).sub(camPos); camMove.copy(camPos).sub(lastCam); lastCam.copy(camPos); if (P.pos.length() > 1e14) camMove.copy(move); if (camMove.length() > 1e5) camMove.setLength(60);
  ship.group.visible = !dead && !home?.real && (!gaze || !!inside); ship.group.position.copy(shipRel); { const on = (P.state === 'fly' || P.state === 'descend') && !gaze && !dead, accG = on && !hole ? ACC.length() : 0, liftW = 0; if (takeT > 0) ACC.z = Math.min(ACC.z, -.95);  takeT = Math.max(0, takeT - dt); THR = Math.max(accG, GH.acc.length() * .8, liftW * .55);
    elevStep(dt); const accAll = ACC.clone().add(GH.acc); ship.animate(dt, { legs: legGround.length ? legGround : null, acc: accAll, bank: on ? P.roll : 0, state: P.state, alt: nb?.terrain ? alt : 1e9, w: P.w, rel: hole ? 1 : Math.min(1, Math.max(0, (gamma - 1.05) / 1.5)), lift: 0, final: P.state === 'descend' && land && (land.phase === 'down' || F.dot(upAt(land.b, P.pos)) > .7) && alt < 1200 || (leaving && alt < 340), g: gearAt(P.w), ...shipSun() }); kickF += (Math.max(0, -ACC.z) - kickF) * Math.min(1, dt * 3); if (accG > .55) shake = Math.max(shake, accG * .22);
    const bI = nb?.terrain && alt < 520 && F.dot(upAt(nb, P.pos)) > .6 ? Math.min(1.3, Math.max(0, -ACC.z) * 1.8) * (1 - Math.max(0, alt * 13 / SCALE - 34) / 136) : 0; blast.mesh.scale.setScalar(.36 * SCALE); blast.u.uI.value += (bI - blast.u.uI.value) * Math.min(1, dt * 4); blast.mesh.visible = blast.u.uI.value > .01 && !dead; if (blast.mesh.visible) { const u = upAt(nb, P.pos), day = Math.max(.06, Math.min(1, u.dot(nb.sunDir) * 1.6 + .3)); const wet = nb.P.sea && nb.terrain.raw(u) < 0; blast.u.uC.value.copy(wet ? V(.85, .9, .95) : nb.B ? nb.B[0].clone().lerp(V(.6, .6, .6), .4) : nb.pal[0]).multiplyScalar(day); blast.mesh.position.copy(ship.group.position).addScaledVector(u, -Math.max(0, alt - .4)); blast.mesh.quaternion.setFromUnitVectors(V(0, 1, 0), u); } }
  if (shake > .01) { ship.group.position.add(V().randomDirection().multiplyScalar(shake * .9)); shake *= Math.exp(-dt * 4); } ship.group.updateMatrixWorld();
  if (home?.real) { if (home.helm) { homeQ.copy(P.q).multiply(dq.setFromEuler(eul.set(0, 0, P.roll))).multiply(DECKS); home.pic.cam.position.copy(shipRel).negate().applyQuaternion(homeQ.clone().invert()); home.frame(dt); } if (home) { home.pic.root.visible = !gaze; home.pic.burn(Math.max(0, -ACC.z)); home.pic.place(ship.group.position, homeQ); } }
  trails.mesh.visible = P.state === 'fly' && !home?.real && !gaze && P.w < 900 && P.w > 3 && P.pos.length() < 1e14; if (trails.mesh.visible) trails.update(ship, camPos, move, dt); else trails.reset();
  const dc = dust.u.uCam.value; dc.set(((dc.x + camMove.x) % 260 + 260) % 260, ((dc.y + camMove.y) % 260 + 260) % 260, ((dc.z + camMove.z) % 260 + 260) % 260); dust.u.uVel.value.copy(D).multiplyScalar(Math.min(P.w, 3000)); dust.mesh.visible = P.state === 'fly' && !gaze && P.w > 1; dust.u.uFrom.value = inside && !inside.eva && !inside.survey || homeAway() && home.view === 'walk' ? 30 : 8; // none in the rooms
  // First person: a near plane close enough for the gloves.
  { const n = homeAway() && home.view !== 'orbit' || walk.pov && (P.state === 'walk' || (inside && !inside.survey && !inside.buck && inside.gun == null)) ? .015 : .1; if (cam.near !== n) { cam.near = n; cam.updateProjectionMatrix(); } }
  const fov = photo?.fov || (rc ? rc.D.lens : phone && cam.aspect < 1 ? 78 : scope.on ? scope.fov : 64); if (photo?.fov) cam.fov = fov + .1; post.u.uSpeed.value = kickF * .9; if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * (scope.on || cam.fov < 45 ? 16 : 3)); cam.updateProjectionMatrix(); }
  cam.position.set(0, 0, 0); cam.updateMatrixWorld(); shared.uFwd.value.set(0, 0, -1).applyQuaternion(cam.quaternion);
  // light on the ship: by the star's real output and distance, softened as an eye would
  const ref = nb || sys.main, sd = nb ? nb.sunDir : sys.main.pos.clone().sub(P.pos).normalize(); sunL.position.copy(sd); const far = nb ? 1 : starShare(P.pos.distanceTo(sys.main.pos)); let sI = 3 * far, up = nb && upAt(nb, P.pos); if (nb) { const mu = up.dot(sd); const a = nb.atm, hh = Math.max(0, P.pos.distanceTo(nb.pos) - nb.R), e = a ? Math.exp(-hh / a.H) : 0; const dip = Math.sqrt(2 * hh / nb.R), vis = Math.max(0, Math.min(1, (mu + dip + .05) / .1)); const k = e / (Math.max(0, mu) + .04); sunL.color.setRGB(nb.sunCol.x * (a ? Math.exp(-a.tau.x * k) : 1), nb.sunCol.y * (a ? Math.exp(-a.tau.y * k) : 1), nb.sunCol.z * (a ? Math.exp(-a.tau.z * k) : 1)); sI *= vis; hemi.intensity = .04 + (a ? e * Math.max(0, mu + .2) * 1.6 : 0); hemi.position.copy(up); if (a) { const m = Math.max(a.tau.x, a.tau.y, a.tau.z); hemi.color.setRGB(.5 + .5 * a.tau.x / m, .5 + .5 * a.tau.y / m, .5 + .5 * a.tau.z / m); } } else { sunL.color.copy(sys.main.color).lerp(new THREE.Color('#fff'), .5); hemi.intensity = .012 + .03 * Math.min(1, far); } sunL.intensity = sunNow += (sI - sunNow) * (Math.abs(sI - sunNow) > .01 && mode === 'flight' ? 1 - Math.exp(-dt * 2.5) : 1);
  // The ship's own floodlights: full in the dark, held back in bright sun.
  flood.uFloodOn.value = 1 - .6 * Math.min(1, sunNow / 3);
  if (rc || leadEl.className) leadStep(!!rc);
  // The rooms take shape between frames, so that the first step inside is instant.
  if (!inside && mode === 'flight' && !warp && !home && !studio() && (roomsWait += dt) > 1.5 && !ship.interior.built) ship.interior.prepare(5);
  // Through the windows from outside: the rooms behind those nearby.
  if (!inside || inside.eva) { const inn = ship.interior, close = inn.built && ship.group.visible && mode === 'flight' && ship.group.position.lengthSq() < 170 * 170, e = close ? ship.group.position.clone().negate().applyQuaternion(ship.group.quaternion.clone().invert()) : null;
    const any = inn.peek(e && V(e.x, -e.z, e.y), dt, !!inside); ship.clearPanes.value = close ? 1 : 0; inn.group.visible = any || !!inside; if (inn.car && !inside) inn.car.visible = false; }
  if (!inside || inside.survey) $('#grabdot').className = '';
  const indoors=homeAway() && home.view==='walk';
  cabinLamp.visible=indoors || !!inside && !inside.survey && inside.gun==null && !(inside.eva && !inLock(inside.p));
  if(inside || indoors){
    cabinLamp.position.set(0,1.1,.6).applyQuaternion(DECKS).applyQuaternion(camQ);
    hemi.groundColor.set(0x4a4650);
    hemi.intensity=Math.max(hemi.intensity,.3);
  }else hemi.groundColor.set(0x2a2622);
  // Underground (in a cave or blasted tunnel): rock overhead keeps the sun
  // and sky out, for everything lit by the scene lights.
  if (!inside && nb?.terrain?.edits?.holes.length) { const E = nb.terrain.edits, loc = camPos.clone().sub(nb.pos).applyQuaternion(nb.terrain.qi), l = loc.length(), d = nb.R + E.height(loc.x / l, loc.y / l, loc.z / l, 2) - l, inC = E.holeDist(loc.x, loc.y, loc.z) < 0;
    const want = inC ? Math.min(1, Math.max(0, (d - 2) / 8)) : 0; walk.under = (walk.under || 0) + (want - (walk.under || 0)) * Math.min(1, dt * 3); }
  else walk.under = 0;
  if (walk.under > .001) { sunL.intensity *= 1 - .96 * walk.under; hemi.intensity *= 1 - .9 * walk.under; }
  const lightsOn=P.state==='walk' && walk.rover && !dead && walk.headlights!==false;
  rover.setLights(lightsOn);
  const torch=P.state==='walk' && !walk.rover && !dead && walk.torch && !inside;
  if(inside?.eva && walk.torch && !dead) aimLights({position:walk.pov?V():astronaut.group.position.clone(),quaternion:cam.quaternion},true,{up:walk.pov?-.18:.55,fwd:.35,single:true});
  else if(torch) aimLights({position:astronaut.group.position.clone().addScaledVector(upAt(nb,walk.pos),1.45),quaternion:cam.quaternion},true,{up:0,fwd:.35,single:true});
  else aimLights(astronaut.group,lightsOn);
  perf?.begin('bodyMs');
  // Rocks that just broke up, drawn as they were until their pieces are in.
  for (let i = ghosts.length - 1; i >= 0; i--) {
    const g = ghosts[i], f0 = g.frags[0], now = performance.now();
    const done = now - g.t0 > 2500 || g.frags.every(f => !f.group || !f.terrain || (f.terrain.solid && f.terrain.solid.covered && f.terrain.solid.frame > 2 && f.terrain.solidWarm === true));
    if (done || !g.b.terrain) { if (g.msg) toast(g.msg); restartParting(g); const t1 = performance.now(); if (laser.detonate(g.b)) for (const f of g.frags) laser.rehome(g.b, f); const t2 = performance.now(); for (const f of g.frags) if (f.group) f.group.visible = true; dematerialize(g.b); const t3 = performance.now(); perf?.event('swap', { body: g.b.name, pieces: g.frags.length, waitMs: Math.round(now - g.t0), timeout: now - g.t0 > 2500, detMs: Math.round(t2 - t1), demMs: Math.round(t3 - t2) }); ghosts.splice(i, 1); continue; }
  }
  // per-body sync
  const pxr = innerHeight * renderer.getPixelRatio() * post.scale / (2 * Math.tan(cam.fov * Math.PI / 360)), half = shared.uBeta.value > .001 ? -2 : Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + .03;
  for (const b of [...bodies, ...ghosts.map(g => g.b)]) if (b.group) { if (b.terrain) {
      b.terrain.u.uEconomy.value=post.economy;
      b.terrain.u.uDive.value=b===nb && P.state==='walk' && walk.diving ? Math.max(.01,walk.depth||0) : 0;
      if (b.terrain.sunRadius) b.terrain.sunRadius.value=sys.main.kind==='star' ? sys.main.R/camPos.distanceTo(sys.main.pos) : 0;
      b.terrain.update(camPos.clone().sub(b.pos), shared.uFwd.value, pxr, half); const tu = b.terrain.u; tu.uLampI.value = b === nb && alt < 300 ? 1 : 0; tu.uLamp.value.copy(ship.group.position);
      tu.uSwimmer.value.set(0,0,0,0);
      tu.uHot.value = b.hotT0 ? Math.max(0, 1 - (performance.now() - b.hotT0) / 40000) ** 1.6 : 0;
      if(b===nb && P.state==='walk' && walk.swimming){
        const p=astronaut.group.position;
        tu.uSwimmer.value.set(p.x,p.y,p.z,.12+Math.min(1,walk.velocity.length()/4));
        tu.uSwimDir.value.copy(walk.velocity).normalize();
      }
      tu.uField.value.set(0,0,0,0);
      if(b===nb && rover.visible) {
        const p=rover.position;
        tu.uField.value.set(p.x,p.y,p.z,walk.rover?1+walk.pressure*.4+walk.burst*6:.65);
      } } else b.sync(camPos); }
  perf?.end('bodyMs');
  // Here, with the camera placed for this frame: the planet covers hundreds of
  // metres between frames, so an older position would be off by that much.
  { const b = nb, on = b?.terrain && b.atm && !cave && !walk.diving, up = on && upAt(b, camPos);
    mist.set(on && !shelter() ? { ground: fogNow * (inside?.survey ? .12 : 1), even: cloudFog * (inside?.survey ? .12 : 1), height: camPos.distanceTo(b.pos) - b.R - b.terrain.height(up), from: inside ? 14 : 0, up, colour: u_fog } : {}); }
  pump(); props.update(nb ? camPos.clone().sub(nb.pos) : V(1, 0, 0), nb, P.state === 'fly' ? alt : Math.min(alt, 100), P.w);
  // Natural caves around wherever you are near the ground.
  if (nb?.terrain && nb.terrain.edits) { const loc = camPos.clone().sub(nb.pos).applyQuaternion(nb.terrain.qi); if (loc.length() < nb.R + 20000) (nb.caves ||= new Caves(nb)).update(loc, nb.terrain.edits); }
  holeView.update(nb?.terrain ? nb : null, camPos);
  const shOn = nb && nb.terrain && alt < 6000 && shared.uBeta.value < .001; shadows.update(renderer, scene, nb ? nb.sunDir : V(0, 1, 0), nb ? camPos.clone().sub(nb.pos) : V(), shOn && upAt(nb, P.pos).dot(nb.sunDir) > -.05, nb?.terrain,props,post.economy);
  props.filterView(cam);
  // points
  let n = 0; const pp = pg.attributes.position.array, pc = pg.attributes.color.array, ps = pg.attributes.ps.array; const put = (r, c, s, k) => { if (n >= PN) return; pp[n * 3] = r.x; pp[n * 3 + 1] = r.y; pp[n * 3 + 2] = r.z; pc[n * 3] = c.r * k; pc[n * 3 + 1] = c.g * k; pc[n * 3 + 2] = c.b * k; ps[n++] = s; };
  for (const b of bodies) { const r = b.pos.clone().sub(camPos), d = r.length(); if (b.kind === 'star' || b.kind === 'pulsar' || b.kind === 'quasar' || b.kind === 'blackhole') { const ly = d / LY; if (ly > .03 || (b !== sys.main && ly > .03)) continue; const a = b.R / d; if (a > .02) continue; const fade = Math.min(1, (.03 - ly) / .015) * Math.min(1, (.02 - a) / .012); const ss = b.kind === 'blackhole' ? 5 : Math.min(110, 12 + Math.pow(a * 3000, .6) * 16); put(r, b.color, ss, Math.max(0, fade) * (b.kind === 'blackhole' ? .5 : 2)); } else { const a = b.R / d; if (a > .0022) continue; const k = Math.min(1.1, Math.pow(a * 2200, .45)) * (a > .0014 ? .5 : 1) * (b.swarm ? .5 : 1); if (k < .045) continue; const c = b.pal[2]; put(r.multiplyScalar(.9999), { r: .25 + c.x, g: .25 + c.y, b: .25 + c.z }, 3 + k * 2.6, k * .9); } }
  for (const k of ['position', 'color', 'ps']) pg.attributes[k].needsUpdate = true; pg.setDrawRange(0, n); pts.material.uniforms.uPx.value = px();
  gals.update(uni, uniPos(), 1 / pxr, sky.u.uVol.value); stars.update(gal, P.w / LY, px()); sky.update(stars, gal, dt); if (sky.done && (envT -= dt) < 0 && P.w < LY * .01) { sky.done = false; envT = 4; envMap(); }
}
function speedText(w) { if (beta > .01) { if (gamma < 1.6) return [(beta).toFixed(4), 'c']; const nines = -Math.log10(1 / (gamma * gamma) / (1 + beta)); return [nines < 5 ? beta.toFixed(Math.min(7, Math.ceil(nines) + 1)) : `1 − 10⁻${[...String(Math.floor(nines + .03))].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')}`, 'c']; } return w < 1000 ? [w.toFixed(0), 'm/s'] : w < 1e6 ? [(w / 1e3).toFixed(w < 1e4 ? 2 : 1), 'km/s'] : [Math.round(w / 1e3).toLocaleString('en'), 'km/s']; }
const gfmt = g => g < 100 ? g.toFixed(2) : g < 1e5 ? Math.round(g).toLocaleString('en') : sci(g);
function cabinPrompt(I){
  if(I.sit)return ['U','Stand up'];
  const p=cabinHint(I);
  if(I.buck||I.ride||I.eva||I.gun!=null||I.survey||transit.isOpen||!seatNear(ship.interior.seats,I.p,seatTaken))return p;
  return p?.[0]==='E'?['E',p[1]+' · U sit down']:p?.[0]==='U'?p:['U','Sit down'];
}
function cabinHint(I){
  if(I.survey)return ['E','Back · Click an array to fold or deploy it'];
  if(I.buck){
    const gravity=I.g>.15?'felt gravity '+gees(I.g):'zero g';
    return ['U','Unbuckle, '+gravity+' · E outside view'+(P.state==='landed'?' · B step outside':'')];
  }
  if(I.ride)return ['→',ROOM[I.ride.to].name];
  if(I.gun!=null)return rc&&rc.t<9?['E','Bring it back · Shift faster'+(rc.kind==='large'?' · H rockets':'')]:null;
  if(harm.near)return ['E',harm.state(harm.near)==='burning'?'Hold · put out the fire':'Hold · mend'];
  if(I.eva && !inLock(I.p))return ['F',I.eva.reel?'Stop the winch':I.eva.t<12?'Reel in · W S push · A D roll · Space X up down · ← → sideways · L light':'Reel in'];
  if(transit.isOpen)return ['E',(transit.shut?transit.walk?'On foot':'Climb by hand':'Go')+' · or click a place'];
  const stop=atStop();
  if(I.spot && (!stop || atDesk(I))){
    const prompts={wardrobe:'Choose a suit and helmet',map:'Open the star map',solar:'Solar arrays',gaze:'Look through the telescope',hatch:!inLock(I.p)?'Step into the airlock':lock.phase==='open'?'Close the airlock':lock.busy?lock.phase==='drain'?'Stop · letting the air out':'Letting the air in':P.state==='landed'?'Step outside':'Go outside'};
    return ['E',I.spot.id.startsWith('turret')?bayHint(+I.spot.id.slice(6)):prompts[I.spot.id]??I.spot.hint];
  }
  if(stop)return ['E','Transit'];
  const H=ship.interior.hands;
  if(heldKit() && bots.suit.hp<99)return (heldKit().ready??0)>performance.now()/1000?['Right click','The kit is refilling · puts it down']:['E','Patch yourself up · right click puts it down'];
  if(heldFood()){const u=H.held.obj.userData,w=u.what;return (u.ready??-1)>performance.now()/1000?['Right click','Empty, it fills up again · puts it down']:['E',(w==='cup'||w==='bottle'?'Drink':'Eat')+' · right click puts it down'];}
  if(H.held)return ['E','Let go of '+thing(H.held)+' · Hold right mouse to throw'];
  if(H.aimed)return ['E','Take '+thing(H.aimed)];
  if(ripe() && performance.now()>pickAt)return ['E','Pick something ripe']; if(play.hint())return ['E',play.hint()];
  if(I.p.distanceTo(CAPS) < CAPREACH && !(multi.passenger && multi.pilot))return ['U','Buckle in'];
  if(I.free && I.idleT<9)return ['0 g','W S push · A D roll · Space X up down · ← → sideways · Shift harder'];
  return null;
}
function hud(dt) {
  drawMarkers(); const a = $('#aim'); a.style.transform = `translate(${mouse.px || innerWidth / 2}px,${mouse.py || innerHeight / 2}px)`; a.style.opacity = inside || look.on || gaze || P.state !== 'fly' ? 0 : 1; $('#reticle').style.opacity = inside || gaze || P.state !== 'fly' || Math.abs(look.yaw) + Math.abs(look.pitch) > .03 ? 0 : 1;
  if ((hovT -= dt) < 0) { hovT = .08; hover = pickHover(); }
  // The dial's 2D canvas costs GPU raster time; 30 Hz animates just as smoothly.
  dialDt += dt; if (dialDt >= .032) { drawDial(dialDt); dialDt = 0; }
  { const el = $('#turn'); let s = ''; if (P.state === 'fly' && !inside && !glide && !gaze && P.w > LOWV) { const d = steerT > .25 ? F : head || cursorDir(true), [c, n] = turnAngle(D, d), a = Math.atan2(n, c); if (a > .002) { const w = turn && !locked ? Math.min(turn.goal, afterTurn(turn.w0, ...turnAngle(turn.from, d))) : afterTurn(P.w, c, n), g = gearAt(w); s = `${(a * 57.2958).toFixed(a < .17 ? 1 : 0)}° → ${g < 1.95 ? 'cruise' : gearName(Math.floor(g + .05))}`; } } if (el.textContent !== s) el.textContent = s; el.style.transform = `translate(${(mouse.px || innerWidth / 2) + 14}px,${(mouse.py || innerHeight / 2) - 24}px)`; el.style.opacity = steerT >= 0 || head || !locked ? 1 : .55; }
  areaMap.tick(areaBig ? 3 : 1.2);
  if ((hudT -= dt) > 0) return; hudT = .1; const [n, un] = speedText(P.w); $('#speed b').textContent = `${n} ${un}`;
  $('#speed em').textContent = `relative to ${P.ref ? P.ref.name : sys.name}`; $('#speed span').textContent = P.state === 'landed' ? 'Landed' : P.state === 'walk' ? 'On foot' : P.state === 'descend' ? 'Landing' : glide ? 'Gliding' : gaze ? 'Gazing' : P.boostT ? 'Boost' : hold && hold.n !== 1 ? `Gear ${gearName(hold.n)}` : `Throttle ${Math.round(P.thr * 100)}%`; if (glide && hold) $('#speed span').textContent = `Gliding, gear ${gearName(hold.n)}`;
  { const c = $('#clocks'); const fz = CREW.frozen; { const o = st.origin, u = uniPos(), e = $('#fromstart'); const t = o ? `${dist(Math.hypot(u.x - o[0], u.y - o[1], u.z - o[2]) * LY)} from where you started` : ''; if (e.textContent !== t) e.textContent = t; } c.classList.toggle('fz', fz); const L = st.leg || { ship: 0, crew: 0, earth: 0 }, lab = trip ? 'this journey' : P.state === 'landed' || P.state === 'walk' ? 'last flight' : 'since takeoff'; c.innerHTML = (Wshow > 1.5 ? `<div class="warp"><span>Time warp</span><b>× ${Wshow < 1e4 ? Math.round(Wshow).toLocaleString('en') : supT(sci(Wshow))}</b><em>engines at 10⁵ g</em></div>` : '') + `<div class="crew"><span>${fz ? '❄ Crew, frozen' : 'Crew'}</span><b>${date(st.epoch + st.crewT * 1000)}</b><em>${fz ? (CREW.g === Infinity ? 'tides' : gees(CREW.g * 9.80665)) + ', ' : ''}${lab} ${span(st.crewT - L.crew)}</em></div><div><span>Ship</span><b>${date(st.epoch + st.shipT * 1000)}</b><em>${lab} ${span(st.shipT - L.ship)}</em></div><div><span>Earth</span><b>${hole ? 'cut off by the horizon' : earthDate()}</b><em>${lab} ${span(st.earthT - (L.earthT ?? st.earthT))}</em></div>`; }
  $('#rel').innerHTML = gamma > 1.0005 ? `γ ${gfmt(gamma)}<br>Lengths ahead × ${gamma < 1000 ? (1 / gamma).toFixed(3) : sci(1 / gamma)}<br>1 s here = ${span(gamma)} outside${shared.uMeas.value ? '<br>View: measured' : ''}` : st.years > .002 ? `${span(st.years * 3.156e7)} have passed outside` : '';
  // nearest three surfaces, in the ship's own frame
  const relOf = (o, v) => o.g ? (tmp.copy(uniPos()), v.set((o.g.pos[0] - tmp.x) * LY, (o.g.pos[1] - tmp.y) * LY, (o.g.pos[2] - tmp.z) * LY)) : o.s ? starRel(o.s, v).sub(P.pos) : v.copy(o.b.pos).sub(P.pos);
  $('#near').innerHTML = lastList.slice(0, 3).map(o => { relOf(o, r0); const l = Math.max(r0.length(), 1), c = o.d * contracted(r0) / l; return `<div><b>${dist(o.d)}</b><span>${o.name}${gamma > 1.02 ? ` <i>aboard ${dist(c)}</i>` : ''}</span></div>`; }).join('');
  const eOn = (P.state === 'fly' || P.state === 'descend') && (EN.idle < 45 || trip || GH.on); $('#energy').classList.toggle('on', !!eOn); if (eOn) $('#energy').innerHTML = `<b>${EN.idle < .6 ? (EN.sign > 0 ? 'Accelerating' : 'Decelerating') + ' ' + si(EN.power, 'W') : 'Drive idle'}</b><br>${EN.idle < .6 ? 'This' : 'Last'} ${EN.sign < 0 ? 'braking' : 'burn'} ${si(EN.burn, 'J')} = ${mass(EN.burn)}<br>${EN.idle < .6 ? `Now ${gees(EN.a)}, max` : 'Max'} ${gees(EN.gmax)}` + (EN.prev ? `<br>Before: ${EN.prev.s < 0 ? 'braking' : 'burn'} ${si(EN.prev.E, 'J')} = ${mass(EN.prev.E)}, max ${gees(EN.prev.g)}` : '') + (GH.on && GH.b ? `<br><b>${GH.over ? 'Gravity overwhelming, falling' : 'Gravity hold'}</b> ${gees(GH.a)} toward ${GH.b.name}<br>${GH.over ? 'Thrusters at full power' : `Thrusters push away at ${gees(GH.hold)}`}, ${si(GH.P, 'W')}<br>Held so far ${si(GH.E, 'J')} = ${mass(GH.E)}` : '') + (trip ? `<br>Journey ${si(trip.E, 'J')} = ${mass(trip.E)}` : `<br>Total ${si(EN.total, 'J')} = ${mass(EN.total)}`);
  const iq = P.q.clone().invert(), seen = new Set(), rl = []; const src = lastList.map(o => { const r = relOf(o, V()), c = r.length(); return { o: o.b || o.s || o.g.star, name: o.name, star: !!(o.s || o.g) || ['star', 'pulsar', 'blackhole', 'quasar'].includes(o.b?.kind), small: !!o.b?.swarm, hue: o.b ? hueOf(o.b) : o.g ? '#b9c8ff' : '#cfe3ff', g: !!o.g, d: Math.max(1, o.d), dir: r.divideScalar(Math.max(c, 1)).applyQuaternion(iq) }; }).sort((a, b) => a.d - b.d); let sw = 0; for (const t of src) { if (t.small && ++sw > 6 && t.o !== target) continue; if (t.g && !voidT && t.o !== target?.star) continue; if (rl.length < 22 || t.o === target || t.o === sys.main) rl.push(t); } radar.draw(rl, target); drawGears();
  { const o = P.state !== 'fly' ? nb : hover?.b || hover?.s || target?.star || homeOf(target), sh = $('#sheet'), ground = P.state === 'landed' || P.state === 'walk';
    // What this place is: said on arrival, then out of the way.
    const of = `${sys?.name}/${o?.name ?? o?.id ?? ''}/${ground}`; if (of !== infoOf) { infoOf = of; infoAt = performance.now(); } const told = performance.now() - infoAt < INFO;
    $('#hud').classList.toggle('told', told); $('#hud').classList.toggle('ground', ground); sh.classList.toggle('on', !!(sheetOn && o && told)); if (o && (o !== sheetKey || sheetHost !== HOST.on) && sheetOn) { sheetKey = o; sheetHost = HOST.on; const isB = !!o.kind; sh.innerHTML = `<h3>${isB ? o.name + threatMark(o) : starName(o)}</h3><p>${isB ? o.label : starClass(o)}</p><dl>${html(isB ? bodyRows(o, bodies.includes(o) ? sys : null) : starObjRows(o))}</dl>`; } }
  { const el = $('#grav'), f = GH.a / HOLDMAX; let s = '', c = ''; if (GH.on && f > .1 && GH.b && !hole) { const into = P.drift.dot(GH.n), name = GH.b.name; if (GH.over) { c = 'red'; s = `<b>Gravity exceeds your thrust</b><p>${name} pulls ${gees(GH.a)}, your thrusters give at most ${gees(HOLDMAX)} (${si(FMAX, 'N')}). You are falling inward at ${dist(Math.max(0, into))}/s.</p>`; } else { c = 'amber'; s = `<b>Particularly strong gravity</b><p>${name} pulls ${gees(GH.a)}: ${Math.round(f * 100)} % of your engines' limit (${si(FMAX, 'N')}). Leave the field as soon as you can.</p>`; } s += escapeG ? '<p class="act">Escaping… <kbd>Y</kbd> stops</p>' : '<button id="gesc">Escape the field <kbd>Y</kbd></button>'; }
    el.className = s ? 'on ' + c : ''; if (c !== gravSaid) { if (c === 'amber') say('Warning. Strong gravity. Leave the field as soon as possible.'); if (c === 'red') say('Danger. Gravity exceeds maximum thrust.', true); gravSaid = c; } if (el.dataset.s !== s) { el.dataset.s = s; el.innerHTML = s; const bt = el.querySelector('#gesc'); if (bt) bt.onmousedown = e => { e.stopPropagation(); startEscape(); }; } }
  { const el = $('#hole'); let s = ''; const nf = x => x < 1e5 ? Math.round(x).toLocaleString('en') : sci(x);
    if (hole) { const R = hole.b.R, x = hole.s.x, r = x * R, td = tidal(R, r); s = `<b>Inside the event horizon</b><dl>${[['Distance to singularity', dist(r)], ['Depth', `${(100 * (1 - x)).toFixed(1)} % of the way`], ['Your time left', hole.left < 1 ? (hole.left * 1000).toPrecision(3) + ' ms' : hole.left.toPrecision(3) + ' s'], ['Slow motion', hole.slow > 1.05 ? `${nf(hole.slow)} times` : 'none'], ['Space falls inward at', `${Math.sqrt(1 / x).toFixed(2)} c`], ['Stretching over 10 m', gees(td)], ['Way out', 'none, every path leads in']].map(q => `<dt>${q[0]}</dt><dd>${q[1]}</dd>`).join('')}</dl><p>Thrust outward only delays it.</p>`; }
    else if (nearHole && !dead) { const { b, d } = nearHole, x = d / b.R; const zone = x < 1.5 ? 'Inside the photon sphere: light itself orbits here' : x < 3 ? 'No stable orbit any more' : x < 6 ? 'Close to the last stable orbit' : ''; s = `<b class="o">Event horizon in ${dist(d - b.R)}</b><dl>${[['Black hole', b.name], ['Real length of the way', dist(properDist(b.R, d))], ['Clock rate here', `${dilation(b.R, d).toFixed(x < 3 ? 4 : 3)} × far away`], ['Escape speed', `${Math.sqrt(1 / x).toFixed(3)} c`], ['Stretching over 10 m', gees(tidal(b.R, d))]].map(q => `<dt>${q[0]}</dt><dd>${q[1]}</dd>`).join('')}</dl>${zone ? `<p>${zone}</p>` : ''}`; }
    el.classList.toggle('on', !!s); el.classList.toggle('in', !!hole); if (s && el.innerHTML !== s) el.innerHTML = s; document.body.classList.toggle('inhole', !!hole); }
  { const e = $('#selbar'), on = !!target && P.state === 'fly' && !inside && !hole; e.classList.toggle('on', on); if (on) { const t = target, nm = t.name, r = t.star ? starRel(t.star, V()).sub(P.pos) : t.pos.clone().sub(P.pos), rv = t.vel && !t.star ? t.vel.clone().sub(P.ref?.vel || V()).sub(D.clone().multiplyScalar(P.w)).dot(r.clone().normalize()) : null; const txt = `<b>${nm}</b><span>${dist(Math.max(0, r.length() - (t.R || 0)))}${rv !== null ? `, ${rv > 0 ? 'receding' : 'closing'} ${dist(Math.abs(rv))}/s` : ''}</span><button data-k="F" class="${glide ? 'act' : ''}"><kbd>F</kbd> Fly there</button><button data-k="K" class="${tracking === t ? 'act' : ''}"><kbd>K</kbd> Track</button><button data-k="J" class="${(t.star ? !P.ref : P.ref === t) ? 'act' : ''}"><kbd>J</kbd> ${matching ? `Matching, ${dist(matchV.length())}/s left` : 'Match velocity'}</button>`; if (e.dataset.t !== txt) { e.dataset.t = txt; e.innerHTML = txt; for (const bt of e.querySelectorAll('button')) bt.onmousedown = ev => { ev.stopPropagation(); const k = bt.dataset.k; if (k === 'F') { act(...(glide ? ['idle'] : ['auto', wayNow()])); } else act(k === 'K' ? 'track' : 'match', wayNow()); }; } } }
  fallHud(); drawLack(); drawVisor(); areaStep();
  { const e = $('#suit'), on = P.state === 'walk' && nb; e.classList.toggle('on', !!on); if (on) { const b = nb, u = upAt(b, walk.pos), s = u.dot(b.sunDir), el = Math.asin(Math.max(-1, Math.min(1, s))) * 57.3, hh = walk.pos.distanceTo(b.pos) - b.R, a = b.atm, pr = a ? a.press * Math.exp(-Math.max(0, hh) / a.H) : 0, Tl = (b.T ?? 0) + (s > 0 ? s * 14 : s * 22) * (a ? 1 : 5), m0 = sys.main, Ls = m0.kind === 'star' ? (m0.R / 6.957e8) ** 2 * (m0.T / 5780) ** 4 * 3.828e26 : 0, dS = b.pos.distanceTo(m0.pos), top = Ls / (4 * Math.PI * dS * dS), trn = a ? Math.exp(-(a.tau.x + a.tau.y + a.tau.z) / 3 * 2.5 * Math.exp(-Math.max(0, hh) / a.H) / (Math.max(s, 0) + .05)) : 1, fl = top * Math.max(0, s) * trn, air = AIR[b.type] || 'none', o2 = /oxygen/.test(air) && !/traces/.test(air), ok = o2 && pr > .5 && pr < 3 && Tl > -50 && Tl < 55; walkT += dt;
      const pack=walk.pack ?? {charge:1};
      const status=astronaut.wake.ports.some(p=>p.level>.1) && !pack.locked ? ' · thrust' : pack.locked ? (pack.charge<.25 ? ' · recharging' : ' · release controls') : pack.delay>0 && pack.charge<1 ? ' · cooling' : '';
      const range=parkingDistance(walk,b);
      surfaceHUD(e,walk,{threat:threatMark(b),
        roverHint:walk.rover?'R dismount':!walk.parked?'R deploy':range<=boardingRange?'R remount':dist(range)+' · Shift+R recall',
        sea:!cave && swimmable(b) && b.terrain.raw(u)<-.2,oxygen:1-walkT/28800,time:span(Math.max(0,28800-walkT)),temperature:Math.round(Tl),
        pressure:pr.toFixed(pr<.1?3:2),gravity:(b.g/9.80665).toFixed(2),air:a?air:null,safe:ok,
        weather:a?WEATHER[wx.f>.05?wx.k:'clear']:'No weather',sun:Math.round(el),flux:Math.round(fl),
        guide:cave?[]:props.guide(walk.pos,cam.getWorldDirection(V()),u,P.pos,nb.caves?.nearest(walk.pos.clone().sub(nb.pos).applyQuaternion(nb.terrain.qi))),status,
        pitch:walk.rover?Math.asin(THREE.MathUtils.clamp(V(0,0,-1).applyQuaternion(rover.quaternion).dot(u),-1,1))*57.3:0
      }); } else walkT = P.state === 'walk' ? walkT : 0; }
  const b = nb, on = P.state !== 'walk' && b && (alt < Math.max(b.atm ? b.atm.top * 1.6 : 0, Math.min(b.R * .4, 150000))); $('#alt').classList.toggle('on', !!on);
  if (on) { const fA = P.state === 'walk' ? walk.pos.distanceTo(P.pos) : 0, hh = P.pos.distanceTo(b.pos) - b.R, d = b.atm ? Math.exp(-Math.max(0, hh) / b.atm.H) * b.atm.press : 0; $('#alt b').textContent = P.state === 'walk' ? dist(fA) + ' to ship' : P.state === 'landed' ? 'On the ground' : dist(Math.max(0, alt - 14)); const vs = upAt(b, P.pos).dot(D) * P.w + upAt(b, P.pos).dot(P.drift); $('#alt p').innerHTML = [P.state === 'fly' ? `${vs < 0 ? '↓' : '↑'} ${dist(Math.abs(vs))}/s` : '', `${b.name}, ${b.label.toLowerCase()}${threatMark(b)}`, `Radius ${dist(b.R)}, gravity ${b.grav} g`, b.atm ? (d > 900 ? 'Crushing pressure' : d < .005 ? 'Edge of the atmosphere' : `Pressure ${d < .1 ? d.toFixed(3) : d.toFixed(2)} atm`) : 'No atmosphere', b.T !== undefined ? `${Math.round(b.T)} °C` : '', b.atm && b.kind === 'rock' && hh < b.atm.cloudH * 1.5 ? WEATHER[wx.f > .05 ? wx.k : 'clear'] : ''].filter(Boolean).join('<br>'); }
  const l = $('#land'), t = P.state === 'walk' && !inside && !rc && play.hint() ? ['E', play.hint()] : inside ? cabinPrompt(inside) : rc ? rc.t < 9 ? ['E', 'Bring it back · Shift faster' + (rc.kind === 'large' ? ' · H rockets' : '')] : null : P.state === 'walk' && walk.rover && !cave && walk.velocity.length() < 3 ? ['E', rackHint() + (footDist() < 46 ? ' · B boards' : '')] : multi.passenger && P.state !== 'walk' ? ['E', 'Go inside' + (P.state === 'landed' ? ' · B to step outside' : '')] : gaze ? ['E', gazeFrom ? 'Leave the telescope' : 'Leave the orbit view'] : P.state === 'descend' ? ['L', 'Cancel the landing'] : P.state === 'fly' && site?.b === nb ? ['L', 'Land at the marked site, G lands right here'] : canLand() && alt < 4000 ? ['G', nb.terrain.raw(upAt(nb, P.pos)) < 0 && nb.P.sea ? `Set down on the ${nb.seaName}` : site?.b === nb ? 'Land here. L lands at the marked site' : 'Land here, or click the ground to choose a site'] : P.state === 'landed' ? ['G', 'Take off · B to step outside · E to go inside · L to leave · P for ship menu'] : P.state === 'walk' && footDist() < 46 ? ['B', walk.rover ? 'Board at pilot seat' : 'Board at pilot seat · E for airlock'] : null; l.classList.toggle('on', !!t); if (t) { l.children[0].textContent = t[0]; l.children[1].textContent = t[1]; }
  { const e = $('#energy'), r = e.classList.contains('on') ? e.getBoundingClientRect().bottom + 18 : 230; $('#sheet').style.top = Math.max(230, r) + 'px'; } $('#reticle .hull').style.strokeDasharray = `${P.hull < 99 ? P.hull / 100 : 0} 1`;
}
// ---------- loop
let last=performance.now(), avg=16, meterTime=0, meterFrames=0;
const quality=new Quality(), gpuTimer=new GpuTimer(renderer.getContext());
// A reduced render scale lowers the canvas resolution itself (the browser
// scales it up), so post-processing never runs above the rendered size.
function applyQuality() { rich(!phone && quality.mode !== 'Performance'); const q = quality.settings, pr = Math.min(devicePixelRatio, 1.5) * q.scale; if (Math.abs(renderer.getPixelRatio() - pr) > 1e-3) { renderer.setPixelRatio(pr); resize(); } post.configure({ ...q, scale: 1 }); post.u.uSharp.value = Math.min(.9, Math.max(0, (devicePixelRatio / pr - 1) * .5)); }
// Shader variants compiled off the critical moment (see Terrain.update).
{ const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); for (const [k, n] of [['normal', 3], ['aux', 4], ['morph', 4], ['tile', 3], ['heat', 1]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(new Float32Array(3 * n), n));
  Terrain.warm = m => { const sc = new THREE.Scene(), me = new THREE.Mesh(geo, m); me.frustumCulled = false; sc.add(me); try { renderer.compile(sc, cam); } catch {} };
  // In the background (parallel shader compile): pieces of a broken rock are
  // ready to draw by the time they replace it.
  Terrain.warmAsync = m => { const sc = new THREE.Scene(), me = new THREE.Mesh(geo, m); me.frustumCulled = false; sc.add(me); const prev = renderer.getRenderTarget(); renderer.setRenderTarget(post.rt); const pr = renderer.compileAsync(sc, cam, scene).catch(() => {}); renderer.setRenderTarget(prev); return pr; }; }
// Where and what, enough to stand in the same place again: the body, the
// position in the body's own (spinning) frame, the view direction in that
// frame, speed, weather, view mode and the graphics setting.
const r5 = v => +v.toFixed(5), r2 = v => +v.toFixed(2);
function perfWhere() {
  const o = { st: P.state, mode, q: quality.mode, port: location.port, wd: navigator.webdriver || undefined, nb: nb?.name, R: nb ? Math.round(nb.R) : null, alt: Number.isFinite(alt) ? Math.round(alt) : null };
  if (nb) { const qi = nb.terrain?.qi || nb.spinQ?.clone().invert(), here = (P.state === 'walk' ? walk.pos : P.pos).clone().sub(nb.pos), d = here.clone().normalize(), f = V(0, 0, -1).applyQuaternion(cam.quaternion);
    if (qi) { d.applyQuaternion(qi); f.applyQuaternion(qi); } o.dir = [r5(d.x), r5(d.y), r5(d.z)]; o.look = [r2(f.x), r2(f.y), r2(f.z)]; o.r = Math.round(here.length()); }
  else o.sys = sys?.main?.name;
  o.v = Math.round(P.state === 'walk' ? walk.velocity.length() * 10 : P.w * 10) / 10;
  if (P.state === 'walk') Object.assign(o, { rover: walk.rover || undefined, pov: walk.pov || undefined, fly: walk.flying || undefined, swim: walk.swimming || undefined, dive: walk.diving || undefined, cave: !!cave || undefined });
  if (inside) Object.assign(o, { deck: inside.room?.id, seat: inside.buck || undefined, lift: !!inside.ride || undefined });
  if (wx.f > .02) o.wx = wx.k + ':' + r2(wx.f); if (nb?.terrain?.u?.uCov) o.cov = r2(nb.terrain.u.uCov.value); if (cloudIn > .01) o.inCloud = r2(cloudIn);
  if (props.farJob) o.farJob = 1; if (elev.out > .01 && elev.out < .99) o.lift = r2(elev.out); if (P.state === 'walk' && elev.ride) o.ride = 1;
  return o;
}
const perf = import.meta.env.DEV ? perfLog(slow => { const r = renderer.info.render, c = laser.counts(), rs = rockStats(); return { ...perfWhere(), calls: r.calls, ktri: Math.round(r.triangles / 1000), scale: +post.scale.toFixed(2), ...c, rockQ: rs.queue, rockMs: rs.ms, ghosts: ghosts.length, bodies: bodies.length, ...(slow ? {} : { w: renderer.domElement.width, h: renderer.domElement.height, dpr: devicePixelRatio }) }; }) : null;
// Once per session: the save itself (universe seed, position, landscapes)
// and the settings, so a slow moment can be replayed in the same universe.
if (perf) setTimeout(() => { let save = null; try { save = JSON.parse(localStorage.getItem(KEY)); } catch { }
  if (save && JSON.stringify(save).length > 600000) save = { ...save, landscapes: '(too large: ' + Object.keys(save.landscapes || {}).length + ' landscapes)' };
  perf.event('session', { ua: navigator.userAgent, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, q: quality.mode, save, at: st.at, seed: st.seed, n: st.n, hostiles: localStorage.getItem('afterlight-hostiles') }); }, 4000);
const profile=import.meta.env.DEV && import.meta.hot
  ? createProfile(renderer,row=>import.meta.hot.send('afterlight:frames',row)) : null;
if(profile) {
  addEventListener('pagehide',profile.flush);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) profile.flush(); });
}
try {
  quality.select(localStorage.getItem('afterlight-graphics'));
  $('#fps').hidden=localStorage.getItem('afterlight-fps')!=='on';
} catch {}
function graphicsUI() {
  for(const b of $('#quality').children)b.setAttribute('aria-pressed',b.dataset.q===quality.mode);
  $('#meter').setAttribute('aria-pressed',!$('#fps').hidden);
}
graphicsUI();
applyQuality();
$('#quality').onclick=e=>{
  const q=e.target.dataset?.q; if(!q)return;
  quality.select(q);
  applyQuality();
  graphicsUI();
  try { localStorage.setItem('afterlight-graphics',quality.mode); } catch {}
};
$('#meter').onclick=()=>{
  const meter=$('#fps');
  meter.hidden=!meter.hidden;
  graphicsUI();
  try { localStorage.setItem('afterlight-fps',meter.hidden?'off':'on'); } catch {}
};
function measureFrame(raw) {
  if(document.hidden || warp || mode!=='flight' || raw<=0) return;
  avg+=(Math.min(raw,500)-avg)*.06;
  if(quality.sample(raw, gpuTimer.ext ? gpuTimer.poll() : 0)) applyQuality();
  meterTime+=raw; meterFrames++;
  if(meterTime>=600) {
    if(!$('#fps').hidden) $('#fps').textContent=Math.round(1000*meterFrames/meterTime)+' FPS · '+Math.round(quality.settings.scale*100)+'% · '+quality.mode;
    meterTime=meterFrames=0;
  }
}

// GPU time of each frame's own work (not the wait for the next vsync).
function frame(now) { requestAnimationFrame(frame); gpuTimer.begin(); try { frameBody(now); } finally { gpuTimer.end(); if (shotWanted) shot(); } }
// F2: the frame just drawn, as a PNG download (no HUD: it is HTML).
    function shot() { shotWanted = false; renderer.domElement.toBlob(bl => { if (!bl) return; const a = document.createElement('a'), d = new Date(), z = n => String(n).padStart(2, '0');
      a.href = URL.createObjectURL(bl); a.download = `1000000ly-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Screenshot saved'); }); }
// In a local game each browser notes its own freezes in the server's log (trace.js).
const trace = new Trace({ send: o => multi.send('trace', o), look: () => ({ T: Math.round(performance.now()), place: inside ? 'aboard ' + (inside.room?.id || '') + (inside.gun != null ? ' gun' : '') : P.state, near: nb?.name, mode, role: multi.host ? 'host' : 'guest', gpu: Math.round((gpuTimer.ms || 0) * 10) / 10, scale: quality.settings.scale, prog: renderer.info.programs?.length, tex: renderer.info.memory.textures, geo: renderer.info.memory.geometries, heap: performance.memory && Math.round(performance.memory.usedJSHeapSize / 1e6), line: multi.net?.ws?.bufferedAmount || 0 }) });
renderer.domElement.addEventListener('webglcontextlost', () => trace.tell({ k: 'error', what: 'graphics context lost' }));
function traceFrame(raw) {
  if (!multi.on || !multi.live) { trace.stop(); return; }
  if (!trace.on) { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); trace.start({ card: String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).slice(0, 160), browser: navigator.userAgent.slice(0, 200), size: [innerWidth, innerHeight, devicePixelRatio], cores: navigator.hardwareConcurrency, quality: quality.mode, role: multi.host ? 'host' : 'guest', patient: post.patient?.able }); }
  if (post.patient?.late.length) trace.tell({ k: 'shader', late: post.patient.late.splice(0) });
  trace.begin(); trace.frame(raw, multi.guest && multi.track.at ? performance.now() - multi.track.at : null);
}
let titleFrames = 0;
// Versus is a game of its own (versus/), loaded when wanted; the title page waits behind it.
let versus = null, versusOpening = false; async function openVersus() { if (versus || versusOpening) return; versusOpening = true; try { audio.start(); const [{ Versus }, info] = await Promise.all([import('./versus/index.js'), multi.ready]); lobby.close(); document.body.classList.add('versus'); title.on = false; versus = new Versus({ renderer, post, audio, me: multi.me, online: !!info, touch: phone, rename: name => multi.setMe({ name }), leave: () => location.reload() }); if (import.meta.env.DEV && window.__g) window.__g.versus = versus; } catch (e) { console.error(e); title.on = true; document.body.classList.remove('versus'); toast('Could not be opened. Try again'); } versusOpening = false; }
// One's own station or ground base (home/): a place of its own; the ship waits, or flies on by itself when others are aboard.
let home = null, homeOpening = false, homeLast = 'space', homeView = true, homeAgain = 0; async function openHome(kind, create) {
  if (home || homeOpening || warp || dead || !play.world.w.homes[kind]) return; homeOpening = true; play.ui.show(false); freePtr(); for (const k in keys) keys[k] = false;
  try { const { Home } = await import('./home/index.js'); if (warp || dead) return; body.classList.add('at-home'); homeLast = kind; let next = null;
    const real = kind === 'space' && P.state === 'fly' && !hole && scene.environment ? { scene } : null;
    home = new Home({ renderer, post, audio, world: play.world, kind, touch: phone, me: multi.me, real, g: kind === 'ground' && grounded() ? nb?.g : 9.81, helm: real ? helmHome : null, elsewhere: () => mode !== 'flight' || paused || !helpHidden() || tut.on, busy: () => play.ui.isOpen || paused, resumed: () => performance.now() - resumeT < 700, outfit: () => st.outfit, others: () => play.guests().map(o => ({ ...o, outfit: multi.crew?.peers?.get(o.id)?.outfit })), here: (p, yaw) => play.at(kind, p, yaw), craft: () => play.ui.show(true, 'make'), go: k => { if (!play.world.w.homes[k]) return; next = k; create = false; home.leave(); }, create, pause: () => { shutAt = performance.now(); setPause(true); }, other: () => { const k = kind === 'space' ? 'ground' : 'space'; if (!play.world.w.homes[k]) play.world.found(k, nb?.name, nb?.type); if (!play.world.w.homes[k]) return; next = k; create = true; home.leave(); }, battle: play.world.guest ? null : () => openClash('test'),
      leave: () => { homeView = !!home?.create; home = null; giveBody(); audio.station(0, 0); body.classList.remove('at-home', 'at-helm'); audio.propulsion(0, 0); camBase.copy(P.q); try { saveNow(); } catch (e) { console.error(e); } if (next) openHome(next, create); else if (!phone && !studio()) lockPtr(); } });
    if (import.meta.env.DEV && window.__g) window.__g.home = home;
  } catch (e) { console.error(e); body.classList.remove('at-home'); home = null; toast('Could not be opened. Try again'); } finally { homeOpening = false; } }
// A fight of stations within the story: one's own against the Choir's (versus/). The ship waits as at home.
let clash = null, clashOpening = false; async function openClash(id) {
  const W0 = play.world, f = W0.battle(id); if (clash || clashOpening || warp || dead || !f) return; if (!W0.w.homes.space) { toast('First begin a space station'); return; } clashOpening = true; freePtr(); for (const k in keys) keys[k] = false;
  try { const [{ Versus }, plan, { PARTS }, { fleet, lent }] = await Promise.all([import('./versus/index.js'), import('./versus/plan.js'), import('./versus/parts.js'), import('./game/more.js')]); const back = home && [home.kind, home.create]; if (home) { const h = home; home = null; h.free(); body.classList.remove('at-home'); }
    body.classList.add('versus'); const mine = fleet(W0.w.homes.space, lent(f, W0.w.crew), { ...plan, PARTS }).d;
    clash = new Versus({ renderer, post, audio, me: multi.me, online: false, touch: phone, raid: { mine, foe: plan.preset(f.foe, f.size), skill: f.skill, hold: f.hold, done: won => { W0.fought(id, won); } }, leave: () => { clash = null; body.classList.remove('versus'); try { saveNow(); } catch (e) { console.error(e); } if (back) openHome(...back); else if (!phone) lockPtr(); } }); if (import.meta.env.DEV && window.__g) window.__g.versus = clash;
  } catch (e) { console.error(e); clash = null; body.classList.remove('versus'); toast('Could not be opened. Try again'); } finally { clashOpening = false; } }
function clashFrame(dt, now) { clock.value += dt; if (multi.on && !warp) { simulate(dt); seatStep(); multi.step(dt, now); } if (!clash) return; const u = post.u; u.uHeat.value = u.uBend.value = u.uSpeed.value = u.uWarp.value = 0; play.time(dt); clash.frame(dt, now); }
// How far the engine carries one, in the story: the autopilot refuses what is too far.
function inReach() { const s = target?.star; if (!s) return true; const ly = starRel(s, V()).distanceTo(P.pos) / LY, other = !!(s.G && s.G !== cur); if (play.world.reach(ly, other)) return true; toast(other ? 'Another galaxy: only the fold engine gets there' : `Too far for this engine: ${ly < 100 ? ly.toFixed(1) : Math.round(ly).toLocaleString('en')} light years`); say('Out of reach.'); audio.tone(170, .2, .06, 'square', 120); return false; }
// At the controls of one's own station: it flies as the ship does.
let homeWait = 0, homeKept = null; // one's body aboard the ship, while one flies the station
function keepBody() { if (inside) { homeKept = inside; leaveInside(); } }
function giveBody() { if (!homeKept) return; inside = homeKept; homeKept = null; setAboard(true); inside.mx = inside.my = 0; }
function helmHome(on) { if (on) keepBody(); else giveBody(); body.classList.toggle('at-home', !on); body.classList.toggle('at-helm', on); for (const k in keys) keys[k] = false; steerT = -1; mouse.x = mouse.y = 0; camBase.copy(P.q); look.on = look.pinned = false; look.yaw = look.pitch = 0; }
// The Creator is about the station alone: there is no ship to get back into, whatever happens.
const studio = () => play.world.mode === 'sandbox';
const homeAway = () => !!home?.real && !home.helm; // in the station's rooms or outside it, not at its controls
function homeFrame(dt, now) { if (paused && !multi.on) dt = 1e-4; clock.value += dt; if (multi.on && !warp) { simulate(dt); seatStep(); multi.step(dt, now); } if (!home) return; if (dead || warp || hole) { home.leave(); if (!home) return; } const u = post.u; u.uHeat.value = u.uBend.value = u.uSpeed.value = u.uWarp.value = 0; u.uFlash.value.w = 0; play.homeStep(dt); home.frame(dt); if (!paused) { suitStep(dt); drawVisor(); } }
function frameBody(now) {
  if (clash) { const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); measureFrame(now - last); last = now; clashFrame(dt, now); return; }
  if (home?.real && (dead || hole || P.state !== 'fly' || warp && !home.helm)) home.leave();
  if (home && !home.real) { const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); measureFrame(now - last); last = now; homeFrame(dt, now); return; }
  if (versus) { const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); measureFrame(now - last); last = now; versus.frame(dt, now); return; } fingers?.update(now);
  // The rooms are the same in every game: most of them stand before one presses Play.
  if (title.on && !phone && !loader.on && !ship.interior.built && ++titleFrames > 90 && titleFrames % 2) try { ship.interior.prepare(5); } catch (e) { console.error(e); }
  const raw = now - last; last = now; const dt = Math.min(.05, Math.max(.001, raw / 1000)); if(wardrobe.active && !multi.on){wardrobe.render(dt);return;} if (paused && !multi.on) { post.render(scene, cam); return; } clock.value += dt; shared.uTime.value = clock.value; post.u.uTime.value = clock.value % 100;
  feltStep(dt); clockStep(dt * (mode === 'flight' ? W : 1)); Wshow += ((W > 1.5 ? W : 1) - Wshow) * Math.min(1, dt * 6);
  measureFrame(raw); traceFrame(raw);
  solarStep(dt);
  if (warp) { warp.t += dt; const half = warp.dur * .45; if (warp.t >= half && !warp.done) { warp.done = true; const w = warp; Promise.resolve(w.fn()).catch(e => console.error(e)).then(warmUp).then(stationUp).catch(e => console.error(e)).then(() => { loader.close(); trace.tell({ k: 'loaded', ms: loader.ms, laps: loader.laps }); w.ready = true; w.t = half; }); } if (!warp.ready) { warp.t = Math.min(warp.t, half); post.u.uWarp.value = Math.min(1, warp.t / half); } else post.u.uWarp.value = Math.max(0, 1 - (warp.t - half) / (warp.dur - half)); if (warp.ready && warp.t >= warp.dur) { warp = null; post.u.uWarp.value = 0; } }
  flash *= Math.exp(-dt * 2.5); post.u.uFlash.value.set(flashC.x, flashC.y, flashC.z, flash < .003 ? 0 : flash); sparks.update(dt); audio.update(mode === 'flight' && !paused ? THR * 3600 + (nb?.atm && P.state === 'fly' ? Math.min(1400, P.w * 1.2) * Math.min(1, Math.exp(-Math.max(0, P.pos.distanceTo(nb.pos) - nb.R) / nb.atm.H)) : 0) + wx.f * (inside && !inside.survey ? 25 : 700) : 0, post.u.uBend.value > .2);
  if (mode === 'flight' || (mode === 'warp' && started && warp?.ready && anchor)) {
    const recording=profile && !document.hidden && !warp;
    if(recording) profile.start(inside ? 'cabin' : P.state!=='walk' ? P.state :
      walk.rover ? 'rover' : walk.flying ? 'jets' : 'walk');
    if (mode === 'flight') { if (perf) { perf.time('sim', () => simulate(dt)); perf.time('laser', () => laserStep(dt)); perf.time('bots', () => botsStep(dt)); perf.time('hud', () => hud(dt)); playStep(dt); } else { trace.mark('early'); simulate(dt); trace.mark('sim'); laserStep(dt); trace.mark('laser'); botsStep(dt); trace.mark('bots'); hud(dt); if (homeAway()) play.homeStep(dt); else playStep(dt); trace.mark('hud'); } }
    if (multi.on) { seatStep(); keepApart(dt); multi.step(dt, now); if (wardrobe.active) { const g = astronaut.group; g.position.set(0, 0, 0); g.quaternion.identity(); g.visible = true; astronaut.view.free = null; wardrobe.render(dt); return; } }
    if(recording) profile.rendering();
    mist.prepare(renderer, post.rt);
    // Aboard, depth is kept so that hidden walls cost nothing (core.js: depthOf).
    { const own = homeAway() && home.pic.key != null && mode === 'flight', near = own || !!(inside && !inside.eva && !inside.survey && ship.interior.built && mode === 'flight'), far = near ? FAR_ABOARD : FAR; ship.interior.aboard(near); shared.uNearD.value = +near; if (cam.far !== far) { cam.far = far; cam.updateProjectionMatrix(); } }
    ship.watch(cam);
    if (inside && !inside.eva && isRich() && ship.interior.group.visible) ship.interior.mirror?.step(renderer, ship.interior.group, ship.interior.u.uEye.value, ship.interior.here, wallsAt);
    if (perf) perf.time('render', () => post.render(scene, cam)); else { trace.mark('crew'); post.render(scene, cam); trace.mark('render'); }
    perf?.frame(raw, gpuTimer.ms);
    if(recording) profile.end(raw,post.scale,nb?.terrain?.drawn||0,
      P.state==='walk' ? walk.velocity.length() : P.w,
      Number(P.state==='walk' && astronaut.wake.ports.some(port=>port.level>.1)));
  }
  else { if (mode === 'map' && multi.on && !warp) { simulate(dt); seatStep(); multi.step(dt, now); } post.u.uHeat.value = post.u.uBend.value = post.u.uSpeed.value = 0; if (mode === 'title') { title.update(dt); if (!title.live) return; gmap.a += dt * .015; } if (mode === 'map') { const k = 700 * dt; if (keys.KeyA) gmap.pan(k, 0); if (keys.KeyD) gmap.pan(-k, 0); if (keys.KeyW) gmap.pan(0, k); if (keys.KeyS) gmap.pan(0, -k); } if (mode === 'map' && anchor) gmap.track(galPos(), tmp.copy(P.pos).divideScalar(LY), anchor, bodies, cur); gmap.update(dt, mode !== 'map'); post.render(gmap.scene, mapCam); }
}
let hostUI = () => {};
{ // Hostiles: one switch, and which kinds at what difficulty.
  const lvl = $('#host-level'), kinds = $('#host-kinds');
  for (const [k, name] of [['', 'Off'], ...Object.entries(LEVELS).map(([k, v]) => [k, v.name])]) { const b = document.createElement('button'); b.dataset.k = k; b.textContent = name; lvl.append(b); }
  for (const [k, name, how] of KINDS_UI) { const l = document.createElement('label'); l.title = how; l.innerHTML = `<input type="checkbox" data-k="${k}">${name}`; kinds.append(l); }
  const sync = () => { for (const b of lvl.children) b.setAttribute('aria-pressed', b.dataset.k === (HOST.on ? HOST.level : '')); kinds.hidden = !HOST.on; for (const i of kinds.querySelectorAll('input')) { i.checked = !!HOST[i.dataset.k]; i.disabled = !HOST.on; } };
  lvl.onclick = e => { const k = e.target.dataset?.k; if (k === undefined) return; HOST.on = !!k; if (k) HOST.level = k; saveHost(); bots.settingsChanged(); sync(); toast(HOST.on ? 'Hostiles · ' + LEVELS[HOST.level].name : 'No hostiles: every craft and turret gone'); };
  kinds.onchange = e => { const k = e.target.dataset?.k; if (!k) return; HOST[k] = e.target.checked; saveHost(); bots.settingsChanged(); sync(); };
  sync(); hostUI = sync;
}
$('#htut').onclick = () => { showHelp(false); tut.open(); }; function soundUI() { $('#psound').setAttribute('aria-pressed', !audio.m); } $('#ptut').onclick = () => { setPause(false); tut.open(); }; onPress($('#resume'), () => { if (!paused) return; setPause(false); fullScreen(); }); $('#padmin').onclick = () => { setPause(false); adminMenu(true); }; $('#admin-close').innerHTML = icon('close'); $('#admin-close').onclick = () => adminMenu(false); $('#psound').onclick = () => { audio.mute(); soundUI(); }; $('#pset').onclick = () => { soundUI(); settings(true); }; $('#pback').onclick = () => settings(false); for (const e of document.querySelectorAll('#pause [data-i]')) e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)); // The game is saved, then the landing page opens afresh.
// The language: the browser's, or one's own choice. The page starts again with it.
for (const e of document.querySelectorAll('.langs')) { e.translate = false; for (const [k, name] of [['auto', 'Auto'], ...Object.entries(LANGS)]) { const b = document.createElement('button'); b.type = 'button'; b.dataset.l = k; b.textContent = name; b.setAttribute('aria-pressed', String(k === choice())); e.append(b); } e.onclick = ev => { ev.stopPropagation(); const k = ev.target.dataset?.l; if (!k || k === choice()) return; setLang(k); if (started && !warp) try { saveNow(); } catch (x) { console.error(x); } location.reload(); }; }
onPress($('#pexit'), () => { const b = $('#pexit'); if (b.disabled) return; b.disabled = true; b.textContent = '…'; try { saveNow(); } catch (e) { console.error(e); } multi.forget(); location.reload(); }); $('#mDiary').onclick = e => { e.stopPropagation(); diaryView.show(true); }; $('#pcopy').onclick = async () => { const b = $('#pcopy'); if (b.disabled) return; b.disabled = true; const ok = started && anchor && !multi.guest && await saves.keep(JSON.parse(JSON.stringify(saveData())), Date.now(), true); b.disabled = false; toast(ok ? 'Copy saved' : 'Not possible right now'); b.classList.toggle('ok', !!ok); setTimeout(() => b.classList.remove('ok'), 1600); }; $('#phelp').onclick = () => { setPause(false); showHelp(true); }; $('#pship').onclick = () => { setPause(false); home?.leave(); }; function begin(isNew, dest) { if (!title.on) return; title.leave(); audio.start(); fullScreen(); if (isNew) { const seed = st.seed, outfit = st.outfit, gen = st.gen; for (const k in st) delete st[k]; Object.assign(st, fresh(), dest ? { seed } : {}, { outfit, gen }); loadGalaxy(); } mouse.x = mouse.y = 0; mouse.px = innerWidth / 2; mouse.py = innerHeight / 2; setMode('warp'); goWarp(async () => { const at = !isNew && save?.at; loader.open(dest?.name || (at ? at.excursion?.body || at.landing?.body || at.ref || at.star?.name : '') || ''); await tick(); await tick(); spawn(at, dest); started = true; await ready(); restoreMotion(at); restorePlace(at?.aboard); restoreView(at?.view); if (!multi.guest) bots.load(at?.foes); if (at?.board === 'taken') toast('The ship took you along'); multi.begun(); if (dest && dest.how !== 'far') await settle(dest); if (dest?.story) { ship.interior.build(); const f = ship.interior.beds[0].at; restorePlace({ p: [f.x, f.y, f.z], q: [0, 0, 0, 1], pitch: 0, buck: false }); wakeUp = true; } setMode('flight'); rcBack = at?.rc || at?.homing ? { a: at.rc, back: at.homing } : null; drawSpectrum(); if (P.state !== 'walk') say(at ? 'Welcome back aboard. All systems nominal.' : 'Welcome aboard. All systems nominal.', true); if (dest?.story) banner(target.name, 'Cryo deck. One of forty-one is awake.'); else if (dest) banner(target.name, target.label || dest.label); else banner(P.state === 'walk' ? nb.name : at ? sys.name : target.name, P.state === 'walk' ? 'Surface excursion resumed. Click to look around.' : at ? $('#place p').textContent : 'Hold W at full throttle to boost toward the world ahead. X brakes. Press ? for everything else.'); if (phone) $('#banner p').textContent = withoutKeys($('#banner p').textContent); let seen; try { seen = localStorage.getItem('afterlight-tut'); } catch { } if (!seen && !at && !dest?.story) { const w = setInterval(() => { if (!warp && mode === 'flight' && !home && !homeOpening && !homeFirst) { clearInterval(w); tut.open(); } }, 100); } }, 2.6, 'arrive'); }
// Solar arrays: total output, and a switch for each of the six arrays
// (port and starboard, fore to aft) and for all of them.
const solarHolo = new SolarHolo($('#sol-grid'), { set: (k, on) => { ship.setArray(k, on); solarT = 0; }, all: on => { ship.setArray(-1, on); solarT = 0; } });
$('#sol-head').onclick = () => { if (inside?.survey) survey(false); else solarOpen(); };
function solarOpen() { const g = $('#sol-grid'); g.hidden = !g.hidden; solarT = 0; }
let solarT = 0;
const watts = w => w >= 1e9 ? (w / 1e9).toFixed(2) + ' GW' : w >= 1e6 ? (w / 1e6).toFixed(2) + ' MW' : w >= 1e3 ? (w / 1e3).toFixed(1) + ' kW' : w.toFixed(0) + ' W';
// Sunlight on the ship in W/m² (none in a shadow), and what the cells make
// of it: 32 % efficient, both faces, by how squarely each array faces it.
function solarFlux() { const m0 = sys?.main; if (!m0?.pos || m0.kind !== 'star') return 0; if (shipSun().day === false) return 0;
  const Ls = (m0.R / 6.957e8) ** 2 * (m0.T / 5780) ** 4 * 3.828e26, d = P.pos.distanceTo(m0.pos); return Ls / (4 * Math.PI * d * d) * (P.state === 'landed' || P.state === 'walk' ? .75 : 1); }
function solarStep(dt) { const el = $('#solar'), show = mode === 'flight' && !warp && !dead && !hole && (!inside || !!inside.survey);
  el.hidden = !show; if (!show || (solarT -= dt) > 0) return; solarT = $('#sol-grid').hidden ? .25 : .08;
  const f = solarFlux(), A = ship.arrays(), w = A.map(a => f * a.area * a.exposure * .32), tot = w.reduce((s, x) => s + x, 0);
  $('#sol-head b').textContent = watts(tot); el.classList.toggle('dark', f <= 0);
  const ic = f > 0 ? 'sun' : 'eclipse', h = $('#sol-head span'); if (h.dataset.i !== ic) { h.dataset.i = ic; h.innerHTML = icon(ic); $('#sol-head').title = f > 0 ? 'Solar arrays' : 'Solar arrays · in shadow'; }
  if (!$('#sol-grid').hidden) solarHolo.update(A, f > 0, w.map(watts)); }
// ---------- fingers (see touch.js)
// Phones: the whole screen, sideways if the browser lets us.
function fullScreen() { if (!phone || document.fullscreenElement) return; try { document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch { } }
const B = (icon, label, code, more) => ({ icon, label, code, ...more }), H = (icon, label, hold, set) => ({ icon, label, hold, set });
const MENU = [B('crate', 'Pack', 'Tab'), B('map', 'Map', 'KeyM'), B('menu', 'Menu', 'KeyP')];
const DRONEPAD = () => ({ kind: 'gun', stick: true, sprint: true, main: [B('back', 'Bring it back', 'KeyE')], holds: [H('fire', 'Fire', 'blaster', v => { keys.handFire = v; }), ...(rc?.kind === 'large' ? [H('missile', 'Rockets', 'KeyH')] : []), H('down', 'Down', 'KeyX'), H('up', 'Up', 'Space')], top: [MENU[1]] });
// What the fingers can do at this moment.
function touchState() {
  if (warp || dead || paused || !helpHidden() || !$('#admin').hidden || wardrobe.active || tut.on) return null;
  if (mode === 'map') return { kind: 'map', main: [], top: [B('close', 'Close the map', 'KeyM')] };
  if (mode !== 'flight') return null;
  if (hole) return { kind: 'hole', stick: true, holds: [H('faster', 'Thrust', 'KeyW')], top: [MENU[1]] };
  if (inside) { const I = inside, view = B('eye', walk.pov ? 'From behind' : 'First person', 'KeyV'), out = B('exit', 'Outside view', '', { run: lookOut });
    if (I.ride) return { kind: 'ride', top: [MENU[1]] };
    const mends = harm.near ? [H(harm.state(harm.near) === 'burning' ? 'flame' : 'wrench', harm.state(harm.near) === 'burning' ? 'Put out the fire' : 'Mend', 'KeyE')] : [];
    if (I.eva) return { kind: 'cabin', stick: true, sprint: true, main: [inLock(I.p) ? B('close', 'Close the airlock', 'KeyE') : B('home', I.eva.reel ? 'Stop winch' : 'Reel in', 'KeyF')], holds: [...mends, H('down', 'Down', 'KeyX'), H('up', 'Up', 'Space'), ...(arm.pick && armsOut() ? [H('fire', 'Fire', 'blaster', v => { keys.handFire = v; })] : [])], tray: [B('lamp', 'Light', 'KeyL'), view, B('burst', 'Weapon', '', { run: () => { setScope(false); pickArm(1); } })], top: [MENU[1]] };
    if (I.survey) return { kind: 'survey', main: [B('back', 'Back', 'KeyE')], top: [MENU[1]] };
    if (transit.isOpen) return { kind: 'transit', main: [B('open', 'Go', 'KeyE'), B('close', 'Cancel', '', { run: () => transit.close() })], top: [MENU[1]] };
    if (I.gun != null) return DRONEPAD();
    if (I.buck) return { kind: 'seat', main: [B('exit', 'Outside view', 'KeyE'), B('person', 'Stand up', 'KeyU')], top: MENU };
    if (harm.near) return { kind: 'mend', stick: true, main: [], holds: [H(harm.state(harm.near) === 'burning' ? 'flame' : 'wrench', harm.state(harm.near) === 'burning' ? 'Put out the fire' : 'Mend', 'KeyE')], tray: [view, out], top: MENU };
    if (I.sit) return { kind: 'seat', main: [B('person', 'Stand up', 'KeyU')], tray: [view], top: MENU };
    const p = cabinPrompt(I), can = p && p[0] === 'E' ? B(p[1].startsWith('Transit') ? 'open' : 'hand', p[1].replace(' · U sit down', ''), 'KeyE') : p && p[0] === 'U' ? B('seat', 'Sit down', 'KeyU') : null;
    const hand = ship.interior.hands, grab = hand.held ? B('down', 'Let go', '', { run: handAct }) : hand.aimed ? B('hand', 'Take ' + thing(hand.aimed).slice(4), '', { run: handAct }) : null, use = can && !/^(Take|Let go)/.test(p[1]) ? can : null;
    return { kind: 'cabin', stick: true, sprint: true, main: [grab, use, use && I.spot?.id.startsWith('turret') && bays.n[placeOf(+I.spot.id.slice(6), 'large')] > 0 && B('missile', 'Large drone', '', { run: () => { bigDrone = true; useSpot(); bigDrone = false; } }), use?.key !== 'KeyU' && p?.[1].endsWith('U sit down') && B('seat', 'Sit down', 'KeyU')].filter(Boolean), holds: [...(I.free || I.fly ? [H('down', 'Down', 'KeyX')] : []), H(I.free ? 'up' : 'jump', I.free ? 'Up' : 'Jump, again for jets', 'Space'), ...(hand.held ? [H('throw', 'Throw', 'throw', v => { if (v) windT = performance.now(); else if (windT) throwIt(); })] : [])], tray: [view, out, B('seat', 'Pilot seat', '', { run: toSeat }), B('person', 'Wardrobe', '', { run: toWardrobe })], top: MENU }; }
  if (gaze) return { kind: 'gaze', main: [B('back', gazeFrom ? 'Leave telescope' : 'Stop orbiting', 'KeyE')], top: MENU };
  if (multi.passenger && P.state !== 'walk') return { kind: 'landed', main: [B('enter', 'Go inside', 'KeyE'), ...(P.state === 'landed' ? [B('person', 'Step out', 'KeyB')] : [])], top: MENU };
  if (P.state === 'descend') return { kind: 'land', main: [B('close', 'Cancel landing', 'KeyG')], top: MENU };
  if (P.state === 'landed') return { kind: 'landed', main: [B('person', 'Step out', 'KeyB'), B('up', 'Take off', 'KeyG')], tray: [B('enter', 'Go inside', 'KeyE'), B('orbit', 'Leave planet', 'KeyL'), B('sun', 'Solar arrays', 'KeyO')], top: MENU };
  if (rc) return DRONEPAD();
  if (P.state === 'walk') { const near = footDist() < 46, main = [], lamp = B('lamp', 'Light', 'KeyL'), view = B('eye', walk.pov ? 'From behind' : 'First person', 'KeyV');
    if (!cave && !walk.rover && play.hint()) main.push(B('hand', play.hint(), 'KeyE')); if (cave) main.push(B('exit', 'Leave the cave', 'KeyE')); else if (near && !walk.diving && !harm.near) main.push(B('enter', 'Go aboard', '', { run: () => board() }));
    if (walk.rover) return { kind: 'rover', stick: true, sprint: true, main: [...main, ...(cave ? [] : ['small', 'large'].filter(k => rack.n[k] > 0).map(k => B(k === 'small' ? 'burst' : 'missile', DRONES[k].name, '', { run: () => launchRover(k) }))), B('person', 'Get off', 'KeyR')], holds: [H('jump', 'Jump', 'Space'), H('fire', 'Fire', 'rover gun', v => { keys.roverFire = v; if (v) keys.roverTap = true; })], tray: [B(walk.guns.pick === 1 ? 'missile' : 'burst', walk.guns.pick === 1 ? 'Rockets' : 'Laser', '', { run: () => takeRoverGun(3 - walk.guns.pick) }), lamp, view, B('home', walk.home ? 'Stop' : 'To the ship', 'KeyF')], top: MENU };
    const wet = walk.diving || walk.swimming, holds = [H(wet ? 'up' : 'jump', wet ? 'Up' : 'Jump', 'Space'), H('fire', 'Fire', 'blaster', v => { keys.handFire = v; })]; if (harm.near) holds.push(H(harm.state(harm.near) === 'burning' ? 'flame' : 'wrench', harm.state(harm.near) === 'burning' ? 'Put out the fire' : 'Mend', 'KeyE')); if (wet || walk.flying) holds.push(H('down', 'Down', 'KeyX'));
    if (wet) holds.splice(1, 1); else main.push(B(arm.name === 'hand' ? 'hand' : arm.name === 'pistol' ? 'target' : 'burst', 'Weapon', '', { run: () => { setScope(false); pickArm(1); } }), ...(arm.name === 'pulse' ? [B('eye', 'Scope', '', { run: () => setScope(!scope.on) })] : []), ...(suitOf().kit >= 1 && bots.suit.hp < 80 ? [B('heart', 'Aid kit', '', { run: () => takeBelt('kit') })] : []), ...(suitOf().ration >= 1 && suitOf().food < .5 ? [B('food', 'Eat a ration', '', { run: () => takeBelt('ration') })] : [])); const by = walk.parked && !cave && parkingDistance(walk, nb) <= boardingRange; if (by && !near) main.push(B('rover', 'Rover', 'KeyR'));
    return { kind: 'walk', stick: true, sprint: true, main, holds, tray: [...(cave ? [] : [B('rover', walk.parked && !by ? 'Call rover' : 'Rover', 'KeyR', { shift: !!walk.parked && !by })]), lamp, view, ...(near ? [B('seat', 'Pilot seat', 'KeyB')] : [])], top: MENU }; }
  const main = [];
  if (glide) main.push(B('stop', 'Stop', 'KeyF')); else if (canLand() && (site?.b === nb || alt < 40000)) main.push(site?.b === nb ? B('landed', 'Land there', 'KeyL') : B('landed', 'Land', 'KeyG'));
  if (!glide && target && target !== nb) main.push(B('ship', 'Fly there', 'KeyF')); else if (!glide && target && !canLand()) main.push(B('ship', 'Fly there', 'KeyF'));
  return { kind: 'fly', stick: true, main: main.slice(0, 2), holds: [H('slower', 'Slower', 'KeyS'), H('faster', 'Faster', 'KeyW'), H('missile', 'Missile', 'KeyH')],
    tray: [B('enter', 'Go inside', 'KeyE'), B('stop', 'Full stop', 'Digit0'), B('orbit', 'Orbit view', 'KeyC'), B('split', 'Splitter', 'KeyH', { shift: true }), B('sun', 'Solar arrays', 'KeyO'), ...(nb && alt < nb.R ? [B('up', 'Leave planet', '', { run: () => act('depart') })] : [])], top: MENU };
}
const centre = () => { mouse.px = innerWidth / 2; mouse.py = innerHeight / 2; };
const fingers = phone ? new Touch([$('#c'), $('#map')], {
  state: touchState,
  lookStart() { if (mode !== 'flight') { gmap.moved = 9; return; } if (!inside && P.state !== 'walk' && !gaze) { look.on = true; look.pinned = false; } },
  look(dx, dy) {
    if (mode === 'map') { gmap.move(-1, -1, true, dx, dy); return; }
    if (inside?.survey) turnSurvey(dx, dy);
    else if (inside) { if (!transit.isOpen) { inside.mx += dx * 2.3; inside.my += dy * 2.3; } }
    else if (rc) { rcTurn.x += dx * 2.3; rcTurn.y += dy * 2.3; }
    else if (P.state === 'walk') { walk.yaw -= dx * .0052; walk.pitch = THREE.MathUtils.clamp(walk.pitch - dy * .0052, -1.3, 1.3); mouse.x = 0; mouse.y = -walk.pitch / 1.1; }
    else if (look.on) { look.yaw -= dx * .0075; look.pitch = THREE.MathUtils.clamp(look.pitch - dy * .0075, -1.35, 1.35); }
  },
  lookEnd() { look.on = false; },
  tap(x, y) {
    if (mode === 'map') { gmap.move(x, y, false, 0, 0); gmap.moved = 0; setTimeout(() => { if (mode === 'map') gmap.click(); }, 160); return; }
    if (inside && transit.isOpen) { if (transit.tapAt(x, y)) transitGo(transit.take()); return; }
    if (inside || P.state !== 'fly' || gaze) return;
    mouse.px = x; mouse.py = y; const hv = pickHover(); if (hv?.b && hv.b === nb && pickSite()) { centre(); return; }
    if (hv) { const was = target; choose(hv); if (glide && target !== was) glide = false; } else if (alt < 5000) pickSite(); centre();
  },
  pinch(k, dx, dy, x, y) { if (mode !== 'map') return; gmap.move(x, y, false, 0, 0); gmap.zoom(Math.log(k) / .0017); gmap.pan(dx, dy); }
}) : null;
// ---------- playing together (multi.js, net.js, crewmates.js, lobby.js)
const helm = () => !multi.passenger || multi.hint(); // may one fly? Who sits in the capsule
// Whatever a pilot does to the ship by hand goes through here: a guest's
// orders go to the host and are carried out there.
const act = (c, ...a) => { if (!helm()) return false; if (multi.guest) return multi.order(c, a); DO[c](...a); return true; }, wayNow = () => multi.guest ? saveTarget() : null;
const heading = w => { if (w && JSON.stringify(w) !== JSON.stringify(saveTarget())) { loadTarget(w); picked = true; } };
// The host on foot, a guest at the controls: asked twice, the ship takes along who is outside.
const lift = () => { if (!multi.on || P.state !== 'walk') return true; if (!multi.clear()) return false; const e = ear; ear = null; pickedUp(); ear = e; return true; };
const DO = {
  gear: n => setSpeed(n), shift: d => shiftGear(d), steer(d) { if (P.state === 'fly' || P.state === 'descend') { leaving = null; steerOn(V().fromArray(d).normalize()); } },
  way(w, point) { heading(w); if (point) { glide = false; pointAt(target); } }, auto(w) { heading(w); if (lift()) autoGo(); }, idle() { glide = false; AP = null; toast('Autopilot off'); },
  track(w) { heading(w); if (target) track(target); }, match(w) { heading(w); if (target) matchRef(target.star ? null : target); },
  site(name, d) { if (nb?.terrain && nb.name === name && P.state === 'fly') { const db = V().fromArray(d).normalize(), u = db.clone().applyQuaternion(nb.spinQ); site = { b: nb, d: u, db, pos: nb.pos.clone().addScaledVector(u, nb.R + nb.terrain.height(u)) }; } },
  land() { if (P.state === 'descend') stopLanding('Landing cancelled'); else if (canLand()) startLanding(); else if (P.state === 'landed' || P.state === 'walk') { if (lift()) takeOff(); } },
  leave() { if (leaving) { leaving = null; toast('Stopped leaving'); } else if (P.state === 'descend') stopLanding('Landing cancelled, site cleared'); else if (P.state === 'fly' && site && site.b === nb) startLanding(); else if (P.state === 'fly' && nb?.terrain && !site && alt < nb.R * 2.5) toast('Click a spot on the ground first, then L'); else DO.depart(); }, depart() { if (lift()) leavePlanet(); },
  escape() { if (escapeG) { escapeG = null; head = null; toast('Escape stopped'); } else startEscape(); },
};
let wayS = '', hadSite = false;
const systemKey = () => [cur.id, anchor.id].join('|');
// Turn of body b at time t, and where it is then.
const spunAt = (b, t) => b.spin0 ? spinAt(b, t, new THREE.Quaternion()) || b.spinQ.clone() : new THREE.Quaternion().setFromAxisAngle(b.spinAx || V(0, 1, 0), ((b.spinW || 0) * t) % TAU);
const multi = new Multi({ played: (m, id, host) => play.receive(m, id, host), postTold: m => { if (typeof m?.id === 'string' && m.id.length < 80 && /#[0-3]$/.test(m.id)) { const e = bots.field.byId(m.id); if (e && !e.dead && e.model && !posts.dead(m.id)) bots.field.fall(e); postGone(m.id); } }, baysTold: (m, p) => { if (multi.guest) bays.importState(m); else if (m?.do === 'take') bays.take(m.i); else if (m?.do === 'back') bays.back(m.i); }, flew: (m, p) => { const s = m?.k ? cleanRc(m) : null; if (m?.boom && nb && P.pos) rcOtherEnd(p); p.rc = s && { ...s, t: performance.now() }; }, ran: (m, p) => { const r = cleanRun(m); if (!r) return; p.run = r; endScreen.people(crewRuns()); }, ended: m => { if (!ENDS[m?.why] || endScreen.open) return; multi.send('run', ledger.run); audio.boom(.9, 900); flashC.set(1, .9, .8); flash = 1.2; const by = (Array.isArray(m.by) ? m.by : []).filter(b => typeof b?.[0] === 'string' && Number.isFinite(b[1])).slice(0, 4).map(b => [b[0].slice(0, 24), Math.max(0, Math.min(1, b[1]))]); setTimeout(() => theEnd(m.why, typeof m.more === 'string' ? m.more.slice(0, 80) : '', by), 1100); }, downed: () => tally.all, battle: net => battle.wire(net), scene, st, toast, saveNow, save: () => started && anchor ? JSON.parse(JSON.stringify(saveData())) : null, landing: () => P.landing && (P.state === 'landed' || P.state === 'walk') ? P.landing : null,
  system: () => anchor && { key: systemKey(), g: cur.id, star: { ...bare(anchor), land: anchor.land } },
  onFoot: () => P.state === 'walk',
  // An order from the guest at the controls: what it says is for them.
  obey(c, a) { if (!started || !anchor || warp || dead || hole || mode !== 'flight' && mode !== 'map') return; ear = s => { multi.note(s); return true; }; try { DO[c](...a); } finally { ear = null; } },
  helm: () => ({ n: hold ? hold.n : -1, h: Math.round(P.thr * 50) / 50, y: anchor ? saveTarget() : null, f: (hold?.auto ? HELM.auto : 0) | (coast ? HELM.coast : 0) | (locked ? HELM.locked : 0) | (escapeG ? HELM.escape : 0) | (tracking ? HELM.track : 0) | (site ? HELM.site : 0) }),
  instruments(h) { if (!started || !anchor || warp) return; const s = JSON.stringify(h.y); if (h.y && s !== wayS && (!h.y.b || bodies.some(b => b.name === h.y.b))) { wayS = s; loadTarget(h.y); picked = true; } hold = h.n < 0 ? null : { n: h.n, w: SET[h.n][0], t: SET[h.n][1], auto: !!(h.f & HELM.auto) }; P.thr = h.h; coast = !!(h.f & HELM.coast); locked = !!(h.f & HELM.locked); escapeG = h.f & HELM.escape ? { b: GH.b } : null; tracking = h.f & HELM.track ? target : null; const on = !!(h.f & HELM.site); if (hadSite && !on) site = null; hadSite = on; },
  // What a guest at the controls holds down, or null.
  hands() { if (inside || P.state === 'walk' || mode !== 'flight' || paused || dead || !helpHidden()) return null; const k = keyBits(keys), x = fingers?.stick.x || 0, y = fingers?.stick.y || 0, s = steerT > .25; return k || x || y || s ? { k, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, s, d: s ? cursorDir(false).toArray() : undefined } : null; },
  // A hidden page gets no frames; the others' messages keep its world going.
  tick() { const now = performance.now(); if (document.hidden && now - last > 60) { try { frameBody(now); } catch (e) { console.error(e); } } },
  join(w) { save = w; HOST.on = false; bots.settingsChanged(); for (const k in st) delete st[k]; Object.assign(st, fresh(), w, { outfit: multi.me.outfit, suit: undefined, crew: undefined, landscapes: w.landscapes || {} }); astronaut.equip(st.outfit); loadGalaxy(); begin(false); },
  // The ship for the others, in the frame of the body it moves with.
  ship() { if (mode !== 'flight' && mode !== 'map' || warp || !anchor) return null; const far = gaze && gazeFrom, r = P.ref && bodies.includes(P.ref) ? P.ref : null, s = P.state === 'walk' ? 'landed' : P.state, t = !!r && (s !== 'fly' || !!corotates(r)), p = far ? gazeFrom.ref.pos.clone().add(gazeFrom.rel) : P.pos.clone(), q = (far ? gazeFrom.q : P.q).clone(); if (r) p.sub(r.pos); if (t) { const qi = r.spinQ.clone().invert(); p.applyQuaternion(qi); q.premultiply(qi); }
    return { T: st.earthT, y: systemKey(), r: r ? r.name : null, turn: t, s, p: p.toArray(), q: q.normalize().toArray(), w: P.w, D: D.toArray(), a: ACC.toArray(), e: ENG.toArray(), ea: EN.a, bk: P.roll, W, hp: Math.max(0, P.hull), el: s === 'landed' ? [elev.out, elev.car, 0] : undefined, st: st.shipT, ct: st.crewT, L: s === 'landed' ? P.landing : undefined,
      x: (land && P.state === 'descend' && (land.phase === 'down' || F.dot(upAt(land.b, P.pos)) > .7) ? SHIP.down : 0) | (leaving ? SHIP.leaving : 0) | (dead ? SHIP.dead : 0) | (glide ? SHIP.glide : 0) | (hole ? SHIP.hole : 0) }; },
  // A sample a, told in the frame of the later sample b.
  reframe(a, b) { const f = n => n === null ? null : bodies.find(q => q.name === n), ra = f(a.r), rb = f(b.r); if (ra === undefined || rb === undefined) return null; const p = V().fromArray(a.p), q = new THREE.Quaternion().fromArray(a.q); if (a.t) { const k = spunAt(ra, a.T); p.applyQuaternion(k); q.premultiply(k); } if (ra) p.add(bodyAt(ra, a.T)); if (rb) p.sub(bodyAt(rb, a.T)); if (b.t) { const k = spunAt(rb, a.T).invert(); p.applyQuaternion(k); q.premultiply(k); } return { p: p.toArray(), q: q.toArray() }; },
  // One's own body for the others.
  me() { if (dead || warp || hole || mode !== 'flight' && mode !== 'map') return { k: 'none', p: [], q: [], v: [] }; const I = inside || outFrom, lamp = walk.torch ? FLAG.lamp : 0;
    if (P.state === 'walk') { const b = nb; if (!b?.terrain) return null; const qi = b.spinQ.clone().invert(), up = upAt(b, walk.pos), g = astronaut.group.quaternion, l = p => p.applyQuaternion(qi).toArray(), f = walk.fwd.clone().applyAxisAngle(up, walk.yaw), look = f.multiplyScalar(Math.cos(walk.pitch)).addScaledVector(up, Math.sin(walk.pitch));
      return { k: 'walk', b: b.name, p: l(walk.pos.clone().sub(b.pos).addScaledVector(up, -1.75)), q: qi.clone().multiply(g).toArray(), v: l(walk.velocity.clone()), s: walk.velocity.length(), vy: walk.vy, j: multi.jets?.toArray(), h: qi.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(V(), look, up))).normalize().toArray(), l: elev.ride || elev.moving ? elev.car : undefined,
        f: (walk.grounded ? 0 : FLAG.air) | (walk.rover ? FLAG.rover : 0) | (walk.swimming ? FLAG.swim : 0) | (walk.diving ? FLAG.dive : 0) | (walk.flying ? FLAG.flying : 0) | (tool.busy ? FLAG.mend | (tool.kind === 'weld' ? FLAG.blast : 0) : arm.kind && arm.on > .5 ? FLAG.aim | (arm.kind === 'blast' ? FLAG.blast : 0) : 0) | (cave ? FLAG.cave : 0) | (walk.rover ? walk.headlights !== false ? FLAG.lamp : 0 : lamp) }; }
    const mends = tool.busy ? FLAG.mend | (tool.kind === 'weld' ? FLAG.blast : 0) : 0;
    if (!I || I.buck) return { k: 'in', p: CAPS.toArray(), q: (I ? I.body : new THREE.Quaternion()).toArray(), v: [0, 0, 0], s: 0, f: FLAG.seat };
    return { k: 'in', a: lock.told, p: I.p.toArray(), q: I.body.toArray(), v: I.v.toArray(), s: I.ride || I.free || I.fly ? 0 : Math.hypot(I.v.x, I.v.z), j: I.eva?.jets?.toArray() || (I.fly ? I.jets?.toArray() : undefined), h: I.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), I.pitch)).toArray(), f: mends | (I.ride ? FLAG.ride : 0) | (I.eva ? FLAG.eva | lamp : 0) | (I.free && !I.ride ? FLAG.free : 0) | (I.fly && !I.ride ? FLAG.air | FLAG.flying : 0) | (I.near ? FLAG.near : 0) | (lock.phase !== 'in' && inLock(I.p) || I.eva ? FLAG.lock : 0) | (I.gun != null ? FLAG.gun : 0) | (I.sit && !I.sit.seat.lie ? FLAG.sit : 0) }; },
  view: () => { const inn = ship.interior; if (multi.crew.lift !== null && !elev.ride) elev.car = multi.crew.lift; return { ship: { rel: shipRel, q: ship.group.quaternion, plan: ship.group.quaternion.clone().multiply(inn.group.quaternion) }, body: nb, cam: camPos, inside: !!inside && !inside.eva && !inside.survey, rooms: inn.group.visible, view: { spray: harm.mateSpray, car: inn.car, h: innerHeight, tan: Math.tan(cam.fov * Math.PI / 360), bare: body.classList.contains('nohud') } }; },
  place() { if (!started || !anchor || warp || dead || hole) return null; const own = play.world.mine(), t = Date.now(), view = savedView(), rc = savedRc(); if (P.state === 'walk') return nb?.terrain ? { t, own, view, rc, k: 'walk', car: elev.car, x: JSON.parse(JSON.stringify(saveExcursion(nb, P, walk, walkT))) } : null; return { t, own, view, rc, k: 'in', a: savedPlace() || { p: CAPS.toArray(), q: [0, 0, 0, 1], pitch: 0, buck: true } }; },
  // A moment at which starting again loses nothing.
  calm: () => mode === 'flight' && !warp && !dead && !hole && !wardrobe.active && !inside?.ride && !elev.ride && (!inside || lock.phase === 'in' || lock.phase === 'open') && (P.state === 'walk' ? walk.grounded && walk.velocity.length() < .5 : multi.guest || P.state === 'landed' || P.state === 'fly' && !glide && !leaving && !matching && P.w < 5e3) && !(multi.host && multi.out) });
// ---------- the game: what one digs, carries, mends and is told (src/game)
let newMode = 'free', homeFirst = false;
const play = new Play({ scene, env: props.env, audio, toast, net: multi, bodyOf: n => bodies.find(b => b.name === n) || null, persist: () => { if (started && !warp) persist(); },
  puff: (b, p, c) => { const k = new THREE.Color(c), up = p.clone().normalize(); for (let i = 0; i < 7; i++) laser.puff(b, p.clone(), V().randomDirection().multiplyScalar(2.2).addScaledVector(up, 2.5), .5 + Math.random() * .4, .09 + Math.random() * .1, [k.r * 3 + .4, k.g * 3 + .3, k.b * 3 + .2]); },
  local: (b, p) => p.clone().applyQuaternion(b.terrain.q).add(b.pos).sub(camPos), roomAt: id => planPoint(NODES[id].p).sub(camPos), shipRel: () => P.pos.clone().sub(camPos), place: rel => placeOn(rel, cam, innerWidth, innerHeight),
  foes: on => { if (HOST.on === on || multi.guest) return; HOST.on = on; saveHost(); bots.settingsChanged(); hostUI(); },
  gear: k => { const n = ['hand', 'pistol', 'blast', 'laser', 'pulse'].indexOf(k); if (n > 0) takeArm(n); },
  home: (kind, found) => { if (found) { const b = kind === 'ground' ? grounded() && nb : null; if (kind === 'ground' && !b) { toast('Land first'); return; } if (play.world.found(kind, b?.name, b?.type)) return; } setTimeout(() => openHome(kind, false), found && multi.guest ? 500 : 0); }, grounded: () => grounded() && nb?.name, fight: id => openClash(id), alarm: () => audio.alarm(.08, true),
  opened: on => { for (const k in keys) keys[k] = false; if (home) { if (!on) home.lock(); else freePtr(); return; } if (on) freePtr(); else if (!phone) lockPtr(); } });
arm.has = k => play.arm(k);
// Once a frame, after the view is set.
let wakeUp = false; // the story begins in bed, once the arrival is over
function playStep(dt) {
  if (homeFirst && !warp && mode === 'flight') { homeFirst = false; if (!play.world.w.homes.space) play.world.found('space'); openHome('space', true); }
  else if (studio() && !home && !homeOpening && !clash && !clashOpening && !dead && !hole && !warp && mode === 'flight' && performance.now() > homeAgain) { homeAgain = performance.now() + 3000; if (inside) leaveInside(); homeKept = null; if (P.state !== 'fly') { if (cave) { cave.dispose(); cave = null; walk.caveEntry = null; } walk.rover = walk.diving = walk.swimming = false; backToOrbit(nb); } const k = play.world.w.homes[homeLast] ? homeLast : 'space'; if (!play.world.w.homes[k] && !multi.guest) play.world.found(k); if (play.world.w.homes[k]) openHome(k, homeView); }
  if (wakeUp && !warp && mode === 'flight') { wakeUp = false; toBed(); }
  const b = nb?.terrain ? nb : null, foot = P.state === 'walk' && !inside && !cave, out = foot || P.state === 'landed' || rc && !rc.space;
  play.step(dt, { on: mode === 'flight' && !warp && !dead, b, p: b && out ? (foot ? walk.pos : camPos).clone().sub(b.pos).applyQuaternion(b.terrain.qi) : null, eye: camPos, foot, rover: foot && !!walk.rover, aboard: !!inside && !inside.eva && !inside.survey && inside.gun == null, room: inside?.room?.id, flying: P.state === 'fly' && !!leaving, star: anchor && sys?.name, ground: grounded() ? nb?.name : null, post: foot && nb ? bots.field.list.find(e => !e.dead && !e.space && e.d - (e.R || 0) < 250)?.id : null });
  body.classList.toggle('onfoot', foot); ['pistol', 'blast', 'laser', 'pulse'].forEach((k, i) => armSlots.children[i + 1].classList.toggle('none', !play.arm(k)));
}
const battle = new Battle(multi, { bots, harm, HOST, charge: otherCharge, hurt: (a, d, k, by) => k === 'drone' ? rcHurt(a) : playerHit(a, V().fromArray(d), k, null, by) });
// The ship left while one was on foot: it took one along.
function pickedUp() { if (cave) { cave.dispose(); cave = null; walk.caveEntry = null; } walk.rover = walk.diving = walk.swimming = false; walk.parked = null; P.state = 'landed'; goInside('hatch'); toast('The ship took you along'); }
// A guest's world: planets by the host's clock, the ship where the host's is.
function follow(dt) {
  if (steerT >= 0) steerT = multi.passenger ? -1 : steerT + dt;
  W = 1; const m = multi.pose(performance.now()); let r = null;
  if (m) {
    if (m.s !== 'landed' && P.state === 'walk') pickedUp();
    if (m.y !== systemKey()) { const a = multi.systems.get(m.y); if (a) { st.earthT = m.T; P.landing = null; try { enterSystem(a); target = sys.main; wayS = ''; banner(sys.name, $('#place p').textContent); } catch (e) { console.error(e); multi.systems.delete(m.y); } } }
    st.earthT = m.T; st.years = m.T / 3.156e7; st.shipT = m.st; st.crewT = m.ct;
  }
  const here = m && m.y === systemKey(); if (here) { r = m.r === null ? null : bodies.find(b => b.name === m.r) || null; P.ref = r; }
  motionStep();
  if (here && r && m.L && (P.landing?.body !== m.L.body || P.landing.ship.some((v, i) => v !== m.L.ship[i]) || P.landing.orientation.some((v, i) => v !== m.L.orientation[i]))) { // set down, or there already when one came
    if (P.state === 'descend') { audio.boom(.5, 260); shake = .5; banner(r.name, r.label); note('land', r.name); } P.landing = m.L; P.drift.set(0, 0, 0); props.clr = { d: V().fromArray(m.L.ship).normalize(), r: 110 }; props.keys = {}; props.t0 = props.t1 = props.t2 = -Infinity; shadows.f = 0; if (P.state !== 'walk') P.state = 'landed'; }
  rideStep();
  if (here && (r || m.r === null)) {
    if (m.s !== 'landed') { if (P.landing) { P.landing = null; walk.parked = null; if (m.s === 'fly') { takeT = 3.2; audio.boom(.3, 800); toast('Lift off'); } } P.state = m.s; P.pos.fromArray(m.p); P.q.fromArray(m.q); if (m.t) { P.pos.applyQuaternion(r.spinQ); P.q.premultiply(r.spinQ); } if (r) P.pos.add(r.pos); P.q.normalize(); }
    P.w = m.w; P.roll = m.bk; P.hull = m.hp; F.set(0, 0, -1).applyQuaternion(P.q); D.fromArray(m.D); if (D.lengthSq() < .5) D.copy(F); D.normalize(); ACC.fromArray(m.a); ENG.fromArray(m.e); EN.a = m.ea; W = m.W; glide = !!(m.x & SHIP.glide);
    leaving = m.x & SHIP.leaving && r ? { b: r, t: 0, short: true } : null; land = m.x & SHIP.down && r && m.s === 'descend' ? { b: r, phase: 'down' } : null;
  }
  P.drift.set(0, 0, 0); { const a = Math.exp(Math.min((st.earthT || 0) * 2.27e-18, 40)); if (Math.abs(Math.log(a / uni.a)) > 1e-6) uni.setA(a); }
  const list = scanBodies(); galPos(); const atm = nb?.atm, h = nb ? P.pos.distanceTo(nb.pos) - nb.R : 0, dens = atm ? Math.exp(-Math.max(h, 0) / atm.H) : 0, inAir = atm && h < atm.top;
  const cw = P.w / C0; gamma = Math.sqrt(1 + cw * cw); beta = cw / gamma; { const g = 1 + (gamma - 1) / (1 + (gamma - 1) / 2), bv = Math.sqrt(Math.max(0, 1 - 1 / (g * g))); shared.uBeta.value += (bv - shared.uBeta.value) * (1 - Math.exp(-dt * 6)); if (shared.uBeta.value < 1e-3 && bv < 1e-3) shared.uBeta.value = 0; shared.uBDir.value.copy(D); shared.uLogG.value = Math.log(gamma); }
  gravityStep(dt); P.drift.set(0, 0, 0);
  const hot = inAir && P.state !== 'landed' && !glide ? Math.min(1, dens * Math.pow(P.w / 1500, 2) * 1.1) : 0; plasma.material.uniforms.uI.value += (hot - plasma.material.uniforms.uI.value) * dt * 3; plasma.visible = plasma.material.uniforms.uI.value > .01; if (hot > .3) shake = Math.max(shake, hot * .35);
  if ((scanT -= dt) < 0) { scanT = .2; near = stars.nearest(galPos(), 14).map(([s, d]) => ({ name: starName(s), d: d * LY - starRadius(s), s })); }
  list.push(...near.filter(n => n.s.id !== anchor.id).map(n => ({ name: n.name, d: n.d, s: n.s }))); list.sort((a, b) => a.d - b.d); lastList = list;
  const move = D.clone().multiplyScalar(P.w * dt); weatherStep(dt, dens, inAir, h, move); camera(dt, move);
}
addEventListener('crew-sound', () => { if (!paused) audio.x?.resume(); });
const hostFirst = () => title.mp ? multi.open('host') : null;
// Landing page. The game in the save slot moves to the earlier saves before
// another one takes its place.
const saves = new Saves(); saves.adopt(localStorage);
const title = new Title($('#title'), { save, saves: () => saves.list(), places: () => stars.marks,
  onPlay: () => save ? begin(false) : beginStory(), onMulti: () => lobby.open(), onVersus: () => openVersus(),
  onNew: async mode => { const no = await hostFirst(); if (no) return no; if (await saves.keep(save) === false) return false; if (mode === 'story' || mode === 'sandbox') beginStory(mode); else begin(true); },
  onDrop: async id => { if (id) return saves.drop(id); save = null; try { localStorage.removeItem(KEY); } catch { } for (const k in st) delete st[k]; Object.assign(st, fresh()); return true; }, onCopy: s => saves.keep(s.save, Date.now(), true), onName: async (s, name) => { if (!s.now) return saves.rename(s, name); save.title = st.title = cleanTitle(name); try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } },
  onLoad: async s => { const kept = await saves.keep(save); if (kept === false) return false;
    try { localStorage.setItem(KEY, JSON.stringify(s.save)); } catch { if (kept) saves.drop(kept); return false; }
    if (!s.stay) await saves.drop(s.id); save = s.save; for (const k in st) delete st[k]; Object.assign(st, fresh(), save); astronaut.equip(st.outfit); loadGalaxy(); begin(false); },
  onStart: async dest => { const no = await hostFirst(); if (no) return no; if (await saves.keep(save) === false) return false; begin(true, dest); } });
const lobby = new Lobby(title, multi, { save: () => save, outfit: o => { st.outfit = o; astronaut.equip(o); }, go: () => save ? begin(false) : beginStory(), versus: () => openVersus(), HOST, saveHost: () => { saveHost(); bots.settingsChanged(); } });
gmap.marks = postMark; gmap.choir = () => { const n = diary.sums(); return { on: HOST.on, version: posts.version + '/' + diary.version, post: n.post, free: n.free, freed: diary.l.filter(e => e.k === 'free' && e.p), turnOn: multi.guest ? null : () => { HOST.on = true; saveHost(); bots.settingsChanged(); hostUI(); } }; }; gmap.posts = b => outpostsOf(st.seed, b).map(e => ({ ...e, name: NAMES[e.space ? 'space' : 'ground'], gone: posts.dead(e.id) }));
gmap.D = gmap.tD = 57000; gmap.e = .42; loadGalaxy(); { const m = stars.marks[0]; sky.bakeNow(stars, V(m.x, m.y, m.z)); } drawSpectrum(); requestAnimationFrame(frame); setTimeout(warmEnv, 300);
// Dev only: ?surface continues the game and, unless already on the ground,
// puts the ship down on the nearest world with terrain and steps outside.
function devLand(db){ db??=upAt(nb,P.pos).applyQuaternion(nb.spinQ.clone().invert()); land={b:nb,db}; touchDown(); }
// Dry, gentle ground on b near direction u (world), in the body frame.
function dryGround(b, u) {
  for(let i=0,best=-1e9,base=u.clone();i<400;i++){
    const a=i*2.39996,r=Math.sqrt(i)*.004,t=V(1,0,0).cross(base).normalize(),w=base.clone().cross(t);
    const d=base.clone().addScaledVector(t,Math.cos(a)*r).addScaledVector(w,Math.sin(a)*r).normalize();
    const h=b.terrain.raw(d),e=60/b.R,slope=Math.abs(b.terrain.raw(d.clone().addScaledVector(t,e).normalize())-h);
    const score=(h>4||!b.P.sea?0:-1e6+h)-slope*20;
    if(score>best){best=score;u=d;}
    if((h>4||!b.P.sea)&&slope<6)break;
  }
  return u.clone().applyQuaternion(b.spinQ.clone().invert());
}
// Back in the pilot seat and free flight, whatever we were doing.
function toCockpit() {
  if (inside) leaveInside();
  if (P.state === 'walk') { walk.pos.copy(P.pos); board(true); }
  if (P.state === 'descend') stopLanding('Cancelled');
  P.landing = null; land = null; P.state = 'fly'; P.thr = 0; P.w = 0; glide = false; AP = null; hold = null; matchV.set(0, 0, 0); matching = null;
}
// how: 'walk' (step out), 'ship' (landed), 'hover' (5 km up) or 'far' (one radius up).
function goSurface(b, how = 'walk') {
  if (!b) return;
  jumped();
  if (P.state === 'walk' || P.state === 'landed' || P.state === 'descend' || inside) toCockpit();
  if (!b.terrain) { materialize(b); sysG.add(b.group); }
  const db = dryGround(b, P.pos.clone().sub(b.pos).normalize());
  const u = db.clone().applyQuaternion(b.spinQ);
  P.pos.copy(b.pos).addScaledVector(u, b.R + Math.max(0, b.terrain.raw(u)) + (how === 'far' ? b.R : how === 'hover' ? 5000 : 2500)); P.w = 0; target = b; P.ref = b;
  // One radius up, the whole world in view.
  if (how === 'far') { P.q.setFromUnitVectors(V(0, 0, -1), u.clone().negate()); toast(`${dist(b.R)} above ${b.name}`); return; }
  if (how === 'hover') { const t = V().crossVectors(u, V(0, 1, 0)).normalize(); P.q.setFromUnitVectors(V(0, 0, -1), t.addScaledVector(u, -.6).normalize()); toast(`5 km above ${b.name}`); return; }
  const near = setInterval(() => { if (nb !== b || !b.terrain.ready) return; clearInterval(near); devLand(db); if (how === 'walk') setTimeout(stepOut, 400); }, 200);
}
// In the ship, stopped 3 radii from the asteroid closest to size R, facing it.
// A jump in place is not an acceleration: the crew stays awake.
function jumped() { EN.skip = true; vSkip = true; EN.a = 0; CREW.frozen = false; CREW.calm = 0; }
function goAsteroid(R) {
  jumped();
  const as = bodies.filter(b => b.type === 'asteroid' || b.fragment);
  if (!as.length) { toast('No asteroids in this system'); return; }
  const a = as.sort((x, y) => Math.abs(Math.log(x.R / R)) - Math.abs(Math.log(y.R / R)))[0];
  toCockpit();
  const dir = V(.3, .5, 1).normalize();
  P.pos.copy(a.pos).addScaledVector(dir, a.R * 3 + 400); target = a; P.ref = a;
  P.q.setFromUnitVectors(V(0, 0, -1), dir.clone().negate());
  toast(`${a.name}: ${dist(a.R * 2)} across`);
}
// Dev: into a notable system (pulsar, blackhole, nebula, binary, quasar),
// parked k radii from its main body, looking at it.
function goStar(type, k = 30, dir = V(.35, .25, 1)) {
  const m = stars.marks.find(x => (x.k || x.type) === type || x.type === type); if (!m) return 'none';
  jumped(); toCockpit(); setAnchor(m);
  const b = sys.main || bodies[0]; dir = dir.clone().normalize();
  P.pos.copy(b.pos).addScaledVector(dir, b.R * k); P.q.setFromUnitVectors(V(0, 0, -1), dir.clone().negate()); P.w = 0; P.ref = b; target = b;
  return b.name + ' ' + b.kind;
}
// Insert: situations to jump straight into.
let adminT = -1e9;
// On foot at the rim of a cave mouth, facing in.
function toCave(c) { const m = V(c[0], c[1], c[2]), up = m.clone().normalize(), side = V(-up.y, up.x, 0).normalize(), d = up.clone().addScaledVector(side, (c[3] + 7) / nb.R).normalize(), q = nb.terrain.q, w = d.clone().applyQuaternion(q);
  walk.rover = false; walk.pos.copy(w).multiplyScalar(nb.R + nb.terrain.height(w) + 1.8).add(nb.pos); walk.velocity.set(0, 0, 0); walk.vy = 0; walk.footing = null; walk.flying = false; walk.fwd.copy(side).negate().applyQuaternion(q); walk.yaw = 0; walk.orbit = null; elev.ride = null; }
function adminMenu(open = $('#admin').hidden) {
  if (open && multi.guest) { toast('Only for the host'); return; } if (open && !helm()) return;
  const e = $('#admin');
  e.hidden = !open;
  adminT = performance.now();
  if (!open) { document.activeElement?.blur?.(); if (mouseLooks()) lockPtr(); return; }
  document.exitPointerLock?.();
  const L = e.querySelector('div');
  L.textContent = '';
  const row = (label, acts) => {
    const r = document.createElement('p');
    r.append(Object.assign(document.createElement('span'), { textContent: label }));
    for (const [t, fn] of acts) r.append(Object.assign(document.createElement('button'), { textContent: t, onclick: () => { adminMenu(false); fn(); } }));
    L.append(r);
  };
  { const kinds = ['clear', 'rain', 'storm', 'snow', 'blizzard', 'dust', 'ash', 'acid', 'mist', 'diamond'], p = document.createElement('p');
    p.className = 'wx';
    const pick = (name, ic, on, fn) => { const bt = Object.assign(document.createElement('button'), { title: name, innerHTML: icon(ic), onclick: () => { fn(); adminMenu(true); } }); bt.setAttribute('aria-label', name); if (on) bt.className = 'on'; p.append(bt); };
    pick('Auto', 'auto', !wxOver, () => { wxOver = null; });
    for (const k of kinds) pick(k[0].toUpperCase() + k.slice(1), k === 'clear' ? 'sun' : k, wxOver?.k === k, () => { wxOver = { k, i: wxOver?.i ?? 1 }; });
    L.append(p);
    const slider = (label, ic, val, set) => { const q = document.createElement('p'), out = Object.assign(document.createElement('output'), { textContent: Math.round(val * 100) + '%' }), inp = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: 100, value: Math.round(val * 100) });
      inp.oninput = () => { set(inp.value / 100); out.textContent = inp.value + '%'; }; inp.onkeydown = ev => { if (/^Arrow|^Page|^Home|^End/.test(ev.code)) ev.stopPropagation(); }; inp.onchange = () => inp.blur(); inp.setAttribute('aria-label', label); q.title = label; q.append(Object.assign(document.createElement('span'), { innerHTML: icon(ic) }), inp, out); L.append(q); };
    slider('Weather intensity', 'intensity', wxOver?.i ?? 1, v => { if (wxOver) wxOver.i = v; else wxOver = { k: wx.k || 'rain', i: v }; });
    slider('Fog', 'mist', fogOver, v => { fogOver = v; }); }
  { const c = nb?.caves?.nearest(camPos.clone().sub(nb.pos).applyQuaternion(nb.terrain.qi)), q = document.createElement('p');
    if (c && !cave && P.state === 'walk') { q.className = 'wx'; const bt = Object.assign(document.createElement('button'), { title: 'To the nearest cave', innerHTML: icon('cave'), onclick: () => { adminMenu(false); toCave(c); } }); bt.setAttribute('aria-label', bt.title); q.append(bt); L.append(q); } }
  if (HOST.on) row('Hostiles here', [['Raiders', () => bots.spawn('raider', { bodies })], ['Hunters', () => bots.spawn('hunter', { bodies })], ['Patrol', () => bots.spawn('patrol', { bodies })], ['Freighter', () => bots.spawn('trader', { bodies })], ['Hover drones', () => bots.spawn('hover')], ['Turret', () => bots.spawn('turret')], ['Clear', () => bots.clear()]]);
  const as = bodies.filter(b => b.type === 'asteroid' || b.fragment);
  if (as.length) row('In the ship by an asteroid', [['~300 m', () => goAsteroid(150)], ['~1 km', () => goAsteroid(500)], ['~5 km', () => goAsteroid(2500)], ['largest', () => goAsteroid(1e9)]]);
  for (const b of bodies.filter(b => b.kind === 'rock' && b.type !== 'asteroid' && !b.fragment).sort((x, y) => x.pos.distanceTo(P.pos) - y.pos.distanceTo(P.pos)))
    row(`${b.name} · ${b.label || b.type} · ${dist(b.R * 2)}`, [['On foot', () => goSurface(b, 'walk')], ['Landed', () => goSurface(b, 'ship')], ['Hover 5 km', () => goSurface(b, 'hover')], ['Hover 1 radius', () => goSurface(b, 'far')]]);
}
const devSurface = new URLSearchParams(location.search).get('surface');
if (import.meta.env.DEV && devSurface !== null) {
  setTimeout(()=>begin(false),600);
  const wait=setInterval(async()=>{
    if(!started || warp || mode!=='flight')return;
    clearInterval(wait);
    if(P.state==='walk'||P.state==='landed'){ if(P.state==='landed'&&devSurface!=='ship')stepOut(); return; }
    const b=devSurface==='tube'?bodies.filter(x=>x.mineral&&x.kind==='rock'&&x.type!=='asteroid').sort((x,y)=>x.pos.distanceTo(P.pos)-y.pos.distanceTo(P.pos))[0]:target?.terrain?target:bodies.filter(x=>x.terrain).sort((x,y)=>x.pos.distanceTo(P.pos)-y.pos.distanceTo(P.pos))[0];
    goSurface(b, devSurface === 'ship' ? 'ship' : 'walk');
  },200);
}
if (import.meta.env.DEV) window.__g = { play, openHome, beginStory, playStep, simulate, evaBegin, lock, posts, diary, diaryView, goPost, tubeAt, get rc() { return rc; }, bays, launch, recall, ledger, endScreen, toBed, die, shipHit, suitOf, pain, carried, loader, tally, drawTally, reward, saveNow, felt: { FELT, PULL, ENG, GH }, arm, set photo(f) { photo = f; }, best() { quality.sample = () => false; renderer.setPixelRatio(2); resize(); post.configure({ scale: 1, samples: 8, economy: false }); post.u.uSharp.value = 0; return [post.rt.width, post.rt.height, post.rt.samples]; }, set wx(v) { wxOver = v; }, set fog(v) { fogOver = v; }, title, begin, goStar, ship, elev, D, F, bots, harm, HOST, multi, lobby, laser, rockStats, quality, gpuTimer, holeView, shadows, props, rockHit: (b, blast) => { const t = performance.now(); const r = breakApart(b, st.earthT || 0, true, blast); console.log("breakApart", r, (performance.now() - t).toFixed(0) + "ms"); return r; }, devLand, goSurface, goAsteroid, adminMenu, laser, breakBody, keys, get camPos() { return camPos; }, st, P, V, LY, post, cam, stars, sky, shared, renderer, setAnchor, startLanding, stepOut, walk, gain, get bodies() { return bodies; }, get anchor() { return anchor; }, get alt() { return alt; }, get nb() { return nb; }, get mode() { return mode; }, get warp() { return warp; }, get avg() { return avg; }, get gamma() { return gamma; }, get target() { return target; }, set target(b) { target = b; }, set gaze(v) { gaze = v; gz = null; }, get glide() { return glide; }, set glide(v) { glide = v; }, get wx() { return wx; }, get list() { return lastList; }, get dbgGlide() { return dbgG; }, matchV, get matching() { return matching; }, matchRef, track, say, get tracking() { return tracking; }, FELT, ENG, buckle, get W() { return W; }, AMAX, safeR, CREW, get escapeG() { return escapeG; }, startEscape, GH, get inside() { return inside; }, get land() { return land; }, get site() { return site; }, pickSite, goInside, leaveInside, ACC, get THR() { return THR; }, tut, ship, get leaving() { return leaving; }, get coast() { return coast; }, leavePlanet, get hole() { return hole; }, get nearHole() { return nearHole; }, props, shadows, scene, afterTurn, saveTarget, speedAt, look, get D() { return D; }, get F() { return F; }, get locked() { return locked; }, get head() { return head; }, gearAt, gid, gearName, setSpeed, get picked() { return picked; }, gearPos, gals, gmap, get uni() { return uni; }, get cur() { return cur; }, uniPos, EN, SET, get hold() { return hold; }, get paused() { return paused; }, get hover() { return hover; }, get trip() { return trip; }, get beta() { return beta; } };
