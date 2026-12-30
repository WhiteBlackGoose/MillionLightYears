// The multiplayer page of the landing screen: who one is, the worlds on the
// home network, opening one's own. A page from the internet cannot see the
// home network: there it says how to start the server.
import { LEVELS, nextLevel } from './hostiles.js';
import { icon } from './holo.js';
import { suits, helmets } from './outfits.js';
import { address, findGames, serverInfo, cleanName, PORT } from './net.js';
import { copy } from './multi.js';
import { placeOf } from './saves.js';
const RUN = 'npx github:WhiteBlackGoose/MillionLightYears', LOCAL = `http://million-light-years.local:${PORT}`;
const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (tag === 'button') e.type = 'button'; return e; };

export class Lobby {
  // game: { save(), outfit(o), go(), HOST, saveHost() }
  constructor(title, multi, game) {
    Object.assign(this, { title, multi, game }); this.box = document.getElementById('multi');
    addEventListener('keydown', e => { if (!this.box.hidden && e.code === 'Escape') { if (this.waiting) { this.multi.leave(); this.wait(false); } else this.close(); } });
    for (const t of ['pointerdown', 'pointerup', 'wheel']) this.box.addEventListener(t, e => e.stopPropagation());
    multi.ready.then(info => { if (!info || !title.on) return; const role = multi.lastRole; if (role) this.resume(role); else if (info.players > 0 || !this.box.hidden) this.open(); });
  }
  // The page was loaded again in the middle of a game: go on with it.
  async resume(role) {
    this.open(); this.game.outfit(this.multi.me.outfit); addEventListener('pointerdown', () => setTimeout(() => dispatchEvent(new Event('crew-sound'))), { once: true });
    if (role === 'guest') return this.join(); if (!this.game.save()) { this.multi.forget(); return; }
    const no = await this.multi.open('host'); if (no) { this.multi.forget(); this.say(no); return; } this.close(); this.game.go();
  }
  open() { this.title.picking = true; this.title.el.classList.add('picking'); this.box.hidden = false; this.draw(); }
  close() { this.box.hidden = true; if (this.title.on) { this.title.picking = false; this.title.el.classList.remove('picking'); document.getElementById('more')?.focus(); } }
  versus() { this.me(); this.close(); this.game.versus(); }
  say(t) { const n = this.box.querySelector('.note'); if (n) n.textContent = t || ''; }
  wait(on) { this.waiting = on; this.box.classList.toggle('waiting', on); this.say(on ? 'Waiting for the host …' : ''); }
  me() { const name = cleanName(this.name?.value); this.multi.setMe({ name: name || 'Crew', outfit: this.look }); this.game.outfit({ ...this.multi.me.outfit }); }
  async join() { if (this.busy) return; this.busy = true; this.me(); this.multi.onWorld = () => { this.waiting = false; this.close(); }; const no = await this.multi.open('guest'); this.busy = false; if (no) { this.multi.forget(); this.say(no); } else if (!this.multi.live && !this.box.hidden) this.wait(true); }
  async host(how) {
    if (this.busy) return; this.me();
    if (how === 'from') { this.box.hidden = true; this.title.mp = true; this.title.places_(true); return; }
    this.busy = true; this.title.mp = true; const no = await this.title.newOr(how === 'go' ? null : how, () => this.multi.open('host')); this.busy = false; this.title.mp = false; if (no) this.say(no); else this.close();
  }
  draw() {
    const { box, multi } = this, info = multi.info; box.replaceChildren(); const head = el('header', '', `<h2>Multiplayer</h2><button type="button" class="x" aria-label="Back">${icon('close')}</button>`); head.querySelector('.x').onclick = () => { if (this.waiting) { multi.leave(); this.wait(false); } else this.close(); }; box.append(head);
    const body = el('div', 'cols'); box.append(body);
    if (info) body.append(this.person(), this.games(info)); else body.append(this.how());
    box.append(el('p', 'note')); box.querySelector('.note').setAttribute('role', 'status');
  }
  person() {
    const s = el('section', 'me'); this.look = { ...this.multi.me.outfit }; const i = this.name = el('input'); i.maxLength = 16; i.placeholder = 'Name'; i.setAttribute('aria-label', 'Name'); i.autocomplete = 'off'; i.spellcheck = false; i.value = this.multi.me.name === 'Crew' ? '' : this.multi.me.name; i.oninput = () => { if (i.value && cleanName(i.value) !== i.value.trim()) i.value = cleanName(i.value); }; i.onkeydown = e => { if (e.code === 'Enter') { const g = this.box.querySelector('.game'); g?.click(); } e.stopPropagation(); if (e.code === 'Escape') i.blur(); };
    s.append(i); for (const [type, list] of [['suit', suits], ['helmet', helmets]]) { const row = el('div', 'suits'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', type === 'suit' ? 'Space suit' : 'Helmet'); const mark = () => { for (const b of row.children) b.setAttribute('aria-pressed', String(b.dataset.id === this.look[type])); }; for (const o of list) { const b = el('button', '', `<img alt="" src="./wardrobe/${o.id}.webp">`); b.dataset.id = o.id; b.title = o.name; b.setAttribute('aria-label', o.name); b.onclick = () => { this.look[type] = o.id; mark(); }; row.append(b); } mark(); s.append(row); }
    return s;
  }
  row(ic, name, small, act, cls = '') { const b = el('button', 'mi ' + cls, `${icon(ic)}<b></b><small></small>`); b.querySelector('b').textContent = name; b.querySelector('small').textContent = small || ''; b.onclick = act; return b; }
  games(info) {
    const s = el('section', 'games'), list = el('div'); s.append(list); const save = this.game.save(), H = this.game.HOST;
    const here = i => { list.replaceChildren(); if (i?.players > 0 && !i.world) { const b = this.row('target', 'Versus', '', () => this.versus(), 'game'), n = b.querySelector('small'); n.innerHTML = icon('person'); n.append(String(i.players)); b.insertAdjacentHTML('beforeend', icon('go')); list.append(b); } else if (i?.players > 0) { const b = this.row('crew', i.world || i.name || 'This world', '', () => this.join(), 'game'); const n = b.querySelector('small'); n.innerHTML = icon('person'); n.append(String(i.players)); b.insertAdjacentHTML('beforeend', icon('go')); list.append(b); } }; here(info);
    const more = el('div'); s.append(more); findGames().then(a => { if (this.box.hidden) return; for (const g of a) { const b = this.row('crew', g.world || g.name || new URL(g.url).hostname, '', () => { this.me(); location.href = g.url; }); const n = b.querySelector('small'); n.innerHTML = icon('person'); n.append(String(g.players)); more.append(b); } });
    // The number of people changes while one looks.
    clearInterval(this.poll); this.poll = setInterval(async () => { if (this.box.hidden || this.waiting) { if (this.box.hidden) clearInterval(this.poll); return; } const i = await serverInfo(); if (i && i.players !== this.multi.info?.players) { this.multi.info = i; here(i); } }, 3000);
    const own = el('div', 'own'); if (save) own.append(this.row('orbit', 'Continue', placeOf(save), () => this.host('go'), 'now'));
    own.append(this.row('target', 'Versus', '', () => this.versus()), this.row('flame', 'New Story', '', () => this.host('story')), this.row('plus', 'Free Flight', '', () => this.host('free')), this.row('target', 'Start From', '', () => this.host('from')));
    const how = () => H.on ? LEVELS[H.level]?.name || 'On' : 'Off', h = this.row('fire', 'Hostiles', how(), () => { nextLevel(); this.game.saveHost(); h.querySelector('small').textContent = how(); h.setAttribute('aria-pressed', String(H.on)); }); h.setAttribute('aria-pressed', String(H.on)); own.append(h); s.append(own, this.typed()); return s;
  }
  typed() { const f = el('form', 'typed', `${icon('home')}<input aria-label="Address" placeholder="192.168.1.20" autocomplete="off" spellcheck="false" inputmode="url" maxlength="80"><button aria-label="Go there">${icon('go')}</button>`), i = f.querySelector('input'); i.onkeydown = e => { e.stopPropagation(); if (e.code === 'Escape') i.blur(); }; f.querySelector('button').type = 'submit'; f.onsubmit = e => { e.preventDefault(); const u = address(i.value); if (!u) { this.say('That is not an address'); return; } if (this.name) this.me(); location.href = u; }; return f; }
  how() {
    const s = el('section', 'how', `<p>Play together at home: start this on one computer</p>`), c = el('button', 'cmd'), a = el('a', 'mi'); c.append(el('code')); c.firstChild.textContent = RUN; c.insertAdjacentHTML('beforeend', icon('copy')); c.setAttribute('aria-label', 'Copy the command'); c.onclick = async () => { const ok = await copy(RUN); c.querySelector('.ico').outerHTML = icon(ok ? 'check' : 'close'); setTimeout(() => { c.querySelector('.ico').outerHTML = icon('copy'); }, 1400); };
    a.href = LOCAL; a.innerHTML = `${icon('crew')}<b></b>${icon('go')}`; a.querySelector('b').textContent = LOCAL.slice(7); s.append(c, el('p', '', 'Then, on every computer or phone'), a, this.typed()); return s;
  }
}
