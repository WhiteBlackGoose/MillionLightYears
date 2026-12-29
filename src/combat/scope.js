// What the defence hub sees: every contact by its true bearing, near ones
// spread out, far ones pressed to the rim. Pure numbers; drawing: hubs.js.
export const FAR = 20000, NEAR = 6500; // m: the rim of the picture; a hostile inside this is an alarm
// 0..1 from the middle for a distance: 500 m is a fifth out, the rim is FAR.
export const spread = d => Math.min(1, Math.log1p(Math.max(0, d) / 350) / Math.log1p(FAR / 350));
// list: [{ x, y, z, hostile, far }] in ship metres (y to the nose).
export function survey(list) {
  let near = null, hostile = 0; for (const c of list) { c.d = Math.hypot(c.x, c.y, c.z); if (c.hostile) { hostile++; if (!near || c.d < near.d) near = c; } }
  return { list: list.sort((a, b) => a.d - b.d), hostile, near, alarm: !!near && near.d < NEAR };
}
const S3 = Math.sqrt(3);
// A round scope from above the nose: x right, z down. t: seconds.
export function drawScope(g, w, h, t, s, blink) {
  const cx = h * .5 + 6, cy = h / 2, R = h * .45, red = s.alarm, line = red ? '#ff5a48' : s.hostile ? '#ffb45a' : '#5fe0c0';
  if (red && blink) { g.fillStyle = '#5c0d0a'; g.fillRect(0, 0, w, h); }
  g.lineWidth = 1.5; g.strokeStyle = line; g.globalAlpha = .4; for (const d of [500, 2000, 6500, FAR]) { g.beginPath(); g.arc(cx, cy, R * spread(d), 0, 6.3); g.stroke(); }
  g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
  const a = t * 1.7; for (let i = 0; i < 14; i++) { g.globalAlpha = .2 * (1 - i / 14); g.fillStyle = line; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a - (i + 1) * .06, a - i * .06); g.fill(); }
  g.globalAlpha = 1; g.fillStyle = '#e8fbff'; g.beginPath(); g.arc(cx, cy, 3.5, 0, 6.3); g.fill();
  for (const c of s.list) { const l = c.d || 1, r = R * spread(c.d), x = cx + c.x / l * r, y = cy + c.z / l * r, k = c.far ? 3 : 5; g.globalAlpha = c.far ? .55 : 1; g.fillStyle = c.hostile ? (blink ? '#ffd0c8' : '#ff3b2a') : '#8fd0ff';
    g.beginPath(); if (c.hostile) { g.moveTo(x, y - k * 1.3); g.lineTo(x + k * S3 / 1.6, y + k * .8); g.lineTo(x - k * S3 / 1.6, y + k * .8); } else g.arc(x, y, k * .7, 0, 6.3); g.fill(); }
  // Only what counts: how many, how near.
  g.globalAlpha = 1; g.textAlign = 'center'; g.fillStyle = line; const tx = (cx + R + w) / 2; g.font = `600 ${h * .34 | 0}px sans-serif`; g.fillText(String(s.hostile), tx, h * .47);
  if (s.near) { g.font = `500 ${h * .13 | 0}px sans-serif`; g.fillText((s.near.d / 1000).toFixed(1) + ' km', tx, h * .68); }
}
