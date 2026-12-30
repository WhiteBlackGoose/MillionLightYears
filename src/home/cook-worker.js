import { cook, lit } from './cook.js';
onmessage = ({ data }) => { const id = data.key ?? data; let r; try { r = data.key ? lit(data) : cook(data); } catch (e) { r = { id, error: String(e?.stack || e) }; } postMessage(r, Object.values(r).map(a => a?.buffer).filter(Boolean)); };
