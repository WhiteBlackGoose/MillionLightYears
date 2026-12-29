// Two people are never in one place: seats and guns take one each, and bodies
// step out of each other. Everybody moves only themselves. Plain numbers.
export const WIDE = .7; // m between two standing people
const TALL = 1.6;
// How far to step (dx, dy, dz) out of the others, or null. up: which way is up
// (null when afloat: then any way will do). mine/id: who gives way where to
// when both stand on the very same spot.
export function apart(p, others, up, mine = '') {
  let x = 0, y = 0, z = 0; for (const o of others) {
    let a = p.x - o.p.x, b = p.y - o.p.y, c = p.z - o.p.z; if (up) { const h = a * up.x + b * up.y + c * up.z; if (Math.abs(h) > TALL) continue; a -= up.x * h; b -= up.y * h; c -= up.z * h; }
    let l = Math.hypot(a, b, c); if (l >= WIDE) continue; const gap = WIDE - l;
    if (l < .02) { const u = up || { x: 0, y: 1, z: 0 }, k = Math.abs(u.x) < .8 ? [0, u.z, -u.y] : [-u.z, 0, u.x], s = mine < o.id ? -1 : 1; l = Math.hypot(...k); a = s * k[0]; b = s * k[1]; c = s * k[2]; }
    x += a / l * gap; y += b / l * gap; z += c / l * gap; }
  return x || y || z ? { x, y, z } : null;
}
export const inSeat = (seat, others) => others.find(o => o.sit && Math.hypot(o.p.x - seat.at.x, o.p.y - seat.at.y, o.p.z - seat.at.z) < .45) || null;
export const atGun = (n, others, roomOf) => others.find(o => o.gun && roomOf(o.p)?.id === 'turret' + n) || null;
// Both sat down in the same moment: one stays, the same one for everybody.
export const yields = (mine, other, host) => other === host || mine !== host && other < mine;
