import {Matrix4,Quaternion,Vector3} from 'three';

const vec=(...a)=>new Vector3(...a);
const Y=vec(0,1,0);

// Contact points in the local horizontal plane, relative to the centre of
// mass. A load can rest on a face or several feet if they surround it.
// Otherwise the nearest edge of the support polygon is the tipping axis.
function pivot(contacts,out,margin){
  contacts.sort((a,b)=>a.x-b.x || a.z-b.z);
  const hull=[];
  function append(p,start){
    while(hull.length>=start+2){
      const a=hull[hull.length-2],b=hull[hull.length-1];
      if((b.x-a.x)*(p.z-a.z)>(b.z-a.z)*(p.x-a.x))break;
      hull.pop();
    }
    hull.push(p);
  }
  for(const p of contacts)append(p,0);
  const end=hull.length-1;
  for(let i=contacts.length-2;i>=0;i--)append(contacts[i],end);
  if(hull.length>1)hull.pop();
  if(hull.length===1){
    out.copy(hull[0]);
    if(Math.hypot(out.x,out.z)<1e-6)out.x=margin;
    return true;
  }
  let nearest=Infinity,stable=hull.length>=3;
  for(let i=0;i<hull.length;i++){
    const a=hull[i],b=hull[(i+1)%hull.length];
    const x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z);
    if(!len)continue;
    const inside=(a.x*b.z-a.z*b.x)/len;
    if(inside<margin)stable=false;
    const t=Math.max(0,Math.min(1,-(a.x*x+a.z*z)/(len*len)));
    const px=a.x+x*t,pz=a.z+z*t,d=px*px+pz*pz;
    if(d>=nearest)continue;
    nearest=d;
    out.set(px,a.y+(b.y-a.y)*t,pz);
    // A perfectly centred knife edge still needs to roll off the line.
    if(d<1e-10)out.set(-margin*z/len,out.y,margin*x/len);
  }
  return !stable;
}

// Ground contacts from the connectivity pass are in the rock's local axes.
export function balancesOn(contacts,center,down,step){
  if(contacts.length<3)return false;
  const level=new Quaternion().setFromUnitVectors(down,Y.clone().negate());
  for(const p of contacts)p.sub(center).applyQuaternion(level);
  return !pivot(contacts,vec(),step*.12);
}

// Cache the height field in a small tangent patch under the moving mass.
// Include the unbroken stump so a flat slab can land on it.
function floorFor(body,from,basis,step,extent,stump){
  const pitch=Math.max(step,extent/16),cache=new Map(),p=vec();
  function sample(x,z){
    const key=x+z*65536;
    let h=cache.get(key);
    if(h===undefined){
      p.set(x*pitch,0,z*pitch).applyQuaternion(basis).add(from);
      const r=p.length();
      h=body.R+body.terrain.hf(p.x/r,p.y/r,p.z/r,2)-r;
      cache.set(key,h);
    }
    return h;
  }
  return (x,z)=>{
    const i=Math.floor(x/pitch),j=Math.floor(z/pitch);
    const u=x/pitch-i,w=z/pitch-j;
    const a=sample(i,j)*(1-u)+sample(i+1,j)*u;
    const b=sample(i,j+1)*(1-u)+sample(i+1,j+1)*u;
    const ground=a*(1-w)+b*w;
    if(!stump.size)return ground;
    // Interpolate across voxel edges. Nearest-cell heights would teleport
    // a tipping corner up and down as it crosses the rim of a stump.
    const sx=Math.floor(x/step),sz=Math.floor(z/step),k=sx+65536*sz;
    const dx=x/step-sx,dz=z/step-sz;
    const front=(stump.get(k)??ground)*(1-dx)+(stump.get(k+1)??ground)*dx;
    const back=(stump.get(k+65536)??ground)*(1-dx)+(stump.get(k+65537)??ground)*dx;
    return Math.max(ground,front*(1-dz)+back*dz);
  };
}

// Record a short sequence of poses at fracture time. The saved pose, the
// moving collider and the rendered rock all use the same path.
export function settleRock(body,from,rotation,center,step,size,points,roots){
  const up=from.clone().normalize(),basis=new Quaternion().setFromUnitVectors(Y,up);
  const local=basis.clone().invert().multiply(rotation);
  const gravity=Math.max(.05,body.g??9.8),skin=step*.44;
  const stump=new Map();
  for(const p of roots){
    p.sub(center).applyQuaternion(local);
    // A surviving arch overhead is not a floor for a piece beneath it.
    if(p.y>=0)continue;
    const k=Math.round(p.x/step)+65536*Math.round(p.z/step);
    if((stump.get(k)??-Infinity)<p.y+skin)stump.set(k,p.y+skin);
  }
  let extent=0;
  for(const p of points){
    p.sub(center).applyQuaternion(local);
    extent=Math.max(extent,p.length());
  }
  const floor=floorFor(body,from,basis,step,extent,stump);
  const pos=vec(),q=new Quaternion(),axis=vec(),edge=vec(),spin=new Quaternion();
  const probes=points.map(()=>vec()),heights=new Float64Array(points.length);
  const frames=[];
  let time=0;
  function record(){
    frames.push({time,p:pos.clone().applyQuaternion(basis).add(from),
      q:basis.clone().multiply(q).multiply(local)});
  }
  function seat(){
    let highest=-Infinity;
    for(let i=0;i<points.length;i++){
      const p=probes[i].copy(points[i]).applyQuaternion(q);
      heights[i]=floor(p.x+pos.x,p.z+pos.z)+skin-p.y;
      highest=Math.max(highest,heights[i]);
    }
    pos.y=highest;
    const contacts=[];
    for(let i=0;i<points.length;i++)if(highest-heights[i]<step*.24)contacts.push(probes[i]);
    return contacts;
  }

  record();
  let contacts=seat();
  // Free fall has no horizontal velocity or initial spin. Only contact
  // with an off-centre support can start the rotation.
  // Terrain interpolation can place a corner slightly inside the floor.
  // Never apply that overlap as an upward kick at release.
  pos.y=Math.min(0,pos.y);
  time=Math.sqrt(-2*pos.y/gravity);
  const firstContact=time;
  if(time>0)record();
  const contact=contacts[0].clone().add(pos);
  const before=vec(),orientation=new Quaternion(),offset=vec();
  let speed=0;
  for(let i=0;i<72 && extent>step && pivot(contacts,edge,step*.12);i++){
    const lever=Math.hypot(edge.x,edge.z);
    axis.set(-edge.z,0,edge.x).normalize();
    const accel=gravity*Math.max(extent*.08,lever)/(edge.lengthSq()+extent*extent*.3);
    // Stop at the next contact rather than rocking back and forth over it.
    // The vertical speed per radian is the point's lever arm about the edge.
    let angle=.065;
    for(let j=0;j<probes.length;j++){
      const p=probes[j],gap=pos.y-heights[j];
      if(gap<step*.24)continue;
      const rate=axis.x*(p.z-edge.z)-axis.z*(p.x-edge.x);
      if(rate>0)angle=Math.min(angle,gap/rate);
    }
    before.copy(pos);
    orientation.copy(q);
    // A ridge can intercept a corner sooner than a horizontal plane.
    // Back up to contact if the proposed rotation would lift the mass.
    for(let trial=0;trial<6;trial++){
      spin.setFromAxisAngle(axis,angle);
      pos.copy(before).add(edge).sub(offset.copy(edge).applyQuaternion(spin));
      q.copy(orientation).premultiply(spin).normalize();
      contacts=seat();
      if(pos.y<=before.y+step*.002)break;
      angle*=.5;
    }
    const descent=before.y-pos.y;
    if(descent<0)break;
    const dt=2*angle/(speed+Math.sqrt(speed*speed+2*accel*angle));
    speed=Math.sqrt(Math.max(0,speed*speed+2*gravity*descent/(extent*extent)))*.98;
    time+=dt;
    contact.copy(contacts[0]).add(pos);
    record();
  }
  contact.applyQuaternion(basis).add(from);
  const {p:to,q:final}=frames[frames.length-1];
  const rest=new Matrix4().makeRotationFromQuaternion(final)
    .setPosition(to.clone().sub(center.clone().applyQuaternion(final)));
  return {m:rest.toArray(),motion:{center,frames,from,to,up,size,contact,firstContact,duration:Math.max(1,time*1000)}};
}

export function fallingPose(out,motion,base,t){
  const {center,frames,duration,firstContact}=motion;
  const time=t*duration*.001;
  let i=0;
  while(i+1<frames.length && frames[i+1].time<time)i++;
  const a=frames[i],b=frames[i+1]??a;
  let fraction=b===a?0:(time-a.time)/(b.time-a.time);
  if(i===0 && firstContact>0)fraction*=fraction;
  const q=a.q.clone().slerp(b.q,fraction);
  const p=a.p.clone().lerp(b.p,fraction).sub(base);
  return out.makeRotationFromQuaternion(q).setPosition(p.sub(center.clone().applyQuaternion(q)));
}
