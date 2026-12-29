import {Quaternion,Vector3} from 'three';

const nose=new Vector3(0,0,-1);

// Rebuild the world pose from a fixed point on the rotating body. Repeatedly
// subtracting and adding an orbital position can lose centimetres per frame.
export function placeAnchoredShip(body,ship){
  const pose=ship.landing;
  ship.pos.fromArray(pose.ship).applyQuaternion(body.spinQ).add(body.pos);
  ship.q.fromArray(pose.orientation).premultiply(body.spinQ).normalize();
}

// How far a leaning strut must run to put its foot on the ground.
// gap(e): height of the foot above the ground at extension e. The ground is
// followed along the strut, as it falls away (or rises) beside the ship.
export function strutReach(gap,min=-.45,max=1.5){
  let lo=min;
  if(gap(lo)<=0)return min;
  for(let e=min+.06;;e+=.06){
    const hi=Math.min(e,max);
    if(gap(hi)<=0){
      let a=lo,b=hi;
      for(let i=0;i<8;i++){const m=(a+b)/2;if(gap(m)>0)a=m;else b=m;}
      return (a+b)/2;
    }
    if(hi===max)return max;
    lo=hi;
  }
}

export function anchorShip(body,ship,clearance,localSite,orientation){
  const inverse=body.spinQ.clone().invert();
  const surface=localSite?.clone()??ship.pos.clone().sub(body.pos).applyQuaternion(inverse);
  surface.normalize();
  const localQ=orientation?.clone()??ship.q.clone().premultiply(inverse);
  // Keep the heading about the vertical, including for a previously drifted save.
  const upright=new Quaternion().setFromUnitVectors(nose.clone().applyQuaternion(localQ),surface);
  localQ.premultiply(upright).normalize();
  const ground=dir=>body.terrain.height(dir.clone().applyQuaternion(body.spinQ));
  const height=ground(surface);
  // Sample the tail and deployed pads once, even when recovering on a slope.
  // The model's centre is 3.94 units high, the pad bottoms are at 3.56.
  const scale=clearance/3.94;
  const centre=surface.clone().multiplyScalar(body.R+height);
  let lift=0;
  function support(angle,radius,depth){
    const dir=new Vector3(Math.cos(angle),Math.sin(angle),0)
      .applyQuaternion(localQ).multiplyScalar(radius*scale).add(centre).normalize();
    const along=(body.R+ground(dir))*dir.dot(surface);
    lift=Math.max(lift,along-body.R-height+depth*scale-clearance);
  }
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    support(a,1,3.4);
    if(i%2)support(a,2.29,3.56);
  }
  ship.landing={body:body.name,lift,ship:centre.addScaledVector(surface,clearance+lift).toArray(),
    orientation:localQ.toArray(),clearance};
  ship.ref=body;
  ship.w=0;
  ship.drift.set(0,0,0);
  placeAnchoredShip(body,ship);
}

// A pose saved for a ship of another height does not fit any more.
export function validLanding(data,body,clearance){
  if(clearance!==undefined && data?.clearance!==clearance)return false;
  return !!body && data?.body===body.name && data.ship?.length===3 &&
    data.ship.every(Number.isFinite) && data.ship.some(n=>n!==0) &&
    data.orientation?.length===4 && data.orientation.every(Number.isFinite);
}
