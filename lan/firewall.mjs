// Guesses whether a firewall keeps the others out, and says what to open. Only reads, never changes anything.
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';

const active = unit => new Promise(r => execFile('systemctl', ['is-active', unit], { timeout: 2000 }, (_, out) => r(String(out).trim() === 'active')));
// Does one of these rules (iptables or nftables, as NixOS writes them) let everybody in on this port?
export const openIn = (rules, proto, port) => rules.split('\n').some(l => {
  const ports = !/ -s | -i |iifname|saddr/.test(l) && (new RegExp(`-p ${proto}\\b.*--dport (\\S+).*accept`).exec(l) ?? new RegExp(`^\\s*${proto} dport \\{?([^}]*?)\\}? accept`).exec(l))?.[1];
  return !!ports && ports.split(',').some(r => { const [a, b = a] = r.trim().split(/[:-]/).map(Number); return port >= a && port <= b; });
});

export async function firewallHint(port, platform = process.platform) {
  if (platform === 'win32') return ['If Windows asks, allow Node.js in private networks.', `Otherwise open TCP and UDP ${port} in the Windows firewall.`];
  if (platform === 'darwin') return ['If macOS asks, allow incoming connections for node.'];
  if (platform !== 'linux') return [];
  if (await readFile('/etc/NIXOS').then(() => true, () => false)) {
    const nft = await active('nftables'); if (!nft && !await active('firewall')) return [];
    let tcp = false, udp = false;
    try {
      const unit = await readFile(`/etc/systemd/system/${nft ? 'nftables' : 'firewall'}.service`, 'utf8'), file = (nft ? /ExecStart=(\S*nftables-rules\S*)/ : /(\/nix\/store\/[^\s"]*firewall-start\S*)/).exec(unit)?.[1];
      const rules = await readFile(file, 'utf8'); tcp = openIn(rules, 'tcp', port); udp = openIn(rules, 'udp', port);
    } catch { /* unknown: say it */ }
    if (tcp && udp) return [];
    return ['The NixOS firewall probably keeps the others out. In configuration.nix, then rebuild:', ...tcp ? [] : [`  networking.firewall.allowedTCPPorts = [ ${port} ];`], ...udp ? [] : [`  networking.firewall.allowedUDPPorts = [ ${port} ];`]];
  }
  if (await active('ufw')) return ['The firewall (ufw) may keep the others out. To open it:', `  sudo ufw allow ${port}`];
  if (await active('firewalld')) return ['The firewall (firewalld) may keep the others out. To open it:', `  sudo firewall-cmd --add-port=${port}/tcp --add-port=${port}/udp`];
  if (await active('nftables')) return [`A firewall (nftables) is running: open TCP and UDP ${port} if the others cannot connect.`];
  return [];
}
