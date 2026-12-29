// The weight aboard. A planet pulls the way it lies and as hard as it is near;
// the engines only add a gentle push toward the stern (the rest is damped).
import { Vector3 } from 'three';
export const MOST = 24;          // m/s2 the deck lets through: the cabin's dampers take the rest
const ON = .4, OFF = .2, LEAN = Math.cos(14 * Math.PI / 180);
// pull: gravity, thrust: the rest of what is felt, both in station axes.
// had: whether there was weight before. Null: afloat.
export function weight(pull, thrust, had) {
  const g = pull.clone(), t = Math.max(0, -thrust.y); g.y -= t / (1 + t / 4); // 1 g of engine is felt as .3, any more never as .4: the planet decides what is down
  const a = g.length(); if (a < (had ? OFF : ON)) return null;
  if (-g.y / a > LEAN) g.set(0, -a, 0); // nearly upright: the decks are level
  return a > MOST ? g.multiplyScalar(MOST / a) : g;
}
export const NONE = new Vector3();
