// How hard a landing is for someone in a suit, by speed into the surface
// (m/s). 8 m/s is a 3.3 m drop on Earth, 16 m/s a 13 m one; water gives more.
// Only a notice: the astronaut always survives.
export const FALL = { ground: [8, 16], water: [15, 26] };
export const fallLevel = (speed, water = false) => { const [injury, lethal] = FALL[water ? 'water' : 'ground']; return speed >= lethal ? 2 : speed >= injury ? 1 : 0; };

const HOLD = 6; // seconds the notice stays

// The last hard landing: { level, speed, height, water } to show, or null.
export class FallWatch {
  constructor() { this.reset(); }
  reset() { this.top = null; this.last = null; this.left = 0; }
  step(dt, { pos, grounded, thrusting, impact = 0, splash = 0 }) {
    const r = pos.length(), speed = Math.max(impact, splash), water = splash > 0, level = fallLevel(speed, water);
    this.top = Math.max(this.top ?? r, r);
    if ((this.left -= dt) <= 0) this.last = null;
    if (level && (!this.last || level >= this.last.level || this.left < HOLD - 1)) { this.last = { level, speed, height: this.top - r, water }; this.left = HOLD; }
    // The drop counts from the last time the ground or the jetpack held them.
    if (grounded || thrusting || water) this.top = r;
    return this.last;
  }
}
