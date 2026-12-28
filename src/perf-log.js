// Dev only: records play sessions for later analysis, posted to the dev
// server (vite.config.js, .performance/play.jsonl). Per second: frame time
// spread, CPU time per phase, GPU time, draw calls; slow frames one by one
// with their phases; and game events (shots, splits, swaps) as they happen.
export function perfLog(info) {
  const rows = [], session = Date.now();
  let frames = [], ph = {}, cur = {}, t0 = performance.now(), gpu = [];
  const push = r => rows.push({ s: session, t: +(performance.now() / 1000).toFixed(2), ...r });
  const flush = () => { if (!rows.length) return; const b = JSON.stringify(rows.splice(0)); fetch('/__perf', { method: 'POST', body: b, keepalive: b.length < 60000 }).catch(() => {}); };
  setInterval(flush, 3000); addEventListener('pagehide', flush);
  return {
    event(name, data = {}) { push({ ev: name, ...data }); },
    begin(name) { cur['@' + name] = performance.now(); },
    end(name) { const a = cur['@' + name]; if (a === undefined) return; delete cur['@' + name]; cur[name] = (cur[name] || 0) + performance.now() - a; },
    time(name, fn) { const a = performance.now(); try { return fn(); } finally { const d = performance.now() - a; cur[name] = (cur[name] || 0) + d; } },
    frame(raw, gpuMs) {
      frames.push(raw); if (gpuMs) gpu.push(gpuMs);
      for (const k in cur) if (k[0] !== '@') ph[k] = (ph[k] || 0) + cur[k];
      if (raw > 50) { const o = {}; for (const k in cur) if (k[0] !== '@') o[k] = +cur[k].toFixed(1); push({ slow: +raw.toFixed(1), ...o, ...info(true) }); }
      cur = {};
      const now = performance.now();
      if (now - t0 >= 1000 && frames.length) {
        const n = frames.length; frames.sort((a, b) => a - b);
        const o = { fps: +(n * 1000 / (now - t0)).toFixed(1), med: +frames[n >> 1].toFixed(1), p95: +frames[Math.min(n - 1, Math.floor(n * .95))].toFixed(1), max: +frames[n - 1].toFixed(1), gpu: gpu.length ? +(gpu.reduce((a, b) => a + b) / gpu.length).toFixed(1) : null };
        for (const k in ph) o['ms_' + k] = +(ph[k] / n).toFixed(2);
        push({ ...o, ...info(false) });
        frames = []; ph = {}; gpu = []; t0 = now;
      }
    },
  };
}
