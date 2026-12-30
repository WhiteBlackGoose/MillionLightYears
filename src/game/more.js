// The wider game as data and rules: engines, the crew one thaws, factions and their jobs, how much the Choir minds one,
// raids and battles. No graphics, no network; world.js calls it.
import { list, GOODS } from './goods.js';
// far: light years the autopilot goes to a star; Infinity: anywhere in the galaxy; fold: other galaxies too.
export const ENGINES = [
  { id: 'fusion', name: 'Fusion engine', far: 20, note: 'The nearest stars' },
  { id: 'photon', name: 'Photon engine', far: 600, of: { alloy: 8, lens: 1, circuit: 6, helium: 6 }, note: 'Stars up to 600 light years away' },
  { id: 'antimatter', name: 'Antimatter engine', far: Infinity, of: { alloy: 14, lens: 3, cell: 4, antimatter: 4 }, note: 'The whole galaxy' },
  { id: 'fold', name: 'Fold engine', far: Infinity, fold: true, of: { alloy: 20, lens: 5, cell: 6, antimatter: 7 }, note: 'Other galaxies' }];
export const reach = (n, ly, other) => { const e = ENGINES[n] || ENGINES[0]; return other ? !!e.fold : ly <= e.far; };
export const CREW = list({
  maro: { name: 'Maro', job: 'Engineer', c: '#ffb35a', note: 'Machines make goods half as fast again' },
  anneke: { name: 'Anneke', job: 'Doctor', c: '#9ff0c0', note: 'Thawing the others costs half' },
  tobin: { name: 'Tobin', job: 'Gunner', c: '#ff8f7a', note: 'Your station fights with 200 credits more' },
  lio: { name: 'Lio', job: 'Gardener', c: '#b8e86a', note: 'Biomass and fibre twice as fast' },
  yara: { name: 'Yara', job: 'Navigator', c: '#a9b8ff', note: 'Every engine reaches twice as far' },
  hessa: { name: 'Hessa', job: 'Trader', c: '#ffd27a', note: 'A quarter more for all you sell' } });
export const THAW = { biomass: 8, ice: 6, cell: 1 };
export const FOLK = list({ tether: { name: 'Tetherfolk', voice: 'tamsin', c: '#ffd27a' }, office: { name: 'Quiet Office', voice: 'sable', c: '#b9a7ff' }, unsung: { name: 'Unsung', voice: 'ilen', c: '#ff9a6a' } });
// Jobs without end. n and pay grow a little with how many one has done. on: the happening that counts.
export const JOBS = list({
  bring: { who: 'tether', text: 'Bring goods' }, hunt: { who: 'unsung', text: 'Bring down Choir drones', on: 'kill', n: [4, 9], pay: 22 }, raze: { who: 'unsung', text: 'Destroy a Choir outpost', on: 'post', n: [1, 1], pay: 190 },
  land: { who: 'tether', text: 'Land on worlds nobody has charted', on: 'land', n: [1, 3], pay: 70 }, bug: { who: 'office', text: 'Plant a bug at a Choir outpost', on: 'bug', n: [1, 1], pay: 160 }, star: { who: 'office', text: 'Look at another star system', on: 'star', n: [1, 2], pay: 90 },
  guard: { who: 'tether', text: 'Guard a convoy', on: 'won', n: [1, 1], pay: 240, battle: { foe: 'hive', size: 900, skill: .3 } } });
const BRING = [['iron', 30], ['copper', 20], ['titanium', 14], ['uranium', 5], ['biomass', 24], ['plate', 12], ['circuit', 6], ['glass', 12], ['alloy', 5], ['fibre', 12]];
export function rnd(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// The k-th offer of a world: always the same one, so nobody can roll again.
export function offer(k, can) { const r = rnd(k * 7919 + 17), kinds = Object.keys(JOBS).filter(j => can(j)), kind = kinds[r() * kinds.length | 0] || 'bring', J = JOBS[kind], up = 1 + Math.min(1, k * .03); if (kind === 'bring') { const [g, m] = BRING[r() * BRING.length | 0], n = Math.max(1, Math.round(m * (.7 + r() * .7) * up)); return { id: k, kind, g, n, at: 0, pay: Math.round(GOODS[g].v * n * 1.7 + 25) }; } const n = J.n[0] + Math.floor(r() * (J.n[1] - J.n[0] + 1)); return { id: k, kind, n, at: 0, pay: Math.round(J.pay * n * (.9 + r() * .3) * up) }; }
// How the Choir takes it: 0..100. A raid comes at RAID.at; the station has so many seconds to get ready.
export const ALERT = { kill: 1.5, post: 14, bug: 5, won: -35, lost: -45, ease: .012 }, RAID = { at: 55, wait: 240, heard: 480, again: 900, takes: .2 };
export const stage = a => a >= 80 ? 3 : a >= 55 ? 2 : a >= 25 ? 1 : 0, STAGES = ['Calm', 'Watchful', 'Hunting you', 'At war with you'];
export function raidOf(alert, won, heard) { const r = rnd(Math.floor(alert * 31) + won * 101), foes = ['mix', 'hive', 'guns', 'fort']; return { foe: foes[r() * 4 | 0], size: Math.round((740 + Math.min(900, won * 100) + alert * 2) * (heard ? .9 : 1)), skill: Math.min(.8, .12 + won * .065) }; }
// What one's station is brought up to: more after every defeat in the same fight (n).
export const lent = (f, crew = {}) => Math.min(2500, (f.lend || f.size) + 300 + (f.n || 0) * 180 + (crew.tobin ? 200 : 0));
// One's own station as it goes into a battle (versus/): what fights is taken over, other rooms are halls. What is missing
// to be worth `least` is lent, so that nobody stands there without a gun.
export function fleet(site, least, V) {
  let d = V.fresh(); const cost = V.PARTS, todo = (site?.rooms || []).filter(r => r[0] !== 'core').map(r => [cost[r[0]] ? r[0] : 'hall', r[1], r[2], r[3] - 1]); let n; const left = [...todo]; do { n = left.length; for (let i = left.length - 1; i >= 0; i--) { const p = left[i], b = V.put(d, p[0], p[1], p[2], p[3], 2600); if (b !== d) { d = b; left.splice(i, 1); } } } while (left.length && left.length < n);
  const own = d.length; for (const p of V.preset('mix', 2600).slice(1)) { if (V.total(d) >= least && d.some(q => cost[q[0]].gun)) break; d = V.put(d, p[0], p[1], p[2], p[3], 2600); }
  // The rest is plating: the core first, then guns and what gives power.
  for (let k = 0; k < 2; k++) for (const p of [...d].sort((a, b) => rank(a, cost) - rank(b, cost))) { if (V.total(d) >= least) break; const q = V.plate(d, p[1], p[2], p[3], 2600), n = q.find(o => o[1] === p[1] && o[2] === p[2] && o[3] === p[3]); if (n[4] > p[4]) d = q; } return { d, own }; }
const rank = (p, cost) => p[0] === 'core' ? 0 : cost[p[0]].gun ? 1 : cost[p[0]].give ? 2 : p[0] === 'armor' ? 3 : 4;
