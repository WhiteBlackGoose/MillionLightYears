// The diary: where one landed, which outposts fell and which worlds are free.
// Pictures, a name and a date a line; newest first.
const S = d => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
export const SIGN = {
  land: S('<path d="M12 3v11M7.500 10L12 14.500 16.500 10M3 20c5-3 13-3 18 0"/>'),
  post: S('<path d="M3 20h18l-3-5-2-9-4-4-4 4-2 9zM8 15h8"/><path d="M3 3l18 18" stroke-width="2.400"/>'),
  free: S('<circle cx="12" cy="11" r="4.500"/><path d="M6 4C2 8 2 15 8 19M18 4c4 4 4 11-2 15M4 9l-2-1M4 13l-3 1M20 9l2-1M20 13l3 1M9 21h6"/>'),
};
const KINDS = ['land', 'post', 'free'], MOST = 400, text = (x, n) => typeof x === 'string' && x.length > 0 && x.length <= n;
export const cleanEntry = e => e && KINDS.includes(e.k) && text(e.b, 80) && Number.isFinite(e.at) ? { k: e.k, b: e.b, s: text(e.s, 80) ? e.s : '', at: e.at, n: Number.isInteger(e.n) && e.n > 0 && e.n < 1e6 ? e.n : 1, ...(Array.isArray(e.p) && e.p.length === 3 && e.p.every(Number.isFinite) ? { p: [...e.p], ...(text(e.g, 80) ? { g: e.g } : {}) } : {}) } : null;
export class Diary {
  constructor() { this.l = []; this.version = 0; }
  load(l) { this.l = (Array.isArray(l) ? l : []).map(cleanEntry).filter(Boolean).slice(-MOST); this.version++; }
  save() { return this.l.map(e => ({ ...e })); }
  // The same place again right away is one line, counted. at: earth time (s).
  add(e) { e = cleanEntry(e); if (!e) return null; const p = this.l[this.l.length - 1]; this.version++; if (p && e.k === 'land' && p.k === 'land' && p.b === e.b) { p.n++; p.at = e.at; return p; } this.l.push(e); if (this.l.length > MOST) this.l.shift(); return e; }
  sums() { const n = { land: 0, post: 0, free: 0 }; for (const e of this.l) n[e.k] += e.n; return n; }
}
export class DiaryView {
  // date: (earth time) -> text
  constructor(parent, diary, date) {
    this.d = diary; this.date = date; const e = this.el = document.createElement('div'); e.id = 'diary'; e.hidden = true; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Diary'); e.innerHTML = `<div><header><b class="land" title="Landings">${SIGN.land}<i></i></b><b class="post" title="Outposts destroyed">${SIGN.post}<i></i></b><b class="free" title="Worlds liberated">${SIGN.free}<i></i></b><button class="alt" aria-label="Close">✕</button></header><ol></ol></div>`; parent.append(e);
    e.querySelector('button').onclick = () => this.show(false); e.onclick = ev => { if (ev.target === e) this.show(false); };
    for (const t of ['mousedown', 'mouseup', 'mousemove', 'wheel', 'dblclick', 'touchstart', 'touchmove']) e.addEventListener(t, ev => ev.stopPropagation(), { passive: true });
    addEventListener('keydown', ev => { if (!this.el.hidden && ['Escape', 'KeyP', 'KeyM'].includes(ev.code)) { ev.preventDefault(); ev.stopImmediatePropagation(); this.show(false); } }, true);
  }
  show(on) {
    this.el.hidden = !on; if (!on) return; const n = this.d.sums(), put = (e, t) => { e.textContent = t; }; for (const k of KINDS) put(this.el.querySelector(`.${k} i`), n[k]);
    const ol = this.el.querySelector('ol'); ol.innerHTML = ''; for (const e of [...this.d.l].reverse()) { const li = document.createElement('li'); li.className = e.k; li.innerHTML = `${SIGN[e.k]}<b></b><span></span><time></time>`; put(li.querySelector('b'), e.b + (e.n > 1 ? `  ×${e.n}` : '')); put(li.querySelector('span'), { land: 'Landed', post: 'Outpost destroyed', free: 'Liberated' }[e.k]); put(li.querySelector('time'), this.date(e.at)); ol.append(li); }
    if (!this.d.l.length) ol.innerHTML = '<li class="none">Nothing yet. The first landing opens it.</li>';
  }
}
