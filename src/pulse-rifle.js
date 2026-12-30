import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const {smoothstep}=THREE.MathUtils, tau=2*Math.PI;
const sides=[-1,1], ivory=0xe6e9e6, orange=0xf45612, gold=0xe4aa51;
const black=0x101521, graphite=0x283440, steel=0x536478, silver=0xabbccb;

// The two lasers share the same machining and batching conventions. Model
// one finish on one joint in mm, then bake it down to a single draw in m.
export function weaponBatch() {
  const parts=[];
  function add(color,g,x=0,y=0,z=0) {
    g.deleteAttribute('uv');
    g.translate(x,y,z);
    if(color!==null) {
      const c=new THREE.Color(color), rgb=new Float32Array(3*g.attributes.position.count);
      for(let i=0;i<rgb.length;i+=3) c.toArray(rgb,i);
      g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    }
    parts.push(g.index?g.toNonIndexed():g);
  }
  function block(c,x,y,z,w,h,d,r=1.5,tilt=0) {
    add(c,new RoundedBoxGeometry(w,h,d,1,r).rotateX(tilt),x,y,z);
  }
  // Bevel a side elevation, specified as [z,height] pairs.
  function plate(c,x,width,outline,b=1.5) {
    const shape=new THREE.Shape(outline.map(([z,y])=>new THREE.Vector2(-z,y)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:width-2*b,bevelSize:b,bevelThickness:b,bevelSegments:1});
    add(c,g.rotateY(Math.PI/2),x-width/2+b);
  }
  function turn(c,y,profile,n=48) {
    const points=profile.map(([z,r])=>new THREE.Vector2(r,z));
    add(c,new THREE.LatheGeometry(points,n).rotateX(Math.PI/2),0,y);
  }
  function ring(c,y,z,r,hole,d,b=1,n=48) {
    const a=z-d/2, f=z+d/2;
    turn(c,y,[[a,hole],[a,r-b],[a+b,r],[f-b,r],[f,r-b],[f,hole],[a,hole]],n);
  }
  function pin(x,y,z,r=4,side=Math.sign(x)) {
    add(silver,new THREE.CylinderGeometry(r,r,3,20).rotateZ(Math.PI/2),x,y,z);
    add(black,new THREE.CylinderGeometry(r*.55,r*.55,2,6).rotateZ(Math.PI/2),x+side*1.6,y,z);
  }
  // Convex coated glass. Bake a sweep of colour and a small reflected
  // highlight into the dome so it reads even without an environment map.
  function lens(y,z,r,side,edge,centre) {
    const g=new THREE.SphereGeometry(1,48,16,0,tau,0,Math.PI/2).rotateX(side*Math.PI/2);
    const p=g.attributes.position, rgb=new Float32Array(3*p.count);
    const a=new THREE.Color(edge), b=new THREE.Color(centre), c=new THREE.Color();
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i), v=p.getY(i);
      const glint=Math.exp(-90*((x+.36)**2+(v-.52)**2));
      c.lerpColors(a,b,p.getZ(i)**2*(.68+.46*v)).multiplyScalar(1.7)
        .addScalar(3*glint).toArray(rgb,3*i);
    }
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    add(null,g.scale(r,r,r*.29),0,y,z);
  }
  function mount(parent,name,material,count) {
    const g=mergeGeometries(parts).scale(.001,.001,.001);
    parts.length=0;
    const mesh=count?new THREE.InstancedMesh(g,material,count):new THREE.Mesh(g,material);
    mesh.name=name;
    mesh.layers.enable(1);
    parent.add(mesh);
    return mesh;
  }
  return {add,block,plate,turn,ring,pin,lens,mount};
}

// Pivot both banks of vanes around their leading edges. The local blade
// extends towards the shooter (+Z). No negative scales on the instances.
export function coolingVanes(group,x,y,z,count,pitch,length,height) {
  const blade=weaponBatch();
  blade.plate(graphite,0,5,[[0,-height/2],[length-5,-height/2],
    [length,7-height/2],[length,height/2],[0,height/2]],1);
  blade.block(silver,0,0,length,5.5,height-5,3,1);
  blade.block(gold,0,height/2-2,length*.45,6,2,length*.68,.7);
  const mesh=blade.mount(group,'vents',new THREE.MeshStandardMaterial({
    vertexColors:true,metalness:.58,roughness:.31
  }),2*count);
  mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,y,z+pitch*count/2).multiplyScalar(.001),
    .001*(x+length+pitch*count/2));
  const hinge=new THREE.Matrix4();
  return open=>{
    mesh.material.emissive.setRGB(1.7,.21*open,.016).multiplyScalar(open);
    for(let i=0;i<2*count;i++) {
      const s=i<count?-1:1;
      hinge.makeRotationY(s*(.055+1.16*open)).setPosition(s*x*.001,y*.001,(z+i%count*pitch)*.001);
      mesh.setMatrixAt(i,hinge);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

export function makePulse() {
  const group=new THREE.Group();
  group.name='pulse';
  const axis=82, muzzle=new THREE.Vector3(0,.082,-.52), grip=new THREE.Vector3(-.03,.02,-.2);
  const ceramic=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.17,roughness:.29});
  const metal=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.56,roughness:.32});
  const lit=new THREE.MeshBasicMaterial({vertexColors:true});
  const frame=weaponBatch(), shell=weaponBatch();

  // A recurved handle and finger bow flow into the lower spar. The outer
  // skin runs uninterrupted around the open diamond-shaped crystal bay.
  frame.plate(black,0,40,[[17,49],[35,-62],[24,-66],[-6,-68],[-25,36]],4);
  frame.plate(steel,0,16,[[-12,-22],[-54,-17],[-69,2],[-72,36],[-83,38],
    [-76,-2],[-58,-24],[-11,-30]]);
  shell.plate(orange,0,10,[[-44,32],[-37,9],[-46,-6],[-37,-2],[-30,10],[-33,34]]);
  shell.block(ivory,0,-68,14,48,17,54,5,-.17);
  for(const s of sides) {
    frame.plate(graphite,s*20,6,[[12,22],[25,-51],[3,-58],[-13,12]]);
    for(let i=0;i<6;i++) {
      const z=1+2*i,y=6-10*i;
      frame.plate(steel,s*23,3,[[z-10,y+3],[z+9,y-3],[z+9,y],[z-10,y+6]],.6);
    }
    frame.pin(s*23,-54,16,3);
  }
  frame.plate(graphite,0,55,[[37,93],[23,40],[-24,26],[-99,32],[-151,19],[-224,26],
    [-244,49],[-233,57],[-124,58],[-94,48],[-32,48],[3,75],[2,104],[27,109]],3);
  frame.plate(black,0,45,[[31,96],[-20,105],[-94,111],[-229,99],
    [-232,112],[-139,120],[-45,114],[26,110]],2);
  frame.block(black,0,axis,-181,61,64,126,9);
  frame.block(graphite,0,axis,10,60,63,54,8);
  shell.plate(ivory,0,66,[[33,100],[21,109],[-41,119],[-131,124],[-200,118],[-238,110],
    [-219,103],[-135,108],[-111,105],[-95,113],[-35,111],[-10,94],[1,75],
    [-14,54],[-46,44],[-88,45],[-119,59],[-200,57],[-229,49],[-206,36],
    [-149,32],[-95,37],[-37,33],[7,38],[29,55]],3);
  // Cradle for the support glove and the two banks of heat shutters.
  frame.plate(black,0,59,[[-108,36],[-139,16],[-200,14],[-235,33],[-219,42],[-142,31]],3);
  for(let i=0;i<5;i++) frame.block(steel,0,17,-148-i*12,56,7,6,2);
  frame.block(steel,0,115,-207,34,8,41,3,-.13);
  for(let i=0;i<4;i++) frame.block(black,0,118-i,-194-i*8,27,6,5,1.5,-.13);
  for(const s of sides) {
    frame.plate(gold,s*33,3,[[-14,106],[-39,114],[-96,117],[-96,115],[-38,111]],.6);
    shell.plate(orange,s*33,4,[[-96,40],[-124,51],[-175,49],[-152,45],[-121,46]],.8);
    frame.plate(steel,s*30,4,[[-139,23],[-154,19],[-198,19],[-218,30],[-158,26]],1);
    frame.pin(s*33,48,1);
    frame.pin(s*33,107,-211,3);
    frame.block(steel,s*30,axis,-174,7,43,105,3);
  }
  const heatSink=weaponBatch(), heatLight=new THREE.MeshStandardMaterial({color:0x5e2013});
  for(const s of sides) heatSink.block(null,s*33,axis,-176,4,34,94,1.8);
  heatSink.mount(group,'radiator',heatLight);
  const vent=coolingVanes(group,38,axis,-222,5,19,16,36);

  // Offset vertical hinge. A hollow truss swings out from the right cheek.
  const brace=weaponBatch();
  brace.plate(graphite,-31,39,[[-6,-23],[14,-33],[79,-52],[88,-45],[51,-35],
    [14,-21],[2,12],[-4,10]],2);
  brace.plate(ivory,-31,50,[[-3,5],[14,2],[71,4],[88,12],[82,24],[39,25],[8,19]],3);
  brace.block(black,-31,-14,91,54,87,18,7,-.08);
  brace.block(orange,-31,-11,80,48,71,8,3,-.08);
  brace.block(graphite,-31,25,55,40,8,60,3);
  for(let i=0;i<5;i++) {
    brace.block(steel,-31,29,33+i*11,35,3,6,1);
    brace.block(graphite,-31,11-i*13,98+i,41,8,8,2,-.08);
  }
  for(const s of sides) {
    brace.plate(steel,-31+s*25,4,[[23,5],[59,5],[73,14],[43,15]],1);
    brace.pin(-31+s*26,11,52,3,s);
    brace.plate(gold,-31+s*19,3,[[21,-30],[68,-46],[66,-42],[25,-28]],.6);
  }
  const stock=brace.mount(group,'stock',ceramic);
  stock.position.set(.031,.082,.036);
  frame.add(steel,new THREE.CylinderGeometry(11,11,50,32),31,82,32);
  frame.add(gold,new THREE.CylinderGeometry(9,9,4,32),31,108,32);

  // A floating, faceted spindle captured between two collets.
  for(const s of sides) {
    const z=-64+48*s;
    frame.ring(steel,axis,z,30,9,16,2);
    frame.ring(gold,axis,z-s*8,24,10,5);
    frame.ring(black,axis,z-s*12,18,8,5);
  }
  const prism=weaponBatch(), seed=weaponBatch();
  const glass=new THREE.MeshStandardMaterial({color:0xbaa1ff,transparent:true,opacity:.38,
    depthWrite:false,roughness:.12,metalness:.27,flatShading:true});
  prism.turn(null,0,[[-42,2],[-20,23],[9,29],[25,22],[42,2]],6);
  const crystal=prism.mount(group,'crystal',glass);
  crystal.position.set(0,.082,-.064);
  seed.turn(0xfdeaff,0,[[-46,7],[-14,13],[12,16],[46,7]],8);
  for(let i=0;i<3;i++) {
    seed.add(0x793dff,new THREE.OctahedronGeometry(1).scale(6,7,28)
      .translate(0,18,0).rotateZ(i*tau/3));
  }
  const core=seed.mount(group,'core',lit);
  crystal.add(core);

  // Oversized observation optic on a split saddle. Recess each coated
  // dome inside its own stepped sunshade and brass retaining bezel.
  const top=155;
  frame.plate(graphite,0,33,[[16,111],[9,145],[-9,145],[-16,120],
    [-74,120],[-87,143],[-105,143],[-112,119],[-97,115]],2);
  frame.turn(black,top,[[-163,28],[-161,32],[-117,32],[-69,18],[21,18],[43,24],[79,24],[84,21],[84,18]]);
  shell.turn(ivory,top,[[-152,31],[-150,34],[-123,34],[-113,33],[-73,21],[-72,17]]);
  frame.ring(gold,top,-155,33,30,4);
  frame.ring(steel,top,-164,34,26,8,2);
  frame.ring(orange,top,-71,22,17,6);
  frame.ring(graphite,top,-26,21,17,78,2);
  frame.ring(gold,top,16,21,17,4);
  shell.ring(ivory,top,50,26,21,25,3);
  frame.ring(graphite,top,73,27,19,18,2);
  frame.ring(gold,top,83,23,17,4);
  frame.lens(top,-155,28,-1,0x211144,0x4bddff);
  frame.lens(top,78,20,1,0x13072e,0x9b59ff);
  for(let i=0;i<16;i++) {
    frame.add(steel,new RoundedBoxGeometry(4,4,12,1,1).translate(0,27,71).rotateZ(i*tau/16),0,top);
    frame.add(i%4?black:orange,new RoundedBoxGeometry(1.7,i%4?3:6,2,1,.6)
      .translate(0,20,85).rotateZ(i*tau/16),0,top);
  }
  for(const s of sides) {
    frame.block(steel,s*19,top,-27,6,10,55,2);
    frame.block(gold,s*22,top,-28,3,3,42,1);
    shell.plate(orange,s*32,5,[[-139,146],[-133,146],[-127,165],[-133,165]],1);
  }
  frame.mount(group,'frame',metal);
  shell.mount(group,'shell',ceramic);

  // Two opposed blades, canted to expose the gap from above and the
  // side. The luminous faces line the slot without filling the air gap.
  const blades=weaponBatch(), tracks=weaponBatch();
  for(const s of sides) {
    blades.plate(graphite,0,17,[[-226,s*12],[-488,s*12],[-522,s*17],
      [-522,s*21],[-461,s*25],[-226,s*25]],2);
    blades.plate(ivory,0,19,[[-231,s*21],[-463,s*21],[-501,s*24],
      [-452,s*28],[-247,s*28]],1.3);
    blades.block(gold,0,s*26,-477,14,4,22,1);
    blades.block(orange,0,s*26,-441,20,6,9,1.4);
    for(const edge of sides) {
      blades.block(steel,edge*8,s*18,-367,4,5,243,1.3);
      tracks.block(0x995aff,edge*9,s*14,-366,4,4,265,1);
    }
    tracks.block(0xf4deff,0,s*11,-360,16,5,267,2);
  }
  const rails=blades.mount(group,'rails',ceramic);
  rails.position.y=.082;
  rails.rotation.z=-.49;
  const channel=tracks.mount(rails,'channel',new THREE.MeshBasicMaterial({vertexColors:true}));

  // The field coils stay suspended while the blades recoil through them.
  // Two instance batches let each luminous band flash independently.
  const count=5, cuff=weaponBatch(), winding=weaponBatch();
  for(const s of sides) cuff.ring(s<0?gold:graphite,0,s*6,39,33,4,.9,40);
  winding.ring(null,0,0,40,34,10,1.5,40);
  for(let i=0;i<3;i++) {
    cuff.add(steel,new RoundedBoxGeometry(11,6,18,1,1.5).translate(0,40,0).rotateZ(i*tau/3));
  }
  const rims=cuff.mount(group,'focus',metal,count);
  const rings=winding.mount(group,'rings',new THREE.MeshBasicMaterial(),count);
  rims.boundingSphere=rings.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.082,-.376),.17);
  const matrix=new THREE.Matrix4(), light=new THREE.Color();

  const burst=weaponBatch();
  burst.add(0xffedff,new THREE.OctahedronGeometry(1,1).scale(30,30,94),0,0,-49);
  for(let i=0;i<6;i++) {
    burst.add(0xa982ff,new THREE.OctahedronGeometry(1).scale(7,46,13)
      .translate(0,31,-12).rotateZ(i*tau/6+.19));
  }
  const flash=burst.mount(group,'flash',new THREE.MeshBasicMaterial({
    vertexColors:true,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false
  }));

  let lastKick=0, lastCharge=1, shotTime=1, fullTime=1;
  function update(dt,{draw=1,kick=0,heat=0,charge=1}) {
    const power=smoothstep(draw,.15,.87), extension=smoothstep(draw,.32,.96);
    stock.rotation.y=2.92*(1-smoothstep(draw,.1,.79));

    // Edge-trigger both transients. The rig also supplies a decaying kick
    // between shots, and can leave it above zero for the entire return.
    shotTime+=dt;
    fullTime+=dt;
    if(kick>=.9 && lastKick<.9) shotTime=0;
    if(charge>=1 && lastCharge<1) fullTime=0;
    if(!draw) shotTime=fullTime=1;
    lastKick=kick;
    lastCharge=charge;
    const pulse=1-smoothstep(fullTime,0,.24);
    const recoil=shotTime<.34?Math.cos(19*shotTime)*Math.exp(-13*shotTime)*(1-smoothstep(shotTime,.2,.34)):0;
    const stow=.102*(1-extension);
    rails.position.z=stow+.09*recoil*extension;
    muzzle.z=-.52+stow;
    flash.position.copy(muzzle);
    flash.visible=shotTime<.12 && power>0;
    const flare=1-smoothstep(shotTime,.025,.12);
    flash.scale.setScalar(.52+.48*flare);
    flash.material.color.setRGB(8,5,14).multiplyScalar(flare*power);

    const hot=smoothstep(heat,0,.45)*power;
    vent(hot);
    heatLight.emissive.setRGB(8,.84,.025).multiplyScalar(hot);
    crystal.rotation.z=(crystal.rotation.z+dt*power*(1+12*charge**2))%tau;
    lit.color.setRGB(4,1.65,10).multiplyScalar(.01+power*(.08+.57*charge**2+1.6*pulse+flare));
    glass.emissive.setRGB(.42,.075,1.3).multiplyScalar(power*(charge+pulse));
    channel.material.color.setRGB(2,.78,6).multiplyScalar(.01+power*(.1+.48*charge+flare+pulse));

    for(let i=0;i<count;i++) {
      const z=-.268-(.244-stow)*i/(count-1);
      matrix.makeRotationZ(i*.42).setPosition(0,.082,z);
      rims.setMatrixAt(i,matrix);
      rings.setMatrixAt(i,matrix);
      const age=shotTime-.032*i;
      const wave=age<0?0:1-smoothstep(age,.022,.102);
      const level=smoothstep(charge*count-i,.66,1);
      const glow=.006+power*(.025+.68*level+pulse);
      light.setRGB(2*glow+10*wave,.56*glow+7*wave,6*glow+17*wave);
      rings.setColorAt(i,light);
    }
    rings.instanceMatrix.needsUpdate=rims.instanceMatrix.needsUpdate=true;
    rings.instanceColor.needsUpdate=true;
  }
  update(0,{draw:1});
  return {group,muzzle,grip,update};
}
