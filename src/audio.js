const CH = { title: [98, 146.8, 220, 277.2], star: [110, 164.8, 246.9, 277.2], binary: [98, 146.8, 185, 293.7], nebula: [130.8, 196, 246.9, 329.6], pulsar: [92.5, 138.6, 207.7, 311.1], blackhole: [55, 82.4, 116.5, 174.6], quasar: [73.4, 110, 164.8, 246.9] };
// Everything a little lower than written: a deeper, heavier sound.
const PITCH = .78;
const PENTA = [440, 493.9, 587.3, 659.3, 784, 880, 987.8];
export class Audio {
  start() {
    if (this.x) { this.x.resume(); return; }
    const x = this.x = new (window.AudioContext || window.webkitAudioContext)(), out = this.out = x.createGain(); out.gain.value = .5; const comp = x.createDynamicsCompressor(); out.connect(comp).connect(x.destination);
    const len = x.sampleRate * 5, ir = x.createBuffer(2, len, x.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    const rev = this.rev = x.createConvolver(); rev.buffer = ir; const rg = x.createGain(); rg.gain.value = .55; rev.connect(rg).connect(out);
    const f = this.f = x.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = .6; const pg = x.createGain(); pg.gain.value = .028; f.connect(pg); pg.connect(out); pg.connect(rev);
    const lfo = x.createOscillator(), lg = x.createGain(); lfo.frequency.value = .02; lg.gain.value = 90; lfo.connect(lg).connect(f.frequency); lfo.start();
    this.osc = CH.title.map((h, i) => [-1, 1].map(s => { const o = x.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = h * PITCH; o.detune.value = s * (5 + i * 2); o.connect(f); o.start(); return o; }));
    const nb = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), nd = nb.getChannelData(0); for (let i = 0, l = 0; i < nd.length; i++) nd[i] = (l = l * .96 + (Math.random() * 2 - 1) * .04) * 6; this.noise = nb;
    const n = x.createBufferSource(); n.buffer = nb; n.loop = true; this.ef = x.createBiquadFilter(); this.ef.frequency.value = 180; this.eg = x.createGain(); this.eg.gain.value = 0; n.connect(this.ef).connect(this.eg).connect(out); n.start();
    // Separate suit feed so short manoeuvres remain audible at zero ship speed.
    const hiss=x.createBufferSource(), filter=x.createBiquadFilter(), motor=x.createOscillator();
    hiss.buffer=nb; hiss.loop=true; filter.type='bandpass'; filter.Q.value=.72;
    const jet=x.createGain(), hum=x.createGain();
    jet.gain.value=hum.gain.value=0;
    hiss.connect(filter).connect(jet).connect(out);
    motor.type='triangle'; motor.connect(hum).connect(out);
    hiss.start(); motor.start();
    this.surface={filter,jet,motor,hum};
    // The air and the machines of one's own station, and one's breath in the suit outside it.
    const loop=(type,q)=>{const s=x.createBufferSource(),b=x.createBiquadFilter(),g=x.createGain();s.buffer=nb;s.loop=true;b.type=type;b.Q.value=q;g.gain.value=0;s.connect(b).connect(g).connect(out);s.start(0,Math.random());return {b,g};};
    const air=loop('bandpass',.5), breath=loop('bandpass',1.4), low=x.createGain(); air.b.frequency.value=340; breath.b.frequency.value=900; low.gain.value=0;
    for(const [h,v] of [[49,.6],[98.4,.3],[147.3,.1]]){const o=x.createOscillator(),g=x.createGain();o.frequency.value=h;g.gain.value=v;o.connect(g).connect(low);o.start();} low.connect(out);
    this.home={air,breath,low};
    this.next = x.currentTime + 4;
  }
  chord(k) { if (!this.x) return; (CH[k] || CH.star).forEach((h, i) => this.osc[i].forEach(o => o.frequency.setTargetAtTime(h * PITCH, this.x.currentTime, 1.2))); this.k = k; }
  tone(freq, dur = 1.5, vol = .1, type = 'sine', to) { if (!this.x) return; const x = this.x, t = x.currentTime, o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.setValueAtTime(freq * PITCH, t); if (to) o.frequency.exponentialRampToValueAtTime(to * PITCH, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(this.out); g.connect(this.rev); o.start(); o.stop(t + dur + .05); }
  // A blast: a filtered noise crack sweeping down, a sub-bass thump under
  // it, and for the big ones a long low rumble that rolls on in the reverb.
  boom(vol = .5, f = 500) {
    if (!this.x) return; const x = this.x, t = x.currentTime, dur = 1.4 + Math.min(1, vol) * 1.8;
    const s = x.createBufferSource(), l = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise;
    l.frequency.setValueAtTime(f * PITCH, t); l.frequency.exponentialRampToValueAtTime(32, t + dur * .85);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(l).connect(g); g.connect(this.out); g.connect(this.rev); s.start(); s.stop(t + dur + .1);
    const o = x.createOscillator(), og = x.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(74 * PITCH, t); o.frequency.exponentialRampToValueAtTime(21, t + .9);
    og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(Math.min(.9, vol * 1.1), t + .015); og.gain.exponentialRampToValueAtTime(.001, t + 1.1);
    o.connect(og).connect(this.out); o.start(); o.stop(t + 1.2);
    if (vol > .25) {
      const n = x.createBufferSource(), nl = x.createBiquadFilter(), ng = x.createGain(), tail = 2.5 + vol * 3; n.buffer = this.noise; n.loop = true; nl.frequency.value = 85; nl.Q.value = .9;
      ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(vol * .7, t + .25); ng.gain.exponentialRampToValueAtTime(.001, t + tail);
      n.connect(nl).connect(ng); ng.connect(this.out); ng.connect(this.rev); n.start(t); n.stop(t + tail + .1);
    }
  }
  // Guns: the crack of the discharge, its falling whine and the kick of the mount.
  shot(kind, near = 1) {
    if (!this.x) return; const x = this.x, t = x.currentTime, K = { turret: [.34, 2600, .16, 620, 70, .34, 58], nose: [.13, 3800, .08, 980, 240, .06, 90], pistol: [.12, 5200, .07, 1500, 380, .05, 130], pulse: [.3, 6800, .5, 2400, 60, .26, 74] }[kind]; if (!K) return; const [v0, f, d, w0, w1, sub0, s0] = K, v = v0 * near, sub = Math.max(.001, sub0 * near), j = .94 + Math.random() * .12;
    const n = x.createBufferSource(), b = x.createBiquadFilter(), g = x.createGain(); n.buffer = this.noise; b.type = 'bandpass'; b.Q.value = .5; b.frequency.setValueAtTime(f * j, t); b.frequency.exponentialRampToValueAtTime(f * .12, t + d); g.gain.setValueAtTime(v * 1.5, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); n.connect(b).connect(g); g.connect(this.out); g.connect(this.rev); n.start(t, Math.random()); n.stop(t + d + .02);
    const o = x.createOscillator(), og = x.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(w0 * j, t); o.frequency.exponentialRampToValueAtTime(w1, t + d * 1.2); og.gain.setValueAtTime(v * .5, t); og.gain.exponentialRampToValueAtTime(.0005, t + d * 1.3); o.connect(og); og.connect(this.out); og.connect(this.rev); o.start(t); o.stop(t + d * 1.4);
    const k = x.createOscillator(), kg = x.createGain(); k.frequency.setValueAtTime(s0 * 2.2, t); k.frequency.exponentialRampToValueAtTime(s0 * .55, t + .16); kg.gain.setValueAtTime(sub, t); kg.gain.exponentialRampToValueAtTime(.0005, t + .24); k.connect(kg).connect(this.out); k.start(t); k.stop(t + .26);
  }
  // Aboard a ship that is hurt: two low notes, far or near.
  alarm(v, fire) { this.tone(fire ? 392 : 330, .28, v, 'square', fire ? 370 : 330); setTimeout(() => this.tone(fire ? 294 : 330, .34, v * .8, 'square', fire ? 280 : 330), 300); }
  zap() { this.tone(1300, .18, .05, 'triangle', 300); }
  chime(i = 0) { this.tone(PENTA[i % 7], 2.5, .12); this.tone(PENTA[i % 7] * 2, 1.6, .03); }
  fanfare() { [0, 2, 4, 6].forEach((n, i) => setTimeout(() => this.chime(n), i * 130)); }
  // The game opening: a slow, deep swell, no static.
  arrive() { this.tone(41, 4.5, .16, 'sine', 55); this.tone(61.7, 4, .07, 'triangle', 82.4); this.tone(123.5, 3.2, .025, 'sine', 164.8); }
  warp() { this.tone(60, 3, .25, 'sawtooth', 900); this.boom(.5, 2500); }
  update(speed, muf) { if (!this.x || !isFinite(speed)) return; const t = this.x.currentTime; this.eg.gain.setTargetAtTime(Math.min(.3, speed / 3800), t, .12); this.ef.frequency.setTargetAtTime((120 + Math.min(1600, speed * .5)) * PITCH, t, .2); this.f.Q.setTargetAtTime(muf ? 6 : .6, t, .5);
    if (t > this.next) { this.next = t + 9 + Math.random() * 16; const c = CH[this.k] || CH.title; this.tone(c[Math.random() * c.length | 0] * (Math.random() < .5 ? 4 : 2), 5, .011); } }
  propulsion(level,rover) {
    if (!this.surface) return;
    const {filter,jet,motor,hum}=this.surface, t=this.x.currentTime;
    filter.frequency.setTargetAtTime(420+level*1860,t,.045);
    jet.gain.setTargetAtTime(.42*level,t,.055);
    motor.frequency.setTargetAtTime((64+level*94+rover*66)*PITCH,t,.08);
    hum.gain.setTargetAtTime(.07*level+.055*rover,t,.06);
  }
  // inside: 0..1 air and machines; suit: 0..1 breathing; t: seconds, for the breath.
  station(inside, suit, now = 0) {
    if (!this.home) return; const { air, breath, low } = this.home, t = this.x.currentTime, p = now % 4.2 / 4.2, k = p < .36 ? Math.sin(p / .36 * Math.PI) : p > .46 && p < .92 ? .75 * Math.sin((p - .46) / .46 * Math.PI) : 0;
    air.g.gain.setTargetAtTime(.075 * inside, t, .25); low.gain.setTargetAtTime(.045 * inside, t, .3); breath.g.gain.setTargetAtTime(.16 * suit * k, t, .06); breath.b.frequency.setTargetAtTime(p < .42 ? 1150 : 720, t, .08); }
  // A rush of air or a scrape: noise whose colour slides from a to b.
  rush(a, b, dur = .5, vol = .2, q = 1) { if (!this.x) return; const x = this.x, t = x.currentTime, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.03, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g); g.connect(this.out); g.connect(this.rev); s.start(t, Math.random()); s.stop(t + dur + .05); }
  mute() { if (!this.x) return; this.m = !this.m; this.out.gain.setTargetAtTime(this.m ? 0 : .5, this.x.currentTime, .1); return this.m; }
}
