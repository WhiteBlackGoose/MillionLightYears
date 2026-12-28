import * as T from 'three';
import {fracture,stoneMesh,cutRadius} from './fracture.js';
import {fallingPose} from './rock-fall.js';
import {instanceSurface,pushSurface,visitRows} from './contact.js';

const v=(...args)=>new T.Vector3(...args);
const axisY=v(0,1,0);
const tracer=new T.Raycaster(), proxy=new T.Mesh(), sphere=new T.Sphere();
const intersections=[],point=v();
const localRay=new T.Ray(),rayBox=new T.Box3(),face=new T.Triangle();

// Use the full placement list. The instance buffer in the scene is compacted
// separately for the player camera and each shadow pass.
export function traceProps(props,start,dir,range) {
  if(!props?.base || !props.group.visible)return null;
  tracer.set(start.clone().sub(props.base),dir);
  tracer.far=range;
  let best=null;
  function check(geometry,material,matrix,key,set){
    proxy.geometry=geometry;
    proxy.material=material;
    proxy.matrixWorld.copy(matrix);
    intersections.length=0;
    proxy.raycast(tracer,intersections);
    for(const hit of intersections)if(hit.distance<tracer.far){
      tracer.far=hit.distance;
      best={key,set,matrix:matrix.clone(),distance:hit.distance};
    }
  }
  const matrix=new T.Matrix4();
  for(const s of props.sets){
    if(!s.all || s.g===2 || !s.n || (s.extent && s.extent.distanceToPoint(tracer.ray.origin)>tracer.far))continue;
    for(let i=0;i<s.n;i++){
      sphere.center.fromArray(s.bounds,4*i);
      sphere.radius=s.bounds[4*i+3];
      if(sphere.center.distanceToSquared(tracer.ray.origin)>(tracer.far+sphere.radius)**2 ||
        !tracer.ray.intersectsSphere(sphere)) continue;
      const key=s.keys[i];
      if(props.body.changes.objects[key])continue;
      check(s.m.geometry,s.m.material,matrix.fromArray(s.all,i*16),key,s);
    }
  }
  for(const part of props.ruins.parts){
    if(props.body.changes.objects[part.key]!==part.data)continue;
    if(!tracer.ray.intersectsSphere(part.surface.bound))continue;
    if(part.data.runs){
      // Carved meshes bake scale into the vertices. The local ray therefore
      // uses the same distance units even while a piece is rotating.
      localRay.copy(tracer.ray).applyMatrix4(part.surface.inverse);
      rayBox.setFromPoints([localRay.origin,localRay.at(tracer.far,point)]);
      visitRows(part.mesh.geometry,rayBox,face,({a,b,c})=>{
        if(!localRay.intersectTriangle(a,b,c,false,point))return;
        const distance=point.distanceTo(localRay.origin);
        if(distance>=tracer.far)return;
        tracer.far=distance;
        best={key:part.key,set:null,matrix:part.mesh.matrix.clone(),distance};
      });
      continue;
    }
    check(part.mesh.geometry,part.mesh.material,part.mesh.matrix,part.key,null);
  }
  return best;
}

export class Ruins {
  constructor(props,rock,material){
    this.props=props;
    this.cutCount=props.body.changes.cuts?.length;
    this.rock=rock;
    this.material=material;
    this.parts=[];
    this.transitions=new Map();
    this.landings=[];
    this.group=new T.Group();
    props.group.add(this.group);
  }
  dispose(){
    for(const part of this.parts)if(part.data.runs)part.mesh.geometry.dispose();
    this.group.removeFromParent();
    this.material.dispose();
    this.rock.dispose();
  }
  // Store the original object's identity even after its geometry has gone.
  breakObject(set,key,matrix,p,radius){
    const {body,base}=this.props, changes=body.changes.objects;
    const old=changes[key];
    if(set && old)return;
    if(set?.surface || set?.segments || old?.runs){
      const pose=matrix ? matrix.clone().setPosition(v().setFromMatrixPosition(matrix).add(base))
                        : new T.Matrix4().fromArray(old.m);
      const pieces=fracture(set,old,pose,p,body,radius);
      if(!pieces)return;
      if(set)set.damaged=true;
      changes[key]=true;
      this.transitions.delete(key);
      let suffix=0;
      for(const [i,{data,motion}] of pieces.entries()){
        let id=key;
        if(i)do{id=key+'~'+(++suffix);}while(changes[id]);
        changes[id]=data;
        if(motion)this.transitions.set(id,{...motion,start:performance.now()});
      }
      return;
    }
    if(!set){changes[key]=true;return;}
    set.damaged=true;
    const root=v().setFromMatrixPosition(matrix).add(base);
    const scale=matrix.getMaxScaleOnAxis(),up=root.clone().normalize();
    changes[key]=true;
    if(set.tree && scale>1.3){
      const offset=p.clone().sub(root);
      if(offset.dot(up)>.38*scale || offset.length()>scale*.65){
        const away=offset.negate().projectOnPlane(up);
        if(away.lengthSq()<.001)away.set(1,0,0).projectOnPlane(up);
        const axis=up.clone().cross(away).normalize();
        const tip=root.clone().addScaledVector(away.normalize(),scale*1.5).normalize();
        const grade=(body.R+body.terrain.hf(tip.x,tip.y,tip.z,2)-root.length())/(scale*1.5);
        const angle=1.52-Math.atan(grade);
        const original=matrix.clone().setPosition(root);
        changes[key]={tree:set.id,angle,m:original.toArray(),axis:axis.toArray()};
        this.transitions.set(key,performance.now());
      }
    }
  }
  impact(p,hit,radius){
    const {body,base,sets}=this.props,cut=radius||cutRadius;
    if(hit)this.breakObject(hit.set,hit.key,hit.matrix,p,radius);
    const local=p.clone().sub(base),m=new T.Matrix4();
    for(const part of this.parts){
      if(part.key===hit?.key || !part.data.runs || body.changes.objects[part.key]!==part.data)continue;
      if(part.surface.bound.distanceToPoint(local)<cut+.5)
        this.breakObject(null,part.key,part.mesh.matrix,p,radius);
    }
    for(const s of sets){
      if(!s.all || s.g===2)continue;
      for(let i=0;i<s.n;i++){
        const key=s.keys[i];
        if(key===hit?.key || body.changes.objects[key])continue;
        m.fromArray(s.all,i*16);
        if(s.surface || s.segments){
          point.fromArray(s.bounds,4*i);
          if(point.distanceTo(local)>s.bounds[4*i+3]+cut+.5)continue;
          const geo=s.m.geometry;
          if(!geo.boundingBox)geo.computeBoundingBox();
          const inv=m.clone().invert();
          if(geo.boundingBox.distanceToPoint(point.copy(local).applyMatrix4(inv))>
             (cut+.5)*inv.getMaxScaleOnAxis())continue;
        }else if(point.setFromMatrixPosition(m).distanceToSquared(local)>=Math.max(36,cut*cut))continue;
        this.breakObject(s,key,m,p,radius);
      }
    }
    if(this.cutCount!==body.changes.cuts?.length){
      this.cutCount=body.changes.cuts?.length;
      this.props.keys={};
      this.props.t0=this.props.t1=this.props.t2=-Infinity;
    }
    this.dirty=true;
    body.recordChanges?.();
  }
  update(cam,now){
    const {base,body,sets}=this.props;
    this.landings.length=0;
    if(!this.base || !this.base.equals(base) || this.dirty || cam.distanceToSquared(this.last)>90**2){
      const cached=new Map(this.parts.filter(p=>p.data.runs).map(p=>[p.data,p.mesh]));
      this.group.clear();
      this.parts=[];
      this.last=cam.clone();this.base=base.clone();this.dirty=false;
      for(const [key,data] of Object.entries(body.changes.objects)){
        if(data===true)continue;
        let matrix,mesh;
        if(data.rock){
          const d=v(...data.rock),s=data.size;
          if(d.distanceToSquared(cam.clone().normalize())*body.R**2>550**2)continue;
          const h=body.terrain.hf(d.x,d.y,d.z,2);
          const rot=new T.Quaternion().setFromUnitVectors(axisY,d);
          rot.multiply(new T.Quaternion().setFromAxisAngle(axisY,data.angle));
          matrix=new T.Matrix4().compose(d.multiplyScalar(body.R+h+.14*s).sub(base),rot,v(s,s*.71,s*1.3));
          mesh=new T.Mesh(this.rock,this.material);
        }else{
          const set=sets[data.stone??data.tree];
          if(!set)continue;
          matrix=new T.Matrix4().fromArray(data.m);
          const p=v().setFromMatrixPosition(matrix);
          if(p.distanceToSquared(cam)>1200**2)continue;
          matrix.setPosition(p.sub(base));
          if(data.runs){
            mesh=cached.get(data)??new T.Mesh(stoneMesh(data,set.m.geometry),set.m.material);
            cached.delete(data);
          }else mesh=new T.Mesh(set.m.geometry,set.m.material);
        }
        mesh.matrixAutoUpdate=false;
        mesh.layers.enable(1);
        this.group.add(mesh);
        this.parts.push({key,data,mesh,matrix});
      }
      for(const mesh of cached.values())mesh.geometry.dispose();
    }
    for(const part of this.parts){
      const {key,data,mesh,matrix}=part;
      if(part.surface && !this.transitions.has(key))continue;
      mesh.matrix.copy(matrix);
      const motion=this.transitions.get(key);
      const duration=motion?.duration??(data.rock ? 460+data.size*180 : 1050);
      const t=motion!==undefined?T.MathUtils.clamp((now-(motion.start??motion))/duration,0,1):1;
      if(data.runs && t<1)fallingPose(mesh.matrix,motion,base,t);
      if(data.rock && t<1){
        const normal=v(...data.rock),pos=v().setFromMatrixPosition(matrix);
        const spin=v(Math.cos(data.angle),0,Math.sin(data.angle)).applyQuaternion(
          new T.Quaternion().setFromUnitVectors(axisY,normal));
        pos.addScaledVector(normal,4*t*(1-t)*(1.5+data.size));
        mesh.matrix.premultiply(new T.Matrix4().makeRotationAxis(spin,4*(t-1))).setPosition(pos);
      }
      if(data.axis){
        const pos=v().setFromMatrixPosition(matrix);
        mesh.matrix.premultiply(new T.Matrix4().makeRotationAxis(v(...data.axis),data.angle*t*t)).setPosition(pos);
      }
      if(t===1){
        if(motion?.size>.7 && now-motion.start<motion.duration+300)this.landings.push(motion);
        this.transitions.delete(key);
      }
      mesh.matrixWorldNeedsUpdate=true;
      part.surface=instanceSurface(mesh.geometry,mesh.matrix,1/mesh.matrix.clone().invert().getMaxScaleOnAxis());
    }
  }
  collide(p,rad){
    let hit=null;
    point.copy(p).sub(this.props.base);
    for(const part of this.parts){
      const n=pushSurface(part.surface,point,rad);
      if(n)hit=n;
    }
    if(hit)p.copy(point).add(this.props.base);
    return hit;
  }
}
