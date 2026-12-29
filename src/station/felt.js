// The weight aboard. A planet pulls the way it lies and as hard as it is near;
// the engines add their push toward the stern (braking and turns are damped).
import { Vector3 } from 'three';
export const MOST = 24;          // m/s2 the deck lets through: the cabin's dampers take the rest
const ON = .4, OFF = .2, LEAN = Math.cos(14 * Math.PI / 180);
// pull: gravity, thrust: the rest of what is felt, both in station axes.
// had: whether there was weight before. Null: afloat.
export function weight(pull, thrust, had) {
  const g = pull.clone(); g.y -= Math.max(0, -thrust.y); const a = g.length(); if (a < (had ? OFF : ON)) return null;
  if (-g.y / a > LEAN) g.set(0, -a, 0); // nearly upright: the decks are level
  return a > MOST ? g.multiplyScalar(MOST / a) : g;
}
export const NONE = new Vector3();
