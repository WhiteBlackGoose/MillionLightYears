// A phone or a tablet: the main pointer is a finger. ?touch tries it anywhere.
const has = globalThis.matchMedia?.bind(globalThis);
export const phone = !!(has?.('(pointer: coarse)').matches || /[?&]touch\b/.test(globalThis.location?.search || ''));
globalThis.document?.documentElement?.classList.toggle('touch', phone);
// What a finger cannot press is left out of a message: every part that is
// about a key, unless nothing else would remain.
const KEY = /\bWASD\b|\bSpace( (or|up|down)\b|$)|\b(Shift|Ctrl|Esc|Mouse|Click|Insert)\b|\b[Pp]ress(es)? ([A-Z0-9?]\b|\?|again)|\b[Hh]old [A-Z]\b|(^|\s)[B-Z] (to|for|flies|tracks|matches|cancels|ends|leaves|brakes|unbuckles|back|roll|or|unbuckle|lands?|takes)\b|^[A-Z]( [a-z]+)?$|, then [A-Z]\b/;
export const withoutKeys = s => { const parts = String(s).split(/( · |\. |, (?=[A-Z] ))/), keep = []; for (let i = 0; i < parts.length; i += 2) if (!KEY.test(parts[i]) && !/^[A-Z]$/.test(parts[i])) keep.push([parts[i - 1], parts[i]]); return keep.map(([j, t], i) => i ? j + t : t).join('') || ''; };
