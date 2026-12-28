// The landing page: the game's own pictures fill the screen, one flowing into
// the next, with the menu over them.
import { icon } from './holo.js';
import { buildSystem } from './system.js';
import { placeOf } from './saves.js';
import { PlayButton } from './play-button.js';

export const SHOTS = [
  ['landing', 'Touchdown on an ice moon'],
  ['ship-mist', 'She stands taller than the mist'],
  ['split-charge', 'A splitting charge opens an asteroid'],
  ['black-hole', 'At the edge of a black hole'],
  ['relief', 'Under the ship on a painted world'],
  ['orbit', 'Above a temperate world'],
  ['rover', 'The hover rover, heading out'],
  ['split-flythrough', 'Between two halves, still molten'],
  ['launch', 'Lift-off'],
  ['reactor', 'The antimatter hall'],
  ['black-hole-2', 'Falling light'],
  ['descent', 'Coming down behind the trees'],
  ['split-seam', 'Parted along the seam'],
  ['painted', 'A walk before sundown'],
  ['exotic-landed', 'Landed among violet palms'],
  ['cockpit', 'In the pilot capsule'],
];
const HOLD = 9000, $ = (s, e = document) => e.querySelector(s);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

export class Title {
  // live: whether the galaxy behind the pictures needs drawing.
  constructor(el, { save, saves, onPlay, onNew, onLoad, onDrop, onStart, places }) {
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
    if (save) $('#play small', el).textContent = placeOf(save);
    const menu = $('#more-menu', el), more = $('#more', el);
    const shut = () => { menu.hidden = true; more.setAttribute('aria-expanded', 'false'); };
    more.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; more.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) fill(); };
    const act = r => { if (r === false) $('.note', menu).textContent = 'No room left in the browser to keep your current game. Delete an older one first.'; };
    const fill = () => {
      menu.innerHTML = `<button class="mi new">${icon('plus')}<b>New galaxy</b></button><button class="mi from">${icon('orbit')}<b>Start from …</b></button><p class="note" role="status"></p>`;
      $('.new', menu).onclick = () => act(onNew());
      $('.from', menu).onclick = () => { shut(); this.places_(true); };
      for (const s of this.saves()) {
        const row = document.createElement('div'); row.className = 'slot';
        row.innerHTML = `<button class="mi">${icon(s.save.at?.state === 'walk' ? 'person' : s.save.at?.state === 'landed' ? 'landed' : 'orbit')}<b></b><small></small></button><button class="del" aria-label="Delete this save">${icon('trash')}</button>`;
        $('b', row).textContent = placeOf(s.save); $('small', row).textContent = new Date(s.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        $('.mi', row).onclick = () => act(onLoad(s));
        const del = $('.del', row); del.onclick = e => { e.stopPropagation(); if (del.classList.contains('sure')) { onDrop(s.id); fill(); } else { del.classList.add('sure'); del.setAttribute('aria-label', 'Click again to delete for good'); setTimeout(() => del.classList.remove('sure'), 3000); } };
        $('.from', menu).after(row);
      }
      // Newest on top.
      const rows = [...menu.querySelectorAll('.slot')].reverse(); $('.from', menu).after(...rows);
    };
    menu.onclick = e => e.stopPropagation();
    $('#sf-close', el).onclick = () => this.places_(false);
    el.addEventListener('click', e => { shut(); if (e.target === el || e.target.closest('.stage')) el.classList.toggle('bare'); });
    // Wheel, keys and swipes turn the pages.
    let wheelT = 0; el.addEventListener('wheel', e => { if (this.picking) return; const now = performance.now(), d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (now - wheelT < 700 || Math.abs(d) < 8) return; wheelT = now; this.step(Math.sign(d)); }, { passive: true });
    let sx = null; el.addEventListener('pointerdown', e => { sx = e.pointerType === 'touch' ? e.clientX : null; }); el.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 50) this.step(e.clientX < sx ? 1 : -1); sx = null; });
    this.key = e => { if (!this.on) return; if (e.code === 'Escape') { shut(); this.places_(false); el.classList.remove('bare'); } else if (!this.picking && e.code === 'ArrowRight') this.step(1); else if (!this.picking && e.code === 'ArrowLeft') this.step(-1); };
    addEventListener('keydown', this.key);
    el.addEventListener('pointermove', e => { this.mx = e.clientX / innerWidth - .5; this.my = e.clientY / innerHeight - .5; });
    this.sky = $('.embers', el); this.g = this.sky.getContext('2d'); this.bits = Array.from({ length: calm ? 0 : 70 }, () => this.bit(true));
    this.go(save || calm ? 1 : 0, true);
  }
  step(d) { this.go((this.i + d + this.slides.length) % this.slides.length); }
  picture(i) { const s = this.slides[i]; if (!s) return null; let p = this.pics.get(i); if (!p) { p = new Image(); p.src = `shots/${s[0]}.webp`; p.alt = ''; this.pics.set(i, p); } return p; }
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
    const box = $('#start-from', this.el); if (!open && box.hidden) return; this.picking = open; box.hidden = !open; this.el.classList.toggle('picking', open); if (!open) { $('#more', this.el).focus(); return; }
    if (!this.found) this.found = findPlaces(this.places());
    this.how ??= 'ship'; const how = $('.how', box), grid = $('.grid', box);
    how.innerHTML = [['far', 'orbit', 'In orbit'], ['ship', 'landed', 'Landed'], ['walk', 'person', 'On foot']].map(([k, ic, n]) => `<button data-k="${k}" title="${n}" aria-label="${n}">${icon(ic)}</button>`).join('');
    const mark = () => { for (const b of how.children) { b.classList.toggle('on', b.dataset.k === this.how); b.setAttribute('aria-pressed', b.dataset.k === this.how); } };
    how.onclick = e => { const b = e.target.closest('button'); if (b) { this.how = b.dataset.k; mark(); } }; mark();
    grid.replaceChildren(...this.found.map((p, i) => { const b = document.createElement('button'); b.className = 'place ' + p.look; b.style.cssText = `--n:${i};${p.colors.map((c, k) => `--c${k}:${c}`).join(';')}`;
      b.innerHTML = '<span class="orb"><i></i></span><b></b><small></small>'; $('b', b).textContent = p.label; $('small', b).textContent = p.name;
      b.onclick = () => { if (this.onStart({ ...p, how: p.world ? this.how : 'far' }) === false) $('.note', box).textContent = 'No room left in the browser to keep your current game. Delete an older one first (⋯).'; }; return b; }));
    grid.firstElementChild?.focus({ preventScroll: true });
  }
}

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
  if (rock) out.push({ kind: 'asteroid', mark: rock.m, body: rock.b.name, label: 'Asteroid', name: rock.b.name, look: 'k-asteroid', colors: [] });
  for (const [k, { m, b }] of seen) { const p = b.pal || [], c = b.color ? [b.color] : [];
    out.push({ kind: k, mark: m, body: b.name, world: b.kind === 'rock', label: k === 'gas' ? 'Gas giant' : (b.label || k).replace(/ world$/, ''), name: b.name, look: 'k-world' + (b.lava ? ' hot' : ''), colors: [p[0], p[1], p[2], b.water && b.P?.sea ? b.water : p[3]].map((v, i) => v && (v.x ?? v.r) !== undefined ? rgb(v) : c[0] ? rgb(c[0]) : ['#b98', '#dcb', '#876', '#a97'][i]) }); }
  return out;
}
