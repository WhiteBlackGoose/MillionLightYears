// The inside of the ship, in metres (plan.js), built on first need: walls,
// windows, hatches, doors, the transit car, the pilot's capsule, everything in
// the rooms (rooms/*.js) and the light on it, baked into the vertices.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, clock } from '../glsl.js';
import { nanoGlass } from '../glass-tube.js';
import { tagLD } from '../ship.js';
import { NEARZ } from '../core.js';
import { SCALE, VOLS, ROOMS, ROOM, WINDOWS, PORTS, HATCHES, HUBS, NODES, STOPS, LIFT_AXIS, SPINE, IRIS, CAPS, SKIN, RING_A, RING_B, ringOf, volDist, volAt, roomAt, inSight, throughWindows } from './plan.js';
import { Solids, clearance } from './body.js';
import { Loose } from './loose.js';
import { Hands } from './hands.js';
import { Airlock } from './airlock.js';
import { skin, windowFrame, windowPane, section } from './walls.js';
import { Kit, Bin, PAL } from './kit.js';
import { hullAboard, shader as surface, grain, Mirror, mirrored, join, shades, of, METAL, SATIN, RUBBER, LAYER } from './surface.js';
import { setupMoving } from './moving.js';
import { bakeRoom } from './bake.js';
import { Shine, SHINE } from './shine.js';
import { awayFrom } from './lightbox.js';
import { lined, piece } from './linings.js';
import { STRETCH } from './stretch.js';
import { Touch } from './touch.js';
import { REPLACES } from './lining.js';
import { BakeCrew } from './bake-crew.js';
import { furnish } from './rooms/index.js';
const M4 = THREE.Matrix4, D = Math.PI / 180;

const vertex = /* glsl */`attribute vec3 col;attribute vec4 kind;
#ifdef MOVING
uniform vec3 uA,uB,uL;varying vec3 vL,vD;
#endif
#ifdef RICH
attribute vec3 edge;varying vec3 vE;
#endif
#ifdef USE_INSTANCING
${STRETCH}
#endif
varying vec3 vP,vN,vC;varying vec4 vK;
void main(){vP=position;vN=normal;
#ifdef USE_INSTANCING
vP=(instanceMatrix*vec4(stretched(position,instanceMatrix),1.)).xyz;{mat3 m=mat3(instanceMatrix);vN=normalize(m*(normal/vec3(length(m[0]),length(m[1]),length(m[2]))));}
#endif
vC=col*col;vK=kind;
#ifdef MOVING
vL=uA+uB*mix(.45,max(dot(normal,normalize(uL+1e-5)),0.),length(uL));vD=uL;
#endif
#ifdef RICH
vE=edge;
#endif
gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`;
const fragment = /* glsl */`varying vec3 vP,vN,vC;
#ifdef MOVING
varying vec3 vL,vD;
#else
vec3 vL,vD;
${SHINE}
#endif
varying vec4 vK;uniform vec3 uEye,uSunD,uSunC;uniform float uTime,uAlarm,uDim;uniform vec4 uFire;
float h2(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x);}
float seam(vec2 p,vec2 s,float w){vec2 f=abs(fract(p/s)-.5)*s;vec2 e=s*.5-f;float d=min(e.x,e.y),a=fwidth(d)+1e-4;return (1.-smoothstep(w,w+a*1.5,d))*clamp(w/a*1.4,0.,1.);}
#ifdef RICH
${surface}
#endif
void main(){vec3 N=normalize(vN),E=normalize(uEye-vP);vec3 al=vC;float gl=.42;
#ifndef MOVING
 vL=shine(vP,N,vD);if(vK.w>98.)al=uTone;
#endif

 if(vK.y>.5&&vK.y<4.){vec2 p=vK.zw;
  if(vK.y<1.5){vec2 s=vec2(1.05,1.9),id=floor(p/s);float r=h2(id);al*=.9+.16*r;al=mix(al,al*vec3(.86,.93,1.04),step(.78,r));al*=1.-.62*seam(p,s,.012);al*=1.-.2*seam(p+vec2(.2,.35),s*vec2(.5,.333),.006);
   vec2 q=(fract(p/s)-.5)*s;float b=max(abs(q.x)-.36,abs(abs(q.y)-.62)-.13);al*=1.-.25*(1.-smoothstep(0.,.012,abs(b)))*step(.4,r);}
  else if(vK.y<2.5){al*=1.-.5*seam(p,vec2(1.2),.014);vec2 q=p*14.;float w=fwidth(q.x)+fwidth(q.y);float d=smoothstep(.36,.2,length(fract(q)-.5));al*=1.-.3*mix(d,.25,smoothstep(.4,1.2,w));gl=.6;}
  else{al*=.95;al*=1.-.5*seam(p,vec2(1.6,.8),.012);}
 }

#ifdef RICH
 vec3 c=surface(al,N,E,vK.y,1.)*uDim;
#else
 vec3 c=al*vL*uDim;vec3 L=normalize(vD+1e-4);float k=length(vD);vec3 Hv=normalize(L+E);float sp=pow(max(dot(N,Hv),0.),48.)*.55+pow(max(dot(N,Hv),0.),9.)*.09;c+=vL*sp*k*gl*uDim;
 float fr=pow(1.-max(dot(N,E),0.),4.);c+=vL*fr*.09;
#endif
 c+=al*uSunC*max(dot(N,uSunD),0.)*.05;
 if(uFire.w>0.){vec3 F=uFire.xyz-vP;float q=dot(F,F);c+=al*vec3(1.,.36,.085)*uFire.w*(.35+.65*max(dot(N,F/sqrt(q+.01)),0.))/(1.+q*.16);}

#ifdef RICH
 if(vK.x>0.)c=mix(c,lens(al,vK.x,N,E),clamp(vK.x*3.,0.,1.));
#else
 if(vK.x>0.)c=mix(c,al*(.35+vK.x),clamp(vK.x*3.,0.,1.));
#endif
 c+=vec3(.6,.05,.02)*uAlarm*(.5+.5*sin(uTime*5.))*.15;gl_FragColor=vec4(c,1.);}`;

const WAIT = 'wait'; // nothing to do here until a worker is ready
export class Station {
  // rich: materials, rounded edges and reflections (surface.js); not on phones.
  constructor({ rich = true } = {}) {
    this.rich = rich;
    this.group = new THREE.Group(); this.group.name = 'Station'; this.group.rotation.x = -Math.PI / 2; this.group.scale.setScalar(1 / SCALE); this.group.visible = false;
    this.u = { uTime: clock, uEye: { value: V() }, uSunD: { value: V(0, 1, 0) }, uSunC: { value: V() }, uAlarm: { value: 0 }, uDim: { value: 1 }, uFire: { value: new THREE.Vector4() } }; this.shine = new Shine(); Object.assign(this.u, this.shine.u);
    if (rich) { const g = grain(); Object.assign(this.u, { uGrain: { value: g.a }, uSlope: { value: g.b }, ...mirrored() }); this.mirror = new Mirror(this.u); }
    this.solids = new Solids(); this.touch = this.solids.touch = new Touch(); this.spots = []; this.seats = []; this.beds = []; this.loose = new Loose(this); this.hands = new Hands(this); this.lock = new Airlock(this); this.kits = {}; this.iris = 1; this.built = false; this.tt = 0;
  }
  // In small steps, so that the game can do it between frames: prepare(ms)
  // works for about that long, build() finishes whatever is left at once.
  prepare(ms) { if (this.built) return; const t0 = performance.now(), W = this.work ||= this.steps(); do { const n = W.next(); if (n.done) { this.built = true; this.work = null; break; } if (n.value === WAIT && !this.rush) break; } while (performance.now() - t0 < ms); this.ms = (this.ms || 0) + performance.now() - t0; }
  build() { this.rush = true; this.prepare(1e9); }
  *steps() {
    this.material = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vertex, fragmentShader: fragment }); if (this.rich) join(this.material);
    // The same for when one is aboard: with the depth known before shading (core.js).
    this.aboardM = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vertex.replace(/}\s*$/, NEARZ + '}'), fragmentShader: fragment }); this.aboardM.userData.ld = 1; if (this.rich) join(this.aboardM); this.near = false; setupMoving(this, vertex, fragment);
    for (const r of ROOMS) this.kits[r.id] = new Kit(this, r);
    yield* this.shell(); this.slabs(); yield* this.bulkheads(); yield* this.lamps(); yield; yield* furnish(this.kits, this);
    yield* this.bake(); this.hatches(); this.transit(); this.seat(); this.lock.build(this.kits.dock); tagLD(this.group);
  }
  // Rooms that are hurt have a light of their own: mood(id) sets uDim, uAlarm
  // and uFire before each room is drawn. Null again when all is well: no cost.
  setMood(f) { this.mood = f; }
  // A mesh of a room: in its light, and in its mood.
  lights(k, m) { m.onBeforeRender = () => { this.mood?.(k.id); this.shine.use(k.id, k.room.tone); m.material.uniformsNeedUpdate = true; }; return m; }
  kitAt(p) { return this.kits[roomAt(p).id]; }
  // ---- walls, windows and the rims where tunnels meet rooms
  *shell() {
    const col = new THREE.Color(), c = V(), WALL = 0xd2d5d9, FLOOR = 0x757b86, CEIL = 0xdfe2e4;
    const tint = { core: 0x8f98ab, dock: 0xb4b2aa, power: 0xc9b896, defence: 0xb0a39d, command: 0x7f8ca3, cockpit: 0x79879d, observatory: 0x59647c, data: 0x67758c, spine: 0xc9cdd3 };
    for (const v of VOLS) { skin(v, 0, true, (a, b, d, kind) => {
      c.copy(a.p).add(b.p).add(d.p).multiplyScalar(1 / 3); const kit = v.kind === 'ring' ? this.kitAt(c) : this.kits[v.id], t = tint[kit.id];
      col.set(kind === 2 ? FLOOR : kind === 3 ? (t ?? CEIL) : (t ?? WALL)); if (kind === 2 && t) col.lerp(new THREE.Color(t), .3);
      for (const q of [a, b, d]) kit.bin.corner(q.p, q.n.clone().negate(), col, 0, kind, q.u, q.v);
    }); yield; }
    this.panes = [];
    for (const w of PORTS) this.kits.dock.bin.put(windowFrame(w, -.3, SKIN + .5), new M4(), PAL.dark);
    for (const w of WINDOWS) { const kit = this.kitAt(w.p.clone().addScaledVector(w.n, -.4)); kit.bin.put(windowFrame(w, -.22, SKIN + .12), new M4(), PAL.dark); this.panes.push(windowPane(w)); }
    // Collars where a tunnel leaves the room it is joined to.
    for (const v of VOLS) if (v.kind === 'tunnel') for (const e of [0, 1]) { yield;
      // A room's round wall is left sooner at the corners of the tunnel than
      // in its middle: the collar spans all of that.
      const near = VOLS.filter(o => o !== v), leaves = (u, w) => { for (let s = 0; s < 8; s += .05) { const p = v.a.clone().addScaledVector(v.t, e ? v.L - s : s).addScaledVector(v.side, u).addScaledVector(v.up, w); if (Math.min(...near.map(o => volDist(o, p.x, p.y, p.z))) > .02) return s; } return 8; };
      const out = [[0, 0], ...section(v.w, v.h, v.c), [v.w, 0], [-v.w, 0], [0, v.h], [0, -v.h]].map(q => leaves(...q)), s0 = Math.min(...out), s1 = Math.max(...out); if (s1 >= 8) continue;
      const P = v.a.clone().addScaledVector(v.t, e ? v.L - (s0 + s1) / 2 : (s0 + s1) / 2), deep = s1 - s0 + .3, S = new THREE.Shape(section(v.w + .34, v.h + .3, v.c + .2).map(q => new THREE.Vector2(...q))); S.holes.push(new THREE.Path(section(v.w - .06, v.h - .02, v.c).map(q => new THREE.Vector2(...q))));
      const m = new M4().makeBasis(v.side, v.up, V().crossVectors(v.side, v.up)).setPosition(P), kit = this.kits[v.id];
      if (!REPLACES.collars) kit.bin.put(toCreasedNormals(new THREE.ExtrudeGeometry(S, { depth: deep, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }), .5).translate(0, 0, -deep / 2), m, 0x4a515d);
      if (!REPLACES.collars) for (const k of [-1, 1]) kit.bin.put(new THREE.BoxGeometry(.05, v.h * 1.3, deep + .08).translate(k * (v.w + .02), 0, 0), m, 0x9fdcff, 1.1);
    }
  }
  // Walls with a doorway between neighbouring ring rooms.
  *bulkheads() {
    for (const r of ROOMS) if (r.ring) { yield; const g = ringOf(r), kit = this.kits[r.id], H = g.h * 2, door = 1.15, top = 2.45, s = -kit.len / 2;
      const S = new THREE.Shape(section(g.w + .05, g.h + .02, .6).map(([a, b]) => new THREE.Vector2(a, b + g.h))), o = new THREE.Path(); o.moveTo(-door, .02); o.lineTo(-door, top - .4); o.lineTo(-door + .4, top); o.lineTo(door - .4, top); o.lineTo(door, top - .4); o.lineTo(door, .02); o.closePath(); S.holes.push(o);
      const m = kit.at(s, 0, 0, -Math.PI / 2), own = !REPLACES.bulkheads; if (own) kit.bin.put(new THREE.ExtrudeGeometry(S, { depth: .24, bevelEnabled: false }).translate(0, 0, -.12), m, 0xbfc4cb);
      const F = new THREE.Shape(), rim = (P, k) => { P.moveTo(-door - k, -.01); P.lineTo(-door - k, top - .4 + k * .4); P.lineTo(-door + .4 - k * .4, top + k); P.lineTo(door - .4 + k * .4, top + k); P.lineTo(door + k, top - .4 + k * .4); P.lineTo(door + k, -.01); }; rim(F, .2); { const p = new THREE.Path(); rim(p, 0); F.holes.push(p); }
      if (own) kit.bin.put(toCreasedNormals(new THREE.ExtrudeGeometry(F, { depth: .42, bevelEnabled: false }), .5).translate(0, 0, -.21), m, 0x4a515d);
      if (own) for (const k of [-1, 1]) kit.bin.put(new THREE.BoxGeometry(.04, 1.5, .44).translate(k * (door + .21), 1.2, 0), m, 0x9fdcff, 1.1);
      for (const k of [-1, 1]) kit.solid(kit.at(s, k * (g.w + door) / 2, g.h), .12, H / 2, (g.w - door) / 2 + .1); kit.solid(kit.at(s, 0, (H + top) / 2), .12, (H - top) / 2, door + .2); }
  }
  // Every room has working light before anything is put in it.
  *lamps() {
    for (const k of Object.values(this.kits)) { yield; const tone = k.room.tone, bar = (m, w, l) => { if (REPLACES.lamps) return; k.box(m, w + .12, .07, l + .12, 0x3a404b); k.box(m, w, .05, l, tone, .95, 0, -.03); };
      if (k.kind === 'arc' || k.kind === 'tunnel') { const n = Math.max(1, Math.round(k.len / (k.kind === 'arc' ? 3.6 : 4.6))); for (let i = 0; i < n; i++) { const s = (i + .5 - n / 2) * k.len / n, dark = { observatory: .3, data: .5 }[k.id] || 1; if (k.kind === 'arc') for (const u of [-1.5, 1.5]) bar(k.at(s, u, k.h - .05), 1.5, .26); else for (const u of [-.75, .75]) bar(k.at(s, u, k.h - .05), 1.7, .1); k.light(k.at(s, 0, k.h - .5), tone, (k.kind === 'arc' ? 1.05 : .72) * dark, k.kind === 'arc' ? 5.6 : 4); } }
      else if (k.id === 'spine') { for (let y = SPINE.y0 + 3; y < SPINE.y1; y += 5) { const m = new M4().makeRotationX(Math.PI / 2).setPosition(0, y, 0); if (!REPLACES.lamps) { k.torus(m, 4.13, .07, tone, .95, 64); k.torus(m, 4.17, .16, 0x4a515d, 0, 64); } k.light(V(0, y, -.6), tone, .85, 5.5); } }
      else { const n = Math.max(1, Math.round(k.r / 4)), big = k.r > 9; if (k.kind === 'drum') { const m = new M4().makeRotationX(Math.PI / 2).setPosition(0, k.floor + k.h - .06, 0); if (!REPLACES.lamps) for (const f of big ? [.93, .6] : [.9]) k.torus(m, k.r * f, .07, tone, .95, 72); }
        const dim = { command: .5, core: .8 }[k.id] || 1; for (let i = 0; i < 4 * n; i++) { const a = (i + .5) * 90 / n; k.light(k.pol(a, k.r * .66, k.h - .9), tone, (big ? .9 : .62) * dim, big ? 8 : 5.5); if (k.h > 9) k.light(k.pol(a, k.r * .75, 3.5), tone, .5 * dim, 7); } if (k.kind === 'ball') k.light(k.pol(0, 0, k.r * .8), tone, .5, 6); } }
  }
  // What was built becomes meshes, and the walls get their lining.
  *bake() {
    const all = Object.values(this.kits); let tris = 0; if (typeof window !== 'undefined') { this.shine.load(); this.touch.load(); }
    this.lamps = all.flatMap(k => k.lights.map(({ p, c, k, r }) => ({ p, c, k, r })));
    const rooms = all.filter(k => k.bin.p.length), left = new Map(), coat = lined(), names = [...new Set(coat.flatMap(r => [...r.pieces.keys()]))], got = new Map(), rich = this.rich;
    for (const k of rooms) { const b = k.bin, r = left.set(k.id, { p: b.p.take(), n: b.n.take(), c: b.c.take(), k: b.k.take(), rich }).get(k.id); tris += r.p.length / 9; k.bin = null; yield; }
    const geometry = r => { const G = new THREE.BufferGeometry(), set = (name, a, s, unit) => G.setAttribute(name, new THREE.BufferAttribute(a, s, unit));
      set('position', r.position, 3); set('normal', r.normal, 4, true); set('col', r.col, 4, true); if (r.edge) G.setAttribute('edge', new THREE.Float16BufferAttribute(r.edge, 4)); set('kind', r.kind, 4); if (r.fix) G.setAttribute('fix', new THREE.Float16BufferAttribute(r.fix, 4)); G.boundingSphere = new THREE.Sphere(V(...r.ball), r.ball[3]); return G; };
    const mount = (k, r) => { const G = geometry(r), m = this.lights(k, new THREE.Mesh(G, this.material)); m.name = k.id; if (rich) m.layers.enable(LAYER); k.group.add(m); k.ball = G.boundingSphere.clone(); k.mesh = m; tagLD(k.group); this.group.add(k.group); left.delete(k.id); };
    // Each piece twice: as it is, for the room one is in, and with few triangles for those one sees from there. A phone has only the latter.
    const jobs = names.flatMap(n => (rich ? [0, .014] : [.02]).map(far => ({ id: `${far ? 1 : 0}${n}`, piece: n, far, rich, size: 3e5 }))), take = (id, out) => { if (this.kits[id]) mount(this.kits[id], out); else got.set(id, geometry(out)); };
    // In workers, several at once; what they do not manage, or what cannot wait (build), is done here.
    if (typeof Worker !== 'undefined' && !this.rush) { const come = []; let crew = null; try { crew = new BakeCrew([...rooms.map(k => ({ id: k.id, room: left.get(k.id) })), ...jobs], { shades: shades() }, (id, out) => come.push([id, out])); } catch (e) { console.warn(e); }
      while (crew && (come.length || crew.busy || !this.shine.settled) && !this.rush) { const c = come.shift(); if (c) { take(...c); yield; } else yield WAIT; }
      for (const c of come) take(...c); crew?.stop(); }
    for (const [id, r] of [...left]) { mount(this.kits[id], yield* bakeRoom(r)); yield; }
    for (const j of jobs) if (!got.has(j.id)) { take(j.id, yield* piece(j.piece, j.far, rich)); yield; }
    for (const { id, pieces } of coat) { const k = this.kits[id]; k.fine = []; k.few = []; for (const [n, list] of pieces) for (const f of rich ? [0, 1] : [1]) { const m = this.lights(k, new THREE.InstancedMesh(got.get(f + n), this.material, list.length)); list.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); m.name = n; if (rich) m.layers.enable(LAYER); m.visible = !!f; (f ? k.few : k.fine).push(m); k.group.add(m); } if (!k.group.parent) this.group.add(k.group); yield; }
    this.tris = tris;
    const pane = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uEye: this.u.uEye }, vertexShader: 'varying vec3 vO,vN;void main(){vO=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 vO,vN;uniform vec3 uEye;void main(){float f=1.-abs(dot(normalize(vN),normalize(uEye-vO)));gl_FragColor=vec4(.55,.75,.95,.025+.4*f*f*f);}' });
    const pos = [], nor = []; for (const g of this.panes) { const q = g.toNonIndexed(); pos.push(...q.attributes.position.array); nor.push(...q.attributes.normal.array); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); this.glass = new THREE.Mesh(G, pane); this.glass.renderOrder = 3; this.group.add(this.glass); this.panes = null;
  }
  // On: seen from a room. shared.uNearD and the camera's far plane go with it.
  aboard(v) { if (!this.built || v === this.near) return; this.near = v; hullAboard(v); for (const k of Object.values(this.kits)) for (const m of [k.mesh, ...(k.fine || []), ...(k.few || [])]) if (m) m.material = v ? this.aboardM : this.material; }
  metal(c, r = .38, m = .7) { return new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }); }
  // The plates the irises sit in: part of the rooms, in their light.
  slabs() {
    const frame = of(SATIN, 0x3d4654), plate = of(SATIN, 0x7b8691), rib = of(METAL, 0xa9b4bd), seal = of(RUBBER, 0x161b22);
    for (const h of HATCHES) { const k = this.kits[h.R > 3 ? 'spine' : h.p.z > 0 ? 'linkN' : 'linkS'], big = h.R > 3, m = new M4().setPosition(h.c.x, h.p.y - .13, h.c.z), hole = (S, R, o) => { const q = new THREE.Path(); q.absarc(h.p.x - h.c.x, -(h.p.z - h.c.z), o, 0, Math.PI * 2, true); S.holes.push(q); if (big) { const l = new THREE.Path(); l.absarc(LIFT_AXIS.x, -LIFT_AXIS.z, LIFT_AXIS.r + R, 0, Math.PI * 2, true); S.holes.push(l); } return S; };
      const S = new THREE.Shape(); S.absarc(0, 0, h.R - .06, 0, Math.PI * 2); k.put(toCreasedNormals(new THREE.ExtrudeGeometry(hole(S, 0, h.r), { depth: .3, bevelEnabled: false, curveSegments: 72 }).rotateX(-Math.PI / 2), .5), m, frame);
      // Rings round the opening and plates with gaps, above and below.
      for (const y of [.02, .28]) { const f = m.clone().multiply(new M4().makeTranslation(0, y, 0)), up = y > .1 ? 1 : -1, g = new M4().setPosition(h.p.x, h.p.y - .13 + y, h.p.z).multiply(new M4().makeRotationX(Math.PI / 2)); k.torus(g, h.r + .15, .03, rib, 0, 72); k.torus(g, h.r + .235, .02, seal, 0, 72);
        for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = h.r + .33; if (big && Math.hypot(h.p.x + Math.sin(a) * r - LIFT_AXIS.x, h.p.z + Math.cos(a) * r - LIFT_AXIS.z) < LIFT_AXIS.r + .12 || Math.hypot(h.p.x - h.c.x + Math.sin(a) * r, h.p.z - h.c.z + Math.cos(a) * r) > h.R - .16) continue; k.cyl(new M4().setPosition(h.p.x + Math.sin(a) * r, h.p.y - .13 + y + up * .025, h.p.z + Math.cos(a) * r), .024, .02, .02, rib, 0, 6); }
        if (big) for (let i = 0; i < 16; i++) { const N = 10, a0 = i / 16 * Math.PI * 2 + .012, a1 = (i + 1) / 16 * Math.PI * 2 - .012, o = [], q = []; for (let j = 0; j <= N; j++) { const a = a0 + (a1 - a0) * j / N, s = Math.sin(a), c = Math.cos(a); let r = 0; for (r = 1; r < h.R - .5; r += .02) if (Math.hypot(s * r - h.p.x, c * r - h.p.z) > h.r + .42 && Math.hypot(s * r - LIFT_AXIS.x, c * r - LIFT_AXIS.z) > LIFT_AXIS.r + .16) { let ok = true; for (let t = r; t < h.R - .3; t += .05) if (Math.hypot(s * t - h.p.x, c * t - h.p.z) < h.r + .42 || Math.hypot(s * t - LIFT_AXIS.x, c * t - LIFT_AXIS.z) < LIFT_AXIS.r + .16) ok = false; if (ok) break; } o.push([s * (h.R - .22), c * (h.R - .22)]); q.push([s * r, c * r]); } if (q.some(([x, z]) => Math.hypot(x, z) > h.R - .52)) continue; const T = new THREE.Shape([...o, ...q.reverse()].map(([x, z]) => new THREE.Vector2(x, -z))); k.put(toCreasedNormals(new THREE.ExtrudeGeometry(T, { depth: .02, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1 }).rotateX(-Math.PI / 2), .5), f.clone().multiply(new M4().makeTranslation(0, up > 0 ? .02 : -.04, 0)), i % 4 === 1 ? of(SATIN, 0x5c6876) : plate); } } } }
  // ---- the irises between the levels
  hatches() {
    const edge = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb060').multiplyScalar(1.3) }), blade = this.metal('#66717e', .34); this.blades = []; this.irisRim = edge;
    for (const h of HATCHES) {
      for (const y of [.155, -.155]) { const t = new THREE.Mesh(new THREE.TorusGeometry(h.r + .06, .035, 6, 56).rotateX(Math.PI / 2), edge); t.position.set(h.p.x, h.p.y + y, h.p.z); this.group.add(t); }
      const N = 8, W = new THREE.Shape(); W.moveTo(0, 0); for (let i = 0; i <= 6; i++) { const a = (i / 6 - .5) * Math.PI * 2 / N; W.lineTo(Math.sin(a) * h.r * 1.02, Math.cos(a) * h.r * 1.02); } W.closePath(); const wg = new THREE.ExtrudeGeometry(W, { depth: .1, bevelEnabled: true, bevelSize: .008, bevelThickness: .02, bevelSegments: 1 }).rotateX(-Math.PI / 2).translate(0, -.05, 0);
      for (let i = 0; i < N; i++) { const b = new THREE.Mesh(wg, blade), a = i / N * Math.PI * 2; b.rotation.y = a; b.userData = { p: h.p, a, r: h.r }; this.group.add(b); this.blades.push(b); } }
    this.setIris(1, true);
  }
  setIris(v, now) { const k = now ? v : THREE.MathUtils.clamp(this.iris + Math.sign(v - this.iris) * Math.min(Math.abs(v - this.iris), .03), 0, 1); if (k === this.lastIris) return; this.iris = this.lastIris = k; for (const b of this.blades) { const { p, a, r } = b.userData, o = k * r * .985; b.position.set(p.x - Math.sin(a) * o, p.y, p.z - Math.cos(a) * o); b.scale.setScalar(1 - .35 * k); } this.irisRim.color.set(k > .5 ? '#7fe0ff' : '#ffb060').multiplyScalar(1.3); }
  // ---- the lift tube, the car and the pads one calls it to
  transit() {
    const h = LIFT_AXIS.top - SPINE.y0, glass = this.liftGlass = nanoGlass(30, 30 / (2 * Math.PI * LIFT_AXIS.r), true); glass.uniforms.uLen.value = h;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(LIFT_AXIS.r, LIFT_AXIS.r, h, 40, 1, true).translate(LIFT_AXIS.x, SPINE.y0 + h / 2, LIFT_AXIS.z), glass); t.renderOrder = 2; this.group.add(t);
    const car = this.car = new THREE.Group(), steel = this.metal('#8d9aab', .3), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color('#8fe0ff').multiplyScalar(1.4) }); this.group.add(car);
    for (const y of [-1.08, 1.12]) { const d = new THREE.Mesh(new THREE.CylinderGeometry(.96, .96, .08, 40), steel); d.position.y = y; car.add(d); const r = new THREE.Mesh(new THREE.TorusGeometry(.95, .028, 8, 48).rotateX(Math.PI / 2), glow); r.position.y = y + (y < 0 ? .05 : -.05); car.add(r); }
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .5, p = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 2.2, 8), steel); p.position.set(Math.sin(a) * .94, 0, Math.cos(a) * .94); car.add(p); }
    const cg = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 vN,vV;varying float vY;void main(){vY=position.y;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 vN,vV;varying float vY;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(.6,.88,1.,.03+.55*f*f*f+.25*smoothstep(.75,1.1,abs(vY)));}' }); const c = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, 2.2, 40, 1, true), cg); c.renderOrder = 2; car.add(c); car.visible = false;
    const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(.86, .03, 6, 48).rotateX(Math.PI / 2), glow, STOPS.length); STOPS.forEach((id, i) => rings.setMatrixAt(i, new M4().setPosition(NODES[id].p.x, NODES[id].p.y - 1.03, NODES[id].p.z))); rings.computeBoundingSphere(); this.group.add(rings);
    const inner = new THREE.InstancedMesh(new THREE.RingGeometry(.62, .7, 6).rotateX(-Math.PI / 2), glow, STOPS.length); STOPS.forEach((id, i) => inner.setMatrixAt(i, new M4().setPosition(NODES[id].p.x, NODES[id].p.y - 1.025, NODES[id].p.z))); inner.computeBoundingSphere(); this.group.add(inner);
  }
  // ---- the pilot's capsule on its gimbal, and its live panel
  seat() {
    const cap = this.capsule = new THREE.Group(), cm = c => this.metal(c, .35, .6); cap.position.copy(CAPS); this.group.add(cap);
    this.gimA = new THREE.Mesh(new THREE.TorusGeometry(1.45, .07, 10, 64), cm('#b8743c')); this.gimB = new THREE.Mesh(new THREE.TorusGeometry(1.32, .06, 10, 64), cm('#9aa0aa')); cap.add(this.gimA); this.gimA.add(this.gimB);
    this.podQ ||= new THREE.Quaternion(); this.pod = new THREE.Group(); cap.add(this.pod); const seat = cm('#5a3a2c'); for (const [x, y, z, w, h, l] of [[0, -.55, 0, .7, .14, .7], [0, -.26, .38, .68, .58, .12], [0, .09, .38, .41, .15, .12], [.42, -.3, 0, .1, .1, .6], [-.42, -.3, 0, .1, .1, .6]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), seat); b.position.set(x, y, z); this.pod.add(b); }
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.12, .9, .04), cm('#ffb04a')); st.position.set(s * .21, -.18, .31); st.rotation.z = s * .25; this.pod.add(st); }
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(.9, .4), new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, .5, .8) })); this.panel.position.set(0, .05, -.75); this.panel.rotation.x = -.5; this.pod.add(this.panel);
    this.cv = document.createElement('canvas'); this.cv.width = 768; this.cv.height = 256; this.tx = new THREE.CanvasTexture(this.cv); const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.1), new THREE.MeshBasicMaterial({ map: this.tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); scr.position.set(0, CAPS.y - 1.1, -5.6); scr.rotation.x = -.25; this.group.add(scr); this.text(['', '', '', '', '']);
  }
  text(lines) { const c = this.cv?.getContext('2d'); if (!c) return; c.clearRect(0, 0, 768, 256); c.strokeStyle = '#6fb4ff66'; c.strokeRect(2, 2, 764, 252); c.fillStyle = '#bfe0ff'; c.font = '44px Italiana,serif'; c.fillText(lines[0], 24, 56); c.font = '22px "Inter Variable",system-ui,sans-serif'; lines.slice(1).forEach((l, i) => c.fillText(l, 24, 104 + i * 36)); this.tx.needsUpdate = true; }
  // eye: the camera, ship metres. ctx: what the rooms' things may use.
  update(dt, ctx) {
    const t = clock.value, eye = this.u.uEye.value; this.ctx = ctx;
    const here = roomAt(eye)?.id; if (here !== this.here) { this.here = here; this.sight = inSight(here); }
    for (const k of Object.values(this.kits)) { const d = k.ball ? Math.max(0, eye.distanceTo(k.ball.center) - k.ball.radius) : 1e9; const on = ctx.outside ? k.id === 'dock' || !!this.seen?.has(k.id) : d < 75 && (d < 3 || !this.sight || this.sight.has(k.id)); k.group.visible = on; const near = on && !ctx.outside && (k.id === here || awayFrom(k.id, eye) < 4); if (k.fine?.length && near !== k.near) { k.near = near; for (const m of k.fine) m.visible = near; for (const m of k.few) m.visible = !near; } if (on && d < 22) for (const f of k.ticks) f(dt, t, ctx); }
    this.lastHeavy = ctx.heavy; this.setIris(ctx.heavy ? 0 : 1); this.loose.step(dt, ctx, t);
    // The capsule turns with whoever sits in it, and rests when empty.
    if (ctx.q) this.podQ.copy(ctx.q); this.pod.quaternion.copy(this.podQ); const e = new THREE.Euler().setFromQuaternion(this.podQ, 'YXZ'); this.gimA.rotation.set(0, e.y, 0); this.gimB.rotation.set(e.x, 0, 0);
  }
  // From outside: show only the rooms behind the windows near the eye. True if
  // there are any. eye: null when the ship is far off.
  peek(eye, dt, keep) {
    if (!eye) { this.seen = null; return false; }
    if (!this.seen || (this.look = (this.look || 0) - dt) <= 0) { this.look = .12; this.seen = throughWindows(eye); }
    this.u.uEye.value.copy(eye); if (!keep) for (const k of Object.values(this.kits)) k.group.visible = this.seen.has(k.id);
    return this.seen.size > 0;
  }
  // The thing to use within reach of a person, the nearest first.
  reach(p) { let best = null, d = 1e9; for (const s of this.spots) { const q = s.p.distanceTo(p); if (q < s.r + .4 && q < d) { d = q; best = s; } } return best; }
}
