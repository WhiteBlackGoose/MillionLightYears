// Render scale steps. Fixed steps avoid continually reallocating large
// render targets. Auto measures real GPU time per frame (timer queries) and
// keeps it inside the display's refresh budget, so a 60 or 90 Hz panel is
// actually held at 60 or 90; without timer queries it falls back to frame
// intervals.
import { phone } from './device.js';
const levels = [
  {scale:1, samples:2, economy:false},
  {scale:1, samples:0, economy:false},
  {scale:.9, samples:0, economy:false},
  {scale:.82, samples:0, economy:false},
  {scale:.75, samples:0, economy:false},
  {scale:.68, samples:0, economy:true},
  {scale:.62, samples:0, economy:true},
  {scale:.56, samples:0, economy:true},
  {scale:.5, samples:0, economy:true}
];

export class GpuTimer {
  constructor(gl) {
    this.gl = gl; this.ext = gl.getExtension?.('EXT_disjoint_timer_query_webgl2'); this.pending = []; this.ms = 0; this.open = null;
  }
  begin() { if (!this.ext || this.open || this.pending.length > 3) return; const q = this.gl.createQuery(); this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.open = q; }
  end() { if (!this.open) return; this.gl.endQuery(this.ext.TIME_ELAPSED_EXT); this.pending.push(this.open); this.open = null; }
  // Latest finished measurement in ms, or 0 when none came in.
  poll() {
    const gl = this.gl; let got = 0;
    if (this.pending.length && gl.getParameter(this.ext.GPU_DISJOINT_EXT)) { for (const q of this.pending) gl.deleteQuery(q); this.pending = []; return 0; }
    while (this.pending.length) {
      const q = this.pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      got = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); this.pending.shift();
    }
    return got;
  }
}

export class Quality {
  constructor(mode='Auto') {
    this.select(mode);
    this.ints = [];
  }
  select(mode) {
    this.mode=['Auto','Performance','Quality'].includes(mode) ? mode : 'Auto';
    this.level=this.mode==='Quality'?0:this.mode==='Performance'?6:phone?5:3;
    this.elapsed=this.frames=this.good=this.gpu=this.gpuN=0;
  }
  // Display refresh period: the shortest common frame interval seen lately.
  get period() {
    if (this.ints.length < 30) return 16.7;
    const s = [...this.ints].sort((a, b) => a - b);
    // Targets 60–90 Hz: a faster panel (144 Hz) is not worth halving the resolution for.
    return Math.min(16.7, Math.max(11.1, s[Math.floor(s.length * .1)]));
  }
  // ms: frame interval; gpu: GPU time of a recent frame (0 if unknown).
  sample(ms, gpu = 0) {
    if(ms<=0 || ms>1000) return false;
    this.ints.push(ms); if (this.ints.length > 240) this.ints.shift();
    if(this.mode!=='Auto') return false;
    if (gpu > 0) { this.gpu += gpu; this.gpuN++; }
    this.elapsed+=ms;
    this.frames++;
    if(this.elapsed<700 || this.frames<4) return false;
    const before=this.level, budget=this.period*.88;
    // The window right after a change still holds frames of the old level.
    if (this.settle) { this.settle = 0; this.elapsed = this.frames = this.gpu = this.gpuN = 0; return false; }
    // GPU timers can report far less than a frame really takes (other
    // passes, the compositor, a throttled GPU): slow frames count anyway.
    const cost = this.elapsed / this.frames;
    if (this.gpuN >= 3 && cost < this.period * 1.6) {
      const g = this.gpu / this.gpuN;
      if (g > budget) { this.good = 0; this.level = Math.min(levels.length - 1, this.level + (g > budget * 1.8 ? 2 : 1)); }
      else if (g < budget * .72) { if (++this.good >= 3) { this.level = Math.max(this.mode === 'Auto' ? 1 : 0, this.level - 1); this.good = 0; } }
      else this.good = 0;
    } else {
      if(cost>this.period*1.25) { this.good=0; this.level=Math.min(levels.length-1,this.level+(cost>this.period*2.6?2:1)); }
      else if(cost<this.period*1.05) { if(++this.good>=7) { this.level=Math.max(1,this.level-1); this.good=0; } }
      else this.good=0;
    }
    this.elapsed=this.frames=this.gpu=this.gpuN=0;
    if (before !== this.level) this.settle = 1;
    return before!==this.level;
  }
  get settings() { return levels[this.level]; }
}
