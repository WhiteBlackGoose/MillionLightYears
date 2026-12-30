// Whose walls the body code (body.js, spacewalk.js, the cameras) feels: the ship's, or for the length of a call those of
// a station of one's own (home/hull.js). Null: the ship.
export const place = { now: null };
export function within(p, f) { const was = place.now; place.now = p; try { return f(); } finally { place.now = was; } }
