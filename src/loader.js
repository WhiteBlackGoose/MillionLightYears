// The way in: what is being made ready, and how far it is. Everything that
// moves here moves by itself (transforms only, done by the compositor), so it
// goes on also while the page is busy for a moment.
import { icon } from './holo.js';
const STAGES = [['orbit', 'The world'], ['ship', 'The ship'], ['sun', 'The light'], ['go', 'Ready']], SHARE = [.25, .3, .35, .1], KEY = 'afterlight-loading';
// In a tab behind others timers come once a second and pictures not at all:
// messages still come at once, so the game gets ready there just as fast.
const post = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), mail = [];
if (post) { post.port1.onmessage = () => mail.shift()?.(); post.port1.unref?.(); }
export const tick = () => post && globalThis.document?.hidden ? new Promise(r => { mail.push(r); post.port2.postMessage(0); }) : new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(f)); setTimeout(f, 90); });
export class Loader {
  constructor(parent = document.body) {
    const e = this.el = document.createElement('div'); e.id = 'enter'; e.setAttribute('role', 'progressbar'); e.setAttribute('aria-label', 'Loading'); e.setAttribute('aria-valuemin', 0); e.setAttribute('aria-valuemax', 100);
    e.innerHTML = `<div class="core"><i class="r a"></i><i class="r b"></i><i class="r c"></i><b></b></div><h2></h2><div class="bar"><s></s><u></u></div><div class="steps">${STAGES.map(([i, n]) => `<span title="${n}">${icon(i)}</span>`).join('')}</div>`;
    parent.append(e); this.num = e.querySelector('b'); this.bar = e.querySelector('.bar s'); this.steps = [...e.querySelectorAll('.steps span')]; this.on = false; this.f = 0; try { this.was = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { this.was = {}; }
  }
  // How long each part took, in ms since the start.
  lap(k) { if (this.on) this.laps[k] = Math.round(performance.now() - this.t0); }
  open(name = '') { if (this.on) return; this.laps = {}; this.on = true; this.f = 0; this.t0 = performance.now(); this.el.querySelector('h2').textContent = name; this.el.classList.add('on'); document.body.classList.add('entering'); this.stage(0, 0); }
  name(n) { this.el.querySelector('h2').textContent = n; }
  // Stage i, f of it done (0..1). Never backwards.
  stage(i, f = 0) {
    if (!this.on) return; this.f = Math.max(this.f, SHARE.slice(0, i).reduce((a, b) => a + b, 0) + SHARE[i] * Math.max(0, Math.min(1, f))); const p = Math.round(this.f * 100);
    if (p !== this.p) { this.p = p; this.num.textContent = p; this.bar.style.transform = `scaleX(${this.f})`; this.el.setAttribute('aria-valuenow', p); } this.steps.forEach((s, k) => { const c = k < i ? 'done' : k === i ? 'now' : ''; if (s.className !== c) s.className = c; });
  }
  // How much there was to do the last time tells how far it is now.
  share(k, n) { const w = this.was[k]; this.seen = { ...this.seen, [k]: n }; return w ? Math.min(.98, n / w) : 1 - Math.exp(-n / 60); }
  close() { if (!this.on) return; this.on = false; this.stage(3, 1); try { localStorage.setItem(KEY, JSON.stringify({ ...this.was, ...this.seen })); } catch { } this.el.classList.remove('on'); document.body.classList.remove('entering'); this.ms = Math.round(performance.now() - this.t0); }
}
