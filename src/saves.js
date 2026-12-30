// Earlier games. The game being played lives under its own key (main.js); when
// another one is started it moves in here, so nothing is ever overwritten.
// They sit in the browser's database: a dug-up planet makes a save megabytes
// large, and localStorage ends at five.
const OLD = 'afterlight-saves';
const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
export class Saves {
  // db: { all, put, delete }, all async.
  constructor(db = browserDB()) { this.db = db; }
  async list() { try { return (await this.db.all()).filter(e => e?.id && e.save).sort((a, b) => b.t - a.t); } catch { return []; } }
  // The new entry's id, null if there was nothing to keep, false if it could not be stored.
  // stay: a copy made on purpose; it is still there after it was loaded.
  async keep(save, now = Date.now(), stay = false) {
    if (!save) return null;
    const id = now.toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    try { await this.db.put({ id, t: now, save, ...(stay ? { stay: true } : {}) }); return id; } catch { return false; }
  }
  async rename(e, title) { try { await this.db.put({ ...e, save: { ...e.save, title: cleanTitle(title) } }); return true; } catch { return false; } }
  async drop(id) { try { await this.db.delete(id); return true; } catch { return false; } }
  // Entries of the first version, from localStorage.
  async adopt(store) {
    let old; try { old = JSON.parse(store.getItem(OLD)); } catch { } if (!Array.isArray(old)) return;
    try { for (const e of old) if (e?.id && e.save) await this.db.put(e); store.removeItem(OLD); } catch { }
  }
}
function browserDB() {
  let open;
  const tx = async (mode, f) => { open ??= (() => { const r = indexedDB.open('afterlight', 1); r.onupgradeneeded = () => r.result.createObjectStore('saves', { keyPath: 'id' }); return wait(r); })();
    const t = (await open).transaction('saves', mode), done = new Promise((ok, no) => { t.oncomplete = ok; t.onabort = t.onerror = () => no(t.error); }), r = f(t.objectStore('saves')); done.catch(() => { });
    const v = await wait(r); await done; return v; };
  return { all: () => tx('readonly', s => s.getAll()), put: e => tx('readwrite', s => s.put(e)), delete: id => tx('readwrite', s => s.delete(id)) };
}
export const cleanTitle = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 40) || undefined;
// What is being played there: its way of playing, the act and the name of the task (missions: story.js).
export function gameOf(save, missions = {}) {
  const w = save?.game?.world, mode = ['story', 'sandbox'].includes(w?.mode) ? w.mode : 'free'; if (mode !== 'story') return { mode, act: 0, task: '' };
  const on = Object.keys(w.on || {}).map(k => missions[k]).filter(m => m && !m.side), m = on[0] || Object.keys(w.done || {}).map(k => missions[k]).filter(m => m && !m.side).pop(); return { mode, act: m?.act || 1, task: m?.title || '' };
}
// Where a saved game stands, in a few words.
export function placeOf(save) {
  const a = save?.at; if (!a) return 'At the start';
  const body = a.landing?.body || a.excursion?.body || a.ref, on = a.state === 'walk' ? 'On foot, ' : a.state === 'landed' ? 'Landed, ' : '';
  return on + (body || a.star?.name || 'deep space');
}
