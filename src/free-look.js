import {MathUtils} from 'three';

// Camera angles are relative to the avatar, including its roll in zero g.
// Keep them separate from the orientation used by movement and animation.
export function beginLook(actor){
  actor.orbit ??= {yaw:0,pitch:0};
  actor.orbit.held=true;
  actor.orbit.pinned=false;
}

// The button came up: swing back, or stay put while pin (Ctrl) is down.
export function endLook(actor,pin=false){
  const orbit=actor?.orbit;
  if(!orbit?.held)return;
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
