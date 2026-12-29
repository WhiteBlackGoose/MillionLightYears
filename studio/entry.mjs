// node studio/entry.mjs [--full] [--only 0,2] [--out folder]: the ship at the edge of the atmosphere, on its way
// straight down. The planet is on the left, space on the right, so the ship lies level in the picture.
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process';
const here = path.dirname(new URL(import.meta.url).pathname), A = process.argv.slice(2), opt = k => { const i = A.indexOf('--' + k); return i < 0 ? null : A[i + 1]; }, full = A.includes('--full');
const local = JSON.parse(fs.readFileSync(here + '/local.json')), { chromium } = createRequire(import.meta.url)(local.playwright), L = JSON.parse(fs.readFileSync(here + '/entry.json')), out = path.resolve(opt('out') || here + '/out'); fs.mkdirSync(out, { recursive: true });
const { createServer } = await import('vite'), web = await createServer({ configFile: here + '/vite.config.mjs', logLevel: 'error' }); await web.listen(); const T = Date.now(), log = (...a) => console.log(((Date.now() - T) / 1000 | 0) + 's', ...a);
const b = await chromium.launch({ executablePath: local.chromium, headless: true, args: ['--enable-gpu', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: full ? { width: 1440, height: 900 } : { width: 1280, height: 800 }, deviceScaleFactor: full ? 3 : 1 }), wait = ms => p.waitForTimeout(ms); p.on('pageerror', e => log('ERROR', e.stack.slice(0, 300)));
await p.addInitScript(seed => { localStorage.setItem('afterlight-tut', '1'); localStorage.setItem('afterlight-graphics', 'Quality'); localStorage.setItem('afterlight-2', JSON.stringify({ seed })); localStorage.setItem('afterlight-hostiles', '{"on":false}'); }, L.seed);
try {
  await p.goto(web.resolvedUrls.local[0]); await p.waitForFunction(() => window.__g?.title, null, { timeout: 40000 }); await wait(600);
  log(await p.evaluate(async k => { const { findPlaces } = await import('/src/title.js'), d = findPlaces(__g.stars.marks).find(x => x.kind === k); __g.begin(true, { ...d, how: 'far' }); return d.name; }, L.world));
  await p.waitForFunction(() => __g.mode === 'flight' && !__g.warp && __g.nb?.terrain, null, { timeout: 60000, polling: 200 }); await p.addStyleTag({ content: '#hud,#solar,#fps,body>*:not(canvas):not(:has(canvas)){display:none!important}' }); if (full) await p.evaluate(() => __g.best(3, 4));
  for (const i of (opt('only') || L.shots.map((_, i) => i).join()).split(',').map(Number)) {
    log(i, JSON.stringify(await p.evaluate(o => {
      const g = __g, B = g.nb, V = g.P.pos.constructor, Q = g.P.q.constructor, s = B.sunDir.clone(), a0 = new V(0, 1, 0).cross(s).normalize(), rad = Math.PI / 180;
      const u = s.clone().applyAxisAngle(a0, -(90 - o.sun) * rad).applyAxisAngle(s, o.place * rad), h = B.atm.top * o.height; // sun: its height over the horizon there
      const t = s.clone().addScaledVector(u, -s.dot(u)).normalize().negate().applyAxisAngle(u, o.round * rad), look = t.clone().applyAxisAngle(u.clone().cross(t).normalize(), o.pan * rad), right = u.clone().addScaledVector(look, -u.dot(look)).normalize(), up = right.clone().cross(look);
      g.ship.setArray(-1, false); (window.__studio ??= {}).heat = o.heat || 0; const nose = u.clone().multiplyScalar(o.nose), belly = look.clone().applyAxisAngle(u, o.roll * rad).addScaledVector(nose, 0), M = new Q(), z = nose.clone().negate(), y = belly.addScaledVector(z, -belly.dot(z)).normalize().negate(), x = y.clone().cross(z);
      const m = g.cam.matrixWorld.clone().makeBasis(x, y, z); M.setFromRotationMatrix(m);
      const ph = () => { const P = g.P; P.state = 'fly'; P.w = 0; P.thr = 0; P.pos.copy(B.pos).addScaledVector(u, B.R + h); P.q.copy(M); g.ACC.set(0, 0, o.burn ? -.75 : 0); g.GH.acc.set(0, 0, 0); g.plasma.scale.set(.5, .8, 1.2); g.plasma.position.z = 0; return { position: P.pos.clone().addScaledVector(look, -o.away).addScaledVector(right, -o.x * o.away).addScaledVector(up, -(o.y || 0) * o.away), look, up }; }; ph.fov = o.fov; g.photo = ph;
      return { km: Math.round(h / 1000), airTop: Math.round(B.atm.top / 1000), R: Math.round(B.R / 1000) };
    }, L.shots[i])));
    await wait(i ? 6000 : 9000); const f = `${out}/entry-${i}.png`; await p.screenshot({ path: f }); if (full) execFileSync('python3', ['-c', "import sys;from PIL import Image;f=sys.argv[1];Image.open(f).convert('RGB').resize((2880,1800),Image.LANCZOS).save(f)", f]); log('picture', f);
  }
} catch (e) { log('FAILED', e.stack.slice(0, 500)); } finally { await b.close(); await web.close(); process.exit(); }
