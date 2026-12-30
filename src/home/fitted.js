// Which rooms have fittings of their own (rooms.js, which only the worker loads).
const ALL = new Set(['quarters', 'life', 'workshop', 'refinery', 'garden', 'store', 'lab', 'hangar', 'medbay', 'spy', 'reactor']);
export const FITTED = t => ALL.has(t);
