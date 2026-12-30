// How much faster than the clock on the wall ship time runs while the ship
// holds a high speed. Even at 0.6 c the next star is a quarter of an hour
// away; so from gear 4 on a share of the way to whatever is nearest passes
// every second, more in higher gears. Speeds that cover more by themselves
// are left alone.
export const FROM = 4, share = gear => gear < FROM - .05 ? 0 : Math.min(.4, .04 + .08 * (gear - FROM));
// What counts as near: something ahead in full, something abeam nearly twice as
// far, something left behind two and a half times. o: from the ship to it, u: the course.
export const ahead = (o, u, R) => { const l = o.length() || 1; return Math.max(0, l - R) * (1.75 - .75 * o.dot(u) / l); };
export class Cruise {
  constructor() { this.k = 0; }
  // w: proper speed (m/s), near: distance to the nearest surface (m).
  step(dt, on, gear, w, near) {
    const goal = on ? share(gear) : 0; if (!goal) { this.k = 0; return 1; }
    this.k += (goal - this.k) * (1 - Math.exp(-dt * 1.6)); return Math.max(1, near * this.k / Math.max(w, 1));
  }
}
