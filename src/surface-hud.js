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

function panel(w,env,r) {
  const {oxygen,time,temperature,gravity,pressure,air,safe,weather,sun,flux,ship,guide,status}=env;
  const speed=w.velocity.length(), fuel=w.pack?.charge??1;
  const level=r ? w.vent ? 1-w.vent/2.4 : w.pressure : fuel;
  const label=r ? w.vent ? 'Tap to hop' : w.pressure ? 'Release to jump' : 'Hold Space' : 'Jetpack'+status;
  const heading=guide.find(([name])=>name==='Ship bearing')?.[1]||'';
  const sites=guide.filter(([name])=>name!=='Ship bearing');
  const content=`<header><i></i>${r?'Magnetic drive':'Life support'}<span>${r?w.home?'Homing':'Manual':w.diving?'Dive':w.swimming?'Swim':w.flying?'Flight':'EVA'}</span></header>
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
    ${r ? `<footer>Q/Wheel · ${w.burstMode?'Burst ×5':'Single'} · Right-click to fire<br>Shift boost · F ${w.home?'cancel':'return'} · R dismount<br>L · Headlights ${w.headlights===false?'off':'on'}</footer>` : `<footer><b>⌂ &nbsp; Ship &nbsp; ${ship}</b> &nbsp; ${heading}
    ${sites.map(site=>`<div>◇ &nbsp; ${site[0]} &nbsp; ${site[1]}</div>`).join('')}</footer>
    ${w.caveEntry?'<div>E · Return to the entrance</div>':env.entrance?'<div>E · Descend into cavern</div>':w.diving?`<div>Depth ${Math.round(w.depth||0)} m · Space ↑ · X ↓</div>`:env.sea&&!w.rover?'<div>X · Dive &nbsp; Shift · Swim faster</div>':''}
    <div class="climate"><b class="${safe?'':'danger'}">${safe?'Breathable':!air?'Vacuum':'Helmet sealed'}</b> · ${weather}
    <div>${temperature} °C &nbsp; / &nbsp; ${pressure} atm &nbsp; / &nbsp; ${gravity} g</div>
    ☼ ${sun}° · ${flux} W/m² · ${pressure<.2?'High radiation':'Shielded'}<div>${air||'No atmosphere'} · ${env.roverHint}</div></div>`}`;
  return content;
}

export function surfaceHUD(e,w,env) {
  const content='<article>'+panel(w,env,false)+'</article>'+
    (w.rover?'<article class="board">'+panel(w,env,true)+'</article>':'');
  if(e.dataset.view!==content) {
    e.dataset.view=content;
    e.innerHTML=content;
  }
}
