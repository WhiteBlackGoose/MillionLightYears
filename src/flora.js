import { Grass } from './grass.js';
import { shuffled } from './shuffle.js';
import {lamps,HEADLIGHTS} from './headlights.js';
import {Ruins} from './landscape-damage.js';
import {formation,spray} from './formations.js';
import { instanceSurface, pushSurface } from './contact.js';
// Things on the ground: sculpted rocks, grass, plants, crystals and giant landmarks, all generated per world.
import * as THREE from 'three';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, rng, clock } from './glsl.js';
import { detailU } from './detail.js';
import { depthOf, shared } from './core.js';
import { shU, SHGLSL } from './shadow.js';
import { groundMaps, GROUND } from './ground-maps.js';
import { NearGround, NEARGROUND, groundUniforms } from './near-ground.js';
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
// The tree as seen from hundreds of metres: a crown shaped by species on a
// short trunk, ~100 triangles, sized from the tree's own bounding box.
function farTree(src, kind, leaf, bark) {
  src.computeBoundingBox(); const b = src.boundingBox, H = b.max.y, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
  const trunk = tinted(new THREE.CylinderGeometry(w * .06 + .02, w * .09 + .03, H * .5, 5, 1, true).translate(0, H * .25, 0), bark);
  let crown;
  if (kind === 'fir') crown = new THREE.ConeGeometry(w * .95, H * .82, 7, 2).translate(0, H * .59, 0);
  else if (kind === 'palm' || kind === 'umbrella') crown = new THREE.IcosahedronGeometry(1, 1).scale(w * .95, H * .16, w * .95).translate(0, H * .86, 0);
  else crown = new THREE.IcosahedronGeometry(1, 1).scale(w * .92, H * .34, w * .92).translate(0, H * .64, 0);
  // Darker underneath, lighter on top, a little variation per vertex.
  crown = crown.toNonIndexed(); const P = crown.attributes.position, c = new Float32Array(P.count * 3), lo = H * .3;
  for (let i = 0; i < P.count; i++) { const t = Math.min(1, Math.max(0, (P.getY(i) - lo) / (H - lo))), k = (.42 + .42 * t) * (.9 + .2 * Math.sin(i * 12.9898)); c.set([leaf.r * k, leaf.g * k, leaf.b * k], i * 3); }
  crown.setAttribute('color', new THREE.BufferAttribute(c, 3)); crown.deleteAttribute('uv'); trunk.deleteAttribute('uv');
  return merge([trunk.toNonIndexed ? trunk : trunk, crown]);
}
let LOW = false; // build the far version of a plant
const low = (seed, f) => { LOW = true; const g = f(rng(seed)); LOW = false; return g; };
function tube(pts, r0, r1, seg = 10, rad = 7) { if (LOW) { seg = Math.max(2, seg / 3 | 0); rad = Math.min(4, rad); } const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, rad, false), p = g.attributes.position, n = g.attributes.normal, w = rad + 1; for (let i = 0; i <= seg; i++) { const t = i / seg, r = r0 + (r1 - r0) * t, q = c.getPointAt(t); for (let j = 0; j < w; j++) { const k = i * w + j; p.setXYZ(k, q.x + n.getX(k) * r, q.y + n.getY(k) * r, q.z + n.getZ(k) * r); } } return g; }
function blob(r, R, seed, sq = .8, d = 3) { if (LOW) d = 1; let g = new THREE.IcosahedronGeometry(1, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const h = R * (1 + .28 * noise(v.x * 2.3 + seed, v.y * 2.3, v.z * 2.3, 3) + .16 * noise(v.x * 6 + seed, v.y * 6, v.z * 6, 4)); p.setXYZ(i, v.x * h, v.y * h * sq, v.z * h); } g.computeVertexNormals(); return g; }
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s))); return g; };
// A branching spray painted once in linear colour. Opaque bark uses UV (0,0).
// The same mask works stretched along a hanging shoot or a conifer bough.
let foliage;
function leafMap() {
  if(foliage)return foliage;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d'),r=rng(307);
  function stem(x,y,u,v,width) {
    ctx.strokeStyle='#756d55';
    ctx.lineWidth=width;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  function leaf(x,y,a,len) {
    const c=r.range(137,248)|0;
    ctx.fillStyle=`rgb(${c},${c},${Math.round(c*.89)})`;
    ctx.save();ctx.translate(x,y);ctx.rotate(a);
    ctx.beginPath();ctx.moveTo(0,0);
    ctx.quadraticCurveTo(len*.35,-len*.51,len,0);
    ctx.quadraticCurveTo(len*.6,len*.49,0,0);
    ctx.fill();ctx.restore();
  }
  stem(128,256,128,5,5);
  for(let j=0;j<10;j++)for(const sign of [-1,1]) {
    const y=243-j*20+r.range(-7,7),dx=sign*r.range(78,104)*(1-.55*(j/10)**3);
    const dy=-r.range(27,65)*(1-j*.064);
    stem(128,y,128+dx,y+dy,2);
    for(let i=0;i<10;i++) {
      const t=i*.1;
      leaf(128+dx*t,y+dy*t,Math.atan2(dy,dx)+(i%2 ? .83:-.83)+r.range(-.36,.36),r.range(15,31));
    }
  }
  foliage=new THREE.CanvasTexture(canvas);
  return foliage;
}

function tree(r,bark,leaf,kind) {
  const pine=kind==='fir',pale=kind==='birch',palm=kind==='palm';
  const flat=kind==='umbrella',weep=kind==='willow';
  const wood=pale ? bark.clone().lerp(new THREE.Color(.79,.74,.62),.8) : bark;
  const green=pine ? leaf.clone().multiplyScalar(.69) : leaf;
  // Separate streams so omitting twigs at distance can't move the limbs.
  const detail=rng(r()*4294967296), parts=[],P=[],N=[],C=[],UV=[];
  function limb(path,radius,tip,trunk=false) {
    const g=tinted(tube(path,radius,tip,trunk?10:4,trunk?9:5),wood);
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    parts.push(g);
  }
  // Soften the cards by shading both sides with normals radiating out
  // from the branch. Darken the interior where sprays overlap.
  function spray(root,reach,side,shade) {
    const end=root.clone().add(reach),axis=reach.clone().normalize();
    const c=green.clone().multiplyScalar(shade);
    for(const i of [0,1,2,2,1,3]) {
      const sign=(i&1)?1:-1,top=i>1;
      const p=(top?end:root).clone().addScaledVector(side,sign*(top ? .86:1));
      const n=axis.clone().multiplyScalar(top ? .76:.27).addScaledVector(Y,.72)
        .addScaledVector(side,sign*.55/side.length()).normalize();
      P.push(p.x,p.y,p.z);N.push(n.x,n.y,n.z);
      UV.push((sign+1)*.5,top?1:.001);
      const light=top?1.32:.63;
      C.push(c.r*light,c.g*light,c.b*light);
    }
  }
  const radial=(a,h=0)=>V(Math.cos(a),h,Math.sin(a));
  const height=pine?4.7:pale?3.9:palm?2.45:flat?1.8:2.55;
  const trunk=V(r.range(-.09,.09),height,r.range(-.09,.09));
  const base=V(0,-.14,0),fork=trunk.clone().multiplyScalar(.48);
  limb([base,fork,trunk],flat ? .16:.119,palm ? .076:.025,true);
  if(!LOW)for(let i=0;i<5;i++) {
    const foot=radial(i*2.4,-.54).multiplyScalar(detail.range(.19,.34));
    limb([foot,foot.clone().multiplyScalar(.47).addScaledVector(Y,.15),V(0,detail.range(.22,.44),0)],.021,.069);
  }
  if(pine || palm) {
    // Whorls taper to a leader on firs. On palms, long pinnate fronds
    // arch from a single crown, in two tiers.
    const count=pine ? 67 : 18;
    for(let i=0;i<count;i++) {
      const t=i/count,a=i*2.4+r.range(-.19,.19);
      const p=trunk.clone().multiplyScalar(pine ? .23+.77*t:.98);
      const length=(pine?1.23-1.08*t:1.65-.49*t)*r.range(.87,1.14);
      if(LOW && i%2)continue;
      const out=radial(a),side=radial(a+Math.PI/2,detail.range(-.47,.47)).multiplyScalar(
        (pine ? .55:.24)*length*(LOW?1.32:1));
      const reach=out.multiplyScalar(length).addScaledVector(Y,pine ? .82*t-.5:1.7*t-.92);
      const shade=.68+.57*t;
      if(LOW)spray(p,reach,side,shade);
      else {
        const first=reach.clone().multiplyScalar(.52).addScaledVector(Y,palm ? .42:.15);
        if(palm || i%3===0)limb([p,p.clone().add(first),p.clone().add(reach)],.022,.004);
        if(pine) {
          const down=side.clone().multiplyScalar(.4);
          down.y=.32*length;
          spray(p,reach,down,shade*.9);
        }
        spray(p,first,side,shade);
        spray(p.add(first),reach.sub(first),side.multiplyScalar(.81),shade*1.12);
      }
    }
  } else {
    const count=pale?12:flat?8:10;
    for(let i=0;i<count;i++) {
      const t=i/count,a=i*2.4+r.range(-.26,.26);
      const p=trunk.clone().multiplyScalar(.38+.6*t);
      const spread=(flat?1.74:pale ? .61:1.12)*(1-.74*t*t)*r.range(.72,1.26);
      const end=p.clone().addScaledVector(radial(a),spread);
      end.y=(flat?2.08+.28*t:p.y+(pale ? .79:.58))+r.range(-.16,.16);
      const joint=p.clone().lerp(end,.58).addScaledVector(radial(a+1.57),r.range(-.15,.15));
      joint.y-=.14;
      limb([p,joint,end],.064-.034*t,.014);
      const radius=(pale ? .52:flat ? .9:.78)*r.range(.83,1.11);
      const clusters=LOW?1:3;
      for(let j=0;j<clusters;j++) {
        const tip=end.clone();
        if(j) {
          tip.addScaledVector(radial(a+(j===1?1.7:-1.7),detail.range(-.25,.45)),radius*.47);
          limb([joint,joint.clone().lerp(tip,.5).addScaledVector(Y,.09),tip],.031,.008);
        }
        const cards=LOW?5:7;
        for(let k=0;k<cards;k++) {
          const angle=a+2.4*k+j*1.6;
          const size=radius*detail.range(.72,1.14)*(LOW?1.24:.88);
          const dir=radial(angle,detail.range(-.62,1.36)).normalize().multiplyScalar(size);
          dir.y*=flat ? .44:pale?1.36:1;
          const side=radial(angle+Math.PI/2,detail.range(-.6,.6)).multiplyScalar(size*.64);
          spray(tip,dir,side,detail.range(.77,1.24)*(.82+.34*t));
        }
      }
      if(weep)for(let j=0;j<(LOW?3:9);j++) {
        const angle=a+j*2.4;
        const reach=radial(angle,-detail.range(1.05,1.91)).multiply(V(.42,1,.42));
        spray(end,reach,radial(angle+1.57).multiplyScalar(LOW ? .31:.16),detail.range(.7,1.22));
      }
    }
  }
  const crown=new THREE.BufferGeometry();
  for(const [name,values,size] of [['position',P,3],['normal',N,3],['uv',UV,2],['color',C,3]])
    crown.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
  return merge([...parts,crown]);
}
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
 if(rf>0.){vec3 w=pow(abs(vON),vec3(8.));w/=w.x+w.y+w.z;vec3 dx=dFdx(vQ),dy=dFdy(vQ),g1=vec3(0),g2=vec3(0),g3=vec3(0);
  vec4 t1=vec4(.5,.5,1.,.5),t2=t1;
  if(r1>0.)t1=triT(uGRock,rQ*.5,w,dx*.5,dy*.5,g1,1.);
  if(r2>0.)t2=triT(uGRock,rQ.yzx*1.6,w.yzx,dx.yzx*1.6,dy.yzx*1.6,g2,1.);
  vec4 t3=triT(uGRock,rQ.zxy*.11,w.zxy,dx.zxy*.11,dy.zxy*.11,g3,1.);
  rG=g1*2.4*r1+vec3(g2.z,g2.x,g2.y)*1.1*r2+vec3(g3.y,g3.z,g3.x)*1.6*rf;
  float th=mix(.5,t1.a,r1)*.45+mix(.5,t2.a,r2)*.25+t3.a*.3;
  diffuseColor.rgb*=mix(1.,(.62+.76*th)*mix(1.,mix(1.,t1.b,r1)*mix(1.,t2.b,r2)*t3.b,.6),rf);}}`;
// Relief on the rock itself: the same two maps traced along the view ray (see
// terrain.js), so ledges and cracks hide each other and shade each other.
const ROCKRELIEF = `
float rockH(vec3 p,vec3 w,float lod){float a=0.,b=0.;vec3 q=p*.5,o=p.zxy*.11;vec3 v=w.zxy;
 if(w.x>.03){a+=textureLod(uGH,q.yz,lod).r*w.x;}if(w.y>.03){a+=textureLod(uGH,q.zx,lod).r*w.y;}if(w.z>.03){a+=textureLod(uGH,q.xy,lod).r*w.z;}
 if(v.x>.03){b+=textureLod(uGH,o.yz,lod-2.).r*v.x;}if(v.y>.03){b+=textureLod(uGH,o.zx,lod-2.).r*v.y;}if(v.z>.03){b+=textureLod(uGH,o.xy,lod-2.).r*v.z;}
 return (a-.5)*.10+(b-.5)*.34;}
`;
const ROCKTRACE = `
{float dd=length(vWq),k=smoothstep(55.,22.,dd)*min(1.,vSc*.4);
 if(k>.02){vec3 w=pow(abs(vON),vec3(8.));w/=w.x+w.y+w.z;vec3 n=normalize(vON)*(gl_FrontFacing?1.:-1.),v=normalize(-vWq*vRot);
  float nv=max(dot(v,n),0.),top=.2*k,lod=max(1.5,log2(sqrt(length(dFdx(vQ))*length(dFdy(vQ)))*256.+1e-6)+.5);
  vec3 tv=(v-n*nv)/max(nv,.22);int c=uEconomy?5:int(mix(11.,6.,smoothstep(4.,40.,dd)));
  float dh=2.*top/float(c),h=top,ph=top,pr=top,q=top;
  for(int i=0;i<c;i++){ph=h;pr=q;h-=dh;q=rockH(vQ+tv*h,w,lod)*k;if(q>=h)break;}
  float t=clamp((ph-pr)/max((ph-pr)+(q-h),1e-5),0.,1.);h=mix(ph,h,t);rQ=vQ+tv*h;
#if NUM_DIR_LIGHTS > 0
  vec3 l=normalize(directionalLights[0].direction*vRot);float nl=dot(l,n);
  if(!uEconomy&&nl>.02&&dd<32.){vec3 tl=(l-n*nl)/max(nl,.15);float o=0.;
   for(int i=1;i<=4;i++){float e=float(i)/4.;e*=e;float y=h+(top-h)*e;o=max(o,(rockH(rQ+tl*(y-h),w,lod+.5)*k-y)/(.015+.08*e));}
   rS=1.-clamp(o,0.,1.)*smoothstep(32.,20.,dd)*.8;}
#endif
  }}`;
function surf(o, env) {
  const m = new THREE.MeshStandardMaterial({ color: o.color || '#fff', roughness: o.rough ?? .9, metalness: o.metal || 0, vertexColors: !!o.vc, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, envMapIntensity: .25, emissive: o.em || '#000', emissiveIntensity: o.ei ?? 1, flatShading: !!o.flat });
  if(o.tree) { m.map=leafMap(); m.alphaTest=.32; }
  m.onBeforeCompile = s => { Object.assign(s.uniforms, detailU, shU, lamps, { uNearD: shared.uNearD, uTm: clock, uHz: env.haze, uHzK: env.hazeK, uC2: { value: o.c2 || new THREE.Color('#fff') }, uFq: { value: o.fq || .5 } }, o.rock ? groundMaps() : {}, o.ground ? { uSky: env.sky, uUp: env.up, ...env.near.u, ...groundUniforms(env.ground) } : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ,vWq,vON;varying mat3 vRot;uniform float uTm,uNearD;').replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat sc=1.;vec3 ip=vec3(0);\n#ifdef USE_INSTANCING\nsc=length(instanceMatrix[0].xyz);ip=instanceMatrix[3].xyz;\n#endif\n${o.wind ? `float wk=max(position.y,0.);wk*=wk*${o.wind};transformed.x+=sin(uTm*1.7+ip.x*.3+ip.z*.2)*wk;transformed.z+=cos(uTm*1.3+ip.z*.35)*wk;` : ''}\nvQ=position*sc+fract(ip*.013)*40.;vON=normal;\n#ifdef USE_INSTANCING\nvRot=mat3(modelViewMatrix)*mat3(instanceMatrix)/sc;\n#else\nvRot=mat3(modelViewMatrix);\n#endif\n`).replace('#include <project_vertex>', '#include <project_vertex>\nvWq=mvPosition.xyz;');
    s.vertexShader = s.vertexShader.replace('#include <logdepthbuf_vertex>', `gl_Position.z=(2.*${depthOf('gl_Position.w')}-1.)*gl_Position.w;`).replace('#include <logdepthbuf_pars_vertex>', '');
    s.fragmentShader = s.fragmentShader.replace('#include <logdepthbuf_fragment>', '').replace('#include <logdepthbuf_pars_fragment>', '').replace('#include <common>', '#include <common>\nprecision highp sampler3D;varying vec3 vQ,vWq,vON;varying mat3 vRot;' + SHGLSL + HEADLIGHTS + (o.rock ? GROUND : '') + 'uniform sampler3D uDA,uDB;uniform vec3 uHz,uC2;uniform float uHzK,uFq;')
      .replace('#include <color_fragment>', o.tex === false ? '#include <color_fragment>' : `#include <color_fragment>\nvec4 ta=texture(uDA,vQ*uFq),tb=texture(uDA,vQ*uFq*5.);float ck=smoothstep(.09,0.,ta.b);diffuseColor.rgb*=.62+.55*ta.r+(tb.a-.5)*.5;${o.rock ? 'diffuseColor.rgb=mix(diffuseColor.rgb,uC2,smoothstep(.45,.75,ta.g+(tb.r-.5)*.4)*.6);diffuseColor.rgb*=1.-.45*ck;vec3 rQ=vQ;float rS=1.;'+(o.ground?ROCKTRACE:'')+ROCKTEX : 'diffuseColor.rgb*=.9+.25*tb.g;'}`)
      .replace('#include <emissivemap_fragment>', o.inlay ?
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*smoothstep(.72,1.45,max(vColor.r,max(vColor.g,vColor.b)));' :
        '#include <emissivemap_fragment>')
      .replace('#include <normal_fragment_maps>', o.tex === false ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>\n{vec3 gq=(texture(uDB,vQ*uFq).rgb-.5)*${o.rock ? '1.3' : '.6'}+(texture(uDB,vQ*uFq*4.).rgb-.5)*${o.rock ? '.9' : '.5'};gq=mat3(viewMatrix)*gq;${o.rock?'gq+=vRot*rG;':''}gq-=normal*dot(gq,normal);normal=normalize(normal-gq*1.1);}`)
      .replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nfloat sunS=sunShadow((vec4(vWq,0.)*viewMatrix).xyz,(vec4(normal,0.)*viewMatrix).xyz);reflectedLight.directDiffuse*=sunS;reflectedLight.directSpecular*=sunS;\nreflectedLight.directDiffuse+=diffuseColor.rgb*headlight((vec4(vWq,0.)*viewMatrix).xyz,(vec4(normal,0.)*viewMatrix).xyz);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat hz=1.-exp(-length(vWq)*uHzK);gl_FragColor.rgb=mix(gl_FragColor.rgb,uHz,hz);');
    if(o.ground) {
      // Where it meets the ground, soil climbs up the stone in the ground's own
      // colour and the surface turns with it; the sky reaches less of the foot,
      // and shade gets the terrain's sky light.
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying float vSc;').replace('#include <project_vertex>','#include <project_vertex>\nvSc=sc;');
      s.fragmentShader=s.fragmentShader.replace('uniform sampler3D uDA,uDB;','uniform sampler3D uDA,uDB;uniform bool uEconomy;varying float vSc;uniform vec3 uUp,uSky;'+NEARGROUND)
        .replace('void main() {',ROCKRELIEF+'void main() {')
        .replace('#include <lights_fragment_begin>',`
vec3 soilC=vec3(.1);float foot=1.;
{vec3 wp=(vec4(vWq,0.)*viewMatrix).xyz;vec4 at=groundAt(wp);float b=.08+.27*min(vSc,4.),grit=ta.r*.5+tb.a*.3+ta.g*.3;
 vec3 vu=(viewMatrix*vec4(uUp,0.)).xyz;float level=dot(normal,vu);
 if(at.x<b*4.+3.){soilC=groundTone(wp,at);
  float soil=smoothstep(b*1.5,-.1*b,at.x+(grit-.5)*b*1.7);
  soil=max(soil,smoothstep(.55,.95,level)*smoothstep(.45,.75,grit)*.5*smoothstep(b*4.+3.,b,at.x));
  diffuseColor.rgb=mix(diffuseColor.rgb,soilC*(.46+.5*grit),soil*.94);
  normal=normalize(mix(normal,vu,.6*smoothstep(b,-.1*b,at.x)));
  roughnessFactor=mix(roughnessFactor,.95,soil);material.roughness=max(material.roughness,mix(material.roughness,.95,soil));
  foot=mix(.62,1.,smoothstep(0.,b*1.8,at.x));}
 material.diffuseColor=diffuseColor.rgb;material.diffuseContribution=diffuseColor.rgb*(1.-metalnessFactor);}
#include <lights_fragment_begin>`)
        .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{float level=dot(normal,(viewMatrix*vec4(uUp,0.)).xyz),ao=foot*(1.-.45*ck);
 // The same sky and sun as the terrain (terrain.js), plus light off the soil.
 reflectedLight.indirectDiffuse=material.diffuseContribution*(uSky*(.55+.45*level)+uSky*soilC*1.1*max(0.,.5-level)+vec3(.010,.012,.018))*ao;
 reflectedLight.indirectSpecular*=ao*.35;reflectedLight.directDiffuse*=1.5*rS;reflectedLight.directSpecular*=rS;}`);
    }
    if(o.tree) {
      // UV zero is wood. Use an elongated grain there and keep soft
      // outward-facing normals on the back of the leaf cards as well.
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        if(vMapUv.y>0.) {
          diffuseColor*=texture2D(map,vMapUv);
        } else {
          vec4 grain=texture(uDA,vQ*vec3(.58,.065,.58));
          diffuseColor.rgb*=.39+grain.r+.32*grain.g;
        }`)
        .replace('#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal*=faceDirection;');
    }
  };
  m.customProgramCacheKey = () => JSON.stringify([o.rock, o.wind, o.tex, o.flat, o.vc, o.inlay, o.tree, !!o.ground]); return m;
}
// Stone is mostly grey. A world's colour tints its rock, no more than that.
function stoneTint(c) {
  const l=.3*c.r+.55*c.g+.15*c.b, k=Math.min(.38,Math.max(.12,l*.95)), t=c.clone().multiplyScalar(k/Math.max(l,1e-3));
  return new THREE.Color(k,k,k).lerp(t,.32);
}
export { rock, surf };
export class Props {
  constructor() { this.group = new THREE.Group(); this.group.visible = false; this.sets = []; this.env = { haze: { value: new THREE.Color() }, hazeK: { value: 0 }, sky: { value: V() }, up: { value: V(0, 1, 0) }, near: new NearGround() }; }
  clear() {
    this.grass?.dispose(); this.grass=null;
    this.ruins?.dispose();this.ruins=null;
    if(this.plumes) {
      this.group.remove(this.plumes);
      this.plumes.geometry.dispose();
      this.plumes.material.dispose();
      this.plumes=null;
    }
    for (const s of this.sets) { this.group.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); s.m.dispose(); } this.sets = []; }
  // Distant sets go last: saves refer to the others by index.
  setup(body) { this.lods = []; this.farC = this.farJob = null; this.build(body); for (const s of this.lods) { s.id = this.sets.length; this.sets.push(s); } }
  build(body) {
    this.clear(); this.base = null; this.body = body; this.keys = {}; if (!body) return; const s = body.P.seed | 0, r = rng(s + 11), P = body.pal, air = !!body.atm;
    const add = (geo, matO, o) => { const m = new THREE.InstancedMesh(geo, surf(matO.rock ? { ...matO, ground: true } : matO, this.env), o.max || 500); m.frustumCulled = false; m.layers.enable(o.far ? 3 : 1); m.count = 0; this.group.add(m); (o.lod ? this.lods : this.sets).push({ m, n: 0, stone: !!matO.rock, id: this.sets.length, ...o }); };
    const RC = stoneTint(col(body.S[0]).lerp(col(P[3]), .5)), G2 = stoneTint(col(body.B[5])).multiplyScalar(1.25);
    this.env.ground = body.terrain.u;
    this.ruins=new Ruins(this,rock(s+231,4,0),new THREE.MeshStandardMaterial({color:RC.clone().multiplyScalar(.62),roughness:.98}));
    if (body.mineral) {
      const ore=col(body.mineral);
      const basalt=RC.clone().lerp(new THREE.Color('#21212a'),body.lava?.8:.25);
      const stone={vc:1,rough:.92,ds:1,fq:.21,rock:1,c2:RC.clone().multiplyScalar(.85)};
      for(let k=0;k<2;k++) add(formation(s+126+k,'stack',k?RC:basalt,ore),stone,{
        g:1,cell:k?42:81,rad:6,p:k?.29:.21,s:k?[1.6,8]:[7,24],pow:1.55,
        tilt:.24,seedK:192+k,max:64,surface:true,hit:[.42,1.3]
      });
      // Once a tunnel standing on the surface; caves are dug into the ground
      // now (caves.js). Its empty place keeps the saved set indices valid.
      add(new THREE.BufferGeometry(),stone,{g:1,cell:136,rad:0,p:0,s:[1,1],pow:1,seedK:194,max:1});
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
      add(geometry, {vc:1, inlay:true, rock:1, rough:.88, c2:RC.clone().multiplyScalar(.8), fq:.12}, {
        name: ['', 'Ember vault', 'Prism gallery', 'Bloom vault', 'Sail gallery'][body.P.province],
        segments, g:1, cell:size*6, rad:5, p:.27, s:[size*.48,size], pow:1,
        seedK:171, max:81
      });
    }
    // small and medium rocks in two levels of detail
    for (let k = 0; k < 3; k++) { const st = k === 1 ? 1 : k === 2 && r() < .5 ? 2 : 0, sp = { g: 0, cell: 8, rad: 14, p: [.5, .22, .12][k] * body.rocky, s: [[.12, 1.6], [.3, 3.4], [.5, 6]][k], pow: [4, 5, 6][k], tilt: .6, sink: .22, slope: 1, surface: true, seedK: k, hit: [.82, st === 2 ? 1.1 : .55] }; const mo = { color: RC.clone().offsetHSL(r.gauss() * .02, 0, r.gauss() * .04), rock: 1, rough: body.M.gloss > .5 ? .45 : .92, metal: body.M.metal * .7, c2: G2, fq: .35 }; add(rock(s + k, 7, st), mo, { ...sp, near: 42, max: 260 }); add(rock(s + k, 3, st), mo, { ...sp, far: 42, max: 520 }); }
    // boulders and landmarks on a coarse grid
    const big = [() => [rock(s + 9, 11, 0), [6, 26]], () => [arch(s), [14, 60]], () => [pillar(s + 3), [10, 48]], () => [columns(s + 4), [9, 34]], () => [rock(s + 7, 11, 2), [10, 40]]], nb = body.landmarks; const pick = shuffled(big, r);
    for (let k = 0; k < nb; k++) { const [g, sz] = pick[k](); add(g, { color: RC.clone().offsetHSL(0, 0, r.gauss() * .05), rock: 1, rough: .9, metal: body.M.metal * .5, c2: G2, fq: .09 }, { g: 1, cell: 130, rad: 9, p: r.range(.06, .2), s: sz, pow: 2.5, tilt: .15, sink: .12, reg: [r.range(-.2, .15), k], max: 120, surface: true, seedK: 20 + k, hit: [[.85, .5], [0, 0], [.45, 2.7], [.8, .9], [.8, 1.1]][big.indexOf(pick[k])], legs: big.indexOf(pick[k]) === 1 }); }
    const glow = body.glow ? col(body.glow) : new THREE.Color('#9ff'); const mx = Math.max(glow.r, glow.g, glow.b, 1); glow.multiplyScalar(1 / mx);
    if (body.crystals) for (let k = 0; k < 2; k++) add(crystal(r, glow.clone().offsetHSL(r.gauss() * .06, 0, r.gauss() * .08)), { vc: 1, rough: .12, metal: .1, em: glow, ei: .28, flat: 1, tex: false }, { g: 0, cell: 11, rad: 11, p: .16, s: [.4, k ? 5 : 2.4], pow: 3.5, tilt: .4, sink: .05, reg: [r.range(-.1, .12), 40 + k], max: 240, surface: true, seedK: 40 + k, hit: [.3, 1.2] });
    if (body.crystals && r() < .55) add(crystal(r, glow), { vc: 1, rough: .1, em: glow, ei: .22, flat: 1, tex: false }, { g: 1, cell: 150, rad: 8, p: .14, s: [8, 42], pow: 2, tilt: .3, sink: .04, reg: [0, 44], max: 90, surface: true, seedK: 44, hit: [.3, 1.3] });
    if (body.plants) {
      const leaf = col(body.plantC), L2 = leaf.clone().offsetHSL(r.range(-.12, .12), .05, r.range(-.03, .08)), bark = new THREE.Color().setHSL(r.range(.02, .13), r.range(.15, .45), r.range(.08, .24)), tip = glow.clone().lerp(leaf.clone().offsetHSL(.5, .2, .15), .5);
      // Keep the original kind rolls, seed keys and set order: saved fallen
      // trees refer to set indices, and removals to face/cell identities.
      const otherPlants=[
        r=>mushroom(r,L2.clone().offsetHSL(0,-.2,.25),tip),r=>coral(r,L2),
        r=>tentacles(r,leaf,tip),r=>pod(r,leaf,tip),r=>cactus(r,leaf),
        r=>spiral(r,L2,tip),r=>fern(r,leaf)];
      const likes = body.type === 'fungal' ? [4, 4, 5, 6, 9, 7] : body.type === 'terran' ? [0, 1, 3, 10, 0, 8] : body.type === 'glow' ? [2, 6, 7, 9, 5] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const em = body.type === 'glow' || body.type === 'fungal' || body.type === 'exotic';
      const forest=rng(s+393);
      const species=['broadleaf','fir','birch','umbrella','willow','palm'];
      const plant=(q,sd,mo,po)=>{
        let build=otherPlants[q-4];
        if(po.tree) {
          const suited=species.filter(kind=>{
            if(po.seedK===303)return ['umbrella','fir','broadleaf'].includes(kind);
            if(body.type==='glow')return kind==='willow'||kind==='palm';
            if(body.T<12)return kind!=='palm';
            return !(body.T>=23 && kind==='fir');
          });
          const kind=forest.pick(suited.length?suited:species);
          species.splice(species.indexOf(kind),1);
          po.species=kind;
          const tint=(q===2?tip:q===0?leaf:L2).clone().offsetHSL(forest.range(-.025,.025),0,0);
          build=random=>tree(random,bark,tint,kind); mo.tint=tint;
          mo.tree=true; mo.tex=false;
        }
        if(po.g===1) {
          add(po.tree?low(sd,build):build(rng(sd)),mo,po);
          return;
        }
        if(this.photo && po.tree) { add(build(rng(sd)),mo,{...po,rad:Math.round(420/po.cell),max:1600}); return; }
        const distance=po.tree?34:26, lo=low(sd,build);
        add(build(rng(sd)),mo,{...po,near:distance,max:70});
        add(lo,mo,{...po,far:distance,max:po.tree?540:po.max});
        const ring=this.sets.at(-1);
        // Beyond the near ring: the very same trees out to half a kilometre,
        // each hidden while the near ring holds it. From there to the horizon
        // the same rules on a coarser grid (a quarter of the trees, a little
        // larger) as simple crowns.
        if(po.tree) { const fc=po.cell*2, mid=40;
          add(lo,mo,{...po,far:distance,g:2,rad:mid,max:3500,lod:true,ring,hit:undefined});
          add(farTree(lo.clone(),po.species,mo.tint||leaf,bark),{vc:1,rough:.9,tex:false,ds:1},
            {...po,g:2,cell:fc,rad:Math.round(1800/fc),far:po.cell*mid*.97,p:Math.min(po.p,.27),max:5000,s:po.s.map(v=>v*1.18),seedK:po.seedK+500,lod:true,hit:undefined}); }
      };
      for(let k=0;k<4;k++) {
        const q=r.pick(likes),tall=q<4;
        plant(q,(s+k*77)|0,{vc:1,rough:.85,wind:.006,em:em&&!tall?tip:'#000',ei:.08,ds:1},
          {tree:tall,g:0,cell:tall?12:8,rad:tall?13:12,p:r.range(.2,.6),
            s:tall?[1.5,r.range(4,8)]:[.5,r.range(1.5,4)],pow:1.8,sink:.03,
            wet:[.38+r.range(-.08,.12),1.1],reg:[r.range(-.2,.1),60+k],
            slope:.45,max:240,seedK:60+k,hit:tall?[.11,1.6]:[[4,8].includes(q) ? .2 : .16,1.3]});
      }
      add(lantern(s,leaf,tip),{vc:1,wind:.023,ds:1,inlay:true},{
        g:0,cell:5.5,rad:10,p:.43,s:[.34,2.4],pow:1.75,seedK:201,
        slope:.65,reg:[-.15,70],max:170
      });
      add(fern(r, leaf), { vc: 1, wind: .02, ds: 1 }, { g: 0, cell: 6, rad: 9, p: .5, s: [.3, 1.2], pow: 1.6, wet: [.4, 1.1], slope: .4, max: 260, seedK: 70 });
      const gq=r.pick(likes);
      plant(gq,s+5,{vc:1,rough:.85,wind:.0015,ds:1,em:em?tip:'#000',ei:.05},
        {tree:gq<4,g:1,cell:110,rad:8,p:.25,s:[9,r.range(16,34)],pow:2,sink:.02,
          wet:[.46,1.1],slope:.4,reg:[-.05,66],max:110,seedK:72,hit:[.13,1.5]});
      if(body.type==='terran') {
        // Sparse woodland in the drier regions where the wet groves stop.
        plant(0,s+303,{vc:1,rough:.9,wind:.005,ds:1},
          {tree:true,g:0,cell:14,rad:11,p:.39,s:[1.6,4.7],pow:1.7,sink:.03,
            wet:[.04,.47],slope:.4,max:180,seedK:303,hit:[.11,1.6]});
      }
    }
    if(!body.frozen && !body.P.cut && (body.plants || body.type==='ocean')) {
      this.grass=new Grass(body,this.env,this.sets);
      this.group.add(this.grass.group);
    }
  }
  // Pictures through a long lens: `photo` (body frame) is where the plants stand
  // around, every tree in full. Set it before the body's plants are built.
  update(camW, body, alt, speed) { const eye = body?.terrain ? camW.clone().applyQuaternion(body.terrain.qi) : camW, cam = this.photo || eye;
    const on = body && body.terrain && alt < 900; this.group.visible = !!on; if (!on) return; if (this.body !== body) this.setup(body); const R = body.R, c = cam.clone().normalize(), now = performance.now();
    if (body.atm) { const a = body.atm, t = a.tau, m = Math.max(t.x, t.y, t.z), d = Math.max(0, Math.min(1, camW.clone().normalize().dot(body.sunDir) * 1.6 + .25)); this.env.haze.value.setRGB((.25 + t.x / m * .4) * body.sunCol.x * d * .8, (.25 + t.y / m * .4) * body.sunCol.y * d * .8, (.25 + t.z / m * .4) * body.sunCol.z * d * .8); this.env.hazeK.value = Math.min(.0006, (m + a.mie) / a.H * .6); } else this.env.hazeK.value = 0;
    { // sky light, by the terrain's own formula
      const a = body.atm, up = this.env.up.value.copy(camW).normalize(), x = Math.max(0, Math.min(1, (up.dot(body.sunDir) + .18) / .48)), day = x * x * (3 - 2 * x), k = this.env.sky.value;
      if (a) { const m = .35 + (a.tau.x + a.tau.y + a.tau.z) * .33 + a.mie; k.copy(a.tau).multiplyScalar(.9).addScalar(a.mie * .5).multiplyScalar(day * .38 / m); } else k.set(0, 0, 0); }
    // Cavities changed: everything is placed again around here.
    if (this.holeStamp !== body.terrain.edits.stamp) { this.holeStamp = body.terrain.edits.stamp; this.keys = {}; this.farC = null; this.t0 = this.t1 = this.t2 = 0; }
    if (!this.base || this.base.distanceTo(cam) > 4000) { this.base = c.clone().multiplyScalar(R + body.terrain.height(c.clone().applyQuaternion(body.terrain.q))); this.keys = {}; }
    this.grass?.update(cam,this.base,alt,speed);
    for (const g of [0, 1]) { if (g === 0 && alt > 350) { for (const s of this.sets) if (s.g === 0) { s.n = s.m.count = 0; s.centre = null; } this.keys[0] = ''; continue; }
      const [f, u, v] = dirFace(c.x, c.y, c.z), q = [9, 120][g], k0 = Math.round(R * 1.5708 / q), key = [f, Math.floor((u + 1) / 2 * k0), Math.floor((v + 1) / 2 * k0)].join();
      if (key === this.keys[g] || now - (this['t' + g] || 0) < [130, 500][g]) {
        // A cut high on a tower only invalidates that placement list.
        for(const s of this.sets)if(s.g===g && s.damaged)this.place(g,c,f,u,v,cam,body,[s]);
        continue;
      }
      this.keys[g] = key; this['t' + g] = now; this.place(g, c, f, u, v, cam, body);
    }
    this.farStep(c, cam, body);
    this.ruins.update(cam,now);
    this.rest(eye, camW, body, now);
    this.env.near.update(eye, camW, body, alt);
    this.group.quaternion.copy(body.terrain.q); this.group.position.copy(this.base).applyQuaternion(body.terrain.q).sub(camW);
  }
  // The rocks nearest the camera, for the shade they leave on the ground.
  rest(cam, camW, body, now) {
    if (!this.near || now - this.restT > 250) { this.restT = now; const L = [], c = cam.clone().sub(this.base);
      for (const s of this.sets) if (s.stone && s.slope === 1 && s.bounds) for (let i = 0; i < s.n; i++) { const b = s.bounds, x = b[i * 4], y = b[i * 4 + 1], z = b[i * 4 + 2], r = (b[i * 4 + 3] - .15) / 1.08, d = Math.hypot(x - c.x, y - c.y, z - c.z) - r;
        if (r > .15 && d < 55) L.push([d / Math.sqrt(r), x, y, z, r * .8]); }
      this.near = L.sort((a, b) => a[0] - b[0]).slice(0, 16); }
    const u = body.terrain.u, v = V(); u.uRests.value = this.near.length;
    this.near.forEach((n, i) => { v.set(n[1], n[2], n[3]).add(this.base).applyQuaternion(body.terrain.q).sub(camW); u.uRest.value[i].set(v.x, v.y, v.z, n[4]); });
  }
  // Far trees: placed a little each frame (at most 3 ms), into a staging
  // buffer, and swapped in whole when done; again after 250 m of travel.
  farStep(c, cam, body) {
    if (!this.sets.some(s => s.lod)) return;
    if (this.farJob && this.farJob.base !== this.base) this.farJob = null;
    if (!this.farJob) { if (this.farC && this.farC.distanceTo(cam) < 120 && this.farB === this.base && this.farClr === this.clr) return;
      const [f, u, v] = dirFace(c.x, c.y, c.z); this.farC = cam.clone(); this.farB = this.base; this.farClr = this.clr; this.farJob = { base: this.base, it: this.farGen(f, u, v, cam.clone(), body) }; }
    const t0 = performance.now(); while (performance.now() - t0 < 3) if (this.farJob.it.next().done) { this.farJob = null; break; }
  }
  *farGen(f, u, v, cam, body) {
    const R = body.R, T = body.terrain, d = [0, 0, 0], o = {}, up = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), pos = V(), seed = body.P.seed, base = this.base, L = this.sets.filter(s => s.lod), c = cam.clone().normalize(), clr = this.clr;
    for (const s of L) { const n = Math.max(6, Math.round(R * 1.5708 / s.cell)), ci = Math.floor((u + 1) / 2 * n), cj = Math.floor((v + 1) / 2 * n), RR = s.rad, cap = s.m.instanceMatrix.count, st = s.stage ??= new Float32Array(cap * 16), cells = s.ring ? new Int32Array(cap * 2) : null; let k = 0, w = 0;
      for (let a = -RR; a <= RR && k < cap; a++) for (let b = -RR; b <= RR && k < cap; b++) { if ((++w & 63) === 0) yield; if (a * a + b * b > RR * RR) continue; const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const H = t => hash01(i, j, s.seedK * 10 + t, seed + f); if (H(0) > s.p || (s.ring && body.changes.objects[[s.seedK, f, i, j].join('/')])) continue;
        faceDir(f, -1 + (i + H(1)) * 2 / n, -1 + (j + H(2)) * 2 / n, d); up.set(d[0], d[1], d[2]);
        if ((clr && up.distanceTo(clr.d) * R < clr.r) || (!s.ring && up.distanceTo(c) * R <= s.far)) continue;
        if (s.reg) { const wv = noise(d[0] * R / 900, d[1] * R / 900, d[2] * R / 900, seed + s.reg[1]); if (wv < s.reg[0]) continue; }
        const h = T.hf(d[0], d[1], d[2], s.ring ? 2 : 3, o); if (body.P.sea && h < (s.wet ? 2.5 : .2)) continue;
        if (T.edits.holes.length && T.edits.holeDist(d[0] * (R + h), d[1] * (R + h), d[2] * (R + h)) < .4) continue;
        if (s.wet && (o.moist < s.wet[0] || o.moist > s.wet[1] || h > body.hs * .5)) continue;
        const sc = s.s[0] + (s.s[1] - s.s[0]) * Math.pow(H(3), s.pow); pos.copy(up).multiplyScalar(R + h - sc * (s.sink || 0));
        if (s.slope && s.slope < 1) { const e = 2.5 / R, h2 = T.hf(d[0] + e, d[1], d[2] + e, s.ring ? 3 : 2); if (Math.abs(h2 - h) > 3.5 * s.slope * 2) continue; }
        Q.setFromUnitVectors(Y, up); Q2.setFromAxisAngle(V((H(5) - .5) * (s.tilt || .08), 1, (H(6) - .5) * (s.tilt || .08)).normalize(), H(4) * 6.2832); Q.multiply(Q2); const sy = .85 + H(7) * .35; M.compose(pos, Q, V(sc, sc * sy, sc)); M.setPosition(pos.sub(base)); M.toArray(st, k * 16); if (cells) { cells[k * 2] = i; cells[k * 2 + 1] = j; } k++; }
      s.pending = k; s.nextCells = cells && { f, at: cells }; }
    if (this.base !== base) return;
    for (const s of L) { s.m.instanceMatrix.array.set(s.stage.subarray(0, s.pending * 16)); s.n = s.pending; s.cells = s.nextCells; s.keys = []; s.col = []; s.surfaces = []; this.finish(s); }
  }
  // After placement: the draw buffer, and the bounds for per-view culling.
  finish(s) {
    const M = new THREE.Matrix4(), pos = V();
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
      const radius=s.bounds[i*4+3]=geo.boundingSphere.radius*M.getMaxScaleOnAxis()*1.08+.15;
      s.extent.expandByPoint(pos.addScalar(-radius));
      s.extent.expandByPoint(pos.addScalar(2*radius));
    }
  }
  place(g, c, f, u, v, cam, body, sets=this.sets) {
    const R = body.R, T = body.terrain, d = [0, 0, 0], o = {}, up = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), pos = V(), memo = new Map(), reg = new Map(), seed = body.P.seed;
    for (const s of sets) if (s.g === g) { s.damaged=false; s.n = 0; s.keys=[]; s.col = []; s.surfaces = []; if (s.name) s.sites = []; const n = Math.max(6, Math.round(R * 1.5708 / s.cell)), ci = Math.floor((u + 1) / 2 * n), cj = Math.floor((v + 1) / 2 * n), RR = s.rad; s.centre = [f, ci, cj];
      for (let a = -RR; a <= RR; a++) for (let b = -RR; b <= RR; b++) { if (a * a + b * b > RR * RR) continue; const i = ci + a, j = cj + b; if (i < 0 || j < 0 || i >= n || j >= n || s.n >= s.m.instanceMatrix.count) continue; const H = t => hash01(i, j, s.seedK * 10 + t, seed + f); if (H(0) > s.p) continue;
        const identity=[s.seedK,f,i,j].join('/');
        if(body.changes.objects[identity])continue;
        faceDir(f, -1 + (i + H(1)) * 2 / n, -1 + (j + H(2)) * 2 / n, d); up.set(d[0], d[1], d[2]);
        if (s.reg) { const w = noise(d[0] * R / 900, d[1] * R / 900, d[2] * R / 900, seed + s.reg[1]); if (w < s.reg[0]) continue; }
        const h = T.hf(d[0], d[1], d[2], g === 1 && !s.name && !s.lod ? 6 : s.lod ? 3 : 2, o); if (body.P.sea && h < (s.wet ? 2.5 : .2)) continue;
        // Nothing grows or rests over a cavity (blast crater, cave mouth).
        if (T.edits.holes.length && T.edits.holeDist(d[0] * (R + h), d[1] * (R + h), d[2] * (R + h)) < .4) continue; if (s.wet && (o.moist < s.wet[0] || o.moist > s.wet[1] || h > body.hs * .5)) continue;
        if (this.clr && up.distanceTo(this.clr.d) * R < this.clr.r || this.clrs?.some(c => up.distanceTo(c.d) * R < c.r)) continue; const sc = s.s[0] + (s.s[1] - s.s[0]) * Math.pow(H(3), s.pow); pos.copy(up).multiplyScalar(R + h - sc * (s.sink || 0)); const dist = pos.distanceTo(cam); if (s.near && dist > s.near + sc * 2.5) continue; if (s.far && dist <= s.far + sc * 2.5) continue;
        if (s.slope && s.slope < 1) { const e = 2.5 / R, h2 = T.hf(d[0] + e, d[1], d[2] + e, 3); if (Math.abs(h2 - h) > 3.5 * s.slope * 2) continue; }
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
    if(camera.layers.isEnabled(0))this.grass?.filterView(planes);
    const sphere = new THREE.Sphere();
    for (const set of this.sets) {
      const {m,all,bounds,n}=set;
      if (!all || !n || !m.layers.test(camera.layers)) continue;
      const buffer=m.instanceMatrix;
      let count=0;
      // Trees the near ring is showing right now are left to it.
      const held=set.ring?.centre?.[0]===set.cells?.f && set.ring?.centre, at=set.cells?.at, rr=set.rad && set.ring ? set.ring.rad**2 : 0;
      for(let i=0;i<n;i++) {
        if(held && (at[2*i]-held[1])**2+(at[2*i+1]-held[2])**2<=rr) continue;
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
  // What lies around: { kind, m, turn }, kind an icon name.
  guide(position, forward, up, ship, cave) {
    if (!this.base || !this.body?.terrain) return [];
    const T = this.body.terrain;
    const local = position.clone().sub(this.body.pos).applyQuaternion(T.qi).sub(this.base);
    const right = V().crossVectors(forward,up).normalize();
    const ahead = V().crossVectors(up,right);
    const bearing = delta => Math.atan2(delta.dot(right), delta.dot(ahead)); // clockwise from ahead
    const rows = [];
    for (const set of this.sets) if (set.sites?.length) {
      let nearest = set.sites[0];
      for (const p of set.sites) if (p.distanceToSquared(local)<nearest.distanceToSquared(local)) nearest=p;
      const delta = nearest.clone().sub(local).applyQuaternion(T.q);
      rows.push({ kind:'vent', name:set.name, m:delta.length(), turn:bearing(delta) });
    }
    if (cave) { const delta=V(cave[0],cave[1],cave[2]).sub(this.base).sub(local).applyQuaternion(T.q); rows.push({ kind:'cave', name:'Cave entrance', m:delta.length(), turn:bearing(delta) }); }
    const home=ship.clone().sub(position);
    rows.push({ kind:'ship', name:'Ship', m:home.length(), turn:bearing(home) });
    return rows;
  }
  // push a sphere (body-relative position, radius) out of every solid thing; returns the strongest contact normal
  collide(pW, rad, minR = 0) { const T = this.body?.terrain; if (!T) return null; const p = pW.clone().applyQuaternion(T.qi), h = this.collideB(p, rad, minR); pW.copy(p.applyQuaternion(T.q)); return h && h.applyQuaternion(T.q); }
  collideB(p, rad, minR = 0) { if (!this.group.visible || !this.base) return null; const q = V(); let hit = this.ruins?.collide(p,rad) || this.posts?.(p, rad) || null;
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
