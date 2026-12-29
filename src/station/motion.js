// How cars and lifts move: soft at both ends, never faster than a rider can
// take, slower where the way bends. SI units.
export const GENTLE = { along: 30, across: 40, top: 80, soft: .7 };

// point(s): the way, s in metres 0..L. Gives { T, at(t) }, metres along it.
// First the highest speed allowed everywhere along the way, then that motion
// blurred over `soft` seconds, so that no push sets in or ends with a jolt.
export function gentleRide(point, L, { along, across, top, soft } = GENTLE) {
  const n = Math.max(8, Math.ceil(L / .4)), h = L / n, p = Array.from({ length: n + 1 }, (_, i) => point(i * h)), v = new Float64Array(n + 1).fill(top);
  for (let i = 1; i < n; i++) { const a = p[i].clone().sub(p[i - 1]).normalize(), b = p[i + 1].clone().sub(p[i]).normalize(), bend = Math.acos(Math.max(-1, Math.min(1, a.dot(b)))) / h; if (bend > 1e-3) v[i] = Math.min(top, Math.sqrt(across / bend)); }
  v[0] = v[n] = 0;
  for (let i = 1; i <= n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * along * h));
  for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * along * h));
  const time = [0]; for (let i = 1; i <= n; i++) time.push(time[i - 1] + 2 * h / (v[i] + v[i - 1]));
  const T0 = time[n]; let k = 1;
  const raw = t => { if (t <= 0) return 0; if (t >= T0) return L; while (k > 1 && time[k - 1] > t) k--; while (k < n && time[k] < t) k++; const d = t - time[k - 1], a = (v[k] - v[k - 1]) / (time[k] - time[k - 1]); return (k - 1) * h + v[k - 1] * d + a * d * d / 2; };
  const m = 24; // blur: a raised cosine
  return { T: T0 + soft, at(t) { if (t <= 0) return 0; if (t >= T0 + soft) return L; let s = 0; for (let j = 0; j < m; j++) { const u = (j + .5) / m; s += raw(t - soft * u) * (1 - Math.cos(2 * Math.PI * u)); } return s / m; } };
}

// A straight shaft: seconds for m metres at the most `along`, and the way
// 0..1 made good after a part u of that time, with its inverse.
export const liftTime = (m, along = 30) => Math.max(1.6, Math.sqrt(5.774 * m / along));
export const smooth = u => u * u * u * (u * (6 * u - 15) + 10);
export function unsmooth(x) { let a = 0, b = 1; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (smooth(m) < x) a = m; else b = m; } return (a + b) / 2; }
