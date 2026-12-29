// What the crew takes in hand against damage: the extinguisher (foam) and the
// welding torch. The same shape of thing as a weapon (blaster.js), so the arms
// know how to hold it: group, muzzle, grip (left palm), update.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const RED = 0xd8261c, WHITE = 0xe6e9e8, DARK = 0x131a21, STEEL = 0x8c9ba5, YELLOW = 0xf2b01e;
// Parts in one mesh, each with its own colour.
export function toolKit() {
  const parts = [];
  const add = (g, color, x = 0, y = 0, z = 0) => { g.deleteAttribute('uv'); g.translate(x, y, z); const c = new T.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); parts.push(g.index ? g.toNonIndexed() : g); };
  const along = (...p) => new T.LatheGeometry(p.map(([r, z]) => new T.Vector2(r, z)), 28).rotateX(Math.PI / 2), hose = (r, ...p) => new T.TubeGeometry(new T.CatmullRomCurve3(p.map(q => new T.Vector3(...q))), 28, r, 10);
  const done = () => { const m = new T.Mesh(mergeGeometries(parts), new T.MeshStandardMaterial({ vertexColors: true, metalness: .3, roughness: .36 })); m.layers.enable(1); return m; };
  return { add, along, hose, done };
}
export function makeTool(kind) {
  const foam = kind === 'foam', group = new T.Group(), { add, along, hose, done } = toolKit(); group.name = kind;
  // The grip, its guard and the lever under the fingers.
  add(new T.CapsuleGeometry(.021, .085, 6, 14).rotateX(-.2), DARK, 0, -.012, .012); for (let i = 0; i < 5; i++) add(new T.TorusGeometry(.0215, .003, 6, 18).rotateX(Math.PI / 2 - .2), STEEL, 0, .012 - i * .015, .008 + i * .003);
  add(hose(.0045, [0, .03, -.03], [0, .004, -.062], [0, -.04, -.052], [0, -.062, .012]), YELLOW); add(new T.CapsuleGeometry(.006, .055, 4, 8).rotateX(.25), STEEL, 0, -.004, -.034);
  const axis = .07, mouth = foam ? -.36 : -.27, muzzle = new T.Vector3(0, axis, mouth), grip = new T.Vector3(-.03, foam ? -.01 : .015, -.15);
  add(along([0, .075], [.024, .072], [.03, .06], [.03, -.05], [.022, -.062], [.018, -.12], [0, -.12]), foam ? WHITE : YELLOW, 0, axis, 0); add(new T.TorusGeometry(.0305, .004, 8, 28), DARK, 0, axis, .03); add(new T.TorusGeometry(.0305, .004, 8, 28), DARK, 0, axis, -.03);
  if (foam) {
    // A bottle below the barrel, a gauge, the hose and the wide horn.
    add(along([0, .1], [.03, .096], [.05, .078], [.056, .05], [.056, -.12], [.05, -.146], [.026, -.162], [.02, -.18], [0, -.18]), RED, 0, -.035, -.17 + .02); for (const z of [.02, -.09]) add(new T.TorusGeometry(.0565, .004, 8, 32), WHITE, 0, -.035, -.15 + z);
    add(along([.0572, .005], [.0572, -.07]), WHITE, 0, -.035, -.15); add(new T.CylinderGeometry(.018, .018, .014, 20).rotateZ(Math.PI / 2), STEEL, .034, axis + .012, .005); add(new T.CylinderGeometry(.014, .014, .016, 20).rotateZ(Math.PI / 2), WHITE, .035, axis + .012, .005);
    add(hose(.0095, [0, -.035, -.325], [.05, -.03, -.35], [.075, .02, -.29], [.045, .06, -.2], [.012, axis, -.17]), DARK);
    add(along([.017, -.11], [.018, -.2], [.024, -.24], [.045, -.35], [.047, -.36], [.043, -.36], [.021, -.24], [.013, -.2], [.013, -.11]), DARK, 0, axis, 0); add(new T.TorusGeometry(.0455, .004, 8, 32), RED, 0, axis, -.357);
  } else {
    add(along([.018, -.11], [.018, -.17], [.012, -.185], [.011, -.25], [.007, -.27], [.004, -.27], [.004, -.11]), STEEL, 0, axis, 0); for (let i = 0; i < 4; i++) add(new T.TorusGeometry(.021, .0035, 8, 24), STEEL, 0, axis, -.125 - i * .013);
    for (const s of [-1, 1]) add(new T.CapsuleGeometry(.014, .07, 6, 14).rotateX(Math.PI / 2), s < 0 ? RED : 0x2d78c4, s * .034, axis - .012, .01); add(hose(.006, [-.034, axis - .012, -.03], [-.03, axis - .01, -.09], [-.012, axis, -.13]), DARK); add(hose(.006, [.034, axis - .012, -.03], [.03, axis - .01, -.09], [.012, axis, -.13]), DARK);
  }
  group.add(done());
  // The torch's flame; the white throat of the horn.
  const glow = new T.MeshBasicMaterial({ color: 0, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), tip = new T.Mesh(foam ? new T.CircleGeometry(.04, 24).rotateY(Math.PI) : new T.ConeGeometry(.008, .07, 12).rotateX(-Math.PI / 2), glow); tip.position.set(0, axis, mouth + (foam ? .012 : -.035)); tip.layers.enable(1); group.add(tip);
  let t = 0; function update(dt, { draw = 1, heat = 0 }) { t += dt; const f = heat * (.8 + .2 * Math.sin(t * 71) * Math.sin(t * 43)); tip.visible = draw > .9 && heat > 0; if (foam) glow.color.setRGB(.8 * f, .9 * f, f); else glow.color.setRGB(2.5 * f, 6 * f, 13 * f); if (!foam) tip.scale.set(1, 1, .7 + .5 * f); }
  update(0, { draw: 0 }); return { group, muzzle, grip, update };
}
// Out it comes when there is work, away when there is none. No drawing.
export class ToolHand {
  constructor() { this.on = 0; this.kind = null; this.rest = 0; }
  // want: 'foam', 'weld' or null. Held a moment longer, so that a short pause does not put it away.
  step(dt, want) { if (want) this.rest = .5; else this.rest = Math.max(0, this.rest - dt); const same = want === this.kind; if (want && (same || !this.on)) { this.kind = want; this.on = Math.min(1, this.on + dt / .3); } else if (want || !this.rest) { this.on = Math.max(0, this.on - dt / .2); if (!this.on) this.kind = null; } this.busy = !!want && same && this.on >= .9; return this.on > 0; }
}
