// The ship's own drones: how many stand ready in which bay, and the next ones
// taking shape. Each of the four bays has room for three small ones and a large
// one. Places are counted 0..7: bay * 2, and one more for its large one.
export const CAP = { small: 3, large: 1 }, EVERY = { small: 120, large: 300 }, PLACES = 8;
export const kindOf = i => i % 2 ? 'large' : 'small', placeOf = (bay, kind) => bay * 2 + (kind === 'large' ? 1 : 0);
const ROOMS = { small: [0, 2, 4, 6], large: [1, 3, 5, 7] }, whole = (x, top) => Math.max(0, Math.min(top, Math.floor(+x) || 0));
export class Bays {
  constructor() { this.follow = false; this.load(null); this.out = []; }
  load(o) { const kept = o?.n?.length === PLACES; this.n = Array.from({ length: PLACES }, (_, i) => kept ? whole(o.n[i], CAP[kindOf(i)]) : CAP[kindOf(i)]); this.t = [0, 1].map(i => Math.max(0, Math.min(.999, +(o?.p ?? o?.t)?.[i] || 0))); this.version = (this.version || 0) + 1; }
  save() { return { n: [...this.n], p: this.t.map(v => +v.toFixed(3)) }; }
  ready(kind) { return ROOMS[kind].reduce((s, i) => s + this.n[i], 0); }
  // 0..1 of the one being built, or 1 when every place is taken.
  progress(kind) { return ROOMS[kind].some(i => this.n[i] < CAP[kind]) ? this.t[kind === 'small' ? 0 : 1] : 1; }
  // Where the next one goes: the emptiest bay.
  next(kind) { return ROOMS[kind].reduce((a, b) => this.n[b] < this.n[a] ? b : a); }
  step(dt) {
    ['small', 'large'].forEach((kind, k) => { if (!ROOMS[kind].some(i => this.n[i] < CAP[kind])) { this.t[k] = 0; return; } this.t[k] = Math.min(this.follow ? .999 : 9, this.t[k] + dt / EVERY[kind]);
      if (this.t[k] >= 1 && !this.follow) { this.t[k] -= 1; const i = this.next(kind); this.n[i]++; this.version++; this.out.push({ kind, bay: i }); } });
  }
  take(i) { if (!(this.n[i] > 0)) return false; this.n[i]--; this.version++; return true; }
  back(i) { if (!(i >= 0 && i < PLACES) || this.n[i] >= CAP[kindOf(i)]) return false; this.n[i]++; this.version++; return true; }
  // New ones since last asked, for the ringing and the light.
  news() { return this.out.splice(0); }
  // From the host.
  importState(o) { if (!Array.isArray(o?.n) || !Array.isArray(o?.p ?? o?.t)) return; if (Number.isInteger(o.new) && o.new >= 0 && o.new < PLACES) this.out.push({ kind: kindOf(o.new), bay: o.new }); this.load(o); }
}
// The rover's own: three small ones and a large one on its back, the next ones made on the way.
export class Rack {
  constructor() { this.load(null); }
  load(o) { this.n = { small: whole(o?.n?.small ?? CAP.small, CAP.small), large: whole(o?.n?.large ?? CAP.large, CAP.large) }; this.t = { small: 0, large: 0 }; this.version = (this.version || 0) + 1; }
  save() { return { n: { ...this.n } }; }
  wait(kind) { return Math.ceil(EVERY[kind] - this.t[kind]); }
  // Gives back what is ready now, or null.
  step(dt) { let made = null; for (const k of ['small', 'large']) { if (this.n[k] >= CAP[k]) { this.t[k] = 0; continue; } if ((this.t[k] += dt) >= EVERY[k]) { this.t[k] = 0; this.n[k]++; this.version++; made = k; } } return made; }
  take(kind) { if (!(this.n[kind] > 0)) return false; this.n[kind]--; this.version++; return true; }
  back(kind) { if (this.n[kind] >= CAP[kind]) return false; this.n[kind]++; this.version++; return true; }
}
