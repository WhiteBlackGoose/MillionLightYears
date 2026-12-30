// The finished parts of rooms (cook.js): asked for by name, there a little later, kept for the whole visit.
import * as THREE from 'three';
const store = new Map(), lit = new Map(), asked = new Set(), waiting = []; let crew = null, busy = 0;
// What the light has to know of each part, worked out once for all.
const seen = new Map();
const serve = r => { if (r.probe) { if (r.error) console.error('room light', r.probe, r.error); seen.set(r.probe, r.error ? { surf: new Float32Array(0), lamps: [] } : { surf: r.surf, lamps: r.lamps }); return; } if (r.light) { asked.delete(r.id); lit.set(r.id, r); if (lit.size > 80) lit.delete(lit.keys().next().value); return; } if (r.error) { console.error('room part', r.id, r.error); store.set(r.id, { bad: true }); return; } const g = new THREE.BufferGeometry(), A = (n, a, s, norm = false) => g.setAttribute(n, new THREE.BufferAttribute(a, s, norm)), F = (n, a, s) => g.setAttribute(n, new THREE.Float16BufferAttribute(a, s));
  A('position', r.p, 3); A('normal', r.normal, 4, true); F('color', r.color, 3); F('lit', r.lit, 2); F('edge', r.edge, 4); A('stuff', r.stuff, 1); g.boundingBox = new THREE.Box3(new THREE.Vector3(...r.box.slice(0, 3)), new THREE.Vector3(...r.box.slice(3)));
  let s = null; if (r.sp) { s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(r.sp, 3)); s.setAttribute('uv', new THREE.BufferAttribute(r.suv, 2)); } store.set(r.id, { g, s }); };
// Half of the workers see to the light first, half to the shapes, so that neither waits for all of the other.
const next = w => { const i = waiting.findIndex(q => typeof q === 'string' === !w.light), id = waiting.splice(Math.max(0, i), 1)[0]; if (id === undefined) { w.idle = true; return; } w.idle = false; busy++; if (id.key) { id.known = new Map(id.parts.map(q => [q.id, seen.get(q.id)])); } w.postMessage(id); };
// The part, or null while it is being made.
export function part(id) { const q = store.get(id); if (q) return q.g || q.bad ? q : null; store.set(id, {}); waiting.push(id);
  hire(); return null; }
// The light of a cell (glow.js), likewise. job(): what is in it (cook.js, lit). What is no longer asked for is not worked out.
export function light(key, job) { const q = lit.get(key) || store.get(key); if (q) return q; if (asked.has(key) || asked.size > crewSize) return null; const j = job(); let ready = true; for (const { id } of j.parts) { const p = seen.get(id); if (p) continue; if (p === undefined) { seen.set(id, null); waiting.push({ probe: id }); hire(); } ready = false; } if (ready) { asked.add(key); waiting.push({ key, ...j }); hire(); } return null; }
const crewSize = Math.max(1, Math.min(8, ((globalThis.navigator?.hardwareConcurrency || 4) >> 1) - 1));
function hire() {
  crew ||= Array.from({ length: crewSize }, (_, i) => { const w = new Worker(new URL('./cook-worker.js', import.meta.url), { type: 'module' }); w.idle = true; w.light = i % 2 === 1; w.onmessage = e => { busy--; serve(e.data); next(w); }; w.onerror = e => { busy--; console.error('room worker', e.message); }; return w; });
  const w = crew.find(w => w.idle); if (w) next(w); }
export const cooking = () => busy + waiting.length;
