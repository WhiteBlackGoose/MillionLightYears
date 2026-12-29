// The burst laser: a long, slim rifle with a scope. One hard flash, then it
// fills up again. Same shape of thing as blaster.js: group, muzzle, grip, update.
import * as T from 'three';
import { toolKit } from './extinguisher.js';
const SHELL = 0xe3e6e5, DARK = 0x121922, STEEL = 0x7f909b, ORANGE = 0xf45612, GOLD = 0xd9a441;
export function makePulse() {
  const group = new T.Group(); group.name = 'pulse'; const { add, along, hose, done } = toolKit(), axis = .082, mouth = -.52, muzzle = new T.Vector3(0, axis, mouth), grip = new T.Vector3(-.03, .02, -.2), ring = (r, t, z, c, y = axis) => add(new T.TorusGeometry(r, t, 8, 30), c, 0, y, z);
  // Grip, guard, trigger.
  add(new T.CapsuleGeometry(.021, .085, 6, 14).rotateX(-.22), DARK, 0, -.014, .014); for (let i = 0; i < 5; i++) add(new T.TorusGeometry(.0215, .0028, 6, 18).rotateX(Math.PI / 2 - .22), STEEL, 0, .01 - i * .015, .01 + i * .0033);
  add(hose(.0042, [0, .034, -.028], [0, .004, -.06], [0, -.034, -.052], [0, -.058, .012]), GOLD); add(new T.CapsuleGeometry(.0055, .03, 4, 8).rotateX(.35), ORANGE, 0, .008, -.03);
  // Receiver: a rounded shell in two halves with a seam, a stock that ends at the wrist.
  add(along([0, .13], [.022, .126], [.031, .11], [.034, .04], [.034, .003]), SHELL, 0, axis - .006, 0); add(along([.034, -.003], [.034, -.1], [.029, -.135], [.021, -.15], [0, -.15]), SHELL, 0, axis - .006, 0); add(along([.0325, .004], [.0325, -.004]), DARK, 0, axis - .006, 0);
  ring(.0345, .003, .085, ORANGE, axis - .006); ring(.0345, .003, -.095, GOLD, axis - .006); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(new T.CylinderGeometry(.0035, .0035, .004, 10).rotateZ(Math.PI / 2), STEEL, s * .034, axis - .004, .06 - i * .04);
  // The barrel between its three rails, coils along it, a flared mouth.
  add(along([.012, -.14], [.012, -.47], [.0165, -.482], [.018, -.52], [.0135, -.52], [.0085, -.48], [.0085, -.14]), STEEL, 0, axis, 0); for (let i = 0; i < 7; i++) ring(.0155, .0038, -.19 - i * .036, i % 2 ? DARK : GOLD);
  for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + k * 2.0944; add(new T.CapsuleGeometry(.0052, .3, 4, 10).rotateX(Math.PI / 2), SHELL, Math.cos(a) * .026, axis + Math.sin(a) * .026, -.3); } for (const z of [-.17, -.3, -.445]) add(along([.0315, .006], [.0315, -.006], [.022, -.006], [.022, .006], [.0315, .006]), DARK, 0, axis, z);
  add(new T.CapsuleGeometry(.013, .07, 6, 14).rotateX(Math.PI / 2), DARK, 0, axis - .043, -.2); add(hose(.005, [.02, axis - .02, -.02], [.043, axis - .02, -.09], [.03, axis - .03, -.17]), ORANGE);
  // The scope on two feet: eyepiece, tube, a wide front lens, two knobs.
  const top = axis + .068; add(along([.019, .095], [.021, .09], [.021, .055], [.0145, .04], [.0145, -.05], [.024, -.085], [.0255, -.125], [.0215, -.125], [.02, -.085], [.0115, -.05], [.0115, .04], [.0165, .055], [.0165, .09], [.019, .095]), DARK, 0, top, 0); ring(.0252, .0025, -.122, GOLD, top); ring(.0212, .0022, .088, ORANGE, top);
  for (const z of [.025, -.035]) add(new T.CylinderGeometry(.007, .01, .036, 14), STEEL, 0, axis + .042, z); add(new T.CylinderGeometry(.008, .008, .014, 18), STEEL, 0, top + .02, -.005); add(new T.CylinderGeometry(.008, .008, .014, 18).rotateZ(Math.PI / 2), STEEL, .02, top, -.005);
  group.add(done());
  const glow = new T.MeshBasicMaterial({ color: 0 }), lens = new T.MeshBasicMaterial({ color: new T.Color(.1, .5, .8) }), on = (g, m, y, z) => { const q = new T.Mesh(g, m); q.position.set(0, y, z); q.layers.enable(1); group.add(q); return q; };
  on(new T.CircleGeometry(.0215, 26).rotateY(Math.PI), lens, top, -.118); on(new T.CircleGeometry(.0165, 24), lens, top, .086); on(new T.CylinderGeometry(.0045, .0045, .2, 10).rotateX(Math.PI / 2), glow, axis + .0395, -.06); on(new T.CircleGeometry(.0085, 20).rotateY(Math.PI), glow, axis, -.5);
  function update(dt, { draw = 1, kick = 0, charge = 1 }) { const p = T.MathUtils.smoothstep(draw, .2, .85), f = p * (.06 + .94 * charge * charge + 2 * kick); glow.color.setRGB(3.4 * f, .9 * f, 9 * f); muzzle.z = mouth + .012 * kick; }
  update(0, { draw: 0 }); return { group, muzzle, grip, update };
}
