// The game as the studio sees it. shoot.mjs starts it.
import { fileURLToPath } from 'node:url';
import base from '../vite.config.js';
import studio from './patches.mjs';
const root = fileURLToPath(new URL('..', import.meta.url));
export default { ...base, root, cacheDir: root + 'node_modules/.vite-studio', plugins: [studio], server: { host: '127.0.0.1', port: 5178, hmr: false, watch: null } };
