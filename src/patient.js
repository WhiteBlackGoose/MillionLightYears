// No picture waits for a shader. What comes into the scene with a material
// never drawn before is compiled in the background (where the browser can) and
// left out of the picture until that is done: on Windows one large shader
// would otherwise hold the whole game for seconds. A browser that cannot
// compile in the background takes them one by one, with pictures in between.
const LONGEST = 12000; // ms: then it is drawn, come what may
export class Patient {
  constructor(renderer, now = () => performance.now()) {
    Object.assign(this, { r: renderer, now, seen: new WeakMap(), waiting: new Map(), late: [], used: new WeakSet(), turn: 0, able: !!renderer.extensions?.get?.('KHR_parallel_shader_compile') });
  }
  static name(o) { const t = []; for (let i = 0; o && i < 4; i++, o = o.parent) t.push(o.name || o.type); return t.join('<'); }
  program(m) { return this.r.properties.get(m).currentProgram; }
  ready(m) { const p = this.program(m); return !p || (this.able ? p.isReady() : this.used.has(p)); }
  // While the game loads: finish everything there is, whatever it takes.
  settle() { for (const p of this.r.info.programs) if (!this.used.has(p)) { p.getUniforms(); this.used.add(p); } }
  // Before the scene is drawn, with its target set. Returns what is to be put back after it.
  before(scene, cam) {
    const fresh = [], { seen, waiting } = this;
    scene.traverseVisible(o => { const m = o.material; if (!m || !(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      // The same material on an instanced or a coloured mesh is another shader.
      const k = (o.isInstancedMesh ? 1 : 0) | (o.instanceColor ? 2 : 0) | (o.isSkinnedMesh ? 4 : 0) | (o.geometry?.morphAttributes?.position ? 8 : 0);
      for (const q of Array.isArray(m) ? m : [m]) { const had = seen.get(q); if (had?.has(k)) continue; had ? had.add(k) : seen.set(q, new Set([k])); fresh.push([o, q]); } });
    if (fresh.length) { const t = this.now(); for (const o of new Set(fresh.map(f => f[0]))) { const kids = o.children; o.children = []; try { this.r.compile(o, cam, scene); } catch (e) { console.error(e); } finally { o.children = kids; } }
      for (const [o, m] of fresh) if (!this.ready(m)) waiting.set(m, { t, o: Patient.name(o) }); }
    if (!waiting.size) return; const t = this.now();
    if (!this.able && t > this.turn) { const [m] = waiting.keys(), p = this.program(m); if (p) { p.getUniforms(); this.used.add(p); } this.turn = this.now() + 40; }
    for (const [m, w] of waiting) if (this.ready(m) || t - w.t > LONGEST) { waiting.delete(m); this.late.push({ o: w.o, ms: Math.round(t - w.t) }); if (this.late.length > 30) this.late.shift(); }
    if (!waiting.size) return; const hidden = [];
    scene.traverseVisible(o => { const m = o.material; if (m && (Array.isArray(m) ? m.some(q => waiting.has(q)) : waiting.has(m))) hidden.push([o, o.layers.mask]); });
    for (const [o] of hidden) o.layers.mask = 0; return hidden;
  }
  after(hidden) { if (hidden) for (const [o, mask] of hidden) o.layers.mask = mask; }
}
