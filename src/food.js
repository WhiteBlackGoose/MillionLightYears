// Hunger, and what there is to eat and drink aboard. Pure numbers: a full
// stomach lasts 90 minutes; an empty one stops healing and wears one down,
// but never to death.
export const FOOD_TIME = 5400, HUNGRY = .2, WEAK = 35;
// fill: how much of the stomach; gone: s until the kitchen puts out a new one;
// empty: s until a cup or a bottle is full again.
export const EDIBLE = { fruit: { fill: .3, gone: 240 }, meal: { fill: .65, gone: 420 }, cup: { fill: .12, empty: 90 }, bottle: { fill: .1, empty: 90 } };
export const GARDENS = new Set(['garden', 'hydro']), PICK = { fill: .22, wait: 45 };
export function stepFood(s, dt, hp) { s.food = Math.max(0, s.food - dt / FOOD_TIME); return s.food <= 0 && hp > WEAK ? -.25 * dt : 0; }
// thing: its userData; now in s. Returns 'eaten' (it is gone), 'drunk' (it stays) or null.
export function consume(s, thing, now) {
  const e = EDIBLE[thing?.what]; if (!e || (thing.ready ?? -1) > now) return null;
  s.food = Math.min(1, s.food + e.fill); if (e.empty) { thing.ready = now + e.empty; return 'drunk'; } return 'eaten';
}
