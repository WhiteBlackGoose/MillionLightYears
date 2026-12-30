// The rules of owning things: stores, crafting, mending, buying. No graphics, no network.
import { GOODS, GEAR, RECIPES, PACK, list } from './goods.js';
const int = n => Number.isInteger(n) && n > 0 && n <= 1e6;
export const MODES = list({ story: { name: 'Story' }, sandbox: { name: 'Sandbox', free: true }, versus: { name: 'Versus', pvp: true }, free: { name: 'Free flight', free: true } });
// { iron: 3 } and nothing else, whatever came in.
export function cleanGoods(o) { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(GOODS)) if (int(o[k])) r[k] = o[k]; return r; }
export const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
export const has = (o, need, times = 1) => Object.entries(need).every(([k, n]) => (o[k] || 0) >= n * times);
// Moves at most n of k into o; gives back how many found room.
export function put(o, k, n, most = Infinity) { if (!GOODS[k] || !(n > 0)) return 0; const m = Math.max(0, Math.min(n, most - sum(o))); if (m) o[k] = (o[k] || 0) + m; return m; }
export function take(o, need, times = 1) { if (!has(o, need, times)) return false; for (const [k, n] of Object.entries(need)) if (!(o[k] -= n * times)) delete o[k]; return true; }
export const room = gear => gear.pack2 ? PACK * 2 : PACK;
export const worth = o => Object.entries(o).reduce((a, [k, n]) => a + GOODS[k].v * n, 0);
// Why something cannot be made now, or null. where: { ship, free }.
export function whyNot(id, { pack, hold, gear, done = {}, ship, free }) {
  const r = RECIPES[id]; if (!r) return 'unknown'; if (r.gear && gear[id]) return 'owned'; if (free) return null; if (r.after && !done[r.after]) return 'locked'; if (r.at === 'ship' && !ship) return 'ship';
  return has(ship ? hold : pack, r.of) ? null : 'goods';
}
export { GOODS, GEAR, RECIPES };
