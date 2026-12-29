// What a voyage has come to: how far, how many shots, whom one brought down,
// how often the crew had to carry one home. Each player keeps their own, the
// others hear of it; when the ship is lost all of it is shown and starts anew.
import { KINDS, FACE } from './combat/tally.js';
import { MARK } from './ship-status.js';
const KEY = 'afterlight-voyage', KNOWN = new Set(KINDS.map(k => k[0])), pos = (x, top = 1e45) => Number.isFinite(x) && x > 0 && x < top ? x : 0, whole = x => Math.floor(pos(x, 1e9));
const blank = seed => ({ seed, near: 0, shots: 0, kills: {}, far: 0, foot: 0, energy: 0, time: 0, outposts: 0, freed: 0 });
export function cleanRun(o) {
  if (!o || typeof o !== 'object') return null; const r = blank(0); for (const k of ['near', 'shots', 'outposts', 'freed']) r[k] = whole(o[k]); for (const k of ['far', 'foot', 'energy', 'time']) r[k] = pos(o[k]);
  for (const k of KNOWN) { const n = whole(o.kills?.[k]); if (n) r.kills[k] = n; } return r;
}
export class Ledger {
  constructor(store) { this.store = store; this.run = blank(0); this.kept = 0; this.told = ''; }
  // Another universe or another crew's: a new voyage, unless it is the one kept.
  open(seed) { if (this.run.seed === seed) return; let o = null; try { o = JSON.parse(this.store?.getItem(KEY)); } catch { } this.run = o?.seed === seed ? { ...cleanRun(o), seed } : blank(seed); }
  keep() { try { this.store?.setItem(KEY, JSON.stringify(this.run)); } catch { } }
  shot(n = 1) { this.run.shots += n; }
  kill(kind) { if (KNOWN.has(kind)) this.run.kills[kind] = (this.run.kills[kind] || 0) + 1; }
  near() { this.run.near++; this.keep(); return this.run.near; }
  // now: s; ship: m flown in this step; foot: m walked; energy: J the ship used.
  step(dt, { ship = 0, foot = 0, energy = 0 }, now) { const r = this.run; r.time += dt; r.far += pos(ship); r.foot += pos(foot, 1e4); r.energy += pos(energy, 1e60); if (now - this.kept > 5) { this.kept = now; this.keep(); } }
  // For the others, when it is not what they already know.
  news() { const t = JSON.stringify(this.run); if (t === this.told) return null; this.told = t; return this.run; }
  reset() { const was = this.run; this.run = blank(was.seed); this.told = ''; this.keep(); return was; }
}
export const killed = r => Object.values(r.kills).reduce((a, b) => a + b, 0);
// Everybody's together: the ship's own way and energy count once.
export function together(runs) {
  const t = blank(0); for (const r of runs) { for (const k of ['near', 'shots', 'foot']) t[k] += r[k]; for (const k of ['far', 'energy', 'time', 'outposts', 'freed']) t[k] = Math.max(t[k], r[k]); for (const k in r.kills) t.kills[k] = (t.kills[k] || 0) + r.kills[k]; } return t;
}

const S = d => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
const PIC = { far: S('<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="3"/><path d="M7 17c5-1 1-7 9-10" stroke-dasharray="2.500 2.500"/>'), near: S('<path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z"/><path d="M4 12h4l2-4 3 7 2-3h5"/>'), shots: S('<path d="M3 12h8M14 12h7M5 8h4M5 16h4"/><circle cx="12.500" cy="12" r="1"/>'), energy: S('<path d="M13 2L5 14h6l-1 8 9-13h-6z"/>'), time: S('<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>'), foot: S('<path d="M8 3c2 0 3 2 3 5s-1 4-3 4-3-1-3-4 1-5 3-5zM6 14h4c0 3-1 4-2 4s-2-1-2-4zM17 7c2 0 2.500 2 2.500 4s-1 4-2.500 4-3-1-3-4 1-4 3-4zM15 17h4c0 3-1 4-2 4s-2-1-2-4z"/>'), foes: FACE.hover };
// How it ended: a picture, a line on why, and what helps the next time.
export const ENDS = {
  shot: ['Shot down', 'The hull gave way under fire', 'Out of the fight for 6 s, the hull mends itself · fires left alone keep weakening it', '#ff6a50'],
  star: ['Burnt up', 'Too close to a star', 'Keep more than two of its radii away', '#ffb04c'],
  pulsar: ['Torn apart', 'Too close to a pulsar', 'A teaspoon of it weighs a mountain', '#a9c8ff'],
  gas: ['Crushed', 'Too deep in the clouds of a giant', 'The pressure doubles every few dozen kilometres', '#ffd0a0'],
  crash: ['Crashed', 'Hit the ground too fast', 'G lands by itself · X brakes hard', '#ff9a6a'],
  rock: ['Crashed', 'Flew into a rock', 'X brakes hard', '#ff9a6a'],
};
const near = x => x >= 1000 ? Math.round(x).toLocaleString('en').replace(/,/g, ' ') : String(Math.round(x));
const span = s => s < 3600 ? Math.round(s / 60) + ' min' : (s / 3600).toFixed(1) + ' h';
export class EndScreen {
  // dist, joule: how a length and an energy are written.
  constructor(parent, { dist, joule, closed }) {
    Object.assign(this, { dist, joule, closed, open: false, t: 0 }); const e = this.el = document.createElement('div'); e.id = 'end'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'The end of the voyage'); parent.append(e);
    const go = ev => { if (!this.open) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (performance.now() - this.since > 3500 && !ev.repeat) this.close(); };
    for (const k of ['keydown', 'pointerdown', 'mousedown', 'touchstart', 'wheel']) addEventListener(k, go, { capture: true, passive: false });
  }
  // why: a key of ENDS; more: a line of its own; by: [[name, share 0..1]]; people: [{ name, me, run }]
  show({ why, more = '', by = [], people }) {
    const [title, line, hint, col] = ENDS[why] || ENDS.shot; this.open = true; this.t = 0; this.since = performance.now(); const e = this.el; e.style.setProperty('--c', col);
    e.innerHTML = `<div class="in"><header><div class="wreck">${MARK.ship}</div><h1></h1><p class="why"></p><p class="by"></p><p class="hint"></p></header><section class="sum"></section><section class="foes"></section><section class="crew"></section><footer><i></i><span>Any key · you wake up in the medical bay</span></footer></div>`;
    e.querySelector('h1').textContent = title; e.querySelector('.why').textContent = more || line; e.querySelector('.hint').textContent = hint;
    for (const [n, k] of by.slice(0, 4)) { const b = document.createElement('span'), i = KINDS.find(q => q[1] === n); b.innerHTML = `${i ? FACE[i[0]] : ''}<b></b><s style="--v:${k.toFixed(2)}"></s>`; b.querySelector('b').textContent = `${n} ${Math.round(k * 100)} %`; e.querySelector('.by').append(b); }
    this.people(people); void e.offsetWidth; e.classList.add('on');
  }
  people(l) {
    if (!this.open) return; const t = together(l.map(p => p.run)), e = this.el, cell = (pic, v, name) => `<div title="${name}">${PIC[pic]}<b>${v}</b><small>${name}</small></div>`;
    e.querySelector('.sum').innerHTML = cell('far', this.dist(t.far + t.foot), 'Travelled') + cell('time', span(t.time), 'Voyage') + cell('energy', this.joule(t.energy), 'Energy') + cell('foes', near(killed(t)), 'Enemies downed') + cell('shots', near(t.shots), 'Shots') + cell('near', near(t.near), 'Near-deaths');
    e.querySelector('.foes').innerHTML = KINDS.filter(([k]) => t.kills[k]).map(([k, n]) => `<span title="${n}">${FACE[k]}<b>${t.kills[k]}</b><small>${n}</small></span>`).join('');
    const c = e.querySelector('.crew'); c.innerHTML = ''; if (l.length < 2) return;
    for (const p of [...l].sort((a, b) => killed(b.run) - killed(a.run))) { const r = p.run, d = document.createElement('div'); d.className = p.me ? 'me' : ''; d.innerHTML = `<b></b><span>${PIC.foes}${near(killed(r))}</span><span>${PIC.shots}${near(r.shots)}</span><span>${PIC.near}${near(r.near)}</span><span>${PIC.foot}${this.dist(r.foot)}</span><span>${PIC.far}${this.dist(r.far)}</span><em>${KINDS.filter(([k]) => r.kills[k]).map(([k]) => `${FACE[k]}${r.kills[k]}`).join('')}</em>`; d.firstChild.textContent = p.name; c.append(d); }
  }
  step() { if (!this.open) return; this.t = (performance.now() - this.since) / 1000; this.el.classList.toggle('can', this.t > 3.5); this.el.style.setProperty('--left', Math.max(0, 1 - this.t / 40).toFixed(3)); if (this.t > 40) this.close(); }
  close() { if (!this.open) return; this.open = false; this.el.classList.remove('on'); this.closed?.(); }
}
