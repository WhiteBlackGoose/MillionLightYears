// Everything one can own, make, mend with or buy. Data only: the rules are in rules.js.
// raw: what the worlds give. v: worth in marks. c: its colour in the ground and in the lists.
// Without a prototype: a name that came over the net can only find what is really listed.
export const list = o => Object.assign(Object.create(null), o);
export const GOODS = list({
  iron: { name: 'Iron', raw: 1, v: 2, c: '#b4714e' }, silicon: { name: 'Silicon', raw: 1, v: 2, c: '#9fb4c8' }, carbon: { name: 'Carbon', raw: 1, v: 3, c: '#4b4e57' }, ice: { name: 'Ice', raw: 1, v: 1, c: '#bfe9ff' },
  copper: { name: 'Copper', raw: 1, v: 4, c: '#d98a45' }, titanium: { name: 'Titanium', raw: 1, v: 7, c: '#d6dde6' }, sulfur: { name: 'Sulfur', raw: 1, v: 3, c: '#e6cf4a' }, uranium: { name: 'Uranium', raw: 1, v: 16, c: '#8fe35a' },
  biomass: { name: 'Biomass', raw: 1, v: 2, c: '#6fae5a' }, helium: { name: 'Helium-3', raw: 1, v: 14, c: '#ffd7f0' }, lumen: { name: 'Lumen', raw: 1, v: 40, c: '#7df5ff' }, antimatter: { name: 'Antimatter', raw: 1, v: 120, c: '#c58bff' },
  plate: { name: 'Steel plate', v: 6, c: '#aeb8c4' }, glass: { name: 'Glass', v: 6, c: '#c9f1ff' }, wire: { name: 'Copper wire', v: 6, c: '#e8a05c' }, circuit: { name: 'Circuit', v: 14, c: '#62d9a3' }, alloy: { name: 'Titanium alloy', v: 24, c: '#e9eef5' },
  fibre: { name: 'Fibre', v: 7, c: '#d9c9a4' }, cell: { name: 'Power cell', v: 45, c: '#a8f25e' }, lens: { name: 'Lumen lens', v: 110, c: '#9ffcff' },
});
// What stays with one for good: tools and weapons. arm: its place in the hand (sidearm.js).
export const GEAR = list({
  pistol: { name: 'Pistol', arm: 1 }, blast: { name: 'Blast gun', arm: 2 }, laser: { name: 'Cutting laser', arm: 3, note: 'Cuts ore out of the ground' }, pulse: { name: 'Burst laser', arm: 4 },
  pack2: { name: 'Large pack', note: 'Carries twice as much' }, deepscan: { name: 'Ore scanner', note: 'Shows deposits from far away' }, tap: { name: 'Bugs', note: 'To plant at Choir outposts, unseen' },
});
// at: 'any' in the field, from the pack; 'ship' aboard, from the hold.
export const RECIPES = list({
  laser: { gear: 1, at: 'any', of: { iron: 4, copper: 2, silicon: 2 } },
  plate: { n: 1, at: 'any', of: { iron: 2 } }, glass: { n: 1, at: 'any', of: { silicon: 2 } }, wire: { n: 2, at: 'any', of: { copper: 1 } },
  fibre: { n: 2, at: 'ship', of: { biomass: 2 } }, circuit: { n: 1, at: 'ship', of: { silicon: 2, wire: 2 } }, alloy: { n: 1, at: 'ship', of: { titanium: 2, carbon: 1 } }, cell: { n: 1, at: 'ship', of: { uranium: 1, plate: 1, wire: 1 } }, lens: { n: 1, at: 'ship', of: { lumen: 2, glass: 1 } },
  blast: { gear: 1, at: 'ship', of: { plate: 6, circuit: 2, sulfur: 4 } }, pulse: { gear: 1, at: 'ship', of: { alloy: 3, circuit: 4, glass: 2 }, after: 'fire' },
  pack2: { gear: 1, at: 'ship', of: { fibre: 4, plate: 2 } }, deepscan: { gear: 1, at: 'ship', of: { circuit: 2, glass: 2 } }, tap: { gear: 1, at: 'ship', of: { circuit: 3, wire: 2 }, after: 'fire' },
});
// Parts of the ship that are broken when the story begins, and what mends them.
export const SYSTEMS = list({
  rover: { name: 'Rover bay', room: 'dock', of: { plate: 4, wire: 4 } },
  bays: { name: 'Drone bays', room: 'defence', of: { plate: 5, circuit: 2 } },
  drive: { name: 'Main drive', room: 'core', of: { alloy: 4, circuit: 3, cell: 1 } },
});
// What the Choir leaves behind: from a craft, to whoever brought it down; from an outpost, into the hold.
export const LOOT = { kill: { plate: 1, wire: 1 }, post: { uranium: 3, titanium: 8, circuit: 3, sulfur: 4, helium: 2, antimatter: 1 }, killPay: 10 };
// Tamsin's shop: what one pays for a thing, and what one gets.
export const PRICE = { sell: .5, buy: 2, gear: { blast: 260, pulse: 620, pack2: 180, deepscan: 220 } };
export const TRADED = ['iron', 'silicon', 'carbon', 'copper', 'titanium', 'sulfur', 'uranium', 'biomass', 'plate', 'glass', 'wire', 'circuit', 'alloy', 'fibre', 'cell'];
export const PACK = 40, HOLD = 2000;
