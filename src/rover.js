import { exhaust } from './exhaust.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const v=(...p)=>new THREE.Vector3(...p);


// Cross sections along the vehicle centreline. Chamfered chines let the
// cockpit, booms and tail taper independently, including swept tips.
function bodywork(rows) {
  const shape=[[-.69,1],[.69,1],[1,.42],[.94,-.44],[.56,-1],[-.56,-1],[-.94,-.44],[-1,.42]];
  const points=[],indices=[];
  for(const [z,y,w,h,x=0] of rows) {
    const start=points.length/3;
    for(const [a,b] of shape) points.push(x+a*w,y+b*h,z);
    if(start) for(let j=0;j<8;j++){
      const a=start+j,b=start+(j+1)%8;
      indices.push(a-8,a,b,b,b-8,a-8);
    }
  }
  const last=points.length/3-8;
  for(let i=1;i<7;i++) indices.push(0,i,i+1,last,last+i+1,last+i);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setIndex(indices);
  const flat=g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

export function makeRover() {
  const group=new THREE.Group(), batches=new Map(), jets=[], wake={ports:[]};
  group.visible=false;
  const finish=(color,metalness=.36,roughness=.38)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const shell=finish(0xe5e8e4), dark=finish(0x17212d), black=finish(0x0b1118,.16,.66);
  const alloy=finish(0x788897,.68), copper=finish(0xfc5919), gold=finish(0xcb915a,.6);
  const light=(r,g,b)=>new THREE.MeshBasicMaterial({color:new THREE.Color(r,g,b)});
  const cyan=light(.08,1.9,3.8), rear=light(3,.09,.014), running=light(2.4,2.7,3);
  const glass=finish(0x337597,.35,.15);
  Object.assign(glass,{transparent:true,opacity:.48,depthWrite:false,side:THREE.DoubleSide});
  function part(m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0,parent=group) {
    if(!batches.has(parent)) batches.set(parent,new Map());
    const batch=batches.get(parent);
    if(!batch.has(m)) batch.set(m,[]);
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    g.deleteAttribute('uv');
    batch.get(m).push(g.index?g.toNonIndexed():g);
  }
  const plate=(m,x,y,z,w,h,d,...rot)=>part(m,new RoundedBoxGeometry(w,h,d,1,.022),x,y,z,...rot);
  const loft=(m,...rows)=>part(m,bodywork(rows));
  const pipe=(m,r,...pts)=>part(m,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>v(...p))),pts.length*3,r,7,false));
  // Keel, battery tunnel, floating saddle and ribbed seat pad.
  loft(dark,[-1.88,.27,.12,.064],[-1.4,.26,.34,.21],[-.86,.24,.31,.32],
    [-.43,.2,.125,.23],[.1,.22,.155,.31],[.73,.28,.31,.245],[1.51,.32,.18,.114]);
  loft(black,[-.42,.509,.067,.028],[-.22,.517,.118,.053],[.17,.54,.149,.052],[.44,.63,.159,.05]);
  for(let k=0;k<8;k++) plate(dark,0,.574+k*.004,k*.055-.21,.19,.015,.025);
  loft(shell,[.18,.43,.142,.08],[.48,.5,.215,.144],[1.22,.433,.293,.123],[1.65,.397,.12,.07]);
  loft(copper,[.45,.616,.086,.04],[.62,.625,.135,.043],[1.47,.47,.074,.036]);
  plate(black,0,.388,1.641,.21,.115,.045);
  plate(rear,0,.407,1.67,.17,.028,.013);
  for(let i=0;i<8;i++) plate(dark,0,.608-i*.013,.81+i*.066,.20,.02,.036,.16);
  // Steering column, tinted flyscreen, instruments and headlamp.
  loft(shell,[-1.91,.307,.13,.063],[-1.32,.42,.297,.21],[-.86,.506,.207,.176],[-.65,.38,.11,.08]);
  loft(copper,[-1.934,.33,.06,.025],[-1.305,.618,.1,.036],[-.921,.657,.067,.032]);
  plate(dark,0,.266,-1.892,.237,.097,.038);
  plate(running,0,.276,-1.921,.187,.035,.01);
  loft(glass,[-1.324,.62,.235,.014],[-1.086,.837,.263,.018],[-.92,.935,.21,.012]);
  plate(black,0,.774,-.848,.335,.164,.062,-.48);
  for(let i=0;i<11;i++) plate(i<8?cyan:copper,(i-5)*.021,.76,-.798,.014,.025+.003*i,.006,-.48);
  plate(cyan,0,.818,-.826,.201,.007,.008,-.48);
  for(const s of [-1,1]) {
    const a=x=>s*x;
    pipe(alloy,.014,[a(.233),.61,-1.32],[a(.26),.835,-1.08],[a(.21),.937,-.92]);
    pipe(dark,.029,[0,.592,-.86],[a(.14),.713,-.76],[a(.255),.76,-.696],[a(.389),.762,-.65]);
    pipe(black,.039,[a(.214),.752,-.71],[a(.299),.76,-.68],[a(.367),.759,-.656]);
    pipe(copper,.013,[a(.18),.75,-.728],[a(.335),.774,-.793],[a(.389),.762,-.65]);
    // Load-bearing perimeter frame, heel guards and foot rests.
    pipe(alloy,.031,[a(.205),.51,-1.15],[a(.28),.25,-.81],[a(.315),.04,-.55],[a(.303),.04,.21],[a(.355),.348,.72]);
    pipe(copper,.021,[a(.114),.392,-.41],[a(.145),.228,-.17],[a(.164),.192,.24],[a(.271),.49,.62]);
    plate(dark,a(.243),.057,-.3,.235,.076,.57);
    for(let i=0;i<7;i++) plate(alloy,a(.248),.098,-.54+i*.08,.16,.009,.023);
    // Split nose blades and swept aft service nacelles.
    loft(shell,[-1.895,.22,.032,.038,a(.239)],[-1.42,.313,.165,.101,a(.408)],
      [-1.028,.324,.178,.14,a(.456)],[-.696,.2,.07,.092,a(.331)]);
    pipe(cyan,.011,[a(.26),.245,-1.84],[a(.52),.371,-1.414],[a(.592),.377,-1.05]);
    loft(shell,[.218,.278,.043,.043,a(.216)],[.596,.365,.197,.159,a(.38)],
      [1.223,.341,.195,.162,a(.51)],[1.598,.349,.124,.119,a(.505)]);
    loft(dark, [.42,.337,.037,.039,a(.413)],[.88,.345,.068,.098,a(.585)],[1.422,.34,.063,.071,a(.602)]);
    for(let i=0;i<6;i++) plate(alloy,a(.619+i*.006),.334,.858+i*.075,.027,.12,.02,-.26);
    plate(dark,a(.99),.39,-1.12,.41,.34,1.13);
    plate(alloy,a(.99),.39,-.548,.33,.275,.025);
    plate(black,a(.99),.39,-.528,.27,.216,.022);
    for(let i=0;i<4;i++)plate(i===3?rear:alloy,a(.99),.317+i*.048,-.51,.21,.019,.016);
    plate(copper,a(1.195),.42,-1.16,.024,.087,.76);
    plate(shell,a(.99),.57,-1.15,.36,.065,1.06);
    for(const z of [-1.56,-1.41,-1.26])
      plate(copper,a(.99),.608,z,.31,.014,.06);
    part(alloy,new THREE.TorusGeometry(.164,.032,8,24),a(.99),.4,-1.69);
    part(rear,new THREE.TorusGeometry(.13,.013,6,24),a(.99),.4,-1.713);
    // Recessed vector nozzles, heat shielding and ignition rings.
    for(let i=0;i<5;i++) part(i%2?alloy:dark,new THREE.CylinderGeometry(.116-i*.005,.122-i*.005,.038,16),a(.505),.345,1.58+i*.032,Math.PI/2);
    part(cyan,new THREE.TorusGeometry(.079,.008,6,24),a(.505),.345,1.731);
    jets.push(exhaust(group,v(a(.505),.345,1.734),v(s*.035,0,1),.072,wake));
    loft(copper,[.522,.441,.024,.021,a(.413)],[1.182,.516,.046,.039,a(.509)],[1.523,.66,.021,.022,a(.58)]);
    pipe(dark,.02,[a(.22),.466,.856],[a(.365),.573,1.15],[a(.388),.555,1.343],[a(.308),.451,1.46]);

    for(const end of [-1,1]) {
      const z=end*1.04, x=a(end>0?.926:.866);
      // Triangulated booms and exposed actuator rods.
      for(const k of [-1,1]) {
        pipe(dark,.051,[a(.232),.211,z+k*.39],[a(.602),.159,z+k*.226],[x,.104,z+k*.138]);
        pipe(alloy,.022,[a(.34),.141,z+k*.249],[a(.541),.205,z+k*.184],[x,.059,z+k*.14]);
      }
      pipe(gold,.016,[a(.341),.118,z],[a(.528),.04,z+.1],[x,.082,z+.076]);
      // Swept field rails. The ceramic shell floats over a laminated
      // magnetic core with exposed copper windings along the outer edges.
      const rail=(m,y,h,w,length)=>loft(m,
        [z-length,y+.065,.026,h*.32,x-a(.103)],
        [z-length*.33,y,w*.94,h,x],
        [z+length*.46,y,w,h,x+a(.034)],
        [z+length,y+.04,w*.44,h*.56,x+a(.105)]);
      rail(black,.053,.138,.235,.676);
      rail(cyan,-.03,.024,.241,.655);
      rail(alloy,.049,.043,.249,.63);
      rail(cyan,.097,.012,.242,.627);
      rail(shell,.174,.075,.235,.696);
      rail(dark,.242,.023,.09,.49);
      rail(copper,.261,.013,.046,.446);
      for(let j=0;j<10;j++) {
        const d=j*.054-.23;
        plate(gold,x+a(.246+d*.077),.05,z+d,.027,.063,.021,0,s*.08);
      }
      plate(end>0?rear:running,x+a(.11),.19,z+.688,.135,.026,.016);
      part(dark,new THREE.CylinderGeometry(.105,.118,.074,16),x,-.099,z);
      part(cyan,new THREE.TorusGeometry(.084,.009,6,20),x,-.137,z,Math.PI/2);
      jets.push(exhaust(group,v(x,-.14,z),v(0,-1,0),.099,wake));
    }
  }
  for(const [parent,materials] of batches) for(const [mat,parts] of materials) {
    const mesh=new THREE.Mesh(mergeGeometries(parts),mat);
    if(mat.isMeshStandardMaterial && !mat.transparent) mesh.layers.enable(1);
    parent.add(mesh);
  }
  batches.clear();
  const wash=new THREE.PointLight(0x42caff,6,3);
  wash.position.y=-.22;group.add(wash);
  let t=0;
  group.drive=(dt,speed,auto,burst,pressure,airDrive=0,parked=false)=>{
    t+=dt;
    const power=Math.max(airDrive,Math.min(1,speed/40));
    jets.forEach((fire,i)=>fire(i%3===0 ? (parked?0:1.6+29*power) : 35*Math.min(1,burst*8),t,dt));
    wash.intensity=3+power*2+pressure*2+burst*45;
    rear.color.setRGB(auto?1:3,auto?.46:.09,.014);
  };
  return group;
}

// Great-circle steering keeps the return route on the surface, even on tiny moons.
export function homeCourse(walk,ship,body) {
  const up=walk.pos.clone().sub(body.pos).normalize();
  const target=ship.pos.clone().sub(body.pos).normalize();
  const distance=up.angleTo(target)*body.R;
  const direction=target.addScaledVector(up,-target.dot(up));
  if(direction.lengthSq()<1e-14) direction.copy(walk.fwd);
  return {distance,direction:direction.normalize()};
}
