import * as T from 'three';
import {rng} from './glsl.js';
import {noise} from './height.js';
import {instanceSurface,pushSurface} from './contact.js';

const v=(...args)=>new T.Vector3(...args);
export function createCave(body,entry) {
  const origin=v().fromArray(entry), up=origin.clone().normalize();
  const seed=body.P.seed ^ Math.round(origin.x) ^ Math.round(origin.z);
  const random=rng(seed);
  origin.addScaledVector(up,-110);
  const rotation=new T.Quaternion().setFromUnitVectors(v(0,1,0),up);
  const inverse=rotation.clone().invert();
  const group=new T.Group();
  const floor=(x,z)=>1.4*Math.sin(x*.13)+2*Math.sin(z*.09)+.42*noise(x*.22,z*.22,1,seed);
  const cells=new Set(),size=4;
  function room(x,z,r){
    for(let i=-r;i<=r;i++) for(let j=-r;j<=r;j++)
      if(i*i+j*j<=r*r) cells.add([x+i,z+j].join());
  }
  room(0,0,3);
  const nodes=[[0,0]];
  for(let i=0;i<15;i++){
    let [x,z]=nodes[Math.floor(random()*nodes.length)];
    let a=random()*Math.PI*2;
    for(let k=0;k<16;k++){
      a+=random()*.55-.275;
      x+=Math.cos(a);z+=Math.sin(a);
      room(Math.round(x),Math.round(z),1);
    }
    nodes.push([x,z]);room(Math.round(x),Math.round(z),2+Math.floor(random()*3));
  }
  const pos=[],colors=[];
  function point(x,y,z){
    const a=x*size-2,b=z*size-2;
    const d=Math.sin(y*Math.PI);
    return [a+d*noise(a,b,y*4,seed),floor(a,b)+y*(9+3*noise(a*.06,b*.06,2,seed)),b+d*noise(b,a,y*4,seed)];
  }
  function quad(a,b,c,d,brightness){
    for(const p of [a,b,c,a,c,d]){
      pos.push(...p);
      const t=brightness*(.64+.35*Math.sin(p[1]*3)+.29*noise(...p,seed));
      colors.push(.23*t,.29*t,.36*t);
    }
  }
  for(const key of cells){
    const [x,z]=key.split(',').map(Number);
    const corners=[[x,z],[x+1,z],[x+1,z+1],[x,z+1]];
    for(const h of [0,1]) quad(...corners.map(([a,b])=>point(a,h,b)),h?.53:1);
    for(const [j,[dx,dz]] of [[0,-1],[1,0],[0,1],[-1,0]].entries()){
      if(cells.has([x+dx,z+dz].join())) continue;
      const [a,b]=corners[j],[c,d]=corners[(j+1)%4];
      for(let k=0;k<5;k++){
        const lo=k/5,hi=(k+1)/5;
        quad(point(a,lo,b),point(c,lo,d),point(c,hi,d),point(a,hi,b),random()*.6+.6);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const shell=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.93,envMapIntensity:.12}));
  group.add(shell);
  const rock=instanceSurface(geometry,new T.Matrix4(),1);
  const minerals=new T.InstancedMesh(new T.ConeGeometry(.26,1,5),new T.MeshStandardMaterial({
    color:0x90eeff,emissive:body.lava?0xff4711:0x1ac6dd,emissiveIntensity:1.6}),nodes.length*8);
  const m=new T.Object3D();
  for(let i=0;i<minerals.count;i++){
    const [a,b]=nodes[i>>3],x=a*size+random()*2,z=b*size+random()*2;
    m.position.set(x,floor(x,z),z);
    m.rotation.set(random()-.5,random()*6,random()-.5);
    m.scale.y=i<8?6:1+random()*3;
    m.updateMatrix();minerals.setMatrixAt(i,m.matrix);
  }
  const lamp=new T.PointLight(0x9deaff,105,24);
  group.add(minerals,lamp);
  const local=p=>p.clone().applyQuaternion(body.terrain.qi).sub(origin).applyQuaternion(inverse);
  const relative=p=>p.clone().applyQuaternion(rotation).add(origin).applyQuaternion(body.terrain.q);
  const terrain=Object.create(body.terrain);
  terrain.height=dir=>{
    const p=local(dir.clone().multiplyScalar(origin.length()));
    return origin.length()-body.R+floor(p.x,p.z);
  };
  return {group,local,relative,terrain,
    update(cam,player){
      group.position.copy(relative(v())).add(body.pos).sub(cam);
      group.quaternion.copy(body.terrain.q).multiply(rotation);
      lamp.position.copy(local(player.clone().sub(body.pos))).y+=1;
    },
    collide(p,r){
      const q=local(p),n=pushSurface(rock,q,r);
      if(!n)return null;
      p.copy(relative(q));
      return n.applyQuaternion(rotation).applyQuaternion(body.terrain.q);
    },
    dispose(){
      group.removeFromParent();
      for(const mesh of [shell,minerals]){mesh.geometry.dispose();mesh.material.dispose();}
      minerals.dispose();
    }
  };
}
