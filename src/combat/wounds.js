// The ship's wounds as one meets them: what a hit does to it (damage.js), the
// fire, smoke and sparks in the room and outside, its light, the alarm, the
// small ship on the HUD that shows where, and mending by hand (E held).
import * as T from 'three';
import { ShipDamage } from './damage.js';
import { strike, middle, SECTIONS, wallAt } from './sections.js';
import { Blaze, hullPatch, scorchMat } from './blaze.js';
import { clearance } from '../station/body.js';
import { roomAt } from '../station/plan.js';
import { flat, shipPath } from '../station/aboard.js';
import { icon } from '../holo.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), ZERO = V();
// Ship axes (metres) <-> station metres.
const toStation = (v, q) => { v.applyQuaternion(q); return v.set(v.x, -v.z, v.y); }, toWorld = (v, q) => v.set(v.x, v.z, -v.y).applyQuaternion(q);
const biteOf = a => 1.5 + a * 1.6; // what a bolt that costs the shield so much does to the section it strikes

export function wounds({ ship, laser, audio, HOST, place }) {
  const st = ship.interior, D = new ShipDamage({ solids: null }), q = ship.group.quaternion, qi = new T.Quaternion(), fx = laser.fx;
  const frame = { get pos() { return place(); }, get spinQ() { return q; }, g: 0, terrain: {} }, vis = new Map(), a0 = V(), b0 = V();
  // ---- what the attackers ask (world axes, from the ship's middle)
  function strikeShip(a, b) { qi.copy(q).invert(); const h = strike(toStation(a0.copy(a), qi), toStation(b0.copy(b), qi)); if (h) h.out = toWorld(h.n.clone(), q); return h; }
  function shipPoint(k, out) { return toWorld(out.copy(middle(SECTIONS[Math.min(SECTIONS.length - 1, k * SECTIONS.length | 0)])), q); }
  function hit(amount, h) { if (h) { D.solids = st.solids || null; D.hit(h.id, biteOf(amount), h.p, h.n); const v = vis.get(h.id); if (v) v.heat = 1; } }

  // ---- HUD: the ship from the side with its hurt places, and a mark in the room
  const el = document.createElement('div'); el.id = 'wounds'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', 'Damage to the ship');
  el.innerHTML = `<svg viewBox="-122 -152 244 212" aria-hidden="true"><path class="ship" d="${shipPath()}"/><g></g></svg>`; const dots = el.querySelector('g'); document.body.append(el);
  const marks = document.createElement('div'); marks.id = 'wmarks'; document.body.append(marks);
  const ring = 'M12 1.500a10.500 10.500 0 1 1-.01 0';
  let shown = -1, alarmT = 0, alarms = 0, had = 0, sparkT = 0, working = null, workT = 0, warm = 4, healed = [], base = null;
  const NS = 'http://www.w3.org/2000/svg';
  function view(id, w) {
    let v = vis.get(id); if (v) return v; const { p: wall, n } = wallAt(id, V(...w.at)), at = V(...w.at); v = { id, wall, n, heat: 1, gone: 0 };
    const foot = wall.clone().addScaledVector(n, .55).setY(at.y - 1.05); let top = .5; while (top < 7 && clearance(foot.x, foot.y + top, foot.z, 0, null) < -.1) top += .1;
    v.fire = new Blaze(); v.fire.position.copy(foot); v.fire.top = top; v.fire.visible = false; st.group.add(v.fire); v.foot = foot; v.light = foot.clone().addScaledVector(n, .25); v.light.y += .8;
    v.mark = document.createElement('div'); v.mark.innerHTML = `<svg class="prog" viewBox="0 0 24 24"><path d="${ring}" pathLength="1"/></svg><span></span><b></b>`; marks.append(v.mark);
    if (w.out) { const p = V(...w.out), m = V(...w.n), g = hullPatch(ship, p, m, 2.6); v.out = g?.p || p; v.outN = m; if (g) { v.scar = new T.Mesh(g.geometry, scorchMat()); v.scar.renderOrder = 3; v.scar.name = 'Scorch'; ship.plan.add(v.scar); } v.jet = new Blaze(true); v.jet.position.copy(v.out); v.jet.n.copy(m); ship.plan.add(v.jet); }
    vis.set(id, v); return v;
  }
  function drop(v) { v.fire.removeFromParent(); v.mark.remove(); if (v.scar) { v.scar.removeFromParent(); v.scar.geometry.dispose(); v.scar.material.dispose(); } v.jet?.removeFromParent(); vis.delete(v.id); }
  // The light of a hurt room. What the crew set (red alert) is put back after the frame.
  function mood(id) { const u = st.u; if (!base) { base = [u.uDim.value, u.uAlarm.value]; queueMicrotask(() => { [u.uDim.value, u.uAlarm.value] = base; u.uFire.value.w = 0; base = null; }); }
    const w = D.w.get(id), t = u.uTime.value; let dim = base[0], alarm = base[1], fire = 0;
    if (w?.hurt) { const k = Math.min(1, (100 - w.hp) / 70), n = Math.sin(t * 13.7) + Math.sin(t * 31.1 + 1.3) + Math.sin(t * 5.3); dim *= 1 - k * (.38 + (n > 1.25 ? .45 : 0)); alarm = Math.max(alarm, .8); const v = vis.get(id); if (w.fire > 0 && v) { fire = w.fire * (2.1 + .5 * Math.sin(t * 17) * Math.sin(t * 7.3)); u.uFire.value.set(v.light.x, v.light.y, v.light.z, fire); } }
    u.uDim.value = dim; u.uAlarm.value = alarm; if (!fire) u.uFire.value.w = 0; }
  const sparksAt = (p, n, k, hot) => { const at = V(p.x, p.z, -p.y), m = V(n.x, n.z, -n.y); fx.burst(frame, k, (i, o) => { o.p.copy(at); o.v.randomDirection().addScaledVector(m, 1.1).multiplyScalar(rnd(.6, 3.2)); o.t = 0; o.life = rnd(.2, .7); o.size = rnd(.012, .03); o.heat = hot; o.drag = .8; }); };

  // Foam from p (station metres) along `to`, d long.
  function stream(p, to, d) { const life = .3 + d / 32, drag = 1.6, k = drag / (1 - Math.exp(-drag * life)); for (let i = 0; i < 3; i++) { const m = to.clone().add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(.03 + d * .045)).multiplyScalar(k); fx.puff(frame, V(p.x, p.z, -p.y), V(m.x, m.z, -m.y), life * rnd(.85, 1.1), .05, [.93, .97, 1], { fall: false, grow: 5 + d * .9, drag, kind: 1, a: .62, delay: i * .016 }); } }
  // A crewmate at work: from the nozzle, relative to the eye, along dir (world axes).
  function mateSpray(m, dir, weld) { qi.copy(q).invert(); const p = toStation(m.clone().sub(ship.group.position), qi), t = toStation(dir.clone(), qi); if (weld) sparksAt(p.addScaledVector(t, .1), t, 3, 1); else stream(p, t.multiplyScalar(5), 5); }
  // c: { dt, I (who is aboard), hold (E held), on (HUD shown), cam, up (away from the ground, world, or null), air 0..1, inRoom }
  function step(c) {
    if (HOST.on && warm > 0) { if (warm-- === 4) { warmers = [new Blaze(), new Blaze(true)]; ship.plan.add(...warmers); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(9, 3)); g.setAttribute('at', new T.Float32BufferAttribute(9, 3)); const m = new T.Mesh(g, scorchMat()); m.frustumCulled = false; ship.plan.add(m); warmers.push(m); } else if (!warm) { for (const m of warmers) m.removeFromParent(); warmers = null; } }
    working = near = null; if (!D.any && !vis.size && !healed.length) { if (shown !== -1) { shown = -1; el.className = ''; dots.replaceChildren(); st.setMood(null); } return 0; }
    const { dt, I } = c, inside = !!I, busy = inside && !I.buck && !I.ride && !I.eva && I.gun == null && !I.survey; D.calm = !HOST.on; D.step(dt);
    // Mending.
    // Outside (c.foot: from the ship's middle to the person, world axes; or afloat) with the jet, at what one looks at.
    qi.copy(q).invert(); const afoot = !busy && (c.foot || I?.eva && !I.ride) ? (c.foot ? toStation(c.foot.clone(), qi) : I.p) : null;
    const id = busy ? D.near(I.p) : afoot ? D.nearOut(afoot, toStation(ship.group.position.clone().negate(), qi), toStation(V(0, 0, -1).applyQuaternion(c.cam.quaternion), qi)) : null; near = id;
    if (id && c.hold) { const was = D.state(id); D.work(id, dt); working = id; const now = D.state(id), v = vis.get(id); if (v) { v.doing = was === 'burning' ? 'foam' : 'weld'; v.afoot = !!afoot; v.eyeY = I ? I.p.y - .1 : 0; } if ((workT -= dt) < 0 && v) { workT = was === 'burning' ? .05 : .09;
        const m = c.nozzle?.(), jet = m ? toStation(m.sub(ship.group.position), qi) : null, hole = v.wall.clone().addScaledVector(v.n, .05).setY(I && !afoot ? I.p.y - .1 : 0);
        if (jet) { // out of the tool in the hands: a dense stream, and white steam where it lands
          const goal = afoot ? v.out.clone() : was === 'burning' ? v.foot.clone().add(V(rnd(-.25, .25), rnd(.1, .7), rnd(-.25, .25))) : hole, to = goal.clone().sub(jet), d = to.length();
          if (was === 'burning') { stream(jet, to, d); const p = goal.addScaledVector(afoot ? v.outN : v.n, .1); fx.puff(frame, V(p.x, p.z, -p.y), V(rnd(-.5, .5), rnd(.5, 1.6), rnd(-.5, .5)), rnd(.7, 1.3), .25, [.85, .88, .9], { fall: false, grow: afoot ? 7 : 3.5, drag: 1, kind: 1, a: .4, delay: Math.min(.5, d / 40) }); if (Math.random() < .5) audio.boom(.035, 3200); }
          else { sparksAt(goal, afoot ? v.outN : v.n, 8, 1); fx.puff(frame, V(goal.x, goal.z, -goal.y), ZERO, .08, afoot ? .3 : .16, [9, 14, 22], { fall: false, grow: .2, drag: 0 }); if (d > 1) for (let k = 0; k < 3; k++) { const p = jet.clone().addScaledVector(to, Math.random()); fx.puff(frame, V(p.x, p.z, -p.y), ZERO, .07, .03, [2, 6, 13], { fall: false, grow: 1, drag: 0 }); } if (Math.random() < .5) audio.tone(rnd(90, 150), .06, .03, 'sawtooth', 70); } }
      }
      if (now !== was) { audio.tone(was === 'burning' ? 440 : 520, .16, .08, 'sine', was === 'burning' ? 560 : 780); if (now === 'ok') healed.push({ id, t: 1.6 }); } }
    // What there is to see.
    qi.copy(q).invert(); const up = c.up ? toStation(a0.copy(c.up), qi) : null; let burning = false;
    for (const [k, w] of D.w) { if (!w.hurt && w.hp > 92) continue; const v = view(k, w), f = w.fire; burning ||= f > 0; v.gone = 0; v.heat = Math.max(f > 0 ? .75 : w.hurt ? .3 : .06, v.heat * Math.exp(-dt * .5));
      v.k = (v.k || 0) + ((f > 0 ? .3 + .7 * f : 0) - (v.k || 0)) * Math.min(1, dt * 4); v.fire.k = v.k < .02 ? 0 : v.k; v.fire.visible = v.fire.k > 0 && inside; v.fire.up.set(0, I?.weight ? 1 : 0, 0); v.fire.n.copy(v.n);
      if (v.scar) { v.scar.material.uniforms.uHeat.value = v.heat; v.scar.material.uniforms.uHurt.value = Math.min(1, (100 - w.hp) / 40 + .2); }
      if (v.jet) { v.jet.k = f > 0 ? .35 + .65 * f : w.hurt ? .12 : 0; v.jet.visible = v.jet.k > 0; v.jet.air = c.air; v.jet.up.copy(up || ZERO); } }
    for (const v of [...vis.values()]) if (!D.w.has(v.id)) { v.gone += dt; v.fire.visible = false; if (v.jet) v.jet.visible = false; v.mark.className = ''; if (v.scar) v.scar.material.uniforms.uHurt.value = Math.max(0, .5 - v.gone / 3); if (v.gone > 1.5) drop(v); }
    if (inside && (sparkT -= dt) < 0) { sparkT = rnd(.15, 1.3); const here = I.room?.id, w = D.w.get(here), v = vis.get(here); if (w?.hurt && v) { const p = v.wall.clone().addScaledVector(v.n, .04); p.y += rnd(.1, 1.1); sparksAt(p, v.n, 12 + Math.random() * 14 | 0, .9); audio.tone(rnd(1800, 3400), .03, .025, 'square', 300); } }
    st.setMood(inside && D.bad.size ? mood : null);
    // Alarm: at once and three times for every new wound, then seldom while it burns.
    const n = D.bad.size + D.burning; if (n > had) alarms = 3; had = n; if (n && (alarmT -= dt) < 0) { const loud = inside && !I.eva; if (alarms > 0) { alarms--; alarmT = 1.3; audio.alarm(loud ? .05 : .022, burning); } else { alarmT = burning ? 5 : 1.5; if (burning && loud) audio.alarm(.022, true); } }
    // The small ship.
    for (const h of healed) h.t -= dt; const m0 = healed.length; healed = healed.filter(h => h.t > 0);
    const key = D.version + healed.length * 1e6 + (D.any ? 0 : .5); if (key !== shown || m0 !== healed.length) { shown = key; dots.replaceChildren(); const put = (k, cls) => { const m = middle(k), [x, y] = flat(m), e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', x.toFixed(1)); e.setAttribute('cy', y.toFixed(1)); e.setAttribute('r', cls === 'fire' ? 11 : 8.5); e.setAttribute('class', cls); dots.append(e); }; for (const k of D.bad) put(k, D.state(k) === 'burning' ? 'fire' : 'hurt'); for (const h of healed) put(h.id, 'ok'); el.className = D.bad.size || healed.length ? 'on' : ''; }
    el.classList.toggle('show', !!c.on);
    let me = dots.querySelector('.me'); if (inside && !I.eva) { if (!me) { me = document.createElementNS(NS, 'circle'); me.setAttribute('class', 'me'); me.setAttribute('r', 4); dots.append(me); } const [x, y] = flat(I.p); me.setAttribute('cx', x.toFixed(1)); me.setAttribute('cy', y.toFixed(1)); } else me?.remove();
    // Marks in the room, or at the edge of the picture: the way to go.
    const seen = c.on && (busy || afoot), who = afoot || I?.p, spot = w => afoot ? w.out : w.at, L = seen ? [...D.bad].filter(k => spot(D.w.get(k))).map(k => ({ k, w: D.w.get(k) })).sort((a, b) => a0.set(...spot(a.w)).distanceTo(who) - a0.set(...spot(b.w)).distanceTo(who)).slice(0, 2).map(o => o.k) : [], cq = c.cam.quaternion, tan = Math.tan(c.cam.fov * Math.PI / 360);
    for (const v of vis.values()) { if (!L.includes(v.id)) { v.mark.className = ''; continue; } const w = D.w.get(v.id), d = a0.set(...spot(w)).distanceTo(who), p = toWorld(afoot ? b0.copy(v.out) : b0.copy(v.wall).setY(w.at[1] + .2), q).add(ship.group.position).applyQuaternion(qi.copy(cq).invert());
      let x = p.x / (tan * c.cam.aspect), y = p.y / tan, z = -p.z; const off = z <= .05 || Math.abs(x) > z * .9 || y > z * .82 || y < z * -.45; if (off) { const k = Math.max(Math.abs(x) / .9, y > 0 ? y / .82 : -y / .45, 1e-3); x /= k; y /= k; } else { x /= z; y /= z; }
      const f = w.fire > 0 ? 'flame' : 'wrench'; if (v.ic !== f) { v.ic = f; v.mark.firstChild.nextSibling.innerHTML = icon(f); } const cls = `on ${f}${v.id === id ? ' near' : ''}${working === v.id ? ' work' : ''}`; if (v.mark.className !== cls) v.mark.className = cls;
      v.mark.style.transform = `translate(${((x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y) / 2 * innerHeight).toFixed(1)}px)`; const t = afoot && v.id === id ? 'E' : d > 3 ? Math.round(d) + ' m' : ''; if (v.mark.lastChild.textContent !== t) v.mark.lastChild.textContent = t; v.mark.querySelector('.prog path').style.strokeDasharray = `${D.progress(v.id).toFixed(3)} 2`; }
    // What the fire costs whoever stands in it.
    return inside && !I.buck && !I.eva && (!I.ride || I.ride.climb) ? D.scald(I.p) * dt : 0;
  }
  let warmers = null, near = null;
  return { mateSpray, damage: D, strike: strikeShip, shipPoint, hit, step, get near() { return near; }, get working() { return working; },
    // What is being worked at, relative to the eye in world axes, and with what.
    get task() { const v = working && vis.get(working); if (!v) return null; const out = v.afoot; return { kind: v.doing, at: toWorld(out ? v.out.clone() : v.doing === 'foam' ? v.foot.clone().setY(v.foot.y + .4) : v.wall.clone().setY(v.eyeY), q).add(ship.group.position) }; }, get bad() { return D.bad; }, state: id => D.state(id), at: p => D.state(roomAt(p).id),
    save: () => D.any ? D.exportState() : undefined, load(o) { for (const v of [...vis.values()]) drop(v); D.importState(o); D.take(); had = D.bad.size + D.burning; }, reset() { for (const v of [...vis.values()]) drop(v); if (D.any) D.reset(); had = 0; } };
}
