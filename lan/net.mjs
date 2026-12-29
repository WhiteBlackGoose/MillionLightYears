// Addresses: which are ours, which belong to the local net, whom to ask in a scan.
import os from 'node:os';

export const PORT = 19456, APP = 'million-light-years', LOCAL_NAME = 'million-light-years.local';

export const ip4 = s => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(s); if (!m) return null; let n = 0; for (let i = 1; i < 5; i++) { if (+m[i] > 255) return null; n = n * 256 + +m[i]; } return n; };
export const ipText = n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255].join('.');
const within = (n, base, bits) => Math.floor(n / 2 ** (32 - bits)) === Math.floor(ip4(base) / 2 ** (32 - bits));
export const isPrivate = s => { const n = ip4(s); return n !== null && (within(n, '10.0.0.0', 8) || within(n, '172.16.0.0', 12) || within(n, '192.168.0.0', 16)); };
export const plain = a => String(a ?? '').replace(/^::ffff:(?=\d+\.)/i, '').replace(/%.*$/, '').toLowerCase();
export const isLoopback = a => { const n = ip4(a); return a === '::1' || n !== null && within(n, '127.0.0.0', 8); };

const VIRTUAL = /^(lo\d*$|docker|br-|bridge\d|veth|virbr|vmnet|vboxnet|vnet|tun|tap|utun|wg|tailscale|ts\d|zt|ppp|ipsec|gif|stf|awdl|llw|cni|flannel|cali|kube|podman|lxc|lxd|incus|nordlynx|proton|mullvad|outline|waydroid|dummy|ham\d)|vethernet|virtual|vmware|hyper-v|\bwsl\b|tailscale|zerotier|wireguard|openvpn|radmin|hamachi|\bvpn\b/i;

// Real cards with a private IPv4 address. A tunnel has no hardware address.
export function lanCards(all = os.networkInterfaces()) {
  const out = [];
  for (const [name, list] of Object.entries(all)) {
    if (VIRTUAL.test(name)) continue;
    for (const a of list ?? []) if ((a.family === 'IPv4' || a.family === 4) && !a.internal && isPrivate(a.address) && a.mac !== '00:00:00:00:00:00') out.push({ name, address: a.address, netmask: a.netmask });
  }
  return out;
}
export const ownAddresses = (all = os.networkInterfaces()) => new Set(Object.values(all).flat().filter(Boolean).map(a => plain(a.address)));
export const isOwn = (a, all) => isLoopback(plain(a)) || ownAddresses(all).has(plain(a));

const bitsOf = mask => { const n = ip4(mask); if (n === null) return 32; const b = n.toString(2).padStart(32, '0'); return /^1*0*$/.test(b) ? b.lastIndexOf('1') + 1 : 32; };
export function broadcastOf({ address, netmask }) { const size = 2 ** (32 - bitsOf(netmask)); return ipText(Math.floor(ip4(address) / size) * size + size - 1); }
// Everybody to ask around one address: its net, but never more than its own /24.
export function scanRange(address, netmask) {
  if (!isPrivate(address)) return [];
  const bits = Math.max(24, bitsOf(netmask)), own = ip4(address), size = 2 ** (32 - bits), base = Math.floor(own / size) * size, out = [];
  const edge = bits < 31 ? 1 : 0;
  for (let n = base + edge; n < base + size - edge; n++) if (n !== own) out.push(ipText(n));
  return out;
}
export const sameNet = (a, card) => { const x = ip4(a), size = 2 ** (32 - bitsOf(card.netmask)); return x !== null && Math.floor(x / size) === Math.floor(ip4(card.address) / size); };

// Callers from the open internet (IPv6 has no NAT in front) are turned away.
export function isNear(addr, all) {
  const a = plain(addr), n = ip4(a);
  if (isOwn(a, all) || isPrivate(a)) return true;
  if (n !== null) return within(n, '169.254.0.0', 16) || within(n, '100.64.0.0', 10);
  if (/^(fe[89ab]|f[cd])/.test(a)) return true;
  const net = s => { const [l, r = ''] = s.split('::'), h = l.split(':').filter(Boolean), t = r.split(':').filter(Boolean); return (s.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h).slice(0, 4).map(x => parseInt(x, 16)).join(':'); };
  return a.includes(':') && [...ownAddresses(all)].some(o => o.includes(':') && net(o) === net(a));
}

// Names under which a page of ours may be open: stops other sites (and rebound DNS) from talking to the server.
export function ownHost(host, all) {
  let name; try { name = new URL('http://' + host).hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, ''); } catch { return false; }
  const h = os.hostname().toLowerCase(), short = h.split('.')[0];
  return name === 'localhost' || name === LOCAL_NAME || (!!short && [h, short, short + '.local'].includes(name)) || isOwn(name, all);
}
export function ownRequest(req, all) {
  if (!req.headers.host || !ownHost(req.headers.host, all)) return false;
  const o = req.headers.origin; if (o === undefined) return req.headers['sec-fetch-site'] !== 'cross-site';
  try { const u = new URL(o); return /^https?:$/.test(u.protocol) && ownHost(u.host, all); } catch { return false; }
}
