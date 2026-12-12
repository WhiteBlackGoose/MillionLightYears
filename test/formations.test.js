import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,Matrix4,Vector3} from 'three';
import {formation} from '../src/formations.js';
import {instanceSurface,pushSurface} from '../src/contact.js';

test('a rock tunnel has a clear walking route, solid sides and an overhead roof',()=>{
  const geometry=formation(79,'tube',new Color('#484848'),new Color('#ec741e'));
  const surface=instanceSurface(geometry,new Matrix4().makeScale(10,10,10),10);
  const hits=(x,y,z)=>pushSurface(surface,new Vector3(x,y,z),.32);
  for(let z=-24;z<24;z+=.2) assert.equal(hits(0,1.7,z),null);
  for(const sign of [-1,1]) {
    let wall=false;
    for(let x=3;x<10;x+=.2) if(hits(x*sign,1,0)) wall=true;
    assert.ok(wall);
  }
  let roof=false;
  for(let y=3;y<11;y+=.2) if(hits(0,y,0)) roof=true;
  assert.ok(roof);
});

test('formation shapes are stable across unload and reload',()=>{
  for(const kind of ['tube','stack','vent']) {
    const build=seed=>formation(seed,kind,new Color(),new Color()).attributes.position.array;
    assert.deepEqual(build(875),build(875));
    assert.notDeepEqual(build(875),build(876));
  }
});
