// Worlds are made with list.sort(() => r() - .5): how often that draws a number,
// and with it everything made afterwards, depends on how a browser sorts. So
// Firefox and Chromium had different planets for the same star. Here are both
// ways, written out: a game keeps the one it began with, in every browser.
export const WAYS = ['v8', 'moz', 'cr'];
// Chromium, Node: a run that is there already, then binary insertion.
function v8(a, cmp) {
  const n = a.length; if (n < 2) return a; let run = 2, prev = a[1]; const down = cmp(a[1], a[0]) < 0;
  for (; run < n; run++) { const o = cmp(a[run], prev); if (down ? o >= 0 : o < 0) break; prev = a[run]; }
  if (down) for (let i = 0, j = run - 1; i < j; i++, j--) [a[i], a[j]] = [a[j], a[i]];
  for (let s = run; s < n; s++) { let l = 0, h = s; const p = a[s]; while (l < h) { const m = l + (h - l >> 1); if (cmp(p, a[m]) < 0) h = m; else l = m + 1; } a.splice(s, 1); a.splice(l, 0, p); }
  return a;
}
// Chromium 154 and later: lists under 16 go straight to binary insertion.
function cr(a, cmp) {
  if (a.length >= 16) return v8(a, cmp);
  for (let s = 1; s < a.length; s++) { let l = 0, h = s; const p = a[s]; while (l < h) { const m = l + (h - l >> 1); if (cmp(p, a[m]) < 0) h = m; else l = m + 1; } a.splice(s, 1); a.splice(l, 0, p); }
  return a;
}
// Firefox: insertion from the end, up to eight at once; longer lists in groups of four, which are then merged.
function moz(a, cmp) {
  const n = a.length, W = n <= 8 ? 8 : 4;
  for (let s = 0; s < n; s += W) for (let i = s + 1; i < Math.min(n, s + W); i++) { const p = a[i]; let j = i - 1; for (; j >= s; j--) { if (cmp(a[j], p) <= 0) break; a[j + 1] = a[j]; } a[j + 1] = p; }
  for (let w = W; w < n; w *= 2) for (let s = 0; s + w < n; s += 2 * w) { const m = s + w, e = Math.min(n, m + w);
    if (cmp(a[m - 1], a[m]) <= 0) continue; const L = a.slice(s, m), R = a.slice(m, e); let i = 0, j = 0, k = s;
    while (i < L.length && j < R.length) a[k++] = cmp(L[i], R[j]) <= 0 ? L[i++] : R[j++]; while (i < L.length) a[k++] = L[i++]; while (j < R.length) a[k++] = R[j++]; }
  return a;
}
const DO = { v8, moz, cr };
// Which of them this browser does by itself: worlds saved before this file came were made so.
export function ownWay(sort = (a, f) => a.sort(f)) {
  const run = f => { let out = ''; for (let n = 4; n < 17; n++) { let h = n * 7919, c = 0; const a = f(Array.from({ length: n }, (_, i) => i), () => { c++; h = Math.imul(h ^ h >>> 13, 1274126177) + 12345 | 0; return (h >>> 0) / 4294967296 - .5; }); out += c + ':' + a.join() + ';'; } return out; };
  const mine = run(sort); return WAYS.find(k => run(DO[k]) === mine) || 'own';
}
let way = 'v8';
// 'own' (a browser not known at the time) says nothing to the others: look again which it is.
export const setWay = w => { way = WAYS.includes(w) ? w : ownWay(); return way; };
export const getWay = () => way;
// A random order of a copy.
export const shuffled = (list, r) => { const f = () => r() - .5, a = [...list]; return way === 'own' ? a.sort(f) : DO[way](a, f); };
