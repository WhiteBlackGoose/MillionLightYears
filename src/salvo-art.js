import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {exhaust} from './exhaust.js';

export function projectileArt(){
  const parts=[];
  function add(g,color){
    g=g.index?g.toNonIndexed():g;
    g.deleteAttribute('uv');
    const rgb=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i);
    g.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(g);
  }
  const ivory=0xfff4db,ember=0xff4c0b,ink=0x202634;
  const band=(z,r,a,h,c)=>add(new T.CylinderGeometry(r,a,h,16).rotateX(-Math.PI/2).translate(0,0,z),c);
  band(-.79,.02,.165,.53,ember);
  band(-.5,.165,.18,.08,ink);
  band(-.08,.18,.175,.76,ivory);
  band(.35,.18,.18,.11,ember);
  band(.57,.17,.14,.34,ink);
  for(const z of [.48,.56,.64,.72])band(z,.175,.175,.03,0x8992a1);
  band(.76,.11,.11,.04,new T.Color(5,1.4,.15));
  for(let i=0;i<4;i++){
    const angle=Math.PI*(i*.5+.25);
    for(const [x,w,c] of [[.33,.45,ivory],[.59,.09,ember],[.49,.045,ink]]){
      const shape=new T.BoxGeometry(w,.054,.4);
      const p=shape.attributes.position;
      for(let j=0;j<p.count;j++){
        const d=p.getX(j)+x;
        p.setXYZ(j,d,p.getY(j),.13+d*.95+p.getZ(j)*(1.35-d));
      }
      shape.computeVertexNormals();
      add(shape.rotateZ(angle),c);
    }
  }
  const body=new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.36,side:T.DoubleSide}));
  return ()=>{
    const model=body.clone(),wake={ports:[]};
    const flame=exhaust(model,new T.Vector3(0,0,.79),new T.Vector3(0,0,1),.115,wake,true);
    model.visible=false;
    model.burn=(age,dt)=>flame(18+14*Math.sin(age*39)**2,age,dt);
    return model;
  };
}

// A tileable noise field for curling smoke edges and incandescent pockets.
export function turbulence(){
  const data=new Uint8Array(128*128);
  for(let i=0;i<data.length;i++) data[i]=Math.random()*256;
  const map=new T.DataTexture(data,128,128,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
