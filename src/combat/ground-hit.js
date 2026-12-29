// Where a shot meets the ground. It flies tens of metres in a picture, so its
// whole way is looked at, not only where it ends; caves and holes blasted into
// the rock are open, and water counts as ground.
import { Vector3 } from 'three';
const q = new Vector3(), a0 = new Vector3();
// Metres to the nearest ground (negative inside), p in the body's own frame.
export function groundGap(b, p) {
  const Ed = b.terrain.edits, l = p.length() || 1, h = Ed.height(p.x / l, p.y / l, p.z / l, 2), above = l - b.R - (b.P?.sea ? Math.max(0, h) : h);
  return Ed.holes.length ? Math.max(above, -Ed.holeDist(p.x, p.y, p.z)) : above;
}
// 0..1 along the way from a to b, or -1. fresh: it just left a muzzle, which
// may poke into a wall: that first bit of rock (up to 3 m) does not count.
export function groundHit(body, a, b, fresh = false) {
  const L = a.distanceTo(b); if (!(L > 0)) return groundGap(body, a) < 0 ? 0 : -1;
  a0.copy(a); const at = d => groundGap(body, q.copy(a0).lerp(b, d / L)); let d = 0, g = at(0);
  if (g < 0) { if (!fresh) return 0; while (g < 0 && d < Math.min(3, L)) { d = Math.min(L, d + .25); g = at(d); } if (g < 0) return 0; }
  while (d < L) {
    const was = d; d = Math.min(L, d + Math.max(.6, g * .5)); g = at(d);
    if (g < 0) { let lo = was, hi = d; for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (at(m) < 0) hi = m; else lo = m; } return hi / L; }
  }
  return -1;
}
