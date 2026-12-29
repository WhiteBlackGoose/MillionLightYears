// node studio/shoot.mjs <scene.json> [--draft] [--sites 0,1,2] [--set key=value ...] [--search] [--out folder]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname), A = process.argv.slice(2), opt = k => { const i = A.indexOf('--' + k); return i < 0 ? null : A[i + 1]; }, has = k => A.includes('--' + k);
const local = JSON.parse(fs.readFileSync(here + '/local.json')); // { playwright, chromium }: this machine's paths, not in git
const { chromium } = createRequire(import.meta.url)(local.playwright);
const name = path.basename(A[0], '.json'), o = JSON.parse(fs.readFileSync(A[0])); A.forEach((a, i) => { if (a !== '--set') return; const [k, v] = A[i + 1].split('='), ks = k.split('.'); let t = o; while (ks.length > 1) t = t[ks.shift()]; t[ks[0]] = JSON.parse(v); });
const out = path.resolve(opt('out') || here + '/out'), SF = `${here}/sites/${name}.json`, draft = has('draft'); fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(here + '/sites', { recursive: true });
const T = Date.now(), log = (...a) => console.log(((Date.now() - T) / 1000 | 0) + 's', ...a);
const { createServer } = await import('vite'), web = await createServer({ configFile: here + '/vite.config.mjs', logLevel: 'error' }); await web.listen(); // a fresh server each run: edits always count
const url = web.resolvedUrls.local[0];
const b = await chromium.launch({ executablePath: local.chromium, headless: true, args: ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: draft ? { width: 1280, height: 800 } : { width: 1440, height: 900 }, deviceScaleFactor: draft ? 1 : 3 }), wait = ms => p.waitForTimeout(ms);
p.on('pageerror', e => log('ERROR', e.stack.slice(0, 400))); p.on('console', m => { if (/error/i.test(m.text()) && !/KHR/.test(m.text())) log('console', m.text().slice(0, 900)); });
await p.addInitScript(seed => { localStorage.setItem('afterlight-tut', '1'); localStorage.setItem('afterlight-graphics', 'Quality'); localStorage.setItem('afterlight-2', JSON.stringify({ seed })); localStorage.setItem('afterlight-hostiles', '{"on":false}'); }, o.seed);
const rig = (f, ...a) => p.evaluate(async ([f, a]) => (await import('/studio/rig.js'))[f](...a), [f, a]), frames = n => p.evaluate(n => new Promise(r => { const f = () => n-- > 0 ? requestAnimationFrame(f) : r(); f(); }), n);
try {
  await p.goto(url); await p.waitForFunction(() => window.__g?.title, null, { timeout: 40000 }); await wait(600);
  log(await p.evaluate(async kind => { const { findPlaces } = await import('/src/title.js'), d = findPlaces(__g.stars.marks).find(x => x.kind === kind); __g.begin(true, { ...d, how: 'walk' }); return d.name; }, o.world));
  await p.waitForFunction(() => __g.mode === 'flight' && !__g.warp, null, { timeout: 60000, polling: 200 }); await p.addStyleTag({ content: '#hud,#solar,#fps,body>*:not(canvas):not(:has(canvas)){display:none!important}' });
  await p.evaluate(() => { __g.wx = { k: 'clear', i: 1 }; }); if (!draft) log('size', await p.evaluate(() => __g.best(3, 4)));
  await p.waitForFunction(() => __g.P.state === 'walk' && __g.nb?.terrain && __g.alt < 200, null, { timeout: 20000 }); await wait(800);
  let sites = fs.existsSync(SF) && !has('search') ? JSON.parse(fs.readFileSync(SF)) : null;
  if (!sites) { const r = await rig(o.D ? 'hills' : 'search', o, +(opt('seconds') || 30) * 1000); log('searched', r.tried, 'hits', r.hits, JSON.stringify(r.why)); sites = r.pick; fs.writeFileSync(SF, JSON.stringify(sites, null, 1)); }
  for (const i of (opt('sites') || String(o.site ?? 0)).split(',').map(Number)) {
    const s = sites[i]; if (!s) continue; const id = `${name}-${i}`; log(id, JSON.stringify({ D: s.D, back: s.back, up: s.up, green: s.green, hide: s.hide, ridges: s.ridges, hidden: s.hidden }));
    await rig('land', s); await wait(300); await rig('dress', s, o); await p.waitForFunction(() => __g.props.sets.some(x => x.studio), null, { timeout: 15000 }); await wait(500);
    const r = await rig('rock'); if (!r) { log('no level place on the rock'); continue; } log('rock', JSON.stringify(r));
    await wait(400); await rig('stand'); await wait(draft ? 2500 : 4000);
    // Until the grass has finished growing: no more blades for a second and a half.
    for (let last = -1, k = 0; k < 20; k++) { const n = await p.evaluate(() => __g.props.grass?.layers.reduce((a, l) => a + l.next.concat(l.active).filter(b => !b.data).length * 1e6 + l.geo.instanceCount, 0)); if (n === last) break; last = n; await wait(1500); }
    log('feet', JSON.stringify(await rig('settle'))); await frames(4); for (let k = 0; k < 4; k++) { await rig('touch'); await frames(3); }
    fs.writeFileSync(`${out}/${id}.json`, JSON.stringify({ ...await rig('facts'), site: i, scene: o }));
    await p.screenshot({ path: `${out}/${id}.png` }); if (!draft) execFileSync('python3', ['-c', "import sys;from PIL import Image;f=sys.argv[1];Image.open(f).convert('RGB').resize((2880,1800),Image.LANCZOS).save(f)", `${out}/${id}.png`]); // drawn at 4320x2700: smooth edges in the mist too
    log('picture', `${out}/${id}.png`);
    await rig('freeze', true); if (!draft) await p.evaluate(() => __g.best(1, 4)); const plants = 'grass trees plants stones ';
    for (const [k, h] of [['full', ''], ['figure', 'figure'], ['ship', 'ship'], ['trees', 'trees'], ['grass', 'grass'], ['ground', 'ground grass'], ['bare', plants], ['bare-figure', plants + 'figure'], ['only', plants + 'boulder ground figure'], ['only-ship', plants + 'boulder ground figure ship']]) { await rig('without', h); await frames(3); await p.screenshot({ path: `${out}/.${id}-${k}.png`, scale: 'css' }); }
    await rig('without', ''); await rig('freeze', false); if (!draft) await p.evaluate(() => __g.best(3, 4)); console.log(execFileSync('python3', [here + '/check.py', out, id]).toString());
  }
} catch (e) { log('FAILED', e.stack.slice(0, 600)); } finally { await b.close(); await web.close(); process.exit(); }
