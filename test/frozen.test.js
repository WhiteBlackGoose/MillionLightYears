import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('a frozen crew only stops its clock: no key, seat or step aboard asks about it', () => {
  const uses = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').split('\n').filter(l => /CREW\.frozen/.test(l));
  for (const l of uses) assert.match(l, /crewT|CREW\.calm|Crew, frozen/, l.slice(0, 90));
});
