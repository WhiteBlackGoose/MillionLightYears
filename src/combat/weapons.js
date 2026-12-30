// Everything one can fight with, in one table. The order of power is
// missile > turret > rover > what one carries, by the shot and by the second.
// dmg: per hit; every: seconds between shots; speed: m/s; range: m;
// col: the light of the bolt; w, len: its core's width and length (m).
export const WEAPONS = {
  missile: { dmg: 1300, every: .35, blast: 450, blastGround: 60 },
  turret: { dmg: 48, every: .2, speed: 5200, range: 12000, col: [1.1, 5.2, 11], w: .62, len: 74, heavy: true },
  nose: { dmg: 11, every: 1 / 9, speed: 4500, range: 9000, col: [1.2, 6, 10], w: .42, len: 44 }, // the pilot's own fixed guns
  rover: { dmg: 44, every: .48 },
  pistol: { dmg: 13, every: .24, speed: 1900, range: 1400, col: [2, 10, 6], w: .06, len: 40 }, // precise and quick
  // The hand laser: the weakest by the second, but it never stops: a bite every tenth, 10 s until it is hot, then 1 s of rest.
  laser: { dmg: 3, every: .1, range: 260, col: [11, .9, 3.4], w: .022, hot: 10, rest: 1 },
  // The rover's: the same, with more behind it and further.
  roverlaser: { dmg: 4.5, every: .1, range: 500, col: [11, 2.2, 1.2], w: .036, hot: 10, rest: 1 },
  // The burst laser: there at once, over kilometres; one flash, then a long wait. It has the scope.
  pulse: { dmg: 60, every: 3.2, range: 3000, col: [5, 1.6, 13], w: .05 },
  // What our own drones carry: a needle gun; an autocannon and rockets; and themselves.
  needle: { dmg: 6, every: .09, speed: 1500, range: 900, col: [9, 9, 4], w: .05, len: 16 },
  lance: { dmg: 24, every: .2, speed: 1700, range: 1500, col: [3, 8, 11], w: .1, len: 22 },
  rocket: { dmg: 190, every: 1.5, speed: 340, range: 1800, col: [12, 5, 1.2], w: .24, len: 6, heavy: true },
  ramsmall: { dmg: 120 }, ramlarge: { dmg: 420 },
  blast: { dmg: 34, every: 1.15 }, // a plasma charge like the rover's, thrown by hand
};
// What bursts also hurts whoever is near it (radius in m), and cracks armour:
// a walker is made to be fought with it.
export const BURST = { blast: 9, rover: 12, rocket: 13, ramsmall: 8, ramlarge: 16, armour: { brute: 3, crab: 4.6, turret: 1.8, nest: 1.8, forge: 1 } };
// Of light weapons only a part gets through a walker's plates.
export const PLATES = { crab: { pistol: .35, laser: .5, pulse: .8, nose: .8 }, nest: { pistol: .3, laser: .35, pulse: .9 }, forge: { pistol: .1, laser: .1, pulse: .3, nose: .35 } };
export const through = (kind, weapon) => PLATES[kind]?.[weapon] ?? 1;
export const burstDamage = (dmg, d, R) => d >= R ? 0 : dmg * .85 * (1 - d / R) ** .7;
export const perSecond = k => WEAPONS[k].dmg / WEAPONS[k].every;
export const POWER = ['missile', 'turret', 'rover', 'blast', 'pistol', 'laser'];
