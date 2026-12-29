// No picture waits for a shader. What comes into the scene with a material
// never drawn before is compiled in the background (where the browser can) and
// left out of the picture until that is done: on Windows one large shader
// would otherwise hold the whole game for seconds. A browser that cannot
// compile in the background takes them one by one, with pictures in between.
import { PointLight, Vector3 } from 'three';
const LONGEST = 12000; // ms: then it is drawn, come what may
// The number of lamps is part of every lit shader: one more or less and all
// of them are compiled anew. So there are always the same few in the scene;
// the lamps of the game only say what those are to be at the moment.
export class Slots {
  constructor(scene, n = 5) { this.lamps = Array.from({ length: n }, () => { const l = new PointLight(0xffffff, 0, 1, 2); l.slot = true; l.name = 'Lamp slot'; scene.add(l); return l; }); this.found = []; }
  begin() { this.found.length = 0; }
  meet(o) { o.layers.mask = 0; if (o.intensity > 0) this.found.push(o); }
  end() {
    const at = this.found.map(o => { const p = o.getWorldPosition(new Vector3()), d = p.length(); return { o, p, k: o.distance && d > o.distance * 40 ? 0 : o.intensity / (4 + d * d) }; }).sort((a, b) => b.k - a.k);
    this.lamps.forEach((l, i) => { const f = at[i]; if (!f) { l.intensity = 0; return; } l.position.copy(f.p); l.color.copy(f.o.color); l.intensity = f.o.intensity; l.distance = f.o.distance; l.decay = f.o.decay; });
  }
}
export class Patient {
  constructor(renderer, now = () => performance.now(), slots = null) {
    Object.assign(this, { slots, r: renderer, now, seen: new WeakMap(), waiting: new Map(), late: [], used: new WeakSet(), turn: 0, able: !!renderer.extensions?.get?.('KHR_parallel_shader_compile') });
  }
  static name(o) { const t = []; for (let i = 0; o && i < 4; i++, o = o.parent) t.push(o.name || o.type); return t.join('<'); }
  program(m) { return this.r.properties.get(m).currentProgram; }
  ready(m) { const p = this.program(m); return !p || (this.able ? p.isReady() : this.used.has(p)); }
  // All that is there now, before the first picture.
  // into(f): with the target set the scene is drawn into. tell(0..1).
  async load(scene, cam, { into = f => f(), wait = () => new Promise(r => setTimeout(r, 4)), tell } = {}) {
    let all = 0; scene.traverseVisible(o => { if (o.material) all++; }); const t0 = this.now(); let most = 1;
    while (this.now() - t0 < 40000) { into(() => this.after(this.before(scene, cam))); most = Math.max(most, this.waiting.size); tell?.(this.rest ? .5 * (1 - this.rest / Math.max(1, all)) : 1 - .5 * this.waiting.size / most); if (!this.rest && !this.waiting.size) return; await wait(); }
  }
  start(o, cam, scene) { const kids = o.children; o.children = []; try { this.r.compile(o, cam, scene); } catch (e) { console.error(e); } finally { o.children = kids; } }
  // While the game loads: finish everything there is, whatever it takes.
  settle() { for (const p of this.r.info.programs) if (!this.used.has(p)) { p.getUniforms(); this.used.add(p); } }
  // Before the scene is drawn, with its target set. Returns what is to be put back after it.
  // At most `budget` ms of a picture go into starting new ones; the rest has its turn in the next.
  before(scene, cam, budget = 14) {
    const fresh = [], late = new Set(), found = [], { seen, waiting, slots } = this; slots?.begin();
    // The same material on an instanced or a coloured mesh is another shader.
    const kind = o => (o.isInstancedMesh ? 1 : 0) | (o.instanceColor ? 2 : 0) | (o.isSkinnedMesh ? 4 : 0) | (o.geometry?.morphAttributes?.position ? 8 : 0), list = m => Array.isArray(m) ? m : [m];
    scene.traverseVisible(o => { if (slots && o.isPointLight && !o.slot) { slots.meet(o); return; } const m = o.material; if (!m || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      const k = kind(o); if (list(m).some(q => !seen.get(q)?.has(k))) found.push(o); }); slots?.end();
    // Only now, with the lamps as they are in the picture: their number is part of a shader.
    const t00 = this.now(); let n = 0;
    for (const o of found) { const k = kind(o), news = list(o.material).filter(q => !seen.get(q)?.has(k)); if (!news.length) continue; if (n && this.now() - t00 > budget) { late.add(o); continue; }
      n++; this.start(o, cam, scene); for (const q of news) { const had = seen.get(q); had ? had.add(k) : seen.set(q, new Set([k])); fresh.push([o, q]); } }
    this.rest = late.size;
    if (fresh.length) { const t = this.now();
      for (const [o, m] of fresh) if (!this.ready(m)) waiting.set(m, { t, o: Patient.name(o) }); }
    if (!waiting.size && !late.size) return; const t = this.now();
    if (!this.able && t > this.turn) { const [m] = waiting.keys(), p = this.program(m); if (p) { p.getUniforms(); this.used.add(p); } this.turn = this.now() + 40; }
    for (const [m, w] of waiting) if (this.ready(m) || t - w.t > LONGEST) { waiting.delete(m); this.late.push({ o: w.o, ms: Math.round(t - w.t) }); if (this.late.length > 30) this.late.shift(); }
    if (!waiting.size && !late.size) return; const hidden = [];
    scene.traverseVisible(o => { const m = o.material; if (m && (late.has(o) || list(m).some(q => waiting.has(q)))) hidden.push([o, o.layers.mask]); });
    for (const [o] of hidden) o.layers.mask = 0; return hidden;
  }
  after(hidden) { if (hidden) for (const [o, mask] of hidden) o.layers.mask = mask; }
}
