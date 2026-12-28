// Earlier games. The game being played lives under its own key (main.js); when
// another one is started, it moves in here, so nothing is ever overwritten.
const KEY = 'afterlight-saves';
export function readSaves(store) { try { const a = JSON.parse(store.getItem(KEY)); return Array.isArray(a) ? a.filter(e => e?.id && e.save) : []; } catch { return []; } }
const write = (store, a) => { try { store.setItem(KEY, JSON.stringify(a)); return true; } catch { return false; } };
// Where a saved game stands, in a few words.
export function placeOf(save) {
  const a = save?.at; if (!a) return 'At the start';
  const body = a.landing?.body || a.excursion?.body || a.ref, on = a.state === 'walk' ? 'On foot, ' : a.state === 'landed' ? 'Landed, ' : '';
  return on + (body || a.star?.name || 'deep space');
}
// false when the browser has no room for it: then nothing was changed.
export function keepSave(store, save, now = Date.now()) {
  if (!save) return true;
  const all = readSaves(store), id = now.toString(36) + '-' + all.length;
  return write(store, [{ id, t: now, save }, ...all]);
}
export const dropSave = (store, id) => write(store, readSaves(store).filter(e => e.id !== id));
