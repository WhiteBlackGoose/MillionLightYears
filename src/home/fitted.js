// Which rooms have fittings of their own (rooms.js, which only the worker loads).
const ALL = new Set(['quarters', 'life', 'workshop', 'refinery', 'garden', 'store', 'lab', 'hangar', 'medbay', 'spy', 'reactor']);
export const FITTED = t => ALL.has(t);
// Where the matter leaves the building tool (goods.js), in its own metres.
export const BUILDER_TIP = [0, .061, -.244];
