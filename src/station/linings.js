// The lining of the ship's rooms (lining.js): which pieces go where, and each of them as triangles, finely or for afar.
import { Color } from 'three';
import { ROOMS } from './plan.js';
import { PIECES, place } from './lining.js';
import { still } from '../home/rooms.js';
import { afar } from '../home/afar.js';
import { bakeRoom } from './bake.js';
import { fixOf } from './stretch.js';
export const TONED = new Color(0xffe2b8); // a lamp of this colour takes on the tone of its room
export const lined = () => ROOMS.map(r => { const pieces = new Map(); for (const { piece, m } of place(r.id)) { let l = pieces.get(piece); if (!l) pieces.set(piece, l = []); l.push(m); } return { id: r.id, tone: r.tone, pieces }; });
export const pieceOf = name => { const b = still(PIECES[name]).bin; return { p: b.p.take(), n: b.n.take(), c: b.c.take(), k: b.k.take() }; };
// For the graphics card (bake.js). far: how much the shape may be off, in metres; 0: all of it. The fourth number of a lamp that takes the room's tone is 99.
export function* piece(name, far, rich) { let g = pieceOf(name); if (far) g = afar(g, far); for (let i = 0; i < g.c.length; i += 3) if (g.k[i / 3 * 4] > .3 && Math.abs(g.c[i] - TONED.r) + Math.abs(g.c[i + 1] - TONED.g) + Math.abs(g.c[i + 2] - TONED.b) < .003) g.k[i / 3 * 4 + 3] = 99; return yield* bakeRoom({ ...g, rich, fix: fixOf(g.p, name) }); }
