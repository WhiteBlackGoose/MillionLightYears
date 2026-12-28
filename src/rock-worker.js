// Meshes chunks of broken rock (rock-core.js) off the main thread.
import { makeSolid, meshChunk } from './rock-core.js';
const solids = new Map();
onmessage = e => {
  const d = e.data;
  if (d.P) { if (solids.size > 24) solids.delete(solids.keys().next().value); solids.set(d.key, makeSolid(d.P)); return; }
  const s = solids.get(d.key);
  if (!s) { postMessage({ id: d.id, lost: true }); return; }
  const r = meshChunk(s, d.holes, d.o, d.cs, d.n, d.Rf);
  postMessage({ id: d.id, ...r }, r.empty ? [] : [r.pos.buffer, r.nor.buffer, r.aux.buffer, r.tile.buffer, r.idx.buffer, r.heat.buffer]);
};
