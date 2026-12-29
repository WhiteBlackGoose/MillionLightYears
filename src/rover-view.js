import {CubicBezierCurve3,MathUtils,Vector3} from 'three';
import {traceProps} from './landscape-damage.js';

export const reticleY=.19;
// Normalized screen positions shared by the HUD and camera picks.
export const singleMode={xs:[0],reload:.48};
// Spread is the full distance between the outside markers, in percent
// of viewport width. The centre always stays on the main reticle.
export const spreadRange={min:16,max:60,initial:28};
export function clampSpread(value){
  return Number.isFinite(value)?MathUtils.clamp(Math.round(value),spreadRange.min,spreadRange.max):spreadRange.initial;
}
export function burstOffsets(value){
  const outer=clampSpread(value)/100;
  return [-outer,-outer/2,0,outer/2,outer];
}
export const burstMode={xs:burstOffsets(),reload:2.6};
const sample=new Vector3();

export function groundGap(body,p){
  const u=sample.copy(p).normalize();
  const raw=body.terrain.hf(u.x,u.y,u.z,2);
  const above=p.length()-body.R-(body.P.sea?Math.max(0,raw):raw);
  // Cavities are open space: shots fly on through them.
  const E=body.terrain.edits;
  return E?.holes?.length ? Math.max(above,-E.holeDist(p.x,p.y,p.z)) : above;
}

// Pick the displayed landscape in the planet's stationary frame once per click.
export function viewPoint(body,props,camera,eye,x=0,y=reticleY){
  const projection=camera.projectionMatrix.elements;
  const dir=new Vector3(x/projection[0],y/projection[5],-1)
    .normalize().applyQuaternion(camera.quaternion).applyQuaternion(body.terrain.qi);
  const reach=traceProps(props,eye,dir,3000)?.distance ?? 3000;
  const p=eye.clone();
  let d=0,gap=groundGap(body,p);
  while(d<reach){
    if(gap<=0)break;
    const prev=d;
    d=Math.min(reach,d+Math.min(18,Math.max(.35,gap*.38)));
    p.copy(eye).addScaledVector(dir,d);
    gap=groundGap(body,p);
    if(gap<=0){
      let lo=prev;
      for(let j=0;j<9;j++){
        const mid=(lo+d)/2;
        if(groundGap(body,p.copy(eye).addScaledVector(dir,mid))>0)lo=mid;
        else d=mid;
      }
      break;
    }
  }
  return p.copy(eye).addScaledVector(dir,d);
}

// Use scene distance for every phase. Curve parameter t alone would make
// longer bends play faster than short ones.
export function beginPath(p,dir,target){
  const lead=Math.min(4,p.distanceTo(target)*.85);
  const start=p.clone().addScaledVector(dir,lead);
  const towards=target.clone().sub(start).normalize();
  const back=MathUtils.smoothstep(-dir.dot(towards),0,.95);
  const reach=Math.min(9,start.distanceTo(target)*.48);
  const first=start.clone().addScaledVector(dir,reach*.55+back*6);
  const pivot=start.clone().addScaledVector(dir,reach);
  // Give the animation room to loop above the rider for rear views.
  const up=p.clone().normalize();
  const lift=up.addScaledVector(dir,-up.dot(dir));
  if(lift.lengthSq()<1e-8) lift.set(1,0,0).cross(dir);
  if(lift.lengthSq()<1e-8) lift.set(0,0,1).cross(dir);
  pivot.addScaledVector(lift.normalize(),back*14);
  const out=target.clone().sub(pivot).normalize();
  const exit=Math.min(reach+back*5,pivot.distanceTo(target)*.8);
  const end=pivot.clone().addScaledVector(out,exit);
  const last=pivot.clone().addScaledVector(out,exit*.45*(1-back));
  const curve=new CubicBezierCurve3(start,first,last,end);
  curve.arcLengthDivisions=128;
  const bend=curve.getLength();
  return {origin:p.clone(),forward:dir.clone(),lead,curve,bend,end,out,length:lead+bend,distance:0};
}

export function advancePath(s,step){
  const a=s.path;
  a.distance+=step;
  if(a.distance<=a.lead){
    s.dir.copy(a.forward);
    s.p.copy(a.origin).addScaledVector(a.forward,a.distance);
  }else if(a.distance<a.length){
    const t=a.curve.getUtoTmapping((a.distance-a.lead)/a.bend);
    a.curve.getPoint(t,s.p);
    a.curve.getTangent(t,s.dir);
  }else{
    s.dir.copy(a.out);
    s.p.copy(a.end).addScaledVector(a.out,a.distance-a.length);
  }
}
