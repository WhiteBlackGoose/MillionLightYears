import {Matrix4,Quaternion,Vector3} from 'three';
import {advanceRover} from './hover.js';

const v=(...a)=>new Vector3(...a);
const idle=v(),deckHeight=1.75;
export const boardingRange=5;

export function loadParking(data){
  if(!data || ![data.pos,data.forward,data.up].every(a=>a?.length===3 && a.every(Number.isFinite)))return null;
  return data;
}

export function readPose(data,b){
  const world=a=>v().fromArray(a).applyQuaternion(b.terrain.q);
  return {pos:world(data.pos).add(b.pos),hoverUp:world(data.up),fwd:world(data.forward),
    velocity:v(),vy:data.vy,vent:data.vent,coasting:data.coasting};
}

function storePose(data,b,rider){
  const local=p=>p.clone().applyQuaternion(b.terrain.qi).toArray();
  data.pos=local(rider.pos.clone().sub(b.pos));
  data.up=local(rider.hoverUp);
  data.vy=rider.vy;
  data.vent=rider.vent||0;
  data.coasting=!!rider.coasting;
}

function reset(w){
  w.home=w.jumpPressed=w.flying=w.jumpArmed=w.wallContact=w.coasting=w.grounded=w.swimming=false;
  w.vent=w.airDrive=w.bank=w.grace=w.groundRate=w.obstructed=w.pressure=w.burst=w.vy=0;
  w.chase=w.footing=w.hoverUp=null;
  w.velocity.set(0,0,0);
}

export function parkRover(w,b,contacts){
  const pos=w.pos.clone().sub(b.pos),up=pos.clone().normalize();
  const forward=w.fwd.clone().applyAxisAngle(up,w.yaw+w.turn).projectOnPlane(up).normalize();
  const right=v().crossVectors(forward,up);
  // Try both sides, then the ends, before letting the rider off beside a wall.
  let exit=null;
  for(const [axis,distance] of [[right,2.1],[right,-2.1],[forward,-2.9],[forward,2.9]]){
    const candidate=pos.clone().addScaledVector(axis,distance),vertical=candidate.clone().normalize();
    const ground=b.R+b.terrain.height(vertical)+deckHeight;
    if(ground>candidate.length()+.45)continue;
    if(ground>candidate.length())candidate.setLength(ground);
    if([-1.43,-.92,-.41,-.14].some(h=>contacts.collide(candidate.clone().addScaledVector(vertical,h),.32,.04)))continue;
    exit=candidate;
    break;
  }
  if(!exit)return false;
  const data={forward:forward.applyQuaternion(b.terrain.qi).toArray(),settling:true};
  w.hoverUp??=up;
  storePose(data,b,w);
  reset(w);
  w.parked=data;
  w.rover=false;
  w.pos.copy(exit).add(b.pos);
  w.turn=0;
  return true;
}

export function parkingDistance(w,b){
  if(!w.parked)return Infinity;
  const p=v().fromArray(w.parked.pos).applyQuaternion(b.terrain.q);
  return p.addScaledVector(p.clone().normalize(),-deckHeight).distanceTo(w.pos.clone().sub(b.pos));
}

export function mountRover(w,b,recall=false){
  const nearby=parkingDistance(w,b)<=boardingRange;
  if(w.diving)return false;
  if(!nearby && w.parked && !recall)return false;
  if(!nearby && !w.grounded && !w.swimming)return false;
  const rider=nearby && readPose(w.parked,b);
  reset(w);
  w.rover=true;
  w.vent=w.parked?.vent||0;
  w.parked=null;
  if(rider){
    w.pos.copy(rider.pos);
    w.hoverUp=rider.hoverUp;
    w.coasting=rider.coasting;
    w.vy=rider.vy;
    const up=w.pos.clone().sub(b.pos).normalize();
    const f=w.fwd.clone().applyAxisAngle(up,w.yaw);
    w.turn=Math.atan2(-rider.fwd.dot(v().crossVectors(f,up)),rider.fwd.dot(f));
  }
  return true;
}

// The parking brake holds horizontal position. Leave suspension and gravity
// running until the pads settle, even if the driver hopped off in midair.
export function parkedPose(data,b,contacts,dt){
  const rider=readPose(data,b);
  if(data.settling){
    advanceRover(rider,b,contacts,dt,idle,false,rider.fwd);
    storePose(data,b,rider);
    if(Math.abs(rider.vy)<.015 && !rider.coasting && Math.abs(rider.clearance-2)<.03)data.settling=false;
  }else data.vent=Math.max(0,data.vent-dt);
  const pos=rider.pos.sub(b.pos);
  pos.addScaledVector(pos.clone().normalize(),-deckHeight);
  const q=new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(idle,rider.fwd,rider.hoverUp));
  return {pos,q};
}

// Local collision boxes for the hull, seat and four magnetic rails.
const boxes=[[0,.31,0,.42,.4,1.8],[0,.8,-.4,.32,.3,.49]];
for(const side of [-1,1])for(const end of [-1,1])boxes.push([side*.9,.09,end*1.04,.26,.2,.68]);
export function parkedContacts(exterior,{pos,q}){
  const inverse=q.clone().invert(),local=v(),delta=v();
  return {collide(point,radius,minR){
    let hit=exterior.collide(point,radius,minR);
    if(point.distanceToSquared(pos)>(2.5+radius)**2)return hit;
    local.copy(point).sub(pos).applyQuaternion(inverse);
    for(const [x,y,z,a,b,c] of boxes){
      delta.set(local.x-x,local.y-y,local.z-z);
      delta.set(delta.x-Math.max(-a,Math.min(a,delta.x)),delta.y-Math.max(-b,Math.min(b,delta.y)),
        delta.z-Math.max(-c,Math.min(c,delta.z)));
      const d=delta.length();
      if(d>=radius || d<1e-8)continue;
      delta.divideScalar(d);
      local.addScaledVector(delta,radius-d);
      point.copy(local).applyQuaternion(q).add(pos);
      hit=delta.clone().applyQuaternion(q);
    }
    return hit;
  }};
}
