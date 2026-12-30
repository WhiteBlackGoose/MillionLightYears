// The workers that light the rooms, several at a time. What one of them does
// not bring back is left to whoever asked (missing()).
export class BakeCrew {
  // jobs: [{ id, room }] or [{ id, piece, size }], done(id, out): called as they come.
  constructor(jobs, set, done, { make = () => new Worker(new URL('./bake-worker.js', import.meta.url), { type: 'module' }), count = Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 2)) } = {}) {
    const size = j => j.size ?? j.room.p.length; this.todo = [...jobs].sort((a, b) => size(b) - size(a)); this.open = new Set(jobs.map(j => j.id)); this.broken = false; this.all = [];
    for (let i = 0; i < Math.min(count, jobs.length) && !this.broken; i++) { let w; try { w = make(); } catch { break; } this.all.push(w); const next = () => { const j = this.todo.shift(); if (j) w.postMessage(j); else w.terminate(); };
      w.onmessage = ({ data }) => { if (this.open.delete(data.id)) done(data.id, data.out); next(); }; w.onerror = w.onmessageerror = () => this.stop(); w.postMessage(set); next(); }
    if (!this.all.length) this.broken = true;
  }
  get busy() { return this.open.size > 0 && !this.broken; }
  stop() { this.broken = true; for (const w of this.all) w.terminate(); }
}
