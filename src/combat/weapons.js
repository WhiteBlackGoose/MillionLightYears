// Everything one can fight with, in one table. The order of power is
// missile > turret > rover > personal, by the shot and by the second.
// dmg: per hit; every: seconds between shots; speed: m/s; range: m;
// col: the light of the bolt; w, len: its core's width and length (m).
export const WEAPONS = {
  missile: { dmg: 1300, every: .35, blast: 450, blastGround: 60 },
  turret: { dmg: 48, every: .2, speed: 5200, range: 12000, col: [1.1, 5.2, 11], w: .62, len: 74, heavy: true },
  nose: { dmg: 11, every: 1 / 9, speed: 4500, range: 9000, col: [1.2, 6, 10], w: .42, len: 44 }, // the pilot's own fixed guns
  rover: { dmg: 44, every: .48 },
  personal: { dmg: 10, every: .2, speed: 620, range: 520, col: [2, 10, 6], w: .05, len: 3.4 },
};
export const perSecond = k => WEAPONS[k].dmg / WEAPONS[k].every;
export const POWER = ['missile', 'turret', 'rover', 'personal'];
