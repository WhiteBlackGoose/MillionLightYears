// The game in other languages. All of it is written in English; what goes to the page or onto a screen is looked up
// here on its way: whole texts, texts with a gap for numbers and names, and texts put together of known pieces.
// So nothing else in the game needs to know about languages. Imported first (main.js).
const KEY = 'afterlight-language';
export const LANGS = { en: 'English', de: 'Deutsch', ru: 'Русский' };
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const choice = () => { const c = read(); return LANGS[c] ? c : 'auto'; };
// auto: the first of the browser's languages that there is.
export function pickLang(c, wanted = []) { if (LANGS[c]) return c; for (const l of wanted) { const k = String(l).slice(0, 2).toLowerCase(); if (LANGS[k]) return k; } return 'en'; }
export function setLang(c) { try { c === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, c); } catch { } }
const UNITS = { ru: { m: 'м', km: 'км', cm: 'см', mm: 'мм', s: 'с', ms: 'мс', min: 'мин', h: 'ч', d: 'д', 'm/s': 'м/с', 'km/s': 'км/с', 'km/h': 'км/ч', kg: 'кг', t: 'т', atm: 'атм', W: 'Вт', kW: 'кВт', MW: 'МВт', GW: 'ГВт', TW: 'ТВт', J: 'Дж', kJ: 'кДж', MJ: 'МДж', GJ: 'ГДж', TJ: 'ТДж', AU: 'а.е.', ly: 'св. л.', kly: 'тыс. св. л.', Mly: 'млн св. л.', Gly: 'млрд св. л.', ls: 'св. с', lm: 'св. мин', lh: 'св. ч', ld: 'св. д', days: 'дней', years: 'лет', yr: 'лет' },
  de: { ly: 'Lj', kly: 'kLj', Mly: 'Mio. Lj', Gly: 'Mrd. Lj', AU: 'AE', days: 'Tage', years: 'Jahre', yr: 'Jahre', d: 'T' } };
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function translator(dict, lang = 'de') {
  const low = new Map(), holes = [], units = UNITS[lang] || {}, seen = new Map(); for (const k in dict) if (!low.has(k.toLowerCase())) low.set(k.toLowerCase(), dict[k]);
  for (const k in dict) if (k.includes('{}')) holes.push([new RegExp('^' + k.split('{}').map(esc).join('(.+?)') + '$'), dict[k], k.replaceAll('{}', '').length]); holes.sort((a, b) => b[2] - a[2]);
  const unit = s => { const m = /^([-+−≈~<>×]?\s?[\d.,\u202f ]+(?: ?× ?10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)?)( ?)([A-Za-z/]+)$/.exec(s); return m && units[m[3]] ? m[1] + m[2] + units[m[3]] : null; };
  const word = s => { if (Object.hasOwn(dict, s)) return dict[s]; const l = low.get(s.toLowerCase()); if (!l) return null; if (s.length > 2 && s === s.toUpperCase()) return l.toUpperCase(); return s[0] === s[0].toLowerCase() && lang !== 'de' ? l[0].toLowerCase() + l.slice(1) : l; };
  function look(s, deep) {
    let r = word(s) ?? unit(s); if (r !== null) return r; if (deep > 4 || s.length > 400) return null;
    for (const [re, to] of holes) { const m = re.exec(s); if (m) { let i = 1; return to.replace(/\{\}/g, () => tell(m[i++], deep + 1)); } }
    // Known pieces: "a · b", "a: b", "a, b"; or a known beginning.
    for (const sep of [' · ', '. ', ': ', ', ', ' / ', '\n']) { if (!s.includes(sep)) continue; const p = s.split(sep), q = p.map((x, i) => { const y = x.trim(); if (!y) return null; return sep === ': ' && i === 0 ? word(y + ':')?.replace(/:$/, '') ?? look(y, deep + 1) : sep === '. ' && i < p.length - 1 ? word(y + '.')?.replace(/\.$/, '') ?? look(y, deep + 1) : look(y, deep + 1); }); if (q.some(x => x !== null)) return p.map((x, i) => q[i] ?? x).join(sep); }
    // A known beginning before a name or a number, or the other way round. Never one word in the middle of a sentence.
    const w = s.split(' '), loose = t => /^[\p{Lu}\d"'“(+−-]/u.test(t) && (t.split(' ').length < 4 || look(t, deep + 1) !== null);
    for (let n = Math.min(w.length - 1, 9); n > 0; n--) { const a = w.slice(0, n).join(' '), b = w.slice(n).join(' '), t = a.length > 2 && loose(b) ? word(a) ?? unit(a) : null; if (t !== null) return t + ' ' + tell(b, deep + 1); }
    for (let n = 1; n < Math.min(w.length, 4); n++) { const b = w.slice(n).join(' '), a = w.slice(0, n).join(' '), t = a.split(' ').every(x => /^[\p{Lu}\d]/u.test(x)) && word(a) === null ? word(b) ?? (n < 3 ? unit(b) : null) : null; if (t !== null) return a + ' ' + t; }
    return null; }
  const tell = (s, deep) => look(s, deep) ?? s;
  return s => { if (typeof s !== 'string' || !/[A-Za-z]/.test(s)) return s; let r = seen.get(s); if (r !== undefined) return r; const a = s.trim(), k = a.replace(/[\s\u00a0]+/g, ' '), t = look(k, 0); r = t === null ? s : s.slice(0, s.indexOf(a)) + t + s.slice(s.indexOf(a) + a.length); if (seen.size > 6000) seen.clear(); seen.set(s, r); return r; };
}
export let lang = 'en', tr = s => s;
// Everything that appears in the page from now on, and everything drawn on a canvas.
export function watch(doc, win) {
  const own = n => { for (let e = n.nodeType === 1 ? n : n.parentElement; e; e = e.parentElement) if (e.translate === false) return true; return false; }, ATTR = ['aria-label', 'title', 'placeholder'];
  const text = n => { const a = n.data, b = tr(a); if (a !== b && !own(n)) n.data = b; }, attrs = e => { for (const k of ATTR) { const a = e.getAttribute(k); if (a) { const b = tr(a); if (a !== b && !own(e)) e.setAttribute(k, b); } } };
  const all = n => { if (n.nodeType === 3) text(n); else if (n.nodeType === 1) { if (/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) return; attrs(n); for (let c = n.firstChild; c; c = c.nextSibling) all(c); } };
  all(doc.documentElement); new win.MutationObserver(l => { for (const m of l) if (m.type === 'characterData') text(m.target); else if (m.type === 'attributes') attrs(m.target); else for (const n of m.addedNodes) all(n); }).observe(doc.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
  for (const C of [win.CanvasRenderingContext2D, win.OffscreenCanvasRenderingContext2D]) if (C) for (const f of ['fillText', 'strokeText', 'measureText']) { const was = C.prototype[f]; C.prototype[f] = function (s, ...a) { return was.call(this, tr(typeof s === 'number' ? String(s) : s), ...a); }; }
}
if (typeof document !== 'undefined' && typeof localStorage !== 'undefined') {
  lang = pickLang(choice(), navigator.languages || [navigator.language]); document.documentElement.lang = lang;
  if (lang !== 'en') try { const d = await (lang === 'de' ? import('./lang/de.js') : import('./lang/ru.js')); tr = translator(d.default, lang); watch(document, window); } catch (e) { console.error(e); }
}
