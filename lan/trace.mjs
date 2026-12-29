// The players' flight recorders (src/trace.js), one line each, in one file.
import { appendFile, mkdirSync, statSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
const MAX = 20e6;
export class TraceLog {
  constructor(file) { this.file = file; this.rate = new Map(); try { mkdirSync(dirname(file), { recursive: true }); if (statSync(file).size > MAX) renameSync(file, file + '.old'); } catch { /* new */ } }
  // At most 60 lines a minute from one player, none of them long.
  take(p, m, now = Date.now()) {
    let r = this.rate.get(p.id); if (!r || now - r.t > 60000) this.rate.set(p.id, r = { t: now, n: 0 }); if (++r.n > 60) return false;
    const { t, from, to, ...o } = m, s = JSON.stringify({ at: new Date(now).toISOString().slice(11, 23), who: p.name, ...o }); if (s.length > 4000) return false;
    appendFile(this.file, s + '\n', () => {}); return true;
  }
}
