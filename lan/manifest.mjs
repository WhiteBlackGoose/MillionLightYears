// After a build: writes files.json into it, the list of all files with their hashes, so that LAN servers can take over a version complete.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { walk, sha, LIST } from './site.mjs';

const dir = process.argv[2] ?? 'dist', files = {};
for (const [p, f] of Object.entries(await walk(dir)).sort(([a], [b]) => a < b ? -1 : 1)) files[p] = sha(await readFile(f));
await writeFile(join(dir, LIST), JSON.stringify({ files }));
console.log(`${LIST}: ${Object.keys(files).length} files`);
