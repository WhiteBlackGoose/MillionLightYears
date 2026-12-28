import {Vector3} from 'three';

const TAU=2*Math.PI;
const evening={sunset:0,dusk:Math.sin(-6*Math.PI/180)};

// Match motionStep's absolute-time rotations without moving the live system.
// A moon's direction to the star includes its parent's orbit.
export function forecastEvening(body,localSite,now){
  const sun=new Vector3(),offset=new Vector3(),up=new Vector3();
  const orbits=[];
  for(let b=body;b.parent;b=b.parent)orbits.push(b);
  function elevation(t){
    sun.set(0,0,0);
    for(const b of orbits)
      sun.sub(offset.copy(b.orbR).applyAxisAngle(b.orbN,(b.orbW*t)%TAU));
    up.copy(localSite).normalize().applyAxisAngle(body.spinAx,(body.spinW*t)%TAU);
    return up.dot(sun.normalize());
  }
  // Cover long lunar days while bounding work at sites with no night.
  const fastest=Math.max(Math.abs(body.spinW),...orbits.map(b=>Math.abs(b.orbW)));
  const period=TAU/fastest;
  const horizon=Math.min(256*period,Math.max(30*86400,2*TAU/Math.abs(body.spinW)));
  let prev=elevation(now);
  const result={degrees:Math.asin(Math.max(-1,Math.min(1,prev)))*180/Math.PI,
    horizon,sunset:null,dusk:null};
  const count=Math.ceil(horizon/period*128);
  const events=Object.entries(evening);
  let start=now;
  for(let i=1;i<=count;i++){
    const end=now+horizon*i/count;
    const next=elevation(end);
    for(const [name,level] of events){
      if(result[name]!==null || prev<=level || next>level)continue;
      // Only a descending crossing counts. Keep the first instant below
      // the threshold so reopening the menu selects the next evening.
      let lo=start,hi=end;
      for(let j=0;j<48 && hi-lo>.001;j++){
        const mid=lo+(hi-lo)/2;
        if(mid===lo || mid===hi)break;
        if(elevation(mid)>level)lo=mid;
        else hi=mid;
      }
      result[name]=hi-now;
    }
    if(result.sunset!==null && result.dusk!==null)break;
    start=end;
    prev=next;
  }
  return result;
}
