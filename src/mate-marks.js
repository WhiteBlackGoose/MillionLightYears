// Where the others of the crew are: a mark on them with name and distance, or
// an arrow at the edge of the view that points to them.
import { Quaternion, Vector3 } from 'three';
const NEAR = 25, q = new Quaternion(), v = new Vector3(), FACE = { person: '<circle cx="12" cy="7" r="3.500"/><path d="M5 20c0-5 3-7.500 7-7.500s7 2.500 7 7.500z"/>', drone: '<path d="M12 7l3 8H9zM9.500 12L4 14M14.500 12l5.500 2"/><circle cx="4" cy="16" r="2.200"/><circle cx="20" cy="16" r="2.200"/>' };
export const far = d => d < 995 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(d < 9950 ? 1 : 0)} km`;
// rel: from the eye, world axes. Gives { x, y } in pixels, and turn (radians, 0 to the right) when it is out of the picture.
export function place(rel, cam, W, H) {
  v.copy(rel).applyQuaternion(q.copy(cam.quaternion).invert()); const f = 1 / Math.tan(cam.fov * Math.PI / 360), x = v.x / -v.z * f / cam.aspect, y = v.y / -v.z * f;
  if (v.z < 0 && Math.abs(x) < .94 && Math.abs(y) < .9) return { x: (x + 1) / 2 * W, y: (1 - y) / 2 * H, turn: null };
  const a = Math.atan2(-v.y, v.x); return { x: W / 2 + Math.cos(a) * W * .45, y: H / 2 + Math.sin(a) * H * .43, turn: a };
}
export class MateMarks {
  constructor(parent) { this.box = document.createElement('div'); this.box.id = 'mates'; this.box.setAttribute('aria-hidden', 'true'); parent.append(this.box); this.els = []; }
  draw(list, cam, W, H) {
    let n = 0; for (const m of list) { const d = m.rel.length(); if (d < NEAR) continue; const p = place(m.rel, cam, W, H);
      let e = this.els[n]; if (!e) { e = this.els[n] = document.createElement('div'); e.innerHTML = '<svg viewBox="0 0 24 24"></svg><i></i><b></b>'; this.box.append(e); } n++;
      const face = m.drone ? 'drone' : 'person', text = `${m.name} ${far(d)}`; if (e.dataset.f !== face) { e.dataset.f = face; e.children[0].innerHTML = FACE[face]; } if (e.dataset.t !== text) { e.dataset.t = text; e.children[2].textContent = text; }
      e.className = p.turn === null ? '' : 'edge'; e.style.transform = `translate(${p.x | 0}px,${p.y | 0}px)`; if (p.turn !== null) e.children[1].style.transform = `rotate(${p.turn.toFixed(2)}rad)`; }
    for (let i = n; i < this.els.length; i++) this.els[i].className = 'off';
  }
}
