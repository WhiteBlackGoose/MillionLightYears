#!/usr/bin/env node
// Play together in one local net: serves the game, passes messages between the players, and lets others find it.
//   npm run lan             the newest published version
//   npm run lan -- --local  this working copy, built again when it changes
import http from 'node:http';
import os from 'node:os';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP, PORT, LOCAL_NAME, lanCards, isNear, ownRequest } from './net.mjs';
import { Published, Local, cacheDir } from './site.mjs';
import { Room, cleanText } from './room.mjs';
import { Finder, ask } from './find.mjs';
import { Names } from './mdns.mjs';
import { firewallHint } from './firewall.mjs';
import { refuse } from './ws.mjs';
import { TraceLog } from './trace.mjs';

export async function serve({ site, port = PORT, name = os.hostname().split('.')[0], discover = true, silence, trace = null, log = () => {} }) {
  const cards = lanCards; let finder = null, names = null;
  const info = () => ({ app: APP, v: 1, name: cleanText(name, 40), world: room.world, players: room.people.size, ips: cards().map(c => c.address), port: server.address()?.port ?? port, version: site.version, open: room.host !== null });
  const json = (res, o, head = {}) => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...head }); res.end(JSON.stringify(o)); };
  const server = http.createServer({ maxHeaderSize: 16384 }, async (req, res) => {
    try {
      if (req.method !== 'GET') { res.writeHead(405, { allow: 'GET', connection: 'close' }); return res.end(); }
      const path = req.url.split('?')[0];
      if (path === '/lan/info') return json(res, info(), { 'access-control-allow-origin': '*' });
      if (path === '/lan/find') { if (!ownRequest(req)) { res.writeHead(403); return res.end(); } return json(res, finder ? await finder.find() : []); }
      if (path.startsWith('/lan/')) { res.writeHead(404); return res.end(); }
      await site.serve(req, res);
    } catch { if (!res.headersSent) res.writeHead(500); res.end(); }
  });
  const room = new Room({ info, silence, trace });
  server.on('connection', s => { if (!isNear(s.remoteAddress)) s.destroy(); });
  server.on('clientError', (_, s) => { if (s.writable) refuse(s, 400, 'Bad Request'); else s.destroy(); });
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {});
    if (req.url.split('?')[0] !== '/lan/ws') return refuse(socket, 404, 'Not Found');
    if (!ownRequest(req)) return refuse(socket, 403, 'Forbidden');
    try { room.connect(req, socket, head); } catch { socket.destroy(); }
  });
  try { await new Promise((ok, no) => { server.once('error', no); server.listen(port, () => { server.off('error', no); server.on('error', () => {}); ok(); }); }); } catch (e) { room.close(); throw e; }
  site.onSwitch = version => { room.all({ t: 'update', version }); log(`Version ${version} is being served.`); };
  if (discover) { finder = await new Finder({ info, port, cards, log }).start(); names = await new Names({ cards, log }).start(); }
  return { server, room, site, info, finder, names, port: server.address().port,
    async close() { room.close(); finder?.close(); names?.close(); await site.close(); server.closeAllConnections(); await new Promise(r => server.close(r)); } };
}

const addresses = (ips, port, named) => [`  Here:              http://localhost:${port}`, ...ips.length ? ips.map((ip, i) => `  ${i ? '            ' : 'Other people:'}      http://${ip}:${port}`) : ['  Other people:      no local network found'], ...named && ips.length ? [`  or by name:        http://${LOCAL_NAME}:${port}`] : []];

async function main(args) {
  if (args.includes('--help') || args.includes('-h')) return console.log(`Play 1.000.000 Light Years together in one local network.\n\n  --local        serve this working copy instead of the published version\n  --port <n>     another port than ${PORT} (then others must type the address)\n  --name <text>  how this game is called in other people's lists`);
  const value = k => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1]; }, port = Number(value('--port') ?? PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) { console.error('The port must be a number from 1 to 65535.'); process.exit(1); }
  const log = s => console.log(s), other = await ask('127.0.0.1', port, 1000);
  const ours = () => { console.log(['The game server is already running on this computer.', ...addresses(lanCards().map(c => c.address), port, false)].join('\n')); process.exit(0); };
  if (other) return ours();
  const local = args.includes('--local'), site = local ? new Local(undefined, { log }) : new Published(cacheDir(), { log });
  if (local) console.log('Building the working copy …');
  const file = value('--trace') || join(cacheDir(), 'trace.log'); let game;
  const stop = async () => { setTimeout(() => process.exit(0), 1500).unref(); if (game) await game.close(); else await site.close(); process.exit(0); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop); process.once('SIGHUP', stop);
  try {
    await site.start();
    if (!local && !site.current) { console.log('Fetching the game …'); await site.first; }
    game = await serve({ site, port, name: value('--name') || undefined, trace: new TraceLog(file), log });
    log(`Freezes and errors of the players are noted in ${file}`);
  } catch (e) {
    await site.close();
    if (e.code === 'EADDRINUSE') { if (await ask('127.0.0.1', port, 1000)) return ours(); console.error(`Port ${port} is in use by another program. Choose another one with --port.`); } else console.error(e.message);
    process.exit(1);
  }
  console.log(['', '1.000.000 Light Years', ...addresses(game.info().ips, port, game.names?.mine), '', ...await firewallHint(port), 'Ctrl+C ends it.', ''].join('\n'));
}

const direct = () => { try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } };
if (direct()) {
  // A stray error in one connection must not end the evening for everybody.
  process.on('uncaughtException', e => console.error('Went on after an error:', e.message)); process.on('unhandledRejection', e => console.error('Went on after an error:', e?.message ?? e));
  await main(process.argv.slice(2));
}
