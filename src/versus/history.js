// The games one has played: who, when, how it went, and both stations, so that any can be built again.
import { clean } from './plan.js';
const KEY = 'afterlight-versus', DESIGN = 'afterlight-station', MOST = 60;
const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const n = (v, m = 1e7) => Number.isFinite(v) ? Math.max(0, Math.min(m, Math.round(v))) : 0;
export const cleanGame = g => g && typeof g === 'object' && Number.isFinite(g.t) ? { t: g.t, won: !!g.won, secs: n(g.secs, 9999), foe: String(g.foe ?? '').slice(0, 60), ai: ['easy', 'medium', 'hard'].includes(g.ai) ? g.ai : null, budget: n(g.budget, 9999), mine: clean(g.mine), theirs: clean(g.theirs), dealt: n(g.dealt), took: n(g.took), kills: n(g.kills, 999), sure: n(g.sure, 9999), mended: n(g.mended), doused: n(g.doused, 999), shots: n(g.shots), hits: n(g.hits) } : null;
export const games = () => { const l = get(KEY); return (Array.isArray(l) ? l : []).map(cleanGame).filter(Boolean); };
export const remember = g => { const c = cleanGame(g); if (c) set(KEY, [c, ...games()].slice(0, MOST)); };
export const record = (l = games()) => { let w = 0, run = 0, open = true; for (const g of l) { if (g.won) w++; if (open && g.won) run++; else open = false; } return { won: w, lost: l.length - w, run }; };
export const mine = () => { const d = get(DESIGN); return Array.isArray(d) ? clean(d) : null; };
export const keepMine = d => set(DESIGN, d);
export const prefs = () => { const p = get(KEY + '-set') || {}; return { ai: ['easy', 'medium', 'hard'].includes(p.ai) ? p.ai : 'easy', budget: ['small', 'medium', 'large'].includes(p.budget) ? p.budget : 'medium' }; };
export const keepPrefs = p => set(KEY + '-set', p);
