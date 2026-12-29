// The game's files. Every version is a list path -> content hash; contents lie once each in blobs/.
// Files are only ever looked up in such a list, so no request can reach anything else on the disk.
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { watch } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile, rename, readdir, rm, stat } from 'node:fs/promises';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const UPSTREAM = 'https://million-light-years.wbg.gg/';
export const LIST = 'files.json';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', avif: 'image/avif', ico: 'image/x-icon', ogg: 'audio/ogg', mp3: 'audio/mpeg', wav: 'audio/wav', mp4: 'video/mp4', webm: 'video/webm', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', wasm: 'application/wasm', txt: 'text/plain; charset=utf-8', glb: 'model/gltf-binary' };
const zip = promisify(gzip), KEEP = 12, MAX_FILE = 64 * 1024 * 1024;
export const sha = b => createHash('sha256').update(b).digest('hex');
export const safePath = p => typeof p === 'string' && p.length < 200 && /^[\w@+-][\w.@+-]*(\/[\w@+-][\w.@+-]*)*$/.test(p);
export const cacheDir = (env = process.env, platform = process.platform) => join(platform === 'win32' ? env.LOCALAPPDATA || join(os.homedir(), 'AppData', 'Local') : platform === 'darwin' ? join(os.homedir(), 'Library', 'Caches') : env.XDG_CACHE_HOME || join(os.homedir(), '.cache'), 'million-light-years');
const save = async (file, data) => { const t = `${file}.${randomBytes(6).toString('hex')}.tmp`; await writeFile(t, data); await rename(t, file); };

// All files of a folder as {path: absolute path}; hidden files and CNAME are not part of the game.
export async function walk(dir) {
  const out = {};
  for (const e of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (!e.isFile()) continue;
    const f = join(e.parentPath ?? e.path, e.name), p = relative(dir, f).split(sep).join('/');
    if (safePath(p) && p !== 'CNAME' && p !== LIST) out[p] = f;
  }
  return out;
}

export class Site {
  constructor(dir, { onSwitch = () => {}, log = () => {} } = {}) { this.dir = dir; this.onSwitch = onSwitch; this.log = log; this.versions = []; this.zipped = new Map(); }
  get current() { return this.versions[0] ?? null; }
  get version() { return this.current?.version ?? null; }
  blob(h) { return join(this.dir, 'blobs', h); }
  async open() {
    await mkdir(join(this.dir, 'blobs'), { recursive: true });
    try {
      const list = JSON.parse(await readFile(join(this.dir, 'versions.json'), 'utf8'));
      const good = v => typeof v?.version === 'string' && v.files?.['index.html'] && Object.entries(v.files).every(([p, h]) => safePath(p) && /^[0-9a-f]{64}$/.test(h));
      this.versions = Array.isArray(list) ? list.filter(good) : [];
      const have = new Set(await readdir(join(this.dir, 'blobs')));
      if (this.current && !Object.values(this.current.files).every(h => have.has(h))) this.versions[0].etag = null, this.broken = true;
    } catch { this.versions = []; }
    return this;
  }
  async put(data) { const h = sha(data), f = this.blob(h); if ((await stat(f).catch(() => null))?.size !== data.length) await save(f, data); return h; }
  keep() { return save(join(this.dir, 'versions.json'), JSON.stringify(this.versions)); }
  async adopt(v) {
    const before = this.version, again = before === v.version;
    this.versions = [v, ...this.versions.filter(o => o.version !== v.version)].slice(0, KEEP); this.broken = false;
    await this.keep(); await this.prune();
    if (!again) this.onSwitch(v.version, before);
  }
  async prune() {
    const used = new Set(this.versions.flatMap(v => Object.values(v.files))), old = Date.now() - 3600e3;
    for (const h of this.zipped.keys()) if (!used.has(h)) this.zipped.delete(h);
    for (const f of await readdir(join(this.dir, 'blobs'))) if (!used.has(f)) { const p = join(this.dir, 'blobs', f); if ((await stat(p).catch(() => null))?.mtimeMs < old) await rm(p, { force: true }); }
  }
  // Newest first; pages opened before an update still find their old assets.
  find(path) { const cur = this.current; if (!cur) return null; if (Object.hasOwn(cur.files, path)) return cur.files[path]; if (path.startsWith('assets/')) for (const v of this.versions) if (Object.hasOwn(v.files, path)) return v.files[path]; return null; }
  async missing() { return null; }
  async serve(req, res) {
    let path; try { path = decodeURIComponent(req.url.split(/[?#]/)[0]).replace(/^\//, '') || 'index.html'; } catch { path = ''; }
    if (!this.current) { res.writeHead(503, { 'content-type': TYPES.html, 'retry-after': '5', 'cache-control': 'no-store' }); return res.end('<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="4"><title>1.000.000 Light Years</title><body style="background:#050409;color:#ddd;font:16px sans-serif;display:grid;place-items:center;height:95vh">The game is still being fetched, one moment …'); }
    const h = safePath(path) ? this.find(path) ?? await this.missing(path) : null;
    let data = null; if (h) data = await readFile(this.blob(h)).catch(() => null);
    if (!data) { res.writeHead(404, { 'content-type': TYPES.txt }); return res.end('Not found'); }
    const type = TYPES[extname(path).slice(1).toLowerCase()] ?? 'application/octet-stream', head = { 'content-type': type, etag: `"${h.slice(0, 32)}"`, 'x-content-type-options': 'nosniff', vary: 'accept-encoding', 'cache-control': path.startsWith('assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' };
    if ((req.headers['if-none-match'] ?? '').includes(head.etag)) { res.writeHead(304, head); return res.end(); }
    if (/^(text|application\/json|image\/svg)/.test(type) && data.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
      if (!this.zipped.has(h)) this.zipped.set(h, await zip(data));
      data = this.zipped.get(h); head['content-encoding'] = 'gzip';
    }
    head['content-length'] = data.length; res.writeHead(200, head); res.end(data);
  }
  close() {}
}

class Gone extends Error {}
// The newest published version, kept in the cache.
export class Published extends Site {
  constructor(dir, { url = UPSTREAM, every = 30000, seeds = null, ...rest } = {}) { super(dir, rest); this.url = url; this.every = every; this.seeds = seeds; this.asked = new Map(); }
  async get(path, { etag, bust } = {}) {
    const u = new URL(path, this.url); if (bust) u.searchParams.set('v', bust);
    const r = await fetch(u, { headers: etag ? { 'if-none-match': etag } : {}, cache: 'no-store', signal: AbortSignal.timeout(60000) });
    if (r.status === 304) return { same: true };
    if (r.status === 404 || r.status === 410) { await r.body?.cancel(); throw new Gone(path); }
    if (!r.ok) { await r.body?.cancel(); throw new Error(`${path}: ${r.status}`); }
    const parts = []; let n = 0; for await (const c of r.body) { n += c.length; if (n > MAX_FILE) throw new Error(`${path}: too large`); parts.push(c); }
    return { data: Buffer.concat(parts), etag: r.headers.get('etag') };
  }
  async start() { await this.open(); this.first = this.poll(); this.timer = setInterval(() => this.poll(), this.every); this.timer.unref(); return this; }
  poll() { return this.busy ??= this.look().then(() => { this.offline = false; }, e => { const why = e.cause?.code ?? e.message; if (this.offline !== why) this.log(`Could not fetch the newest version (${why}); ${this.current ? 'going on with the saved one' : 'trying again'}.`); this.offline = why; }).finally(() => { this.busy = null; }); }
  async look() {
    const cur = this.current, r = await this.get('', { etag: this.broken ? null : cur?.etag });
    if (r.same) return;
    const html = r.data, page = sha(html), bust = page.slice(0, 12);
    let list = null;
    try { list = JSON.parse(await this.get(LIST, { bust: sha(r.etag ?? page).slice(0, 12) }).then(x => x.data.toString())); } catch (e) { if (!(e instanceof Gone) && !(e instanceof SyntaxError)) throw e; }
    const files = {}, entries = list?.files && typeof list.files === 'object' ? Object.entries(list.files).filter(([p, h]) => safePath(p) && /^[0-9a-f]{64}$/.test(h)) : null;
    if (entries) {
      // The list says exactly what belongs together; a half-spread update fails here and is tried again.
      if (list.files['index.html'] !== page) throw new Error('the new version is not complete yet');
      const have = new Set(await readdir(join(this.dir, 'blobs'))); await this.put(html);
      await each(entries, 8, async ([p, h]) => { if (!have.has(h) && h !== page && await this.put((await this.get(p, { bust: h.slice(0, 12) })).data) !== h) throw new Error(`${p}: not the announced content`); files[p] = h; });
    } else {
      if (cur && !this.broken && cur.files['index.html'] === page) { cur.etag = r.etag; return this.keep(); }
      await this.crawl(html, files, bust);
    }
    const version = sha(JSON.stringify(Object.entries(files).filter(([p]) => entries || p === 'index.html').sort())).slice(0, 12);
    await this.adopt({ version, etag: r.etag, listed: !!entries, files });
  }
  // Without a list: follow the names in the page, its scripts and styles, and take the public files we know of.
  async crawl(html, files, bust) {
    files['index.html'] = await this.put(html);
    const done = new Set(['index.html']); let todo = [];
    const add = (p, must) => { if (safePath(p) && !done.has(p)) { done.add(p); todo.push([p, must]); } };
    for (const m of html.toString().matchAll(/(?:src|href)="(?:\.?\/)?([^":?#]+\.\w+)"/g)) add(m[1], true);
    for (const p of this.seeds ?? Object.keys(await walk(join(ROOT, 'public')).catch(() => ({})))) add(p, false);
    while (todo.length) {
      const now = todo; todo = [];
      await each(now, 8, async ([p, must]) => {
        let data; try { ({ data } = await this.get(p, { bust })); } catch (e) { if (e instanceof Gone && !must) return; throw e; }
        files[p] = await this.put(data);
        if (!/\.(js|css)$/.test(p)) return;
        for (const m of data.toString().matchAll(/[\w.@+-]+-[\w-]{8}\.(?:js|css|woff2?|wasm|webp|png|jpg|svg|ogg|json|glb)\b/g)) add('assets/' + m[0], false);
      });
    }
  }
  // A file the crawl could not know about: ask for it once and keep it with this version.
  async missing(path) {
    const cur = this.current; if (cur.listed || path === LIST) return null;
    const last = this.asked.get(path); if (last && (last.p || Date.now() - last.at < 300e3)) return last.p ?? null;
    if (this.asked.size > 500) this.asked.clear();
    const e = { at: Date.now() }; this.asked.set(path, e);
    e.p = this.get(path, { bust: cur.version }).then(async r => { const h = await this.put(r.data); cur.files[path] = h; await this.keep(); return h; }, () => null).finally(() => { e.p = null; });
    return e.p;
  }
  close() { clearInterval(this.timer); }
}

async function each(list, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; try { await fn(list[k]); } catch (e) { i = list.length; throw e; } } })); }

// The working copy, built into a temporary folder, again whenever its sources change.
export class Local extends Site {
  constructor(root = ROOT, opts = {}) { super(null, opts); this.root = root; }
  async start() {
    try { this.vite = join(dirname(createRequire(join(this.root, 'package.json')).resolve('vite/package.json')), 'bin', 'vite.js'); } catch { throw new Error('--local needs the project with its packages: run npm install first'); }
    this.dir = await mkdtemp(join(os.tmpdir(), 'million-light-years-')); await this.open();
    await (this.first = this.build());
    const again = () => { clearTimeout(this.wait); this.wait = setTimeout(() => this.build(), 500); };
    this.watchers = [];
    for (const [p, recursive] of [['src', true], ['public', true], ['.', false]]) try {
      const w = watch(join(this.root, p), { recursive }, (_, f) => { if (p !== '.' || ['index.html', 'vite.config.js', 'package.json'].includes(f)) again(); }); w.on('error', () => {}); this.watchers.push(w);
    } catch { /* no such folder */ }
    return this;
  }
  build() { if (this.busy) { this.more = true; return this.busy; } return this.busy = this.run().catch(e => this.log(`Build failed, the last good one stays:\n${e.message}`)).finally(() => { this.busy = null; if (this.more && !this.closed) { this.more = false; this.build(); } }); }
  async run() {
    const out = join(this.dir, 'dist');
    await new Promise((ok, no) => {
      const c = this.child = spawn(process.execPath, [this.vite, 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { cwd: this.root, stdio: ['ignore', 'pipe', 'pipe'] });
      try { os.setPriority(c.pid, 10); } catch { /* not allowed */ }
      let text = ''; for (const s of [c.stdout, c.stderr]) s.on('data', d => { text = (text + d).slice(-4000); });
      c.on('error', no); c.on('close', code => code ? no(new Error(text || `vite ended with ${code}`)) : ok());
    });
    const files = {}; for (const [p, f] of Object.entries(await walk(out))) files[p] = await this.put(await readFile(f));
    if (!files['index.html']) throw new Error('no index.html in the build');
    await this.adopt({ version: sha(JSON.stringify(Object.entries(files).sort())).slice(0, 12), files });
  }
  close() { this.closed = true; clearTimeout(this.wait); for (const w of this.watchers ?? []) w.close(); this.child?.kill(); if (this.dir) return rm(this.dir, { recursive: true, force: true }); }
}
