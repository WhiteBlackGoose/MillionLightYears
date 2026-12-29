// The flight recorder of a game in the local net: what each player's browser
// was doing when the picture stood still. Goes to the server's log only
// (lan/server.mjs), never anywhere else. Off when playing alone.
const STALL = 140, QUIET = 600, EVERY = 10000, r1 = v => Math.round(v * 10) / 10;
export class Trace {
  // send(o): to the log. look(): a few numbers about the moment.
  constructor({ send, look, now = () => performance.now() }) { Object.assign(this, { send, look, now, on: false, parts: {}, last: {}, times: [], slow: [], hid: 0, quiet: 0, sent: 0 }); }
  start(about) {
    if (this.on) return; this.on = true; this.next = this.now() + EVERY; this.send({ k: 'start', ...about });
    if (this.wired || typeof document === 'undefined') return; this.wired = true;
    document.addEventListener('visibilitychange', () => { this.hid = this.now(); this.tell({ k: document.hidden ? 'hidden' : 'shown' }); });
    addEventListener('error', e => this.tell({ k: 'error', what: String(e.error?.stack || e.message).slice(0, 600) })); addEventListener('unhandledrejection', e => this.tell({ k: 'error', what: String(e.reason?.stack || e.reason).slice(0, 600) }));
    // Chromium says which script held a long frame, others only that one did.
    const kinds = globalThis.PerformanceObserver?.supportedEntryTypes || [], type = ['long-animation-frame', 'longtask'].find(k => kinds.includes(k));
    if (type) new PerformanceObserver(l => { for (const e of l.getEntries()) { this.slow.push(e); if (this.slow.length > 20) this.slow.shift(); } }).observe({ type });
  }
  stop() { this.on = false; }
  tell(o) { if (this.on) this.send({ ...this.look(), ...o }); }
  // Within a frame: begin(), then mark(what) after each piece of work.
  begin() { if (this.on) { this.last = this.parts; this.parts = {}; this.at = this.now(); } }
  mark(k) { if (!this.on) return; const t = this.now(); this.parts[k] = (this.parts[k] || 0) + t - this.at; this.at = t; }
  // raw: ms since the frame before; heard: ms since the ship was last heard of (null: not a guest).
  frame(raw, heard = null) {
    if (!this.on) return; const t = this.now(), awake = !(globalThis.document?.hidden) && t - this.hid > 1500;
    if (awake) { this.times.push(raw); if (raw > STALL) this.stall(t, raw); }
    if (heard !== null && heard > QUIET) this.quiet = Math.max(this.quiet, heard); else if (this.quiet) { this.tell({ k: 'quiet', ms: Math.round(this.quiet) }); this.quiet = 0; }
    if (t > this.next) { this.next = t + EVERY; const a = this.times.sort((x, y) => x - y); this.times = []; if (a.length) this.tell({ k: 'pace', n: a.length, mid: r1(a[a.length >> 1]), p95: r1(a[a.length * .95 | 0]), max: Math.round(a.at(-1)) }); }
  }
  stall(t, raw) {
    if (t - this.sent < 400) return; this.sent = t; const work = Object.fromEntries(Object.entries(this.last).filter(([, v]) => v > 4).map(([k, v]) => [k, Math.round(v)])), o = { ...this.look(), k: 'stall', ms: Math.round(raw), work };
    setTimeout(() => { const s = this.slow.filter(e => e.startTime < t && e.startTime + e.duration > t - raw); this.slow = [];
      if (s.length) o.long = s.slice(-3).map(e => ({ ms: Math.round(e.duration), wait: e.blockingDuration && Math.round(e.blockingDuration), by: e.scripts?.map(q => `${Math.round(q.duration)} ${q.invoker || ''} ${q.sourceFunctionName || ''}@${q.sourceCharPosition ?? ''}`.slice(0, 120)).slice(0, 5) }));
      if (this.on) this.send(o); }, 300);
  }
}
