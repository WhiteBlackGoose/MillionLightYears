// The ship's own drones: how many stand ready in which bay, and the next ones
// taking shape. Bays 0 and 2 (one in each wing) hold small ones, 1 and 3 large.
export const CAP = { small: 5, large: 2 }, EVERY = { small: 120, large: 300 };
export const kindOf = i => i % 2 ? 'large' : 'small';
const ROOMS = { small: [0, 2], large: [1, 3] }, whole = (x, top) => Math.max(0, Math.min(top, Math.floor(+x) || 0));
export class Bays {
  constructor() { this.follow = false; this.load(null); this.out = []; }
  load(o) { this.n = [0, 1, 2, 3].map(i => o?.n ? whole(o.n[i], CAP[kindOf(i)]) : CAP[kindOf(i)]); this.t = [0, 1].map(i => Math.max(0, Math.min(.999, +(o?.p ?? o?.t)?.[i] || 0))); this.version = (this.version || 0) + 1; }
  save() { return { n: [...this.n], p: this.t.map(v => +v.toFixed(3)) }; }
  ready(kind) { return ROOMS[kind].reduce((s, i) => s + this.n[i], 0); }
  // 0..1 of the one being built, or 1 when every place is taken.
  progress(kind) { return ROOMS[kind].some(i => this.n[i] < CAP[kind]) ? this.t[kind === 'small' ? 0 : 1] : 1; }
  // Where the next one goes: the emptier wing.
  next(kind) { const [a, b] = ROOMS[kind]; return this.n[b] < this.n[a] ? b : a; }
  step(dt) {
    ['small', 'large'].forEach((kind, k) => { if (!ROOMS[kind].some(i => this.n[i] < CAP[kind])) { this.t[k] = 0; return; } this.t[k] = Math.min(this.follow ? .999 : 9, this.t[k] + dt / EVERY[kind]);
      if (this.t[k] >= 1 && !this.follow) { this.t[k] -= 1; const i = this.next(kind); this.n[i]++; this.version++; this.out.push({ kind, bay: i }); } });
  }
  take(i) { if (!(this.n[i] > 0)) return false; this.n[i]--; this.version++; return true; }
  back(i) { if (!(i >= 0 && i < 4) || this.n[i] >= CAP[kindOf(i)]) return false; this.n[i]++; this.version++; return true; }
  // New ones since last asked, for the ringing and the light.
  news() { return this.out.splice(0); }
  // From the host.
  importState(o) { if (!Array.isArray(o?.n) || !Array.isArray(o?.p ?? o?.t)) return; if (Number.isInteger(o.new) && o.new >= 0 && o.new < 4) this.out.push({ kind: kindOf(o.new), bay: o.new }); this.load(o); }
}
