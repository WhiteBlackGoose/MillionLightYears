import test from 'node:test';
import assert from 'node:assert/strict';
test('in a hidden tab loading goes on without timers and pictures', async () => {
  globalThis.document = { hidden: true }; const st = globalThis.setTimeout; const { tick } = await import('../src/loader.js'); let n = 0; globalThis.setTimeout = () => { throw Error('a throttled timer'); }; globalThis.requestAnimationFrame = () => { throw Error('no pictures there'); };
  const t = performance.now(); try { for (; n < 200; n++) await tick(); } finally { globalThis.setTimeout = st; } assert.equal(n, 200); assert.ok(performance.now() - t < 1000);
});
