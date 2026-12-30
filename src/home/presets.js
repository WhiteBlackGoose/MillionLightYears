// Whole stations to begin with, in three sizes. Data only: plans like those one draws oneself (site.js), so everything in them
// can be changed afterwards. Places in a room are metres from its middle.
import { W, H, FLOOR, DIRS, isRoom, paned, at } from './site.js';
import { ITEMS } from './catalog.js';
const N = 0, S = 12, E = 6, X = 18; // turns: facing +z, -z, +x, -x
const RIGHT = 0, LEFT = 1, UP = 2, DOWN = 3, BACK = 4, FRONT = 5; // sides of a room (site.js, DIRS)
class Plan {
  constructor() { this.rooms = []; this.items = []; }
  // look: wall, floor, light; win: { side: 'round' | 'wide' }; d: which way a part faces.
  room(t, x, y, z, { a = 0, b = 0, l = 0, win = {}, d = 0 } = {}, fill) { const r = [t, x, y, z, a, b, 0, 0]; if (isRoom(t)) for (const [i, how] of Object.entries(win)) { const q = paned(r, +i, how); r[6] = q.w; r[7] = q.o; } if (d || l) r.push(d); if (l) r.push(l); this.rooms.push(r);
    const cm = v => Math.round(v * 100) / 100, put = (k, u, w, turn = 0, c = 0, { up = 0, light } = {}) => { const q = ITEMS[k], h = q.on === 'ceiling' ? 4.08 : up; this.items.push([k, cm(x * W + u), cm(y * H + FLOOR + h), cm(z * W + w), turn, c, ...(light ? [light] : [])]); };
    // On a wall: which one, how far along it, how high its middle.
    const hang = (k, side, along, high, c = 0, light) => { const [n, , m] = DIRS[side]; put(k, n * 3.3 || along, m * 3.3 || along, (Math.round(Math.atan2(-n, -m) / (Math.PI / 12)) + 24) % 24, c, { up: high, light }); };
    fill?.(put, hang); return this; } }

// A tower for two: engine room, dock, cabin and a glass top one above the other.
const lighthouse = () => new Plan()
  .room('core', 0, 0, 0, { a: 1, b: 1, win: { [LEFT]: 'round' } }, (p, h) => { p('locker', -2.85, 2.95, S, 5); p('locker', -1.9, 2.95, S, 5); p('chest', 2.7, 2.8, S, 5); p('plant', -2.8, -1.5, N, 0); h('clock', RIGHT, 2.35, 2.5, 2); })
  .room('hall', 1, 0, 0, { a: 1, b: 3, l: 3, win: { [RIGHT]: 'wide', [BACK]: 'wide' } }, (p, h) => { p('kitchen', -1.6, -2.98, N, 0); p('fridge', .1, -2.98, N, 2); p('bar', 1.9, -1.5, N, 5); p('stool', 1.35, -.75, S, 5); p('stool', 2.35, -.75, S, 5); p('sofa', .3, 2.8, S, 8); p('coffee', .3, 1.55, N, 1); p('armchair', -2.3, 2.5, S, 5); p('rug', .3, 1.7, N, 8); p('floorlamp', 2.5, 2.8, S, 1); p('palm', 2.6, 1.3, N, 0); h('tv', FRONT, 2.1, 2.7, 1); })
  .room('workshop', 0, 0, 1, { a: 0, b: 5, win: { [BACK]: 'wide' } }, p => { p('chest', -2.7, -2.8, N, 5); p('robot', -1.8, -2.7, N, 0); })
  .room('life', 0, -1, 0, { a: 3, b: 5, l: 24, win: { [BACK]: 'round', [FRONT]: 'round' } }, p => { p('chest', -2.7, -2.8, N, 7); })
  .room('quarters', 0, 1, 0, { a: 1, b: 7, l: 3, win: { [BACK]: 'wide', [FRONT]: 'wide' } }, (p, h) => { p('desk', -2.45, -2.75, N, 8); p('chair', -2.45, -1.9, S, 8); p('locker', 2.95, 2.4, X, 8); p('plant', 2.9, 1.4, N, 0); h('painting', LEFT, 0, 2.1, 0); h('painting', RIGHT, 0, 2.1, 0); })
  .room('dome', 0, 2, 0, { b: 9 }, p => { p('telescope', 0, 2.3, N, 2); p('armchair', -2.1, 1.15, 9, 8); p('armchair', 2.1, 1.15, 15, 8); p('plant', -1.9, -1.9, N, 0); p('plant', 1.9, -1.9, N, 0); p('lantern', 0, -2.6, N, 5); })
  .room('solar', 1, 1, 0).room('solar', -1, 1, 0).room('shield', -1, -1, 0);

// For six and more: a long hall with arms, workshops above, the engine rooms below, a garden and an observatory at the end.
const harbour = () => new Plan()
  .room('core', 0, 0, 0, { a: 0, b: 0, win: { [RIGHT]: 'round', [LEFT]: 'round', [UP]: 'wide' } }, (p, h) => { p('locker', -2.85, 2.95, S, 5); p('locker', -1.9, 2.95, S, 5); p('locker', 2.85, 2.95, S, 5); p('locker', 1.9, 2.95, S, 5); p('bench', -2.95, .2, E, 5); h('banner', LEFT, 2.4, 2.2, 5); })
  .room('tube', 0, 0, 1)
  .room('hangar', 1, 0, 1, { a: 3, b: 5, win: { [BACK]: 'wide', [FRONT]: 'wide' } }, p => { p('chest', -2.7, -2.85, N, 5); p('chest', -2.7, -2.85, N, 6, { up: .56 }); })
  .room('store', -1, 0, 1, { a: 3, b: 5, win: { [FRONT]: 'round' } }, p => { p('chest', -2.7, -2.85, N, 5); p('chest', -1.7, -2.85, N, 8); p('chest', -2.2, -2.85, N, 2, { up: .56 }); })
  .room('hall', 0, 0, 2, { a: 1, b: 3, win: { [RIGHT]: 'wide', [LEFT]: 'wide' } }, (p, h) => { p('hologlobe', 2.6, 0, N, 0); p('fountain', -2.4, 0, N, 0); p('tree', 2.45, 2.45, N, 0); p('tree', -2.45, 2.45, N, 0); p('planter', 2.4, -3, N, 0); p('planter', -2.4, -3, N, 0); p('bench', 3, -1.7, X, 0); p('bench', -3, -1.7, E, 0); })
  .room('hall', 0, 1, 2, { a: 8, b: 2, l: 9, win: { [FRONT]: 'wide', [BACK]: 'wide', [UP]: 'wide' } }, (p, h) => { p('billiard', 0, -2.35, 6, 8); p('arcade', 2.9, 2.75, S, 10); p('arcade', 2.05, 2.75, S, 4); p('jukebox', -2.7, 2.9, S, 10); p('bag', -2.3, -2.4, N, 4); h('neon', LEFT, 2.3, 2.7, 10); h('neon', RIGHT, -2.3, 2.7, 8); })
  .room('workshop', -1, 1, 2, { a: 0, b: 5, win: { [LEFT]: 'wide' } }, p => { p('robot', -2.6, -2.7, N, 5); p('chest', -1.75, -2.8, N, 5); })
  .room('lab', 1, 1, 2, { a: 1, b: 3, l: 6, win: { [RIGHT]: 'wide' } }, p => { p('desk', -2.45, -2.8, N, 0); })
  .room('life', 0, -1, 2, { a: 3, b: 5, win: { [RIGHT]: 'round', [LEFT]: 'round' } }, p => { p('chest', -2.7, -2.8, N, 7); })
  .room('reactor', 0, -2, 2, { a: 7, b: 5, l: 9 })
  .room('tube', 0, 0, 3)
  .room('hall', 1, 0, 3, { a: 1, b: 1, l: 3, win: { [BACK]: 'wide', [FRONT]: 'wide', [UP]: 'wide' } }, (p, h) => { p('kitchen', -2.05, -2.98, N, 0); p('fridge', -.4, -2.98, N, 2); p('table', 0, -1.3, N, 5); for (const u of [-.4, .4]) { p('chair', u, -2, N, 5); p('chair', u, -.66, S, 5); } p('fishwall', 1.88, -2.95, N, 8); p('sofa', -1.9, 2.8, S, 8); p('coffee', -1.9, 1.65, N, 1); p('sofa', 1.9, 2.8, S, 8); p('fireplace', 0, 3, S, 1); p('floorlamp', 3.05, 1.6, N, 1); p('chandelier', 0, -1.3, N, 0); })
  .room('quarters', 2, 0, 3, { a: 1, b: 7, l: 3, win: { [BACK]: 'wide', [FRONT]: 'wide' } }, p => { p('locker', -2.8, -2.95, N, 8); p('desk', -1.5, -2.8, N, 8); p('bed', 2.75, 2.28, S, 8); })
  .room('medbay', -1, 0, 3, { a: 1, b: 3, l: 6, win: { [BACK]: 'round', [FRONT]: 'round' } }, p => { p('bath', -2.8, -2.35, N, 0); })
  .room('quarters', -2, 0, 3, { a: 1, b: 6, l: 3, win: { [BACK]: 'wide', [FRONT]: 'wide' } }, p => { p('locker', -2.8, -2.95, N, 5); p('desk', -1.5, -2.8, N, 5); p('bed', 2.75, 2.28, S, 5); })
  .room('garden', 0, 0, 4, { a: 1, b: 9 }, p => { p('bench', -2.9, -1.6, E, 0); })
  .room('life', 0, -1, 4, { a: 3, b: 5, win: { [BACK]: 'round' } }, p => { p('chest', -2.7, -2.8, N, 7); })
  .room('dome', 0, 0, 5, { b: 9 }, p => { p('telescope', 0, 2.2, N, 2); p('sofa', -2.2, .3, E, 8); p('sofa', 2.2, .3, X, 8); p('palm', -1.6, 2.1, N, 0); p('palm', 1.6, 2.1, N, 0); p('lantern', -2.2, -1.4, N, 5); p('lantern', 2.2, -1.4, N, 5); })
  .room('solar', 3, 0, 3).room('solar', -3, 0, 3).room('pulse', 2, 0, 1, { d: 1 }).room('flak', -2, 0, 1, { d: 3 }).room('shield', 0, 2, 2);

// A small town: a ring of rooms with glass houses at its corners, spokes, and a tower in the middle.
const crown = () => { const P = new Plan(), cabin = c => (p, h) => { p('desk', -2.45, -2.75, N, c); p('chair', -2.45, -1.95, S, c); }, corner = (sx, sz) => p => { p('sofa', sx * 2.15, sz * .75, sx > 0 ? X : E, 8); p('palm', sx * .1, sz * 2.45, N, 0); p('bonsai', sx * 1.55, sz * 2.05, N, 0); };
  P.room('core', 0, 0, 0, { a: 1, b: 1, win: { [UP]: 'wide' } }, (p, h) => { p('locker', -2.85, 2.95, S, 5); p('locker', -1.9, 2.95, S, 5); p('locker', 2.85, 2.95, S, 5); p('locker', 1.9, 2.95, S, 5); p('plant', -2.9, 1.7, N, 0); })
    .room('hangar', 1, 0, 0, { a: 3, b: 5, win: { [BACK]: 'wide', [FRONT]: 'wide' } }, p => { p('chest', -2.7, -2.85, N, 5); p('chest', -1.7, -2.85, N, 6); })
    .room('medbay', -1, 0, 0, { a: 1, b: 3, l: 6, win: { [BACK]: 'wide', [FRONT]: 'wide' } }, p => { p('bath', -2.8, -2.35, N, 0); })
    .room('dome', 2, 0, 0, { b: 9 }, corner(1, -1)).room('dome', -2, 0, 0, { b: 9 }, corner(-1, -1)).room('dome', 2, 0, 4, { b: 9 }, corner(1, 1)).room('dome', -2, 0, 4, { b: 9 }, corner(-1, 1));
  for (const s of [1, -1]) { P.room('tube', s * 2, 0, 1).room('tube', s * 2, 0, 3).room('tube', s, 0, 2).room('solar', s * 3, 0, 0).room('solar', s * 3, 0, 4).room('solar', s * 3, 0, 2); P.room('garden', s * 2, 0, 2, { a: 1, b: 9 }, p => { p('bench', -2.6, -2.9, N, 0); }); }
  P.room('tube', 0, 0, 1).room('tube', 0, 0, 3)
    .room('lab', 1, 0, 4, { a: 1, b: 3, l: 6, win: { [BACK]: 'wide', [FRONT]: 'wide' } }, p => { p('desk', -2.45, -2.8, N, 0); })
    .room('workshop', -1, 0, 4, { a: 0, b: 5, win: { [BACK]: 'wide', [FRONT]: 'wide' } }, p => { p('robot', -2.6, -2.7, N, 5); p('chest', -1.75, -2.8, N, 5); })
    .room('hall', 0, 0, 4, { a: 1, b: 3, l: 3, win: { [BACK]: 'wide', [UP]: 'wide' } }, (p, h) => { p('sofa', 0, 2.8, S, 8); p('coffee', 0, 1.75, N, 1); p('armchair', -2.6, 2.6, 9, 5); p('armchair', 2.6, 2.6, 15, 5); p('aquarium', -2.35, -2.95, N, 8); p('piano', 2.35, -2.4, N, 1); p('floorlamp', -1.55, 2.95, S, 1); p('floorlamp', 1.55, 2.95, S, 1); })
    // the tower, from the top of the ring's middle down
    .room('hall', 0, 0, 2, { a: 6, b: 8 }, (p, h) => { p('statue', 2.5, 2.5, 15, 0); p('holoship', -2.5, 2.5, 9, 0); p('hologlobe', 2.5, -2.5, 21, 0); p('tree', -2.4, -2.4, N, 0); })
    .room('hall', 0, 1, 2, { a: 1, b: 1, l: 3 }, (p, h) => { for (const s of [1, -1]) { p('roundtable', 2.5, s * 2.5, N, 5); p('chair', 1.5, s * 2.5, E, 5); p('chair', 2.5, s * 1.5, s > 0 ? N : S, 5); p('chandelier', 2.5, s * 2.5, N, 0); } p('bar', -2.31, -2.9, N, 5); p('stool', -2.8, -2.2, S, 5); p('stool', -1.8, -2.2, S, 5); p('jukebox', -2.7, 2.9, S, 10); p('plant', -1.75, 2.9, N, 0); })
    .room('quarters', 1, 1, 2, { a: 1, b: 7, l: 3, win: { [RIGHT]: 'wide' } }, cabin(8)).room('quarters', -1, 1, 2, { a: 1, b: 6, l: 3, win: { [LEFT]: 'wide' } }, cabin(5)).room('quarters', 0, 1, 1, { a: 1, b: 9, l: 3, win: { [FRONT]: 'wide', [UP]: 'wide' } }, cabin(7)).room('hall', 0, 1, 3, { a: 1, b: 1, l: 3, win: { [BACK]: 'wide', [UP]: 'wide' } }, p => { p('kitchen', -2.98, .3, E, 0); p('fridge', -2.98, 2.1, E, 2); p('aquarium', 3, -.2, X, 8); p('table', 1.9, 2.5, N, 5); p('chair', .75, 2.5, E, 5); p('chair', 3.05, 2.5, X, 5); p('floorlamp', -1.9, 2.95, S, 1); })
    .room('hall', 0, 2, 2, { a: 8, b: 2, l: 3, win: { [FRONT]: 'wide', [BACK]: 'wide' } }, (p, h) => { p('throne', 0, 2.55, S, 1); p('desk', -2.2, 2.75, S, 1); p('desk', 2.2, 2.75, S, 1); p('chair', -2.2, 1.95, N, 1); p('chair', 2.2, 1.95, N, 1); p('desk', -2.35, -2.75, N, 1); p('chair', -2.35, -1.95, S, 1); p('desk', 2.35, -2.75, N, 1); p('chair', 2.35, -1.95, S, 1); h('tv', LEFT, -2.38, 2.8, 0); h('tv', RIGHT, -2.38, 2.8, 0); })
    .room('spy', 1, 2, 2, { a: 4, b: 4, l: 9, win: { [RIGHT]: 'round' } })
    .room('hall', -1, 2, 2, { a: 11, b: 2, l: 12, win: { [LEFT]: 'wide', [UP]: 'wide' } }, (p, h) => { p('billiard', -2.5, 1.9, N, 8); p('arcade', 2.05, -2.75, N, 10); p('arcade', 2.9, -2.75, N, 4); p('jukebox', -2.7, -2.9, N, 10); p('poker', 2.5, 2.5, N, 7); p('stool', 1.55, 2.5, E, 4); p('stool', 2.5, 1.5, N, 4); h('neon', FRONT, 0, 2.7, 10); h('neon', BACK, 2.2, 3, 8); })
    .room('dome', 0, 3, 2, { b: 8 }, p => { p('telescope', 0, 2.3, N, 2); p('sofa', -2.15, .8, E, 8); p('sofa', 2.15, .8, X, 8); p('fireplace', 0, -2.55, N, 1); p('plant', -1.8, -1.9, N, 0); p('plant', 1.8, -1.9, N, 0); })
    .room('life', 0, -1, 2, { a: 3, b: 5 }).room('life', 0, -1, 1, { a: 3, b: 5, win: { [FRONT]: 'round' } }).room('life', 0, -1, 3, { a: 3, b: 5, win: { [BACK]: 'round' } }).room('refinery', 1, -1, 2, { a: 0, b: 5, win: { [RIGHT]: 'round' } }).room('store', -1, -1, 2, { a: 0, b: 5, win: { [LEFT]: 'round' } })
    .room('reactor', 0, -2, 2, { a: 7, b: 5, l: 9 }).room('reactor', 0, -3, 2, { a: 7, b: 5, l: 9 })
    .room('shield', 1, 1, 0).room('shield', -1, 1, 0).room('pulse', 1, -1, 0, { d: 2 }).room('pulse', -1, -1, 0, { d: 2 }).room('rail', 1, 1, 4).room('missile', -1, 1, 4).room('flak', 1, -1, 4).room('mender', -1, -1, 4);
  return P; };
const all = { lighthouse: ['Lighthouse', 'Small: a tower for two', lighthouse], harbour: ['Harbour', 'Middle: workshops, laboratory and garden', harbour], crown: ['Crown', 'Large: a ring round a tower', crown] };
export const PRESETS = Object.entries(all).map(([id, [name, note, f]]) => { let p; return { id, name, note, get plan() { p ||= f(); return p; } }; });
