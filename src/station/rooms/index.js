import { habitat } from './habitat.js';
import { technical } from './technical.js';
// Each module exports { roomId: (k, station) => void }.
export function* furnish(kits, station) { for (const set of [habitat, technical]) for (const [id, f] of Object.entries(set)) { f(kits[id], station); yield; } }
