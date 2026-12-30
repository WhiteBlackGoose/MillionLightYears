import {cameraOrbit} from './free-look.js';
import { MathUtils, Vector3 } from 'three';

// Exact critically damped step for a fixed target over one frame.
function follow(axis,target,frequency,dt) {
  const offset=axis.value-target;
  const travel=(axis.speed+offset*frequency)*dt;
  const decay=Math.exp(-frequency*dt);
  axis.value=target+(offset+travel)*decay;
  axis.speed=(axis.speed-frequency*travel)*decay;
  return axis.value;
}

export function chaseView(walk,body,up,forward,contacts,dt) {
  const pivot=walk.pos.clone().sub(body.pos).addScaledVector(up,-.32);
  let pitch=walk.pitch-.14, rise=0;
  if(walk.rover) {
    // Radial height stays stable while the planet rotates and the ship moves.
    // Only the automatic response is filtered. Mouse input stays immediate.
    const height=pivot.length()-body.R;
    const rig=walk.chase ??= {
      height:{value:height,speed:0},grade:{value:0,speed:0}
    };
    const slope=Math.atan2(-walk.hoverUp.dot(forward),walk.hoverUp.dot(up));
    const grade=follow(rig.grade,slope,6,dt);
    const weight=MathUtils.smoothstep(Math.abs(grade),.015,.42);
    pitch=MathUtils.clamp(walk.pitch-.24+grade*(.38+.44*weight),-1.47,1.47);
    const filtered=follow(rig.height,height,12,dt);
    // Allow relative motion in frame, but stay close during a big landing.
    rise=.9*Math.tanh((filtered-height)/.9);
    rig.height.value=height+rise;
  } else walk.chase=null;

  // First person, on foot: the eye behind the visor, the view straight
  // along the mouse heading and pitch.
  // Riding the outside lift: a still view from beside the glass.
  if(walk.liftView && !walk.pov) return {position:walk.liftView.clone(),look:walk.pos.clone().sub(walk.liftView).normalize()};
  if(walk.pov && !walk.rover) {
    const orbit=cameraOrbit(walk,dt), tilt=MathUtils.clamp(walk.pitch+(orbit?.pitch??0),-1.5,1.5);
    if(orbit) forward=forward.clone().applyAxisAngle(up,orbit.yaw);
    const look=forward.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up,Math.sin(tilt));
    walk.boom=0;
    // Looking down, the head leans out over the chest plate.
    const lean=Math.max(0,-Math.sin(tilt));
    return {position:walk.pos.clone().addScaledVector(up,-.1-.1*lean).addScaledVector(forward,.13+.22*lean),look,pov:true};
  }
  // First person in the rover: from the rider's visor, following the slope.
  if(walk.pov && walk.riderEye) {
    const orbit=cameraOrbit(walk,dt), f=orbit?forward.clone().applyAxisAngle(up,orbit.yaw):forward;
    const tilt=MathUtils.clamp(pitch+.19+(orbit?.pitch??0),-1.47,1.47);
    walk.boom=0;
    return {position:walk.riderEye.clone(),look:f.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up,Math.sin(tilt)),pov:true};
  }
  // Orbit only the view. Steering and suspension keep the original heading.
  const orbit=cameraOrbit(walk,dt);
  if(orbit) {
    forward=forward.clone().applyAxisAngle(up,orbit.yaw);
    pitch=MathUtils.clamp(pitch+orbit.pitch,-1.47,1.47);
  }
  const look=forward.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch));
  const length=walk.rover ? 6.1 : 4.5;
  // Sweep from the actual rider, including the vertical camera offset.
  const arm=look.clone().negate().addScaledVector(up,rise/length);
  const probe=new Vector3(), dir=new Vector3();
  function clear(distance) {
    probe.copy(pivot).addScaledVector(arm,distance);
    dir.copy(probe).normalize();
    // Inside a cavity the rock around it is what blocks the view.
    const open=body.terrain.edits?.holes?.length && !walk.diving && body.terrain.gap ? body.terrain.gap(probe)>=.24 :
      probe.length()>=body.R+(walk.diving?body.terrain.raw(dir):body.terrain.height(dir))+.24;
    return open && !contacts.collide(probe,.23,.1);
  }
  let reach=0;
  for(let i=1;i<=20;i++) {
    let next=length*i/20;
    if(clear(next)) {reach=next;continue;}
    // Refine the contact to avoid zooming in 30 cm steps against a slope.
    if(walk.rover) for(let j=0;j<5;j++) {
      const mid=(reach+next)*.5;
      if(clear(mid)) reach=mid;
      else next=mid;
    }
    break;
  }
  const old=walk.boom ?? reach;
  walk.boom=walk.rover ? Math.min(reach,MathUtils.damp(old,reach,5,dt)) : Math.min(reach,old+dt*7);
  return {position:pivot.addScaledVector(arm,walk.boom).add(body.pos),look};
}
