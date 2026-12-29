import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Trace } from '../src/trace.js';
import { TraceLog } from '../lan/trace.mjs';
test('recorder: a stall with the work that made it, silence of the host, the pace', async () => {
  let t = 0; const out = [], r = new Trace({ send: o => out.push(o), look: () => ({ place: 'fly' }), now: () => t }); r.frame(900); assert.equal(out.length, 0);
  t = 5000; r.start({ gpu: 'x' }); r.begin(); t += 400; r.mark('render'); r.begin(); r.frame(410, 20); await new Promise(f => setTimeout(f, 350));
  const s = out.find(o => o.k === 'stall'); assert.equal(s.ms, 410); assert.deepEqual(s.work, { render: 400 }); assert.equal(s.place, 'fly');
  r.frame(16, 900); r.frame(16, 1400); r.frame(16, 30); assert.equal(out.find(o => o.k === 'quiet').ms, 1400); t += 11000; r.frame(16, 10); assert.equal(out.at(-1).k, 'pace');
});
test('recorder: the log keeps lines short and few', async () => {
  const f = join(mkdtempSync(join(tmpdir(), 'mly-')), 'a', 'trace.log'), l = new TraceLog(f), p = { id: 'a', name: 'Ann' };
  assert.ok(l.take(p, { t: 'trace', from: 'a', k: 'stall', ms: 3 }, 1e12)); assert.equal(l.take(p, { k: 'x'.repeat(5000) }, 1e12), false); for (let i = 0; i < 70; i++) l.take(p, { k: 'n' }, 1e12); assert.equal(l.take(p, { k: 'n' }, 1e12), false);
  await new Promise(r => setTimeout(r, 100)); const o = JSON.parse(readFileSync(f, 'utf8').split('\n').find(x => x.includes('stall'))); assert.equal(o.who, 'Ann'); assert.equal(o.ms, 3); assert.equal(o.t, undefined);
});
