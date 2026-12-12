import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GroundEdits} from '../src/ground-edits.js';
import {Ruins,traceProps} from '../src/landscape-damage.js';
import {Props} from '../src/flora.js';
import {buildChunk} from '../src/height.js';
import {viewPoint,advancePath,beginPath,reticleY} from '../src/rover-view.js';
import {roverEffects} from '../src/rover-fx.js';

const v=(...p)=>new T.Vector3(...p);
function world(){
  const R=2048,body={R,pos:v(),P:{R,seed:77},changes:{cuts:[],objects:{}}};
  const edits=new GroundEdits(body,()=>0);
  body.terrain={q:new T.Quaternion(),qi:new T.Quaternion(),edits,hf:edits.height.bind(edits),roots:[]};
  return body;
}

test('terrain edits reach loaded meshes, new chunks and saved collision heights',()=>{
  const b=world(),t=b.terrain;
  function chunk(){
    const d=buildChunk(b.P,(x,y,z,l,out)=>{out.seam=out.moist=0;return 0;},2,7,64,64);
    const g=new T.BufferGeometry();
    for(const [name,array,n] of [['position',d.pos,3],['aux',d.aux,4],['normal',d.nor,3]])
      g.setAttribute(name,new T.BufferAttribute(array,n));
    return {dir:v(0,1,0),size:26,mesh:{geometry:g},hmin:0,hmax:0,top:0,bottom:0};
  }
  const node=chunk(),a=node.mesh.geometry.attributes;
  const center=v(0,b.R,0);
  // Real chunk centres use the exact sample direction of the centre vertex.
  const k=17*35+17;
  t.roots.push(node);
  t.edits.excavate(t,center);
  assert.ok(a.aux.getX(k)<-3);
  assert.ok(a.position.getY(k)<-3);
  const loaded=JSON.parse(JSON.stringify(b.changes));
  const edits=new GroundEdits({...b,changes:loaded},()=>0);
  assert.equal(edits.height(0,1,0),-3.1);
  const reloaded=chunk();
  edits.patch(reloaded);
  assert.deepEqual(reloaded.mesh.geometry.attributes.position.array,a.position.array);
});

function grove(tree=false){
  const b=world(), props=new Props();
  props.body=b;props.base=v(0,b.R,0);props.group.visible=true;
  const mat=new T.MeshStandardMaterial(), geometry=new T.BoxGeometry(.4,2,.4).translate(0,1,0);
  const s={id:0,g:1,seedK:23,tree,surface:!tree,cell:64,rad:1,p:1,s:[5,5],pow:1,tilt:.001,
    m:new T.InstancedMesh(geometry,mat,20),hit:[.2,2]};
  props.sets=[s];props.ruins=new Ruins(props,new T.IcosahedronGeometry(1),mat);
  const place=()=>props.place(1,v(0,1,0),2,0,0,props.base,b);
  place();
  const key=s.keys[0],root=v().setFromMatrixPosition(new T.Matrix4().fromArray(s.all)).add(props.base);
  const start=root.clone().add(v(0,5,4));
  const hit=traceProps(props,start,v(0,0,-1),10);
  assert.equal(hit.key,key);
  return {props,b,s,root,hit,place,key};
}

test('cut pillar replaces the intact instance at regeneration, remnants are solid and removable',()=>{
  const {props,b,s,root,hit,place,key}=grove();
  const contact=()=>props.collideB(root.clone().add(v(.95,5,0)),.4);
  assert.ok(contact());
  props.ruins.impact(root.clone().add(v(0,5,0)),hit);
  b.changes=JSON.parse(JSON.stringify(b.changes));
  place();props.ruins.update(props.base,performance.now());
  assert.ok(!s.keys.includes(key));
  assert.equal(contact(),null);
  const part=props.ruins.parts[0];
  const p=part.surface.bound.center.clone().add(props.base);
  assert.ok(props.ruins.collide(p.clone(),part.surface.bound.radius*1.5));
  props.ruins.impact(p,{key:part.key,set:null});
  props.ruins.update(props.base,performance.now());
  assert.ok(!props.ruins.parts.some(x=>x.key===part.key));
});

test('tree crown hit topples it and base hit removes it',()=>{
  for(const height of [0,5]){
    const {props,root,hit,place}=grove(true);
    props.ruins.impact(root.clone().add(v(0,height,0)),hit);
    place();props.ruins.update(props.base,performance.now()+2000);
    if(!height)assert.equal(props.ruins.parts.length,0);
    else {
      const m=props.ruins.parts[0].mesh.matrix;
      assert.ok(Math.abs(v(0,1,0).transformDirection(m).y)<.2);
    }
  }
});

test('both rover ports follow the original free look pick after camera rotation',()=>{
  const b=world(),eye=v(0,b.R+5,0),cam=new T.PerspectiveCamera(64,1,.1,5000);
  cam.rotation.order='YXZ';cam.rotation.set(-.42,1.35,0);cam.updateMatrixWorld();
  const target=viewPoint(b,null,cam,eye);
  const screen=target.clone().sub(eye).project(cam);
  assert.ok(Math.abs(screen.y-reticleY)<1e-6 && Math.abs(screen.x)<1e-6);
  assert.ok(Math.abs(target.length()-b.R)<.01);
  cam.rotation.y=-1;
  for(const x of [-1,1]){
    const p=v(x,b.R+2,-7),dir=v(0,0,-1),path=beginPath(p,dir,target);
    advancePath({p,dir,path},path.length+path.end.distanceTo(target));
    assert.ok(p.distanceTo(target)<.001);
  }
});

test('liquid impact spawns waves without changing the bottom',()=>{
  globalThis.innerHeight=500;globalThis.devicePixelRatio=1;
  const b=world(),cam=new T.PerspectiveCamera(64,1,.1,5000);
  cam.rotation.x=-.48;
  b.P.sea=1;b.water=v(.1,.22,.46);
  Object.assign(b.terrain,{hf:()=>-120,waves:[],u:{uImpact:{value:new T.Vector4()}}});
  const fx=roverEffects(new T.Scene(),{boom(){},tone(){}});
  for(let i=0;i<30;i++)fx.update(b,{velocity:v()},{position:v(0,-3,-5),quaternion:new T.Quaternion()},
    v(0,b.R+5,0),.04,i===0,{shipOnly:()=>null},null,cam);
  assert.equal(b.terrain.waves.length,1);
  assert.equal(b.changes.cuts.length,0);
});

test('rover animation has a straight opening and equal travel per step at all view angles',()=>{
  for(const [x,z] of [[0,-120],[120,0],[0,120],[0,-9],[-80,40]]){
    const p=v(0,1000,0),dir=v(0,0,-1),path=beginPath(p,dir,v(x,1000,z));
    const s={p,dir,path};
    advancePath(s,4);
    assert.deepEqual(p.toArray(),[0,1000,-4]);
    while(path.distance<path.length){
      const last=p.clone(),before=dir.clone();
      advancePath(s,.25);
      assert.ok(Math.abs(last.distanceTo(p)-.25)<.002);
      assert.ok(before.angleTo(dir)<.095);
    }
  }
});
