import { icon } from './holo.js';
import { phone } from './device.js';
const pct=x=>Math.round(100*Math.max(0,Math.min(1,x)));
const arc='M 22 107 A 57 57 0 1 1 118 107';
function gauge(value,label,level) {
  return `<div class="instrument"><svg viewBox="0 0 140 126">
    <path d="${arc}" stroke="#305365" stroke-width="7"/>
    <path d="${arc}" stroke="currentColor" stroke-width="7" pathLength="100" stroke-dasharray="${pct(level)} 100"/>
    <path d="M 30 101 A 47 47 0 1 1 110 101" stroke="#bfdfee" stroke-width="4" stroke-dasharray="1 5"/>
    <path d="M12 70h10m96 0h10M70 10v11" stroke="white" stroke-width="2"/>
    </svg><strong>${value}</strong>${label}</div>`;
}

// One direction: what it is, how far, and an arrow turning with the view.
const far=m=>m<1000?Math.round(m)+' m':(m/1000).toFixed(1)+' km';
const way=({kind,name,m,turn})=>`<div class="way ${kind}" title="${name}">${icon(kind)}<b>${far(m)}</b><span style="transform:rotate(${Math.round(turn*180/Math.PI)}deg)">${icon('arrow')}</span></div>`;

function panel(w,env,r) {
  const {oxygen,time,temperature,gravity,pressure,air,safe,weather,sun,flux,guide,status}=env;
  const speed=w.velocity.length(), fuel=w.pack?.charge??1;
  const level=r ? w.vent ? 1-w.vent/2.4 : w.pressure : fuel;
  const label=r ? w.vent ? 'Tap to hop' : w.pressure ? 'Release to jump' : 'Hold Space' : 'Jetpack'+status;
  const content=`<header><i></i>${r?'Magnetic drive':'Life support'}<span>${r?w.home?'Homing':'Manual':w.diving?'Dive':w.swimming?'Swim':w.flying?'Flight':'EVA'}</span>${env.threat&&!r?env.threat:''}</header>
    <section>
      ${r?gauge(speed.toFixed(1),'m/s',speed/40):gauge(pct(oxygen)+'%','O₂',oxygen)}
      <div class="telemetry">${r?`<svg viewBox="0 0 120 54">
        <path stroke="#446578" stroke-dasharray="3 3" d="M0 29h120"/>
        <g transform="translate(60 29) rotate(${-env.pitch})">
        <path stroke="currentColor" stroke-width="2" d="M-50 0h35l9 5H6l9-5h35M0-12v9"/>
        <path stroke="#f8b37c" d="M-32 ${Math.min(18,w.clearance*6)}h64"/></g></svg>
        <b>${w.clearance.toFixed(1)} m</b> clearance
        <div class="${w.grade>60?'danger':''}">${Math.round(w.grade)}° slope</div>`:
        `<svg viewBox="0 0 120 54"><path stroke="currentColor" stroke-width="2" d="M1 29H22l6-9 7 19 9-35 9 44 6-19h18l6-7 6 7h30"/></svg>
        <b>${time}</b> remaining`}</div>
    </section>
    <div class="meter ${w.vent||w.pack?.locked?'caution':''}"><span>${pct(level)}%</span>${r?'Jump jets':'Fuel'} · ${label}
    <div><i style="width:${pct(level)}%"></i></div></div>
    ${r ? `<footer>Q/Wheel · ${w.burstMode?'Burst ×5':'Single'} · Right-click to fire<br>Shift boost · F ${w.home?'cancel':'return'} · R dismount<br>L · Headlights ${w.headlights===false?'off':'on'}</footer>` : `<footer class="ways">${guide.map(way).join('')}</footer>
    ${w.caveEntry?'<div>E · Return to the entrance</div>':w.diving?`<div>Depth ${Math.round(w.depth||0)} m · Space ↑ · X ↓</div>`:env.sea&&!w.rover?'<div>X · Dive &nbsp; Shift · Swim faster</div>':''}
    <div class="climate"><b class="${safe?'':'danger'}">${safe?'Breathable':!air?'Vacuum':'Helmet sealed'}</b> · ${weather}
    <div>${temperature} °C &nbsp; / &nbsp; ${pressure} atm &nbsp; / &nbsp; ${gravity} g</div>
    ☼ ${sun}° · ${flux} W/m² · ${pressure<.2?'High radiation':'Shielded'}<div>${air||'No atmosphere'} · ${env.roverHint}</div></div>`}`;
  return content;
}

export function surfaceHUD(e,w,env) {
  const fuel=w.pack?.charge ?? 1, level=w.rover ? w.vent ? 1-w.vent/2.4 : w.pressure || 0 : fuel;
  const content=phone ? `<article>${env.threat||''}<div class="meter ${w.vent||w.pack?.locked?'caution':''}"><span>${pct(level)}%</span>${w.rover?'Jump':'Jetpack'}<div><i style="width:${pct(level)}%"></i></div></div>
    ${w.diving?`Depth ${Math.round(w.depth||0)} m`:`<footer class="ways">${env.guide.map(way).join('')}</footer>`}</article>` : '<article>'+panel(w,env,false)+'</article>'+
    (w.rover?'<article class="board">'+panel(w,env,true)+'</article>':'');
  if(e.dataset.view!==content) {
    e.dataset.view=content;
    e.innerHTML=content;
  }
}
