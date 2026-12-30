// Pictures of the goods, parts and tools: one sheet (studio/goods.mjs draws it), eight across.
export const ORDER = ['iron', 'silicon', 'carbon', 'ice', 'copper', 'titanium', 'sulfur', 'uranium', 'biomass', 'helium', 'lumen', 'antimatter', 'plate', 'glass', 'wire', 'circuit', 'alloy', 'fibre', 'cell', 'lens', 'pistol', 'blast', 'laser', 'pulse', 'pack2', 'deepscan', 'tap', 'rover', 'bays', 'drive'];
export const COLS = 8, ROWS = Math.ceil(ORDER.length / COLS);
const at = new Map(ORDER.map((k, i) => [k, `${(i % COLS) / (COLS - 1) * 100}% ${(i / COLS | 0) / (ROWS - 1) * 100}%`]));
export const picture = k => at.has(k) ? `<span class="ico mat" style="background-position:${at.get(k)}" aria-hidden="true"></span>` : '';
