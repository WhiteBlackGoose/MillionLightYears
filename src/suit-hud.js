// The visor: what the suit has left, and the place around it. Light drawn on
// glass: rings and signs, only the few numbers that matter.
import { O2_TIME, ROVER_O2, clock } from './suit.js';
import { flat, shipPath } from './station/aboard.js';
import { middle } from './combat/sections.js';
const NS = Math.PI / 180, r1 = v => Math.round(v * 10) / 10;
const pt = (cx, cy, r, deg) => [r1(cx + r * Math.sin(deg * NS)), r1(cy - r * Math.cos(deg * NS))];
const arc = (cx, cy, r, a, b) => { const p = pt(cx, cy, r, a), q = pt(cx, cy, r, b); return `M${p}A${r} ${r} 0 ${Math.abs(b - a) > 180 ? 1 : 0} ${b > a ? 1 : 0} ${q}`; };
const SIGN = {
  heart: 'M12 20C5 15 3 11.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500c0 3-2 6.500-9 11.500zM5.500 12H9l1.500-3 2.500 6 1.500-3h4',
  air: 'M8.500 6.500a5 5 0 1 0 0 11 5 5 0 0 0 0-11zM17.500 4.500a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200zM18 14.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z',
  bolt: 'M13.500 2L5 13.500h5.500L9.500 22 19 9.500h-6z',
  food: 'M12 8.500c-2-2.800-8.500-2.600-8.500 4C3.500 17 7.500 21 9.700 21c1 0 1.300-.6 2.300-.6s1.300.6 2.300.6c2.200 0 6.200-4 6.200-8.500 0-6.600-6.500-6.800-8.500-4zM12 8c0-2.500 1-4.500 3.200-5.500',
  jet: 'M8 3h8v8l2 4H6l2-4zM9 18l-1 4M12 18v4M15 18l1 4',
  drop: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM9 14.500a3 3 0 0 0 3 3',
  weight: 'M12 3v13M7 11.500l5 5 5-5M4 21h16',
  press: 'M12 3v5M9.500 6L12 8.500 14.500 6M12 21v-5M9.500 18l2.500-2.500 2.500 2.500M3 12h5M6 9.500L8.500 12 6 14.500M21 12h-5M18 9.500L15.500 12l2.500 2.500',
  dense: 'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01M9 9h.01M15 9h.01M9 15h.01M15 15h.01',
  ray: 'M12 10.200a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600zM8.500 12H3.500a8.500 8.500 0 0 1 4.200-7.300l2.500 4.200A3.500 3.500 0 0 0 8.500 12zM15.500 12h5a8.500 8.500 0 0 0-4.200-7.300l-2.500 4.200a3.500 3.500 0 0 1 1.700 3.100zM10.200 15l-2.500 4.300a8.500 8.500 0 0 0 8.600 0L13.800 15a3.500 3.500 0 0 1-3.600 0z',
  lungs: 'M12 3v9M12 9c-2 0-3 1.500-3 3M12 9c2 0 3 1.500 3 3M9 12V8.500C9 7 8 6.500 7 7.500 4.500 10 3 14 3 18c0 2 1 2.600 3 2s3-1.500 3-3.500zM15 12V8.500c0-1.500 1-2 2-1 2.500 2.500 4 6.500 4 10.500 0 2-1 2.600-3 2s-3-1.500-3-3.500z',
  mask: 'M4 11a8 8 0 0 1 16 0v3a8 8 0 0 1-16 0zM6.500 10.500h11v2a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4zM9 20l-1 2M15 20l1 2',
};
SIGN.orbit = 'M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM3 17c4 1 15-5 18-11';
const sign = (k, x, y, s, extra = '') => `<path class="s ${extra}" transform="translate(${r1(x - s / 2)} ${r1(y - s / 2)}) scale(${r1(s / 24 * 100) / 100})" d="${SIGN[k]}"/>`;
const GAS = { 'N₂': '#5b8cff', 'O₂': '#6cf3e4', 'CO₂': '#ffb35c', 'CH₄': '#c08bff', 'H₂O': '#4fc3ff', 'SO₂': '#ffe45c', Ar: '#a9b7d8', '?': '#ff6bd0', 'Cl₂': '#b6ff6b', CO: '#ff8a6b', 'H₂SO₄': '#e8ff6b', Fe: '#ff7a4a', C: '#8a8f9a', Ne: '#ff6f8f', Xe: '#9fd0ff', SiO: '#d8c8ff', S: '#ffd23c', H2: '#dfe8ff' };
const FIGURE = 'M0-34c7 0 11 5 11 12v5c0 6-5 10-11 10s-11-4-11-10v-5c0-7 4-12 11-12zM-7-23c0-3 14-3 14 0v3c0 4-3 6-7 6s-7-2-7-6zM-12-4h24l6 7 4 22-6 2-4-14 1 25 1 12h-11l-3-22-3 22h-11l1-12 1-25-4 14-6-2 4-22zM-6 5h12v8h-12z';

// The rings: health outside, then air, power, jets.
const RINGS = [['hp', 105, 9], ['o2', 92, 9], ['pw', 79, 9], ['fd', 67, 8], ['jet', 58, 4]];
function vitals() {
  const at = [120, 118], [cx, cy] = at;
  return `<svg class="vit" viewBox="0 0 240 236"><path class="frame" d="${arc(cx, cy, 113, -128, -52)}M${pt(cx, cy, 113, 52)}${arc(cx, cy, 113, 52, 128)}M${pt(cx, cy, 109, -90)}L${pt(cx, cy, 119, -90)}M${pt(cx, cy, 109, 90)}L${pt(cx, cy, 119, 90)}"/>
    ${RINGS.map(([k, r, w]) => `<g class="ring ${k}"><path class="bed" stroke-width="${w}" d="${arc(cx, cy, r, -138, 138)}"/><path class="val" stroke-width="${w}" pathLength="100" stroke-dasharray="0 200" d="${arc(cx, cy, r, -138, 138)}"/></g>`).join('')}
    <g class="fig" transform="translate(${cx} ${cy - 13}) scale(.92)"><path class="bed" d="${FIGURE}"/><clipPath id="figfill"><rect x="-30" y="-40" width="60" height="98"/></clipPath><path class="body" clip-path="url(#figfill)" d="${FIGURE}"/></g>
    <text class="big" x="${cx}" y="${cy + 74}"></text>
    <g class="keys">${[['heart', 'hp'], ['air', 'o2'], ['bolt', 'pw'], ['food', 'fd'], ['jet', 'jet']].map(([s, k], i) => `<g class="key ${k}">${sign(s, 56 + i * 32, 219, 17)}</g>`).join('')}</g>
    <path class="feed" d="M${cx - 9} 200l9-7 9 7M${cx - 9} 207l9-7 9 7"/></svg>`;
}
const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const mini = (k, s, x, y) => `<g class="mini ${k}"><circle class="bed" cx="${x}" cy="${y}" r="19"/><path class="val" pathLength="100" stroke-dasharray="0 200" d="${arc(x, y, 19, -150, 150)}"/>${sign(s, x, y, 17)}<text x="${x}" y="${y + 33}"></text></g>`;
function place() {
  return `<svg class="env" viewBox="0 0 330 236"><g class="therm"><path class="bed" d="M22 22v112"/><path class="hot" d="M22 134V78"/><path class="tick" d="M30 22h7M30 50h4M30 78h7M30 106h4M30 134h7"/><circle class="bulb" cx="22" cy="146" r="8.500"/><path class="ptr" d="M44 0l-9-5v10z"/><text x="50" y="4"></text></g>
    <g class="gas"><circle class="bed" cx="168" cy="84" r="50"/><g class="parts"></g><circle class="bed thin" cx="168" cy="84" r="36"/>${sign('lungs', 168, 84, 40, 'ok')}${sign('mask', 168, 84, 40, 'no')}<g class="names"></g></g>
    <g class="wind" transform="translate(288 66)"><circle class="bed" r="27"/><path class="tick" d="M0-31v7M0 31v-7M-31 0h7M31 0h-7"/><g class="arrow"><path d="M0-19l8 13H3v19h-6V-6h-5z"/></g><text x="0" y="47"></text></g>
    ${mini('hum', 'drop', 46, 188)}${mini('den', 'dense', 105, 188)}${mini('prs', 'press', 164, 188)}${mini('grv', 'weight', 223, 188)}${mini('rad', 'ray', 282, 188)}</svg>`;
}
const neat = v => v >= 100 ? Math.round(v) + '' : v >= 10 ? v.toFixed(1) : v.toFixed(2);
export class SuitHud {
  constructor(parent) { this.el = document.createElement('div'); this.el.id = 'visor'; this.el.setAttribute('aria-label', 'Suit'); this.el.innerHTML = `<div class="ways"></div><div class="hub"><svg class="down" viewBox="-52 -52 104 124" role="img" aria-label="Gravity"><circle class="ring0" r="46"/><path class="ring0" d="M-46 0h8M46 0h-8M0-46v8M0 46v-8"/><circle class="face" r="7"/><path class="needle"/><text y="68" x="-8"></text><g class="world">${sign('orbit', 34, 61, 16)}</g><g class="engine">${sign('jet', 34, 61, 16)}</g></svg>${place()}${vitals()}</div><svg class="ship" viewBox="-122 -152 244 212"><path class="hull" d="${shipPath()}"/><g class="hurt"></g><g class="crew"></g><g class="me"><circle class="halo" r="9"/><circle r="4.200"/></g></svg>`; parent.append(this.el); this.left = document.createElement('div'); this.left.id = 'shipmap'; this.left.append(this.el.querySelector('svg.ship')); parent.append(this.left); this.q = {}; this.last = {}; }
  at(s) { return this.q[s] ||= this.el.querySelector(s) || this.left.querySelector(s); }
  // Only what changed touches the page.
  set(s, k, v) { const id = s + k; if (this.last[id] === v) return; this.last[id] = v; const e = this.at(s); if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k[0] === '.') e.classList.toggle(k.slice(1), v); else e.setAttribute(k, v); }
  ring(s, f) { this.set(s + ' .val', 'stroke-dasharray', `${r1(100 * Math.max(0, Math.min(1, f)))} 200`); }
  // The ship in lines, as in the transit: oneself, the others, what is hurt.
  // map: { me, mates: [{ p, name }], hurt: [{ id, state }], foe } in ship metres.
  ship(map) {
    this.set('svg.ship', '.on', !!map); if (!map) return; const at = p => flat(p).map(v => Math.round(v * 2) / 2).join(' ');
    this.set('.me', 'transform', `translate(${at(map.me)})`); this.set('svg.ship', '.foe', !!map.foe);
    this.set('.hurt', 'html', map.hurt.map(h => `<circle class="${h.state === 'burning' ? 'fire' : 'bad'}" r="8" transform="translate(${at(middle(h.id))})"/>`).join(''));
    this.set('.crew', 'html', map.mates.map(m => { const [x] = flat(m.p), left = x > 40; return `<g transform="translate(${at(m.p)})"><circle r="4.200"/><text x="${left ? -9 : 9}" y="4" style="text-anchor:${left ? 'end' : 'start'}">${esc(m.name)}</text></g>`; }).join(''));
  }
  // d: { v: down as the eye sees it (x right, y up, -z ahead), by }: a needle
  // that shortens to a point when down is ahead or behind. Afloat: the decks' own down.
  down(d, g) {
    this.set('.down', '.on', !!d); if (!d) return; const l = Math.hypot(d.v.x, d.v.y), a = Math.round(Math.atan2(d.v.x, -d.v.y) / NS / 2) * 2, L = Math.round(10 + 33 * l), w = Math.round(5 + 5 * l), none = !(g > 0);
    this.set('.needle', 'transform', `rotate(${-a})`); this.set('.needle', 'd', `M0 ${L}L${-w} ${Math.round(L * .55)}H${-w / 2}V0H${w / 2}V${Math.round(L * .55)}H${w}z`); this.set('.face', 'r', String(Math.round(4 + 9 * (1 - l))));
    this.set('.down text', 'text', none ? '0 g' : g.toFixed(g < 1 ? 2 : 1) + ' g'); this.set('.down', '.none', none); this.set('.down', '.much', g > 1.3 && g <= 2.2); this.set('.down', '.harsh', g > 2.2);
    this.set('.world', 'visibility', !none && d.by?.world ? 'visible' : 'hidden'); this.set('.engine', 'visibility', !none && !d.by?.world && d.by?.engine ? 'visible' : 'hidden');
  }
  // o: { on, suit, hp, jet, rover, env (null aboard), wind (turned with the view), ways }
  draw(o) {
    if (this.on !== !!o.on) this.el.classList.toggle('on', this.on = !!o.on), this.left.classList.toggle('on', this.on); if (!o.on) return; const { suit: s, env } = o;
    this.ring('.ring.hp', o.hp / 100); this.ring('.ring.o2', s.o2); this.ring('.ring.pw', s.power); this.ring('.ring.fd', s.food ?? 1); this.ring('.ring.jet', o.jet ?? 1);
    for (const [k, bad] of [['hp', o.hp < 35], ['o2', s.o2 < .2], ['pw', s.power < .2], ['fd', s.food < .2], ['jet', o.locked]]) { this.set('.ring.' + k, '.low', !!bad); this.set('.key.' + k, '.low', !!bad); }
    this.set('.fig', '.low', o.hp < 35); this.set('#figfill rect', 'y', String(Math.round(58 - 98 * o.hp / 100)));
    const boost = o.rover && s.rover > 0; this.set('.big', 'text', clock(boost ? s.rover * ROVER_O2 + s.o2 * O2_TIME : s.o2 * O2_TIME)); this.set('.big', '.low', s.o2 < .2);
    this.set('.feed', '.on', s.charging && (s.o2 < .995 || s.power < .995) || boost); this.set('.vit', '.heal', s.heal > 0);
    this.ship(o.map); this.down(o.down, o.g); this.set('.hub', '.sat', !!o.seat); if (this.seat !== !!o.seat) this.el.classList.toggle('seat', this.seat = !!o.seat);
    this.set('.env', '.on', !!env); this.set('.ways', 'html', o.ways || '');
    if (!env) return;
    const y = 134 - 112 * Math.max(0, Math.min(1, (env.temp + 120) / 280)); this.set('.hot', 'd', `M22 134V${Math.round(y)}`); this.set('.therm .ptr', 'transform', `translate(0 ${Math.round(y)})`); this.set('.therm text', 'y', String(Math.round(y) + 5)); this.set('.therm text', 'text', Math.round(env.temp) + '°');
    this.set('.therm', 'class', 'therm ' + (env.temp > 55 ? 'heat' : env.temp < -30 ? 'cold' : ''));
    if (env.gases !== this.gases) { this.gases = env.gases; let a = 0, parts = '', names = ''; for (const [k, f] of Object.entries(env.gases || {})) { const b = a + f * 360, g = f > .03 ? 1.6 : 0; parts += `<path stroke="${GAS[k] || '#fff'}" d="${arc(168, 84, 50, a + g, Math.min(b - g, a + 359.500))}"/>`; if (f >= .04) { const [x, yy] = pt(168, 84, 68, (a + b) / 2); names += `<text fill="${GAS[k] || '#fff'}" x="${x}" y="${yy + 4}">${k}</text>`; } a = b; } this.set('.parts', 'html', parts); this.set('.names', 'html', names); }
    this.set('.gas', '.fine', env.breathable); this.set('.gas', '.void', !env.gases);
    this.set('.wind', '.void', env.wind < .05); this.set('.arrow', 'transform', `rotate(${Math.round((o.wind || 0) / NS / 3) * 3}) scale(${r1(.75 + Math.min(.5, env.wind / 40))})`); this.set('.wind text', 'text', env.wind < .05 ? '0' : env.wind.toFixed(env.wind < 10 ? 1 : 0) + ' m/s');
    const m = (k, f, text, bad) => { this.ring('.mini.' + k, f); this.set('.mini.' + k + ' text', 'text', text); this.set('.mini.' + k, '.low', !!bad); };
    m('hum', env.humidity, Math.round(env.humidity * 100) + '%'); m('den', env.density / 5, neat(env.density) + ' kg'); m('prs', env.press / 5, neat(env.press) + ' atm', env.press > 8); m('grv', o.g / 3, o.g.toFixed(2) + ' g', o.g > 2.2); m('rad', env.radiation, Math.round(env.radiation * 100) + '', env.radiation > .4);
  }
}
