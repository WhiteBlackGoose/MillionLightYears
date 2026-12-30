import {MathUtils} from 'three';

// Camera angles are relative to the avatar, including its roll in zero g.
// Keep them separate from the orientation used by movement and animation.
export function beginLook(actor){
  actor.orbit ??= {yaw:0,pitch:0};
  actor.orbit.held=true;
  actor.orbit.pinned=false;
  actor.orbit.aim=false;
}

// With a weapon the same drag aims: what goes past the reach of the arms turns
// the body, and letting go leaves the aim where it is.
export const REACH=.6;
export function beginAim(actor){
  beginLook(actor);
  actor.orbit.aim=true;
}
function turn(actor,yaw,pitch){
  // Afloat the body turns by mouse counts (station/body.js), .0022 rad each.
  if(actor.eva){ actor.mx-=yaw/.0022; actor.my-=pitch/.0022; }
  else { actor.yaw+=yaw; actor.pitch=MathUtils.clamp(actor.pitch+pitch,-1.5,1.5); }
}

// The button came up: swing back, or stay put while pin (Ctrl) is down.
export function endLook(actor,pin=false){
  const orbit=actor?.orbit;
  if(!orbit?.held)return;
  if(orbit.aim){ turn(actor,orbit.yaw,orbit.pitch); actor.orbit=null; return; }
  orbit.held=false;
  orbit.pinned=pin;
}
export const looking=actor=>!!(actor?.orbit?.held || actor?.orbit?.pinned);

export function dragLook(actor,dx,dy){
  const orbit=actor.orbit;
  if(!orbit?.held)return false;
  const yaw=orbit.yaw-dx*.0035;
  orbit.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
  orbit.pitch=MathUtils.clamp(orbit.pitch-dy*.0035,-1.47-actor.pitch,1.47-actor.pitch);
  if(orbit.aim){ const past=orbit.yaw-MathUtils.clamp(orbit.yaw,-REACH,REACH); if(past){ turn(actor,past,0); orbit.yaw-=past; } }
  return true;
}

export function cameraOrbit(actor,dt){
  const orbit=actor.orbit;
  if(orbit && !orbit.held && !orbit.pinned){
    const decay=Math.exp(-10*dt);
    orbit.yaw*=decay;
    orbit.pitch*=decay;
    if(Math.abs(orbit.yaw)+Math.abs(orbit.pitch)<.0001)actor.orbit=null;
  }
  return actor.orbit;
}
