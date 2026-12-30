// Whom one has brought down, by kind, and the longest row without a pause.
// Kept by the browser: it goes along into every world, also as a guest.
export const KINDS = [['mite', 'Mite'], ['hover', 'Hover drone'], ['lancer', 'Lancer'], ['crab', 'Walker'], ['turret', 'Turret'], ['dart', 'Raider'], ['wasp', 'Patrol'], ['manta', 'Gunship'], ['brute', 'Hunter'], ['hauler', 'Freighter'], ['nest', 'Cinder outpost'], ['forge', 'Cinder foundry']];
const KEY = 'afterlight-downed', KNOWN = new Set(KINDS.map(k => k[0])), whole = x => Number.isInteger(x) && x > 0 && x < 1e9 ? x : 0;
export class Tally {
  constructor(store) { this.store = store; this.n = {}; this.best = 0; this.now = 0; try { const o = JSON.parse(store?.getItem(KEY)); for (const [k] of KINDS) if (whole(o?.n?.[k])) this.n[k] = o.n[k]; this.best = whole(o?.best); } catch { } }
  add(kind, row = 1) { if (!KNOWN.has(kind)) return 0; this.n[kind] = (this.n[kind] || 0) + 1; this.now++; this.best = Math.max(this.best, whole(row)); try { this.store?.setItem(KEY, JSON.stringify({ n: this.n, best: this.best })); } catch { } return this.n[kind]; }
  clear() { this.n = {}; this.best = 0; try { this.store?.removeItem(KEY); } catch { } }
  get all() { return Object.values(this.n).reduce((a, b) => a + b, 0); }
}
// What a crewmate says of theirs.
export const cleanTally = m => m && Number.isInteger(m.n) && m.n >= 0 && m.n < 1e9 ? m.n : null;
const S = d => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
export const FACE = {
  mite: S('<circle cx="12" cy="12" r="4"/><path d="M12 8V3M12 21v-5M8 12H3M21 12h-5M9 9L6 6M18 18l-3-3M15 9l3-3M6 18l3-3"/>'),
  hover: S('<ellipse cx="12" cy="13" rx="5" ry="3.500"/><path d="M7 12L3 9M17 12l4-3M1 8.500h5M18 8.500h5M12 16.500V20"/>'),
  lancer: S('<path d="M4 9l5-3 4 6-4 6-5-3zM13 12h10M9 12h.01"/>'),
  crab: S('<path d="M7 12l2-5h6l2 5-2 3H9zM7 12l-4-2-1 9M17 12l4-2 1 9M9 15l-3 5M15 15l3 5"/>'),
  turret: S('<path d="M5 20h14l-3-6H8zM8 14v-3a4 4 0 0 1 8 0v3M15 9l7-4"/>'),
  dart: S('<path d="M12 2l3 12 5 6-8-3-8 3 5-6z"/>'),
  wasp: S('<path d="M12 3l2 7 8 5-8 0-2 6-2-6-8 0 8-5z"/>'),
  manta: S('<path d="M12 5c3 3 7 4 11 5-3 2-6 4-8 7l-3-2-3 2c-2-3-5-5-8-7 4-1 8-2 11-5z"/>'),
  brute: S('<path d="M9 3h6l2 6 4 3-1 6h-5l-1 3h-4l-1-3H4l-1-6 4-3zM12 8v6"/>'),
  nest: S('<path d="M3 20h18l-3-5-2-9-4-4-4 4-2 9zM8 15h8M12 6v5"/>'),
  forge: S('<circle cx="12" cy="12" r="3"/><path d="M12 2v7M12 15v7M3.500 7l6 3.500M14.500 13.500l6 3.500M20.500 7l-6 3.500M9.500 13.500l-6 3.500"/>'),
  hauler: S('<path d="M3 9h12v8H3zM15 11h3l3 3v3h-6M7 9v8M11 9v8"/>'),
};
