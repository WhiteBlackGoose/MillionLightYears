// What the suit has left and what the place does to it. Pure numbers: the
// display is suit-hud.js. Air for five minutes, on the rover for thirty more.
import { stepFood } from './food.js';
export const O2_TIME = 300, ROVER_O2 = 1800, POWER_TIME = 1500;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const newSuit = (old = {}) => { const ok = v => Number.isFinite(v) ? clamp(v) : 1; return { o2: ok(old.o2), power: ok(old.power), rover: ok(old.rover), food: ok(old.food), kit: ok(old.kit), gen: ok(old.gen), ration: ok(old.ration), air: 0, heal: 0, hurt: 99, load: 1, charging: false, fails: 0 }; };

// Volume shares by kind of world, for what AIR (data.js) says in words.
const N2 = 'N₂', O2 = 'O₂', CO2 = 'CO₂', CH4 = 'CH₄', H2O = 'H₂O', SO2 = 'SO₂';
export const GASES = {
  terran: { [N2]: .77, [O2]: .21, Ar: .01, [H2O]: .01 }, ocean: { [N2]: .72, [O2]: .23, [H2O]: .05 }, desert: { [CO2]: .81, [N2]: .16, Ar: .03 }, mesa: { [N2]: .74, [CO2]: .24, Ar: .02 },
  ice: { [N2]: .93, [CH4]: .06, H2: .01 }, lava: { [SO2]: .62, [CO2]: .33, [N2]: .05 }, toxic: { [CO2]: .91, 'H₂SO₄': .06, [N2]: .03 }, exotic: { Ne: .68, [CH4]: .27, '?': .05 },
  crystal: { Ar: .88, SiO: .12 }, fungal: { [N2]: .69, [CO2]: .25, '?': .06 }, salt: { [N2]: .86, 'Cl₂': .14 }, carbon: { CO: .82, C: .11, [CO2]: .07 }, metal: { Fe: .9, [O2]: .1 },
  painted: { [N2]: .71, [CO2]: .27, Ar: .02 }, glow: { [N2]: .74, [O2]: .22, Xe: .04 }, sulfur: { [SO2]: .96, S: .04 },
};
const MOL = { [N2]: 28, [O2]: 32, [CO2]: 44, [CH4]: 16, [H2O]: 18, [SO2]: 64, Ar: 40, Ne: 20, H2: 2, SiO: 44, 'H₂SO₄': 98, 'Cl₂': 71, CO: 28, C: 12, Fe: 56, Xe: 131, S: 32, '?': 60 };
const WET = { rain: .96, storm: .98, snow: .8, blizzard: .85, mist: 1, acid: .9, dust: .04, ash: .1, diamond: .3 }, WINDY = { storm: 19, blizzard: 27, dust: 24, ash: 9, rain: 7, snow: 5, acid: 8, mist: 1.5, diamond: 3 };

// b: { type, atm }, press in atm, temp in °C, seed; wx: { k, f }; t: seconds.
export function surroundings({ type, press, temp, seed = 0, sea = false, wx = { k: 'clear', f: 0 }, sun = 0, t = 0 }) {
  const gases = press > 1e-4 ? GASES[type] || null : null, f = clamp(wx.f || 0);
  let mol = 0; for (const k in gases || {}) mol += MOL[k] * gases[k];
  const density = gases ? press * 101325 * mol / 1000 / (8.314 * Math.max(30, temp + 273.15)) : 0;
  const base = gases?.[H2O] || sea ? (sea ? .55 : .35) : .03, humidity = gases ? clamp(base + ((WET[wx.k] ?? base) - base) * f) : 0;
  const calm = 2 + Math.abs(seed % 7) * .6, wind = gases ? (calm + ((WINDY[wx.k] ?? calm) - calm) * f) * (1 + .22 * Math.sin(t * .31) + .1 * Math.sin(t * 1.13)) : 0;
  const from = (seed % 628) / 100 + .25 * Math.sin(t * .05); // blowing towards, radians from north
  const breathable = (gases?.[O2] || 0) > .15 && press > .5 && press < 3 && temp > -50 && temp < 55;
  return { gases, density, humidity, wind, windTo: from, breathable, radiation: clamp((press < .02 ? .55 : .3 * Math.exp(-press * 3)) * (.35 + .65 * clamp(sun)) + (type === 'lava' ? .08 : 0)), temp, press };
}

// How many times faster than in comfort the batteries empty.
export function powerLoad({ temp = 21, radiation = 0, lamp = false }) {
  const off = Math.max(0, Math.abs(temp - 21) - 20);
  return 1 + Math.min(4, off / 45) + 2.5 * radiation + (lamp ? .4 : 0);
}

// where: { aboard, rover, breathable, temp, radiation, lamp }. Returns what
// happens to the health in this step (negative: hurt).
export function stepSuit(s, dt, where, hp) {
  const { aboard, rover, breathable } = where; s.hurt += dt; s.charging = aboard || (rover && s.rover > 0);
  s.load = aboard ? 0 : powerLoad(where);
  if (aboard) { s.o2 = Math.min(1, s.o2 + dt / 12); s.power = Math.min(1, s.power + dt / 25); s.rover = 1; }
  else {
    if (rover && s.rover > 0) { const fill = Math.min(1 - s.o2, dt / 20); s.o2 += fill; s.rover = Math.max(0, s.rover - (breathable ? 0 : dt / ROVER_O2) - fill * O2_TIME / ROVER_O2); }
    else if (breathable) s.o2 = Math.min(1, s.o2 + dt / 60); // filtered from outside
    else s.o2 = Math.max(0, s.o2 - dt / O2_TIME);
    s.power = rover ? Math.min(1, s.power + dt / 40) : Math.max(0, s.power - dt * s.load / POWER_TIME);
  }
  for (const k in BELT) s[k] = Math.min(1, s[k] + dt / BELT[k].refill * (aboard ? 3 : 1));
  if (s.air > 0) { const a = Math.min(s.air, dt * BELT.gen.gives / BELT.gen.takes); s.air -= a; s.o2 = Math.min(1, s.o2 + a); }
  let d = 0;
  if (s.o2 <= 0) d -= 6 * dt;
  if (s.power <= 0 && !aboard && s.load > 1.6) d -= (s.load - 1) * .9 * dt; // no heating, no cooling, no shield
  if (d < 0) s.hurt = 0;
  else if (hp < 100) { if (s.heal > 0) { const h = Math.min(s.heal, 22 * dt); s.heal -= h; d += h; } if (s.hurt > 6 && s.food > 0 && !where.fight) d += .7 * dt; }
  return d + stepFood(s, dt, hp + d);
}
// The first-aid kit: a good part of the health within seconds, then the kit
// needs a while to refill.
export const KIT = { heal: 65, refill: 150 };
export function useKit(s, kit, now, hp) { if (hp > 99 || s.heal > 0 || (kit.ready ?? -1) > now) return false; s.heal = KIT.heal; kit.ready = now + KIT.refill; return true; }
// On the belt: a small aid kit, an oxygen generator and something to eat. Each works once, then
// has to fill up again (three times as fast aboard). Returns 'ok', 'full'
// (not needed now) or 'wait'.
export const BELT = { kit: { heal: 50, refill: 90 }, gen: { gives: .6, takes: 6, refill: 120 }, ration: { fill: .5, refill: 240 } };
export function useBelt(s, k, hp) { if (k === 'ration' ? s.food > .9 : k === 'kit' ? hp > 99 || s.heal > 1 : s.o2 > .97 || s.air > 0) return 'full'; if (s[k] < 1) return 'wait'; s[k] = 0; if (k === 'kit') s.heal = Math.max(s.heal, BELT.kit.heal); else if (k === 'ration') s.food = Math.min(1, s.food + BELT.ration.fill); else s.air = BELT.gen.gives; return 'ok'; }
export const clock = f => { const t = Math.max(0, Math.round(f)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
