import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Ruins,traceProps} from '../src/landscape-damage.js';
import {formation} from '../src/formations.js';

const v=(...args)=>new T.Vector3(...args);

function quarry(width,geometry=new T.BoxGeometry(width,24,width).translate(0,12,0)){
  const body={R:10000,g:9.8,changes:{objects:{}},terrain:{hf:()=>0}};
  const base=v(0,body.R,0),group=new T.Group();
  const set={surface:true,id:0,m:new T.Mesh(geometry,new T.MeshStandardMaterial())};
  const props={sets:[set],base,group,body};
  const ruins=props.ruins=new Ruins(props,geometry,set.m.material);
  const cut=(p,hit={set,key:'pillar',matrix:new T.Matrix4()})=>{
    ruins.impact(base.clone().add(p),hit);
    ruins.update(base,performance.now());
  };
  const ray=(y,x=0)=>traceProps(props,base.clone().add(v(x,y,30)),v(0,0,-1),60);
  return {body,base,props,ruins,cut,ray};
}

test('repeated cuts recess a thick wall locally and persist through reload and rebasing',()=>{
  const {body,base,props,ruins,cut,ray}=quarry(16);
  cut(v(0,10,8));
  assert.equal(ruins.transitions.size,0);
  assert.equal(ruins.parts.length,1);
  const hit=ray(10);
  assert.ok(hit.distance>25 && hit.distance<27);
  assert.ok(Math.abs(ray(19).distance-22)<.3);
  assert.equal(ruins.collide(base.clone().add(v(0,10,8)),.4),null);
  assert.ok(ruins.collide(base.clone().add(v(0,19,8.15)),.4));
  cut(v(0,10,30-hit.distance),hit);
  const deep=ray(10).distance;
  assert.ok(deep>hit.distance+3);
  assert.equal(ruins.transitions.size,0);
  body.changes=JSON.parse(JSON.stringify(body.changes));
  props.base=base.clone().add(v(4000,0,-120));
  ruins.update(base,performance.now());
  assert.ok(Math.abs(ray(10).distance-deep)<1e-5);
  assert.ok(Math.abs(ray(19).distance-22)<.3);
});

test('a narrow remaining support gives way and the actual crown falls, lands and stays solid',()=>{
  const {body,base,ruins,cut,ray}=quarry(8);
  cut(v(0,6,4));
  assert.equal(ruins.transitions.size,0);
  const hit=ray(6);
  cut(v(0,6,30-hit.distance),hit);
  const falling=ruins.parts.find(part=>ruins.transitions.has(part.key));
  assert.ok(falling);
  const {start,duration}=ruins.transitions.get(falling.key);
  ruins.update(base,start);
  const high=falling.surface.bound.center.y;
  assert.ok(ray(18));
  ruins.update(base,start+duration*.5);
  assert.ok(falling.surface.bound.center.y<high);
  assert.ok(falling.surface.matrix.equals(falling.mesh.matrix));
  ruins.update(base,start+duration+1);
  assert.equal(ray(18),null);
  assert.ok(ray(1),'stump should remain');
  assert.equal(ruins.landings.length,1);
  const box=falling.mesh.geometry.boundingBox.clone().applyMatrix4(falling.mesh.matrix);
  assert.ok(box.min.y<1 && box.max.y<14);
  assert.ok(box.getSize(v()).length()>14);
  const pos=falling.mesh.geometry.attributes.position;
  const p=v().fromBufferAttribute(pos,20).applyMatrix4(falling.mesh.matrix).add(base).addScalar(.03);
  assert.ok(ruins.collide(p.clone(),.2));
  body.changes=JSON.parse(JSON.stringify(body.changes));
  ruins.dirty=true;
  ruins.update(base,performance.now());
  assert.equal(ruins.transitions.size,0);
  assert.ok(ruins.collide(p.clone(),.2));
  assert.equal(ray(18),null);
});

test('damage to a generated tunnel preserves its passage and far end',()=>{
  const geo=formation(100,'tube',new T.Color('gray'),new T.Color('red')).scale(16,16,16);
  const {props,base,ruins,cut}=quarry(0,geo);
  cut(v(0,21,0));
  assert.equal(traceProps(props,base.clone().add(v(0,5,-45)),v(0,0,1),90),null);
  assert.ok(traceProps(props,base.clone().add(v(0,5,21)),v(0,1,0),30));
  assert.ok(ruins.parts[0].mesh.geometry.attributes.color);
});

test('a severed pillar and its collider stay directly above the stump during free fall',()=>{
  const {base,ruins,cut}=quarry(2);
  cut(v(0,6,1));
  const crown=ruins.parts.find(part=>ruins.transitions.has(part.key));
  const {start,firstContact}=ruins.transitions.get(crown.key);
  assert.ok(firstContact>1);
  ruins.update(base,start);
  const high=crown.surface.bound.center.clone();
  for(const fraction of [.25,.5,.75,1]){
    const seconds=firstContact*fraction;
    ruins.update(base,start+1000*seconds);
    const displacement=crown.surface.bound.center.clone().sub(high);
    assert.ok(Math.hypot(displacement.x,displacement.z)<.001);
    assert.ok(Math.abs(displacement.y+4.9*seconds**2)<.001);
    assert.ok(crown.surface.matrix.equals(crown.mesh.matrix));
  }
});
