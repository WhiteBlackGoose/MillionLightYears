// A tail-sitting transfer ship. Distances are in model units, +Z points aft.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { add, clock, V } from './glsl.js';
import { Interior, SCALE, H, Y0, hullN, WIN, SEG, BIG } from './interior.js';
import { nanoGlass } from './glass-tube.js';

const PI = Math.PI, TAU = 2 * PI, signs = [1, -1];
const ease = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k));
const radial = (a, r, z) => V(Math.cos(a) * r, Math.sin(a) * r, z);
const aftAxis = V(0, 0, 1);
const white = 0xe6e5dc, pearl = 0xb4bfca, orange = 0xf05a23, charcoal = 0x303b49;
const carbon = 0x101822, steel = 0x8293a5, silver = 0xe1e6e9, gold = 0xe8a447;
const copper = 0xbe693e, oxide = 0x675469, ice = 0x83dcff;

export function finish(metalness, roughness, options = {}) {
  return new THREE.MeshStandardMaterial({ metalness, roughness, vertexColors: true, ...options });
}

// Staggered tiles in cylindrical coordinates. Filter out the fasteners and
// then the seams as they fall below a pixel, especially in the chase camera.
function armour() {
  const mat = finish(.27, .43, { side: THREE.DoubleSide });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vPlate;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvPlate = position;');
    shader.fragmentShader = 'varying vec3 vPlate;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', /* glsl */`#include <color_fragment>
      vec2 tile = vec2(atan(vPlate.y, vPlate.x) * (32.0 / 6.2831853), vPlate.z * 5.78);
      float px = max(.001, max(fwidth(tile.x), fwidth(tile.y)));
      tile.x += .5 * mod(floor(tile.y), 2.);
      vec2 cell = floor(tile);
      float tint = fract(52.982 * fract(dot(cell, vec2(.06711, .00584))));
      vec2 edge = .5 - abs(fract(tile) - .5);
      float dist = min(edge.x, edge.y);
      float seam = 1. - smoothstep(.007, .019 + px, dist);
      float bolt = 1. - smoothstep(.009, .021 + px, length(edge - .064));
      float relief = (seam * .65 + bolt * .58) * (1. - smoothstep(.02, .19, px));
      diffuseColor.rgb *= (1. - relief) * (1. + (tint - .5) * .19 * (1. - smoothstep(.3, 1., px)));
      `).replace('#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor += relief * .21;');
  };
  return mat;
}

// Fine machining marks on titanium, with the grain along the stock.
export function titanium() {
  const mat = finish(.76, .33, { side: THREE.DoubleSide });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float vGrain;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvGrain = dot(position, vec3(197., 281., 9.));');
    shader.fragmentShader = 'varying float vGrain;\n' + shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
      float brushed = fract(52.982 * fract(floor(vGrain) * .06711));
      roughnessFactor += (brushed - .5) * .14 * (1. - smoothstep(.3, 1., fwidth(vGrain)));`);
  };
  return mat;
}

function mesh(parent, geometry, material, position = V()) {
  const obj = new THREE.Mesh(geometry, material);
  obj.position.copy(position);
  parent.add(obj);
  return obj;
}

function pivot(parent, position, angle = 0) {
  const p = new THREE.Group();
  p.position.copy(position);
  p.rotation.z = angle;
  parent.add(p);
  return p;
}

// Bake each rigid assembly into one indexed mesh per finish. A local frame
// lets the same tools build a radial hatch, a nacelle or a moving hinge.
function batch(parent, name, standard) {
  const bins = new Map();
  function frame(matrix) {
    function put(geometry, color, material = standard) {
      geometry.applyMatrix4(matrix);
      geometry.deleteAttribute('uv');
      const c = new THREE.Color(color), colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i);
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      if (!bins.has(material)) bins.set(material, []);
      bins.get(material).push(geometry);
    }
    function box(c, x, y, z, w, h, l, m) {
      put(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c, m);
    }
    function rod(c, a, b, r, end = r, n = 8, m) {
      const axis = b.clone().sub(a);
      const cylinder = new THREE.CylinderGeometry(end, r, axis.length(), n);
      cylinder.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize()));
      put(cylinder.translate(...a.clone().lerp(b, .5)), c, m);
    }
    function drum(c, z, l, r, end = r, n = 32, m) {
      put(new THREE.CylinderGeometry(end, r, l, n).rotateX(PI / 2).translate(0, 0, z), c, m);
    }
    function ring(c, z, r, t, n = 32, m) {
      put(new THREE.TorusGeometry(r, t, 6, n).translate(0, 0, z), c, m);
    }
    function pipe(c, path, r, m) {
      put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), path.length * 3, r, 6), c, m);
    }
    function at(position, rotation = 0) {
      const local = typeof rotation === 'number' ? new THREE.Matrix4().makeRotationZ(rotation)
        : new THREE.Matrix4().makeRotationFromQuaternion(rotation);
      return frame(matrix.clone().multiply(local.setPosition(position)));
    }
    return { put, box, drum, rod, pipe, ring, at };
  }
  function flush() {
    for (const [material, parts] of bins) {
      const geo = mergeGeometries(parts);
      mesh(parent, geo, material).name = name;
    }
    bins.clear();
  }
  function instances(material, count) {
    const parts = new THREE.InstancedMesh(mergeGeometries(bins.get(material)), material, count);
    parts.name = name;
    parts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(parts);
    return parts;
  }
  return { ...frame(new THREE.Matrix4()), flush, instances };
}

// Loft a sequence of circular or elliptical sections, including partial
// sectors with rolled lips. The section list runs from nose to tail.
function skin(rows, segments, a0 = 0, a1 = TAU) {
  const positions = [], indices = [];
  rows.forEach(([z, w, h = w], i) => {
    for (let j = 0; j <= segments; ++j) {
      const a = a0 + (a1 - a0) * j / segments;
      positions.push(w * Math.cos(a), h * Math.sin(a), z);
      if (i && j) {
        const k = i * (segments + 1) + j, p = k - segments - 1;
        indices.push(p - 1, p, k - 1, p, k, k - 1);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function section(z, offset = 0) {
  const n = hullN(z);
  // Extra nose insulation preserves clearance through the full vibration cycle.
  offset += .011 * Math.max(0, (-z - 4.9) / 1.7);
  return [z, .826 * n + offset, .748 * n + offset];
}

function onHull(z, a, offset) {
  const [, w, h] = section(z, offset);
  return V(Math.cos(a) * w, Math.sin(a) * h, z);
}

// Close the return between a flat window frame (or canopy edge) and
// the curved shell. Subdivide long edges so chords stay outside the cabin.
function surround(path) {
  const pos = [], idx = [];
  for (const p of path) {
    const [, w, h] = section(p.z, -.002);
    const scale = 1 / Math.hypot(p.x / w, p.y / h);
    const k = pos.length / 3;
    pos.push(p.x, p.y, p.z, p.x * scale, p.y * scale, p.z);
    if (k) idx.push(k - 2, k, k - 1, k - 1, k, k + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function pressureVessel(b, mats) {
  const { tile, metal, glass, light, windows } = mats;
  // 96 sides and 0.05-unit axial steps leave a margin even
  // between samples on the steep, narrow tip of the pressure vessel.
  b.put(skin(Array.from({ length: 193 }, (_, i) => section(-6.601 + i * 9.602 / 192)), 96), charcoal);
  b.drum(steel, -6.616, .03, .038, .064);
  b.drum(carbon, 3.011, .02, .546);
  b.drum(silver, -6.693, .135, .009, .025, 12);
  b.ring(gold, -6.637, .024, .006, 12);

  // Removable, bevel-edged arc plates. Leave a dark belt at each
  // panoramic deck and a service channel down each quadrant.
  function belt(from, to, depth, count, color, material = tile) {
    const rows = [section(from)];
    const steps = Math.ceil((to - from) / .16);
    const lip = Math.min(.017, (to - from) * .24);
    for (let i = 0; i <= steps; i++)
      rows.push(section(from + lip + (to - from - lip * 2) * i / steps, depth));
    rows.push(section(to));
    for (let j = 0; j < count; j++) {
      const gap = count === 1 ? 0 : .012;
      const tint = typeof color === 'function' ? color(j) : color;
      b.put(skin(rows, 96 / count, TAU * j / count + gap, TAU * (j + 1) / count - gap), tint, material);
    }
  }
  belt(-6.56, -6.13, .015, 4, steel, metal);
  belt(-6.12, -5.99, .02, 1, orange);
  belt(-5.98, -5.62, .022, 8, white);
  belt(-5.61, -4.65, .021, 8, pearl);
  belt(-4.37, -3.96, .018, 8, white);
  belt(-3.66, -3.26, .028, 8, pearl);
  belt(-3.24, -2.29, .026, 8, i => i % 4 === 3 ? pearl : white);
  belt(-2.28, -2.22, .038, 1, copper, metal);
  belt(-1.94, -1.84, .04, 8, orange);
  belt(-1.82, -1.09, .033, 8, white);
  belt(-1.07, -.89, .04, 8, steel, metal);
  belt(-.87, .18, .032, 12, i => i % 3 === 1 ? charcoal : white);
  belt(.24, .33, .05, 1, gold, metal);
  belt(.36, 1.16, .042, 12, i => i % 3 === 1 ? steel : pearl);
  belt(1.19, 1.59, .037, 8, white);
  belt(1.61, 1.77, .05, 8, orange);
  belt(1.8, 2.36, .051, 12, i => i % 3 === 1 ? charcoal : white);
  belt(2.42, 2.84, .032, 16, steel, metal);

  // Same strip centres, orientation and dimensions as the walkable decks.
  WIN.forEach((w, i) => {
    const big = BIG.includes(i), z = -(Y0 + (i + (big ? .45 : .43)) * H) / SCALE, n = hullN(z);
    for (const sg of w) {
      const a = (sg + .5) / SEG * Math.PI * 2, x = Math.sin(a), y = Math.cos(a);
      const px = x * .83 * 1.06 * n, py = y * .74 * 1.08 * n;
      const width = (big ? 4.6 : 2.4) / SCALE, height = (big ? 2.55 : 1.6) / SCALE;
      const port = b.at(V(px, py, z), Math.atan2(py, px) + PI / 2);
      port.box(0x503225, 0, 0, 0, width, .03, height, windows);
      const rim = [];
      const yaw = Math.atan2(py, px);
      for (const s of signs) {
        for (let k = 0; k <= 8; k++) {
          const u = s * width * (k / 8 - .5);
          rim.push(V(px - Math.sin(yaw) * u, py + Math.cos(yaw) * u, z + s * height * .5));
        }
      }
      b.put(surround([...rim, rim[0]]), charcoal);
      for (const s of signs) {
        port.box(carbon, 0, -.006, s * height * .5, width, .035, .016);
        port.box(steel, s * width * .48, -.005, 0, .014, .032, height);
      }
      const bars = big ? 5 : 2;
      for (let k = 1; k < bars; k++)
        port.box(charcoal, width * (k / bars - .5), -.017, 0, .009, .009, height);
    }
  });

  // Smoked observation blister with a swept crown and divided windscreen.
  const crown = [[-5.81, .026], [-5.59, .094], [-5.15, .16], [-4.86, .139], [-4.68, .035]];
  const windscreen = crown.map(([z, d]) => {
    const [, w, h] = section(z, .028);
    return [z, w + d * .26, h + d];
  });
  b.put(skin(windscreen, 28, .54, PI - .54), 0x215171, glass);
  for (const a of [.54, 1.07, PI / 2, PI - 1.07, PI - .54]) {
    const path = windscreen.map(([z, w, h]) => V(Math.cos(a) * w, Math.sin(a) * h, z));
    b.pipe(steel, path, .014);
    if (a === .54 || a === PI - .54) b.put(surround(path), charcoal);
  }
  for (const [z, w, h] of [windscreen[0], windscreen.at(-1)]) {
    const path = Array.from({ length: 29 }, (_, j) => {
      const a = .54 + (PI - 1.08) * j / 28;
      return V(Math.cos(a) * w, Math.sin(a) * h, z);
    });
    b.put(surround(path), charcoal);
    b.put(skin([[z - .012, w, h], [z, w + .014, h + .014], [z + .012, w, h]], 28, .54, PI - .54), gold);
  }

  // External cable trays, expansion joints and engine skirt stiffeners.
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    // The ventral tray stops above the airlock door.
    for (const [z0, z1] of [[-3.22, -2.31], [-1.8, i === 6 ? -1.22 : -.9], [.35, 1.17], [1.79, 2.95]]) {
      const path = Array.from({ length: 6 }, (_, j) => onHull(z0 + (z1 - z0) * j / 5, a, .043));
      b.pipe(i % 2 ? steel : copper, path, .026);
      for (const pt of [path[1], path[4]]) b.at(pt, a).box(silver, 0, 0, 0, .064, .076, .035);
    }
    for (const s of signs) {
      const angle = a + s * .127;
      b.pipe(s === 1 ? gold : oxide, [1.83, 2.35, 2.47, 2.8, 2.98].map(z => onHull(z, angle, .048)), .018);
    }
    const rack = b.at(onHull(.73, a + .39, .041), a + .39);
    rack.box(carbon, 0, 0, 0, .048, .214, .58);
    for (let j = 0; j < 11; j++)
      rack.box(j % 4 ? steel : gold, .027, 0, (j - 5) * .049, .042, .19, .021);
    rack.box(ice, .036, 0, -.271, .018, .142, .014, light);
  }
}

function systems(b, { light, glass }) {
  // Opposed hard docks. The ventral one serves the cargo airlock.
  for (const s of signs) {
    const z = s < 0 ? 1.37 : -.42;
    const port = b.at(V(0, s * .745, z), new THREE.Quaternion().setFromUnitVectors(aftAxis, V(0, s, 0)));
    port.drum(charcoal, .045, .09, .246, .203, 12);
    port.ring(gold, .08, .193, .019);
    port.drum(steel, .098, .032, .18);
    port.drum(carbon, .116, .012, .146);
    port.drum(pearl, .124, .012, .125, .125, 12);
    port.box(charcoal, 0, 0, .131, .012, .25, .009);
    port.ring(silver, .133, .157, .012);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      const dog = port.at(radial(a, .177, .119), a);
      dog.box(i % 3 ? steel : orange, 0, 0, 0, .05, .039, .05);
      dog.drum(i % 3 ? carbon : ice, .028, .009, .011, .011, 8, i % 3 ? undefined : light);
    }
    for (const k of signs) port.box(gold, k * .031, 0, .14, .011, .071, .013);
  }

  // Phased-array mast, telemetry whips and two gimballed optical heads.
  const mast = b.at(V(0, .757, 1.31));
  mast.box(steel, 0, .048, 0, .23, .14, .305);
  mast.rod(silver, V(0, .09, 0), V(0, .405, 0), .052, .023);
  mast.box(charcoal, 0, .293, 0, .45, .123, .052);
  for (let i = -5; i <= 5; i++)
    mast.box(i % 2 ? gold : copper, .039 * i, .293, 0, .033, .101, .063);
  for (const s of signs) {
    mast.rod(steel, V(s * .063, .121, .08), V(s * .176, .48 + s * .083, .151), .013, .005);
    const head = b.at(onHull(-2.63, PI / 2 + s * .31, .038), s * .31);
    head.box(steel, 0, .025, 0, .157, .079, .228);
    head.put(new THREE.SphereGeometry(.089, 18, 12).translate(0, .085, 0), white);
    const lens = head.at(V(0, .102, -.077));
    lens.drum(carbon, 0, .051, .059, .063, 16);
    lens.ring(gold, -.026, .047, .007, 16);
    lens.put(new THREE.SphereGeometry(.042, 16, 8).scale(1, 1, .52).translate(0, 0, -.024), ice, glass);
    lens.box(ice, 0, -.053, -.03, .028, .009, .007, light);
  }
}

// Paired booster spines, built around a forward braking motor and a
// radiator hinge. Open truss bays expose the crossfeed and return lines.
function booster(b, s, { tile, light, foil }) {
  const x = s * 1.49;
  const pod = b.at(V(x, 0, 0));
  const profile = [[-2.56, .198], [-2.27, .244], [-1.44, .269], [-1.35, .249],
    [-.72, .246], [-.46, .344], [.4, .394], [1.32, .408], [1.96, .383], [2.36, .302]];
  pod.put(skin(profile, 40), charcoal);
  pod.drum(carbon, -2.556, .012, .198);
  pod.drum(steel, 2.36, .04, .305);
  for (const [front, aft, r0, r1, c] of [
    [-2.54, -2.34, .209, .253, orange], [-2.32, -1.48, .256, .292, white],
    [-.66, -.36, .302, .382, pearl], [-.34, .37, .383, .423, white],
    [.54, 1.26, .425, .444, white], [1.28, 1.47, .44, .436, orange],
    [1.49, 1.97, .435, .41, pearl], [2.02, 2.29, .398, .334, steel]
  ]) {
    for (let j = 0; j < 8; j++) {
      const a = j * PI / 4;
      pod.put(skin([[front, r0 - .033], [front + .027, r0], [aft - .028, r1], [aft, r1 - .034]],
        6, a + .028, a + PI / 4 - .028), j === 5 ? steel : c, tile);
    }
  }
  // Two insulated manifolds under the longitudinal fuel lines.
  for (const start of [-1.411, -1.032]) {
    const folds = Array.from({ length: 13 }, (_, j) =>
      [start + .028 * j, .252 + .006 * Math.sin(2.42 * j)]);
    pod.put(skin(folds, 32), gold, foil);
  }
  for (const z of [-1.425, -1.28, -.835, -.73]) pod.ring(gold, z, .268, .024);
  for (let j = 0; j < 16; j++) {
    const a = j * TAU / 16;
    pod.rod(j % 2 ? copper : steel, radial(a, .264, -1.42), radial(a, .264, -.72), .023);
    const channel = pod.at(radial(a, .41, .45), a);
    channel.box(steel, 0, 0, 0, .049, .066, .163);
    channel.box(ice, .026, 0, 0, .008, .041, .095, light);
    pod.rod(j % 2 ? copper : silver, radial(a, .38, 2.01), radial(a, .312, 2.39), .017);
  }
  for (const k of signs) {
    // Recessed service panels with a stencilled vehicle number.
    const hatch = pod.at(V(0, .279 * k, -1.879), k * PI / 2);
    hatch.box(charcoal, 0, 0, 0, .034, .181, .481);
    hatch.box(pearl, .017, 0, 0, .012, .156, .45);
    for (const j of signs) {
      hatch.box(steel, .024, j * .058, -.082, .009, .015, .124);
      hatch.box(carbon, .024, j * .046, .114, .009, .013, .116);
    }
    for (const dz of [.059, .169]) hatch.box(carbon, .024, -.023, dz, .009, .051, .012);
    hatch.box(carbon, .024, 0, .114, .009, .013, .116);
    hatch.box(carbon, .024, .023, .059, .009, .051, .012);
    hatch.box(orange, .024, 0, -.169, .01, .154, .026);
    const flank = pod.at(V(0, .41 * k, .898), k * PI / 2);
    flank.box(charcoal, .012, 0, 0, .061, .212, .567);
    for (let j = -4; j <= 4; j++) flank.box(steel, .049, 0, j * .056, .04, .185, .025);
    flank.box(orange, .043, 0, .262, .028, .198, .031);
    for (const z of [-.18, 1.17]) {
      b.rod(steel, V(s * .867, k * .125, z - .24), V(s * 1.31, k * .171, z + .18), .076);
      b.rod(white, V(s * .808, k * .13, z + .217), V(s * 1.318, k * .163, z + .21), .063);
    }
    b.pipe(gold, [V(s * .689, k * .07, -2.51), V(s * .942, k * .069, -2.17),
      V(s * 1.046, k * .071, -1.46), V(s * 1.325, k * .09, -1.25)], .028);
    b.rod(steel, V(s * .684, k * .062, -2.84), V(s * 1.32, k * .086, -1.71), .053, .088);
  }
  b.box(charcoal, s * 1.036, 0, .45, .421, .17, 1.842);
  for (let j = 0; j < 9; j++)
    b.box(j % 3 ? pearl : steel, s * 1.023, 0, j * .193 - .31, .41, .223, .176);
  b.rod(steel, V(s * 1.888, 0, -.82), V(s * 1.888, 0, 1.45), .067);
  for (const z of [-.741, -.341, .39, 1.2]) pod.box(pearl, s * .329, 0, z, .178, .18, .133);
}

function radiator(body, s, metal) {
  const hinge = pivot(body, V(s * 1.888, 0, 0));
  const b = batch(hinge, 'Heat exchanger', metal);
  // Individual hollow panels between a swept leading spar and tip rail.
  const leading = u => -.822 + u * 1.126;
  const trailing = u => 1.365 + u * .377;
  for (let j = 0; j < 10; j++) {
    const u = (j + .5) / 10, x = s * u * .676, z0 = leading(u), z1 = trailing(u);
    b.box(j % 3 ? 0x203953 : 0x344c65, x, 0, (z0 + z1) * .5, .063, .055, z1 - z0);
    for (const k of signs) {
      b.box(copper, x + s * .026, k * .029, (z0 + z1) * .5, .007, .01, z1 - z0);
      for (let i = 1; i < 7; i++)
        b.box(steel, x, k * .028, z0 + (z1 - z0) * i / 7, .066, .01, .014);
    }
  }
  for (const edge of [leading, trailing]) {
    b.rod(white, V(0, 0, edge(0)), V(s * .676, 0, edge(1)), .062, .038);
    for (const k of signs) b.rod(gold, V(0, k * .056, edge(0)), V(s * .676, k * .037, edge(1)), .01);
  }
  b.box(white, .66 * s, 0, 1.006, .073, .09, 1.5);
  b.box(orange, .66 * s, 0, 1.519, .079, .098, .185);
  const tip = V(s * .675, 0, 1.773);
  b.flush();
  const lamp = mesh(hinge, new THREE.SphereGeometry(.038, 10, 8), new THREE.MeshStandardMaterial({
    emissive: s > 0 ? 0xff2411 : 0x16ff86, emissiveIntensity: 5
  }), tip);
  return { hinge, s, tip, lamp };
}

// A common drive head and folding bay for all three pairs. The .64 hinge
// pitch leaves room for the rails to meet at an acute angle when parked.
const bay = .64, boom = .84;
function solarArrays(body, frame, metal) {
  const carrier = pivot(body, V());
  const stations = [
    // The forward saddle straddles the spine between the observation decks.
    { x: 1.13, y: .24, z: -2.94, count: 8, fan: .95, sweep: -.09, tilt: .69 },
    { x: 2.03, y: 0, z: -1.18, count: 10, fan: .04, sweep: -.17, tilt: .8 },
    { x: 2.29, y: -.64, z: 1.24, count: 6, fan: -.92, sweep: -.12, tilt: .76 }
  ];
  let count = 0;
  for (const { x, y, z, count: n } of stations) {
    count += 2 * n;
    for (const s of signs) {
      const fork = frame.at(V(s * x, y, z));
      // Two load paths from the hull or pod to each cheek of the fork.
      // Keep the aft saddle beneath the full sweep of the heat exchanger.
      const aft = z > 0;
      const foot = V(s * (aft ? 1.75 : y ? .65 : 1.8), aft ? -.29 : 0, z);
      const base = frame.at(foot);
      base.box(charcoal, 0, 0, 0, .17, .18, .32);
      for (const k of signs) {
        const joint = V(s * (x - .115), y + k * .15, z);
        for (const j of signs) {
          const anchor = V(foot.x, foot.y + k * .064, z + j * .138);
          frame.rod(j > 0 ? pearl : steel, anchor, joint, .048, .04);
        }
        fork.box(pearl, -s * .079, k * .15, 0, .31, .052, .19);
        fork.rod(gold, V(0, k * .176, 0), V(0, k * .2, 0), .082, .082, 16);
        fork.rod(carbon, V(0, k * .2, 0), V(0, k * .211, 0), .047);
      }
      fork.rod(steel, V(0, -.18, 0), V(0, .18, 0), .112, .112, 16);
    }
  }

  // Box truss with a flared, banded torque tube and twin diagonal webs.
  const arm = batch(carrier, 'Solar truss', metal);
  arm.rod(steel, V(), V(.34, 0, 0), .104, .068, 16);
  arm.rod(orange, V(.135, 0, 0), V(.206, 0, 0), .105, .105, 16);
  arm.rod(gold, V(.235, 0, 0), V(.272, 0, 0), .087, .087, 16);
  for (const k of signs) {
    arm.rod(silver, V(.23, 0, 0), V(.38, k * .105, 0), .045, .032);
    for (const j of signs) {
      arm.rod(pearl, V(.32, k * .091, j * .055), V(boom, k * .074, j * .025), .023, .017);
      for (let i = 0; i < 3; i++) {
        const x = .34 + i * .16, h = i % 2 ? -.082 : .082;
        arm.rod(j > 0 ? steel : copper, V(x, j * h, k * .039), V(x + .16, -j * h, k * .039), .013);
      }
    }
  }
  arm.box(steel, boom, 0, 0, .046, .205, .067);
  const arms = arm.instances(metal, stations.length * 2);

  // Hexagonal arrays: each wing a cluster of 19 hex tiles (a centre and two
  // rings) in the finish and blues of the heat-exchanger panels on the
  // thrusters, copper-rimmed, with steel bars. Stowed, the tiles fold in
  // ring by ring, outer ring first, and stack into a hex column on the hub.
  const HEX = [];
  for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) { const k = -q - r; if (Math.abs(k) > 2) continue;
    HEX.push({ x: Math.sqrt(3) * 1.07 * (q + r / 2), y: 1.5 * 1.07 * r, ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(k)) }); }
  HEX.sort((a, b) => a.ring - b.ring || Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
  const hexGeo = (rr, t) => new THREE.CylinderGeometry(rr, rr, t, 6).rotateX(PI / 2);
  const tile = c => { const b = batch(carrier, 'Solar array', metal);
    b.put(hexGeo(1.06, .02), copper);
    b.put(hexGeo(.97, .045), c);
    for (const zf of [1, -1]) {
      for (const y of [-.42, 0, .42]) b.box(steel, 0, y, zf * .026, 1.62 - Math.abs(y) * 1.1, .035, .012);
      b.box(steel, 0, 0, zf * .027, .035, 1.85, .012);
    }
    return b; };
  const rhs = [.47, .57, .45], extra = [0, 1.1, 0], per = HEX.length;
  const kind = HEX.map((_, i) => i % 3 === 1 ? 1 : 0);
  const na = kind.filter(k => !k).length, nb = per - na;
  count = stations.length * 2 * per;
  const tA = tile(0x203953).instances(metal, stations.length * 2 * na), tB = tile(0x344c65).instances(metal, stations.length * 2 * nb);
  // Yoke and hub: from the truss head out to the cluster's centre.
  const yk = batch(carrier, 'Solar yoke', metal);
  for (const k of signs) yk.rod(steel, V(0, k * .05, 0), V(1, k * .02, 0), .026, .02, 6);
  yk.rod(orange, V(.47, 0, 0), V(.53, 0, 0), .05, .05, 12);
  const yokes = yk.instances(metal, stations.length * 2);
  const hb = batch(carrier, 'Solar hub', metal);
  hb.put(hexGeo(.2, .2).translate(0, 0, -.06), gold); hb.rod(steel, V(0, 0, .04), V(0, 0, .1), .09, .07, 6);
  const hubs = hb.instances(metal, stations.length * 2);
  // shipContacts skips instances. Share one simple slab for the walker
  // and camera probes, outside the render passes.
  const contacts = pivot(carrier, V());
  contacts.visible = false; contacts.userData.solid = true;
  const slab = new THREE.BoxGeometry(1.7, 1.7, .05);
  for (let i = 0; i < count; i++) mesh(contacts, slab, metal).matrixAutoUpdate = false;
  // The trusses, yokes and hubs are solid too: a box per part.
  const beamGeo = [new THREE.BoxGeometry(.4, .22, .22).translate(.2, 0, 0), new THREE.BoxGeometry(1, .12, .06).translate(.5, 0, 0), new THREE.CylinderGeometry(.2, .2, .16, 8).rotateX(PI / 2)];
  const beams = Array.from({ length: stations.length * 2 }, () => beamGeo.map(g => { const q = mesh(contacts, g, metal); q.matrixAutoUpdate = false; return q; }));
  // The instances move inside this fixed envelope. Never cull an open
  // wing against a bounding sphere computed while it was folded.
  for (const part of [arms, tA, tB, yokes, hubs]) part.boundingSphere = new THREE.Sphere(V(), 14);

  // Stowed, the tiles become hull armour: hex-lattice slots over the upper
  // and lower flanks of the core, from the nose taper back to the pods.
  // One side's slots, mirrored for the other.
  const rcAt = z => Math.min(.94, .52 + (z + 4.5) * .21) + .1;
  const slotsFor = n => { for (let r = .3; r > .12; r -= .005) {
      const out = [], cp = Math.sqrt(3) * r * 1.05, rp = 1.5 * r * 1.05;
      for (let row = 0; ; row++) { const z = -4.45 + row * rp; if (z > -.85) break;
        const rc = rcAt(z), off = row % 2 ? cp / 2 : 0;
        for (const dir of [1, -1]) for (let u = .38 + off; u / rc < 1.28; u += cp) { const phi = dir * u / rc; out.push({ phi, z, rc, r }); } }
      if (out.length >= n) return out.sort((a, b) => a.z - b.z || Math.abs(a.phi) - Math.abs(b.phi)).slice(0, n);
    } };
  const slots = slotsFor(stations.length * per);
  const angles = new THREE.Euler(0, 0, 0, 'YXZ');
  const root = new THREE.Matrix4(), m = new THREE.Matrix4(), t = new THREE.Matrix4(), sc = new THREE.Matrix4(), hubM = new THREE.Matrix4();
  const Z = V(0, 0, 1), ax = V(), sunC = V(0, 0, 1), sunL = V(), cq = new THREE.Quaternion(), gq = new THREE.Quaternion(), id = new THREE.Quaternion();
  const pA = V(), qA = new THREE.Quaternion(), sA = V(), pB = V(), qB = new THREE.Quaternion(), sB = V(), basis = new THREE.Matrix4(), xb = V(), yb = V(), zb = V();
  const ss = THREE.MathUtils.smoothstep;
  let last = -1, lastSun = V(9, 9, 9);
  // stow: 0 deployed, 1 hull armour. sun: direction to the star, world space.
  const zr = V(), gq2 = new THREE.Quaternion(), nz = V(), cen = V(), RC = 2.6;
  let lastFloor = Infinity;
  // Per array (station i, side k at index i * 2 + k): how far it is out
  // (spread) and how squarely its cells face the star, area-weighted.
  const exposure = new Float32Array(stations.length * 2), lastStow = new Float32Array(stations.length * 2).fill(-1), sunW = V();
  const fold = (stows, sun, floor = Infinity) => {
    if (sun) { carrier.getWorldQuaternion(cq).invert(); sunC.copy(sun).applyQuaternion(cq).normalize(); }
    if (stows.every((v, k) => v === lastStow[k]) && sunC.distanceTo(lastSun) < .002 && floor === lastFloor) return exposure;
    lastStow.set(stows); lastSun.copy(sunC); lastFloor = floor;
    let ia = 0, ib = 0, ic = 0, hub = 0;
    for (let i = 0; i < stations.length; i++) {
      const { x, y, z, fan, sweep, tilt } = stations[i], rh = rhs[i];
      for (let side = 0; side < 2; side++) {
        const s = signs[side], open = ss(1 - stows[i * 2 + side], .01, .99);
        // The aft pack clears first. Swing the truss before the tiles leave
        // the hull so that each station has a clear path past its neighbour.
        const start = (2 - i) * .14;
        const swing = ss(open, start, start + .46);
        const spread = ss(open, start + .2, start + .72);
        const yaw = PI / 2 + (sweep - PI / 2) * swing;
        // The yoke telescopes out as the tiles come off the hull.
        const reach = boom + (rh * 4.6 + .12 + extra[i]) * (.25 + .75 * spread);
        angles.set(-tilt * swing, s * yaw, s * fan * swing);
        root.makeRotationFromEuler(angles).setPosition(s * x, y, z);
        if (s < 0) root.multiply(m.makeRotationY(PI));
        arms.setMatrixAt(hub, root);
        yokes.setMatrixAt(hub, m.copy(root).multiply(t.makeTranslation(boom, 0, 0)).multiply(sc.makeScale(reach - boom, 1, 1)));
        beams[hub][0].matrix.copy(root); beams[hub][1].matrix.copy(m);
        // Gimbal at the hub: the cluster faces the star (either face works,
        // both carry cells), easing in as it spreads.
        sunL.copy(sunC).applyQuaternion(cq.setFromRotationMatrix(root).invert());
        if (sunL.z < 0) sunL.negate();
        gq.setFromUnitVectors(Z, sunL);
        if (floor < Infinity) {
          // Lowest point of the disc: centre + radius * sin(tilt from level).
          // Turn toward level (cells to the sky) until it clears the floor.
          zr.set(0, 0, 1).applyQuaternion(cq); if (zr.dot(sunL) < 0) zr.negate();
          gq2.setFromUnitVectors(Z, zr);
          cen.set(reach, 0, 0).applyMatrix4(root);
          const low = q => { nz.set(0, 0, 1).applyQuaternion(q).applyQuaternion(cq.clone().invert()); return cen.z + RC * rh * Math.sqrt(Math.max(0, 1 - nz.z * nz.z)); };
          const g0 = gq.clone();
          if (low(gq) > floor) {
            let a = 0, b = 1; // the least turn that clears it, or level
            for (let k = 0; k < 9; k++) { const c = (a + b) / 2; if (low(gq.copy(g0).slerp(gq2, c)) > floor) a = c; else b = c; }
            gq.copy(g0).slerp(gq2, b);
          }
        }
        gq.slerp(id, 1 - spread);
        hubM.copy(root).multiply(t.makeTranslation(reach, 0, 0)).multiply(t.makeRotationFromQuaternion(gq));
        // Both faces carry cells: |cos| of the cluster normal to the star.
        sunW.set(0, 0, 1).applyQuaternion(gq).applyQuaternion(cq.clone().setFromRotationMatrix(root));
        exposure[i * 2 + side] = spread * Math.abs(sunW.dot(sunC));
        beams[hub][2].matrix.copy(hubM);
        hubs.setMatrixAt(hub++, hubM);
        HEX.forEach((h, k) => {
          // Outer ring leaves the hull last and returns first.
          const c = 1 - ss(spread, (2 - h.ring) * .2, (2 - h.ring) * .2 + .6);
          // Deployed pose in the cluster.
          m.copy(hubM).multiply(t.makeTranslation(h.x * rh, h.y * rh, .05)).multiply(sc.makeScale(rh, rh, 1));
          m.decompose(pA, qA, sA);
          // Armour pose: radial normal, pointing along the hull axis.
          // Mirrored across the hull's vertical plane for the port side.
          const sl = slots[i * per + k], ang = s > 0 ? sl.phi : PI - sl.phi;
          zb.set(Math.cos(ang), Math.sin(ang), 0); yb.set(0, 0, 1); xb.crossVectors(yb, zb);
          basis.makeBasis(xb, yb, zb); qB.setFromRotationMatrix(basis);
          pB.set(zb.x * sl.rc, zb.y * sl.rc, sl.z); sB.set(sl.r, sl.r, .7);
          // The flight between: an arc out and round, so tiles clear the hull.
          const e = c * c * (3 - 2 * c), lift = Math.sin(PI * e) * .9;
          pA.lerp(pB, e).addScaledVector(zb, lift); qA.slerp(qB, e); sA.lerp(sB, e);
          m.compose(pA, qA, sA);
          (kind[k] ? tB : tA).setMatrixAt(kind[k] ? ib++ : ia++, m);
          contacts.children[ic++].matrix.copy(m);
        });
      }
    }
    for (const q of [arms, tA, tB, yokes, hubs]) q.instanceMatrix.needsUpdate = true;
    return exposure;
  };
  // Cell area of one array in m²: 19 hexagonal tiles (circumradius .97 tile
  // units, scaled by the station's rh), in ship units then metres.
  fold.area = rhs.flatMap(rh => [rh, rh]).map(rh => HEX.length * 3 * Math.sqrt(3) / 2 * (.97 * rh) ** 2 * SCALE * SCALE);
  return fold;
}

// The airlock door halfway up the hull, the deck that slides out of it and
// the glass lift that telescopes from the deck's end down to the ground.
// Ship units; +z is down when the ship stands on its legs.
// Ground below the ship centre when it stands on its legs (units; LH in main).
const LH_UNITS = 3.94;
// pad: the platform's half width, the landing's half depth around the shaft
// and the whole reach from the door (units).
export const LIFT = (() => { const zd = -Y0 / SCALE, door = .8, r = .105, house = { x: .17, y: .13, h: .24, door: .085 }, pad = { x: .34, y: .16, out: 1.24 }; return { zd, door, pad, y: -(door + pad.out - pad.y), r, seg: 6, cap: .2, cr: r * .8, plinth: r * 1.5, ramp: .3, house }; })();
export function outerLift(body, { metal, light }) {
  const L = LIFT, root = pivot(body, V(0, 0, L.zd)), dz = -.25, D = -L.door, V2 = (x, y) => new THREE.Vector2(x, y);
  // A lit vestibule outside the pressure hull: side walls, ceiling panel
  // and the inner door, so the open airlock reads as a room.
  const fr = batch(root, 'Airlock', metal);
  const back = -.655;
  for (const k of signs) { fr.box(pearl, k * .145, (back + D) / 2, dz / 2, .012, D - back, -dz); fr.box(steel, k * .138, (back + D) / 2, dz * .5, .004, (D - back) * .9, .01); }
  fr.box(pearl, 0, (back + D) / 2, dz - .006, .3, D - back, .012);
  fr.box(ice, 0, (back + D) / 2, dz + .004, .2, (D - back) * .7, .004, light);
  fr.box(steel, 0, (back + D) / 2, .0071, .29, D - back, .012);
  { const fb = batch(root, 'Airlock back', metal);
    fb.box(charcoal, 0, back, dz / 2, .3, .01, -dz);
    fb.box(silver, 0, back - .006, dz * .45, .14, .006, -dz * .85);
    for (const k of signs) fb.box(ice, k * .085, back - .008, dz * .45, .008, .004, -dz * .8, light);
    fb.box(orange, 0, back - .008, dz * .9 - .004, .14, .005, .01);
    fb.flush(); }
  // The outer frame.
  for (const k of signs) fr.box(gold, k * .152, D - .006, dz / 2, .018, .022, -dz + .02);
  fr.box(gold, 0, D - .006, dz - .01, .322, .022, .02);
  fr.box(orange, 0, D - .008, .006, .32, .024, .012);
  fr.flush();
  const leafPivots = signs.map(k => { const lp = pivot(root, V()), b = batch(lp, 'Airlock leaf', metal); b.box(pearl, k * .072, D - .02, dz / 2, .144, .012, -dz - .004); b.box(steel, k * .11, D - .027, dz / 2, .012, .004, -dz * .7); b.flush(); return lp; });
  // The platform, telescoping out of the hull: a wide walkway scaled along
  // y from the sill, then the landing around the shaft (built with the lift
  // head below). Railings leave only the airlock door open.
  const PX = L.pad.x, PY = L.pad.y, SILL = .0205, LP = -L.y - PY + D - SILL;
  const deckP = pivot(root, V()), plateP = pivot(deckP, V(0, D - SILL, 0));
  const dk = batch(plateP, 'Airlock deck', metal);
  dk.box(steel, 0, -LP / 2, .012, PX * 2, LP, .024);
  // The walkway: all of it flat (nothing stands up more than 2 cm, or whoever
  // walks here hops). A dark runway between two lines of light, and arrows in
  // it that run toward the ship.
  const flat = (pts, z) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => V2(-x, y)))).rotateY(PI); return g.translate(0, 0, z); };
  dk.put(flat([[-.135, 0], [.135, 0], [.135, -LP], [-.135, -LP]], -.0003), carbon);
  for (const k of signs) { dk.put(flat([[k * .139, 0], [k * .144, 0], [k * .144, -LP], [k * .139, -LP]], -.0005), ice, light); for (let i = 0; i < 9; i++) dk.put(flat([[k * .2, -(i + .2) * LP / 9], [k * .24, -(i + .2) * LP / 9], [k * .24, -(i + .8) * LP / 9], [k * .2, -(i + .8) * LP / 9]], -.0003), charcoal); }
  const runway = Array.from({ length: 7 }, (_, i) => { const y = -(i + .62) * LP / 7, w = .092, h = .036, t = .017; const m = mesh(plateP, flat([[0, y + h], [w, y], [w, y - t], [0, y + h - t], [-w, y - t], [-w, y]], -.0006), new THREE.MeshBasicMaterial({ color: 0x6fe6ff })); m.name = 'Runway arrow'; return m; });
  for (const k of signs) {
    dk.box(orange, k * .16, -LP / 2, .0006, .006, LP, .002);
    dk.box(charcoal, k * .27, -LP / 2, .037, .03, LP, .026);
    dk.rod(pearl, V(k * (PX - .008), -.01, -.08), V(k * (PX - .008), -LP, -.08), .006);
    dk.rod(pearl, V(k * (PX - .008), -.01, -.042), V(k * (PX - .008), -LP, -.042), .004);
    for (let i = 0; i < 8; i++) dk.rod(pearl, V(k * (PX - .008), -.01 - i * (LP - .01) / 8, 0), V(k * (PX - .008), -.01 - i * (LP - .01) / 8, -.08), .005);
    // Across the ship end, from the door frame to the corner.
    for (const z of [-.08, -.042]) dk.rod(pearl, V(k * .165, -.01, z), V(k * (PX - .008), -.01, z), z < -.05 ? .006 : .004);
    dk.rod(pearl, V(k * .165, -.01, 0), V(k * .165, -.01, -.08), .005);
  }
  for (let i = 1; i < 5; i++) dk.box(charcoal, 0, -i * LP / 5, .034, .51, .02, .02);
  dk.flush();
  // Diagonal struts from hardpoints low on the hull to the girders under the
  // platform: [side, hull y, hull z, end y when deployed].
  const struts = [];
  { const hp = batch(root, 'Platform hardpoints', metal);
    for (const k of signs) for (const [x, y, z, e, w] of [[.24, -.715, 1, L.y, .017], [.24, -.695, .5, D - LP * .5, .013]]) {
      hp.box(charcoal, k * x, y - .004, z, .07, .05, .13); hp.box(gold, k * x, y - .03, z, .045, .012, .09);
      const g = pivot(deckP, V(k * x, y - .02, z)), b = batch(g, 'Platform strut', metal);
      b.drum(pearl, .5, 1, w, w, 14); b.drum(orange, .12, .03, w * 1.25, w * 1.25, 14); b.drum(steel, .9, .06, w * 1.3, w * 1.3, 14);
      b.flush(); struts.push({ g, k, e });
    }
    hp.flush(); }
  const strutD = V(), strutZ = V(0, 0, 1);
  // The shaft: nested glass sections from the deck to the station on the
  // ground; the capsule rides inside and stands in the open at either end.
  const tube = pivot(deckP, V(0, L.y, 0));
  const glassM = nanoGlass(22, 33);
  const segs = Array.from({ length: L.seg }, (_, i) => {
    const r = L.r * (1 - i * .025), g = pivot(tube, V());
    mesh(g, new THREE.CylinderGeometry(r, r, 1, 40, 1, true).rotateX(PI / 2).translate(0, 0, .5), glassM).renderOrder = 14;
    return g;
  });
  const collars = segs.map((g, i) => { const c = pivot(tube, V()), b = batch(c, 'Lift collar', metal); b.ring(steel, 0, L.r * (1 - i * .025), .006, 40); b.flush(); return c; });
  const head = batch(tube, 'Lift head', metal);
  head.ring(gold, .03, L.r * 1.06, .009, 40); head.ring(charcoal, .045, L.r * 1.06, .008, 40);
  // The landing: the deck carries on past the shaft as one square plate
  // (cut only where the capsule floor sits), so there is nothing to step
  // into, and on it the lift house: walls, a lit roof and sliding doors
  // toward the ship. The capsule parks inside it at the top.
  const HX = L.house.x, HY = L.house.y, HZ = L.house.h, DW = L.house.door;
  { const sh = new THREE.Shape([V2(-PX, -PY), V2(PX, -PY), V2(PX, PY), V2(-PX, PY)]);
    sh.holes.push(new THREE.Path().absarc(0, 0, L.cr + .004, 0, 2 * PI, true));
    head.put(new THREE.ShapeGeometry(sh, 40).rotateY(PI), steel);                     // top face, toward -z (up)
    head.put(new THREE.ShapeGeometry(sh, 40).translate(0, 0, .024), charcoal);         // underside
    head.put(new THREE.LatheGeometry([V2(L.cr + .004, .024), V2(L.cr + .004, 0)], 40).rotateX(PI / 2), steel);
    for (const k of signs) { head.box(steel, k * (PX + .002), 0, .012, .004, PY * 2, .024);
      head.box(charcoal, k * .27, 0, .037, .03, PY * 2, .026);
      for (const [z, w] of [[-.08, .006], [-.042, .004]]) head.rod(pearl, V(k * (PX - .008), PY, z), V(k * (PX - .008), -PY + .008, z), w);
      for (const y of [PY, 0, -PY + .008]) head.rod(pearl, V(k * (PX - .008), y, 0), V(k * (PX - .008), y, -.08), .005); }
    head.box(steel, 0, -PY - .002, .012, PX * 2 + .008, .004, .024);
    for (const [z, w] of [[-.08, .006], [-.042, .004]]) head.rod(pearl, V(-PX + .008, -PY + .008, z), V(PX - .008, -PY + .008, z), w);
    for (const y of [-.13, .13]) head.box(charcoal, 0, y, .036, .51, .02, .022);
    for (let i = 1; i < 4; i++) for (const k of signs) head.box(carbon, k * (L.cr + .04 + (HX - L.cr - .06) * (i - 1) / 3), 0, .0006, .01, HY * 1.7, .002);
    head.put(new THREE.RingGeometry(L.cr + .006, L.cr + .012, 40).rotateY(PI).translate(0, 0, -.0005), orange); }
  // Walls (+z is down: the roof is at -HZ).
  for (const k of signs) { head.box(pearl, k * (HX - .006), 0, -HZ / 2, .012, HY * 2, HZ); head.box(ice, k * (HX - .013), -HY * .5, -HZ / 2, .003, .01, HZ * .8, light); }
  head.box(pearl, 0, -HY + .006, -HZ / 2, HX * 2, .012, HZ);
  for (const k of signs) head.box(pearl, k * (HX + DW) / 2, HY - .006, -HZ / 2, HX - DW, .012, HZ);
  head.box(pearl, 0, HY - .006, -HZ + .02, DW * 2, .012, .04);
  head.box(steel, 0, 0, -HZ - .007, HX * 2 + .012, HY * 2 + .012, .014);
  head.box(ice, 0, 0, -HZ + .002, HX * 1.1, HY * 1.1, .004, light);
  // Door frame and a sign strip over the doorway, outside.
  for (const k of signs) head.box(gold, k * (DW + .005), HY + .002, -(HZ - .04) / 2, .012, .008, HZ - .04);
  head.box(gold, 0, HY + .002, -(HZ - .04), DW * 2 + .022, .008, .012);
  head.box(orange, 0, HY + .002, -HZ + .016, DW * 1.6, .006, .012, light);
  for (const k of signs) head.box(orange, k * HX, HY, -HZ / 2, .014, .014, HZ);
  head.flush();
  // The two door leaves: slide apart into the front wall's pockets.
  const cabLeaves = signs.map(k => { const lp = pivot(tube, V()), b = batch(lp, 'Lift door', metal);
    b.box(silver, k * DW / 2, HY - .016, -(HZ - .04) / 2, DW + .004, .008, HZ - .04);
    b.box(ice, k * .006, HY - .021, -(HZ - .04) / 2, .003, .002, (HZ - .04) * .8, light);
    b.flush(); return lp; });
  // A lit iris over the shaft while the capsule is away.
  const gate = mesh(tube, new THREE.CylinderGeometry(L.r * 1.02, L.r * 1.02, .006, 40).rotateX(PI / 2).translate(0, 0, .003), new THREE.MeshStandardMaterial({ color: 0x2a4660, emissive: 0x1f6f9f, emissiveIntensity: .6, metalness: .6, roughness: .3, transparent: true, opacity: .55 }));
  // The capsule: floor, roof, four posts clear of the two doorways (toward
  // the ship and away from it), and curved glass on the closed sides.
  const car = pivot(tube, V());
  const cb = batch(car, 'Lift capsule', metal);
  cb.drum(steel, .002, .012, L.cr, L.cr, 36); cb.ring(ice, -.003, L.cr * .9, .004, 36, light);
  cb.drum(pearl, -L.cap - .008, .016, L.cr, L.cr, 36); cb.ring(gold, -L.cap, L.cr, .006, 36); cb.drum(ice, -L.cap + .001, .004, L.cr * .6, L.cr * .6, 24, light);
  for (const a of [.62, PI - .62, PI + .62, -.62]) cb.rod(silver, V(Math.cos(a) * L.cr * .96, Math.sin(a) * L.cr * .96, 0), V(Math.cos(a) * L.cr * .96, Math.sin(a) * L.cr * .96, -L.cap), .006);
  cb.flush();
  const capGlass = nanoGlass(10, 18); capGlass.uniforms.uLen.value = L.cap;
  for (const c of [PI / 2, 3 * PI / 2]) mesh(car, new THREE.CylinderGeometry(L.cr * .95, L.cr * .95, L.cap, 16, 1, true, c - .95, 1.9).rotateX(PI / 2).translate(0, 0, -L.cap / 2), capGlass).renderOrder = 14;
  // The ground station: a plinth reaching down into the soil, posts that
  // carry the end of the tube, and a ramp down from the doorway.
  const st = pivot(tube, V()), sb = batch(st, 'Lift station', metal);
  // Separate heights (+z down): capsule floor above the plate, plate above the body.
  sb.drum(charcoal, .506, 1, L.plinth, L.plinth * 1.05, 48); sb.drum(steel, .005, .01, L.plinth * .98, L.plinth * .98, 48);
  sb.ring(orange, .002, L.plinth * .99, .006, 48); sb.ring(ice, .001, L.cr * 1.05, .004, 36, light);
  for (const a of [.7, PI - .7, PI + .7, -.7]) sb.rod(steel, V(Math.cos(a) * L.r * 1.2, Math.sin(a) * L.r * 1.2, 0), V(Math.cos(a) * L.r * 1.2, Math.sin(a) * L.r * 1.2, -L.cap - .02), .009);
  sb.ring(gold, -L.cap - .02, L.r * 1.12, .01, 40);
  sb.flush();
  const rampP = pivot(st, V(0, -L.plinth + .01, 0)), rb = batch(rampP, 'Lift ramp', metal);
  rb.box(steel, 0, -L.ramp / 2, .008, .13, L.ramp, .016);
  for (let i = 1; i < 8; i++) rb.box(carbon, 0, -i * L.ramp / 8, -.001, .12, .008, .003);
  for (const k of signs) rb.box(orange, k * .066, -L.ramp / 2, -.001, .006, L.ramp, .004);
  rb.flush();
  let state = {};
  // out: 0 stowed .. 1 deployed; len: deck to the plinth top (units);
  // car: 0 at the deck .. 1 below; door 0..1 open; drop: plinth top to the
  // ground at the ramp's foot.
  return (out, len, carK, door, moving, drop = 0, cab = 0) => {
    glassM.uniforms.uRun.value = capGlass.uniforms.uRun.value = moving ? 1 : 0;
    if (out === state.out && len === state.len && carK === state.car && door === state.door && drop === state.drop && cab === state.cab) return;
    state = { out, len, car: carK, door, drop, cab };
    cabLeaves.forEach((lp, i) => { lp.position.x = signs[i] * (DW + .002) * cab; });
    const slide = THREE.MathUtils.smoothstep(out, 0, .3), drop2 = THREE.MathUtils.smoothstep(out, .25, 1);
    deckP.visible = out > .002;
    if (out > .002) { const t = performance.now() * .0011; runway.forEach((m, i) => { const w = ((i / 7 + t) % 1 + 1) % 1; m.material.color.setRGB(.25, .9, 1.1).multiplyScalar(.35 + 2.3 * Math.max(0, w * 1.6 - .6) ** 2); }); }
    // Stowed, the lift head sits inside the hull; it carries the platform out.
    tube.position.y = THREE.MathUtils.lerp(-.5, L.y, slide);
    const ext = (D - SILL - PY - tube.position.y) / LP;
    plateP.visible = ext > .01; plateP.scale.y = Math.max(.01, ext);
    for (const { g, k, e } of struts) {
      strutD.set(k * .27, e === L.y ? tube.position.y : D + (e - D) * Math.max(0, ext), .045).sub(g.position);
      g.scale.z = strutD.length(); g.quaternion.setFromUnitVectors(strutZ, strutD.divideScalar(g.scale.z));
    }
    const span = Math.max(.01, len - L.cap - .02), reach = Math.max(.001, len * drop2), part = span / L.seg;
    segs.forEach((g, i) => {
      const k = THREE.MathUtils.clamp(Math.min(reach, span) / part - i, 0, 1);
      g.position.z = i * part; g.scale.set(1, 1, Math.max(.001, part * k + .004)); g.visible = k > 0;
      g.children[0].material.uniforms.uLen.value = part;
      collars[i].position.z = i * part + part * k; collars[i].visible = k > 0;
    });
    st.visible = drop2 > .995; st.position.z = len;
    // Down to the ground at its foot (+z is down; a negative turn about x
    // tips the far end down), stretched so the end always touches.
    const tip = Math.min(.6, Math.atan2(Math.max(0, drop), L.ramp));
    rampP.rotation.x = -tip; rampP.scale.y = 1 / Math.cos(tip) + .04;
    car.visible = out > .3;
    car.position.z = Math.min(reach, carK * len);
    gate.visible = car.position.z > .02;
    leafPivots.forEach((lp, i) => { lp.position.x = signs[i] * .146 * door; });
  };
}

function landingGear(body, b, angle, metal) {
  const mount = b.at(V(), angle);
  mount.box(charcoal, .964, 0, 1.94, .46, .328, .35);
  mount.rod(steel, V(1.09, -.21, 1.94), V(1.09, .21, 1.94), .132, .132, 16);
  for (const k of signs) {
    const side = mount.at(V(1.09, k * .216, 1.94));
    for (let j = 0; j < 8; j++) {
      const a = j * TAU / 8;
      const x = .101 * Math.cos(a), z = .101 * Math.sin(a);
      side.rod(carbon, V(x, 0, z), V(x, k * .022, z), .013, .013, 6);
    }
    mount.rod(white, V(.85, k * .097, 1.32), V(1.078, k * .115, 1.97), .084, .092);
    mount.rod(gold, V(1.09, k * .208, 1.94), V(1.09, k * .226, 1.94), .07);
  }

  mount.box(steel, 1.157, 0, 2.071, .095, .327, .112);
  mount.box(pearl, .933, 0, 2.124, .334, .29, .039);
  for (let i = -3; i <= 3; i++) mount.box(carbon, .945, i * .034, 2.147, .236, .018, .013);

  const hub = pivot(body, radial(angle, 1.09, 1.94), angle);
  const arm = pivot(hub, V());
  const leg = batch(arm, 'Oleo strut', metal);
  const length = 2.3;
  // The lower piston telescopes out of the cylinder so that each foot
  // reaches the ground; it runs well up inside, hidden at any extension.
  const slider = pivot(arm, V()), low = batch(slider, 'Oleo piston', metal);
  // A second sleeve between the two slides half as far, for steep ground.
  const sleeve = pivot(arm, V()), mid = batch(sleeve, 'Oleo sleeve', metal);
  mid.drum(steel, .81, .94, .0725, .0725, 12);
  mid.drum(gold, 1.255, .04, .082, .082, 12);
  mid.flush();
  leg.drum(charcoal, .648, 1.27, .12, .079, 12);
  low.drum(silver, 1.315, 1.63, .066, .066, 12);
  low.drum(steel, 2.177, .215, .105, .078, 12);
  for (const z of [.2, .37, 1.16, 1.24, 2.09, 2.18])
    leg.drum(z === .37 || z === 2.09 ? orange : gold, z, .048, z < .5 ? .134 : .111, z < .5 ? .134 : .111, 12);
  for (const k of signs) {
    leg.rod(white, V(.027, k * .112, .128), V(.047, k * .084, 1.13), .056, .035);
    leg.rod(steel, V(0, k * .155, .11), V(0, k * .109, 1.47), .034, .032);
    low.rod(silver, V(0, k * .109, 1.44), V(0, k * .061, 2.19), .018);
    leg.pipe(copper, [V(-.083, k * .088, .09), V(-.133, k * .08, .37),
      V(-.114, k * .071, 1.1), V(-.068, k * .065, 1.25)], .014);
    // Scissor links keep the lower piston from twisting.
    const knee = V(.169, k * .057, 1.664);
    for (const z of [1.23, 2.102]) low.rod(steel, V(.049, k * .061, z), knee, .022);
  }
  low.rod(gold, V(.169, -.084, 1.664), V(.169, .084, 1.664), .038);
  low.rod(charcoal, V(0, -.125, length), V(0, .125, length), .079);
  leg.flush(); low.flush();

  const ankle = pivot(slider, V(0, 0, length));
  const pad = batch(ankle, 'Landing shoe', metal);
  pad.drum(steel, .063, .095, .114, .264, 12);
  pad.drum(orange, .111, .032, .269, .279, 12);
  pad.drum(carbon, .138, .031, .28, .272, 12);
  for (let i = 0; i < 12; i++) {
    const rib = pad.at(V(), i * TAU / 12);
    rib.rod(silver, V(.072, 0, .015), V(.251, 0, .095), .02, .014);
    rib.box(steel, .187, 0, .154, .145, .052, .018);
  }
  pad.flush();
  return { hub, arm, slider, sleeve, ankle, length };
}

const viewVertex = /* glsl */`
  varying vec3 vP, vN, vV;
  void main() {
    vP = position;
    vec4 p = modelViewMatrix * vec4(position, 1.);
    vN = normalMatrix * normal;
    vV = -p.xyz;
    gl_Position = projectionMatrix * p;
  }`;

export function exhaust(parent, at, radius, glow, quad = false) {
  const jets = [];
  for (const x of quad ? signs : [0]) for (const y of quad ? signs : [0])
    jets.push(new THREE.ConeGeometry(radius, 1, 16, 1, true).rotateX(PI / 2)
      .translate(x * radius * 1.44, y * radius * 1.44, .5));
  const u = { uG: glow, uTime: clock, uI: { value: 0 }, uD: { value: 14 } };
  const m = mesh(parent, mergeGeometries(jets), new THREE.ShaderMaterial({
    ...add, side: THREE.DoubleSide, forceSinglePass: true, uniforms: u, vertexShader: viewVertex,
    fragmentShader: /* glsl */`
      varying vec3 vP, vN, vV;
      uniform vec3 uG;
      uniform float uTime, uI, uD;
      // Blue fire: turbulent tongues streaming off the plume, a white-hot
      // core near the throat and standing shock diamonds inside it.
      float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float vn(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
      void main() {
        float z = clamp(vP.z, 0., 1.);
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float ang = atan(vP.y, vP.x);
        // Noise rides downstream fast; the tail breaks up into tongues.
        vec3 q = vec3(cos(ang) * 1.6, sin(ang) * 1.6, z * 6. - uTime * 9.);
        float n = fbm(q);
        float tongue = smoothstep(.15, .65, n * 1.35 - z * 1.05 + .32);
        float body = pow(max(1. - z, 0.), 1.1) * pow(facing, 1.3);
        float hot = pow(facing, 4.) * (1. - smoothstep(0., .45, z));
        float shock = pow(.5 + .5 * cos(z * uD - uTime * 3.), 8.) * (1. - smoothstep(.05, .6, z)) * pow(facing, 2.);
        float e = body * (.25 + 1.1 * tongue) + hot * 1.3 + shock * .9;
        e *= .9 + .1 * sin(uTime * 71. + z * 23. + n * 6.);
        vec3 deep = vec3(.06, .12, .95), mid = vec3(.22, .52, 1.), white = vec3(.86, .94, 1.);
        vec3 c = mix(deep, mid, clamp(e * 1.4, 0., 1.));
        c = mix(c, white, clamp(hot * 1.2 + shock * .6, 0., 1.) * clamp(uI, 0., 1.));
        c += vec3(.18, .05, .35) * (1. - facing) * tongue * .6;
        gl_FragColor = vec4(c * e * uI * 3.2, 1.);
      }`
  }), at);
  m.visible = false;
  return { m, u, v: 0 };
}

// Each quad has a single sliding armour cover over four independent
// verniers. The larger forward-facing braking motors each have one bell.
function thruster(body, b, metal, glow, position, axis, sign) {
  const retro = axis === 2;
  const dir = V().setComponent(axis, sign);
  const rotation = new THREE.Quaternion().setFromUnitVectors(aftAxis, dir);
  const pod = b.at(position, rotation);
  const r = retro ? .144 : .102;
  pod.drum(steel, .026, .071, r * 1.34, r * 1.19, 8);
  pod.box(carbon, 0, 0, .067, 2.14 * r, 2.14 * r, .024);
  for (const x of retro ? [0] : signs) for (const y of retro ? [0] : signs) {
    const nozzle = pod.at(V(x * r * .485, y * r * .485, .078));
    const mouth = r * (retro ? .96 : .405);
    nozzle.put(skin([[0, mouth * .5], [.018, mouth * .64], [.053, mouth]], 16), oxide);
    nozzle.ring(gold, .053, mouth, .005, 16);
  }
  for (const k of signs)
    pod.box(steel, k * r * 1.087, 0, .103, r * .116, 2.26 * r, .08);
  const mount = pivot(body, position);
  mount.quaternion.copy(rotation);
  const door = pivot(mount, V(0, 0, .154));
  const cover = batch(door, retro ? 'Reverse shutter' : 'RCS shutter', metal);
  cover.box(charcoal, 0, 0, 0, r * 2.126, 2.076 * r, .024);
  for (const k of signs) {
    cover.box(pearl, k * r * .498, 0, .014, r * .92, r * 1.92, .008);
    cover.box(orange, k * r * .498, -r * .62, .019, r * .92, r * .26, .004);
    cover.box(steel, k * r * .68, r * .674, .019, r * .303, r * .102, .004);
  }
  cover.flush();
  const jet = exhaust(mount, V(0, 0, .127), r * (retro ? .84 : .337), glow, !retro);
  return { ...jet, door, r, axis, sign, retro, nose: position.z < 0 ? 1 : -1, op: 0 };
}

function engine(body, b, x, glow, core) {
  const central = x === 0;
  const z = central ? 3.022 : 2.388, r = central ? .438 : .287;
  const base = b.at(V(x, 0, z));
  // Regeneratively cooled bells with a double wall and a recessed throat.
  const rows = central ? [[0, .48], [.08, .474], [.18, .421], [.255, .442]]
    : [[0, .287], [.125, .279], [.215, .19], [.315, .186], [.473, .245], [.731, .312]];
  const [end, rim] = rows.at(-1);
  base.put(skin(rows, 48), oxide);
  const throat = central ? .092 : .294;
  base.put(skin([[end, rim], [end, rim - .022], [throat, r * .537]], 48), carbon);
  base.drum(carbon, throat - .01, .02, r * .63);
  base.ring(copper, end, rim, .014, 48);
  for (let j = 0; j < 32; j++) {
    const a = j * TAU / 32;
    base.pipe(j % 4 ? steel : gold, rows.map(([dz, radius]) => radial(a, radius + .004, dz)), .009);
  }
  for (const [dz, radius] of rows.slice(0, -1)) base.ring(gold, dz, radius + .012, .012);
  const mouth = V(x, 0, z + throat + .002);
  mesh(body, new THREE.CircleGeometry(r * .52, 40), core, mouth);
  const jet = exhaust(body, V(x, 0, z + end - .05), r * .835, glow);
  jet.length = central ? 8.5 : 5.3;
  return jet;
}

function nozzle(body, metal) {
  const petals = [];
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4;
    const hub = pivot(body, radial(a, .444, 3.275), a);
    const hinge = pivot(hub, V());
    const flap = batch(hinge, 'Variable exhaust skirt', metal);
    const profile = [[0, .444], [.09, .457], [.33, .456], [.331, .433], [0, .421]];
    flap.put(skin(profile, 6, -.386, .386).translate(-.444, 0, 0), steel);
    flap.rod(gold, V(.016, -.135, 0), V(.016, .135, 0), .025);
    flap.box(oxide, .017, 0, .184, .024, .193, .242);
    for (const k of [-1, 0, 1]) flap.box(copper, .031, k * .065, .18, .017, .024, .213);
    flap.flush();
    petals.push(hinge);
  }
  const rotor = pivot(body, V(0, 0, 3.109));
  const rim = batch(rotor, 'Drive rotor', metal);
  rim.ring(steel, 0, .509, .029, 48);
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    const shoe = rim.at(radial(a, .526, 0), a);
    shoe.box(i % 3 ? charcoal : gold, 0, 0, 0, .069, .104, .113);
    shoe.box(silver, .034, 0, .01, .02, .042, .057);
  }
  rim.flush();
  return { rotor, petals };
}

function luminous(glow, intensity) {
  return new THREE.ShaderMaterial({
    ...add, uniforms: { uG: glow, uK: { value: intensity } },
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 uG; uniform float uK; void main(){gl_FragColor=vec4(uG*uK,1.);}'
  });
}

export function fields(body, glow) {
  const halo = mesh(body, new THREE.PlaneGeometry(3, 3), new THREE.ShaderMaterial({
    ...add, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uG: glow, uTime: clock, uI: { value: 0 } },
    vertexShader: viewVertex, fragmentShader: /* glsl */`
      varying vec3 vP;
      uniform vec3 uG;
      uniform float uTime, uI;
      void main() {
        float r = length(vP.xy);
        float arc = .5 + .5 * sin(atan(vP.y, vP.x) * 12. - uTime * 29.);
        float e = exp(-abs(r - .55) * 13.) * (.21 + pow(arc, 6.) * .5);
        gl_FragColor = vec4(uG * e * uI, 1.);
      }`
  }), V(0, 0, 3.14));
  const shield = mesh(body, new THREE.SphereGeometry(1, 48, 32).scale(3.84, 3.23, 7.3),
    new THREE.ShaderMaterial({
      ...add, side: THREE.DoubleSide, forceSinglePass: true,
      uniforms: { uTime: clock, uI: { value: 0 }, uG: glow },
      vertexShader: viewVertex, fragmentShader: /* glsl */`
        varying vec3 vP, vN, vV;
        uniform float uTime, uI;
        uniform vec3 uG;
        void main() {
          float f = 1. - abs(dot(normalize(vN), normalize(vV)));
          vec2 h = vec2(atan(vP.y * 1.19, vP.x) * 6.3662, vP.z * 1.5);
          h.x += .5 * mod(floor(h.y), 2.);
          vec2 q = abs(fract(h) - .5);
          float cell = smoothstep(.40, .5, max(q.x, q.y));
          float wave = pow(.5 + .5 * sin(vP.z * 1.4 + uTime * 8.), 6.);
          float e = f*f*f*.5 + cell * (.05 + .3*wave) * (1. - smoothstep(-6., 7., vP.z));
          gl_FragColor = vec4(mix(uG, vec3(.55,.75,1.), .6) * e * uI, 1.);
        }`
    }), V(0, 0, -1.27));
  halo.visible = shield.visible = false;
  const shock = Array.from({ length: 3 }, () => {
    const m = mesh(body, new THREE.TorusGeometry(1, .008, 6, 120), luminous(glow, 1));
    m.visible = false;
    return { m, t: 9 };
  });
  return { halo, shield, shock };
}

export function buildShip() {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const glow = { value: V(1, .68, .35) }, thrust = { value: 0 };
  const metal = titanium();
  const mats = {
    metal, tile: armour(), foil: finish(.87, .27, { flatShading: true }),
    glass: finish(.64, .095, { emissive: 0x08203b, envMapIntensity: 2.4, side: THREE.DoubleSide }),
    light: finish(.24, .24, { emissive: 0x63cfff, emissiveIntensity: 2.5 }),
    windows: finish(.15, .16, { emissive: new THREE.Color(1.74, .94, .36) })
  };
  const shell = batch(body, 'Pressure hull', metal);
  pressureVessel(shell, mats);
  systems(shell, mats);
  const pods = [];
  const foreMounts = pivot(body, V());
  for (const s of signs) {
    const [z, w, h] = section(-3.458, .039);
    pods.push(thruster(foreMounts, shell, metal, glow, V(s * w, 0, z), 0, s),
      thruster(foreMounts, shell, metal, glow, V(0, s * h, z), 1, s));
  }
  shell.flush();
  const hullParts = [foreMounts, ...body.children.filter(c => c.isMesh)];

  // Keep the outboard equipment visible through the observation decks.
  const drives = pivot(body, V());
  const frame = batch(drives, 'Propulsion frame', metal);
  // The throat lights blue like the plume, and only under thrust.
  const core = luminous({ value: V(.32, .58, 1) }, 0);
  const main = engine(drives, frame, 0, glow, core);
  const engines = [main];
  for (const s of signs) {
    booster(frame, s, mats);
    engines.push(engine(drives, frame, s * 1.49, glow, core));
    pods.push(thruster(body, frame, metal, glow, V(s * 1.49, 0, -2.559), 2, -1),
      thruster(body, frame, metal, glow, V(s * 1.892, 0, 2.094), 0, s));
    for (const k of signs)
      pods.push(thruster(body, frame, metal, glow, V(s * 1.49, k * .438, 1.713), 1, k));
  }
  const foldArrays = solarArrays(body, frame, metal);
  const arrayOn = Array(6).fill(true), arrayStow = new Float32Array(6); let arrayExp = new Float32Array(6);
  const legs = Array.from({ length: 4 }, (_, i) => landingGear(body, frame, PI / 4 + i * PI / 2, metal));
  const legN = V(), legQ = new THREE.Quaternion(), legQ2 = new THREE.Quaternion();
  const lift = outerLift(body, mats);
  frame.flush();
  const { rotor, petals } = nozzle(body, metal);
  const wings = signs.map(s => radiator(body, s, metal));
  const tips = wings.map(w => w.tip.clone().add(w.hinge.position));
  const beacons = wings.map(w => w.lamp);
  const strobe = mesh(body, new THREE.SphereGeometry(.039, 10, 8),
    new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveIntensity: 6 }), V(0, 1.162, 1.31));
  const { halo, shield, shock } = fields(body, glow);

  const st = { spread: 1, gear: 0, spin: 0, pow: 0, lift: 0, open: -.28, ch: 0 };
  let last = -1;
  const ship = {
    group: g, body, tips, glow, thrust, flame: main.m.material, st,
    // Solar arrays, index station * 2 + side (station 0 fore .. 2 aft; side 0
    // port, 1 starboard): the pilot's switches, and what each is doing.
    setArray(k, on) { if (k < 0) arrayOn.fill(on); else arrayOn[k] = on; },
    arrays() { return arrayOn.map((on, k) => ({ on, out: 1 - arrayStow[k], exposure: arrayExp[k], area: foldArrays.area[k] })); },
    // Airlock deck and glass lift: { out, len, car, door, moving } from the game.
    // Ship-frame point under leg i's sole when deployed with extension e.
    footAt(i, e = 0) { const L = legs[i]; return V(0, 0, L.length + e).applyAxisAngle(V(0, 1, 0), .62).applyAxisAngle(V(0, 0, 1), PI / 4 + i * PI / 2).add(L.hub.position).add(V(0, 0, .163)); },
    legCount: 4, legs,
    setLift(o) { lift(o.out, o.len, o.car, o.door, o.moving, o.drop, o.cab); },
    kick() {
      const oldest = shock.reduce((a, b) => b.t > a.t ? b : a);
      oldest.t = 0;
    },
    animate(dt, a) {
      const t = clock.value, acc = Math.max(0, -a.acc.z), brk = Math.max(0, a.acc.z);
      const bank = a.bank ?? 0, rel = a.rel ?? 0;
      const landed = a.state === 'landed' || a.state === 'walk';
      st.pow = ease(st.pow, acc, dt, acc > st.pow ? 5 : 2);
      st.ch = ease(st.ch, acc > .3 ? 1 : 0, dt, 2.5);
      thrust.value = ease(thrust.value, st.pow, dt, 4);
      if (last >= 0 && Math.floor(a.g) > last && a.g >= 2) ship.kick();
      last = Math.floor(a.g);
      st.gear = ease(st.gear, landed || a.final ? 1 : 0, dt, 2.2);
      st.spread = ease(st.spread, landed ? .12 : st.ch > .5 ? .66 : 1, dt, landed ? 1.6 : 2.6);
      // Each leg reaches its own patch of ground (a.legs from the game:
      // extension e along the strut and the ground normal n, ship frame).
      legs.forEach((L, i) => {
        const { arm, slider, ankle, hub } = L, g = a.legs?.[i];
        arm.rotation.y = (.985 * PI) * (1 - st.gear) + .62 * st.gear;
        L.e = ease(L.e || 0, g && st.gear > .9 ? g.e : 0, dt, 2.5);
        slider.position.z = L.e;
        L.sleeve.position.z = Math.max(0, L.e) / 2;
        L.n = (L.n || V(0, 0, -1)).lerp(g && st.gear > .9 ? g.n : V(0, 0, -1), 1 - Math.exp(-dt * 3)).normalize();
        // Shoe flat on the ground: its +z (down through the sole) along -n,
        // tilting no more than 30 degrees from the ship's axis.
        const n = legN.copy(L.n); const tilt = Math.acos(THREE.MathUtils.clamp(-n.z, -1, 1));
        if (tilt > .52) n.lerp(V(0, 0, -1), 1 - .52 / tilt).normalize();
        legQ.copy(hub.quaternion).multiply(arm.quaternion).invert().multiply(legQ2.setFromUnitVectors(V(0, 0, 1), n.negate()));
        ankle.quaternion.copy(legQ);
      });
      body.position.set(0, 0, 0);
      if (st.pow > .2) {
        body.position.set(Math.sin(193 * t), Math.cos(157 * t), 0)
          .clampLength(0, 1).multiplyScalar(.006 * Math.min(st.pow, 1));
      }
      // Two states, set by the pilot alone: deployed or folded onto the hull.
      for (let k = 0; k < arrayOn.length; k++) arrayStow[k] = ease(arrayStow[k], arrayOn[k] ? 0 : 1, dt, 1.2);
      if (a.sun) st.sun = (st.sun || a.sun.clone()).lerp(a.sun, 1 - Math.exp(-dt * 1.5)).normalize();
      // Near the ground every cluster turns level to stay 25 m up if it can;
      // the limit rises into place as the legs come out.
      arrayExp = foldArrays(arrayStow, st.sun, st.gear > .01 ? LH_UNITS - 25 / SCALE + (1 - st.gear) * 6 : Infinity);
      for (let i = 0; i < wings.length; i++) {
        const { hinge, tip, s, lamp } = wings[i];
        hinge.rotation.z = s * (.104 + Math.max(1 - st.spread, .88 * st.gear) * 1.17) + bank * .096;
        hinge.updateMatrix();
        tips[i].copy(tip).applyMatrix4(hinge.matrix).add(body.position);
        lamp.visible = Math.sin(t * 4) > .55 || rel > .5;
      }
      strobe.visible = t % 1.3 < .07;

      const firing = acc > .01;
      st.spin += dt * (.12 + st.pow * 16);
      rotor.rotation.z = st.spin;
      st.open = ease(st.open, firing ? .05 + .25 * acc : -.28, dt, 5);
      for (const p of petals) p.rotation.y = st.open;
      for (const jet of engines) {
        jet.v = firing ? ease(jet.v, .3 + acc * 1.4, dt, 7) : 0;
        jet.u.uI.value = jet.v;
        jet.m.visible = jet.v > .02;
        const width = .77 + jet.v * .26;
        jet.m.scale.set(width, width, jet.v * jet.length * (1 + .05 * Math.sin(t * 47)));
        jet.u.uD.value = 14 + 14 * jet.v;
      }
      // Dark in the throat at rest; it lights only with the drive.
      core.uniforms.uK.value = main.v * 2;
      halo.material.uniforms.uI.value = st.pow * 1.5;
      halo.visible = st.pow > .01 && !ship.inside;

      const rate = (bank - (st.bk ?? bank)) / Math.max(dt, .004);
      st.bk = a.bank;
      for (const p of pods) {
        const linear = -a.acc.getComponent(p.axis) * p.sign;
        const turn = p.axis === 0 ? rate * p.nose * p.sign * .25 : 0;
        const want = p.retro ? (brk > .01 ? .25 + brk : 0)
          : linear > .02 ? .25 + linear * 1.4 : turn > .06 ? Math.min(.6, turn) : 0;
        p.op = ease(p.op, want ? 1 : 0, dt, want ? 22 : 4);
        p.door.position.y = p.op * p.r * 2.16;
        p.v = want && p.op > .88 ? ease(p.v, want, dt, 11) : 0;
        p.m.visible = p.v > .03;
        p.u.uI.value = p.v * 1.25;
        p.m.scale.z = (.35 + p.v * (p.retro ? 7 : 4.5)) * (1 + .074 * Math.sin(71 * t + p.sign));
      }
      const effect = shield.material.uniforms.uI;
      effect.value = ease(effect.value, rel * (.4 + st.pow * .6), dt, 3);
      shield.visible = effect.value > .01;
      for (const s of shock) {
        s.t += dt;
        s.m.visible = s.t < 1.1;
        if (!s.m.visible) continue;
        const q = s.t / 1.1;
        s.m.scale.set(2 + q * 22, 2 + q * 22, 1 + q * 3);
        s.m.position.z = 2 + q * 9;
        s.m.material.uniforms.uK.value = (1 - q) ** 2 * 3.5;
      }
    }
  };
  ship.animate(0, { acc: V(), g: -1 });
  const interior = new Interior();
  g.add(interior.group);
  ship.interior = interior;
  const box = new THREE.Box3(), ctr = V();
  const keep = new Set([halo, shield, strobe, ...shock.map(s => s.m), ...beacons,
    ...engines.map(f => f.m), ...pods.map(f => f.m)]);
  for (const c of body.children) {
    if (!c.isMesh || keep.has(c) || hullParts.includes(c)) continue;
    box.setFromObject(c).getCenter(ctr);
    const rr = Math.hypot(ctr.x / .95, ctr.y / .95);
    if ((rr < 1 && ctr.z < 2.6) || (Math.hypot(ctr.x, ctr.y) < 1.6 && Math.abs(ctr.z - 1.75) < .05))
      hullParts.push(c);
  }
  ship.setInside = v => {
    ship.inside = v;
    interior.group.visible = v;
    for (const h of hullParts) h.visible = !v;
    shield.material.uniforms.uI.value *= v ? .4 : 1;
  };
  g.scale.setScalar(SCALE);
  const lamp = new THREE.PointLight('#ffc890', 260, 360, 1.4);
  lamp.position.set(0, 3, 6);
  g.add(lamp);
  return ship;
}

// dust and steam blown away under the lift thrusters
export function groundBlast() { const n = 420, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([Math.random(), Math.random() * 6.2832, Math.random(), Math.random()], i * 4); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4)); const u = { uTime: clock, uI: { value: 0 }, uC: { value: V(.6, .5, .4) } }; const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: 'attribute vec4 a;uniform float uTime,uI;varying float vA;void main(){float u=fract(a.x+uTime*(.28+.3*a.z));float r=1.5+pow(u,.7)*(12.+16.*a.w);vec3 p=vec3(cos(a.y+u*.5)*r,.15+u*u*(1.+4.*a.z)+.3*sin(u*6.+a.y),sin(a.y+u*.5)*r);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp((.7+u*4.5)*700./-m.z,2.,150.);vA=uI*smoothstep(0.,.08,u)*pow(1.-u,1.4)*.42;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float vA;uniform vec3 uC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(uC,vA*smoothstep(1.,.1,d));}' })); m.frustumCulled = false; m.visible = false; m.renderOrder = 15; return { mesh: m, u }; }
