// Playing together: one ship, flown by whoever sits in the pilot's capsule
// (helm.js), moved by the host's machine. The host sends the ship, everyone sends their own body. What
// needs the insides of the game comes in as `game` (main.js).
import { FACE, cleanTally } from './combat/tally.js';
import { Net, Track, serverInfo, cleanMe, cleanShip, cleanName, cleanOutfit, cleanId, cleanPlace, remember, worldFor, trimWorld, scrub, lerp, slerp, LATE, SHIP, FLAG } from './net.js';
import { Seat, Held, cleanOrder, cleanHelm } from './helm.js';
import { Crewmates } from './crewmates.js';
import { icon } from './holo.js';
const ME = 'afterlight-crew', HERE = 'afterlight-crew-place', ROLE = 'afterlight-crew-role', RATE = 1000 / 15;
const load = (store, k) => { try { return JSON.parse(store.getItem(k)); } catch { return null; } }, keep = (store, k, v) => { try { v === null ? store.removeItem(k) : store.setItem(k, JSON.stringify(v)); } catch { } };
const round = (a, k) => a.map(v => Math.round(v * k) / k);

// Somebody going out: the host's ship waits. Asked twice, it takes them along.
export class Gate { constructor() { this.ask = this.ok = -1; } pass(out, now) { if (!out.length || now < this.ok) return true; if (now < this.ask) { this.ok = now + 1500; this.ask = -1; return true; } this.ask = now + 6000; return false; } }

export class Multi {
  constructor(game) {
    Object.assign(this, { game, on: false, guest: false, host: false, live: false, out: false, info: null, net: null, crew: null, gate: new Gate(), track: new Track(), systems: new Map(), next: 0, placed: 0, jets: null, helmT: 0, pilot: null, chair: new Seat(), held: new Held(), shipT: 0, heldT: 0, heldS: '', askT: 0, seatT: 1e12, grace: 0, helmS: '', helmN: 0 });
    const me = load(localStorage, ME); this.me = { id: cleanId(me?.id) || 'c' + [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(36).padStart(2, '0')).join(''), name: cleanName(me?.name), outfit: cleanOutfit(me?.outfit) };
    this.panel = document.getElementById('crew');
    this.ready = serverInfo().then(i => { this.info = i; return i; }).catch(() => null);
  }
  get isHost() { return this.host; }
  // Is one a passenger: may one not fly?
  get passenger() { return this.on && this.pilot !== this.net?.id; }
  // On the host: somebody else has the controls.
  get remote() { return this.host && this.pilot !== null && this.pilot !== this.net?.id; }
  get peers() { return this.net?.peers || new Map(); }
  // For what comes on top (shots, drones, damage): any type not in protocol use.
  send(type, data, to) { return !!this.net?.send(type, data, to); }
  listen(type, fn) { return this.net?.on(type, fn); }
  setMe(o) { Object.assign(this.me, { name: cleanName(o.name ?? this.me.name), outfit: cleanOutfit(o.outfit ?? this.me.outfit) }); keep(localStorage, ME, this.me); if (this.on) this.net.start({ ...this.me, host: this.host }); }
  // role: 'host' | 'guest'. Resolves to null when connected, else to why not.
  open(role) {
    if (this.net) this.close(); const net = this.net = new Net(`ws://${location.host}/lan/ws`), name = this.me.name || 'Crew'; this.role = role;
    return new Promise(done => {
      const t = setTimeout(() => end('No answer from the server'), 8000), end = why => { clearTimeout(t); if (why) this.close(); done(why); };
      net.on('refused', why => { if (this.on) { this.game.toast(why || 'Disconnected'); this.leave(); } else end(why || 'Not let in'); });
      net.on('welcome', () => {
        // The server was started anew with another version: this page is an old one.
        if (this.built ??= net.info?.version) if (net.info?.version && net.info.version !== this.built) this.stale = performance.now() + 1500;
        if (role === 'host' && net.host !== net.id) { const w = `${net.peers.get(net.host)?.name || 'Somebody'} already has a world open here`; if (this.on) { this.game.toast(w); this.leave(); } else end(w); return; }
        if (!this.on) { this.on = true; this.host = role === 'host'; this.guest = !this.host; this.crew = new Crewmates(this.game.scene); keep(sessionStorage, ROLE, role); this.wire(); }
        if (this.guest) this.ask(); this.show(); end(null); });
      net.start({ ...this.me, name, host: role === 'host' });
    });
  }
  close() { this.net?.stop(); this.net = null; }
  leave() { clearInterval(this.asking); this.seed = undefined; this.live = false; this.track = new Track(); this.close(); this.crew?.clear(); this.on = this.guest = this.host = this.out = false; this.pilot = null; this.chair = new Seat(); this.held.clear(); keep(sessionStorage, ROLE, null); this.show(); }
  get lastRole() { const r = load(sessionStorage, ROLE); return r === 'host' || r === 'guest' ? r : null; }
  forget() { keep(sessionStorage, ROLE, null); }
  wire() {
    const { net, game } = this;
    net.on('join', p => { if (this.live) game.toast(`${p.name} joined`); this.show(); }); net.on('peer', () => this.show()); for (const [type, f] of [['bays', 'baysTold'], ['bay', 'baysTold'], ['rc', 'flew'], ['post', 'postTold']]) net.on(type, (m, id) => { const p = net.peers.get(id); if (p && this.live && (type !== 'bays' || id === net.host)) this.game[f]?.(m, p); }); net.on('run', (m, id) => { const p = net.peers.get(id); if (p) this.game.ran?.(m, p); }); net.on('end', (m, id) => { if (this.live && id === net.host) this.game.ended?.(m); }); net.on('tally', (m, id) => { const p = net.peers.get(id), n = cleanTally(m); if (!p || n === null) return; const first = p.downed === undefined; p.downed = n; if (first) this.send('tally', { n: this.game.downed() }); this.show(); });
    net.on('leave', p => { if (this.live) game.toast(`${p.name} left`); this.crew.forget(p.id); this.show(); });
    net.on('down', () => { this.show(); if (this.live) game.toast('Connection lost · trying again'); });
    net.on('me', (m, id) => { const p = net.peers.get(id), s = cleanMe(m); if (!s) return; (p.track ||= new Track()).push(s, performance.now()); game.tick(); });
    game.battle?.(net); net.on('game', (m, id) => game.played?.(m, id, id === net.host));
    net.on('update', v => { if (v && v !== this.info?.version) this.stale = performance.now() + 1500; });
    if (this.host) {
      net.on('claim', (m, id) => { net.peers.get(id).heard = performance.now(); if (!this.live) return; this.chair.claim(id); this.setPilot(this.chair.id); this.tellHelm(true); });
      net.on('free', (m, id) => { this.chair.free(id); this.setPilot(this.chair.id); this.tellHelm(true); });
      net.on('held', (m, id) => { if (id === this.pilot && this.held.push(m, performance.now())) game.tick(); });
      net.on('order', (m, id) => { const o = id === this.pilot && this.live && cleanOrder(m); if (o) { game.obey(...o); this.tellHelm(); game.tick(); } });
      net.on('ask', (m, id) => { const p = net.peers.get(id); if (!this.live || performance.now() - (p.told || -1e9) < 1000) return; const save = game.save(); if (!save) return; p.told = performance.now(); this.sys = null; this.sendSystem(id);
        const had = game.st.crew?.[id]; this.send('world', { save: { ...trimWorld(worldFor(save, game.landing(), had), game.system().key), when: had?.t || 0 } }, id); });
      net.on('place', (m, id) => { if (m.id === id) remember(game.st.crew ||= {}, id, m.place, net.peers.get(id)?.name); });
    } else {
      net.on('sys', m => { const s = scrub(m); if (typeof s.key === 'string' && s.star && typeof s.star === 'object' && typeof s.star.id === 'string' && ['x', 'y', 'z'].every(k => Number.isFinite(s.star[k]))) { this.systems.set(s.key, { g: String(s.g), star: s.star }); if (this.systems.size > 12) this.systems.delete(this.systems.keys().next().value); } });
      net.on('ship', m => { const s = cleanShip(m); if (s) { this.track.push(s, performance.now()); game.tick(); } });
      net.on('helm', m => { const h = cleanHelm(m); if (h && this.live) { this.setPilot(h.o); game.instruments(h); } });
      net.on('note', m => { if (this.live && typeof m.x === 'string') game.toast(m.x.slice(0, 200)); });
      net.on('host', id => { if (id) this.ask(); else { this.setPilot(null); this.track = new Track(); if (this.live) game.toast('The host is away · the ship waits'); } this.show(); });
      net.on('world', m => { const w = scrub(m.save); if (!Number.isFinite(w?.seed) || !w.at?.star || !Array.isArray(w.at.pos)) return; clearInterval(this.asking); this.asking = null;
        if (this.seed !== undefined) { if (w.seed !== this.seed) location.reload(); return; } // another universe: begin anew
        this.seed = w.seed; const mine = load(localStorage, HERE), p = mine?.seed === w.seed ? cleanPlace(mine.place) : null, at = w.at;
        // The place kept here may be newer than the one the host has.
        if (p && p.t > (+w.when || 0)) { const W = worldFor({ ...w, at: { ...at, state: at.state === 'walk' ? 'landed' : at.state, board: undefined } }, at.landing, p); Object.assign(w, W); }
        this.onWorld?.(); game.join(w); });
    }
  }
  ask() { clearInterval(this.asking); const f = () => this.send('ask', {}, this.net.host); if (this.net.host) f(); this.asking = setInterval(() => { if (this.net?.host) f(); }, 2500); }
  // The game stands: from now on poses count.
  begun() { if (!this.on) return; this.live = true; this.gate = new Gate(); this.show(); }

  // ---- the seat. sits: one is in it, or looks out from it. Says whether that
  // is all right; if not, somebody else has it and one has to stand.
  seat(sits) {
    if (!this.on || !this.live || !this.net.id) return true; const me = this.net.id, now = performance.now();
    // The host's own page stood still: what was said meanwhile is still to be read.
    if (this.host) { if (now - this.seatT > 1000) this.grace = now + 4000; this.seatT = now; this.chair.check(id => id === me || now < this.grace && this.peers.has(id) || now - Math.max(this.peers.get(id)?.heard ?? -1e9, this.peers.get(id)?.track?.at ?? -1e9) < 4000); const ok = !sits || this.chair.claim(me); if (!sits) this.chair.free(me); this.setPilot(this.chair.id); return ok; }
    if (sits && this.pilot && this.pilot !== me) return false;
    if (sits !== (this.pilot === me) && now > this.askT) { this.askT = now + 400; this.send(sits ? 'claim' : 'free', {}, this.net.host || undefined); }
    return true;
  }
  setPilot(id) { if (id === this.pilot) return; this.pilot = id; this.held.clear(); if (id && id !== this.net?.id && this.live) this.hint(true); this.show(); }
  // The instruments for everybody: at once when they change, else once a second.
  tellHelm(now) { const h = { o: this.pilot, ...this.game.helm() }, s = JSON.stringify(h), t = performance.now(); if (!now && s === this.helmS && t < this.helmN) return; this.helmS = s; this.helmN = t + 1000; this.send('helm', h); }
  order(c, a) { return this.send('order', { c, a }, this.net.host || undefined); }
  note(x) { if (this.remote) this.send('note', { x }, this.pilot); }

  // ---- once a frame, after the camera is set
  step(dt, now) {
    if (!this.on || !this.live) return; const { net, game } = this;
    if (now >= this.next) { this.next = Math.max(now, this.next + RATE); if (now - this.next > 200) this.next = now + RATE;
      const m = game.me(); if (m) net.send('me', { c: Math.round(now * 10) / 10, ...m, p: round(m.p, 1e4), q: round(m.q, 1e5), v: round(m.v, 1e3), h: m.h && round(m.h, 1e4) }); }
    // A guest at the controls gets the ship twice as often, and shows it sooner.
    if (this.host && now >= this.shipT) { this.shipT = now + (this.remote ? 30 : RATE - 2); this.sendSystem(); const s = game.ship(); if (s) net.send('ship', { c: Math.round(now * 10) / 10, ...s }); this.tellHelm(); }
    if (this.guest) { this.track.late = this.passenger ? LATE : 70; const h = this.passenger ? null : game.hands(), sig = h ? [h.k, h.x, h.y, h.s].join() : ''; if (sig !== this.heldS || h && now >= this.heldT) { this.heldS = sig; this.heldT = now + 50; this.send('held', h || { k: 0, x: 0, y: 0, s: false }, net.host || undefined); } }
    this.crew.update(dt, now, net.peers, { ...game.view(), host: net.host, pilot: this.pilot });
    // Out on the line, or with the lock open: the host's engines rest.
    if (this.host) { const o = [...net.peers.values()].find(p => p.now && p.now.k === 'in' && p.now.f & FLAG.lock); if (!!o !== this.out && o) game.toast(`${o.name} is outside · engines rest`); this.out = !!o; }
    if (this.stale && now > this.stale) { this.stale = now + 700; if (game.calm()) { this.stale = 0; game.toast('New version · one moment'); game.saveNow(); setTimeout(() => location.reload(), 400); } }
  }
  sendSystem(to) { const s = this.game.system(); if (!s || !to && this.sys === s.key) return; if (!to) this.sys = s.key; this.send('sys', s, to); }
  // The guest's own place: to the host, and a copy here.
  keepPlace() { if (!this.live) return; const place = this.game.place(); if (!place) return; keep(localStorage, HERE, { seed: this.seed, place }); this.send('place', { id: this.net.id, place }, this.net.host || undefined); }
  // May the ship leave the ground? Whoever is on foot is asked for first.
  clear() { if (!this.host) return true; const out = [...this.peers.values()].filter(p => p.now?.k === 'walk').map(p => p.name); if (this.game.onFoot()) out.unshift(this.me.name || 'The host'); const ok = this.gate.pass(out, performance.now()); if (!ok) this.game.toast(`${out.join(', ')} still outside · again to take them along`); return ok; }
  // Said now and then, not on every key.
  hint(now) { const t = performance.now(); if (now || t > this.helmT) { this.helmT = t + 1500; const p = this.pilot && this.peers.get(this.pilot); this.game.toast(p ? `${p.name} is flying` : 'Nobody is flying · take the pilot seat'); } return false; }

  // The ship as it was a moment ago, or null: in the frame of the later sample.
  pose(now) {
    if (!this.live) return null; const s = this.track.sample(now); if (!s) return null; let { a, b, u } = s; if (a === b) return b;
    if (a.y !== b.y || !this.systems.has(b.y) && b.y !== this.game.system().key) return u < 1 ? a : b;
    if (b.W > 2 || b.x & SHIP.glide || a.s !== b.s) u = Math.min(1, u); if (a.s !== b.s && u < 1 && (a.s === 'landed' || b.s === 'landed')) return a;
    let p = a.p, q = a.q; if (a.r !== b.r || a.t !== b.t) { const w = this.game.reframe(a, b); if (!w) return u < 1 ? a : b; p = w.p; q = w.q; }
    const k = Math.min(1, u), n = (x, y) => x + (y - x) * k; return { ...b, T: a.T + (b.T - a.T) * u, p: lerp(p, b.p, u), q: slerp(q, b.q, u), w: n(a.w, b.w), a: lerp(a.a, b.a, k), e: lerp(a.e, b.e, k), ea: n(a.ea, b.ea), bk: n(a.bk, b.bk), D: lerp(a.D, b.D, k), st: n(a.st, b.st), ct: n(a.ct, b.ct) };
  }

  // ---- in the pause menu: the address, and who is here
  show() {
    const el = this.panel; if (!el) return; el.hidden = !this.on; document.body.classList.toggle('guest', this.guest); document.body.classList.toggle('passenger', this.passenger); if (!this.on) return; const i = this.net?.info || this.info || { ips: [], port: 19456 }, hosts = i.ips.length ? i.ips : [location.hostname];
    const was = document.activeElement?.closest?.('#crew .nick') ? document.activeElement : null; // being typed in: keep it
    el.replaceChildren(); const row = document.createElement('div'); row.className = 'addr';
    for (const ip of hosts.slice(0, 3)) { const b = document.createElement('button'); b.type = 'button'; b.className = 'alt'; b.title = 'Copy the address'; b.setAttribute('aria-label', `Copy http://${ip}:${i.port}`); const t = document.createElement('span'); t.innerHTML = '<b></b><i></i>'; t.children[0].textContent = ip; t.children[1].textContent = ':' + i.port; b.append(t); b.insertAdjacentHTML('beforeend', icon('copy')); b.onclick = async () => { const ok = await copy(`http://${ip}:${i.port}`); b.classList.toggle('done', ok); b.querySelector('.ico').outerHTML = icon(ok ? 'check' : 'close'); setTimeout(() => { b.classList.remove('done'); const s = b.querySelector('.ico'); if (s) s.outerHTML = icon('copy'); }, 1400); }; row.append(b); }
    const who = document.createElement('ul'); const add = (name, flies, me, n, away) => { const li = document.createElement('li'); if (away) { li.classList.add('away'); li.title = 'Away: the game sleeps in the background there'; } li.innerHTML = icon(flies ? 'ship' : 'person'); li.append(me ? was || this.nick() : name); if (me) li.classList.add('me'); if (flies) li.title = 'Flies the ship'; if (n) { const b = document.createElement('b'); b.className = 'downs'; b.title = 'Enemies downed'; b.innerHTML = FACE.hover; b.append(n); li.append(b); } who.append(li); };
    add(this.me.name || 'Crew', !this.passenger, true, this.game.downed()); for (const p of this.peers.values()) add(p.name, p.id === this.pilot, false, p.downed, p.away); el.append(row, who); if (this.net && !this.net.open) el.classList.add('off'); else el.classList.remove('off');
    if (was) { this.keeping = true; was.focus({ preventScroll: true }); this.keeping = false; }
  }
  // One's own name in the list is a field: type, Enter, and everybody sees it.
  nick() {
    const f = document.createElement('input'); f.className = 'nick'; f.maxLength = 16; f.spellcheck = false; f.autocomplete = 'off'; f.value = this.me.name || 'Crew'; f.setAttribute('aria-label', 'Your name'); f.title = 'Your name · click to change';
    const fit = () => { f.style.width = Math.max(4, f.value.length + 1.5) + 'ch'; }; fit(); f.oninput = fit; f.onfocus = () => { if (!this.keeping) f.select(); };
    f.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') f.value = this.me.name || 'Crew'; if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); f.blur(); } }; f.onkeyup = e => e.stopPropagation();
    f.onblur = () => { if (!f.isConnected) return; const name = cleanName(f.value); if (name && name !== this.me.name) { this.setMe({ name }); } f.value = this.me.name || 'Crew'; fit(); };
    return f;
  }
}
// Also without a secure context (plain http on the home network).
export async function copy(text) {
  try { if (isSecureContext && navigator.clipboard) { await navigator.clipboard.writeText(text); return true; } } catch { }
  const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;left:0;top:0;opacity:0'; document.body.append(t); const had = document.activeElement; t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { } t.remove(); had?.focus?.({ preventScroll: true }); return ok;
}
