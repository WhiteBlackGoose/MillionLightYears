// What one holds on foot: nothing, the pistol or the blast gun. The wheel goes
// round; a weapon is drawn and put away before the next one comes. No drawing.
import { WEAPONS } from './combat/weapons.js';
export const ARMS = ['hand', 'pistol', 'blast', 'laser', 'pulse'];
const DRAW = .32, STOW = .2, KICK = { pistol: .16, blast: .34, laser: .1, pulse: .3 };
export class Sidearm {
  constructor() { this.pick = 0; this.kind = null; this.on = 0; this.kick = 0; this.heat = 0; this.cool = { pistol: 0, blast: 0, pulse: 0 }; this.warm = 0; this.tired = false; this.beam = false; }
  get name() { return ARMS[this.pick]; }
  // has(kind): does one own it?
  turn(d) { do this.pick = (this.pick + Math.sign(d) + ARMS.length) % ARMS.length; while (this.pick && this.has && !this.has(this.name)); return this.name; }
  // Charged again: 0..1.
  get charge() { return this.kind === 'laser' ? 1 - this.warm : this.kind ? 1 - this.cool[this.kind] / WEAPONS[this.kind].every : 1; }
  // In the hand and full: only then does a click count. One made earlier is not kept for later.
  get ready() { return !!this.kind && this.kind === this.name && this.on >= 1 && (this.kind === 'laser' ? !this.tired : !(this.cool[this.kind] > 0)); }
  // able: hands free for it. Returns the kind that fires now, or null.
  step(dt, able, fire) {
    this.beam = false; if (!this.lit) this.warm = Math.max(0, this.warm - dt / WEAPONS.laser.rest); this.lit = false; if (this.tired && !this.warm) this.tired = false;
    if (able && fire && !this.pick) this.pick = 1; // the trigger with bare hands draws the pistol
    const want = able && this.pick ? this.name : null;
    for (const k in this.cool) this.cool[k] = Math.max(0, this.cool[k] - dt);
    this.heat = Math.max(0, this.heat - dt * .45);
    if (this.kind) this.kick = Math.max(0, this.kick - dt / KICK[this.kind]);
    if (want !== this.kind) { this.on = Math.max(0, this.on - dt / STOW); if (!this.on || !this.kind) { this.on = 0; this.kick = 0; this.kind = want; } return null; }
    if (!want) return null;
    this.on = Math.min(1, this.on + dt / DRAW); if (want === 'laser') { // as long as the trigger is held, until it is hot
      if (fire && this.on >= 1 && !this.tired) { this.beam = this.lit = true; this.warm = Math.min(1, this.warm + dt / WEAPONS.laser.hot); if (this.warm >= 1) this.tired = true; this.heat = this.warm; } return null; }
    if (!fire || this.on < 1 || this.cool[want] > 0) return null;
    this.cool[want] = WEAPONS[want].every; this.kick = 1; this.heat = Math.min(1, this.heat + (want === 'pistol' ? .14 : .45)); return want;
  }
}
