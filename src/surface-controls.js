// A full tank gives eight seconds at rated lift. Empty tanks latch off
// until there is a usable reserve and the pilot has released thrust.
export function suitControls(walk,dt,g,space,down,boost) {
  const pack=walk.pack ??= {charge:1,delay:0,locked:false};
  const pressed=walk.jumpPressed || (space && !walk.spaceHeld);
  walk.jumpPressed=false;
  walk.spaceHeld=space;
  if (walk.rover) {
    if(pressed) walk.jumpArmed=true;
    recharge(pack,dt,true);
    return {lift:0,boost};
  }
  // Brief gaps between contacts on uneven ground are still part of a stride.
  if (walk.grounded) {
    walk.grace=.095;
    walk.flying=false;
  } else walk.grace=Math.max(0,(walk.grace||0)-dt);
  if (pressed) {
    const airborne=walk.grace<=0;
    // A jump only from the ground. In the air the pack lights and has to
    // brake the fall before it climbs: no kick upward out of nowhere.
    if (!airborne) {
      const impulse=Math.min(8,Math.max(1.2,Math.sqrt(2.4*g)));
      walk.vy=Math.max(0,walk.vy)+impulse;
    }
    walk.grounded=false;
    walk.footing=null;
    walk.grace=0;
    walk.flying=airborne && !pack.locked;
  }
  if (down && !walk.grounded && !pack.locked) walk.flying=true;
  if (pack.locked) walk.flying=false;
  const lift=walk.flying ? (down ? -1 : Number(space || pressed)) : 0;
  return {lift,boost};
}

function recharge(pack,dt,released) {
  pack.delay=Math.max(0,pack.delay-dt);
  if (!pack.delay) pack.charge=Math.min(1,pack.charge+dt/10);
  if (released && pack.charge>=.25) pack.locked=false;
}

export function usePack(pack,dt,jets,released) {
  const force=jets.length();
  if (force<.1) return recharge(pack,dt,released);
  pack.charge=Math.max(0,pack.charge-dt*Math.min(1.7,.55+force/48)/8);
  pack.delay=1.5;
  if (!pack.charge) pack.locked=true;
}
