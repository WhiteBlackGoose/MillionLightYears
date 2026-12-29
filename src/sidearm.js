// What one holds on foot: nothing, the pistol or the blast gun. The wheel goes
// round; a weapon is drawn and put away before the next one comes. No drawing.
import { WEAPONS } from './combat/weapons.js';
export const ARMS = ['hand', 'pistol', 'blast'];
const DRAW = .32, STOW = .2, KICK = { pistol: .16, blast: .34 };
export class Sidearm {
  constructor() { this.pick = 0; this.kind = null; this.on = 0; this.kick = 0; this.heat = 0; this.cool = { pistol: 0, blast: 0 }; }
  get name() { return ARMS[this.pick]; }
  turn(d) { this.pick = (this.pick + Math.sign(d) + ARMS.length) % ARMS.length; return this.name; }
  // Charged again: 0..1.
  get charge() { return this.kind ? 1 - this.cool[this.kind] / WEAPONS[this.kind].every : 1; }
  // able: hands free for it. Returns the kind that fires now, or null.
  step(dt, able, fire) {
    if (able && fire && !this.pick) this.pick = 1; // the trigger with bare hands draws the pistol
    const want = able && this.pick ? this.name : null;
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    this.heat = Math.max(0, this.heat - dt * .45);
    if (this.kind) this.kick = Math.max(0, this.kick - dt / KICK[this.kind]);
    if (want !== this.kind) { this.on = Math.max(0, this.on - dt / STOW); if (!this.on || !this.kind) { this.on = 0; this.kick = 0; this.kind = want; } return null; }
    if (!want) return null;
    this.on = Math.min(1, this.on + dt / DRAW); if (!fire || this.on < 1 || this.cool[want] > 0) return null;
    this.cool[want] = WEAPONS[want].every; this.kick = 1; this.heat = Math.min(1, this.heat + (want === 'blast' ? .45 : .14)); return want;
  }
}
