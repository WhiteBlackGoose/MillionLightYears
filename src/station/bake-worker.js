import { bakeRoom, solidsOf } from './bake.js';
let lamps, solids;
onmessage = ({ data }) => {
  if (data.lamps) { lamps = data.lamps; solids = solidsOf(data.solids); return; }
  const it = bakeRoom(data.room, lamps, solids); let r; do r = it.next(); while (!r.done);
  postMessage({ id: data.id, out: r.value }, Object.values(r.value).map(a => a?.buffer).filter(Boolean));
};
