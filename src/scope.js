// The scope of the burst laser: the view through it, how far what it is on is,
// and what is left of it.
export const ZOOMS = [14, 7, 3.6];
export class Scope {
  constructor(parent) {
    this.on = false; this.zoom = 0; const e = this.el = document.createElement('div'); e.id = 'scope'; e.setAttribute('aria-hidden', 'true');
    const tick = (n, r0, r1, big) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, r = i % big ? r0 : r0 - 3; return `M${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}L${(Math.cos(a) * r1).toFixed(2)} ${(Math.sin(a) * r1).toFixed(2)}`; }).join('');
    const mils = [6, 12, 18, 24, 30].map(k => `M${-k} -1.200v2.400M${k} -1.200v2.400M-1.200 ${k}h2.400M-1.200 ${-k}h2.400`).join('');
    e.innerHTML = `<svg viewBox="-100 -100 200 200"><path class="dial" d="${tick(120, 89, 92, 10)}"/><circle class="rim" r="93.500"/><circle class="rim thin" r="60"/><path class="hair" d="M-88 0h-52M88 0h52M-84 0H-5M84 0H5M0-84V-5M0 84V5${mils}"/><circle class="dot" r=".55"/><circle class="track" r="76" pathLength="1" transform="rotate(-90)"/><circle class="load" r="76" pathLength="1" transform="rotate(-90)"/><path class="lock" d="M-9-4v-5h5M9-4v-5h-5M-9 4v5h5M9 4v5h-5"/></svg><div class="range"></div><div class="foe"><b></b><s></s></div><div class="mag"></div>`;
    [this.load, this.range, this.foe, this.mag] = ['.load', '.range', '.foe', '.mag'].map(q => e.querySelector(q)); parent.append(e);
  }
  get fov() { return ZOOMS[this.zoom]; }
  // How much slower the view turns.
  get slow() { return this.on ? this.fov / 52 : 1; }
  turn(d) { const z = Math.max(0, Math.min(ZOOMS.length - 1, this.zoom + d)), moved = z !== this.zoom; this.zoom = z; return moved; }
  // charge 0..1; at: metres or null; foe: { name, hp 0..1 } or null.
  draw({ charge, at, foe }) {
    const { el } = this; el.classList.toggle('on', this.on); if (!this.on) return;
    this.load.style.strokeDashoffset = 1 - charge; el.classList.toggle('ready', charge >= 1); el.classList.toggle('locked', !!foe);
    const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }; put(this.range, at == null ? '— — —' : at < 1000 ? Math.round(at) + ' m' : (at / 1000).toFixed(2) + ' km'); put(this.mag, '×' + Math.round(64 / this.fov));
    put(this.foe.firstChild, foe?.name || ''); this.foe.lastChild.style.setProperty('--v', foe ? foe.hp.toFixed(2) : 0);
  }
}
