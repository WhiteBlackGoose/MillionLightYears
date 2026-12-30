// The rover's two weapons: 1 a laser, a bit stronger than the one in the hand,
// 2 the plasma rockets (rover-fx.js). No drawing and no input here.
import { WEAPONS } from './combat/weapons.js';
const W = WEAPONS.roverlaser;
export class RoverGuns {
  constructor() { this.pick = 1; this.warm = 0; this.tired = false; this.beam = false; }
  take(n) { if (n !== 1 && n !== 2 || n === this.pick) return false; this.pick = n; return true; }
  turn() { return this.take(3 - this.pick); }
  // fire: the trigger; rocket: the rocket key, whatever is picked. Returns
  // whether a rocket is wanted; `beam` tells whether the laser is on.
  step(dt, on, fire, rocket = false) {
    this.beam = !!(on && fire && this.pick === 1 && !this.tired);
    if (this.beam) { this.warm = Math.min(1, this.warm + dt / W.hot); if (this.warm >= 1) this.tired = true; }
    else { this.warm = Math.max(0, this.warm - dt / W.rest); if (!this.warm) this.tired = false; }
    return !!(on && (rocket || fire && this.pick === 2));
  }
}
