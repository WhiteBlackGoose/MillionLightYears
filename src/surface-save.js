import { Quaternion, Vector3 } from 'three';
import {loadParking} from './parking.js';
import {clampSpread} from './rover-view.js';

// Store both poses in the rotating surface frame. The planet can travel
// a considerable distance even during the short terrain warm-up.
export function saveExcursion(body, ship, walk, elapsed) {
  const inverse=body.terrain.qi;
  const local=v=>v.clone().applyQuaternion(inverse).toArray();
  const relative=p=>local(p.clone().sub(body.pos));
  return {
    headlights:walk.headlights!==false,parked:walk.parked,burstMode:!!walk.burstMode,burstSpread:clampSpread(walk.burstSpread),
    caveEntry:walk.caveEntry,diving:!!walk.diving,pack:walk.pack, flying:!!walk.flying, rover:!!walk.rover, home:!!walk.home, body:body.name, ship:ship.landing?.ship??relative(ship.pos),
    suspension:walk.rover && walk.hoverUp ? {
      up:local(walk.hoverUp),coasting:walk.coasting,groundRate:walk.groundRate
    } : undefined,
    orientation:ship.landing?.orientation??inverse.clone().multiply(ship.q).toArray(),
    pos:relative(walk.pos), forward:local(walk.fwd), velocity:local(walk.velocity),
    yaw:walk.yaw, pitch:walk.pitch, turn:walk.turn, vy:walk.vy,
    grounded:walk.grounded, footing:walk.footing?.toArray(), elapsed
  };
}

export function restoreExcursion(data, body, ship, walk) {
  if (!data || !body?.terrain || body.name!==data.body) return false;
  const vectors=[data.ship,data.pos,data.forward,data.velocity];
  if (!vectors.every(v=>v?.length===3 && v.every(Number.isFinite)) ||
      data.orientation?.length!==4 || !data.orientation.every(Number.isFinite) ||
      ![data.yaw,data.pitch,data.turn,data.vy,data.elapsed].every(Number.isFinite)) return false;
  const spin=body.terrain.q;
  const rotate=(out,arr)=>out.fromArray(arr).applyQuaternion(spin);
  rotate(ship.pos,data.ship).add(body.pos);
  ship.q.copy(spin).multiply(new Quaternion().fromArray(data.orientation));
  rotate(walk.pos,data.pos).add(body.pos);
  rotate(walk.fwd,data.forward);
  rotate(walk.velocity,data.velocity);
  Object.assign(walk,{diving:!!data.diving,pack:data.pack,flying:!!data.flying,rover:!!data.rover,home:!!data.home,yaw:data.yaw,pitch:data.pitch,turn:data.turn,vy:data.vy,
    grounded:data.grounded,footing:data.footing ? new Vector3().fromArray(data.footing) : null,
    boom:4.5, ignition:0, liftSign:0});
  walk.headlights=data.headlights!==false;
  walk.burstMode=!!data.burstMode;
  walk.burstSpread=clampSpread(data.burstSpread);
  walk.parked=walk.rover?null:loadParking(data.parked);
  walk.hoverUp=data.suspension ? rotate(new Vector3(),data.suspension.up) : null;
  walk.coasting=!!data.suspension?.coasting;
  walk.groundRate=data.suspension?.groundRate;
  ship.ref=body;
  ship.state='walk';
  return true;
}
