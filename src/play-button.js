// The Play button: a small black hole in dark glass, matter circling it, stars
// streaming away. Under the pointer the disc spins up and the stars stretch.
const TAU = Math.PI * 2;
export class PlayButton {
  constructor(wrap, button, still) {
    this.c = wrap.querySelector('canvas'); this.g = this.c.getContext('2d'); this.wrap = wrap; this.still = still;
    this.heat = 0; this.want = 0; this.kick = 0;
    const on = () => { this.want = 1; }, off = () => { this.want = document.activeElement === button && button.matches(':focus-visible') ? 1 : 0; };
    button.addEventListener('pointerenter', on); button.addEventListener('pointerleave', off); button.addEventListener('focus', () => { if (button.matches(':focus-visible')) on(); }); button.addEventListener('blur', () => { this.want = 0; });
    button.addEventListener('pointerdown', () => { this.kick = 1; });
    this.disc = Array.from({ length: 150 }, () => { const u = Math.random() ** 1.5; return { r: 1.32 + u * 1.5, a: Math.random() * TAU, l: .25 + Math.random() * .6, b: .35 + Math.random() * .65 }; });
    this.stars = Array.from({ length: 64 }, () => ({ x: Math.random(), y: Math.random(), z: .25 + Math.random() ** 2 * .75 }));
  }
  draw(dt) {
    const c = this.c, g = this.g, k = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (!w) return;
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    if (this.still) dt = 0;
    this.heat += (this.want - this.heat) * (1 - Math.exp(-dt * 5)); if (this.still) this.heat = this.want; this.kick *= Math.exp(-dt * 3);
    const e = this.heat + this.kick * 1.5, R = h * .19, x0 = h * .62, y0 = h * .5, tilt = -.32;
    this.wrap.style.setProperty('--heat', this.heat.toFixed(3));
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    // Light thrown on the glass.
    let q = g.createRadialGradient(x0, y0, R, x0, y0, h * (1.9 + e)); q.addColorStop(0, `rgba(255,140,60,${.5 + .25 * e})`); q.addColorStop(.35, `rgba(200,70,60,${.2 + .12 * e})`); q.addColorStop(1, 'rgba(60,30,120,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    for (const s of this.stars) { const v = s.z * (.025 + e * 1.1); s.x += v * dt; if (s.x > 1.05) { s.x = -.05; s.y = Math.random(); }
      const x = s.x * w, y = y0 + (s.y - .5) * h * 1.1, len = Math.max(.1, s.z * e * 46), a = s.z * Math.min(1, Math.max(0, (x - x0 - R) / (h * .7)));
      if (a <= 0) continue; const m = g.createLinearGradient(x - len, y, x + 1, y); m.addColorStop(0, 'rgba(120,160,255,0)'); m.addColorStop(1, `rgba(${255 - 60 * e | 0},235,255,${a})`); g.strokeStyle = e > .05 ? m : `rgba(255,240,220,${a})`; g.lineWidth = .7 + s.z; g.beginPath(); g.moveTo(x - len, y); g.lineTo(x, y); g.stroke(); }
    // The disc: the far half, the hole over it, then the near half.
    const half = near => { g.save(); g.translate(x0, y0); g.rotate(tilt); g.scale(1, .3);
      for (const p of this.disc) { if ((Math.sin(p.a) > 0) !== near) continue; const t = (p.r - 1.32) / 1.5, dop = 1 - .55 * Math.cos(p.a); // the side coming at us is brighter
        g.strokeStyle = `rgba(255,${235 - 130 * t | 0},${190 - 150 * t | 0},${Math.min(1, p.b * dop * (.62 + .3 * e) * (1 - t * .75))})`; g.lineWidth = 1.3 + 1.6 * (1 - t); g.beginPath(); g.arc(0, 0, p.r * R, p.a - p.l * (1 + e * .8), p.a); g.stroke(); }
      g.restore(); };
    for (const p of this.disc) p.a = (p.a + dt * (1.5 + e * 5) / p.r ** 1.5) % TAU;
    half(false);
    // Light from behind, bent up and over.
    for (const [r, a, l] of [[1.2, .5, R * .3], [1.1, .95, 1.6]]) { g.strokeStyle = `rgba(255,${190 + 40 * a | 0},${120 + 90 * a | 0},${a * (.75 + .25 * e)})`; g.lineWidth = l; g.beginPath(); g.arc(x0, y0, R * r, 0, TAU); g.stroke(); }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#040207'; g.beginPath(); g.arc(x0, y0, R * 1.04, 0, TAU); g.fill();
    g.globalCompositeOperation = 'lighter'; half(true);
  }
}
