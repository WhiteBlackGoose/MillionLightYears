// What one's own body and the suit let one hear when it gets serious: the
// heart when badly hurt, the breath when the air runs out, a growl when
// starving, and a short alarm of the suit at the moment something turns critical.
const FROM = { hp: 40, o2: .3, food: .1, power: .1 }, CRITICAL = { hp: 25, o2: .12 };
const mix = (a, b, k) => a + (b - a) * k;
export class Vitals {
  constructor() { this.t = { heart: 0, breath: 0, food: 0, power: 0 }; this.in = true; this.said = {}; }
  // v: { hp: 0..100, o2, food, power: 0..1 }. What is to be heard now: [{ k, bad: 0..1, ... }].
  step(dt, v, on = true) {
    const out = []; if (!on) return out; for (const k in this.t) this.t[k] -= dt;
    const bad = k => Math.max(0, Math.min(1, 1 - v[k] / FROM[k]));
    for (const k in CRITICAL) { if (v[k] < CRITICAL[k] && !this.said[k]) { this.said[k] = true; out.push({ k: 'alarm', what: k, bad: 1 }); } else if (v[k] > CRITICAL[k] * 1.5) this.said[k] = false; }
    if (bad('hp') > 0) { if (this.t.heart <= 0) { this.t.heart = mix(1.15, .5, bad('hp')); out.push({ k: 'heart', bad: bad('hp') }); } } else this.t.heart = 0;
    if (bad('o2') > 0) { if (this.t.breath <= 0) { const d = mix(2.1, .8, bad('o2')); this.t.breath = d; out.push({ k: 'breath', bad: bad('o2'), in: this.in, d }); this.in = !this.in; } } else { this.t.breath = 0; this.in = true; }
    if (bad('food') > 0 && this.t.food <= 0) { this.t.food = mix(40, 18, bad('food')); out.push({ k: 'growl', bad: bad('food') }); }
    if (bad('power') > 0 && this.t.power <= 0) { this.t.power = mix(14, 6, bad('power')); out.push({ k: 'power', bad: bad('power') }); }
    return out;
  }
}
// A breath through the helmet's valve: noise that opens going in and closes going out.
function breath(audio, { bad, in: inn, d }) {
  const x = audio.x; if (!x || !audio.noise || !audio.out) return; const t = x.currentTime, n = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(), len = d * .8, v = .1 + .22 * bad;
  n.buffer = audio.noise; n.loop = true; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(inn ? 500 : 1000, t); f.frequency.linearRampToValueAtTime(inn ? 1300 : 380, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + len * (inn ? .6 : .2)); g.gain.linearRampToValueAtTime(.0001, t + len); n.connect(f); f.connect(g); g.connect(audio.out); n.start(t, Math.random()); n.stop(t + len + .05); n.onended = () => { n.disconnect(); f.disconnect(); g.disconnect(); };
}
export function playVitals(list, audio, say) {
  for (const e of list) {
    if (e.k === 'heart') { const v = .16 + .3 * e.bad, thump = (f, q) => { audio.tone(f, .16, v * q, 'sine', f * .6); audio.tone(f * 2, .07, v * q * .35, 'triangle', f); }; thump(72, 1); setTimeout(() => thump(60, .75), 190 - 70 * e.bad); }
    else if (e.k === 'breath') breath(audio, e);
    else if (e.k === 'growl') { audio.tone(88, .7, .07, 'sawtooth', 52); setTimeout(() => audio.tone(64, .5, .05, 'sawtooth', 80), 520); }
    else if (e.k === 'power') { audio.tone(740, .14, .045, 'square', 700); setTimeout(() => audio.tone(494, .22, .045, 'square', 440), 170); }
    else if (e.k === 'alarm') { for (const i of [0, 1, 2]) setTimeout(() => audio.tone(e.what === 'hp' ? 880 : 1180, .13, .085, 'square', e.what === 'hp' ? 820 : 1180), i * 190); say(e.what === 'hp' ? 'Critical injuries' : 'Oxygen critical', true); }
  }
}
