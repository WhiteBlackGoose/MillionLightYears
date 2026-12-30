// What a fighting station is made of. One part fills one cell (W x H x W metres); +z faces the enemy.
// hp: what it stands. rig: rigidity, taken off every single hit, so many small hits do little to a stiff part
// (but never less than a seventh gets through). use / give: power. room: one can walk in it.
// PW, PH: from the middle of one part to the next; tubes fill what is between them.
export const W = 7, H = 4.6, PW = 10, PH = 6.4, GAP = 230, LIMIT = { x: 4, y: 2, z: 3 }, MOST = 60;
export const BUDGETS = { small: 900, medium: 1400, large: 2000 }, BUILD = 180, SUDDEN = 420, WEAK = 1.5;
export const PARTS = {
  core: { name: 'Core', cost: 0, hp: 1300, rig: 5, give: 6, room: true, note: 'Lose it and you lose' },
  hall: { name: 'Hall', cost: 15, hp: 170, rig: 2, room: true, note: 'Joins the rooms' },
  armor: { name: 'Armour', cost: 30, hp: 640, rig: 9, note: 'Takes the hits for what is behind it' },
  reactor: { name: 'Reactor', cost: 80, hp: 230, rig: 2, give: 9, room: true, blast: 90, note: 'Much power, blows up when lost' },
  solar: { name: 'Solar panels', cost: 30, hp: 90, rig: 0, give: 3, note: 'Cheap power, breaks easily' },
  shield: { name: 'Shield', cost: 100, hp: 190, rig: 2, use: 3, room: true, cap: 600, regen: 28, note: 'Stops all shots until it is down. Drones fly through' },
  pulse: { name: 'Pulse gun', cost: 75, hp: 220, rig: 3, use: 2, room: true, gun: 'pulse', note: 'Fast. Strong against shields, weak against armour' },
  rail: { name: 'Railgun', cost: 115, hp: 240, rig: 3, use: 3, room: true, gun: 'rail', note: 'One heavy hit, right through into the next part. For a steady hand' },
  missile: { name: 'Missiles', cost: 105, hp: 210, rig: 2, use: 1, room: true, gun: 'missile', note: 'Hits a whole area and sets it on fire. Flak can stop them' },
  flak: { name: 'Flak', cost: 55, hp: 200, rig: 3, use: 1, room: true, gun: 'flak', note: 'Shoots down drones and missiles' },
  bay: { name: 'Drone bay', cost: 100, hp: 230, rig: 2, use: 2, room: true, drones: 3, note: 'Three drones, and new ones for lost ones' },
  mender: { name: 'Repair bay', cost: 75, hp: 180, rig: 2, use: 1, room: true, mend: 5, note: 'Robots repair and put out fires, and wounds heal faster' },
};
// speed m/s, dmg per hit, cool s between shots when somebody sits at it, shield: how strong against shields, fire: chance.
export const GUNS = {
  pulse: { speed: 420, dmg: 8.5, cool: .2, shield: 1.35, fire: .012, spread: .011 },
  rail: { speed: 900, dmg: 120, cool: 4.4, shield: .6, fire: .12, spread: .004, through: .5 },
  missile: { speed: 62, dmg: 50, cool: 7, shield: .8, fire: .5, spread: .1, salvo: 2, area: 9, hp: 22 },
  flak: { speed: 300, dmg: 5, cool: .13, shield: .3, fire: 0, spread: .02, near: 5, range: 135 },
  bolt: { speed: 260, dmg: 7.5, cool: .24, shield: 1, fire: .01, spread: .02 },
};
export const ALONE = .55; // how fast a gun is that nobody sits at
export const PLATE = [{ hp: 1, rig: 0, cost: 0 }, { hp: 1.45, rig: 2, cost: .35 }, { hp: 1.95, rig: 4, cost: .8 }]; // plating: hp x, rigidity +, cost x
export const costOf = (t, pl = 0) => Math.round((PARTS[t].cost + (pl ? Math.max(PARTS[t].cost, 40) * PLATE[pl].cost : 0)) / 5) * 5;
export const isPart = t => typeof t === 'string' && Object.hasOwn(PARTS, t);
