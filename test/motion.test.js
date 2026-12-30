import test from 'node:test';
import assert from 'node:assert/strict';
import { STOPS, NODES, VOLS, volDist } from '../src/station/plan.js';
import { startRide, stepRide, ridePoint } from '../src/station/aboard.js';
import { newBody } from '../src/station/body.js';
import { smooth, unsmooth, liftTime } from '../src/station/motion.js';
test('every transit ride is gentle, ends at its stop and stays inside the ship', () => {
  let slow = 0, worst = 0, sum = 0, n = 0;
  for (const a of STOPS) for (const b of STOPS) { if (a === b) continue;
    const I = newBody(); I.buck = false; I.p.copy(NODES[a].p); const R = startRide(I, b); assert.ok(R, a + ' ' + b); slow = Math.max(slow, R.T); sum += R.T; n++;
    for (let s = 0; s <= R.L; s += .5) { const p = ridePoint(R, s), d = Math.min(...VOLS.map(v => volDist(v, p.x, p.y, p.z))); assert.ok(d < -.35, `${a} ${b} ${s}: ${d}`); }
    const at = [], h = .05; for (let t = 0; t <= R.T + h; t += h) at.push(ridePoint(R, R.go.at(t)).clone());
    for (let i = 1; i < at.length - 1; i++) worst = Math.max(worst, at[i + 1].clone().add(at[i - 1]).addScaledVector(at[i], -2).length() / h / h);
    let end = false; for (let i = 0; i < 2000 && !end; i++) end = stepRide(I, 1 / 60); assert.ok(end && I.p.distanceTo(NODES[b].p) < .01); }
  console.log(`longest ${slow.toFixed(1)} s, mean ${(sum / n).toFixed(1)} s, strongest ${worst.toFixed(1)} m/s²`);
  assert.ok(worst < 75, 'strongest ' + worst); assert.ok(slow < 11.5, 'longest ' + slow);
});
test('the glass lift: inverse and time', () => { for (const x of [0, 1e-6, .2, .5, .93, 1]) assert.ok(Math.abs(smooth(unsmooth(x)) - x) < 1e-9); assert.ok(liftTime(50) > 2.5 && liftTime(50) < 3.5); });
test('a ride begins from wherever one has drifted to since the menu was opened', () => {
  const [a, b] = STOPS, I = newBody(); I.buck = false; I.p.copy(NODES[a].p); I.p.x += 2.6; I.p.y += .8; const was = I.p.clone();
  assert.equal(startRide(I, b), null); assert.ok(startRide(I, b, { from: a })); stepRide(I, 1 / 60); assert.ok(I.p.distanceTo(was) < .1, 'no jump');
  let end = false; for (let i = 0; i < 2000 && !end; i++) end = stepRide(I, 1 / 60); assert.ok(end && I.p.distanceTo(NODES[b].p) < .01);
});
