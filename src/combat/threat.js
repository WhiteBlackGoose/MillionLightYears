// How dangerous a world is: 0 peaceful .. 4 deadly. From the seed and the
// world's own name, so that it is the same at every visit and for everybody.
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// every: time between attacks; more: craft or drones on top; dmg: how hard
// they hit; nests: how many ground turrets; raids: attackers come at all.
export const THREAT = [
  { raids: false, every: 1, more: 0, dmg: 1, nests: 0 },
  { raids: true, every: 1.9, more: 0, dmg: .7, nests: .5 },
  { raids: true, every: 1, more: 0, dmg: 1, nests: 1 },
  { raids: true, every: .6, more: 1, dmg: 1.25, nests: 1.7 },
  { raids: true, every: .36, more: 2, dmg: 1.6, nests: 2.6 },
];
const UP_TO = [.24, .5, .74, .91, 1]; // a quarter of all worlds is peaceful
export const OPEN_SPACE = 2;          // away from any world
export function threatOf(seed, name) { const x = hash(`${seed}/${name}/threat`); return UP_TO.findIndex(u => x < u); }
export const threatIcon = level => `<span class="threat t${level}" role="img" aria-label="Threat ${level} of 4" title="Threat ${level} of 4"><svg viewBox="0 0 34 12" aria-hidden="true">${[0, 1, 2, 3].map(i => `<path class="${i < level ? 'on' : ''}" d="M${i * 8.500 + 1} 11l3.300-10 3.300 10-3.300-2.600z"/>`).join('')}</svg></span>`;
