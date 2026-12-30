import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
test('nothing clicks a button that is not there any more', () => {
  const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), src = read('src/main.js'), html = read('index.html');
  for (const [, id] of src.matchAll(/\$\('#([\w-]+)'\)\.click\(\)/g)) assert.ok(html.includes(`id="${id}"`) || src.includes(`id="${id}"`), id);
});
