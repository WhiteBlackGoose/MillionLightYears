// Where the ship is, told from the body it keeps company with. The planets go
// on while a game loads, tens of kilometres a second: a place in the system
// alone would leave the ship behind them, a bit further with every start.
import { Quaternion, Vector3 } from 'three';
const ok = (a, n) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
// turns: low over it, where the ship goes round with the ground.
export function tellPlace(b, pos, q, dir, turns = false) {
  if (!b) return undefined; const back = turns ? b.spinQ.clone().invert() : new Quaternion();
  return { b: b.name, p: pos.clone().sub(b.pos).applyQuaternion(back).toArray(), q: back.clone().multiply(q).toArray(), d: dir.clone().applyQuaternion(back).toArray(), s: turns ? 1 : 0 };
}
// ship: { pos, q }; dir: the course. Returns the body, or null when there is no such place.
export function takePlace(n, bodies, ship, dir) {
  const b = n && ok(n.p, 3) && ok(n.q, 4) && ok(n.d, 3) ? bodies.find(o => o.name === n.b) : null; if (!b) return null; const on = n.s ? b.spinQ : new Quaternion();
  ship.pos.fromArray(n.p).applyQuaternion(on).add(b.pos); ship.q.fromArray(n.q).premultiply(on).normalize(); dir?.fromArray(n.d).applyQuaternion(on); return b;
}
