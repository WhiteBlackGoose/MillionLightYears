import { bakeRoom } from './bake.js';
import { learn } from './surface.js';
import { piece } from './linings.js';
import { able } from '../home/afar.js';
onmessage = async ({ data }) => {
  if (data.shades) { learn(data.shades); return; } await able;
  const it = data.piece ? piece(data.piece, data.far, data.rich) : bakeRoom(data.room); let r; do r = it.next(); while (!r.done);
  postMessage({ id: data.id, out: r.value }, Object.values(r.value).map(a => a?.buffer).filter(Boolean));
};
