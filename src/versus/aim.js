// Shows which way something faces: a flat fan as wide as a gun swings, with an arrow in its middle; for furniture only the arrow.
import * as THREE from 'three';
const flat = pts => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => i ? s.lineTo(x, z) : s.moveTo(x, z)); return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); };
const arrow = (a, b, w) => flat([[-w * .32, a], [w * .32, a], [w * .32, b - w * 1.2], [w, b - w * 1.2], [0, b], [-w, b - w * 1.2], [-w * .32, b - w * 1.2]]);
let shared = null; const parts = () => shared ||= { fan: new THREE.RingGeometry(5.2, 19, 48, 1, Math.PI * .5 - .62, 1.24).rotateX(Math.PI / 2), rim: new THREE.RingGeometry(18.7, 19, 64, 1, Math.PI * .5 - .62, 1.24).rotateX(Math.PI / 2), long: arrow(5.4, 23, 1.5), short: arrow(0, .5, .16) };
export function aimMark() { const g = new THREE.Group(), p = parts(), M = (geo, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffa23c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.renderOrder = 5; m.frustumCulled = false; g.add(m); return m; }; g.gun = [M(p.fan, .2), M(p.rim, .85), M(p.long, .9)]; g.thing = [M(p.short, .95)]; g.visible = false;
  // p: where; r: which way; gun: with the fan; ok: free ahead; front: how far before its middle the arrow begins
  g.show = (at, r, gun, ok = true, front = 0) => { g.visible = true; g.position.set(...at); g.rotation.set(0, r, 0); for (const m of g.gun) { m.visible = gun; m.material.color.set(ok ? 0xffa23c : 0xff4a3a); } for (const m of g.thing) { m.visible = !gun; m.position.z = front; } };
  g.free = () => { g.removeFromParent(); g.children.forEach(m => m.material.dispose()); }; return g; }
