// The landing page: the game's own pictures fill the screen, one flowing into
// the next, with the menu over them.
import { icon } from './holo.js';
import { sign } from './versus/icons.js';
import { ART } from './title-art.js';
import { buildSystem } from './system.js';
import { placeOf, gameOf } from './saves.js';
import { MISSIONS } from './game/story.js';
import { PlayButton } from './play-button.js';

export const SHOTS = [
  ['ship-mist', 'She stands taller than the forest'],
  ['entry', 'Down through the first blue air'],
  ['landing', 'Touchdown on an ice moon'],
  ['split-cut', 'A splitting charge cuts in'],
  ['split-charge', 'And the asteroid comes apart'],
  ['split-flythrough', 'Into the gap, still molten'],
  ['black-hole', 'At the edge of a black hole'],
  ['relief', 'Under the ship on a painted world'],
  ['orbit', 'Above a temperate world'],
  ['rover', 'The hover rover, heading out'],
  ['launch', 'Lift-off'],
  ['black-hole-2', 'Falling light'],
  ['reactor', 'The antimatter hall'],
  ['split-seam', 'Parted along the seam'],
  ['painted', 'A walk before sundown'],
  ['exotic-landed', 'Landed on an exotic world'],
  ['cockpit', 'In the pilot capsule'],
];
const HOLD = 9000, $ = (s, e = document) => e.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

export class Title {
  // live: whether the galaxy behind the pictures needs drawing.
  constructor(el, { save, saves, onPlay, onNew, onLoad, onDrop, onCopy, onName, onStart, onMulti, onVersus, places }) {
    Object.assign(this, { el, saves, places, onStart, i: -1, t: 0, on: true, live: true, pics: new Map() });
    this.stage = $('.stage', el); this.dots = $('.dots', el); this.cap = $('.caption', el);
    // The live galaxy first, then the pictures.
    this.slides = [null, ...SHOTS];
    this.dots.innerHTML = this.slides.map((s, i) => `<button data-i="${i}" aria-label="${s ? s[1] : 'The galaxy, live'}"><i></i>${s ? `<img alt="" loading="lazy" src="shots/thumbs/${s[0]}.webp">` : ''}</button>`).join('');
    this.dots.onclick = e => { const b = e.target.closest('button'); if (b) this.go(+b.dataset.i); };
    $('.prev', el).onclick = () => this.step(-1); $('.next', el).onclick = () => this.step(1);
    for (const [q, n] of [['.prev', 'back'], ['.next', 'forward'], ['#more', 'more'], ['#sf-close', 'close']]) $(q, el).innerHTML = icon(n);
    const h = $('h1', el); let k = 0;
    h.innerHTML = h.innerHTML.split(/<br\s*\/?>/).map(line => `<span class="ln" aria-hidden="true" style="--k:${k++}">${line.trim()}</span>`).join('<br>');
    h.setAttribute('aria-label', '1.000.000 Light Years');

    this.button = new PlayButton($('#play-wrap', el), $('#play', el), calm);
    $('#play', el).onclick = () => onPlay();
    const menu = $('#more-menu', el), more = $('#more', el);
    const shut = () => { menu.hidden = true; more.setAttribute('aria-expanded', 'false'); };
    more.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; more.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) fill(); };
    const act = async (f, note) => { if (this.busy) return; this.busy = true; try { const r = await f(); if (typeof r === 'string') note.textContent = r; if (r === false) note.textContent = 'Your current game could not be stored in the browser, so nothing was changed.'; } finally { this.busy = false; } };
    this.act = act;
    // For the multiplayer page: open the world to others first, then begin.
    this.newOr = async (fresh, first) => { if (fresh) { const r = await onNew(fresh); return r === false ? 'Your current game could not be stored in the browser, so nothing was changed.' : r; } const no = await first(); if (!no) onPlay(); return no; };
    const fill = async () => { const kept = await this.saves();
      menu.innerHTML = '<h2>Saved games</h2><p class="note" role="status"></p>'; const end = menu.lastChild; more.hidden = !kept.length && !save;
      // The game Play goes on with comes first.
      for (const s of [...(save ? [{ save, now: true }] : []), ...kept]) {
        const row = document.createElement('div'); row.className = 'slot';
        const G = gameOf(s.save, MISSIONS), date = s.now ? '' : new Date(s.t).toLocaleDateString(document.documentElement.lang || undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        row.innerHTML = `<button class="mi">${G.mode === 'story' ? icon('flame') : sign(G.mode === 'sandbox' ? 'wrench' : 'orbit')}<span><b></b><small></small></span></button><button class="ren" title="Rename" aria-label="Rename">${icon('pencil')}</button><button class="cop" title="Copy" aria-label="Copy">${icon('copy')}</button><button class="del" title="Delete" aria-label="Delete this save">${icon('trash')}</button>`;
        const B = $('b', row), small = $('small', row), add = (e, t, own) => { const i = document.createElement('i'); if (own) i.translate = false; i.textContent = t; e.append(i); }; if (s.save.title) add(B, s.save.title, true); else { if (G.mode === 'story') add(B, G.task || 'Story'); else add(B, G.mode === 'sandbox' ? 'Creator' : 'Free Flight'); }
        if (s.now) add(small, 'Last played'); else add(small, date); if (G.act) add(small, ['', 'Act 1', 'Act 2', 'Act 3'][G.act] || 'Story'); add(small, placeOf(s.save)); if (s.stay) add(small, 'Copy');
        $('.ren', row).onclick = e => { e.stopPropagation(); const f = document.createElement('form'); f.innerHTML = '<input maxlength="40" aria-label="Name"><button>' + icon('check') + '</button>'; const inp = f.firstChild; inp.value = s.save.title || ''; inp.placeholder = B.textContent; row.replaceChildren(f); inp.focus(); let gone = false; const end = keep => { if (gone) return; gone = true; if (!keep) { fill(); return; } act(async () => { await onName(s, inp.value); await fill(); }, $('.note', menu)); }; f.onsubmit = e => { e.preventDefault(); end(true); }; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') end(false); }; };
        $('.cop', row).onclick = e => { e.stopPropagation(); act(async () => { const r = await onCopy(s); if (!r) return 'No room in the browser'; await fill(); }, $('.note', menu)); };
        const del = $('.del', row); del.onclick = e => { e.stopPropagation(); if (del.classList.contains('sure')) { onDrop(s.id).then(async () => { if (s.now) { save = null; lead(); } await fill(); if (!$('.slot', menu)) { shut(); this.savesTile.hidden = true; } }); } else { del.classList.add('sure'); del.setAttribute('aria-label', 'Click again to delete for good'); setTimeout(() => del.classList.remove('sure'), 3000); } };
        if (s.now) { row.classList.add('now'); $('.mi', row).onclick = () => onPlay(); end.before(row); continue; }
        $('.mi', row).onclick = () => act(() => onLoad(s), $('.note', menu));
        end.before(row);
      }
    };
    // Two levels: first what one wants, then, for a new game, which one; a card with a drawing for each.
    const modes = $('#modes', el), cards = $('#cards', el), grid = $('.grid', cards), note = $('#mode-note', el), entry = (ic, name, f) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${sign(ic)}<b>${name}</b>`; b.onclick = e => { e.stopPropagation(); f(); }; modes.append(b); return b; };
    const card = (art, name, what, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'card'; b.style.setProperty('--k', grid.children.length); b.innerHTML = `${ART[art]}<b>${name}</b><small>${what}</small>`; b.onclick = e => { e.stopPropagation(); this.mp = false; f(); }; grid.append(b); };
    const play0 = $('#play b', el).textContent, lead = () => { $('#play b', el).textContent = save ? 'Continue' : play0; $('#play small', el).textContent = save ? placeOf(save) : 'The story begins'; }; lead();
    this.first = entry('plus', 'New Game', () => { shut(); this.second(true); }); entry('crew', 'Together', () => { shut(); onMulti(); }); this.savesTile = entry('copy', 'Saves', () => more.onclick(new Event('x')));
    card('story', 'Story', 'Wake up, dig, build, fight', () => act(() => onNew('story'), note)); card('creator', 'Creator', 'Design your station and play in it', () => act(() => onNew('sandbox'), note)); card('versus', 'Versus', 'Station against station', () => onVersus()); card('free', 'Free Flight', 'Everything open, no tasks', () => act(() => onNew('free'), note)); card('start', 'Start From', 'Pick a place in the galaxy', () => this.places_(true));
    const back = $('.back', cards); back.innerHTML = icon('back') + '<b>New Game</b>'; back.onclick = e => { e.stopPropagation(); this.second(false); };
    cards.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.code]; if (!d) return; e.preventDefault(); e.stopPropagation(); const l = [...grid.children], i = l.indexOf(document.activeElement); l[(i + d + l.length) % l.length].focus(); });
    fill().then(() => { this.savesTile.hidden = more.hidden; }).catch(() => { });
    menu.onclick = e => e.stopPropagation();
    $('#sf-close', el).onclick = () => this.places_(false);
    el.addEventListener('click', e => { shut(); });
    // Wheel, keys and swipes turn the pages.
    let wheelT = 0; el.addEventListener('wheel', e => { if (this.picking) return; const now = performance.now(), d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (now - wheelT < 700 || Math.abs(d) < 8) return; wheelT = now; this.step(Math.sign(d)); }, { passive: true });
    let sx = null; el.addEventListener('pointerdown', e => { sx = e.pointerType === 'touch' ? e.clientX : null; }); el.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 50) this.step(e.clientX < sx ? 1 : -1); sx = null; });
    this.key = e => { if (!this.on) return; if (e.code === 'Escape') { shut(); if (this.picking) this.places_(false); else this.second(false); } else if (!this.picking && e.code === 'ArrowRight') this.step(1); else if (!this.picking && e.code === 'ArrowLeft') this.step(-1); };
    addEventListener('keydown', this.key);
    el.addEventListener('pointermove', e => { this.mx = e.clientX / innerWidth - .5; this.my = e.clientY / innerHeight - .5; });
    this.sky = $('.embers', el); this.g = this.sky.getContext('2d'); this.bits = Array.from({ length: calm ? 0 : 70 }, () => this.bit(true));
    this.go(save || calm ? 1 : 0, true);
  }
  // The second level: the cards take the place of the play button.
  second(on) { const l = this.el.classList; if (l.contains('two') === on) return; l.toggle('two', on); $('#cards', this.el).hidden = !on; $('#mode-note', this.el).textContent = ''; if (on) $('#cards .card', this.el).focus({ preventScroll: true, focusVisible: false }); else this.first.focus({ preventScroll: true, focusVisible: false }); }
  step(d) { this.go((this.i + d + this.slides.length) % this.slides.length); }
  picture(i) { const s = this.slides[i]; if (!s) return null; let p = this.pics.get(i); if (!p) { p = new Image(); p.sizes = '115vw'; p.srcset = `shots/${s[0]}-2k.webp 1920w, shots/${s[0]}.webp 2880w`; p.src = `shots/${s[0]}-2k.webp`; p.alt = ''; this.pics.set(i, p); } return p; }
  go(i, first) {
    if (i === this.i) return;
    this.want = i; const pic = this.picture(i), ready = pic ? pic.decode().catch(() => { }) : Promise.resolve();
    ready.then(() => { if (this.want !== i || !this.on || i === this.i) return;
      this.i = i; this.t = 0; this.live = true; // both are seen during the change
      const s = this.slides[i], old = [...this.stage.children], d = document.createElement('div');
      // Opens like an iris from somewhere new each time, then drifts slowly.
      const a = i * 2.4, x = 50 + 34 * Math.cos(a), y = 46 + 26 * Math.sin(a);
      d.className = 'slide ' + (s ? 'pic' : 'galaxy') + (first ? ' first' : ''); d.style.cssText = `--x:${x}%;--y:${y}%;--dx:${(2.2 * Math.cos(a + 1)).toFixed(2)}%;--dy:${(1.6 * Math.sin(a + 1)).toFixed(2)}%`;
      if (s) { const im = pic.cloneNode(); d.append(im); }
      if (!s) for (const o of old) o.classList.add('leave');
      this.stage.append(d);
      clearTimeout(this.clean); this.clean = setTimeout(() => { for (const o of old) o.remove(); this.live = !s; }, 1900);
      this.cap.classList.remove('in'); void this.cap.offsetWidth; this.cap.textContent = s ? s[1] : 'The galaxy, live'; this.cap.classList.add('in');
      for (const b of this.dots.children) { const on = +b.dataset.i === i; b.classList.toggle('on', on); b.toggleAttribute('aria-current', on); }
      this.picture((i + 1) % this.slides.length); });
  }
  bit(any) { return { x: Math.random(), y: any ? Math.random() : 1.05, z: .3 + Math.random() * .7, v: .012 + Math.random() * .03, p: Math.random() * 6.28 }; }
  update(dt) {
    if (!this.on) return;
    const busy = this.picking || !$('#more-menu', this.el).hidden || document.hidden;
    if (!busy) this.t += dt * 1000;
    const bar = this.dots.children[this.i]; if (bar) bar.style.setProperty('--p', Math.min(1, this.t / HOLD));
    if (this.t > HOLD && this.want === this.i && !calm) this.step(1);
    const k = 1 - Math.exp(-dt * 3); this.px = (this.px || 0) + ((this.mx || 0) - (this.px || 0)) * k; this.py = (this.py || 0) + ((this.my || 0) - (this.py || 0)) * k;
    if (!calm) this.stage.style.transform = `translate3d(${(-this.px * 26).toFixed(1)}px,${(-this.py * 18).toFixed(1)}px,0)`;
    if (!this.picking) this.button.draw(dt);
    // Embers rising past the camera.
    const c = this.sky, g = this.g, w = c.clientWidth, h = c.clientHeight; if (!this.bits.length) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    this.bits.forEach((b, i) => { b.y -= b.v * dt * (1 + b.z); b.p += dt; if (b.y < -.05) this.bits[i] = b = this.bit();
      const x = (b.x + Math.sin(b.p * .7) * .012 - this.px * .05 * b.z) * w, y = (b.y - this.py * .04 * b.z) * h, r = 1 + b.z * 1.6, a = .5 * b.z * (.6 + .4 * Math.sin(b.p * 2.3));
      const q = g.createRadialGradient(x, y, 0, x, y, r * 4); q.addColorStop(0, `rgba(255,205,140,${a})`); q.addColorStop(1, 'rgba(255,140,70,0)'); g.fillStyle = q; g.fillRect(x - r * 4, y - r * 4, r * 8, r * 8); });
  }
  leave() { this.on = false; this.el.classList.add('off'); removeEventListener('keydown', this.key); clearTimeout(this.clean); this.live = true; setTimeout(() => { this.stage.replaceChildren(); this.pics.clear(); }, 1600); }

  // ---- "Start from": every kind of place there is in this galaxy
  places_(open) {
    const box = $('#start-from', this.el); if (!open && box.hidden) return; this.picking = open; box.hidden = !open; this.el.classList.toggle('picking', open); if (!open) { this.mp = false; $('#more', this.el).focus(); return; }
    if (!this.found) this.found = findPlaces(this.places());
    this.how ??= 'far'; const how = $('.how', box), grid = $('.grid', box);
    how.innerHTML = [['far', 'orbit', 'In orbit'], ['ship', 'landed', 'Landed'], ['walk', 'person', 'On foot']].map(([k, ic, n]) => `<button data-k="${k}" title="${n}" aria-label="${n}">${icon(ic)}</button>`).join('');
    const mark = () => { for (const b of how.children) { b.classList.toggle('on', b.dataset.k === this.how); b.setAttribute('aria-pressed', b.dataset.k === this.how); }
      // Only places one can stand on, unless we stay in space.
      [...grid.children].forEach((b, i) => { b.hidden = this.how !== 'far' && !this.found[i].solid; }); };
    how.onclick = e => { const b = e.target.closest('button'); if (b) { this.how = b.dataset.k; mark(); } };
    grid.replaceChildren(...this.found.map((p, i) => { const b = document.createElement('button'); b.className = 'place ' + p.look; b.style.cssText = `--n:${i};${p.colors.map((c, k) => `--c${k}:${c}`).join(';')}`;
      b.innerHTML = `<span class="orb">${ORBS[p.kind] || '<i></i>'}</span><b></b><small></small>`; $('b', b).textContent = p.label; $('small', b).textContent = p.name;
      b.onclick = () => { this.act(() => this.onStart({ ...p, how: p.solid ? this.how : 'far' }), $('.note', box)); }; return b; }));
    mark(); grid.querySelector('button:not([hidden])')?.focus({ preventScroll: true });
  }
}

// The places that are not worlds, drawn.
const svg = (defs, body) => `<svg viewBox="-60 -60 120 120" aria-hidden="true"><defs>${defs}</defs>${body}</svg>`;
const glow = (id, ...s) => `<radialGradient id="${id}">${s.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const ring = (id, ...s) => `<linearGradient id="${id}">${s.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const ORBS = {
  blackhole: svg(glow('o-bh', [.3, '#ff7a2a', .75], [1, '#ff4a1a', 0]) + ring('o-bd', [0, '#ff5a1e', 0], [.2, '#ffb066'], [.5, '#fff3dc'], [.8, '#ff9a4a'], [1, '#ff5a1e', 0]),
    '<circle r="50" fill="url(#o-bh)"/><circle r="24" fill="none" stroke="#ff9a4a" stroke-opacity=".6" stroke-width="8"/><circle r="20.500" fill="#030104" stroke="#ffe9cf" stroke-width="2.500"/><path transform="rotate(-10)" d="M-56 0C-40 13 40 13 56 0C40 6 24 7.500 0 7.500S-40 6-56 0z" fill="url(#o-bd)"/>'),
  quasar: svg(glow('o-qh', [.1, '#cfe2ff'], [.45, '#5f8dff', .5], [1, '#3a5cff', 0]) + ring('o-qj', [0, '#8fb6ff', 0], [.5, '#fff'], [1, '#8fb6ff', 0]) + ring('o-qd', [0, '#5f8dff', 0], [.5, '#fff'], [1, '#ffb27a', 0]),
    '<g transform="rotate(18)"><circle r="40" fill="url(#o-qh)"/><path d="M-58 0C-30-1-12-3.500 0-3.500S30-1 58 0C30 1 12 3.500 0 3.500S-30 1-58 0z" transform="rotate(90)" fill="url(#o-qj)"/><ellipse rx="42" ry="10" fill="url(#o-qd)" opacity=".85"/><circle r="11" fill="#050208" stroke="#fff" stroke-width="2"/></g>'),
  pulsar: svg(glow('o-pg', [0, '#fff'], [.25, '#aee6ff', .9], [1, '#3a9cff', 0]) + ring('o-pj', [0, '#7fd8ff', 0], [.5, '#fff'], [1, '#7fd8ff', 0]),
    '<g fill="none" stroke="#6fc4ff" stroke-opacity=".5"><ellipse rx="26" ry="13"/><ellipse rx="42" ry="23" stroke-opacity=".28"/></g><g class="beam"><path d="M-58-9L0-1L58-9V9L0 1L-58 9z" transform="rotate(62)" fill="url(#o-pj)" opacity=".85"/></g><circle r="24" fill="url(#o-pg)"/><circle r="6.500" fill="#fff"/>'),
  nebula: svg(glow('o-na', [0, '#ff8ac2', .95], [1, '#d23a8a', 0]) + glow('o-nb', [0, '#7f8cff', .95], [1, '#3a3ad2', 0]) + glow('o-nc', [0, '#ffd9a8', .9], [1, '#ff8a5a', 0]) + '<filter id="o-nf" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="4" seed="8"/><feDisplacementMap in="SourceGraphic" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter>',
    '<g filter="url(#o-nf)"><ellipse cx="-12" cy="-6" rx="42" ry="32" fill="url(#o-na)"/><ellipse cx="18" cy="12" rx="40" ry="30" fill="url(#o-nb)"/><ellipse cx="4" cy="2" rx="22" ry="15" fill="url(#o-nc)"/></g><g fill="#fff"><circle cx="-6" cy="-3" r="1.800"/><circle cx="12" cy="9" r="1.300"/><circle cx="20" cy="-14" r="1.100"/><circle cx="-24" cy="12" r="1"/><circle cx="3" cy="-20" r=".9"/></g>'),
  star: svg(glow('o-sg', [.55, '#ffb04a', .8], [1, '#ff8a2a', 0]) + glow('o-sb', [0, '#fffbe8'], [.6, '#ffe096'], [1, '#ff9d3c']), '<circle r="54" fill="url(#o-sg)"/><circle r="32" fill="url(#o-sb)"/>'),
  binary: svg(glow('o-ba', [.4, '#ffb04a', .85], [1, '#ff8a2a', 0]) + glow('o-bb', [0, '#fffbe8'], [.6, '#ffdf94'], [1, '#ff9d3c']) + glow('o-bc', [.35, '#6aa8ff', .85], [1, '#3a7aff', 0]) + glow('o-be', [0, '#fff'], [1, '#a4ccff']),
    '<ellipse rx="50" ry="20" transform="rotate(-24)" fill="none" stroke="#fff" stroke-opacity=".3" stroke-dasharray="3 5"/><circle cx="-18" cy="8" r="36" fill="url(#o-ba)"/><circle cx="-18" cy="8" r="20" fill="url(#o-bb)"/><circle cx="29" cy="-14" r="24" fill="url(#o-bc)"/><circle cx="29" cy="-14" r="10" fill="url(#o-be)"/>'),
  asteroid: svg('<radialGradient id="o-ag" cx=".32" cy=".26" r=".85"><stop offset="0" stop-color="#cfc4b6"/><stop offset=".55" stop-color="#77695e"/><stop offset="1" stop-color="#1d1613"/></radialGradient>',
    '<path d="M-40-6C-39-22-25-27-15-33C-3-39 10-31 21-30C34-28 41-14 40-3C39 8 43 15 33 25C24 33 11 30 1 34C-10 38-22 32-29 23C-36 14-41 6-40-6z" fill="url(#o-ag)"/><g fill="#000" fill-opacity=".33"><ellipse cx="-14" cy="-10" rx="9" ry="7"/><ellipse cx="13" cy="8" rx="11" ry="8.500"/><ellipse cx="-10" cy="17" rx="5" ry="4"/><ellipse cx="18" cy="-17" rx="5" ry="3.500"/></g><g fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.200"><path d="M-22-6a9 7 0 0 0 15 1M3 12a11 8.500 0 0 0 20 0"/></g>'),
};
const rgb = c => { const f = v => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2)); return `rgb(${f(c.x ?? c.r)},${f(c.y ?? c.g)},${f(c.z ?? c.b)})`; };
// One place of each kind, from the landmark systems: { mark, body, label, name }.
export function findPlaces(marks) {
  const out = [], seen = new Map(), stars = { blackhole: 'Black hole', quasar: 'Galactic heart', pulsar: 'Pulsar', nebula: 'Nebula', binary: 'Twin stars', star: 'Star' };
  for (const [type, label] of Object.entries(stars)) { const m = marks.find(m => m.land?.type === type); if (m) out.push({ kind: type, mark: m, body: null, label, name: m.name, look: 'k-' + type, colors: [] }); }
  let rock = null;
  for (const m of marks) for (const b of buildSystem(m).bodies) {
    if (b.type === 'asteroid') { const d = Math.abs(Math.log(b.R / 700)); if (!rock || d < rock.d) rock = { d, m, b }; continue; }
    if (b.kind !== 'rock' && b.kind !== 'gas') continue;
    const k = b.kind === 'gas' ? 'gas' : b.type, had = seen.get(k);
    // The largest of its kind shows the most.
    if (!had || b.R > had.b.R) seen.set(k, { m, b });
  }
  if (rock) out.push({ kind: 'asteroid', mark: rock.m, body: rock.b.name, solid: true, label: 'Asteroid', name: rock.b.name, look: 'k-asteroid', colors: [] });
  for (const [k, { m, b }] of seen) { const p = b.pal || [], c = b.color ? [b.color] : [];
    out.push({ kind: k, mark: m, body: b.name, solid: b.kind === 'rock', label: k === 'gas' ? 'Gas giant' : (b.label || k).replace(/ world$/, ''), name: b.name, look: 'k-world' + (b.lava ? ' hot' : ''), colors: [p[0], p[1], p[2], b.water && b.P?.sea ? b.water : p[3]].map((v, i) => v && (v.x ?? v.r) !== undefined ? rgb(v) : c[0] ? rgb(c[0]) : ['#b98', '#dcb', '#876', '#a97'][i]) }); }
  return out;
}
