import { cook, lit, looked } from './cook.js';
import { able } from './afar.js';
onmessage = async ({ data }) => { await able; const id = data.key ?? data.probe ?? data; let r; try { r = data.key ? lit(data) : data.probe ? looked(id) : cook(data); } catch (e) { r = { id, probe: data.probe, error: String(e?.stack || e) }; } postMessage(r, Object.values(r).map(a => a?.buffer).filter(Boolean)); };
