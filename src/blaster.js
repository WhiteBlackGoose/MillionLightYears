import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const {smoothstep}=THREE.MathUtils;
const white=0xe3e6e5, orange=0xf45612, black=0x101821, steel=0x43525c, silver=0x95aab4, copper=0xbe753b;

// Grip origin in the firing hand. The second grip is the support palm's
// contact point, under the magazine well or on the launcher's front handle.
export function makeBlaster(kind) {
  const heavy=kind==='blast', axis=heavy?.104:.081;
  const group=new THREE.Group(), slide=new THREE.Group();
  group.name=kind;
  slide.name='slide';
  group.add(slide);
  const mouth=heavy?-.394:-.259;
  const muzzle=new THREE.Vector3(0,axis,mouth);
  const grip=heavy?new THREE.Vector3(-.028,-.012,-.175):new THREE.Vector3(-.054,-.031,-.018);

  const enamel=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.31});
  const alloy=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.67,roughness:.35});
  const core=new THREE.MeshBasicMaterial();
  const fins=new THREE.MeshStandardMaterial({color:steel,metalness:.58,roughness:.34});
  const plasma=heavy?new THREE.Color(11,4.5,1):new THREE.Color(2,10,6);
  const batches=new Map();
  function add(parent,finish,g,x=0,y=0,z=0) {
    const mat=finish.isMaterial?finish:finish===white || finish===orange?enamel:alloy;
    if(mat.vertexColors) {
      const color=new THREE.Color(finish), n=g.attributes.position.count;
      const rgb=new Float32Array(3*n);
      for(let i=0;i<n;i++) color.toArray(rgb,3*i);
      g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    }
    g.deleteAttribute('uv');
    g.translate(x,y,z);
    if(!batches.has(parent)) batches.set(parent,new Map());
    const batch=batches.get(parent);
    if(!batch.has(mat)) batch.set(mat,[]);
    batch.get(mat).push(g.index?g.toNonIndexed():g);
  }
  function block(p,m,x,y,z,w,h,d,r=.002,tilt=0) {
    add(p,m,new RoundedBoxGeometry(w,h,d,1,r).rotateX(tilt),x,y,z);
  }
  // Bevel a side silhouette. Coordinates run along the barrel, then up.
  function plate(p,m,x,width,outline,b=.002) {
    const shape=new THREE.Shape(outline.map(([z,y])=>new THREE.Vector2(-z,y)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:width-2*b,bevelThickness:b,bevelSize:b,bevelSegments:1});
    add(p,m,g.rotateY(Math.PI/2),x-width/2+b);
  }
  // Closed lathe sections leave an actual tunnel through the emitter stack.
  function ring(m,z,outer,inner,depth,bevel=.0015) {
    const b=Math.min(bevel,depth*.34,(outer-inner)*.35), h=depth/2;
    const profile=[[inner,-h],[outer-b,-h],[outer,-h+b],[outer,h-b],[outer-b,h],[inner,h],[inner,-h]];
    add(slide,m,new THREE.LatheGeometry(profile.map(([r,a])=>new THREE.Vector2(r,a)),32)
      .rotateX(Math.PI/2),0,axis,z);
  }
  function wire(m,r,...path) {
    const curve=new THREE.CatmullRomCurve3(path.map(([z,y])=>new THREE.Vector3(0,y,z)));
    add(group,m,new THREE.TubeGeometry(curve,path.length*4,r,10));
  }

  // Swept grip with a separate heel, finger grooves and an open bow.
  plate(group,black,0,.042,[[.019,.051],[.04,-.071],[.029,-.083],[-.008,-.078],[-.028,.036]],.004);
  for(let i=0;i<6;i++) block(group,steel,0,.017-i*.015,-.004+i*.0026,.047,.006,.052,.002,-.16);
  block(group,white,0,-.078,.016,.051,.018,.062,.005,-.1);
  block(group,orange,0,-.086,.018,.04,.006,.048,.002,-.1);
  wire(steel,.005,[-.018,-.015],[-.063,-.012],[-.082,.002],[-.084,.025],[-.075,.048]);
  wire(orange,.004,[-.042,.045],[-.037,.018],[-.049,.001]);
  plate(group,steel,0,.05,[[.055,.046],[.033,.026],[-.088,.03],[-.123,.059],[.056,.067]]);

  let flare;
  if(!heavy) {
    // Split ceramic shroud. The lower sweep stays with the hand while
    // the upper receiver, sight bridge and long floating barrel cycle.
    plate(group,white,0,.054,[[.052,.049],[.028,.031],[-.021,.025],[-.034,.041],[-.11,.041],[-.139,.055]]);
    plate(slide,black,0,.051,[[.078,.074],[.062,.056],[-.16,.056],[-.173,.078],[-.134,.104],[.054,.107],[.078,.093]]);
    plate(slide,white,0,.058,[[.076,.077],[.053,.066],[-.053,.066],[-.081,.084],[-.157,.092],[-.13,.106],[.049,.109],[.076,.094]]);
    for(const s of [-1,1]) {
      plate(slide,steel,s*.03,.005,[[.052,.078],[.022,.076],[-.022,.077],[-.036,.092],[.04,.094]],.001);
      plate(slide,core,s*.033,.002,[[.043,.081],[-.016,.081],[-.025,.089],[.035,.089]],.0006);
      for(let j=0;j<3;j++) block(slide,silver,s*.034,.085,.023-j*.012,.003,.017,.002,.0008,-.4);
      block(slide,orange,s*.03,.085,-.05,.004,.032,.009,.001,-.54);
      block(slide,core,s*.026,.073,-.112,.003,.004,.089,.001);
      block(slide,silver,s*.024,.061,-.133,.008,.006,.1);
    }
    ring(black,-.192,.018,.010,.123);
    for(let i=0;i<7;i++) ring(fins,-.15-i*.009,.024-i*.0005,.017,.004);
    ring(orange,-.212,.023,.017,.008);
    ring(steel,-.23,.022,.014,.028);
    ring(core,-.242,.023,.014,.005);
    ring(white,-.25,.026,.014,.01);
    ring(black,-.256,.021,.01,.006);
    ring(core,-.238,.01,.008,.003);
    block(slide,steel,0,.113,-.043,.021,.009,.179);
    for(let i=0;i<7;i++) block(slide,black,0,.119,.024-i*.015,.024,.004,.01,.001);
    for(const s of [-1,1]) {
      block(slide,black,s*.012,.117,.05,.009,.017,.016);
      block(slide,core,s*.012,.121,.059,.004,.004,.002,.0008);
    }
    block(slide,orange,0,.121,-.123,.005,.01,.012);
  } else {
    // Forked stock and shoulder pad. The spine bridges an exposed cell
    // between the breech and the three induction drums.
    plate(group,steel,0,.061,[[.222,.042],[.191,.046],[.122,.086],[.022,.079],[.018,.123],[.218,.133]],.005);
    plate(group,white,0,.072,[[.209,.09],[.165,.098],[.124,.114],[.078,.117],[.079,.138],[.206,.143]],.004);
    block(group,black,0,.088,.215,.081,.132,.022,.009);
    block(group,orange,0,.111,.197,.078,.057,.014,.004);
    block(group,steel,0,.043,-.114,.062,.031,.217,.006);
    block(group,black,-.025,-.009,-.175,.045,.119,.048,.011,.13);
    for(let i=0;i<5;i++) block(group,steel,-.025,.013-i*.015,-.172-i*.002,.05,.006,.051);
    block(group,orange,-.025,-.065,-.182,.052,.013,.055,.004);

    ring(black,-.103,.044,.03,.35);
    ring(white,.024,.06,.04,.111,.006);
    ring(steel,-.034,.058,.04,.014);
    ring(core,-.079,.049,.043,.076);
    ring(steel,-.122,.058,.04,.014);
    for(const s of [-1,1]) {
      plate(slide,steel,s*.057,.012,[[.065,.09],[.039,.071],[-.022,.089],[-.038,.117],[.031,.137],[.063,.128]]);
      block(slide,orange,s*.064,.106,.019,.005,.046,.017,.002,.35);
      for(const h of [-1,1]) block(slide,white,s*.043,axis+h*.034,-.078,.017,.012,.098,.004);
      block(slide,steel,s*.052,axis,-.078,.009,.006,.096);
    }
    for(let i=0;i<3;i++) {
      const z=-.152-i*.052;
      ring(steel,z,.06,.043,.047,.004);
      ring(fins,z,.066,.059,.026,.003);
      for(const s of [-1,1]) ring(copper,z+s*.015,.064,.058,.005);
      ring(core,z,.067,.062,.004);
    }
    block(slide,black,0,.171,-.072,.031,.015,.309,.004);
    block(slide,white,0,.18,-.045,.042,.012,.217,.004);
    block(slide,steel,0,.19,.021,.029,.013,.076,.003);
    block(slide,core,0,.19,.06,.021,.006,.003,.001);
    ring(white,-.298,.066,.039,.037,.005);
    ring(orange,-.32,.062,.039,.011);
    ring(black,-.357,.048,.038,.074);
    ring(core,-.343,.039,.036,.009);
    ring(silver,-.39,.049,.038,.008);

    // Eight curved leaves share one draw. Each pivots at the rear cuff
    // so the petal tips fan out while their roots stay seated.
    const leaf=new THREE.Group(), count=8, arc=2*Math.PI/count;
    function petal(m,profile) {
      const g=new THREE.LatheGeometry(profile.map(([z,r])=>new THREE.Vector2(r,z)),6,Math.PI-arc*.46,arc*.92);
      add(leaf,m,g.rotateX(Math.PI/2),0,-.054);
    }
    petal(steel,[[0,.049],[0,.061],[-.049,.06],[-.064,.054],[-.064,.049],[0,.049]].reverse());
    petal(white,[[-.055,.058],[-.048,.062],[-.013,.064],[-.005,.06]]);
    petal(orange,[[-.062,.055],[-.058,.058],[-.054,.059]]);
    const parts=[...batches.get(leaf).values()].flat();
    batches.delete(leaf);
    const iris=new THREE.InstancedMesh(mergeGeometries(parts),enamel,count);
    iris.name='iris';
    iris.layers.enable(1);
    iris.position.set(0,axis,-.324);
    iris.boundingSphere=new THREE.Sphere(new THREE.Vector3(),.12);
    slide.add(iris);
    const turn=new THREE.Matrix4(), hinge=new THREE.Matrix4();
    flare=amount=>{
      hinge.makeRotationX(.38*amount).setPosition(0,.054,0);
      for(let i=0;i<count;i++) iris.setMatrixAt(i,turn.makeRotationZ(i*arc).multiply(hinge));
      iris.instanceMatrix.needsUpdate=true;
    };
  }
  for(const [parent,batch] of batches) for(const [mat,parts] of batch) {
    const mesh=new THREE.Mesh(mergeGeometries(parts),mat);
    mesh.layers.enable(1);
    parent.add(mesh);
  }
  batches.clear();

  function update(dt,{draw=1,heat=0,kick=0,charge=1}) {
    const power=smoothstep(draw,.17,.85);
    slide.position.z=.03*kick+.012*(1-power);
    muzzle.z=mouth+slide.position.z;
    core.color.copy(plasma).multiplyScalar(.004+power*(.036+.96*charge+.32*heat));
    fins.emissive.copy(plasma).multiplyScalar(.28*power*smoothstep(heat,.22,1));
    if(flare) flare(power*smoothstep(charge,.12,1));
  }
  update(0,{draw:0});
  return {group,muzzle,grip,update};
}
