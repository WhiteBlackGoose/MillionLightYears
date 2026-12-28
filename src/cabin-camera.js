import {cameraOrbit} from './free-look.js';
import {Vector3,Quaternion,MathUtils} from 'three';
import {CAPS,deckOf,floorY,H,N,RAD,TUBE} from './interior.js';

const X=new Vector3(1,0,0),Y=new Vector3(0,1,0);
const up=new Vector3(),arm=new Vector3(),probe=new Vector3();

// Everything here is measured in metres in deck space, including when
// the ship turns or the capsule rotates to follow the felt gravity.
export function cabinView(inn,I,dt,pov=false){
  up.set(0,1,0).applyQuaternion(I.q);
  const feet=I.p.clone().addScaledVector(up,I.buck?-1.045:-.4);
  const target=I.p.clone().addScaledVector(up,I.buck?.14:.74);
  const orbit=cameraOrbit(I,dt);
  const basePitch=I.lift?-1.09:I.pitch-(I.buck?.23:.19);
  const pitch=MathUtils.clamp(basePitch+(orbit?.pitch??0),-1.42,1.3);
  const view=I.q.clone();
  if(orbit)view.multiply(new Quaternion().setFromAxisAngle(Y,orbit.yaw));
  view.multiply(new Quaternion().setFromAxisAngle(X,pitch));
  const length=I.buck?2.45:3.05;
  arm.set(I.buck?.22:.092,0,1).applyQuaternion(view);
  const floor=floorY(I.deck);
  function clear(distance){
    probe.copy(target).addScaledVector(arm,distance);
    const {x,y,z}=probe;
    const tube=Math.hypot(x-TUBE.x,z-TUBE.z)<TUBE.r-.19;
    if(I.lift && !tube)return false;
    if(y<floorY(0)+.18 || y>floorY(N)+2.5)return false;
    if(!tube && (y<floor+.2 || y>floor+(I.deck===N-1?H+2:H-.72)))return false;
    const d=deckOf(y);
    if(Math.hypot(x,z)>RAD[d]-.49)return false;
    if(!I.buck && probe.distanceToSquared(CAPS)<1.6**2)return false;
    for(const [ox,oz,r] of inn.obs[d])
      if((x-ox)**2+(z-oz)**2<(r+.15)**2)return false;
    return true;
  }
  let reach=0;
  for(let i=1;i<=38;i++){
    const step=length*i/38;
    if(!clear(step))break;
    reach=step;
  }
  // First person on foot: the eye just in front of the visor.
  if(pov && !I.buck){I.boom=0;return {feet,eye:target.clone().addScaledVector(up,.12).addScaledVector(arm,-.18),view,visible:false};}
  I.boom=Math.min(reach,MathUtils.damp(I.boom??reach,reach,8,dt));
  const eye=target.clone().addScaledVector(arm,I.boom);
  return {feet,eye,view,visible:I.boom>.54};
}
