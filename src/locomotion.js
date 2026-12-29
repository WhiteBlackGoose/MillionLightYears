import { advanceRover } from './hover.js';
import { Vector3 } from 'three';

const grip = Math.cos(40*Math.PI/180)-1e-5;

const floorAt=(body,dir,r)=>body.terrain.floor ? body.terrain.floor(dir,r) : body.terrain.height(dir);

// A plain jump is left alone; what is faster than that is braked (injury starts at 8 m/s).
const BRAKE=22, softly=g=>Math.min(6.3,Math.max(5.2,Math.sqrt(2.4*g)*1.06));
export function advanceSuit(walk, body, props, dt, direction, lift, boost, heading) {
  if(walk.rover) return advanceRover(walk,body,props,dt,direction,boost,heading);
  walk.impact=0;
  const pos=walk.pos.clone().sub(body.pos), up=pos.clone().normalize();
  const velocity=walk.velocity;
  if (walk.liftSign!==lift) walk.ignition=0;
  walk.liftSign=lift;
  walk.ignition=lift ? Math.min(1,(walk.ignition || 0)+dt/.14) : 0;
  const spool=walk.ignition*(2-walk.ignition);
  const idle=!direction.lengthSq() && lift===0;
  // Static friction acts before gravity can push the feet into a slope.
  // Keep the contact in body coordinates to avoid accumulating orbital drift.
  if (idle && walk.grounded && walk.footing) {
    const planted=walk.footing.clone().applyQuaternion(body.terrain.q);
    const vertical=planted.clone().normalize();
    const ground=body.R+floorAt(body,vertical,planted.length()-1.2)+1.75;
    const boot=planted.clone().addScaledVector(vertical,-1.435);
    const support=props.collide(boot,.32,.04);
    if (Math.abs(planted.length()-ground)<.012 || (support && support.dot(vertical)>=grip)) {
      walk.pos.copy(body.pos).add(planted);
      return {up:vertical,jets:new Vector3()};
    }
  }
  walk.footing=null;
  velocity.addScaledVector(up,-velocity.dot(up));
  if (idle && walk.grounded) { velocity.set(0,0,0); walk.vy=0; }
  // Launch from the supporting surface without carrying downhill speed
  // into the initial low-thrust frames.
  if (lift>0 && walk.vy<0 && walk.vy>-2) {
    // When stepping downhill the sole can clear the slope by a few cm
    // between steps. Keep the same launch response across that gap.
    const near=walk.grounded || pos.length()<body.R+floorAt(body,up,pos.length()-1.2)+1.8;
    const support=!near && props.collide(pos.clone().addScaledVector(up,-1.48),.32,.04);
    if (near || (support && support.dot(up)>=grip)) walk.vy=0;
  }
  // Ground traction, free flight and powered manoeuvres have distinct controls.
  // Leave the horizontal component untouched throughout a ballistic jump.
  const powered=!walk.pack?.locked && (lift!==0 || (!walk.grounded && walk.flying));
  const speed=powered ? (boost ? 19 : 10) : (boost ? 9.5 : 4.8);
  const change=direction.clone().multiplyScalar(speed).sub(velocity);
  change.clampLength(0,dt*(boost ? 35 : 21));
  if(walk.grounded || powered) velocity.add(change);
  const jets=powered ? change.clone().divideScalar(dt) : new Vector3();
  const gravity=Math.max(.002,body.g);
  const vertical=lift>0 ? gravity+spool*(boost?26:12) : lift<0 ? -spool*(boost?39:23) : 0;
  // Limit commanded acceleration at cruise speed, retaining gravity on release.
  const limit=boost ? 33 : 20;
  const thrust=lift>0 ? Math.max(0,Math.min(vertical,gravity+(limit-walk.vy)/dt)) :
    lift<0 ? Math.min(0,Math.max(vertical,gravity+(-limit-walk.vy)/dt)) : 0;
  // The last reserve, kept for this alone: before the feet touch down it
  // brakes any fall by itself, also with the pack empty.
  let thrust1=thrust; walk.brake=0; const SOFT=softly(gravity);
  if(walk.pack && !walk.grounded && walk.vy<-SOFT) {
    const v=-walk.vy, reach=(v*v-SOFT*SOFT)/(2*BRAKE)+v*dt*2+.6;
    let high=pos.length()-body.R-floorAt(body,up,pos.length()-1.2)-1.75;
    if(props.collide) for(let d=1.4;d<Math.min(reach,high);d+=1.1) if(props.collide(pos.clone().addScaledVector(up,-1.435-d),.32,.04)) { high=d-1.1; break; }
    if(high<reach) {
      const most=Math.sqrt(SOFT*SOFT+2*BRAKE*Math.max(0,high-v*dt));
      if(v>most) { walk.brake=Math.min(260,(v-most)/dt+gravity-Math.min(0,thrust)); thrust1=Math.max(thrust,0)+walk.brake; }
    }
  }
  jets.addScaledVector(up,Math.min(60,thrust1));
  walk.vy=Math.max(-48,walk.vy+(thrust1-gravity)*dt);
  const inbound=walk.vy;
  const move=velocity.clone().addScaledVector(up,walk.vy);
  // Even at maximum descent, never cross a surface between samples.
  const steps=Math.max(1,Math.ceil(move.length()*dt/.19));
  const probe=new Vector3();
  let grounded=false, stable=false;
  // Follow a walkable descent one substep at a time. Never bridge a
  // cliff, pull down a jump or reattach an airborne astronaut.
  let following=walk.grounded && !powered && walk.vy<=0;
  const stride=velocity.length()*dt/steps;
  const gravityStep=Math.max(0,-walk.vy)*dt/steps;
  for(let i=0;i<steps;i++) {
    pos.addScaledVector(move,dt/steps);
    up.copy(pos).normalize();
    const floor=body.R+floorAt(body,up,pos.length()-1.2)+1.75;
    const drop=pos.length()-floor;
    const snap=following && drop+(i===0?gravityStep:0)<=stride*Math.tan(40*Math.PI/180)+.012;
    grounded=stable=false;
    if(snap || (drop<=.012 && move.dot(up)<=.001)) {
      pos.copy(up).multiplyScalar(floor);
      move.addScaledVector(up,-move.dot(up));
      grounded=stable=true;
    } else if(pos.length()<floor) pos.copy(up).multiplyScalar(floor);
    following=snap;
    for(const offset of [-1.43,-.92,-.41,-.14]) {
      probe.copy(pos).addScaledVector(up,offset);
      const n=props.collide(probe,.32,.04);
      if(!n) continue;
      pos.copy(probe).addScaledVector(up,-offset);
      const inward=move.dot(n);
      if(inward<0) move.addScaledVector(n,-inward);
      if(n.dot(up)>.57 && offset===-1.43 && lift<=0) {
        grounded=true;
        if(n.dot(up)>=grip) stable=true;
      }
    }
    // Cavity walls and ceilings: back out of the rock, keep sliding along it.
    for(const offset of [-1.3,-.6,.15]) {
      probe.copy(pos).addScaledVector(up,offset);
      const d=body.terrain.pushOut?.(probe,.35);
      if(!d) continue;
      pos.add(d);
      const n=d.clone().normalize(),inward=move.dot(n);
      if(inward<0) move.addScaledVector(n,-inward);
    }
  }
  up.copy(pos).normalize();
  if (stable && idle) {
    move.set(0,0,0);
    walk.footing=pos.clone().applyQuaternion(body.terrain.qi);
  }
  walk.vy=move.dot(up);
  // Downward speed the surface took away this frame.
  walk.impact=Math.max(0,Math.min(0,walk.vy)-inbound);
  velocity.copy(move).addScaledVector(up,-walk.vy);
  walk.grounded=grounded && lift<=0;
  walk.pos.copy(body.pos).add(pos);
  return {up,jets};
}
