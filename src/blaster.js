import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const {smoothstep}=THREE.MathUtils;
const white=0xe3e6e5, orange=0xf45612, black=0x101821, graphite=0x293640;
const steel=0x43525c, silver=0x95aab4, gold=0xcf9046, glass=0x10333d;
const sides=[-1,1], tau=2*Math.PI;

// Turn a [z, radius] section around the bore. Separate strips give the
// machined shoulders sharp normals, with continuous shading around each rim.
function turned(profile,segments,arc=tau) {
  const pos=[], normals=[], index=[];
  for(let j=1;j<profile.length;j++) {
    const [z,r]=profile[j-1], [end,outer]=profile[j];
    const dz=end-z, dr=outer-r, length=Math.hypot(dz,dr);
    for(let i=0;i<=segments;i++) {
      const a=arc*(i/segments-.5), x=Math.sin(a), y=Math.cos(a);
      const n=pos.length/3;
      pos.push(r*x,r*y,z,outer*x,outer*y,end);
      for(let k=0;k<2;k++) normals.push(x*dz/length,y*dz/length,-dr/length);
      if(i) index.push(n-2,n-1,n,n,n-1,n+1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geo.setIndex(index);
  return geo;
}

// Grip origin in the firing hand. The second grip is the support palm's
// contact point, under the magazine well or on the launcher's front handle.
export function makeBlaster(kind) {
  const heavy=kind==='blast', axis=heavy?104:81;
  const group=new THREE.Group(), slide=new THREE.Group();
  group.name=kind;
  slide.name='slide';
  group.add(slide);
  const mouth=heavy?-.394:-.259;
  const muzzle=new THREE.Vector3(0,axis/1000,mouth);
  const grip=heavy?new THREE.Vector3(-.028,-.012,-.175):new THREE.Vector3(-.054,-.031,-.018);

  const enamel=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.18,roughness:.31});
  const alloy=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.67,roughness:.35});
  const core=new THREE.MeshBasicMaterial();
  const fins=new THREE.MeshStandardMaterial({color:heavy?0xac6235:steel,metalness:.58,roughness:.34});
  const plasma=heavy?new THREE.Color(11,4.5,1):new THREE.Color(.8,7,10);
  const gauge=new THREE.MeshBasicMaterial({name:'charge'});
  const batches=new Map();

  // All shop dimensions below are millimetres. Bake the conversion into
  // the mesh, leaving the hand transform and moving joints in metres.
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
  function block(p,m,x,y,z,w,h,d,r=1.5,tilt=0) {
    add(p,m,new RoundedBoxGeometry(w,h,d,1,r).rotateX(tilt),x,y,z);
  }
  // Bevel a side silhouette. Coordinates run along the barrel, then up.
  function plate(p,m,x,width,outline,b=1.5) {
    const shape=new THREE.Shape(outline.map(([z,y])=>new THREE.Vector2(-z,y)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:width-2*b,bevelThickness:b,bevelSize:b,bevelSegments:1});
    add(p,m,g.rotateY(Math.PI/2),x-width/2+b);
  }
  function turn(m,profile,n=heavy?64:48) {
    add(slide,m,turned(profile,n),0,axis);
  }
  function ring(m,z,outer,inner,depth,b=1.5) {
    const a=z-depth/2, c=z+depth/2;
    turn(m,[[a,inner],[a,outer-b],[a+b,outer],[c-b,outer],[c,outer-b],[c,inner],[a,inner]]);
  }
  function wire(p,m,r,...path) {
    const curve=new THREE.CatmullRomCurve3(path.map(v=>new THREE.Vector3(...v)));
    add(p,m,new THREE.TubeGeometry(curve,path.length*4,r,10));
  }
  // A captive pin with a dark hex socket, facing out from either cheek.
  function screw(p,x,y,z,r=3.4) {
    const s=Math.sign(x);
    add(p,silver,new THREE.CylinderGeometry(r*.83,r,2.4,16).rotateZ(-s*Math.PI/2),x,y,z);
    add(p,black,new THREE.CylinderGeometry(r*.49,r*.49,1.6,6).rotateZ(-s*Math.PI/2),x+s*1.6,y,z);
  }
  function topScrew(x,y,z) {
    add(slide,silver,new THREE.CylinderGeometry(2.6,3.2,2.4,16),x,y,z);
    add(slide,black,new THREE.CylinderGeometry(1.6,1.6,2,6),x,y+1.4,z);
  }
  function merge(parts) {
    return mergeGeometries(parts).scale(.001,.001,.001);
  }

  // Swept grip, replaceable tread panels, flared cell shoe and latch.
  plate(group,black,0,42,[[19,51],[40,-71],[29,-83],[-8,-78],[-28,36]],4);
  for(const s of sides) {
    plate(group,graphite,s*21,5,[[13,21],[29,-64],[21,-71],[1,-67],[-15,12]],1.4);
    for(let i=0;i<9;i++) {
      const z=1+i*1.6, y=4-7.5*i;
      plate(group,steel,s*23,3,[[z-10,y+2],[z+10,y-4],[z+10,y-2],[z-10,y+4]],.5);
    }
    screw(group,s*23.5,12,5,3);
    screw(group,s*23.5,-62,15,3);
    plate(group,orange,s*21,4,[[-20,18],[-7,-55],[-6,-45],[-17,18]],.7);
  }
  for(let i=0;i<6;i++) block(group,graphite,0,9-i*13,29+i*2.2,33,6,6,2.4,.17);
  block(group,white,0,-78,16,51,18,62,5,-.1);
  block(group,orange,0,-86,18,40,6,48,2,-.1);
  block(group,black,0,-78,47,24,7,5,1.8);
  block(group,gold,0,-78,49,12,3,4,1);

  // Open bow with a stepped finger rest and a hooked trigger on a pivot.
  plate(group,graphite,0,17,[[-13,-11],[-60,-9],[-75,-1],[-80,34],[-91,39],
    [-84,-3],[-66,-15],[-21,-19],[-14,-17]],1.6);
  plate(group,orange,0,10,[[-52,36],[-48,18],[-50,9],[-57,2],[-54,1],
    [-43,8],[-40,19],[-42,35]],1.3);
  block(group,steel,0,0,-82,20,7,10,2,-.45);
  plate(group,graphite,0,48,[[55,46],[33,26],[-88,30],[-123,54],[56,54]],2);
  for(const s of sides) {
    plate(group,white,s*24,6,[[48,45],[28,31],[-21,26],[-34,40],[-99,40],[-118,52],[41,52]]);
    plate(group,steel,s*27,4,[[29,42],[19,35],[-10,34],[-17,43],[26,47]],1);
    screw(group,s*29,41,17);
    screw(group,s*27,46,-46,4);
    block(group,gold,s*28,41,-2,4,4,13,1);
  }

  let flare;
  if(!heavy) {
    // The lower dust cover stays with the hand. A dark slide shows
    // through the diagonal expansion joints between porcelain panels.
    plate(group,steel,0,45,[[-75,38],[-111,39],[-143,52],[-143,56],[-83,56]]);
    plate(group,white,0,51,[[-97,42],[-114,42],[-139,52],[-116,52]],1);
    plate(slide,black,0,51,[[72,69],[55,56],[-154,56],[-169,76],
      [-141,103],[54,107],[72,98]],2);
    plate(slide,white,0,58,[[61,74],[44,63],[-43,63],[-69,105],[46,108],[61,99]],2);
    plate(slide,white,0,56,[[-65,64],[-116,64],[-153,87],[-135,104],[-90,104]],2);
    plate(slide,graphite,0,56,[[62,67],[75,75],[75,96],[63,103],[57,100],[57,76]],2);
    for(const s of sides) {
      // Striped locking wedge, charge socket and a bank of angled louvers.
      plate(slide,orange,s*27,6,[[-49,64],[-60,64],[-85,105],[-74,105]],1.2);
      plate(slide,gold,s*29,3,[[-40,65],[-42,65],[-66,104],[-64,104]],.5);
      plate(slide,black,s*28,4,[[-84,88],[-137,88],[-128,100],[-91,100]],1);
      for(let j=0;j<5;j++) {
        const z=-90-8.5*j;
        plate(slide,steel,s*30,3,[[z,88],[z-3,88],[z-10,100],[z-7,100]],.65);
      }
      plate(slide,graphite,s*28,5,[[-73,68],[-111,68],[-127,80],[-81,80]],1);
      plate(slide,gold,s*30,4,[[-85,71],[-107,71],[-114,77],[-87,77]],.7);
      block(slide,black,s*32,74,-98,3,4,16,.8);
      screw(slide,s*30.5,73,-80,2.7);
      screw(slide,s*29,70,37,3);
      screw(slide,s*29,70,-31,3);
      for(let i=0;i<3;i++) block(slide,steel,s*28,86,63+i*4,4,19,2,.7,-.12);

      // Insulated return line enters the emitter under the front fairing.
      wire(slide,gold,2.1,[s*23,60,-38],[s*28,59,-57],[s*28,59,-112],
        [s*26,61,-140],[s*18,70,-155],[s*13,75,-160]);
      for(const z of [-60,-124]) block(slide,steel,s*27,60,z,10,9,6,1.3);
      block(slide,core,s*28,70,14,4,3,14,1);
    }

    // Bridge the split with a release catch. The raised extraction
    // cover and the two banks of slots are visible over the wrist.
    block(slide,orange,0,106,-79,57,6,11,1.6);
    block(slide,gold,0,106,-69,47,5,3,1);
    block(slide,graphite,0,100,66,53,6,20,2);
    block(slide,orange,0,103,71,29,4,5,1.5);
    block(slide,steel,0,72,72,39,7,9,2);
    for(const s of sides) {
      topScrew(s*20,103,67);
      block(slide,steel,s*20,109,14,12,5,53,2);
      block(slide,black,s*20,111,12,9,4,34,1.5);
      topScrew(s*20,111.5,35);
      for(let j=0;j<4;j++) block(slide,silver,s*20,113,22-j*7,10,3,3,1);
      block(slide,graphite,s*19,107,-39,8,7,37,2);
      block(slide,core,s*19,110,-40,4,3,26,1);
      block(slide,orange,s*24,86,75,5,15,7,1.6);
      block(slide,steel,s*23,62,31,9,6,45,1.4);
      topScrew(s*20,106,-118);
    }

    // Heat exchanger, ceramic brake and recessed luminous throat.
    ring(black,-200,16,11,106);
    for(let i=0;i<6;i++) ring(fins,-161-8*i,24-i*.45,15,4,1);
    ring(gold,-207,20,15,6,1);
    ring(orange,-214,23,14,10);
    ring(steel,-230,21,15,25);
    for(let i=0;i<8;i++) {
      const a=i*tau/8;
      add(slide,graphite,new RoundedBoxGeometry(9,6,18,1,1.8)
        .translate(0,21,-230).rotateZ(a),0,axis);
    }
    ring(core,-242,22,14,5,1);
    ring(white,-249,26,15,11,2);
    ring(black,-254,21,10,8);
    ring(gold,-257.5,17,14,3,.6);
    ring(core,-239,12,8,4,1);
  } else {
    // A padded cheek piece above a triangulated shoulder brace.
    plate(group,graphite,0,56,[[219,42],[194,47],[96,100],[19,84],[18,120],
      [71,127],[107,110],[193,65],[211,73]],3);
    plate(group,steel,0,62,[[213,88],[134,101],[61,105],[41,126],[208,134]],3);
    plate(group,white,0,72,[[204,95],[168,99],[128,115],[80,118],[81,137],[201,143]],4);
    block(group,black,0,88,214,81,132,21,9);
    block(group,orange,0,111,197,78,57,14,4);
    block(group,graphite,0,145,160,52,10,87,4,-.048);
    for(let i=0;i<5;i++) {
      block(group,black,0,148+i*.6,134+i*13,43,5,9,2,-.048);
      block(group,graphite,0,52+i*18,224.7846,64,12,4,1.8);
    }
    block(group,orange,0,144,107,63,8,12,2,-.048);
    block(group,gold,0,143,96,55,6,4,1,-.048);
    for(const s of sides) {
      plate(group,steel,s*28,6,[[194,51],[181,58],[112,96],[128,95],[197,62]],1);
      plate(group,gold,s*31,3,[[184,59],[136,85],[147,82],[184,62]],.6);
      plate(group,graphite,s*35,5,[[183,108],[168,109],[140,120],[147,133],[183,134]],1);
      for(let j=0;j<4;j++) block(group,steel,s*37,123,155+j*7,4,13,3,1,.28);
      screw(group,s*36,127,103,4);
      screw(group,s*31,58,193,4);
      for(let j=0;j<6;j++) block(group,steel,s*40,49+15*j,215,4,6,13,1);
    }

    // Offset support handle dovetailed to the lower frame.
    block(group,graphite,0,43,-114,62,31,217,6);
    block(group,steel,-13,31,-172,65,21,75,5);
    block(group,black,-25,-14,-175,45,107,48,10,.13);
    block(group,orange,-25,-65,-182,52,13,55,4);
    for(const s of sides) {
      plate(group,white,s*30,6,[[-102,37],[-196,37],[-216,48],[-112,50]],1.5);
      screw(group,s*33,43,-122,3);
      screw(group,s*33,43,-204,3);
      block(group,graphite,-25+s*22,-20,-176,6,74,38,2,.13);
      for(let i=0;i<8;i++) {
        const z=-172-i, y=8-i*8;
        plate(group,steel,-25+s*25,4,[[z-15,y+3],[z+15,y-4],[z+15,y-2],[z-15,y+5]],.7);
      }
    }

    // Breech and removable side locks. A copper winding bridges two
    // flanges, leaving the hot chamber visible between the turns.
    ring(black,-122,44,32,402,3);
    add(slide,graphite,new THREE.CylinderGeometry(43,45,12,64).rotateX(Math.PI/2),0,axis,77);
    ring(white,24,59,42,111,5);
    for(const s of sides) {
      plate(slide,graphite,s*54,13,[[69,88],[42,65],[-14,68],[-34,99],
        [-27,140],[41,145],[70,128]],2.5);
      plate(slide,white,s*60,6,[[61,91],[39,73],[-11,75],[-18,88],[44,88],[62,102]],1.4);
      plate(slide,orange,s*61,8,[[-26,94],[-20,94],[-14,140],[-24,138]],1.5);
      screw(slide,s*63,80,31,4);
      screw(slide,s*63,81,0,4);
      screw(slide,s*61,127,58,4);
      block(slide,gold,s*61.5,99,59,6,4,11,1);
      for(let j=0;j<3;j++) block(slide,core,s*61,109+j*5,61,5,3,6,.8);
    }
    ring(steel,-37,58,43,14,2);
    ring(steel,-144,59,43,14,2);
    turn(core,[[-139,46],[-42,46]]);
    const helix=[];
    for(let i=0;i<=100;i++) {
      const a=i*tau/20;
      helix.push(new THREE.Vector3(49*Math.cos(a),49*Math.sin(a),-42-i*.97));
    }
    add(slide,fins,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix),200,5,10),0,axis);
    for(const s of sides) {
      for(const h of sides) block(slide,white,s*43,axis+h*37,-90,15,12,111,4);
      wire(slide,gold,3.2,[s*49,104,-20],[s*59,104,-36],[s*61,104,-65],
        [s*61,104,-120],[s*55,104,-139],[s*49,104,-145]);
      block(slide,steel,s*60,104,-56,12,11,8,2);
      block(slide,steel,s*60,104,-125,12,11,8,2);
    }

    // Stepped radiator and split armour over the forward pressure vessel.
    turn(graphite,[[-297,57],[-153,57],[-148,54],[-148,43]]);
    for(let j=0;j<5;j++) {
      const z=-198+10*j;
      turn(fins,[[z-3,56],[z-3,64],[z-2,66],[z+2,66],[z+3,64],[z+3,56]]);
    }
    ring(orange,-210,65,56,13,2);
    ring(steel,-248,61,54,65,2);
    for(const s of sides) {
      plate(slide,white,s*55,17,[[-221,71],[-258,71],[-279,95],[-279,137],[-240,137],[-221,113]],3);
      plate(slide,black,s*63,5,[[-233,81],[-255,81],[-274,105],[-274,124],[-252,124],[-233,101]],1.2);
      for(let j=0;j<4;j++) {
        const z=-241-j*6;
        plate(slide,steel,s*65,4,[[z,93],[z-3,93],[z-13,114],[z-10,114]],.8);
      }
      screw(slide,s*63.5,79,-228);
      screw(slide,s*63.5,128,-244);
      block(slide,gold,s*51,142,-255,12,8,44,2);
    }
    block(slide,white,0,159,-250,90,18,55,6);
    for(const s of sides) {
      // Flush access hatch above the chamber and its brass pull tab.
      block(slide,steel,s*31,153,16,19,10,70,3);
      block(slide,black,s*31,157,14,14,6,45,2);
      block(slide,gold,s*31,160,20,9,4,25,1.5);
      topScrew(s*31,158,43);
      topScrew(s*31,158,-13);
      block(slide,graphite,s*26,167,-249,22,6,35,2);
      for(let j=0;j<3;j++) block(slide,steel,s*26,170,-240-j*9,19,3,5,1);
    }
    ring(white,-298,66,42,37,5);
    ring(orange,-320,62,41,12);
    ring(black,-355,47,38,70);
    ring(core,-343,39,36,9);
    ring(silver,-390,49,36,8);

    // Eight curved leaves share one draw. Each pivots at the rear cuff
    // so the petal tips fan out while their roots stay seated.
    const leaf=new THREE.Group(), count=8, arc=tau/count;
    function petal(m,profile) {
      add(leaf,m,turned(profile,10,arc*.92),0,-54);
    }
    const section=[[-64,49],[-64,54],[-49,60],[0,61],[0,49]];
    petal(steel,[...section,section[0]]);
    // Close the sides visible through the gaps between petals.
    for(const s of sides) {
      const wall=new THREE.ShapeGeometry(new THREE.Shape(section.map(([z,r])=>new THREE.Vector2(-s*z,r))));
      add(leaf,graphite,wall.rotateY(s*Math.PI/2).rotateZ(-s*arc*.46),0,-54);
    }
    petal(white,[[-55,58],[-48,62],[-13,64],[-5,60]]);
    petal(orange,[[-62,55],[-58,58],[-54,59]]);
    const parts=[...batches.get(leaf).values()].flat();
    batches.delete(leaf);
    const iris=new THREE.InstancedMesh(merge(parts),enamel,count);
    iris.name='iris';
    iris.layers.enable(1);
    iris.position.set(0,axis/1000,-.324);
    iris.boundingSphere=new THREE.Sphere(new THREE.Vector3(),.12);
    slide.add(iris);
    const turnZ=new THREE.Matrix4(), hinge=new THREE.Matrix4();
    flare=amount=>{
      hinge.makeRotationX(.38*amount).setPosition(0,.054,0);
      for(let i=0;i<count;i++) iris.setMatrixAt(i,turnZ.makeRotationZ(i*arc).multiply(hinge));
      iris.instanceMatrix.needsUpdate=true;
    };
  }

  // Removable cell with a dark bezel and a repeater on the back of
  // the sight bridge. Interleave the three views of each charge bar
  // so a single draw range changes the visible level on all displays.
  const x=heavy?60.5:29, y=heavy?112:87, z=heavy?20:5;
  for(const s of sides) {
    plate(slide,steel,s*x,6,[[z+35,y-4],[z+25,y-12],[z-31,y-12],
      [z-36,y+3],[z-30,y+12],[z+35,y+12]],1.3);
    block(slide,black,s*(x+2.5),y,z,4,19,58,1.8);
    block(slide,glass,s*(x+4),y,z,3,12,52,1);
    block(slide,gold,s*(x+4),y,z+31,4,14,3,1);
  }
  const back=heavy?80:78, height=heavy?175:86;
  block(slide,graphite,0,height,back-8,43,23,16,3);
  block(slide,glass,0,height,back-1,36,13,4,1.4);
  const levels=6;
  for(let i=0;i<levels;i++) {
    const a=z+20-i*8;
    for(const s of sides) plate(slide,gauge,s*(x+5),3,
      [[a-2.5,y-3.5],[a+2.5,y-3.5],[a+2.5,y+3.5],[a-2.5,y+3.5]],.5);
    block(slide,gauge,-12.5+5*i,height,back+.5,3.5,8,3,.7);
  }

  // Interrupted rail with a deep rear notch and a high-contrast front blade.
  const deck=heavy?181:112, nose=heavy?-213:-126;
  block(slide,black,0,heavy?166:108,(48+nose)/2,heavy?33:22,heavy?22:12,66-nose,3);
  if(heavy) block(slide,white,0,177,-64,42,12,262,3);
  block(slide,steel,0,deck,(42+nose)/2,24,8,64-nose,2);
  block(slide,graphite,0,deck+2.5,50,39,7,27,2);
  if(!heavy) block(slide,gold,0,deck+6,64,12,4,4,1);
  for(let i=0;i<(heavy?14:9);i++) block(slide,graphite,0,deck+5,28-i*16,28,6,10,1.4);
  for(const s of sides) {
    block(slide,black,s*12,deck+6,53,10,16,24,2.5);
    block(slide,core,s*12,deck+9,65,4,4,3,1);
  }
  block(slide,graphite,0,deck+5,nose,22,6,21,1.5);
  block(slide,orange,0,deck+10,nose,6,heavy?11:8,12,1.2);

  let display;
  for(const [parent,batch] of batches) for(const [mat,parts] of batch) {
    const mesh=new THREE.Mesh(merge(parts),mat);
    if(mat===gauge) display=mesh.geometry;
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
    gauge.color.setRGB(.25,5,8).multiplyScalar(.004+power);
    display.setDrawRange(0,Math.round(charge*levels)*display.attributes.position.count/levels);
    if(flare) flare(power*smoothstep(charge,.12,1));
  }
  update(0,{draw:0});
  return {group,muzzle,grip,update};
}
