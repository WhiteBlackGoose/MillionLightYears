import { cook } from './cook.js';
onmessage = ({ data }) => { let r; try { r = cook(data); } catch (e) { r = { id: data, error: String(e?.stack || e) }; } postMessage(r, Object.values(r).map(a => a?.buffer).filter(Boolean)); };
