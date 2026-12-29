// How the ship is, always in sight: its health, fires, damaged places and the
// drones that stand ready. Pictures and numbers only.
import { RULES } from './combat/damage.js';
const S = d => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
export const MARK = {
  ship: S('<path d="M12 2l2 6v7l1.500 5h-7L10 15V8zM10 9L3 14v3l7-2M14 9l7 5v3l-7-2"/>'),
  fire: S('<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>'),
  hurt: S('<path d="M14.500 6.500a4 4 0 0 0-5.300 5L4 16.800 7.200 20l5.300-5.200a4 4 0 0 0 5-5.300l-2.600 2.600-2.900-.6-.6-2.900z"/>'),
  small: S('<path d="M12 5l2.500 8h-5zM9.500 11L4 13M14.500 11l5.500 2"/><circle cx="4" cy="15" r="2"/><circle cx="20" cy="15" r="2"/>'),
  large: S('<path d="M12 2l3 7 7 6-7-1-1 6h-4l-1-6-7 1 7-6zM7 16v4M17 16v4"/>'),
};
// The hull itself, less what is broken in it. d: ShipDamage; 1..100, 0 only when it is gone.
export function shipHealth(hull, d) {
  let lost = 0; for (const s of d.w.values()) lost += (1 - Math.max(0, s.hp) / RULES.full) * 9 + (s.fire > 0 ? 3 : 0);
  return hull <= 0 ? 0 : Math.max(1, Math.round(Math.min(100, hull) - Math.min(70, lost)));
}
export function shipState(hull, d, bays = null) { let fires = 0; for (const s of d.w.values()) if (s.fire > 0) fires++; return { hp: shipHealth(hull, d), fires, hurt: d.bad.size - fires, small: bays?.small ?? null, large: bays?.large ?? null }; }
export class StatusBar {
  constructor(parent) { this.el = document.createElement('div'); this.el.id = 'shipstat'; this.el.setAttribute('role', 'status'); this.el.setAttribute('aria-label', 'The ship'); parent.append(this.el); this.was = ''; }
  draw(s) {
    const { el } = this, key = JSON.stringify(s); if (key === this.was) return; const old = this.was ? JSON.parse(this.was) : null; this.was = key; el.hidden = !s; if (!s) return;
    const part = (k, n, title) => n == null ? '' : `<span class="${k}${n ? '' : ' none'}${old && (k === 'small' || k === 'large') && n > (old[k] ?? n) ? ' fresh' : ''}" title="${title}">${MARK[k]}<i>${n}</i></span>`;
    el.innerHTML = `<b class="${s.hp < 35 ? 'bad' : s.hp < 70 ? 'low' : ''}" title="The ship">${MARK.ship}<span>${s.hp}</span><s style="--v:${s.hp / 100}"></s></b>` + part('fire', s.fires, 'Fires') + part('hurt', s.hurt, 'Damaged places') + part('small', s.small, 'Small drones ready') + part('large', s.large, 'Large drones ready');
  }
}
