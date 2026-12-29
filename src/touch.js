// Fingers instead of keys and mouse. The left thumb gets a stick wherever it
// lands, a drag anywhere else looks around, a tap picks. What can be done right
// now is one large button; what is held stands beside it; all the rest waits
// in a small tray. state() says what there is, the keys do the work.
import { icon } from './holo.js';
const key = (type, code, shift) => dispatchEvent(new KeyboardEvent(type, { code, key: code.replace(/^Key|^Digit/, ''), shiftKey: !!shift, bubbles: true, cancelable: true }));
export const press = (code, shift) => { if (shift) key('keydown', 'ShiftLeft'); key('keydown', code, shift); key('keyup', code, shift); if (shift) key('keyup', 'ShiftLeft'); };
const R = 52, SLOP = 9;

export class Touch {
  constructor(surfaces, act) {
    this.act = act; this.stick = { x: 0, y: 0 }; this.fingers = new Map(); this.held = new Set(); this.sig = {};
    const el = this.el = document.createElement('div'); el.id = 'touch';
    el.innerHTML = '<div class="pad"><i></i></div><div class="top"></div><div class="tray" hidden></div><div class="holds"></div><div class="main"></div>';
    document.body.append(el); for (const n of ['pad', 'top', 'tray', 'holds', 'main']) this[n] = el.querySelector('.' + n);
    this.knob = this.pad.firstChild;
    for (const s of surfaces) {
      const on = (t, f) => s.addEventListener(t, e => { if (e.target.closest?.('button,#mapinfo,#atlas,#mapbtn')) return; e.preventDefault(); f.call(this, e); }, { passive: false });
      on('touchstart', this.down); on('touchmove', this.move); on('touchend', this.up); on('touchcancel', this.up);
    }
    for (const t of ['gesturestart', 'dblclick']) document.addEventListener(t, e => e.preventDefault(), { passive: false });
    addEventListener('blur', () => this.drop());
  }
  button(b, cls = '') {
    const e = document.createElement('button'); e.className = cls; e.setAttribute('aria-label', b.label); e.innerHTML = icon(b.icon) + (b.show ? `<b>${b.label}</b>` : '');
    if (b.hold) {
      const end = () => this.release(b.hold);
      e.addEventListener('pointerdown', ev => { ev.preventDefault(); e.setPointerCapture?.(ev.pointerId); e.classList.add('on'); this.held.add(b.hold); b.set ? b.set(true) : key('keydown', b.hold); this.sets ||= {}; this.sets[b.hold] = b.set; });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(t, () => { e.classList.remove('on'); end(); });
    } else e.addEventListener('click', () => { if (b.keep !== true) this.tray.hidden = true; b.run ? b.run() : press(b.code, b.shift); this.refresh(); });
    return e;
  }
  release(code) { if (!this.held.delete(code)) return; const s = this.sets?.[code]; s ? s(false) : key('keyup', code); }
  // Everything let go, as when the game pauses under the fingers.
  drop() { for (const c of [...this.held]) this.release(c); for (const f of this.fingers.values()) if (f.kind === 'look') this.act.lookEnd(); this.fingers.clear(); this.still(); }
  still() { this.stick.x = this.stick.y = 0; if (this.sprint) { this.sprint = false; key('keyup', 'ShiftLeft'); } this.pad.classList.remove('on'); }
  refresh() { this.next = 0; }
  update(now) {
    if (now < (this.next || 0)) return; this.next = now + 120;
    const s = this.s = this.act.state();
    this.el.hidden = !s; if (!s) { if (this.fingers.size || this.held.size) this.drop(); return; }
    this.el.dataset.kind = s.kind;
    const fill = (box, list, cls) => { const sig = list.map(b => [b.icon, b.label, b.code || b.hold || ''].join()).join('|'); if (this.sig[cls] === sig) return; this.sig[cls] = sig;
      if (cls === 'hold') for (const c of [...this.held]) if (!list.some(b => b.hold === c)) this.release(c);
      box.replaceChildren(...list.map(b => this.button(b, b.cls || ''))); };
    fill(this.main, (s.main || []).map((b, i) => ({ ...b, show: true, cls: i ? 'second' : 'first' })), 'main');
    fill(this.holds, s.holds || [], 'hold');
    fill(this.tray, (s.tray || []).map(b => ({ ...b, show: true })), 'tray');
    fill(this.top, [...(s.tray?.length ? [{ icon: 'more', label: 'More', keep: true, run: () => { this.tray.hidden = !this.tray.hidden; } }] : []), ...(s.top || [])], 'top');
    if (!s.tray?.length) this.tray.hidden = true;
    if (!s.stick && (this.stick.x || this.stick.y)) this.still();
  }
  down(e) {
    this.tray.hidden = true;
    for (const t of e.changedTouches) {
      const left = this.s?.stick && t.clientX < innerWidth * .42 && t.clientY > innerHeight * .28 && ![...this.fingers.values()].some(f => f.kind === 'stick' || f.left);
      this.fingers.set(t.identifier, { x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, left, kind: null, t: performance.now() });
    }
    if (this.s?.kind === 'map' && this.fingers.size === 2) { for (const f of this.fingers.values()) f.kind = 'pinch'; this.span = this.gap(); }
  }
  gap() { const [a, b] = [...this.fingers.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  move(e) {
    for (const t of e.changedTouches) {
      const f = this.fingers.get(t.identifier); if (!f) continue; const dx = t.clientX - f.x, dy = t.clientY - f.y; f.x = t.clientX; f.y = t.clientY;
      if (!f.kind) {
        if (Math.hypot(f.x - f.x0, f.y - f.y0) < SLOP) continue;
        if (f.left) { f.kind = 'stick'; this.pad.classList.add('on'); this.pad.style.transform = `translate(${f.x0}px,${f.y0}px)`; }
        else { f.kind = [...this.fingers.values()].some(q => q.kind === 'look') ? 'idle' : 'look'; if (f.kind === 'look') this.act.lookStart(); continue; }
      }
      if (f.kind === 'stick') {
        let x = (f.x - f.x0) / R, y = (f.y0 - f.y) / R; const l = Math.hypot(x, y), m = Math.min(1, l) / (l || 1); x *= m; y *= m;
        this.knob.style.transform = `translate(${x * R}px,${-y * R}px)`; const a = Math.min(1, l), k = a < .14 ? 0 : (a - .14) / .86 / (a || 1); this.stick.x = x * k; this.stick.y = y * k;
        const run = l > 1.45 && this.s?.sprint; if (run !== !!this.sprint) { this.sprint = run; key(run ? 'keydown' : 'keyup', 'ShiftLeft'); } this.pad.classList.toggle('run', !!run);
      } else if (f.kind === 'look') this.act.look(dx, dy, f.x, f.y);
    }
    if (this.span && this.fingers.size === 2) { const g = this.gap(), o = this.span; this.act.pinch(o.d / Math.max(20, g.d), g.x - o.x, g.y - o.y, g.x, g.y); this.span = g; }
  }
  up(e) {
    for (const t of e.changedTouches) {
      const f = this.fingers.get(t.identifier); if (!f) continue; this.fingers.delete(t.identifier);
      if (f.kind === 'stick') this.still(); else if (f.kind === 'look') this.act.lookEnd();
      else if (!f.kind && e.type === 'touchend' && performance.now() - f.t < 600) { this.act.tap(f.x, f.y); this.refresh(); }
      if (f.kind === 'pinch') { this.span = null; for (const q of this.fingers.values()) q.kind = 'idle'; }
    }
  }
}
