// Line icons (24 x 24, stroked in the current colour) and the hologram of the
// ship that works its solar arrays. Names live in tooltips and aria labels.
const P = {
  flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-2.500 1.200-4 2.300-5.300.4 1.800 1.200 2.500 2 2.800C10 8 10.500 5 12 2z"/><path d="M12 20a2.800 2.800 0 0 1-2.800-2.800c0-1.700 1.600-2.500 2.800-4.200 1.200 1.700 2.800 2.500 2.800 4.200A2.800 2.800 0 0 1 12 20z"/>',
  crate: '<path d="M6 21V10a6 6 0 0 1 12 0v11zM9 5.500V3h6v2.500M9 14h6v4H9z"/>',
  wrench: '<path d="M20.500 6.500a5 5 0 0 1-6.700 5.800L6.300 19.800a1.900 1.900 0 0 1-2.700-2.700L11.200 9.700A5 5 0 0 1 17 3l-3 3 .8 3.200 3.200.8z"/>',
  climb: '<path d="M7 2v20M17 2v20M7 6h10M7 11h10M7 16h10M7 21h10"/>',
  barred: '<circle cx="12" cy="12" r="9"/><path d="M5.700 5.700l12.600 12.600"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  eclipse: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16a10 10 0 0 0 0-16z" fill="currentColor"/>',
  auto: '<path d="M20 12a8 8 0 1 1-2.4-5.7M20 3v4h-4"/>',
  rain: '<path d="M7 14a4 4 0 1 1 .8-7.9A5 5 0 0 1 17.4 8 3 3 0 0 1 17 14zM8 17l-1 4M12.500 17l-1 4M17 17l-1 4"/>',
  storm: '<path d="M7 13a4 4 0 1 1 .8-7.900A5 5 0 0 1 17.400 7 3 3 0 0 1 17 13M13 10l-3 5h4l-3 6"/>',
  snow: '<path d="M12 2v20M3.300 7l17.400 10M20.700 7L3.300 17M9.500 3.500L12 6l2.500-2.500M9.500 20.500L12 18l2.500 2.500"/>',
  blizzard: '<path d="M2 8h11a3 3 0 1 0-3-3M2 12h16a3 3 0 1 1-3 3M2 16h7"/><path d="M19 4v4M17.300 5l3.400 2M20.700 5l-3.400 2M8 19v4M6.300 20l3.400 2M9.700 20l-3.400 2"/>',
  dust: '<path d="M2 7h12a2.500 2.500 0 1 0-2.500-2.500M2 11h17M4 15h13a2.500 2.500 0 1 1-2.500 2.500"/><path d="M4 19h.01M8 21h.01M21 7h.01M20 15h.01"/>',
  ash: '<path d="M3 21l5-8h8l5 8zM10 13l1 3 2-1 1-2M9 9a2.500 2.500 0 0 1 1-4.500A3 3 0 0 1 15.500 5 2.300 2.300 0 0 1 15 9z"/>',
  acid: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11zM10 14h.01M14 16h.01M13 11h.01"/>',
  mist: '<path d="M3 7h13M19 7h2M3 11h4M10 11h11M3 15h12M18 15h3M6 19h12"/>',
  diamond: '<path d="M7 4h10l4 6-9 11L3 10zM3 10h18M9.500 10L12 21l2.500-11M7 4l2.500 6L12 4l2.500 6L17 4"/>',
  intensity: '<path d="M4 20v-4M9.300 20v-8M14.700 20V8M20 20V4"/>',
  skull: '<path d="M5 15.500A8.500 8.500 0 1 1 19 15.500L17 17v3.500H7V17zM10.500 20.500v-2M13.500 20.500v-2M12 14l-1 2h2z"/><circle cx="8.700" cy="11.500" r="1.700" fill="currentColor"/><circle cx="15.300" cy="11.500" r="1.700" fill="currentColor"/>',
  injury: '<path d="M4.500 14.500l10-10a3.500 3.500 0 0 1 5 5l-10 10a3.500 3.500 0 0 1-5-5zM9 10l5 5M11 11.500h.01M12.500 13h.01M13 10.500h.01"/>',
  drop: '<path d="M12 3v15M6 12.500l6 6 6-6M4 22h16"/>',
  water: '<path d="M12 2v9M8 7.500l4 4 4-4M2 16c2.500-2 4.200-2 6.700 0s4.200 2 6.600 0 4.200-2 6.700 0M2 21c2.500-2 4.200-2 6.700 0s4.200 2 6.600 0 4.200-2 6.700 0"/>',
  cave: '<path d="M2 21c0-9 3-16 10-17 7 1 10 8 10 17zM7.500 21c0-6 1-9.500 4.500-10 3.500.5 4.500 4 4.500 10z"/><path d="M7.500 21c0-6 1-9.500 4.500-10 3.500.5 4.500 4 4.500 10z" fill="currentColor"/>',
  vent: '<path d="M4 21l4-7h8l4 7zM12 11V4M8.500 10c0-3-3-3-3-6M15.500 10c0-3 3-3 3-6"/>',
  ship: '<path d="M12 2c3 3 4 7 4 11v4H8v-4c0-4 1-8 4-11zM8 12l-3 4v4l3-3M16 12l3 4v4l-3-3M10.500 20.500h3"/>',
  arrow: '<path d="M12 3l6 17-6-4-6 4z" fill="currentColor"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  map: '<circle cx="12" cy="12" r="2"/><path d="M12 4c5 0 8 3 8 7M12 20c-5 0-8-3-8-7M4 9c1-3 4-4 7-4M20 15c-1 3-4 4-7 4"/>',
  up: '<path d="M5 15l7-7 7 7"/>',
  down: '<path d="M5 9l7 7 7-7"/>',
  faster: '<path d="M5 12l7-7 7 7M5 19l7-7 7 7"/>',
  slower: '<path d="M5 5l7 7 7-7M5 12l7 7 7-7"/>',
  jump: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  fire: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  missile: '<path d="M19 5c-5 0-9 3-11 7l4 4c4-2 7-6 7-11zM8 12l-4 1 2-4 4-1M12 16l-1 4 4-2 1-4M6 16l-3 5 5-3"/>',
  rover: '<path d="M3 14l3-5h9l5 5v2H3zM6 9l2 5M14 9v5M5 19.500h4M14 19.500h4"/>',
  lamp: '<path d="M4 9h6l5-3v12l-5-3H4zM18 9l3-1M18 12h3M18 15l3 1"/>',
  food: '<path d="M12 8c-1.500-1.500-6-2-7 2.500C4 15 7 21 9.500 21c1 0 1.500-.6 2.500-.6s1.500.6 2.500.6C17 21 20 15 19 10.500 18 6 13.500 6.500 12 8z"/><path d="M12 8c0-2.500 1-4.500 3.500-5"/>',
  heart: '<path d="M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500z"/>',
  eye: '<path d="M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3"/>',
  exit: '<path d="M13 4H5v16h8M10 12h11M17 8l4 4-4 4"/>',
  enter: '<path d="M11 4h8v16h-8M3 12h11M10 8l4 4-4 4"/>',
  seat: '<path d="M7 3l2 10h8M9 13l1 4h7M13 17v4M9 21h8M8 8h5"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.500"/>',
  target: '<path d="M12 21s7-6.500 7-12a7 7 0 0 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>',
  hand: '<path d="M8 12V5.500a1.500 1.500 0 0 1 3 0V11V4a1.500 1.500 0 0 1 3 0v7-5a1.500 1.500 0 0 1 3 0v8c0 4-2 7-6 7-3 0-4.500-1.500-6-4l-2-4c-.5-1.500 1.500-2.500 2.500-1z"/>',
  home: '<path d="M4 11l8-7 8 7M6 10v10h12V10"/>',
  burst: '<path d="M4 12h.01M9 12h.01M14 12h.01M19 12h.01" stroke-width="3"/>',
  throw: '<path d="M4 20c1-7 5-11 12-12M12 4l5 4-4 5"/><circle cx="19.500" cy="6.500" r="1.800"/>',
  split: '<circle cx="12" cy="12" r="8"/><path d="M13 3l-3 6 4 4-3 8"/>',
  diary: '<path d="M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6zM6 3v18M10 8h5M10 12h5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.300 9.500a2.800 2.800 0 1 1 4 2.600c-1 .5-1.300 1-1.300 2M12 17.200h.01"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.800"/><circle cx="8" cy="17" r="2.800"/>',
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  back: '<path d="M15 4l-8 8 8 8"/>',
  forward: '<path d="M9 4l8 8-8 8"/>',
  pencil: '<path d="M4 20l1-5L16 4l4 4L9 19zM13 7l4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
  orbit: '<circle cx="12" cy="12" r="4.2"/><path d="M8 14.300C4.700 16.500 2.500 18.700 3.100 19.700c.8 1.300 5.600-.6 10.700-4.100s8.400-7.500 7.500-8.800c-.6-.9-3-.3-6.200 1.200"/><circle cx="20.600" cy="5.200" r="1.500" fill="currentColor" stroke="none"/>',
  landed: '<path d="M12 2.500c2 2 3 4.700 3 7.500v5H9v-5c0-2.800 1-5.500 3-7.500z"/><circle cx="12" cy="9" r="1.200"/><path d="M9 11.500L5.500 19M15 11.500l3.500 7.500M10.500 15l-.7 2h4.400l-.7-2M4 19h3M17 19h3M2 22h20"/>',
  person: '<circle cx="12" cy="5.200" r="3.400"/><path d="M9.800 5.200h4.400"/><path d="M8.300 10h7.400l1.100 5.500M8.300 10l-1.100 5.500M9 10v5l-.5 6.500M15 10v5l.5 6.500M9 15h6M12 15v2.500"/>',
  crew: '<circle cx="8.500" cy="7" r="3.200"/><path d="M2.500 20v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3"/><path d="M15 4a3.200 3.200 0 0 1 0 6M17 12.300a5 5 0 0 1 4.500 4.900V20"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>',
  check: '<path d="M4 13l5 5L20 6"/>',
  go: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  open: '<path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6M3 3l6 6M21 3l-6 6M3 21l6-6M21 21l-6-6"/>',
  fold: '<path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6M9 9L3 3M15 9l6-6M9 15l-6 6M15 15l6 6"/>',
};
export const icon = name => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${P[name]}</svg>`;

// ---- the ship and its arrays, seen from the front (units of the viewBox)
const NAMES = ['Fore port', 'Fore starboard', 'Mid port', 'Mid starboard', 'Aft port', 'Aft starboard'];
const ROOT = [[24, 78], [27, 112], [24, 150]], REACH = [[62, -34], [70, 0], [62, 36]], R = 6.6;
const CELLS = []; // 19 hexagons, centre outward
for (let ring = 0; ring <= 2; ring++) for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++)
  if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === ring) CELLS.push([(q + r / 2) * R * 1.8, r * R * 1.56]);
const hex = ([x, y]) => 'M' + Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 3 * k + Math.PI / 6; return (x + R * .92 * Math.cos(a)).toFixed(1) + ' ' + (y + R * .92 * Math.sin(a)).toFixed(1); }).join('L') + 'Z';
const SHIP = `<path d="M150 14c9 10 14 26 15 44l1 92-5 22h-22l-5-22 1-92c1-18 6-34 15-44zM134.500 62h31M134 92h32M134 128h32M139 172l-4 14h30l-4-14"/>
  <path d="M121 66c4 4 6 9 6 15v62l-3 13h-7l-3-13V81c0-6 3-11 7-15zM179 66c-4 4-6 9-6 15v62l3 13h7l3-13V81c0-6-3-11-7-15zM127 88h7M173 88h-7M127 134h7M173 134h-7"/>`;

export class SolarHolo {
  // set(k, on) flips one array, all(on) every array.
  constructor(el, { set, all }) {
    this.el = el;
    const array = k => { const s = k % 2 ? 1 : -1, i = k >> 1, [rx, ry] = ROOT[i], [dx, dy] = REACH[i], x = 150 + s * rx, X = s * dx;
      return `<g class="arr" data-k="${k}" role="button" tabindex="0" transform="translate(${x} ${ry})"><title></title>
        <rect class="hit" x="${s > 0 ? 0 : -112}" y="${Math.min(0, dy) - (i === 1 ? 27 : 12)}" width="112" height="${i === 1 ? 54 : 48}"/>
        <path class="boom" d="M0 0L${X} ${dy}"/><path class="flow" d="M${X} ${dy}L0 0"/>
        <g class="fan" style="--x:${X}px;--y:${dy}px;--fx:${-s * 5}px">${CELLS.map(c => `<path d="${hex(c)}"/>`).join('')}</g></g>`; };
    el.innerHTML = `<svg viewBox="10 6 280 218"><g class="ship" role="button" tabindex="0"><title></title><rect class="hit" x="126" y="8" width="48" height="182"/>${SHIP}</g>${NAMES.map((_, k) => array(k)).join('')}</svg>
      <button class="alt" id="sol-all"></button>`;
    this.arr = [...el.querySelectorAll('.arr')]; this.ship = el.querySelector('.ship'); this.btn = el.querySelector('#sol-all');
    this.state = [];
    const press = (e, f) => { e.onclick = f; e.onkeydown = ev => { if (ev.code === 'Enter' || ev.code === 'Space') { ev.preventDefault(); ev.stopPropagation(); f(); } }; };
    this.arr.forEach((g, k) => press(g, () => { set(k, !this.state[k]); g.blur(); }));
    const every = () => { all(!this.state.every(Boolean)); this.ship.blur(); this.btn.blur(); };
    press(this.ship, every); this.btn.onclick = every;
  }
  // arrays: { on, out 0..1, exposure 0..1 }, lit: sunlight on the ship, watts: text per array.
  update(arrays, lit, watts) {
    this.state = arrays.map(a => a.on);
    arrays.forEach((a, k) => { const g = this.arr[k], n = lit ? Math.round(CELLS.length * a.exposure) : 0;
      g.style.setProperty('--o', a.out.toFixed(3)); g.classList.toggle('on', a.on); g.classList.toggle('live', n > 0 && a.out > .5);
      if (g.dataset.n !== String(n)) { g.dataset.n = n; g.querySelectorAll('.fan path').forEach((c, i) => c.classList.toggle('lit', i < n)); }
      const t = `${NAMES[k]} · ${a.on ? 'deployed · ' + watts[k] : 'folded'}`; if (g.dataset.t !== t) { g.dataset.t = t; g.setAttribute('aria-label', t); g.setAttribute('aria-pressed', a.on); g.querySelector('title').textContent = t; } });
    const allOn = this.state.every(Boolean), t = allOn ? 'Fold all arrays' : 'Deploy all arrays';
    if (this.btn.title !== t) { this.btn.title = t; this.btn.setAttribute('aria-label', t); this.btn.innerHTML = icon(allOn ? 'fold' : 'open'); this.ship.setAttribute('aria-label', t); this.ship.querySelector('title').textContent = t; }
  }
}
