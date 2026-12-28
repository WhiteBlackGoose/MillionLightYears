import {SwimCycle} from './swimming.js';
import {outfit} from './outfits.js';
import { exhaust, makeWake } from './exhaust.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);

// Tailored horizontal sections, in metres. The optional offsets follow the
// centre of the limb. Partial arcs form overlapping plates over the fabric.
function pattern(rows, start, end, pleat) {
  const pos=[], index=[], n=24;
  for (let k=0;k<rows.length;k++) {
    const [y,w,d,z=0,x=0] = rows[k];
    for(let i=0;i<=n;i++) {
      const t=start+(end-start)*i/n;
      const fold=pleat*Math.sin(2*t+k*.65);
      pos.push(x+w*Math.sin(t),y+fold,z+d*Math.cos(t));
      const j=pos.length/3-1;
      if(k && i) index.push(j-n-2,j-n-1,j,j-n-2,j,j-1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function insignia() {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=256;
  const c=canvas.getContext('2d');
  c.fillStyle='#192837'; c.textAlign='center';
  c.font='900 148px sans-serif'; c.fillText('E V A',256,140);
  c.font='bold 45px sans-serif'; c.fillText('1 . 0 0 0 . 0 0 0  L Y',256,207);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,alphaTest:.4});
}

// Sample in joint space so the grain follows each rigid part when it moves.
function finish(material,cloth) {
  material.customProgramCacheKey=()=>cloth?'weave':'ceramic';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vPanel;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvPanel=position;');
    shader.fragmentShader=`varying vec3 vPanel;
      float grain(vec3 p){
        p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float grit=grain(floor(vPanel*620.));
      float fine=1.-smoothstep(.001,.006,length(fwidth(vPanel)));
      float fleck=grain(floor(vPanel*180.));
      ${cloth ? `
        float weave=sin(dot(vPanel,vec3(1250.,1200.,900.)))*sin(dot(vPanel,vec3(-1100.,1300.,-840.)));
        diffuseColor.rgb*=.87+.22*grit+.29*weave*fine;` : `
        diffuseColor.rgb*=.935+.075*grit+.04*fleck;
        diffuseColor.rgb*=1.-.32*step(.977,fleck)*step(.42,grit);`}
    `);
  };
}

export function makeAstronaut() {
  const group=new THREE.Group(), batches=new Map();
  const paint=(color,metalness=.15,roughness=.38)=>new THREE.MeshStandardMaterial({
    color,metalness,roughness,side:THREE.DoubleSide
  });
  const shell=paint(0xe3e6e5), trim=paint(0x83949e,.44), orange=paint(0xf45612,.23,.32);
  const fabric=paint(0x353c42,.04,.86), rubber=paint(0x101821,.15,.63), metal=paint(0x43525c,.68,.26);
  const glass=paint(0x102335,.71,.095), gold=paint(0xb87e3a,.63,.24);
  // Lamp lenses and light strips, unlit: dark tinted glass that only reflects.
  const blue=new THREE.MeshStandardMaterial({color:new THREE.Color(.02,.05,.07),roughness:.28,metalness:.35,side:THREE.DoubleSide});
  finish(fabric,true);
  for (const mat of [shell,trim,orange]) finish(mat,false);
  const helmetPaint=new Map([
    [shell,paint(0xffffff,.26,.28)],[trim,paint(0x9caab5,.48,.3)],[gold,paint(0xffffff,.54,.27)],
    [blue,blue.clone()]
  ]);
  const label=insignia();
  function joint(parent,x,y,z) {
    const node=new THREE.Group();
    node.position.set(x,y,z); parent.add(node);
    return node;
  }
  // Bake rigid details together once per joint and finish.
  function add(p,m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    if(p===head || p.parent===head)m=helmetPaint.get(m)??m;
    if(!batches.has(p)) batches.set(p,new Map());
    const batch=batches.get(p);
    if(!batch.has(m)) batch.set(m,[]);
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    if(m!==label) g.deleteAttribute('uv');
    batch.get(m).push(g.index?g.toNonIndexed():g);
  }
  const box=(p,m,x,y,z,w,h,d,r=.009,angle=0)=>
    add(p,m,new RoundedBoxGeometry(w,h,d,1,r),x,y,z,0,0,angle);
  const oval=(p,m,x,y,z,w,h,d)=>add(p,m,new THREE.SphereGeometry(1,24,16).scale(w,h,d),x,y,z);
  const wrap=(p,m,rows,mid=0,arc=Math.PI,fold=0)=>add(p,m,pattern(rows,mid-arc,mid+arc,fold));
  const line=(p,m,r,...points)=>add(p,m,new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points.map(a=>V(...a))),points.length*3,r,7,false));
  const band=(p,m,y,w,d,h,z=0)=>wrap(p,m,[[y-h/2,w,d,z],[y+h/2,w,d,z]]);
  const drum=(p,m,x,y,z,top,bottom,h,side=false)=>
    add(p,m,new THREE.CylinderGeometry(top,bottom,h,24),x,y,z,0,0,side?Math.PI/2:0);

  group.scale.set(.92,1,.95);
  const hips=joint(group,0,.938,0), chest=joint(hips,0,.056,0), head=joint(chest,0,.531,-.022);
  oval(hips,fabric,0,.014,.014,.187,.109,.123);
  for(const s of [-1,1]) {
    oval(hips,fabric,s*.085,-.013,.064,.107,.101,.082);
    line(hips,rubber,.012,[s*.016,-.069,.133],[s*.105,-.051,.15],[s*.177,.01,.101]);
  }
  wrap(chest,fabric,[[-.072,.19,.133],[.02,.191,.132],[.10,.161,.112],
    [.19,.177,.125],[.32,.224,.15,-.013],[.407,.238,.135],[.48,.168,.113],[.51,.1,.095]]);
  for(let i=0;i<5;i++) {
    const w=.163+Math.abs(i-2)*.008;
    band(chest,i===0?metal:trim,.05+i*.033,w,.125+i*.002,.024);
  }
  band(chest,rubber,.015,.202,.143,.078);
  band(chest,metal,.015,.204,.145,.032);
  box(chest,metal,0,.015,-.154,.095,.07,.029);
  box(chest,orange,0,.015,-.17,.071,.034,.008);
  wrap(chest,shell,[[.184,.175,.125],[.217,.201,.148],[.33,.236,.163,-.01],
    [.413,.24,.15],[.478,.18,.12],[.50,.126,.112]]);
  wrap(chest,orange,[[.348,.241,.172,-.008],[.419,.242,.155],[.465,.195,.135]],Math.PI,1.46);
  box(chest,rubber,0,.306,-.179,.167,.089,.024);
  box(chest,trim,0,.31,-.195,.145,.066,.015);
  box(chest,blue,0,.322,-.204,.11,.006,.003);
  for(const [y,r,m] of [[.487,.146,rubber],[.503,.15,metal],[.519,.145,shell],[.534,.134,rubber]])
    drum(chest,m,0,y,-.015,r,r,.016);

  // Offset, wraparound face shield with an inset seal and brow rail.
  head.scale.set(.87,.916,.935);
  oval(head,rubber,0,.124,-.012,.145,.163,.161);
  oval(head,shell,0,.142,.004,.15,.163,.16);
  oval(head,glass,0,.12,-.056,.148,.135,.158);
  wrap(head,shell,[[.015,.084,.085],[.052,.137,.141],[.14,.156,.17],
    [.212,.14,.155],[.274,.095,.105],[.301,.04,.05]],0,1.46);
  wrap(head,metal,[[.051,.139,.144],[.077,.15,.158],[.114,.157,.171]],0,.40);
  // Recessed rear seal and offset communications module.
  wrap(head,rubber,[[.064,.148,.156],[.096,.158,.171],[.133,.161,.175]],0,1.15);
  wrap(head,trim,[[.084,.156,.168],[.108,.158,.176]],0,.68);
  box(head,metal,-.114,.159,.119,.047,.046,.054,.008);
  box(head,blue,-.114,.157,.147,.024,.004,.003);
  line(head,gold,.005,[-.144,.156,-.087],[-.11,.195,-.141],[0,.211,-.171],[.11,.195,-.141],[.144,.156,-.087]);
  line(head,rubber,.009,[-.121,.064,.092],[0,.039,.127],[.121,.064,.092]);
  line(head,blue,.002,[-.082,.054,.126],[0,.045,.138],[.082,.054,.126]);

  // Tapered rear-entry chassis. The spine sits between two angled
  // shoulder fairings with an exposed lower manifold.
  wrap(chest,rubber,[[.045,.102,.069,.17],[.2,.176,.105,.18],[.404,.184,.094,.174],[.501,.106,.064,.148]]);
  box(chest,metal,0,.29,.232,.194,.385,.098,.036);
  box(chest,rubber,0,.304,.274,.14,.338,.046,.017);
  box(chest,trim,0,.444,.292,.112,.055,.022);
  for(let i=0;i<11;i++) box(chest,metal,0,.238+i*.014,.297,.102,.006,.013,.002);
  box(chest,blue,0,.397,.302,.073,.004,.004);
  for(const s of [-1,1]) {
    const panel=joint(chest,s*.098,.34,.247);
    panel.rotation.z=-s*.18;
    box(panel,shell,0,0,0,.087,.326,.098,.024);
    box(panel,orange,0,.074,.049,.083,.101,.01,.004);
    box(panel,rubber,0,-.071,.05,.024,.115,.008);
    box(panel,blue,0,-.046,.055,.005,.062,.003);
    for(const y of [-.133,.135]) drum(panel,metal,0,y,.048,.009,.009,.008);
    line(chest,metal,.012,[s*.144,.419,.233],[s*.166,.284,.221],[s*.115,.115,.251],[s*.035,.085,.24]);
    line(chest,rubber,.015,[s*.139,.233,.236],[s*.12,.147,.285],[s*.084,.09,.252]);
    line(head,metal,.003,[s*.138,.167,.077],[s*.097,.205,.126],[s*.026,.203,.151]);
  }
  add(chest,label,new THREE.PlaneGeometry(.087,.043),0,.446,.304);
  box(chest,metal,0,.158,.295,.118,.053,.024);
  box(chest,rubber,0,.158,.308,.085,.031,.004);
  for(let j=0;j<3;j++) box(chest,j===0?blue:trim,.024-j*.025,.158,.312,.014,.005,.004);

  const outlets=[], wake=makeWake();
  function port(parent,at,axis,r,component,sign) {
    const socket=joint(parent,...at);
    socket.quaternion.setFromUnitVectors(V(0,1,0),V(...axis).normalize());
    drum(socket,metal,0,0,0,r*1.14,r*.82,r);
    drum(socket,rubber,0,r*.5,0,r,r,r*.13);
    drum(socket,trim,0,r*.62,0,r*.85,r*.86,r*.12);
    drum(socket,rubber,0,r*.71,0,r*.73,r*.73,r*.08);
    const fire=exhaust(socket,V(0,r*.77,0),V(0,1,0),r*.78,wake);
    outlets.push((v,t,dt)=>fire(sign*v[component],t,dt));
  }
  const limbs=[];
  for(const s of [-1,1]) {
    const lateral=s*Math.PI/2;
    drum(head,rubber,s*.148,.118,.007,.063,.063,.025,true);
    drum(head,metal,s*.164,.118,.007,.054,.054,.014,true);
    drum(head,rubber,s*.173,.118,.007,.034,.034,.008,true);
    drum(head,metal,s*.178,.118,.007,.022,.022,.006,true);
    line(head,trim,.008,[s*.157,.108,.038],[s*.121,.131,.107],[s*.054,.14,.16]);
    line(head,metal,.009,[s*.152,.092,-.014],[s*.109,.029,-.138],[s*.044,.021,-.177]);
    line(chest,rubber,.022,[s*.14,.38,.16],[s*.183,.456,.064],[s*.151,.456,-.066],[s*.117,.364,-.15]);
    line(chest,orange,.013,[s*.14,.386,.168],[s*.183,.474,.064],[s*.151,.47,-.073],[s*.117,.372,-.162]);
    box(hips,rubber,s*.125,.039,.127,.097,.083,.061,.012);
    box(hips,trim,s*.125,.05,.16,.085,.039,.01,.004);
    box(hips,metal,s*.125,.033,.168,.03,.044,.009);
    box(hips,metal,s*.186,.05,.024,.062,.105,.15,.017);
    box(hips,shell,s*.2,.056,.042,.044,.087,.112,.014);
    line(chest,rubber,.016,[s*.117,.114,.232],[s*.149,.035,.175],[s*.177,.05,.089],[s*.185,.149,.046]);
    line(chest,gold,.007,[s*.113,.122,.247],[s*.14,.048,.212],[s*.183,.081,.132]);

    const pod=joint(chest,s*.154,.19,.207);
    pod.rotation.z=-s*.09;
    wrap(pod,metal,[[-.081,.058,.056],[-.046,.073,.072],[.074,.06,.061],[.18,.041,.045]]);
    wrap(pod,trim,[[-.028,.076,.073],[.057,.069,.069],[.151,.053,.055]],s*1.3,1.56);
    for(let i=0;i<4;i++) band(pod,rubber,-.042-i*.01,.074-i*.003,.073-i*.003,.006);
    port(pod,[0,-.099,.012],[s*.15,-1,.12],.059,'y',1);
    port(chest,[s*.164,.459,.203],[s*.32,1,.1],.039,'y',-1);
    port(pod,[s*.067,.01,.036],[s,0,.19],.041,'x',-s);
    port(pod,[0,-.016,.082],[s*.05,0,1],.038,'z',-1);
    port(chest,[s*.148,.362,-.155],[s*.18,0,-1],.03,'z',1);
    const arm=joint(chest,s*.221,.408,0);
    arm.scale.set(.94,1,.95);
    oval(arm,fabric,0,-.111,0,.085,.196,.091);
    wrap(arm,shell,[[-.129,.085,.106],[-.082,.102,.115],[-.008,.102,.11],
      [.046,.082,.084],[.074,.039,.053],[.081,.002,.006]],lateral,2.13);
    wrap(arm,s===1?orange:shell,[[-.122,.092,.11],[-.078,.107,.119],[.006,.106,.112],[.042,.088,.09]],lateral,1.67);
    line(arm,blue,.004,[s*.054,-.082,.101],[s*.083,-.056,.073],[s*.098,-.011,.052]);
    for(let i=0;i<5;i++){
      const y=-.214+i*.016;
      wrap(arm,fabric,[[y,.083,.093],[y+.008,.088,.098],[y+.019,.083,.092]],0,Math.PI,.009);
    }
    band(arm,rubber,-.219,.08,.085,.019);
    for(let j=0;j<5;j++) {
      const y=-.242-j*.015;
      wrap(arm,fabric,[[y-.011,.072,.077],[y-.004,.08,.084],[y+.004,.07,.074]],0,Math.PI,.007);
    }
    band(arm,rubber,-.137,.091,.099,.009);
    line(arm,metal,.004,[s*.025,-.104,.108],[s*.018,-.042,.114],[s*.01,.03,.099]);
    for(const j of [0,1,2]) band(arm,metal,-.153-j*.012,.087,.094,.004);
    const elbow=joint(arm,0,-.318,0);
    oval(elbow,rubber,0,0,0,.071,.078,.073);
    oval(elbow,metal,0,-.012,.054,.058,.063,.038);
    wrap(elbow,fabric,[[-.316,.047,.048],[-.22,.058,.064],[-.095,.079,.081],[0,.064,.063]]);
    wrap(elbow,shell,[[-.255,.06,.062],[-.135,.083,.086],[-.064,.08,.083],[-.037,.067,.067]],lateral,2.04);
    band(elbow,metal,-.227,.067,.069,.043);
    band(elbow,metal,-.27,.062,.062,.024);
    band(elbow,trim,-.286,.059,.059,.006);
    line(elbow,metal,.005,[s*.014,-.204,.072],[s*.022,-.145,.086],[s*.017,-.08,.085]);
    band(elbow,rubber,-.254,.064,.069,.009);
    band(elbow,trim,-.299,.054,.056,.014);
    oval(elbow,fabric,0,-.348,0,.049,.078,.062);
    oval(elbow,trim,s*.032,-.343,.006,.023,.052,.054);
    for(let i=0;i<4;i++) {
      const z=(i-1.5)*.026, y=-.443+.006*Math.abs(i-1);
      line(elbow,rubber,.013,[s*.015,-.366,z],[s*.018,-.409,z],[-s*.004,y,z],[-s*.023,y+.006,z]);
    }
    line(elbow,fabric,.021,[-s*.014,-.334,-.034],[-s*.046,-.37,-.061],[-s*.054,-.394,-.044]);

    const thigh=joint(hips,s*.099,0,0);
    wrap(thigh,fabric,[[ -.468,.075,.08],[-.34,.086,.092],[-.22,.103,.119],
      [-.127,.106,.133],[0,.099,.129],[.049,.083,.101]],0,Math.PI,.009);
    wrap(thigh,shell,[[-.332,.092,.098],[-.288,.097,.113],[-.168,.112,.135],
      [-.104,.112,.135],[-.077,.107,.121]],lateral,1.47);
    wrap(thigh,trim,[[-.285,.099,.119],[-.14,.116,.14],[-.108,.115,.139]],lateral,.49);
    line(thigh,metal,.009,[s*.057,-.114,.119],[s*.071,-.208,.103],[s*.057,-.31,.085]);
    line(thigh,trim,.003,[s*.057,-.119,.126],[s*.071,-.208,.11],[s*.057,-.295,.096]);
    for(let i=0;i<5;i++) {
      const y=-.356-i*.014;
      wrap(thigh,fabric,[[y-.011,.081,.085],[y-.004,.091,.098],[y+.004,.083,.086]],0,Math.PI,.008);
    }
    for(const [y,w,d] of [[-.102,.109,.136],[-.317,.097,.109]]) {
      band(thigh,rubber,y,w,d,.021);
      band(thigh,metal,y,w+.001,d+.001,.005);
    }
    // Soft utility pockets wrap around the outer thigh.
    for(let i=0;i<7;i++) {
      const y=-.30+i*.03;
      const r=.092+.014*Math.sin(i*.38);
      wrap(thigh,fabric,[[y,r,.111],[y+.021,r+.005,.123],[y+.036,r,.114]],0,.73,.011);
    }
    box(thigh,metal,s*.098,-.203,.025,.052,.145,.116,.016);
    box(thigh,trim,s*.123,-.193,.023,.02,.098,.092);
    box(thigh,rubber,s*.108,-.199,.084,.023,.068,.007);
    box(thigh,orange,s*.109,-.198,.09,.015,.029,.006);
    const knee=joint(thigh,0,-.441,0);
    oval(knee,fabric,0,0,0,.085,.097,.09);
    wrap(knee,trim,[[-.093,.062,.081,-.03],[-.046,.089,.092,-.041],
      [.025,.094,.089,-.046],[.083,.062,.064,-.04]],Math.PI,1.16);
    line(knee,metal,.005,[-.061,-.023,-.113],[0,-.031,-.135],[.061,-.023,-.113]);
    drum(knee,metal,s*.078,0,0,.046,.046,.019,true);
    wrap(knee,rubber,[[-.39,.068,.071],[-.235,.073,.082,.021],[-.118,.091,.102,.018],[0,.076,.079]]);
    wrap(knee,shell,[[-.324,.071,.082,.008],[-.26,.084,.093,.017],
      [-.132,.098,.106,.018],[-.078,.092,.095,.018],[-.039,.077,.081]],Math.PI,2.38);
    wrap(knee,fabric,[[-.26,.085,.098,.017],[-.13,.101,.109,.018],[-.08,.094,.1,.018]],0,.85);
    line(knee,metal,.005,[0,-.093,.126],[0,-.166,.126],[0,-.256,.112]);
    line(knee,rubber,.003,[0,-.093,.134],[0,-.166,.134],[0,-.256,.12]);
    for(const [y,w,d,z] of [[-.092,.098,.105,.018],[-.272,.084,.094,.016]]) {
      band(knee,metal,y,w,d,.012,z);
      band(knee,rubber,y-.011,w,d,.006,z);
    }
    for(const k of [-1,1]) {
      line(knee,trim,.006,[k*.062,-.105,.102],[k*.058,-.213,.099],[k*.045,-.311,.079]);
      oval(knee,metal,k*.048,-.149,.116,.006,.006,.005);
    }
    for(let j=0;j<3;j++) band(knee,fabric,-.327-j*.016,.078,.086,.011);
    const foot=joint(knee,0,-.392,0);
    box(foot,rubber,0,-.075,-.056,.174,.059,.318,.023);
    box(foot,fabric,0,-.033,-.061,.17,.1,.30,.043);
    oval(foot,metal,0,-.026,-.14,.086,.051,.081);
    box(foot,trim,0,-.006,.047,.169,.114,.115,.029);
    for(let i=0;i<3;i++) box(foot,rubber,0,.009-i*.013,-.092-i*.016,.115,.008,.015,.003);
    box(foot,metal,0,-.004,.101,.106,.032,.01);
    band(foot,metal,.021,.086,.092,.04);
    box(foot,metal,0,-.055,-.055,.176,.013,.314,.005);
    for(let j=-2;j<=2;j++) box(foot,fabric,j*.028,-.087,.103,.013,.025,.008);
    box(foot,rubber,0,-.018,.107,.09,.008,.004);
    limbs.push({s,arm,elbow,thigh,knee,foot});
  }
  // Distinct rigid fittings follow their own joints. Hidden sets are skipped
  // by the renderer and changing equipment never rebuilds the flight rig.
  const fittings=[];
  function fitting(parent,id){
    const mount=joint(parent,0,0,0);
    fittings.push({id,mount});
    return mount;
  }
  const rescue=fitting(chest,'flare'), dive=fitting(chest,'pelagic');
  const solar=fitting(chest,'eclipse'), field=fitting(chest,'lichen'), medic=fitting(chest,'pulse');
  const lamp=fitting(head,'beacon'), deep=fitting(head,'nautilus');
  const sun=fitting(head,'umbra'), scout=fitting(head,'scout'), halo=fitting(head,'halo');
  for(const {s,arm,thigh,knee,elbow} of limbs){
    const side=s*Math.PI/2;
    // Rescue harness, high visibility bands and two reserve cylinders.
    line(rescue,rubber,.033,[s*.058,.135,-.128],[s*.159,.37,-.163],[s*.165,.474,-.04],[s*.163,.426,.146]);
    line(rescue,orange,.018,[s*.058,.135,-.16],[s*.159,.37,-.195],[s*.165,.503,-.04],[s*.163,.448,.17]);
    box(rescue,metal,s*.118,.26,-.182,.072,.062,.047,.01,-s*.38);
    drum(rescue,shell,s*.174,.323,.253,.057,.061,.215);
    oval(rescue,trim,s*.174,.43,.253,.057,.046,.057);
    const sleeve=fitting(arm,'flare');
    for(const y of [-.03,-.078])band(sleeve,orange,y,.112,.127,.025);
    band(fitting(knee,'flare'),trim,-.22,.1,.111,.042,.016);
    // Reinforced diving yoke with braided return hoses and ribbed greaves.
    line(dive,rubber,.028,[s*.072,.26,-.183],[s*.187,.129,-.099],[s*.203,.172,.082],[s*.191,.32,.184]);
    line(dive,trim,.012,[s*.072,.26,-.207],[s*.194,.114,-.106],[s*.222,.172,.082],[s*.215,.32,.184]);
    box(dive,trim,s*.066,.254,-.191,.06,.065,.044,.014);
    const shin=fitting(knee,'pelagic');
    for(let i=0;i<4;i++)wrap(shin,i===0?orange:trim,[[-.12-i*.044,.102,.105,.008],[-.093-i*.044,.111,.114,.008]],Math.PI,1.72);
    wrap(fitting(arm,'pelagic'),trim,[[-.14,.097,.119],[-.045,.133,.137],[.06,.102,.117],[.096,.048,.083]],side,1.9);
    // Overlapping black and gold scales, swept shoulder guards.
    const wing=fitting(arm,'eclipse');
    wrap(wing,shell,[[-.141,.088,.124],[-.042,.143,.144],[.041,.124,.133],[.116,.061,.092]],side,1.94);
    line(wing,orange,.008,[s*.086,-.091,-.097],[s*.142,-.042,0],[s*.073,.084,.085]);
    for(let i=0;i<3;i++)box(solar,i===0?orange:shell,s*.092,.365-i*.049,-.177,.194,.044,.042,.009,s*.4);
    box(solar,orange,s*.072,.268,.314,.014,.224,.013,.004,-s*.22);
    const bracer=fitting(elbow,'eclipse');
    wrap(bracer,shell,[[-.26,.066,.07],[-.14,.091,.092],[-.045,.088,.099]],side,2.4);
    band(bracer,orange,-.228,.078,.083,.012);
    // Field kit with webbing and articulated cargo compartments.
    for(let i=0;i<2;i++){
      const pocket=i?fitting(thigh,'lichen'):field;
      const x=s*(i?.057:.118),y=i?-.198:.252,z=i?-.113:-.163;
      box(pocket,fabric,x,y,z,.114,.143,.068,.018);
      box(pocket,shell,x,y+.032,z-.034,.121,.06,.021);
      box(pocket,trim,x,y+.002,z-.047,.036,.046,.015);
    }
    for(let i=0;i<3;i++)box(field,trim,s*.083,.276+i*.044,.309,.114,.015,.013);
    // Medical pack with paired cartridges and ceramic arm cuffs.
    box(medic,orange,s*.17,.32,.245,.067,.211,.106,.028);
    for(let i=0;i<3;i++)box(medic,blue,s*.17,.272+.039*i,.299,.048,.008,.005);
    band(fitting(elbow,'pulse'),orange,-.157,.092,.096,.073);
    wrap(fitting(thigh,'pulse'),orange,[[-.25,.126,.136],[-.195,.132,.148]],side,1.4);
    // Helmet-specific ear hardware, optics and rear running lights.
    box(lamp,metal,s*.141,.204,-.063,.068,.084,.13,.021);
    box(lamp,blue,s*.141,.206,-.13,.052,.036,.01);
    drum(deep,trim,s*.174,.114,0,.082,.084,.04,true);
    drum(deep,blue,s*.196,.114,0,.054,.054,.006,true);
    drum(deep,rubber,s*.201,.114,0,.044,.044,.008,true);
    box(sun,shell,s*.15,.105,-.023,.048,.113,.159,.02,-s*.2);
    line(sun,gold,.006,[s*.176,.13,.036],[s*.147,.165,.112],[0,.153,.178]);
    box(scout,metal,s*.167,.13,.012,.06,.139,.108,.019);
    line(halo,blue,.005,[s*.17,.106,-.02],[s*.153,.136,.092],[s*.102,.148,.154],[0,.148,.18]);
  }
  box(rescue,shell,0,.295,.324,.123,.209,.048,.02);
  for(let i=0;i<3;i++)box(rescue,trim,0,.241+.047*i,.35,.091,.016,.009,.003);
  drum(dive,trim,0,.509,-.019,.194,.207,.061);
  drum(dive,blue,0,.537,-.019,.19,.19,.01);
  box(field,metal,-.119,.493,.224,.041,.092,.044);
  line(field,rubber,.007,[-.119,.525,.224],[-.146,.626,.236],[-.177,.747,.248]);
  box(field,blue,-.176,.74,.248,.017,.024,.016);
  box(medic,shell,0,.304,.334,.171,.234,.067,.027);
  for(const [z,y] of [[.371,.305],[-.216,.314]]){
    box(medic,orange,0,y,z,.12,.038,.009);
    box(medic,orange,0,y,z,.038,.121,.01);
  }
  box(lamp,metal,0,.249,-.117,.167,.061,.063,.016);
  for(let i=-2;i<=2;i++)box(lamp,blue,i*.029,.249,-.15,.019,.027,.009);
  wrap(lamp,trim,[[.146,.16,.177],[.197,.153,.166]],0,1.51);
  oval(deep,glass,0,.127,-.066,.165,.157,.186);
  add(deep,metal,new THREE.TorusGeometry(.164,.015,8,36),0,.127,-.089);
  add(deep,gold,new THREE.TorusGeometry(.163,.006,8,36),0,.127,-.106);
  wrap(sun,shell,[[.006,.115,.151,-.053],[.068,.15,.185,-.04],[.103,.153,.171,-.047]],Math.PI,1.5);
  wrap(sun,glass,[[.097,.154,.181,-.044],[.168,.159,.187,-.045],[.212,.139,.159,-.041]],Math.PI,1.55);
  line(sun,gold,.007,[-.14,.179,-.094],[0,.211,-.201],[.14,.179,-.094]);
  box(scout,shell,0,.213,-.131,.32,.048,.153,.021);
  box(scout,rubber,0,.136,-.184,.29,.097,.068,.032);
  box(scout,glass,0,.138,-.219,.257,.069,.021,.01);
  box(scout,blue,0,.139,-.232,.196,.006,.003);
  line(scout,metal,.008,[.183,.178,.033],[.184,.24,.048],[.197,.343,.066]);
  wrap(halo,glass,[[.043,.118,.139,-.062],[.114,.159,.171,-.06],[.199,.155,.166,-.05],[.267,.1,.114,-.027]],Math.PI,1.68);
  wrap(halo,gold,[[.185,.161,.173],[.234,.137,.157]],0,1.52);
  drum(halo,blue,0,.043,-.021,.17,.165,.013);

  function equip(data){
    const {suit,helmet}=outfit(data);
    shell.color.setHex(suit.shell);
    fabric.color.setHex(suit.cloth);
    trim.color.setHex(suit.trim);
    orange.color.setHex(suit.accent);
    blue.color.setHex(suit.light).multiplyScalar(.09);
    helmetPaint.get(shell).color.setHex(helmet.shell);
    helmetPaint.get(gold).color.setHex(helmet.edge);
    helmetPaint.get(blue).color.setHex(helmet.light).multiplyScalar(.09);
    glass.color.setHex(helmet.visor);
    for(const {id,mount} of fittings)mount.visible=id===suit.id || id===helmet.id;
  }
  equip();
  for(const [joint,materials] of batches) for(const [m,parts] of materials) {
    const mesh=new THREE.Mesh(mergeGeometries(parts),m);
    mesh.layers.enable(1); joint.add(mesh);
  }
  batches.clear();
  const swim=new SwimCycle();
  let time=0,phase=0,stride=0,flight=0;
  function animate(dt,speed,airborne,force,riding=false,pilot=false,water=null) {
    swim.step(dt,speed,water);
    if(riding)swim.weight=0;
    hips.rotation.x=0;
    time+=dt;
    phase+=dt*(speed>7?14:9);
    const blend=1-Math.exp(-dt*13);
    stride+=((airborne?0:Math.min(1,speed/6))-stride)*blend;
    flight+=((airborne?1:0)-flight)*blend;
    const thrust=force || V();
    for(const light of outlets) light(thrust,time,dt);
    const breath=Math.sin(time*2.35);
    hips.position.y=.929+.024*stride*Math.abs(Math.sin(phase));
    hips.position.x=.009*Math.sin(time*1.1)+stride*.018*Math.cos(phase);
    hips.rotation.y=.108*stride*Math.sin(phase);
    chest.rotation.y=-.23*stride*Math.sin(phase);
    chest.rotation.x=-.075-.19*stride-.08*flight+.008*breath+.005*thrust.z;
    chest.rotation.z=-.004*thrust.x;
    head.rotation.z=-chest.rotation.z*.85;
    head.rotation.x=-chest.rotation.x;
    head.rotation.y=.055*Math.sin(time*.93)-hips.rotation.y-chest.rotation.y;
    if(riding) {
      hips.position.set(0,.68,0);
      hips.rotation.y=chest.rotation.y=0;
      chest.rotation.x=pilot?.04:-.38;
      head.rotation.x=pilot?-.08:.34;
    }
    for(const {s,arm,elbow,thigh,knee,foot} of limbs) {
      if(riding) {
        thigh.rotation.set(pilot?1.54:1.32,-s*(pilot?.12:.35),0,'YXZ');
        knee.rotation.x=-1.66;
        foot.rotation.set(.33,s*.18,0);
        arm.rotation.set(pilot?.46:.92,0,s*.19);
        elbow.rotation.set(.94,0,-s*.12);
        continue;
      }
      const swing=s*Math.sin(phase)*stride;
      thigh.rotation.y=0;
      thigh.rotation.z=s*(.061-.038*stride);
      thigh.rotation.x=.104+s*.085+.69*swing+flight*(.32+.18*s);
      knee.rotation.x=-.183-.93*Math.max(0,s*Math.cos(phase))*stride-.66*flight;
      foot.rotation.x=-(thigh.rotation.x+knee.rotation.x)*(1-.7*flight);
      foot.rotation.y=-s*.12;
      arm.rotation.x=-.20-.61*swing+.022*breath;
      arm.rotation.z=s*(.179+.26*flight+.015*breath);
      elbow.rotation.x=.38+.61*stride+.21*flight;
      elbow.rotation.z=-s*.13;
    }
    if(swim.weight)swim.pose(hips,chest,head,limbs);
    // First person: no helmet in front of the eye; the arms keep the same
    // pose as in the chase view (down at rest, swinging on the stride).
    head.visible=view.pov<.5;
  }
  const view={pov:0};
  animate(0,0,false,false);
  return {group,animate,wake,equip,view};
}
