// What the rooms are called on the map: those of the ready stations by what they were made for, any other by what stands in it.
import { ROOMS } from './catalog.js';
import { PRESETS } from './presets.js';
import { at, inRoom, isRoom } from './site.js';
const KNOWN = {
  lighthouse: { '1 0 0': 'Living room', '0 1 0': 'Cabin' },
  harbour: { '0 0 2': 'Great hall', '0 1 2': 'Games room', '1 0 3': 'Galley', '2 0 3': 'Right cabin', '-2 0 3': 'Left cabin' },
  meridian: { '2 0 0': 'Plaza', '-2 0 0': 'Mess hall', '-2 0 -2': 'Cabin', '-2 0 -3': 'Cabin', '-2 0 2': 'Cabin', '-2 0 3': 'Cabin', '-2 2 0': 'Bridge', '5 0 -2': 'Common room' } };
const FOR = [['throne', 'Bridge'], ['kitchen', 'Galley'], ['billiard', 'Games room'], ['arcade', 'Games room'], ['roundtable', 'Mess hall'], ['doublebed', 'Quarters'], ['bed', 'Quarters'], ['bunk', 'Quarters'], ['sofa', 'Living room']];
// A ready station stays one while most of its rooms are where they were.
export function preset(s) { let best = null, m = .6; if (s.kind !== 'ground') for (const p of PRESETS) { const l = p.plan.rooms.filter(r => isRoom(r[0])), n = l.filter(r => at(s, r[1], r[2], r[3])?.[0] === r[0]).length / l.length; if (n > m) { m = n; best = p; } } return best; }
// Room → { name, n }: n counts those of one name, 0 for the only one.
export function roomNames(s) {
  const p = preset(s), out = new Map(), many = {}; for (const r of s.rooms) { if (!isRoom(r[0]) || r[0] === 'tube') continue; const c = r.slice(1, 4), k = p && at(p.plan, ...c)?.[0] === r[0] && KNOWN[p.id][c.join(' ')], inn = !k && r[0] === 'hall' && s.items.filter(i => inRoom(i, r)).map(i => i[0]);
    const name = r[0] === 'core' ? 'Dock' : k || inn && FOR.find(([i]) => inn.includes(i))?.[1] || ROOMS[r[0]].name; (many[name] ||= []).push(r); out.set(r, { name, n: 0 }); }
  for (const l of Object.values(many)) if (l.length > 1) l.forEach((r, i) => { out.get(r).n = i + 1; }); return out; }
