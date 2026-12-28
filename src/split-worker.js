// Connectivity of a hit body (split.js components) off the main thread.
import { components } from './split.js';
const cache = new Map();
onmessage = e => {
  const { id, key, P, R, hMax, holes, F } = e.data;
  let b = cache.get(key);
  if (!b || b.R !== R) { b = { P, R, hMax }; cache.set(key, b); if (cache.size > 8) cache.delete(cache.keys().next().value); }
  b.changes = { holes };
  let res = null;
  try { res = components(b, F); } catch (err) { res = null; }
  if (!res) { postMessage({ id, res: null }); return; }
  const comps = res.comps.map(c => ({ ...c, c: c.c.toArray(), contact: c.contact ? c.contact.toArray() : null }));
  postMessage({ id, res: { ...res, comps } }, [res.labels.buffer]);
};
