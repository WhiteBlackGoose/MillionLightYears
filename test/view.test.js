import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { chaseView } from '../src/chase-camera.js';

const up = new Vector3(0, 1, 0), forward = new Vector3(0, 0, -1);
const body = { R: 1000, pos: new Vector3(), terrain: { height: () => 0, raw: () => 0 } };
const contacts = { collide: () => null };
const rover = pov => ({ pos: new Vector3(0, 1001.75, 0), rover: true, pov, pitch: 0, hoverUp: up.clone(), riderEye: pov ? new Vector3(.1, 1001.4, -.2) : null });

test('V in the rover: from the rider\'s eye, looking ahead', () => {
  const v = chaseView(rover(true), body, up, forward, contacts, 1 / 60);
  assert.ok(v.pov && v.position.distanceTo(new Vector3(.1, 1001.4, -.2)) < 1e-9);
  assert.ok(v.look.dot(forward) > .95);
});
test('chase view in the rover stays behind it', () => {
  const v = chaseView(rover(false), body, up, forward, contacts, 1 / 60);
  assert.ok(!v.pov && v.position.z > 4);
});
import { strutReach } from '../src/landing.js';
test('a leaning leg reaches the ground on level, falling and rising ground', () => {
  const lean = .62;
  for (const slope of [0, -.2, -.45, .15]) for (const drop of [-.1, 0, .3]) {
    const gap = e => drop - e * Math.cos(lean) - slope * e * Math.sin(lean);
    const e = strutReach(gap);
    assert.ok(Math.abs(gap(e)) < .003, `slope ${slope} drop ${drop}: ${gap(e)}`);
  }
  assert.equal(strutReach(() => 9), 1.5);
  assert.equal(strutReach(() => -9), -.45);
});
