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
  blast: { dmg: 34, every: 1.15 }, // a plasma charge like the rover's, thrown by hand
};
export const perSecond = k => WEAPONS[k].dmg / WEAPONS[k].every;
export const POWER = ['missile', 'turret', 'rover', 'blast', 'pistol'];
