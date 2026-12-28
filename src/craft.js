// A tail-sitting transfer ship. Distances are in model units, +Z points aft.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { add, clock, V } from './glsl.js';
import { Interior, SCALE, H, Y0, hullN, WIN, SEG, BIG } from './interior.js';

const PI = Math.PI, TAU = 2 * PI, signs = [1, -1];
const ease = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k));
const radial = (a, r, z) => V(Math.cos(a) * r, Math.sin(a) * r, z);
const aftAxis = V(0, 0, 1);
const white = 0xe6e5dc, pearl = 0xb4bfca, orange = 0xf05a23, charcoal = 0x303b49;
const carbon = 0x101822, steel = 0x8293a5, silver = 0xe1e6e9, gold = 0xe8a447;
const copper = 0xbe693e, oxide = 0x675469, ice = 0x83dcff;

function finish(metalness, roughness, options = {}) {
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
function titanium() {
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
  return { ...frame(new THREE.Matrix4()), flush };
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
    for (const [z0, z1] of [[-3.22, -2.31], [-1.8, -.9], [.35, 1.17], [1.79, 2.95]]) {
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
  leg.drum(charcoal, .648, 1.27, .12, .079, 12);
  leg.drum(silver, 1.67, .92, .066, .066, 12);
  leg.drum(steel, 2.177, .215, .105, .078, 12);
  for (const z of [.2, .37, 1.16, 1.24, 2.09, 2.18])
    leg.drum(z === .37 || z === 2.09 ? orange : gold, z, .048, z < .5 ? .134 : .111, z < .5 ? .134 : .111, 12);
  for (const k of signs) {
    leg.rod(white, V(.027, k * .112, .128), V(.047, k * .084, 1.13), .056, .035);
    leg.rod(steel, V(0, k * .155, .11), V(0, k * .109, 1.47), .034, .032);
    leg.rod(silver, V(0, k * .109, 1.44), V(0, k * .061, 2.19), .018);
    leg.pipe(copper, [V(-.083, k * .088, .09), V(-.133, k * .08, .37),
      V(-.114, k * .071, 1.1), V(-.068, k * .065, 1.25)], .014);
    // Scissor links keep the lower piston from twisting.
    const knee = V(.169, k * .057, 1.664);
    for (const z of [1.23, 2.102]) leg.rod(steel, V(.049, k * .061, z), knee, .022);
  }
  leg.rod(gold, V(.169, -.084, 1.664), V(.169, .084, 1.664), .038);
  leg.rod(charcoal, V(0, -.125, length), V(0, .125, length), .079);
  leg.flush();

  const ankle = pivot(arm, V(0, 0, length));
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
  return { arm, ankle };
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

function exhaust(parent, at, radius, glow, quad = false) {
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
      void main() {
        float z = vP.z;
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float shock = pow(.5 + .5 * cos(z * uD - uTime * 3.), 6.) * (1. - smoothstep(.05, .9, z));
        float e = pow(max(1. - z, 0.), 1.5) * pow(facing, 1.7) * (.54 + shock * .87);
        e *= .92 + .08 * sin(uTime * 63. + z * 21.);
        vec3 c = mix(uG, vec3(.75,.87,1.), clamp(e + uI * .21, 0., 1.));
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

function fields(body, glow) {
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
  const core = luminous(glow, .06);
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
  const legs = Array.from({ length: 4 }, (_, i) => landingGear(body, frame, PI / 4 + i * PI / 2, metal));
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
      for (const { arm, ankle } of legs) {
        arm.rotation.y = (.985 * PI) * (1 - st.gear) + .62 * st.gear;
        ankle.rotation.y = -arm.rotation.y;
      }
      body.position.set(0, 0, 0);
      if (st.pow > .2) {
        body.position.set(Math.sin(193 * t), Math.cos(157 * t), 0)
          .clampLength(0, 1).multiplyScalar(.006 * Math.min(st.pow, 1));
      }
      wings.forEach(({ hinge, tip, s, lamp }, i) => {
        hinge.rotation.z = s * (.104 + (1 - st.spread) * 1.17) + bank * .096;
        hinge.updateMatrix();
        tips[i].copy(tip).applyMatrix4(hinge.matrix).add(body.position);
        lamp.visible = Math.sin(t * 4) > .55 || rel > .5;
      });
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
      core.uniforms.uK.value = .06 + main.v * 2;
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
