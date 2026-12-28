import {lamps,HEADLIGHTS} from './headlights.js';
import {Ruins} from './landscape-damage.js';
import {formation,spray} from './formations.js';
import { instanceSurface, pushSurface } from './contact.js';
// Things on the ground: sculpted rocks, grass, plants, crystals and giant landmarks, all generated per world.
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, rng, clock } from './glsl.js';
import { detailU } from './detail.js';
import { FAR } from './core.js';
import { shU, SHGLSL } from './shadow.js';
import { groundMaps, GROUND } from './ground-maps.js';
import { faceDir, dirFace, hash01, noise } from './height.js';
const Y = V(0, 1, 0), col = v => new THREE.Color(v.x, v.y, v.z);
// ---------- geometry
function rock(seed, d, style) {
  const g = new THREE.IcosahedronGeometry(1, d);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-4), p = m.attributes.position, v = V();
  const r = rng(seed), angular = style === 1, spire = style === 2;
  const cuts = [];
  let angle = 0;
  for (let i = 0; i < (angular ? 11 : 6); i++) {
    // Stagger the strikes around the rock, with one sloping cap.
    angle += i ? r.range(1.9, 2.9) : r.range(0, 2 * Math.PI);
    const y = i === 0 ? r.range(.82, .99) : r.range(-.35, angular ? .58 : .74);
    const side = Math.sqrt(1 - y * y);
    const normal = V(side * Math.cos(angle), y, side * Math.sin(angle));
    cuts.push({ normal, offset: angular ? r.range(.7, .98) : r.range(.78, 1.04) });
  }
  const sx = r.range(.75, 1.35), sy = spire ? r.range(1.2, 2.2) : r.range(.5, .95);
  const spacing = !angular && r() < .45 ? r.range(.4, .55) : 0;
  const phase = r(), dip = r.range(-.08, .08);
  const crack = r() < .32 ? r.dir() : null;
  const split = r.range(-.4, .4);
  const smoothMin = (a, b, width) => {
    const overlap = Math.max(0, width - Math.abs(a - b));
    return Math.min(a, b) - .25 * overlap * overlap / width;
  };
  const n = (f, k) => noise(v.x * f, v.y * f, v.z * f, seed + k);
  for (let i = 0; i < p.count; i++) {
    // Spend more of the existing vertices above ground.
    v.fromBufferAttribute(p, i);
    v.y += .34;
    v.normalize();
    const crown = Math.max(0, v.y) ** 2;
    const relief = 1 - .65 * crown;
    const bevel = angular ? .05 + .1 * crown : .13 + .18 * crown;
    const mass = n(1.45, 1);
    let h = (angular ? 1.19 : 1.07) + .22 * mass;
    if (spire) h -= .25 * v.y;

    // Intersect each radial ray with the planes. The two nearest hits
    // locate exposed edges, even where one cut hides part of another.
    let first = h, second = Infinity;
    for (const { normal, offset } of cuts) {
      const facing = v.dot(normal);
      if (facing <= 0) continue;
      const hit = offset / facing;
      second = Math.min(second, Math.max(first, hit));
      first = Math.min(first, hit);
      h = smoothMin(h, hit, bevel);
    }

    if (spacing) {
      // Hard beds project over recessed seams. Sample height after cutting.
      const layer = h * (v.y + dip * v.x) / spacing + phase + .065 * mass;
      const t = layer - Math.floor(layer);
      const ledge = t - THREE.MathUtils.smoothstep(t, .36, .69);
      h += .3 * ledge * (1 - v.y * v.y);
    }
    const grain = n(2.8, 2);
    h += relief * ((angular ? .028 : .095) * grain + .045 * mass);
    const edge = second - first;
    if (edge < .25) {
      // Shallow shell-shaped scoops, deepest on the fracture rim.
      const chip = 1 - (edge / .25) ** 2 - ((n(2.6, 3) - .53) / .43) ** 2;
      h -= .11 * relief * Math.max(0, chip);
    }
    if (crack) {
      const seam = v.dot(crack) - split + .1 * grain;
      const groove = Math.max(0, 1 - Math.abs(seam) / .18);
      h -= .22 * groove * THREE.MathUtils.smoothstep(v.y + mass, -.3, .42);
    }
    if (d > 5) h += relief * (.048 * n(5.5, 4) + .022 * n(11, 5));

    // Clip along the ray to keep the buried foot flat without folding faces.
    if (v.y < 0) h = smoothMin(h, -.46 / v.y, .14);
    p.setXYZ(i, v.x * h * sx, v.y * h * sy, v.z * h);
  }
  m.computeVertexNormals();
  return m;
}
const tinted = (g, c) => { g = g.index ? g : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const merge = L => mergeGeometries(L, false);
let LOW = false; // build the far version of a plant
const low = (seed, f) => { LOW = true; const g = f(rng(seed)); LOW = false; return g; };
function tube(pts, r0, r1, seg = 10, rad = 7) { if (LOW) { seg = Math.max(2, seg / 3 | 0); rad = Math.min(4, rad); } const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, rad, false), p = g.attributes.position, n = g.attributes.normal, w = rad + 1; for (let i = 0; i <= seg; i++) { const t = i / seg, r = r0 + (r1 - r0) * t, q = c.getPointAt(t); for (let j = 0; j < w; j++) { const k = i * w + j; p.setXYZ(k, q.x + n.getX(k) * r, q.y + n.getY(k) * r, q.z + n.getZ(k) * r); } } return g; }
function blob(r, R, seed, sq = .8, d = 3) { if (LOW) d = 1; let g = new THREE.IcosahedronGeometry(1, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const h = R * (1 + .28 * noise(v.x * 2.3 + seed, v.y * 2.3, v.z * 2.3, 3) + .16 * noise(v.x * 6 + seed, v.y * 6, v.z * 6, 4)); p.setXYZ(i, v.x * h, v.y * h * sq, v.z * h); } g.computeVertexNormals(); return g; }
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s))); return g; };
function tree(r, bark, leaf, o) { const L = [], tips = []; const grow = (p, d, len, rad, lv) => { const bend = V(r.gauss(), 0, r.gauss()).multiplyScalar(.12 * len), mid = p.clone().addScaledVector(d, len * .5).add(bend), end = p.clone().addScaledVector(d, len); L.push(tinted(tube([p, mid, end], rad, rad * .62, 5, lv ? 5 : 8), bark)); if (lv >= o.lv) { tips.push(end); return; } const n = lv === 0 ? o.n + 1 : o.n, a0 = r() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283 + r.gauss() * .3, q = d.clone().multiplyScalar(1 - o.spread).add(V(Math.cos(a), o.up, Math.sin(a)).multiplyScalar(o.spread)).normalize(); grow(end.clone(), q, len * r.range(.6, .82), rad * .6, lv + 1); } }; grow(V(0, -.1, 0), V(r.gauss() * .06, 1, r.gauss() * .06).normalize(), o.trunk, o.rad, 0);
  for (const t of tips) { const c = leaf.clone().offsetHSL(r.gauss() * .02, 0, r.gauss() * .04); if (o.leaf === 'blob') L.push(tinted(at(blob(r, r.range(.32, .6), r() * 99, r.range(.5, .9), 2), t.x, t.y, t.z), c)); else if (o.leaf === 'fan') for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28 + r(); L.push(tinted(leafGeo(t, V(Math.cos(a), .25, Math.sin(a)), r.range(.5, .9), .13), c)); } else if (o.leaf === 'orb') L.push(tinted(at(new THREE.SphereGeometry(r.range(.14, .3), LOW ? 5 : 12, LOW ? 4 : 9), t.x, t.y, t.z), c)); else L.push(tinted(tube([t, t.clone().add(V(r.gauss() * .2, -.4, r.gauss() * .2)), t.clone().add(V(r.gauss() * .3, -1, r.gauss() * .3))], .05, .015, 5, 5), c)); } return merge(L); }
function leafGeo(p, d, len, w) { d = d.clone().normalize(); const LN = LOW ? 2 : 5, side = V().crossVectors(d, Y).normalize(), P = [], N = [], I = []; for (let i = 0; i <= LN; i++) { const t = i / LN, q = p.clone().addScaledVector(d, len * t).addScaledVector(Y, -len * .45 * t * t), ww = w * Math.sin(Math.PI * Math.pow(t, .7) + .02) * 2; for (const s of [-1, 0, 1]) { const v = q.clone().addScaledVector(side, s * ww * .5).addScaledVector(Y, s ? .25 * ww * .3 : 0); P.push(v.x, v.y, v.z); N.push(0, 1, 0); } if (i < LN) { const b = i * 3; for (const k of [0, 1]) I.push(b + k, b + k + 1, b + k + 3, b + k + 1, b + k + 4, b + k + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; }
function mushroom(r, stem, cap) { const h = r.range(.9, 1.8), w = r.range(.45, 1), L = [], k = r.range(.25, .7); L.push(tinted(tube([V(0, -.1, 0), V(r.gauss() * .08, h * .5, r.gauss() * .08), V(0, h, 0)], .16 * w + .05, .1 * w + .03, 8, 10), stem)); const pr = []; for (let i = 0; i <= 14; i++) { const t = i / 14; pr.push(new THREE.Vector2(Math.sin(t * 1.62) * w, h + Math.cos(t * 1.57) * k * w + .04 * Math.sin(t * 9))); } for (let i = 1; i <= 5; i++) { const t = i / 5; pr.push(new THREE.Vector2(w * (1 - t) + .02, h - .03 + .1 * t * k)); } const g = new THREE.LatheGeometry(pr, LOW ? 9 : 28), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .035 * Math.sin(a * 7) + .02 * Math.sin(a * 13); p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f); } g.computeVertexNormals(); L.push(tinted(g, cap)); for (let i = 0; i < 7; i++) { const a = r() * 6.28, t = r.range(.2, .8), x = Math.sin(t * 1.5) * w; L.push(tinted(at(new THREE.SphereGeometry(.06 * w, LOW ? 4 : 8, LOW ? 3 : 6), Math.cos(a) * x, h + Math.cos(t * 1.5) * k * w + .01, Math.sin(a) * x), stem.clone().offsetHSL(0, 0, .25))); } return merge(L); }
function coral(r, c) { const L = []; const g = (p, d, len, rad, lv) => { const e = p.clone().addScaledVector(d, len); L.push(tinted(tube([p, p.clone().addScaledVector(d, len * .5).add(V(r.gauss(), 0, r.gauss()).multiplyScalar(.08)), e], rad, rad * .8, 5, 7), c.clone().offsetHSL(lv * .015, 0, lv * .04))); L.push(tinted(at(new THREE.SphereGeometry(rad * .82, LOW ? 4 : 8, LOW ? 3 : 6), e.x, e.y, e.z), c.clone().offsetHSL(lv * .015, 0, lv * .05))); if (lv < 3) for (let i = 0; i < 2 + (r() * 1.6 | 0); i++) g(e.clone(), d.clone().add(V(r.gauss() * .6, r() * .5, r.gauss() * .6)).normalize(), len * .75, rad * .75, lv + 1); }; for (let i = 0; i < 2; i++) g(V(r.gauss() * .2, -.1, r.gauss() * .2), V(r.gauss() * .4, 1, r.gauss() * .4).normalize(), .6, .13, 0); return merge(L); }
function tentacles(r, c, tip) { const L = [], n = 6 + (r() * 6 | 0); for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), l = r.range(1, 2.4), o = V(Math.cos(a), 0, Math.sin(a)); const pts = [o.clone().multiplyScalar(.12).add(V(0, -.1, 0)), o.clone().multiplyScalar(.5).add(V(0, l * .5, 0)), o.clone().multiplyScalar(.7).add(V(r.gauss() * .2, l * .85, r.gauss() * .2)), o.clone().multiplyScalar(r.range(.2, 1.1)).add(V(r.gauss() * .3, l, r.gauss() * .3))]; L.push(tinted(tube(pts, .11, .03, 12, 7), c)); L.push(tinted(at(new THREE.SphereGeometry(.075, LOW ? 4 : 9, LOW ? 3 : 7), pts[3].x, pts[3].y, pts[3].z), tip)); } return merge(L); }
function pod(r, c, tip) { const h = r.range(1.2, 2.6), L = []; const top = V(r.gauss() * .2, h, r.gauss() * .2); L.push(tinted(tube([V(0, -.1, 0), V(r.gauss() * .3, h * .5, r.gauss() * .3), top], .07, .04, 8, 6), c)); L.push(tinted(at(blob(r, .5, r() * 9, 1.15, 3), top.x, top.y + .4, top.z), tip)); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; L.push(tinted(leafGeo(V(0, .05, 0), V(Math.cos(a), .9, Math.sin(a)), .9, .16), c)); } return merge(L); }
function cactus(r, c) { const L = []; const arm = (x, y, z, h, w) => { const pr = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pr.push(new THREE.Vector2(w * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - .8) / .2, 2))) * (.8 + .2 * Math.sin(t * 3)), h * t)); } const g = new THREE.LatheGeometry(pr, LOW ? 9 : 36), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .13 * Math.abs(Math.sin(a * 6)); p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f); } g.computeVertexNormals(); L.push(tinted(at(g, x, y, z), c)); }; arm(0, -.1, 0, r.range(1.4, 2.6), .27); for (let i = 0; i < 3; i++) { const a = r() * 6.28, y = r.range(.4, 1), o = V(Math.cos(a) * .5, y + .15, Math.sin(a) * .5); L.push(tinted(tube([V(0, y, 0), V(Math.cos(a) * .35, y, Math.sin(a) * .35), o], .14, .15, 6, 10), c)); arm(o.x, o.y - .06, o.z, r.range(.4, .9), .16); } return merge(L); }
// Helical rosettes with a spiral of luminous pollen sacs.
function lantern(seed,leaf,tip) {
  const r=rng(seed), parts=[];
  const point=t=>V(.16*Math.sin(4*t),t,.13*Math.sin(7*t));
  parts.push(tinted(tube([point(-.19),point(.3),point(.73),point(1.16)],.069,.023,12,6),leaf));
  for(let i=0;i<13;i++) {
    const a=2.4*i, t=.08+.08*i, root=point(t);
    const reach=V(Math.sin(a),.69+t,Math.cos(a));
    const color=leaf.clone().lerp(tip,t*.72);
    parts.push(tinted(leafGeo(root,reach,r.range(.53,.86)*(1.3-.67*t),.11),color));
    if(i>5) {
      const p=root.addScaledVector(reach,.105);
      parts.push(tinted(new THREE.IcosahedronGeometry(.048,0).scale(1,1.9,1).translate(p.x,p.y,p.z),
        tip.clone().multiplyScalar(2.4)));
    }
  }
  return merge(parts);
}
function fern(r, c) { const L = [], n = 9; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r.gauss() * .2; L.push(tinted(leafGeo(V(0, .02, 0), V(Math.cos(a), r.range(.6, 1.3), Math.sin(a)), r.range(.8, 1.4), .12), c.clone().offsetHSL(r.gauss() * .015, 0, r.gauss() * .04))); } return merge(L); }
function crystal(r, c) { const L = [], n = 5 + (r() * 8 | 0); for (let i = 0; i < n; i++) { const h = r.range(.5, 2.2) * (i ? .7 : 1.3), w = r.range(.1, .26) * (i ? 1 : 1.3), s = new THREE.CylinderGeometry(w, w * .9, h, 6, 1), t = new THREE.ConeGeometry(w, w * r.range(1, 2.4), 6, 1); s.translate(0, h / 2, 0); t.translate(0, h + t.parameters.height / 2, 0); const a = r() * 6.28, ti = i ? r.range(.1, .75) : .05, m = [Math.sin(a) * ti, r() * 3, Math.cos(a) * ti]; for (const g of [s, t]) { const q = at(g, Math.cos(a) * .12 * (i ? 1 : 0), -.15, Math.sin(a) * .12 * (i ? 1 : 0), ...m); const e = tinted(q, c.clone().offsetHSL(r.gauss() * .02, 0, r.gauss() * .06)); e.computeVertexNormals(); L.push(e); } } return merge(L); }
function spiral(r, c, tip) { const pr = [], H = r.range(1.6, 2.6); for (let i = 0; i <= 40; i++) { const t = i / 40; pr.push(new THREE.Vector2((.42 * (1 - t) + .05) * (1 + .25 * Math.sin(t * 40)), t * H)); } const g = new THREE.LatheGeometry(pr, LOW ? 8 : 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + .16 * Math.sin(a * 3 + y * 5); p.setXYZ(i, p.getX(i) * f, y - .1, p.getZ(i) * f); } g.computeVertexNormals(); return merge([tinted(g, c), tinted(at(new THREE.SphereGeometry(.1, 12, 9), 0, H, 0), tip)]); }
function arch(seed) { const r = rng(seed), n = 26, pts = []; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push(V(Math.cos(a) * 1.1, Math.sin(a) * r.range(.95, 1.05) * 1.15 - .12, .12 * Math.sin(a * 2 + seed))); } const g = tube(pts, .34, .28, 40, 18); g.deleteAttribute('uv'); const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = .14 * noise(v.x * 3 + seed, v.y * 3, v.z * 3, 1) + .07 * noise(v.x * 8, v.y * 8, v.z * 8 + seed, 2) + .03 * noise(v.x * 19, v.y * 19, v.z * 19, 3), q = V(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); v.addScaledVector(q, k); p.setXYZ(i, v.x, v.y, v.z); } const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m; }
function pillar(seed) { const r = rng(seed), pr = [], w = r.range(.3, .5); for (let i = 0; i <= 46; i++) { const t = i / 46; pr.push(new THREE.Vector2(Math.max(.001, w * (1 - .35 * t) * (1 + .35 * noise(t * 5, seed, 0, 1) + .12 * Math.sign(Math.sin(t * 38)) * .5) * (t > .97 ? (1 - t) / .03 : 1) + (t > .72 && t < .95 ? .12 : 0)), t * 3 - .2)); } const g = new THREE.LatheGeometry(pr, 40), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + .22 * noise(x * 3, y * 1.2 + seed, z * 3, 2) + .08 * noise(x * 9, y * 5, z * 9, 3); p.setXYZ(i, x * f, y, z * f); } g.deleteAttribute('uv'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m; }
function columns(seed) { const r = rng(seed), L = []; for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .9, h = (1.3 - d) * r.range(.5, 1.5); const g = new THREE.CylinderGeometry(.15, .16, h, 6, 1); at(g, Math.cos(a) * d, h / 2 - .2, Math.sin(a) * d, 0, r(), 0); g.deleteAttribute('uv'); const q = g.toNonIndexed(); q.computeVertexNormals(); L.push(q); } return merge(L); }
function tuft() { const P = [], N = [], I = [], C = [], r = rng(5); for (let k = 0; k < 7; k++) { const a = r() * 6.28, o = V(Math.cos(r() * 6) * .12, 0, Math.sin(r() * 6) * .12), d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), h = r.range(.5, 1), b = P.length / 3; for (let i = 0; i <= 3; i++) { const t = i / 3, w = .028 * (1 - t), q = o.clone().addScaledVector(d, .35 * h * t * t); for (const e of [-1, 1]) { P.push(q.x + s.x * w * e, h * t, q.z + s.z * w * e); N.push(d.x * .3, .95, d.z * .3); C.push(.45 + .55 * t, .45 + .55 * t, .45 + .55 * t); } if (i < 3) I.push(b + i * 2, b + i * 2 + 1, b + i * 2 + 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; }
// ---------- material: standard lighting plus procedural surface, wind and haze
// Sweep nested ribs around an open passage. Keep the centreline samples
// for collision so the player can pass between, under and over the ribs.
function gallery(P, stone, mineral) {
  const parts = [], segments = [], r = rng(P.seed + 712);
  const family = P.province, count = [0, 3, 5, 4, 3][family];
  const lean = r.range(-.32, .32);
  for (let i = 0; i < count; i++) {
    const k = i - (count - 1) / 2, z = k * .54;
    const width = .77 - .075*Math.abs(k), height = 1.65 - .28*Math.abs(k);
    const points = [];
    for (let j = 0; j <= 16; j++) {
      const a = Math.PI*j/16, t = Math.sin(a);
      const y = height * (family === 2 ? 1-Math.abs(Math.cos(a)) : t);
      const flare = family === 3 ? 1-.34*Math.sin(6*a)**2 : 1;
      const x = width*Math.cos(a)*flare + lean*y + (family === 4 ? k*.22*y : 0);
      points.push(V(x, y, z + .15*Math.sin(2*a+k)*t));
    }
    for (const sign of [-1,1]) {
      const root = V(width*sign, -.72, z);
      if (sign > 0) points.unshift(root);
      else points.push(root);
    }
    const radius = .105 + r()*.04;
    const spine = tube(points, radius, radius, 36, 8);
    parts.push(tinted(spine, stone.clone().lerp(mineral, .08+i*.035)));
    for (let j = 1; j < points.length; j++) segments.push([points[j-1], points[j], radius]);
    const inner = points.map(p => p.clone().add(V(0,-radius*.88,0)));
    parts.push(tinted(tube(inner, .026, .026, 32, 5), mineral.clone().multiplyScalar(3)));
    for (const j of [6,9,12]) {
      const p = points[j], length = r.range(.15,.43);
      parts.push(tinted(new THREE.ConeGeometry(.075,length,5)
        .translate(p.x,p.y+length*.46,p.z), mineral.clone().multiplyScalar(1.6)));
    }
  }
  return { geometry: merge(parts), segments };
}
// Same triplanar rock maps as the terrain close up (2 m and 60 cm), in the
// rock's own space so the detail sticks to it.
const ROCKTEX = `vec3 rG=vec3(0);{float dd=length(vWq),rf=smoothstep(320.,10.,dd),r1=smoothstep(90.,8.,dd),r2=smoothstep(30.,3.,dd);
 if(rf>0.){vec3 w=pow(abs(vON),vec3(4.));w/=w.x+w.y+w.z;vec3 dx=dFdx(vQ),dy=dFdy(vQ),g1=vec3(0),g2=vec3(0),g3=vec3(0);
  vec4 t1=vec4(.5,.5,1.,.5),t2=t1;
  if(r1>0.)t1=triT(uGRock,vQ*.5,w,dx*.5,dy*.5,g1,1.);
  if(r2>0.)t2=triT(uGRock,vQ.yzx*1.6,w.yzx,dx.yzx*1.6,dy.yzx*1.6,g2,1.);
  vec4 t3=triT(uGRock,vQ.zxy*.11,w.zxy,dx.zxy*.11,dy.zxy*.11,g3,1.);
  rG=g1*2.6*r1+vec3(g2.z,g2.x,g2.y)*1.6*r2+vec3(g3.y,g3.z,g3.x)*1.4*rf;
  float th=mix(.5,t1.a,r1)*.45+mix(.5,t2.a,r2)*.3+t3.a*.25;
  diffuseColor.rgb*=mix(1.,(.55+.9*th)*mix(1.,mix(1.,t1.b,r1)*mix(1.,t2.b,r2)*t3.b,.6),rf);}}`;
function surf(o, env) {
  const m = new THREE.MeshStandardMaterial({ color: o.color || '#fff', roughness: o.rough ?? .9, metalness: o.metal || 0, vertexColors: !!o.vc, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: .25, emissive: o.em || '#000', emissiveIntensity: o.ei ?? 1, flatShading: !!o.flat });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, detailU, shU, lamps, { uTm: clock, uHz: env.haze, uHzK: env.hazeK, uC2: { value: o.c2 || new THREE.Color('#fff') }, uFq: { value: o.fq || .5 } }, o.rock ? groundMaps() : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ,vWq,vON;varying mat3 vRot;uniform float uTm;').replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat sc=1.;vec3 ip=vec3(0);\n#ifdef USE_INSTANCING\nsc=length(instanceMatrix[0].xyz);ip=instanceMatrix[3].xyz;\n#endif\n${o.wind ? `float wk=max(position.y,0.);wk*=wk*${o.wind};transformed.x+=sin(uTm*1.7+ip.x*.3+ip.z*.2)*wk;transformed.z+=cos(uTm*1.3+ip.z*.35)*wk;` : ''}\nvQ=position*sc+fract(ip*.013)*40.;vON=normal;\n#ifdef USE_INSTANCING\nvRot=mat3(modelViewMatrix)*mat3(instanceMatrix)/sc;\n#else\nvRot=mat3(modelViewMatrix);\n#endif\n`).replace('#include <project_vertex>', '#include <project_vertex>\nvWq=mvPosition.xyz;');
    s.vertexShader = s.vertexShader.replace('#include <logdepthbuf_vertex>', `gl_Position.z=(2.*log2(max(1.+gl_Position.w,1e-6))*${(1 / Math.log2(FAR + 1)).toPrecision(9)}-1.)*gl_Position.w;`).replace('#include <logdepthbuf_pars_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <logdepthbuf_fragment>', '').replace('#include <logdepthbuf_pars_fragment>', '').replace('#include <common>', '#include <common>\nprecision highp sampler3D;varying vec3 vQ,vWq,vON;varying mat3 vRot;' + SHGLSL + HEADLIGHTS + (o.rock ? GROUND : '') + 'uniform sampler3D uDA,uDB;uniform vec3 uHz,uC2;uniform float uHzK,uFq;')
      .replace('#include <color_fragment>', o.tex === false ? '#include <color_fragment>' : `#include <color_fragment>\nvec4 ta=texture(uDA,vQ*uFq),tb=texture(uDA,vQ*uFq*5.);float ck=smoothstep(.09,0.,ta.b);diffuseColor.rgb*=.62+.55*ta.r+(tb.a-.5)*.5;${o.rock ? 'diffuseColor.rgb=mix(diffuseColor.rgb,uC2,smoothstep(.45,.75,ta.g+(tb.r-.5)*.4)*.6);diffuseColor.rgb*=1.-.45*ck;'+ROCKTEX : 'diffuseColor.rgb*=.9+.25*tb.g;'}`)
      .replace('#include <emissivemap_fragment>', o.inlay ?
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*smoothstep(.72,1.45,max(vColor.r,max(vColor.g,vColor.b)));' :
        '#include <emissivemap_fragment>')
      .replace('#include <normal_fragment_maps>', o.tex === false ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>\n{vec3 gq=(texture(uDB,vQ*uFq).rgb-.5)*${o.rock ? '1.3' : '.6'}+(texture(uDB,vQ*uFq*4.).rgb-.5)*${o.rock ? '.9' : '.5'};gq=mat3(viewMatrix)*gq;${o.rock?'gq+=vRot*rG;':''}gq-=normal*dot(gq,normal);normal=normalize(normal-gq*1.1);}`)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nfloat sunS=sunShadow((vec4(vWq,0.)*viewMatrix).xyz,(vec4(normal,0.)*viewMatrix).xyz);reflectedLight.directDiffuse*=sunS;reflectedLight.directSpecular*=sunS;\nreflectedLight.directDiffuse+=diffuseColor.rgb*headlight((vec4(vWq,0.)*viewMatrix).xyz,(vec4(normal,0.)*viewMatrix).xyz);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat hz=1.-exp(-length(vWq)*uHzK);gl_FragColor.rgb=mix(gl_FragColor.rgb,uHz,hz);'); };
  m.customProgramCacheKey = () => JSON.stringify([o.rock, o.wind, o.tex, o.flat, o.vc, o.inlay]); return m;
}
export { rock, surf };
export class Props {
  constructor() { this.group = new THREE.Group(); this.group.visible = false; this.sets = []; this.env = { haze: { value: new THREE.Color() }, hazeK: { value: 0 } }; }
  clear() {
    this.ruins?.dispose();this.ruins=null;
    if(this.plumes) {
      this.group.remove(this.plumes);
      this.plumes.geometry.dispose();
      this.plumes.material.dispose();
      this.plumes=null;
    }
    for (const s of this.sets) { this.group.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); s.m.dispose(); } this.sets = []; }
  setup(body) {
    this.clear(); this.base = null; this.body = body; this.keys = {}; if (!body) return; const s = body.P.seed | 0, r = rng(s + 11), P = body.pal, air = !!body.atm;
    const add = (geo, matO, o) => { const m = new THREE.InstancedMesh(geo, surf(matO, this.env), o.max || 500); m.frustumCulled = false; if (o.g !== 2) m.layers.enable(o.far ? 3 : 1); m.count = 0; this.group.add(m); this.sets.push({ m, n: 0, id: this.sets.length, ...o }); };
    const RC = col(body.S[0]).lerp(col(P[3]), .5), G2 = col(body.B[5]);
    this.ruins=new Ruins(this,rock(s+231,4,0),new THREE.MeshStandardMaterial({color:RC.clone().multiplyScalar(.62),roughness:.98}));
    if (body.mineral) {
      const ore=col(body.mineral);
      const basalt=RC.clone().lerp(new THREE.Color('#21212a'),body.lava?.8:.25);
      const stone={vc:1,rough:.92,ds:1,fq:.21,rock:1,c2:RC.clone().multiplyScalar(.85)};
      for(let k=0;k<2;k++) add(formation(s+126+k,'stack',k?RC:basalt,ore),stone,{
        g:1,cell:k?42:81,rad:6,p:k?.29:.21,s:k?[1.6,8]:[7,24],pow:1.55,
        tilt:.24,seedK:192+k,max:64,surface:true,hit:[.42,1.3]
      });
      add(formation(s+128,'tube',basalt,ore),stone,{
        name:body.lava?'Lava tube':'Stone tunnel',tunnel:true,g:1,cell:136,rad:5,p:.48,
        s:[9,17],pow:1,tilt:.001,seedK:194,max:48,surface:true
      });
      if(body.lava) add(arch(s+19),{color:basalt,rock:1,rough:.82,c2:RC,fq:.12},
        {g:1,cell:110,rad:5,p:.27,s:[8,34],pow:1.4,tilt:.29,sink:.13,seedK:196,surface:true,legs:true,max:42});
      if(body.P.vents) {
        this.plumes=spray(body.lava,52);
        this.group.add(this.plumes);
        add(formation(s+129,'vent',basalt,body.lava?new THREE.Color(1,.17,.015):new THREE.Color(.25,.68,.88)),
          {...stone,inlay:true},{name:body.lava?'Erupting vent':'Geyser',vent:true,g:1,cell:96,rad:5,p:.33,
          s:body.lava?[5,18]:[1.2,4.4],pow:1.5,tilt:.001,seedK:195,max:52,surface:true});
      }
      const {geometry, segments} = gallery(body.P, RC, col(body.mineral));
      const size = Math.min(28, body.R*.044);
      add(geometry, {vc:1, inlay:true, rough:.37, metal:.32, fq:.12}, {
        name: ['', 'Ember vault', 'Prism gallery', 'Bloom vault', 'Sail gallery'][body.P.province],
        segments, g:1, cell:size*6, rad:5, p:.27, s:[size*.48,size], pow:1,
        seedK:171, max:81
      });
    }
    // small and medium rocks in two levels of detail
    for (let k = 0; k < 3; k++) { const st = k === 1 ? 1 : k === 2 && r() < .5 ? 2 : 0, sp = { g: 0, cell: 8, rad: 14, p: [.5, .22, .12][k] * body.rocky, s: [[.12, 1.6], [.3, 3.4], [.5, 6]][k], pow: [4, 5, 6][k], tilt: .6, sink: .22, slope: 1, surface: true, seedK: k, hit: [.82, st === 2 ? 1.1 : .55] }; const mo = { color: RC.clone().offsetHSL(r.gauss() * .02, 0, r.gauss() * .04), rock: 1, rough: body.M.gloss > .5 ? .45 : .92, metal: body.M.metal * .7, c2: G2, fq: .35 }; add(rock(s + k, 7, st), mo, { ...sp, near: 42, max: 260 }); add(rock(s + k, 3, st), mo, { ...sp, far: 42, max: 520 }); }
    // boulders and landmarks on a coarse grid
    const big = [() => [rock(s + 9, 11, 0), [6, 26]], () => [arch(s), [14, 60]], () => [pillar(s + 3), [10, 48]], () => [columns(s + 4), [9, 34]], () => [rock(s + 7, 11, 2), [10, 40]]], nb = body.landmarks; const pick = [...big].sort(() => r() - .5);
    for (let k = 0; k < nb; k++) { const [g, sz] = pick[k](); add(g, { color: RC.clone().offsetHSL(0, 0, r.gauss() * .05), rock: 1, rough: .9, metal: body.M.metal * .5, c2: G2, fq: .09 }, { g: 1, cell: 130, rad: 9, p: r.range(.06, .2), s: sz, pow: 2.5, tilt: .15, sink: .12, reg: [r.range(-.2, .15), k], max: 120, surface: true, seedK: 20 + k, hit: [[.85, .5], [0, 0], [.45, 2.7], [.8, .9], [.8, 1.1]][big.indexOf(pick[k])], legs: big.indexOf(pick[k]) === 1 }); }
    const glow = body.glow ? col(body.glow) : new THREE.Color('#9ff'); const mx = Math.max(glow.r, glow.g, glow.b, 1); glow.multiplyScalar(1 / mx);
    if (body.crystals) for (let k = 0; k < 2; k++) add(crystal(r, glow.clone().offsetHSL(r.gauss() * .06, 0, r.gauss() * .08)), { vc: 1, rough: .12, metal: .1, em: glow, ei: .28, flat: 1, tex: false }, { g: 0, cell: 11, rad: 11, p: .16, s: [.4, k ? 5 : 2.4], pow: 3.5, tilt: .4, sink: .05, reg: [r.range(-.1, .12), 40 + k], max: 240, surface: true, seedK: 40 + k, hit: [.3, 1.2] });
    if (body.crystals && r() < .55) add(crystal(r, glow), { vc: 1, rough: .1, em: glow, ei: .22, flat: 1, tex: false }, { g: 1, cell: 150, rad: 8, p: .14, s: [8, 42], pow: 2, tilt: .3, sink: .04, reg: [0, 44], max: 90, surface: true, seedK: 44, hit: [.3, 1.3] });
    if (body.plants) {
      const leaf = col(body.plantC), L2 = leaf.clone().offsetHSL(r.range(-.12, .12), .05, r.range(-.03, .08)), bark = new THREE.Color().setHSL(r.range(.02, .13), r.range(.15, .45), r.range(.08, .24)), tip = glow.clone().lerp(leaf.clone().offsetHSL(.5, .2, .15), .5);
      const kinds = [r => tree(r, bark, leaf, { lv: 3, n: 2, spread: .55, up: .5, trunk: 1.2, rad: .13, leaf: 'blob' }), r => tree(r, bark, L2, { lv: 2, n: 3, spread: .75, up: .25, trunk: 1.7, rad: .12, leaf: 'fan' }), r => tree(r, bark.clone().lerp(tip, .3), tip, { lv: 3, n: 2, spread: .6, up: .7, trunk: 1, rad: .09, leaf: 'orb' }), r => tree(r, bark, L2, { lv: 2, n: 3, spread: .8, up: .4, trunk: 1.5, rad: .11, leaf: 'hang' }), r => mushroom(r, L2.clone().offsetHSL(0, -.2, .25), tip), r => coral(r, L2), r => tentacles(r, leaf, tip), r => pod(r, leaf, tip), r => cactus(r, leaf), r => spiral(r, L2, tip), r => fern(r, leaf)];
      const likes = body.type === 'fungal' ? [4, 4, 5, 6, 9, 7] : body.type === 'terran' ? [0, 1, 3, 10, 0, 8] : body.type === 'glow' ? [2, 6, 7, 9, 5] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; const em = body.type === 'glow' || body.type === 'fungal' || body.type === 'exotic';
      for (let k = 0; k < 4; k++) { const q = r.pick(likes), sd = (s + k * 77) | 0, tall = q < 4, mo = { vc: 1, rough: .85, wind: .006, em: em && !tall ? tip : '#000', ei: .08, ds: 1 }, po = { tree:tall, g: 0, cell: tall ? 12 : 8, rad: tall ? 13 : 12, p: r.range(.2, .6), s: tall ? [1.5, r.range(4, 8)] : [.5, r.range(1.5, 4)], pow: 1.8, sink: .03, wet: [.38 + r.range(-.08, .12), 1.1], reg: [r.range(-.2, .1), 60 + k], slope: .45, max: 240, seedK: 60 + k, hit: tall ? [.11, 1.6] : [[4, 8].includes(q) ? .2 : .16, 1.3] }; add(kinds[q](rng(sd)), mo, { ...po, near: 26, max: 70 }); add(low(sd, kinds[q]), mo, { ...po, far: 26 }); }
      add(lantern(s,leaf,tip),{vc:1,wind:.023,ds:1,inlay:true},{
        g:0,cell:5.5,rad:10,p:.43,s:[.34,2.4],pow:1.75,seedK:201,
        slope:.65,reg:[-.15,70],max:170
      });
      add(fern(r, leaf), { vc: 1, wind: .02, ds: 1 }, { g: 0, cell: 6, rad: 9, p: .5, s: [.3, 1.2], pow: 1.6, wet: [.4, 1.1], slope: .4, max: 260, seedK: 70 });
      const gq = r.pick(likes); add(kinds[gq](rng(s + 5)), { vc: 1, rough: .85, wind: .0015, ds: 1, em: em ? tip : '#000', ei: .05 }, { tree:gq<4, g: 1, cell: 110, rad: 8, p: .25, s: [9, r.range(16, 34)], pow: 2, sink: .02, wet: [.46, 1.1], slope: .4, reg: [-.05, 66], max: 110, seedK: 72, hit: [.13, 1.5] });
      add(tuft(), { vc: 1, color: leaf.clone().lerp(col(body.B[1]), .45).offsetHSL(0, 0, .04), wind: .12, ds: 1, tex: false }, { g: 2, cell: 1.15, rad: 27, p: .85, s: [.25, .75], pow: 1.2, wet: [.4, 1.2], slope: .4, max: 2300, seedK: 80 });
    }
  }
  update(camW, body, alt, speed) { const cam = body?.terrain ? camW.clone().applyQuaternion(body.terrain.qi) : camW;
    const on = body && body.terrain && alt < 900; this.group.visible = !!on; if (!on) return; if (this.body !== body) this.setup(body); const R = body.R, c = cam.clone().normalize(), now = performance.now();
    if (body.atm) { const a = body.atm, t = a.tau, m = Math.max(t.x, t.y, t.z), d = Math.max(0, Math.min(1, camW.clone().normalize().dot(body.sunDir) * 1.6 + .25)); this.env.haze.value.setRGB((.25 + t.x / m * .4) * body.sunCol.x * d * .8, (.25 + t.y / m * .4) * body.sunCol.y * d * .8, (.25 + t.z / m * .4) * body.sunCol.z * d * .8); this.env.hazeK.value = Math.min(.0006, (m + a.mie) / a.H * .6); if (this.fogK > .0003) { this.env.hazeK.value = this.fogK; this.env.haze.value.copy(this.fogC || this.env.haze.value); } } else this.env.hazeK.value = 0;
    // Cavities changed: everything is placed again around here.
    if (this.holeStamp !== body.terrain.edits.stamp) { this.holeStamp = body.terrain.edits.stamp; this.keys = {}; this.t0 = this.t1 = this.t2 = 0; }
    if (!this.base || this.base.distanceTo(cam) > 4000) { this.base = c.clone().multiplyScalar(R + body.terrain.height(c.clone().applyQuaternion(body.terrain.q))); this.keys = {}; }
    for (const g of [0, 1, 2]) { if (g === 2 && (alt > 40 || speed > 70)) { for (const s of this.sets) if (s.g === 2) s.n = s.m.count = 0; this.keys[2] = ''; continue; } if (g === 0 && alt > 350) { for (const s of this.sets) if (s.g === 0) s.n = s.m.count = 0; this.keys[0] = ''; continue; }
      const [f, u, v] = dirFace(c.x, c.y, c.z), q = [9, 120, 5][g], k0 = Math.round(R * 1.5708 / q), key = [f, Math.floor((u + 1) / 2 * k0), Math.floor((v + 1) / 2 * k0)].join();
      if (key === this.keys[g] || now - (this['t' + g] || 0) < [130, 500, 160][g]) {
        // A cut high on a tower only invalidates that placement list.
        for(const s of this.sets)if(s.g===g && s.damaged)this.place(g,c,f,u,v,cam,body,[s]);
        continue;
      }
      this.keys[g] = key; this['t' + g] = now; this.place(g, c, f, u, v, cam, body);
    }
    this.ruins.update(cam,now);
    this.group.quaternion.copy(body.terrain.q); this.group.position.copy(this.base).applyQuaternion(body.terrain.q).sub(camW);
  }
  place(g, c, f, u, v, cam, body, sets=this.sets) {
    const R = body.R, T = body.terrain, d = [0, 0, 0], o = {}, up = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), pos = V(), memo = new Map(), reg = new Map(), seed = body.P.seed;
    for (const s of sets) if (s.g === g) { s.damaged=false; s.n = 0; s.keys=[]; s.col = []; s.surfaces = []; if (s.name) s.sites = []; const n = Math.max(6, Math.round(R * 1.5708 / s.cell)), ci = Math.floor((u + 1) / 2 * n), cj = Math.floor((v + 1) / 2 * n), RR = s.rad;
      for (let a = -RR; a <= RR; a++) for (let b = -RR; b <= RR; b++) { if (a * a + b * b > RR * RR) continue; const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= n || j >= n || s.n >= s.m.instanceMatrix.count) continue; const H = t => hash01(i, j, s.seedK * 10 + t, seed + f); if (H(0) > s.p) continue;
        const identity=[s.seedK,f,i,j].join('/');
        if(body.changes.objects[identity])continue;
        faceDir(f, -1 + (i + H(1)) * 2 / n, -1 + (j + H(2)) * 2 / n, d); up.set(d[0], d[1], d[2]);
        if (s.reg) { const w = noise(d[0] * R / 900, d[1] * R / 900, d[2] * R / 900, seed + s.reg[1]); if (w < s.reg[0]) continue; }
        const h = T.hf(d[0], d[1], d[2], g === 1 && !s.name ? 6 : 2, o); if (body.P.sea && h < (s.wet ? 2.5 : .2)) continue;
        // Nothing grows or rests over a cavity (blast crater, cave mouth).
        if (T.edits.holes.length && T.edits.holeDist(d[0] * (R + h), d[1] * (R + h), d[2] * (R + h)) < .4) continue; if (s.wet && (o.moist < s.wet[0] || o.moist > s.wet[1] || h > body.hs * .5)) continue;
        if (this.clr && up.distanceTo(this.clr.d) * R < this.clr.r) continue; const sc = s.s[0] + (s.s[1] - s.s[0]) * Math.pow(H(3), s.pow); pos.copy(up).multiplyScalar(R + h - sc * (s.sink || 0)); const dist = pos.distanceTo(cam); if (s.near && dist > s.near + sc * 2.5) continue; if (s.far && dist <= s.far + sc * 2.5) continue;
        if (s.slope && s.slope < 1 && g !== 2) { const e = 2.5 / R, h2 = T.hf(d[0] + e, d[1], d[2] + e, 3); if (Math.abs(h2 - h) > 3.5 * s.slope * 2) continue; }
        Q.setFromUnitVectors(Y, up); Q2.setFromAxisAngle(V((H(5) - .5) * (s.tilt || .08), 1, (H(6) - .5) * (s.tilt || .08)).normalize(), H(4) * 6.2832); Q.multiply(Q2); const st = .85 + H(7) * .35; M.compose(pos, Q, V(sc, sc * st, sc));
        if (s.segments) {
          // Reject cliffs, submerged entrances and unsupported feet.
          let supported = true;
          for (const [a,b] of s.segments) {
            if (a.y >= 0 && b.y >= 0) continue;
            const foot = (a.y < 0 ? a : b).clone().applyMatrix4(M);
            const floor = foot.length();
            foot.normalize();
            const ground = T.hf(foot.x,foot.y,foot.z,2);
            if ((body.P.sea && ground < 0) || R+ground < floor || ground-h > .45*sc*st) {
              supported = false;
              break;
            }
          }
          if (!supported) continue;
        }
        if(s.tunnel) {
          let pass=true;
          for(let j=-4;j<=4;j++) {
            const p=V(0,0,j*.52).applyMatrix4(M).normalize();
            const floor=T.hf(p.x,p.y,p.z,2);
            if(Math.abs(floor-h)>.37*sc || (body.P.sea && floor<0)) {pass=false;break;}
          }
          if(!pass) continue;
        }
        M.setPosition(pos.sub(this.base));
        if(s.vent) {
          const attr=this.plumes.geometry.attributes;
          attr.vent.setXYZW(s.n,pos.x,pos.y,pos.z,sc*st);
          attr.axis.setXYZ(s.n,up.x,up.y,up.z);
        }
        if(s.name) s.sites.push(pos.clone());
        s.keys.push(identity);
        s.m.setMatrixAt(s.n++, M);
        if (s.surface && sc>.23) s.surfaces.push(instanceSurface(s.m.geometry,M,sc*Math.min(st,1)));
        if (s.segments) {

          for (const [a,b,radius] of s.segments) {
            const start = a.clone().applyMatrix4(M);
            const axis = b.clone().applyMatrix4(M).sub(start);
            const length = axis.length();
            s.col.push({p:start, u:axis.normalize(), h:length, r:radius*sc});
          }
        } else if (s.legs) for (const e of [-1.1, 1.1]) s.col.push({ p: pos.clone().add(V(e * sc, 0, 0).applyQuaternion(Q)), u: up.clone(), r: sc * .36, h: sc * .7 }); else if (s.hit && sc * s.hit[0] > .25) s.col.push({ p: pos.clone(), u: up.clone(), r: sc * s.hit[0], h: sc * st * s.hit[1] }); }
      if(s.vent) {
        const g=this.plumes.geometry;
        g.instanceCount=s.n;
        g.attributes.vent.needsUpdate=g.attributes.axis.needsUpdate=true;
      }
      s.m.count=s.n;
      const buffer=s.m.instanceMatrix;
      buffer.setUsage(THREE.DynamicDrawUsage);
      buffer.needsUpdate=true;
      const geo=s.m.geometry;
      if(!geo.boundingSphere) geo.computeBoundingSphere();
      s.all ??= new Float32Array(buffer.array.length);
      s.bounds ??= new Float32Array(buffer.count*4);
      s.all.set(buffer.array);
      s.extent??=new THREE.Box3();
      s.extent.makeEmpty();
      for(let i=0;i<s.n;i++) {
        M.fromArray(s.all,i*16);
        pos.copy(geo.boundingSphere.center).applyMatrix4(M).toArray(s.bounds,i*4);
        // Allow margin for animated vegetation.
        const radius=s.bounds[i*4+3]=geo.boundingSphere.radius*M.getMaxScaleOnAxis()*1.08+.15;
        s.extent.expandByPoint(pos.addScalar(-radius));
        s.extent.expandByPoint(pos.addScalar(2*radius));
      }
    }
  }
  // Keep the full placement list for collision and compact just the draw
  // buffer for each view. Shadow cameras need their own off-screen casters.
  filterView(camera) {
    if (!this.group.visible) return;
    this.group.updateMatrix();
    const clip = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      .multiply(this.group.matrix);
    const planes = new THREE.Frustum().setFromProjectionMatrix(clip);
    const sphere = new THREE.Sphere();
    for (const set of this.sets) {
      const {m,all,bounds,n}=set;
      if (!all || !n || !m.layers.test(camera.layers)) continue;
      const buffer=m.instanceMatrix;
      let count=0;
      for(let i=0;i<n;i++) {
        sphere.center.fromArray(bounds,4*i);
        sphere.radius=bounds[4*i+3];
        if (!planes.intersectsSphere(sphere)) continue;
        for(let j=0;j<16;j++) buffer.array[16*count+j]=all[16*i+j];
        count++;
      }
      m.count=count;
      if(count) {
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0,count*16);
        buffer.needsUpdate=true;
      }
    }
  }
  caveEntry(position) {
    const sites=this.sets.find(s=>s.tunnel)?.sites;
    if(!this.base || !sites?.length) return null;
    const p=position.clone().sub(this.body.pos).applyQuaternion(this.body.terrain.qi).sub(this.base);
    return sites.find(q=>q.distanceTo(p)<6)?.clone().add(this.base).toArray();
  }
  guide(position, forward, up, ship) {
    if (!this.base || !this.body?.terrain) return [];
    const T = this.body.terrain;
    const local = position.clone().sub(this.body.pos).applyQuaternion(T.qi).sub(this.base);
    const right = V().crossVectors(forward,up).normalize();
    const ahead = V().crossVectors(up,right);
    const bearing = delta => {
      const angle = Math.round(Math.atan2(delta.dot(right), delta.dot(ahead))*180/Math.PI);
      return Math.abs(angle)<6 ? 'ahead' : Math.abs(angle)>174 ? 'behind' :
        Math.abs(angle)+'° '+(angle<0 ? 'left' : 'right');
    };
    const rows = [];
    for (const set of this.sets) if (set.sites?.length) {
      let nearest = set.sites[0];
      for (const p of set.sites) if (p.distanceToSquared(local)<nearest.distanceToSquared(local)) nearest=p;
      const delta = nearest.clone().sub(local).applyQuaternion(T.q);
      rows.push([set.name, Math.round(delta.length())+' m · '+bearing(delta), 'good']);
    }
    rows.push(['Ship bearing',bearing(ship.clone().sub(position)), '']);
    return rows;
  }
  // push a sphere (body-relative position, radius) out of every solid thing; returns the strongest contact normal
  collide(pW, rad, minR = 0) { const T = this.body?.terrain; if (!T) return null; const p = pW.clone().applyQuaternion(T.qi), h = this.collideB(p, rad, minR); pW.copy(p.applyQuaternion(T.q)); return h && h.applyQuaternion(T.q); }
  collideB(p, rad, minR = 0) { if (!this.group.visible || !this.base) return null; const q = V(); let hit = this.ruins?.collide(p,rad) || null;
    for (const s of this.sets) {
      // The ship retains broad collision volumes. Walkers and the camera
      // need the actual silhouette, including the crowns of arches.
      if (s.surface && minR < 1) {
        q.copy(p).sub(this.base);
        for (const surface of s.surfaces ?? []) {
          const contact = pushSurface(surface,q,rad);
          if (contact) { hit = contact; p.copy(q).add(this.base); }
        }
        continue;
      }
      if (s.col) for (const c of s.col) { if (c.r < minR) continue; q.copy(p).sub(this.base).sub(c.p); const m = c.r + rad; if (Math.abs(q.x) > m + c.h || Math.abs(q.y) > m + c.h || Math.abs(q.z) > m + c.h) continue; const t = Math.max(0, Math.min(c.h, q.dot(c.u))); q.addScaledVector(c.u, -t); const d = q.length(); if (d < m && d > 1e-4) { q.divideScalar(d); p.addScaledVector(q, m - d); hit = q.clone(); } } } return hit; }
}
