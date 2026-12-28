import {suits} from './outfits.js';
// Inside of the ship, in metres. y points to the nose: "down" is toward the engines when the ship thrusts or stands on its legs.
import * as THREE from 'three';
import { V, rng, clock } from './glsl.js';
import { nanoGlass } from './glass-tube.js';
// The lower half of the hull is machinery (reactor, antimatter, tanks,
// recycling) with no decks: the airlock opens halfway up, onto the platform
// and the glass lift down to the ground.
const ALL = ['Cargo bay and airlock', 'Rover garage', 'Reactor', 'Antimatter store', 'Life support', 'Water recycling', 'Workshop', 'Wardrobe', 'Hydroponics', 'Laboratory', 'Observatory', 'Medical bay', 'Gym', 'Crew quarters', 'Galley', 'Lounge', 'Navigation', 'Cockpit'];
const KEEP = ['Cargo bay and airlock', 'Life support', 'Wardrobe', 'Hydroponics', 'Laboratory', 'Observatory', 'Crew quarters', 'Galley', 'Lounge', 'Navigation', 'Cockpit'];
const pick = a => KEEP.map(n => a[ALL.indexOf(n)]);
export const SCALE = 13, H = 4.5, Y0 = -20 + (ALL.length - KEEP.length) * H;
// Levels 4 to 6 are one hall three levels high, around the antimatter
// synthesizer: the levels above its floor have no floor of their own and
// the lift does not stop there. Decks as the crew counts them are STOPS.
const HALL_OF = ['Hydroponics', 'Laboratory', 'Observatory'];
export const HALL = [KEEP.indexOf(HALL_OF[0]), KEEP.indexOf(HALL_OF[2])];
export const OPEN = i => i > HALL[0] && i <= HALL[1];
export const DECKS = KEEP.map(n => HALL_OF.includes(n) ? 'Antimatter synthesis' : n);
export const STOPS = DECKS.map((_, i) => i).filter(i => !OPEN(i));
export const stopOf = lvl => STOPS.filter(s => s <= lvl).length - 1;
export const WARDROBE=DECKS.indexOf('Wardrobe');
export const N = DECKS.length, TUBE = { x: 0, z: 2.6, r: 1.05 }, SEG = 8, BIG = ['Observatory', 'Lounge', 'Cockpit'].map(n => KEEP.indexOf(n));
export const WIN = pick([[2], [], [], [], [1, 5], [], [3], [], [0, 3, 6], [0, 2, 5, 7], [0, 1, 2, 3, 4, 5, 6, 7], [1, 6], [2, 6], [0, 2, 5, 7], [1, 3, 5], [0, 1, 2, 3, 4, 5, 6, 7], [0, 2, 5, 7], [0, 1, 2, 3, 4, 5, 6, 7]]);
const TONE0 = pick([[1, .95, .86], [1, .93, .84], [.6, .9, 1.1], [.95, .7, 1.15], [.8, 1, .95], [.7, .9, 1.1], [1.05, .92, .8], [1, .95, .86], [1.05, .8, 1.15], [.95, 1, 1.05], [.55, .6, .8], [.9, 1, 1.05], [1, .95, .9], [1.05, .9, .8], [1.05, .92, .8], [1, .85, .75], [.7, .85, 1.1], [.6, .7, .9]]);
const TONE = TONE0.map((t, i) => i >= HALL[0] && i <= HALL[1] ? [.42, .44, .72] : t);
// hull half-height by ship z, must match the hull in craft.js
export const hullN = z => { const t = (z + 6.6) / 9.6, n = Math.pow(Math.sin(Math.min(1, t * 1.22 + .02) * Math.PI / 2), .8), tail = t > .78 ? 1 - Math.pow((t - .78) / .22, 2) * .35 : 1; return n * tail; };
const radius = i => Math.min(...[0, 1].map(k => hullN(-(Y0 + (i + k) * H) / SCALE) * .7 * SCALE)) - .35;
// remove the triangles of a mesh that would hang into the lift shaft
function shaftCut(g, m = .35) { if (g.index) g = g.toNonIndexed(); const p = g.attributes.position.array, n = g.attributes.normal.array, P = [], Nn = [], lim = TUBE.r + m;
  for (let i = 0; i < p.length; i += 9) { let hit = false; for (let k = 0; k < 9; k += 3) if (Math.hypot(p[i + k] - TUBE.x, p[i + k + 2] - TUBE.z) < lim) hit = true; if (!hit) for (let k = 0; k < 9; k++) { P.push(p[i + k]); Nn.push(n[i + k]); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); return o; }
export const RAD = DECKS.map((_, i) => Math.max(4, radius(i)));
export const floorY = i => Y0 + i * H;
export const deckOf = y => Math.max(0, Math.min(N - 1, Math.floor((y - Y0 + .05) / H)));
// The level whose floor is under y: the hall's own for any height in it.
export const levelOf = y => { let d = deckOf(y); while (OPEN(d)) d--; return d; };
export const CAPS = V(0, floorY(N - 1) + 2.1, -.3);
export class Interior {
  constructor() {
    this.group = new THREE.Group(); this.group.rotation.x = -Math.PI / 2; this.group.scale.setScalar(1 / SCALE); this.group.visible = false; this.obs = DECKS.map(() => []); this.spots = [];
    const P = [], Nn = [], C = [], E = [], q = new THREE.Color(); const put = (g, col, e = 0) => { if (g.index) g = g.toNonIndexed(); q.set(col); P.push(...g.attributes.position.array); Nn.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) { C.push(q.r, q.g, q.b); E.push(e); } };
    const tr = (g, x, y, z, ry = 0, rx = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
    const r = rng(77), WALL = '#c9ccd3', DARK = '#3a3d46', FLOOR = '#6b6f78', COP = '#b8743c', GLOW = '#ffcf9a', BLUE = '#8fc4ff', TUBEA = Math.atan2(TUBE.x, TUBE.z);
    DECKS.forEach((name, i) => {
      const y = floorY(i), R = RAD[i];
      const box = (a, d, yy, w, h, l, col, e = 0, tilt = 0) => put(tr(new THREE.BoxGeometry(w, h, l), Math.sin(a) * d, y + yy, Math.cos(a) * d, a, tilt), col, e), cyl = (a, d, yy, r0, r1, h, col, e = 0, n = 20) => put(tr(new THREE.CylinderGeometry(r0, r1, h, n), Math.sin(a) * d, y + yy, Math.cos(a) * d, a), col, e), ob = (a, d, rr) => this.obs[i].push([Math.sin(a) * d, Math.cos(a) * d, rr]);
      const ring = (rr, yy, t, col, e = 0) => put(shaftCut(tr(new THREE.TorusGeometry(rr, t, 6, 64), 0, y + yy, 0, 0, Math.PI / 2)), col, e);
      const free = a => Math.abs(Math.atan2(Math.sin(a - TUBEA), Math.cos(a - TUBEA))) > .6; // keep clear of the lift
      // floor with a hole for the lift, grating ring, lights, pipes
      const sh = new THREE.Shape(); sh.absarc(0, 0, R, 0, Math.PI * 2); if (i) { const ho = new THREE.Path(); ho.absarc(TUBE.x, -TUBE.z, TUBE.r, 0, Math.PI * 2, true); sh.holes.push(ho); } const open = OPEN(i), roofed = !(i >= HALL[0] && i < HALL[1]); if (!open) put(tr(new THREE.ExtrudeGeometry(sh, { depth: .28, bevelEnabled: false, curveSegments: 40 }), 0, y - .28, 0, 0, -Math.PI / 2), FLOOR);
      if (i && !open) put(tr(new THREE.TorusGeometry(TUBE.r, .07, 8, 40), TUBE.x, y + .02, TUBE.z, 0, Math.PI / 2), BLUE, 1.6);
      if (!open) { ring(R - .12, .06, .035, GLOW, .9); ring(R - .3, 1.05, .035, '#9aa0aa'); } // hand rail for zero g
      if (roofed) { ring(R - .1, H - .42, .06, '#fff1dc', 1.5); ring(R * .45, H - .34, .05, '#eaf2ff', 1.7); for (let k = 0; k < 3; k++) ring(R - .35 - k * .22, H - .55 - k * .03, .06 + k * .02, k ? DARK : COP); }
      // Inside the hall the wall closes over where a floor slab would be,
      // with a ledge where the hull steps in.
      else { put(tr(new THREE.CylinderGeometry(R, R, .3, 64, 1, true), 0, y + H - .14, 0), WALL); const R2 = RAD[i + 1]; put(tr(new THREE.RingGeometry(Math.min(R, R2) - .02, Math.max(R, R2) + .02, 64), 0, y + H - .001, 0, 0, -Math.PI / 2), DARK); ring(Math.min(R, R2) - .05, H - .02, .05, '#7fd8ff', 1.4); }
      for (let k = 0; k < 12 && roofed; k++) { const a = k / 12 * Math.PI * 2 + .13; if (Math.hypot(Math.sin(a) * R * .62 - TUBE.x, Math.cos(a) * R * .62 - TUBE.z) > TUBE.r + .6) box(a, R * .62, H - .3, .5, .05, .5, '#f6efe0', 1.2); }
      for (let k = 0; k < 6 && !open; k++) { const a = k / 6 * Math.PI * 2 + .3; put(tr(new THREE.CylinderGeometry(.03, .03, .9, 6), TUBE.x + Math.sin(a) * (TUBE.r + .05), y + .5, TUBE.z + Math.cos(a) * (TUBE.r + .05)), '#9aa0aa'); }
      // wall, windows, ribs
      const bigW = BIG.includes(i);
      for (let s = 0; s < SEG; s++) { const a0 = s / SEG * Math.PI * 2, w = Math.PI * 2 / SEG, yA = bigW ? .75 : 1.15, yB = bigW ? 3.3 : 2.75; const arc = (f, t, y0, y1) => put(tr(new THREE.CylinderGeometry(R, R, y1 - y0, 10, 1, true, a0 + w * f, w * (t - f)), 0, y + (y0 + y1) / 2, 0), WALL); if (!WIN[i].includes(s)) { arc(0, 1, 0, H - .28); const a = a0 + w / 2; if (free(a)) { box(a, R - .22, 2.1, 1.1, 2.6, .3, '#8e939c'); box(a, R - .38, 2.1, 1, 2.45, .03, DARK); box(a, R - .4, 2.7, .18, .06, .02, r.pick(['#9fe8b0', '#ffd27a', '#8fd0ff']), 1.4); box(a, R - .4, 1.0, .5, .3, .02, '#262a33'); } continue; } const f = bigW ? .06 : .24, t = 1 - f; arc(0, f, 0, H - .28); arc(t, 1, 0, H - .28); arc(f, t, 0, yA); arc(f, t, yB, H - .28); for (const yy of [yA, yB]) put(tr(new THREE.TorusGeometry(R - .02, .07, 6, 20, w * (t - f)), 0, y + yy, 0, a0 + w * t - Math.PI / 2, Math.PI / 2), DARK); for (const k of [f, t]) box(a0 + w * k, R - .02, (yA + yB) / 2, .14, yB - yA, .14, DARK); }
      for (let s = 0; s < SEG; s++) { const a = s / SEG * Math.PI * 2; box(a, R - .1, H / 2 - .14, .22, H - .28, .16, DARK); if (!open) { box(a, R - .19, 1.6, .05, 1.1, .02, i >= HALL[0] && i <= HALL[1] ? '#9fb0ff' : GLOW, 1); box(a, R - .3, .35, .6, .2, .12, '#555a64'); } }
      // furniture helpers
      const crate = (a, d, yy, s, col) => { box(a, d, yy + s / 2, s, s, s, col); box(a, d, yy + s / 2, s * 1.03, s * .1, s * 1.03, DARK); box(a, d - s * .51, yy + s * .68, s * .25, s * .08, .01, '#9fe8b0', 1.3); };
      const desk = (a, d, w, col = '#51555f') => { box(a, d, .48, w, .96, .8, col); box(a, d, 1, w + .08, .06, .9, DARK); box(a, d + .22, 1.42, w * .92, .62, .06, '#101522', 0, -.25); box(a, d + .18, 1.42, w * .86, .54, .02, r.pick(['#3c8ad0', '#39b39a', '#d08a3c', '#7a5ad8']), .8, -.25); for (let k = 0; k < 9; k++) box(a + (k - 4) * .09 * w / d * 1.1, d - .16, 1.045, .07, .03, .07, r.pick(['#ff7a5c', '#8fd0ff', '#9fe8b0', '#ffd27a']), 1.2); ob(a, d, .75); };
      const chair = (a, d, col = '#8a4a2c') => { const x = Math.sin(a) * d, z = Math.cos(a) * d, c = Math.cos(a), s = Math.sin(a); for (const [bx, by, bz, w, h, l] of [[0, .5, 0, .62, .14, .62], [0, 1.0, -.3, .62, .95, .14], [.36, .72, 0, .1, .1, .5], [-.36, .72, 0, .1, .1, .5]]) put(tr(new THREE.BoxGeometry(w, h, l), x + bx * c + bz * s, y + by, z - bx * s + bz * c, a), col); put(tr(new THREE.CylinderGeometry(.07, .28, .45, 12), x, y + .22, z), DARK); this.obs[i].push([x, z, .35]); };
      const tank = (a, d, h, col, e = 0) => { cyl(a, d, h / 2 + .1, .6, .6, h, col); for (const yy of [.3, h - .1]) put(tr(new THREE.TorusGeometry(.62, .06, 8, 24), Math.sin(a) * d, y + yy, Math.cos(a) * d, 0, Math.PI / 2), COP); box(a, d - .62, h * .55, .3, .2, .03, '#8ff0a4', 1.3); cyl(a, d, h + .9, .06, .06, 1.6, COP); ob(a, d, .75); if (e) cyl(a, d, h * .5, .25, .25, h * .7, col, e); };
      const ring6 = (fn, n = 6, from = .55, to = Math.PI * 2 - .55) => { for (let k = 0; k < n; k++) { const a = TUBEA + from + (to - from) * k / (n - 1); fn(a, k); } };
      switch (name) {
        case 'Cargo bay and airlock': { ring6((a, k) => { const s = r.range(.8, 1.3); crate(a, R - 1, 0, s, r.pick(['#8d6a3c', '#57616e', '#6d7a55'])); if (k % 2) crate(a, R - 1, s, s * .75, '#57616e'); ob(a, R - 1, .8); }, 7, .7, 3.4); const ha = TUBEA + Math.PI; box(ha, R - .12, 1.45, 2.3, 2.9, .2, '#d8a13a'); box(ha, R - .25, 1.45, 1.9, 2.6, .1, DARK); for (const k of [-1, 1]) box(ha + k * .25, R - .28, 1.5, .12, 2.5, .06, '#ff8a4a', 1.4); for (let k = 0; k < 3; k++) { const s = Math.sin(ha + .5 + k * .3), c = Math.cos(ha + .5 + k * .3); put(tr(new THREE.CapsuleGeometry(.32, 1.1, 6, 12), s * (R - .5), y + 1.3, c * (R - .5)), '#e8e2d4'); put(tr(new THREE.SphereGeometry(.24, 14, 10), s * (R - .5), y + 2.25, c * (R - .5)), '#ffcf7a', .5); } this.spots.push({ deck: i, x: Math.sin(ha) * (R - 1.2), z: Math.cos(ha) * (R - 1.2), r: 1.8, id: 'hatch' }); break; }
        case 'Rover garage': { const a = TUBEA + Math.PI, d = 1.2; box(a, d, .75, 1.9, .55, 3, '#d8d2c4'); box(a, d, 1.3, 1.5, .7, 1.4, '#1a2230'); for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const bx = Math.sin(a) * d, bz = Math.cos(a) * d, c = Math.cos(a), s = Math.sin(a); put(tr(new THREE.CylinderGeometry(.5, .5, .4, 20).rotateZ(Math.PI / 2), bx + u * 1.05 * c + v * 1.0 * s, y + .5, bz - u * 1.05 * s + v * 1.0 * c, a), '#17181c'); } ob(a, d, 1.7); ring6((b, k) => { box(b, R - .6, 1.6, 1.2, .1, .6, DARK); box(b, R - .6, 2.4, .9, .3, .4, r.pick(['#d0d4da', '#e0b050'])); cyl(b, R - .6, 2.75, .25, .25, .1, '#30343c'); }, 4, 1, 2.2); break; }
        case 'Reactor': { cyl(0, 0, 2.1, 1, 1.3, 4.2, DARK, 0, 28); for (const yy of [.6, 3.6]) ring(1.35, yy, .14, COP); this.obs[i].push([0, 0, 1.65]); ring6((a) => { cyl(a, R - .9, 1.3, .55, .6, 2.6, '#7b828e'); cyl(a, R - .9, 2.7, .3, .55, .3, COP); box(a, R - 1.5, 1.4, .3, .5, .05, '#5fe0ff', 1.3); ob(a, R - .9, .7); }, 5); this.core = y + 2.1; break; }
        case 'Antimatter store': { ring6((a) => { const x = Math.sin(a) * (R - 1.1), z = Math.cos(a) * (R - 1.1); put(tr(new THREE.CylinderGeometry(.55, .55, 2.6, 24, 1, true), x, y + 1.6, z), '#2a2e38'); put(tr(new THREE.SphereGeometry(.22, 16, 12), x, y + 1.6, z), '#c27aff', 2.2); for (const yy of [.6, 1.2, 2, 2.6]) put(tr(new THREE.TorusGeometry(.6, .05, 8, 24), x, y + yy, z, 0, Math.PI / 2), '#b070ff', .9); this.obs[i].push([x, z, .7]); }, 6); desk(TUBEA + Math.PI, 1.3, 1.6); break; }
        case 'Life support': { ring6((a, k) => tank(a, R - .95, 2.4, k % 2 ? '#dfe3e8' : '#6f93b8'), 7); desk(TUBEA + Math.PI, 1.2, 1.5); break; }
        case 'Water recycling': { ring6((a, k) => tank(a, R - 1, 3, '#4d86b8', k % 3 === 0 ? .3 : 0), 6); cyl(0, 0, 1.2, .9, .9, 2.4, '#d6dde6'); this.obs[i].push([0, 0, 1.1]); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; put(shaftCut(tr(new THREE.CylinderGeometry(.07, .07, R - 1.6, 8, 60).rotateZ(Math.PI / 2), Math.sin(a) * (R / 2 + .2), y + 2.3, Math.cos(a) * (R / 2 + .2), a + Math.PI / 2)), COP); } break; }
        case 'Workshop': { ring6((a) => { box(a, R - 1, .5, 2, 1, .9, '#6c5a48'); box(a, R - 1, 1.02, 2.1, .06, 1, DARK); for (let k = 0; k < 4; k++) box(a + (k - 1.5) * .3 / R, R - .95, 1.12, .2, .12, .3, r.pick(['#d0d4da', '#e0b050', '#c04a3a'])); box(a, R - .35, 2, 2, 1.4, .05, '#2a2e36'); ob(a, R - 1, .9); }, 4); { const a = TUBEA + Math.PI; cyl(a, 1.4, .3, .5, .6, .6, '#e0b050'); put(tr(new THREE.CylinderGeometry(.12, .12, 1.6, 10).rotateZ(.6), Math.sin(a) * 1.4 + .4, y + 1.2, Math.cos(a) * 1.4), '#e0b050'); put(tr(new THREE.CylinderGeometry(.1, .1, 1.1, 10).rotateZ(-.9), Math.sin(a) * 1.4 + 1.2, y + 1.9, Math.cos(a) * 1.4), '#e0b050'); ob(a, 1.4, .8); } box(TUBEA + 2.4, 1.6, .9, 1.4, 1.8, 1.3, '#d6dde6'); box(TUBEA + 2.4, 1.6, 1.2, 1, .8, 1.35, '#123040', .3); ob(TUBEA + 2.4, 1.6, 1); break; }
        case 'Wardrobe': {
          const d=5.45;
          this.spots.push({deck:i,x:0,z:0,r:R,id:'wardrobe'});
          ring(1.46,.025,.018,BLUE,1.7);
          ring(1.54,.025,.024,COP);
          ring(1.56,3.8,.047,BLUE,1.5);
          const loader=new THREE.TextureLoader();
          const screen=(a,r,h,w,l,map)=>{
            map.colorSpace=THREE.SRGBColorSpace;
            map.anisotropy=4;
            const panel=new THREE.Mesh(new THREE.PlaneGeometry(w,l),
              new THREE.MeshBasicMaterial({map,alphaTest:.4}));
            panel.rotation.y=a+Math.PI;
            panel.position.set(Math.sin(a)*r,y+h,Math.cos(a)*r);
            this.group.add(panel);
          };
          suits.forEach((s,k)=>{
            const a=Math.PI-(k-2.5)*.436;
            // Each illuminated alcove has a life-size equipment display.
            box(a,d+.28,1.63,2.1,3.26,.52,'#172431');
            box(a,d-.01,1.63,1.87,2.95,.09,'#102232',.66);
            for(const sign of [-1,1]){
              const edge=a+sign*.17;
              box(edge,d-.13,1.6,.14,3.22,.39,DARK);
              box(edge,d-.345,1.62,.038,2.72,.028,s.light,2.4);
            }
            box(a,d-.14,.22,1.88,.44,.78,DARK);
            box(a,d-.54,.26,1.52,.027,.02,s.light,1.8);
            box(a,d-.16,3.06,2,.19,.68,DARK);
            box(a,d-.24,2.946,1.51,.026,.13,BLUE,1.9);
            screen(a,d-.165,1.51,1.15,2.065,loader.load('./wardrobe/'+s.id+'.webp'));
            const sign=document.createElement('canvas');
            sign.width=512;sign.height=84;
            const pen=sign.getContext('2d');
            pen.fillStyle='#13202c';pen.fillRect(0,0,512,84);
            pen.fillStyle='#'+s.light.toString(16).padStart(6,'0');
            pen.font='bold 46px sans-serif';pen.textAlign='center';
            pen.fillText('0'+(k+1)+'   /   '+s.name.toUpperCase(),256,58);
            screen(a,d-.28,2.76,1.55,.254,new THREE.CanvasTexture(sign));
            ob(a,d,.99);
          });
          for(const s of [-1,1]){
            for(let k=0;k<4;k++){
              const a=s*(.72+.34*k);
              box(a,R-.61,1.67,2.15,3.34,.9,DARK);
              box(a,R-1.08,1.7,1.94,3,.06,'#758899');
              box(a,R-1.13,1.63,.068,2.78,.025,'#172431');
              box(a,R-1.16,2.31,.53,.04,.027,BLUE,1.5);
              ob(a,R-.65,1.1);
            }
          }
          break;
        }
        case 'Antimatter synthesis': if (i === HALL[0]) this.hallStatic(i, y, put, tr, { DARK, COP, BLUE, WALL }); break;
        case 'Medical bay': { ring6((a, k) => { if (k < 3) { const x = Math.sin(a) * (R - .9), z = Math.cos(a) * (R - .9); put(tr(new THREE.CapsuleGeometry(.6, 1.3, 8, 20), x, y + 1.35, z, a, -.12), '#e8ecf2'); put(tr(new THREE.CapsuleGeometry(.44, 1, 8, 16), Math.sin(a) * (R - 1.22), y + 1.45, Math.cos(a) * (R - 1.22), a, -.12), '#66d0ff', .7); ob(a, R - .9, .8); } else { box(a, R - 1.3, .55, 1, .18, 2.1, '#f2f4f6'); box(a, R - 1.3, .25, .5, .5, 1.4, '#8d949e'); put(tr(new THREE.TorusGeometry(.75, .08, 8, 30), Math.sin(a) * (R - 1.3), y + 1, Math.cos(a) * (R - 1.3), a), '#dfe6ee'); ob(a, R - 1.3, 1); } }, 5); break; }
        case 'Gym': { put(tr(new THREE.TorusGeometry(R - 1.4, .12, 8, 64), 0, y + .15, 0, 0, Math.PI / 2), '#3a3d46'); ring6((a, k) => { if (k % 2) { box(a, R - 1.2, .35, .8, .3, 2, '#2a2c32'); box(a, R - 1.2, 1.2, .8, .08, .08, '#9aa0aa'); } else { cyl(a, R - 1.1, .9, .08, .08, 1.8, '#9aa0aa'); put(tr(new THREE.CylinderGeometry(.25, .25, .15, 16), Math.sin(a) * (R - 1.1), y + 1.5, Math.cos(a) * (R - 1.1)), '#c04a3a'); } ob(a, R - 1.15, .8); }, 6); break; }
        case 'Crew quarters': { ring6((a) => { for (const yy of [.45, 2.1]) { box(a, R - .75, yy, 2.1, .2, 1.1, '#7a6250'); box(a, R - .75, yy + .16, 2, .14, 1, '#c8b8a0'); box(a + .85 / (R - .75), R - .75, yy + .28, .4, .14, .8, '#efe9dc'); box(a, R - .28, yy + .85, 1.2, .05, .05, GLOW, 1.4); } ob(a, R - .75, 1.05); }, 6); break; }
        case 'Galley': { ring6((a) => { box(a, R - .6, .5, 2, 1, .8, '#d6d0c4'); box(a, R - .6, 1.02, 2.1, .06, .9, '#8a7a6a'); box(a, R - .3, 2, 2, .8, .4, '#e6e0d4'); ob(a, R - .6, .9); }, 4, .7, 2.6); for (const [a, d] of [[TUBEA + 2.3, 1.6], [TUBEA + 3.7, 1.6]]) { cyl(a, d, .5, .7, .2, .08, '#8a6a4a'); cyl(a, d, .25, .08, .08, .5, DARK); this.obs[i].push([Math.sin(a) * d, Math.cos(a) * d, .8]); for (let k = 0; k < 4; k++) { const b = k * 1.57; put(tr(new THREE.CylinderGeometry(.22, .2, .45, 12), Math.sin(a) * d + Math.sin(b) * 1.05, y + .22, Math.cos(a) * d + Math.cos(b) * 1.05), '#b06a3a'); } } break; }
        case 'Lounge': { cyl(TUBEA + Math.PI, 1.3, .4, 1.05, .25, .8, '#7a5a3c', 0, 30); ob(TUBEA + Math.PI, 1.3, 1.1); for (const a of [TUBEA + 1.6, TUBEA + 4.7]) { box(a, R - .75, .3, 2.6, .5, .9, '#4a5a78'); box(a, R - .42, .75, 2.6, .7, .22, '#4a5a78'); ob(a, R - .75, 1.2); } box(TUBEA + Math.PI, R - .5, .55, 2.6, 1.1, .6, '#3a2a22'); for (let k = 0; k < 7; k++) cyl(TUBEA + Math.PI + (k - 3) * .12, R - .35, 1.3, .06, .06, .3, r.pick(['#6ad0a0', '#d0a06a', '#a06ad0']), .6, 8); break; }
        case 'Navigation': { cyl(0, 0, .5, 1.3, 1.5, 1, DARK, 0, 32); ring(1.3, 1.02, .05, BLUE, 1.8); this.obs[i].push([0, 0, 1.6]); ring6((a) => desk(a, R - .95, 1.5), 4); this.spots.push({ deck: i, x: 0, z: 0, r: 2.6, id: 'map' }); this.holoY = y + 1.75; break; }
        case 'Cockpit': { ring6((a) => desk(a, R - .85, 1.35), 5, 2.1, 4.18); for (const a of [TUBEA + Math.PI + .8, TUBEA + Math.PI - .8]) chair(a, R - 2, '#5a3a2c'); put(tr(new THREE.CylinderGeometry(.5, .8, 1.2, 24), CAPS.x, y + .6, CAPS.z), DARK); this.screenY = y + 3.75; break; }
      }
    });
    // dome above the cockpit
    const top = Y0 + N * H, Rt = RAD[N - 1]; for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, pts = [0, .3, .6, .85, 1].map(t => V(Math.sin(a) * Rt * Math.cos(t * 1.5), top - .3 + 4.2 * Math.sin(t * 1.5), Math.cos(a) * Rt * Math.cos(t * 1.5))); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, .1, 6), DARK); } put(tr(new THREE.TorusGeometry(Rt, .16, 8, 60), 0, top - .3, 0, 0, Math.PI / 2), DARK); put(tr(new THREE.TorusGeometry(Rt * .5, .07, 8, 40), 0, top + 3.1, 0, 0, Math.PI / 2), DARK);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('col', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('em', new THREE.Float32BufferAttribute(E, 1));
    this.u = { uTime: clock, uEye: { value: V() }, uSunD: { value: V(0, 1, 0) }, uSunC: { value: V() }, uAlarm: { value: 0 }, uTone: { value: TONE.map(t => V(...t)) } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'attribute vec3 col;attribute float em;varying vec3 vO,vN,vC;varying float vE;void main(){vO=position;vN=normal;vC=col;vE=em;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 vO,vN,vC;varying float vE;uniform vec3 uEye,uSunD,uSunC,uTone[${N}];uniform float uTime,uAlarm;float hh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 N=normalize(vN),Ve=normalize(uEye-vO);if(dot(N,Ve)<0.)N=-N;float d=clamp(floor((vO.y-(${Y0.toFixed(1)})+.15)/${H.toFixed(1)}),0.,${N - 1}.);float ly=${Y0.toFixed(1)}+(d+1.)*${H.toFixed(1)}-.5;float h=vO.y-(${Y0.toFixed(1)}+(d>${(HALL[0] + .5).toFixed(1)}&&d<${(HALL[1] + .5).toFixed(1)}?${HALL[0].toFixed(1)}:d)*${H.toFixed(1)});
      vec3 an=abs(N);vec2 uv=an.y>.6?vO.xz:vec2(atan(vO.x,vO.z)*length(vO.xz),vO.y);vec2 c=uv*vec2(.9,1.1);vec2 f=fract(c),id=floor(c);float sm=min(min(f.x,1.-f.x),min(f.y,1.-f.y));float w=fwidth(sm);float ln=smoothstep(.015+w,.015,sm)*smoothstep(.25,.05,w);vec3 al=vC*(.86+.22*hh(id))*(1.-.45*ln);if(an.y>.6&&h<.1){al*=.9+.12*step(.5,fract((floor(uv.x*7.)+floor(uv.y*7.))*.5));}
      vec3 L=vec3(0.,ly,0.)-vO;float l2=dot(L,L);vec3 l=L/sqrt(l2);float df=max(dot(N,l),0.)/(1.+l2*.13);vec3 HV=normalize(l+Ve);float sp=pow(max(dot(N,HV),0.),40.)*.5/(1.+l2*.1);float ao=smoothstep(-.1,.7,h)*.35+.65;vec3 tone=uTone[int(d)];
      float lv=d>${N - 1.5}?.5:1.;vec3 lit=tone*(df*1.5+.17+.12*max(N.y,0.))*lv*ao;vec3 col=al*lit+tone*sp*lv+uSunC*max(dot(N,uSunD),0.)*al*.12;col=mix(col,vC*(.45+vE*.85)*(.94+.06*sin(uTime*2.+vO.x*3.+vO.z*5.)),step(.01,vE));col+=vec3(.6,.05,.02)*uAlarm*(.5+.5*sin(uTime*5.))*.15;gl_FragColor=vec4(col,1.);}` })); m.frustumCulled = false; this.group.add(m);
    // glass in the windows
    const gl = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uEye: this.u.uEye }, vertexShader: 'varying vec3 vO,vN;void main(){vO=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 vO,vN;uniform vec3 uEye;void main(){float f=1.-abs(dot(normalize(vN),normalize(uEye-vO)));gl_FragColor=vec4(.6,.75,.9,.025+pow(f,4.)*.22);}' }); WIN.forEach((w, i) => { if (!w.length) return; const c = new THREE.Mesh(new THREE.CylinderGeometry(RAD[i] - .02, RAD[i] - .02, 2.6, 48, 1, true).translate(0, floorY(i) + 2, 0), gl); this.group.add(c); }); this.group.add(new THREE.Mesh(new THREE.SphereGeometry(Rt, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 4.2 / Rt, 1).translate(0, top - .3, 0), gl));
    // The lift: a glass nanotube up the shaft through every deck, and the
    // car's floor, which the game moves with whoever rides it.
    { const h = floorY(N - 1) + 3 - floorY(0), m = nanoGlass(30, 30 / (2 * Math.PI * TUBE.r), false); m.uniforms.uLen.value = h; this.liftGlass = m;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(TUBE.r, TUBE.r, h, 48, 1, true).translate(TUBE.x, floorY(0) + h / 2, TUBE.z), m); t.renderOrder = 2; this.group.add(t);
      const car = this.liftCar = new THREE.Group(); car.position.set(TUBE.x, floorY(0), TUBE.z); this.group.add(car);
      const cm = new THREE.MeshStandardMaterial({ color: '#8293a5', metalness: .7, roughness: .35 });
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(TUBE.r - .04, TUBE.r - .04, .08, 40), cm); floor.position.y = -.028; car.add(floor);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(TUBE.r - .05, .025, 8, 48), new THREE.MeshBasicMaterial({ color: '#8fe0ff' })); rim.rotation.x = Math.PI / 2; car.add(rim); }
    // moving things
    const glow = (geo, col, k) => { const q = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(col) }, uK: { value: k } }, vertexShader: 'varying vec3 vN,vV;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 vN,vV;uniform vec3 uC;uniform float uK;void main(){float f=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(uC*(.25+f*f)*uK,1.);}' })); this.group.add(q); return q; };
    this.hallLive();
    this.coreM = glow(new THREE.SphereGeometry(.85, 32, 20), '#6fdcff', 1.6); this.coreM.position.y = this.core; this.rings = [0, 1, 2].map(k => { const t = glow(new THREE.TorusGeometry(1.55 + k * .16, .035, 8, 60), '#8fe6ff', 1.5); t.position.y = this.core; return t; }); glow(new THREE.CylinderGeometry(TUBE.r, TUBE.r, H * N - .6, 36, 1, true).translate(TUBE.x, Y0 + H * N / 2, TUBE.z), '#3f7fd0', .09);
    const n = 3500, gp = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const d = -Math.log(1 - r() * .96) * .34, a = Math.log(d + .05) * 2.7 + (i % 2) * Math.PI + r.gauss() * .35; gp.set([Math.cos(a) * d, r.gauss() * .025 + r.gauss() * .06 * Math.exp(-d * 5), Math.sin(a) * d], i * 3); } const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3)); this.holo = new THREE.Points(gg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying float vD;void main(){vD=length(position.xz);vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(10./-m.z,1.5,5.);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying float vD;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.8,.5),vec3(.35,.6,1.),min(1.,vD*1.6))*.55*smoothstep(1.,.2,d),1.);}' })); this.holo.position.y = this.holoY; this.group.add(this.holo);
    // the gimbal capsule with the pilot seat
    const cap = this.capsule = new THREE.Group(), cm = c => new THREE.MeshStandardMaterial({ color: c, metalness: .6, roughness: .35 }); cap.position.copy(CAPS); this.group.add(cap);
    this.gimA = new THREE.Mesh(new THREE.TorusGeometry(1.45, .07, 10, 64), cm('#b8743c')); this.gimB = new THREE.Mesh(new THREE.TorusGeometry(1.32, .06, 10, 64), cm('#9aa0aa')); cap.add(this.gimA); this.gimA.add(this.gimB);
    this.pod = new THREE.Group(); cap.add(this.pod); const seat = cm('#5a3a2c'); for (const [x, y, z, w, h, l] of [[0, -.55, 0, .7, .14, .7], [0, -.26, .38, .68, .58, .12], [0, .09, .38, .41, .15, .12], [.42, -.3, 0, .1, .1, .6], [-.42, -.3, 0, .1, .1, .6]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), seat); b.position.set(x, y, z); this.pod.add(b); }
    for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(.12, .9, .04), cm('#ffb04a')); st.position.set(s * .21, -.18, .31); st.rotation.z = s * .25; this.pod.add(st); }
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uEye: this.u.uEye }, vertexShader: 'varying vec3 vN,vV;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 vN,vV;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(.6,.8,1.,.02+pow(f,3.)*.25);}' })); this.pod.add(shell);
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(.9, .4), new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, .5, .8) })); this.panel.position.set(0, .05, -.75); this.panel.rotation.x = -.5; this.pod.add(this.panel);
    // live screen in the cockpit
    this.cv = document.createElement('canvas'); this.cv.width = 768; this.cv.height = 256; this.tx = new THREE.CanvasTexture(this.cv); const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.1), new THREE.MeshBasicMaterial({ map: this.tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); scr.position.set(0, this.screenY, -(RAD[N - 1] - .6)); scr.rotation.x = .3; this.group.add(scr); this.tt = 0;
  }
  // The antimatter synthesizer: a Penning trap column from floor to
  // ceiling, superconducting coils, a storage core in the middle, and an
  // accelerator ring under the roof that feeds it along a beam line.
  hallStatic(i, y, put, tr, c) {
    const S = this.synth = { x: 0, z: -2.5, y, top: floorY(HALL[1] + 1) - .28 - y, ring: RAD[HALL[1]] - 1.5 }, X = S.x, Z = S.z, T = S.top;
    const at = (g, yy, col, e = 0) => put(tr(g, X, y + yy, Z), col, e), tor = (rr, t, yy, col, e = 0, n = 64) => put(tr(new THREE.TorusGeometry(rr, t, 10, n), X, y + yy, Z, 0, Math.PI / 2), col, e);
    // Plinth with steps, and its glowing seams.
    at(new THREE.CylinderGeometry(2.25, 2.45, .3, 48), .15, c.DARK); at(new THREE.CylinderGeometry(1.85, 2.05, .3, 48), .45, '#4a4f5a');
    tor(2.06, .04, .6, c.COP); tor(1.62, .035, .61, c.BLUE, 1.8); tor(2.32, .03, .31, c.BLUE, 1.2);
    // Injectors at both ends of the trap.
    at(new THREE.CylinderGeometry(.42, .7, 1.5, 32), 1.35, '#7b828e'); tor(.6, .07, 1.0, c.COP); tor(.5, .06, 1.7, c.COP);
    at(new THREE.CylinderGeometry(.7, .42, 1.6, 32), T - .8, '#7b828e'); tor(.5, .06, T - 1.65, c.COP); at(new THREE.CylinderGeometry(1.7, 1.9, .35, 48), T - .18, c.DARK); tor(1.45, .035, T - .37, c.BLUE, 1.6);
    // Superconducting coils above and below the core, each in a casing.
    for (const yy of [2.6, 3.35, 4.1, 7.3, 8.05, 8.8]) { tor(1.32, .17, yy, c.COP, 0, 72); tor(1.52, .07, yy, '#2b2f38', 0, 72); tor(1.12, .025, yy, c.BLUE, 1.5, 48); }
    // Four pylons carrying the coils, floor to ceiling.
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, px = X + Math.sin(a) * 1.95, pz = Z + Math.cos(a) * 1.95;
      put(tr(new THREE.BoxGeometry(.26, T - .6, .26), px, y + .3 + (T - .6) / 2, pz, a), '#5a606b');
      put(tr(new THREE.BoxGeometry(.05, T - 1.4, .02), px - Math.sin(a) * .14, y + .7 + (T - 1.4) / 2, pz - Math.cos(a) * .14, a), '#a58bff', 1.6);
      for (const yy of [3.35, 8.05]) put(tr(new THREE.BoxGeometry(.12, .12, .62), X + Math.sin(a) * 1.6, y + yy, Z + Math.cos(a) * 1.6, a), '#5a606b'); }
    // Accelerator ring under the roof, hung on rods, and the beam line in.
    const ry = T - 3.2; put(tr(new THREE.TorusGeometry(S.ring, .34, 12, 128), 0, y + ry, 0, 0, Math.PI / 2), '#30343d');
    for (const dy of [-.3, .3]) put(tr(new THREE.TorusGeometry(S.ring, .07, 6, 128), 0, y + ry + dy, 0, 0, Math.PI / 2), c.COP);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; put(tr(new THREE.CylinderGeometry(.04, .04, T - ry, 6), Math.sin(a) * S.ring, y + (T + ry) / 2, Math.cos(a) * S.ring), '#9aa0aa');
      put(tr(new THREE.BoxGeometry(.9, .9, .5), Math.sin(a) * S.ring, y + ry, Math.cos(a) * S.ring, a + Math.PI / 2), k % 2 ? '#3a5a8a' : c.COP); }
    { const a0 = Math.PI, ex = Math.sin(a0) * S.ring, ez = Math.cos(a0) * S.ring, len = Math.hypot(X - ex, Z - ez) - .9;
      put(tr(new THREE.CylinderGeometry(.16, .16, len, 16).rotateX(Math.PI / 2).translate(0, 0, len / 2), ex, y + ry, ez, Math.atan2(X - ex, Z - ez)), '#7b828e'); S.beam = { ex, ez, len, ry }; }
    this.obs[i].push([X, Z, 2.45]);
  }
  hallLive(add) {
    const S = this.synth; if (!S) return; const g = new THREE.Group(); g.position.set(S.x, S.y, S.z); this.group.add(g); this.hall = g;
    const u = { uTime: clock, uK: { value: 1 } }; this.hallU = u;
    const glowM = (col, k, extra = '') => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: clock, uC: { value: new THREE.Color(col) }, uK: { value: k }, uP: u.uK },
      vertexShader: 'varying vec3 vN,vV;varying vec2 vU;void main(){vU=uv;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec3 vN,vV;varying vec2 vU;uniform vec3 uC;uniform float uK,uP,uTime;void main(){float f=abs(dot(normalize(vN),normalize(vV)));float a=(.25+f*f)*uK*uP;' + extra + 'gl_FragColor=vec4(uC*a,1.);}' });
    // The trap: glass column, the core and its shells, three field rings.
    const glass = nanoGlass(26, 8, false); glass.uniforms.uLen.value = S.top - 3.85; glass.uniforms.uRun.value = 1; this.hallGlass = glass;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, S.top - 3.85, 48, 1, true).translate(0, 2.1 + (S.top - 3.85) / 2, 0), glass); col.renderOrder = 2; g.add(col);
    const cy = (4.1 + 7.3) / 2; this.hallCy = cy;
    this.hallCore = new THREE.Mesh(new THREE.SphereGeometry(.32, 24, 16), glowM('#ffffff', 2.2)); this.hallCore.position.y = cy; g.add(this.hallCore);
    this.hallShell = new THREE.Mesh(new THREE.SphereGeometry(.75, 32, 20), glowM('#b06bff', 1.1)); this.hallShell.position.y = cy; g.add(this.hallShell);
    this.hallRings = [0, 1, 2].map(k => { const t = new THREE.Mesh(new THREE.TorusGeometry(.95 - k * .1, .02, 6, 64), glowM(k === 1 ? '#7fe6ff' : '#c49bff', 1.8)); t.position.y = cy; g.add(t); return t; });
    // Antiprotons spiralling from both injectors into the core.
    const n = 2400, sd = new Float32Array(n * 3), rr = rng(5); for (let k = 0; k < n; k++) sd.set([rr(), rr(), rr()], k * 3);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); pg.setAttribute('seed', new THREE.Float32BufferAttribute(sd, 3));
    const pts = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: clock, uP: u.uK, uCy: { value: cy }, uA: { value: 2.1 }, uB: { value: S.top - 1.7 } },
      vertexShader: `attribute vec3 seed;uniform float uTime,uP,uCy,uA,uB;varying float vF;void main(){float f=fract(seed.x+uTime*(.18+.1*seed.z)*(.6+uP*.6));float top=step(.5,seed.y);float y0=mix(uA,uB,top);
        float e=f*f*(3.-2.*f);float y=mix(y0,uCy,e);float r=mix(.82,.06,pow(f,.7));float a=seed.y*62.83+f*(14.+6.*seed.z)*(top*2.-1.)+uTime*.7;
        vec3 p=vec3(cos(a)*r,y,sin(a)*r);vF=f;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp((2.+3.*f)*180./-m.z,1.,9.);}`,
      fragmentShader: 'varying float vF;void main(){float d=length(gl_PointCoord-.5)*2.;vec3 c=mix(vec3(.55,.3,1.),vec3(.85,.95,1.),vF);gl_FragColor=vec4(c*smoothstep(1.,.1,d)*(.35+vF*.8),1.);}' }));
    pts.frustumCulled = false; g.add(pts);
    // Pulses chasing round the accelerator ring and down the beam line.
    const pulse = 'float s=fract(vU.x*4.-uTime*.55);a*=.15+2.6*exp(-s*18.)+1.4*exp(-(1.-s)*60.);';
    const ring = new THREE.Mesh(new THREE.TorusGeometry(S.ring, .1, 8, 160), glowM('#8fd8ff', 1.2, pulse)); ring.rotation.x = Math.PI / 2; ring.position.set(-S.x, S.beam.ry, -S.z); g.add(ring);
    const bl = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, S.beam.len, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, S.beam.len / 2), glowM('#cfe8ff', 1.3, 'float s=fract(vU.y*3.+uTime*1.6);a*=.4+2.5*exp(-s*10.);'));
    bl.position.set(S.beam.ex - S.x, S.beam.ry, S.beam.ez - S.z); bl.rotation.y = Math.atan2(S.x - S.beam.ex, S.z - S.beam.ez); g.add(bl);
  }
  text(lines) { const c = this.cv.getContext('2d'); c.clearRect(0, 0, 768, 256); c.strokeStyle = '#6fb4ff66'; c.strokeRect(2, 2, 764, 252); c.fillStyle = '#bfe0ff'; c.font = '44px Italiana,serif'; c.fillText(lines[0], 24, 56); c.font = '22px "Inter Variable",system-ui,sans-serif'; lines.slice(1).forEach((l, i) => c.fillText(l, 24, 104 + i * 36)); this.tx.needsUpdate = true; }
  update(dt, power, capQ) { const t = clock.value;
    if (this.hall) { const k = .85 + .15 * Math.sin(t * 2.3) + .08 * Math.sin(t * 7.1); this.hallU.uK.value = k + power * .8;
      this.hallCore.scale.setScalar(.9 + .25 * Math.sin(t * 3.1) ** 2 + power * .3); this.hallShell.scale.setScalar(1 + .06 * Math.sin(t * 1.7));
      this.hallRings.forEach((q, j) => q.rotation.set(t * (.6 + j * .35), t * (.4 - j * .5), j * 1.1)); } this.coreM.scale.setScalar(1 + .06 * Math.sin(t * 3) + power * .2); this.coreM.material.uniforms.uK.value = .9 + power * 2.2; this.rings.forEach((q, k) => { this.rk = (this.rk || 0) + dt * (.3 + power * 5); q.rotation.set(this.rk * (k + 1) * .5, this.rk * (.7 - k * .4), k); }); this.holo.rotation.y = t * .1;
    // gimbal: outer ring takes the heading, the pod the full attitude
    this.pod.quaternion.copy(capQ); const e = new THREE.Euler().setFromQuaternion(capQ, 'YXZ'); this.gimA.rotation.set(0, e.y, 0); this.gimB.rotation.set(e.x, 0, 0); }
}
// ---------- moving a person inside. I: { p, v, q, pitch, buck }, g: felt gravity (interior axes, m/s^2), inp: {f, r, u, roll, run, dyaw, dpitch}
const Y = V(0, 1, 0), tmpQ = new THREE.Quaternion(), tmpV = V();
export function stepBody(inn, I, g, inp, dt) {
  const gm = g.length(), grav = gm > .15, up = grav ? g.clone().divideScalar(-gm) : null;
  // orientation
  if (grav) { const U = Y.clone().applyQuaternion(I.q); tmpQ.setFromUnitVectors(U, up); const k = 1 - Math.exp(-dt * (I.buck ? 1.6 : 3.5)); I.q.premultiply(new THREE.Quaternion().slerp(tmpQ, k)).normalize(); I.q.multiply(tmpQ.setFromAxisAngle(Y, inp.dyaw)); I.pitch = Math.max(-1.45, Math.min(1.45, I.pitch + inp.dpitch)); }
  else { if (I.pitch) { I.q.multiply(tmpQ.setFromAxisAngle(V(1, 0, 0), I.pitch)); I.pitch = 0; } I.q.multiply(tmpQ.setFromAxisAngle(Y, inp.dyaw)).multiply(tmpQ.setFromAxisAngle(V(1, 0, 0), inp.dpitch)).multiply(tmpQ.setFromAxisAngle(V(0, 0, 1), inp.roll * dt * 1.4)).normalize(); }
  if (I.buck) { I.p.copy(CAPS); I.v.set(0, 0, 0); I.deck = N - 1; I.tube = false; return; }
  const fw = V(0, 0, -1).applyQuaternion(I.q), rt = V(1, 0, 0).applyQuaternion(I.q), bu = Y.clone().applyQuaternion(I.q);
  const inTube = Math.hypot(I.p.x - TUBE.x, I.p.z - TUBE.z) < TUBE.r - .15;
  if (grav) { fw.addScaledVector(up, -fw.dot(up)).normalize(); rt.addScaledVector(up, -rt.dot(up)).normalize(); const sp = inp.run ? 6 : 3.2, wv = fw.multiplyScalar(inp.f * sp).addScaledVector(rt, inp.r * sp); const vu = I.v.dot(up); I.v.copy(wv).addScaledVector(up, vu);
    if (inTube) { I.v.y = inp.u > 0 ? 5 : inp.u < 0 ? -5 : 0; } else { I.v.addScaledVector(g, dt); if (inp.u > 0 && I.ground) I.v.addScaledVector(up, Math.min(4, 2 + gm * .2)); } }
  else { const a = fw.multiplyScalar(inp.f).addScaledVector(rt, inp.r).addScaledVector(bu, inp.u); I.v.addScaledVector(a, dt * (inp.run ? 5 : 2.5)); I.v.multiplyScalar(Math.exp(-dt * .6)); }
  I.p.addScaledVector(I.v, dt); I.ground = false;
  // collisions: wall, floor slabs (open at the lift), furniture, the capsule
  const touch = n => { const vn = I.v.dot(n); if (vn < 0) I.v.addScaledVector(n, -vn); if (grav && n.dot(up) > .6) I.ground = true; };
  const d = deckOf(I.p.y), R = RAD[d] - .45, l = Math.hypot(I.p.x, I.p.z); if (l > R) { const n = V(-I.p.x / l, 0, -I.p.z / l); I.p.x *= R / l; I.p.z *= R / l; touch(n); }
  const rad = .4, hole = Math.hypot(I.p.x - TUBE.x, I.p.z - TUBE.z) < TUBE.r - .05;
  for (let k = Math.max(0, d - 1); k <= Math.min(N, d + 1); k++) { const top = k === N ? floorY(N) + 3 : floorY(k), bot = top - .28; if (k > 0 && k < N && (hole || OPEN(k))) continue; if (k === 0) { if (I.p.y - rad < top) { I.p.y = top + rad; touch(V(0, 1, 0)); } continue; } if (k === N) { if (I.p.y + rad > top) { I.p.y = top - rad; touch(V(0, -1, 0)); } continue; } if (I.p.y - rad < top && I.p.y + rad > bot) { if (I.p.y > (top + bot) / 2) { I.p.y = top + rad; touch(V(0, 1, 0)); } else { I.p.y = bot - rad; touch(V(0, -1, 0)); } } }
  const fd = levelOf(I.p.y); if (I.p.y - floorY(fd) < 2.4 || fd === HALL[0]) for (const [x, z, r] of inn.obs[fd]) { const a = I.p.x - x, b = I.p.z - z, q = Math.hypot(a, b), m = r + rad; if (q < m && q > 1e-4) { I.p.x = x + a / q * m; I.p.z = z + b / q * m; touch(V(a / q, 0, b / q)); } }
  tmpV.copy(I.p).sub(CAPS); const cq = tmpV.length(); if (cq < 1.5 + rad && cq > 1e-4) { tmpV.divideScalar(cq); I.p.copy(CAPS).addScaledVector(tmpV, 1.5 + rad); touch(tmpV.clone()); }
  // The movement sphere sits low on the suit. Protect the helmet too,
  // especially when the crew rolls over or floats up to a ceiling in zero g.
  const head=tmpV.copy(I.p).addScaledVector(bu,1.26);
  const reach=Math.hypot(head.x,head.z);
  if(reach>R){
    const n=V(-head.x/reach,0,-head.z/reach);
    I.p.addScaledVector(n,reach-R);
    touch(n);
  }
  if(!hole){
    let c=d+1; while(c<N&&OPEN(c))c++;
    const ceiling=c>=N?floorY(N)+3:floorY(c)-.28;
    if(head.y+.27>ceiling){
      I.p.y-=head.y+.27-ceiling;
      touch(V(0,-1,0));
    }else if(head.y-.27<floorY(levelOf(I.p.y))){
      I.p.y+=floorY(levelOf(I.p.y))-head.y+.27;
      touch(V(0,1,0));
    }
  }
  I.deck = levelOf(I.p.y + .3); I.tube = inTube;
}
