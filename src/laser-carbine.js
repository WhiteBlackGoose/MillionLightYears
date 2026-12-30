import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { weaponBatch, coolingVanes } from './pulse-rifle.js';

const {smoothstep}=THREE.MathUtils, tau=2*Math.PI;
const black=0x101521, carbon=0x283440, steel=0x546374, silver=0xabbccb;
const ivory=0xe6e9e6, vermilion=0xe84114, brass=0xe0a44c, sides=[-1,1];

export function makeLaser() {
  const group=new THREE.Group();
  group.name='laser';
  const axis=65, muzzle=new THREE.Vector3(0,.065,-.316), grip=new THREE.Vector3(-.054,-.031,-.018);
  const metal=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.59,roughness:.31});
  const ceramic=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.2,roughness:.3});
  const ruby=new THREE.MeshBasicMaterial({vertexColors:true});
  const frame=weaponBatch(), shell=weaponBatch(), light=weaponBatch();

  // Single raked handle. The finger bow continues into the rear drum lug.
  frame.plate(black,0,42,[[-26,40],[-8,-67],[28,-71],[41,-65],[18,48]],4);
  frame.plate(carbon,0,20,[[-9,-33],[-48,-29],[-69,-21],[-108,23],[-99,41],
    [-83,37],[-79,9],[-58,-13],[-12,-22]],2);
  shell.plate(vermilion,0,11,[[-51,38],[-43,11],[-54,-5],[-45,-2],[-34,10],[-36,39]]);
  shell.block(vermilion,0,-74,15,51,19,57,5,-.13);
  frame.block(black,0,-82,15,42,8,47,3,-.13);
  for(const s of sides) {
    frame.plate(carbon,s*21,5,[[-15,21],[-1,-58],[24,-60],[28,-49],[9,17]],1.5);
    for(let i=0;i<7;i++) {
      const z=1+2*i,y=6-9*i;
      frame.plate(steel,s*23,4,[[z-10,y+3],[z+9,y-4],[z+9,y],[z-10,y+7]],.8);
    }
    frame.pin(s*24,-54,9,3);
    shell.plate(ivory,s*10,5,[[-61,-20],[-90,11],[-87,19],[-58,-16]],1);
  }

  // The tube is the spine. Only the end yokes cross over its crown.
  frame.plate(black,0,56,[[56,70],[36,33],[-36,23],[-114,33],[-210,31],
    [-223,70],[-188,79],[28,77]],4);
  shell.plate(ivory,0,64,[[58,70],[39,37],[-8,26],[-47,35],[-41,58],
    [-19,76],[15,82],[34,112],[48,108]],3);
  const tubeY=101;
  frame.turn(carbon,tubeY,[[11,11],[11,20],[14,23],[29,23],[44,19],[58,13],[60,8],[60,0]]);
  frame.ring(brass,tubeY,10,21,13,6);
  frame.ring(black,tubeY,4,20,12,8);
  frame.ring(steel,tubeY,-185,23,11,18,2);
  frame.ring(brass,tubeY,-175,20,13,6);
  shell.ring(vermilion,tubeY,-197,24,12,10,2);
  frame.turn(carbon,tubeY,[[-221,0],[-219,12],[-209,20],[-201,22],[-201,9]]);
  const sleeve=weaponBatch();
  sleeve.turn(null,tubeY,[[-180,17],[6,17]],56);
  sleeve.mount(group,'tube',new THREE.MeshStandardMaterial({
    transparent:true,opacity:.23,depthWrite:false,color:0xff9fc2,metalness:.18,roughness:.11
  }));
  light.turn(0xff9acc,tubeY,[[-195,9],[24,9]],32);
  for(const s of sides) {
    light.block(0xff3477,s*8,tubeY,-87,4,4,180,1.5);
    frame.block(steel,s*13,89,-85,4,5,183,1.8);
    frame.block(silver,s*10,115,-85,2,2,182,.8);
  }
  for(const z of [-38,-134]) {
    frame.ring(steel,tubeY,z,19.5,16,5,1);
    frame.block(carbon,0,80,z,20,16,9,3);
  }
  // Concentric pilot lamp faces the player at the rear end of the rod.
  frame.ring(brass,tubeY,59,12,6,6);
  light.turn(0xff94bf,tubeY,[[58,7],[62,7],[64,5],[64,0]],32);
  frame.block(carbon,0,72,57,51,13,10,3,-.17);
  for(let i=-2;i<=2;i++) light.block(0xff457e,i*8,72,62,4,6,3,1,-.17);
  for(let i=0;i<12;i++) frame.add(steel,new RoundedBoxGeometry(3,3,11,1,1)
    .rotateX(.3).translate(0,18,48).rotateZ(i*tau/12),0,tubeY);
  for(const s of sides) {
    frame.plate(carbon,s*32,5,[[43,70],[32,50],[8,43],[-17,50],[-6,63],[22,68]],1);
    frame.pin(s*35,57,21,5);
    frame.pin(s*32,76,41,3);
    light.block(0xff4983,s*35,55,-1,3,4,15,1);
    shell.plate(vermilion,s*32,4,[[2,34],[-6,32],[-30,67],[-23,71]],1);
  }

  // Transverse cell with recessed hubs, radial locking teeth and a light
  // well visible on both sides. Profiles run along the spindle (local X).
  const drumZ=-151, drumY=-2;
  function disc(batch,c,x,r,d) {
    batch.add(c,new THREE.CylinderGeometry(r,r,d,56).rotateZ(Math.PI/2),x,drumY,drumZ);
  }
  disc(frame,black,0,53,71);
  for(const s of sides) {
    disc(shell,vermilion,s*32,54,10);
    disc(frame,steel,s*37,49,6);
    disc(shell,ivory,s*40,46,6);
    disc(frame,carbon,s*43,35,5);
    disc(light,0xff558d,s*45,28,4);
    disc(frame,black,s*47,23,5);
    disc(frame,brass,s*49,15,4);
    disc(frame,carbon,s*51,11,4);
    for(let i=0;i<10;i++) {
      const a=i*tau/10;
      frame.add(steel,new RoundedBoxGeometry(5,12,6,1,1.5)
        .translate(0,30,0).rotateX(a),s*46,drumY,drumZ);
      if(i%2===0) frame.pin(s*43,drumY+40*Math.cos(a),drumZ+40*Math.sin(a),3);
    }
    shell.block(vermilion,s*53,drumY,drumZ,4,5,17,1.5,-.67);
  }

  // Slotted radiator faces. Each bank opens towards the grip, exposing
  // the incandescent vanes under the dark outer shutters.
  const sink=weaponBatch();
  const heatLight=new THREE.MeshStandardMaterial({color:0x951a14,metalness:.36,roughness:.36});
  for(const s of sides) {
    frame.block(carbon,s*29,60,-104,12,48,151,5);
    frame.block(brass,s*33,82,-104,6,4,131,1.5);
    for(let i=0;i<6;i++) sink.block(null,s*35,62,-163+22*i,6,33,18,2.4);
  }
  sink.mount(group,'radiator',heatLight);
  const vent=coolingVanes(group,41,62,-172,6,22,18,32);

  // Swept planform, thin in elevation. The broad cheeks house the
  // deflectors either side of the circular aperture.
  function wing(batch,c,y,depth,points,b) {
    const shape=new THREE.Shape(points.map(([x,z])=>new THREE.Vector2(x,z)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:depth-2*b,bevelSize:b,bevelThickness:b,bevelSegments:1});
    batch.add(c,g.rotateX(Math.PI/2),0,y+depth/2-b);
  }
  wing(frame,black,axis,35,[[-28,-161],[-71,-208],[-67,-244],[-42,-252],
    [42,-252],[67,-244],[71,-208],[28,-161]],4);
  for(const s of sides) {
    const outline=[[28,-171],[70,-208],[71,-237],[53,-247],[36,-239],[24,-201]];
    for(const dir of sides) wing(shell,ivory,axis+dir*16,15,outline.map(([x,z])=>[s*x,z]),3);
    wing(shell,vermilion,axis,14,[[s*62,-202],[s*74,-216],[s*72,-237],[s*64,-239]],2);
    frame.block(carbon,s*51,axis,-245,33,22,13,3);
    light.block(0xff3874,s*52,axis,-252,22,5,4,1.5);
    frame.block(brass,s*57,88,-222,6,4,31,1.5);
    frame.block(steel,s*57,41,-222,12,5,23,1.5);
    frame.add(steel,new THREE.CylinderGeometry(5,6,4,24),s*44,89,-213);
    frame.add(black,new THREE.CylinderGeometry(3,3,3,6),s*44,91,-213);
  }
  frame.turn(carbon,axis,[[-264,19],[-264,31],[-256,38],[-211,38],[-184,28],[-184,0]]);
  frame.ring(brass,axis,-247,40,34,8);
  frame.ring(black,axis,-259,39,19,13,2);
  light.ring(0xff72aa,axis,-266,28,20,6);
  frame.ring(steel,axis,-269,23,18,6);
  frame.lens(axis,-269,19,-1,0x640936,0xff689e);
  light.turn(0xffcee2,axis,[[-276,0],[-275,6],[-272,8]],32);
  shell.mount(group,'shell',ceramic);
  frame.mount(group,'frame',metal);
  light.mount(group,'rod',ruby);

  // Three ceramic tines on a common rotor. Their roots stay buried in
  // the annular bearing as their tips fan out around the beam axis.
  const tine=weaponBatch(), trace=weaponBatch();
  tine.plate(steel,0,22,[[0,-6],[-44,-4],[-57,1],[-45,6],[-6,8],[2,4]],2);
  tine.plate(ivory,0,25,[[-6,4],[-26,5],[-53,2],[-40,11],[-11,13]],2);
  tine.block(vermilion,0,10,-17,27,6,7,1.5);
  tine.block(brass,0,7,-37,26,4,5,1);
  trace.block(0xff78ba,0,-5,-26,15,5,39,1.5);
  trace.block(0xffbfd6,0,0,-53,18,5,9,1.5);
  trace.block(0xff327b,0,12,-32,10,4,19,1.5,-.07);
  const prongs=tine.mount(group,'prongs',ceramic,3);
  const edges=trace.mount(group,'emitters',ruby,3);
  prongs.position.set(0,.065,-.257);
  edges.position.copy(prongs.position);
  prongs.boundingSphere=edges.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,-.028),.078);
  const spin=new THREE.Matrix4(), hinge=new THREE.Matrix4();
  let angle=0, spread=0, lastHeat=0;

  function update(dt,{draw=1,kick=0,heat=0,charge=1,beam}) {
    const power=smoothstep(draw,.12,.87);
    const firing=beam??(heat>lastHeat);
    lastHeat=heat;
    const active=firing?power:0;
    spread+=(active-spread)*(1-Math.exp(-dt*(firing?29:15)));
    angle=(angle+dt*active*5.4)%tau;
    if(!draw) spread=angle=0;
    const open=spread*power;
    hinge.makeRotationX(open*.31).setPosition(0,.029,0);
    for(let i=0;i<3;i++) {
      spin.makeRotationZ(angle+i*tau/3).multiply(hinge);
      prongs.setMatrixAt(i,spin);
      edges.setMatrixAt(i,spin);
    }
    prongs.instanceMatrix.needsUpdate=edges.instanceMatrix.needsUpdate=true;
    const hot=smoothstep(heat,0,1)*power;
    vent(hot);
    heatLight.emissive.setRGB(.38+5*hot,.012+.74*hot*hot,.008).multiplyScalar(power);
    ruby.color.setRGB(9,.83,3.8).multiplyScalar(.006+power*(.045+.08*charge+.24*kick)+active*1.55);
  }
  update(0,{draw:0});
  return {group,muzzle,grip,update};
}
