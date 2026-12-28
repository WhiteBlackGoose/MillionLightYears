import { Vector3 } from 'three';

// How hard a landing is for someone in a suit, by speed into the surface
// (m/s). 8 m/s is a 3.3 m drop on Earth, 16 m/s a 13 m one; water gives more.
// Only a warning: the astronaut always survives.
export const FALL = { ground: [8, 16], water: [15, 26] };
export const fallLevel = (speed, water = false) => { const [injury, lethal] = FALL[water ? 'water' : 'ground']; return speed >= lethal ? 2 : speed >= injury ? 1 : 0; };

const BOOT = 1.75, REACH = 120, TERMINAL = 48, HOLD = 6;
const p = new Vector3(), v = new Vector3(), up = new Vector3(), foot = new Vector3();

// Follow the ballistic arc from here until the boots meet terrain, water or
// anything solid. pos is relative to the body's centre.
export function predictImpact(pos, velocity, vy, body, contacts, sea = false) {
  const g = Math.max(.002, body.g);
  const ground = r => { const h = body.terrain.floor ? body.terrain.floor(up, r) : body.terrain.height(up); return sea && h < 0 ? { r: body.R, water: true } : { r: body.R + h, water: false }; };
  p.copy(pos); up.copy(p).normalize(); v.copy(velocity).addScaledVector(up, vy);
  for (let i = 0; i < REACH; i++) {
    const dt = Math.min(.1, .7 / Math.max(1, v.length()));
    v.addScaledVector(up, -g * dt); const down = v.dot(up); if (down < -TERMINAL) v.addScaledVector(up, -TERMINAL - down);
    p.addScaledVector(v, dt); up.copy(p).normalize();
    const speed = Math.max(0, -v.dot(up)), s = ground(p.length() - 1.2);
    if (p.length() - BOOT <= s.r) return { speed, water: s.water };
    const n = contacts.collide(foot.copy(p).addScaledVector(up, -1.43), .32, .04);
    if (n && n.dot(up) > .57 && speed > 0) return { speed, water: false };
  }
  // Still high up: only the ground below is left to hit.
  const s = ground(p.length() - 1.2), down = -v.dot(up), h = Math.max(0, p.length() - BOOT - s.r);
  return { speed: Math.min(TERMINAL, Math.sqrt(down * down + 2 * g * h)), water: s.water };
}

// Per-frame state: { live, level, speed, height, water } to show, or null.
export class FallWatch {
  constructor() { this.reset(); }
  reset() { this.top = null; this.ahead = null; this.wait = 0; this.last = null; this.left = 0; }
  step(dt, { pos, velocity, vy, grounded, thrusting, impact = 0, splash = 0, body, contacts, sea = false }) {
    const r = pos.length(), hit = Math.max(impact, splash), top = Math.max(this.top ?? r, r);
    this.left -= dt; if (this.left <= 0) this.last = null;
    const level = fallLevel(hit, splash > 0);
    if (level && (!this.last || level >= this.last.level || this.left < HOLD - 1)) {
      this.last = { live: false, level, speed: hit, height: top - r, water: splash > 0 }; this.left = HOLD;
    }
    // The drop counts from the last time the ground or the jetpack held them.
    if (grounded || thrusting || splash > 0) { this.top = r; this.ahead = null; this.wait = 0; return this.last; }
    this.top = top;
    if (vy > -1.5) { this.ahead = null; this.wait = 0; return this.last; }
    if ((this.wait -= dt) <= 0) { this.wait = .12; const a = predictImpact(pos, velocity, vy, body, contacts, sea); this.ahead = { live: true, level: fallLevel(a.speed, a.water), speed: a.speed, water: a.water }; }
    this.ahead.height = top - r;
    return this.ahead.level ? this.ahead : this.last;
  }
}
