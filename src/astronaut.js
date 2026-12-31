import {SwimCycle} from './swimming.js';
import {outfit} from './outfits.js';
import {makeBlaster} from './blaster.js';
import {makeTool} from './extinguisher.js';
import {makePulse} from './pulse-rifle.js';
import {makeLaser} from './laser-carbine.js';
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
  if(typeof document==='undefined') return new THREE.MeshStandardMaterial();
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
  // A pipe or a cable, with round ends: a tube by itself is open there.
  const line=(p,m,r,...points)=>{
    add(p,m,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(a=>V(...a))),points.length*4,r,r>.007?12:7,false));
    for(const e of [points[0],points[points.length-1]])add(p,m,new THREE.SphereGeometry(r,r>.007?12:7,6),...e);
  };
  // A finger of the glove: tapered, a little thicker at its knuckles, and closed by a round tip.
  function finger(p,m,pad,r,tip,points) {
    const path=new THREE.CatmullRomCurve3(points.map(a=>V(...a))), N=22, K=14, g=new THREE.TubeGeometry(path,N,1,K,false);
    const P=g.attributes.position, c=V(), v=V(), size=u=>(r+(tip-r)*u)*(1+.09*Math.exp(-(((u-.36)/.06)**2))+.07*Math.exp(-(((u-.7)/.05)**2)));
    for(let i=0;i<=N;i++) { path.getPointAt(i/N,c); for(let j=0;j<=K;j++) { const n=i*(K+1)+j; v.fromBufferAttribute(P,n).sub(c).multiplyScalar(size(i/N)).add(c); P.setXYZ(n,v.x,v.y,v.z); } }
    add(p,m,g);
    const end=path.getPointAt(1), t=path.getTangentAt(1), R=size(1), ball=(m,k,o)=>add(p,m,new THREE.SphereGeometry(R*k,16,12),end.x+t.x*o,end.y+t.y*o,end.z+t.z*o);
    ball(m,1,0); ball(pad,.96,R*.24);
  }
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
    // Rolling: the lift jets of opposite sides against each other.
    const twist=component==='y'?sign*Math.sign(at[0]||parent.position.x):0;
    outlets.push((v,t,dt)=>fire(sign*v[component]+twist*(v.twist||0),t,dt));
  }
  // A boot, over a foot: cut across every few centimetres from heel to toe.
  // rows: z, half the width, bottom, top; the inner side runs straighter.
  function boot(foot,s) {
    const sole=[[.107,.03,-.088,-.066],[.099,.053,-.097,-.063],[.075,.066,-.1,-.06],[.035,.067,-.1,-.06],[-.005,.062,-.099,-.059],
      [-.05,.069,-.1,-.06],[-.1,.08,-.1,-.061],[-.14,.083,-.1,-.062],[-.175,.074,-.096,-.062],[-.2,.054,-.09,-.063],[-.216,.026,-.082,-.066]];
    const upper=[[.099,.022,-.066,-.03],[.09,.05,-.067,.04],[.06,.067,-.067,.075],[.02,.07,-.067,.079],[-.02,.069,-.067,.067],
      [-.055,.071,-.067,.042],[-.095,.076,-.067,.015],[-.135,.077,-.067,-.006],[-.17,.068,-.067,-.02],[-.194,.049,-.066,-.034],[-.208,.022,-.066,-.05]];
    const at=(rows,z)=>{ let i=1; while(i<rows.length-1 && rows[i][0]>z) i++; const a=rows[i-1],b=rows[i],t=THREE.MathUtils.clamp((z-a[0])/(b[0]-a[0]),0,1); return a.map((v,k)=>k?v+(b[k]-v)*t:z); };
    // Part of the same shape, a little proud of it: caps, straps, seams.
    const over=(from,to,out,low=null,n=5)=>Array.from({length:n},(_,i)=>{ const r=at(upper,from+(to-from)*i/(n-1)); return [r[0],r[1]+out,low??r[2],r[3]+out]; });
    const last=(mat,rows,round,ends=true)=>{
      const pos=[],index=[],n=28, bend=z=>-s*.012*Math.sin(THREE.MathUtils.clamp((z+.216)/.323,0,1)*Math.PI);
      for(const [z,w,lo,hi] of rows) for(let i=0;i<n;i++) {
        const t=i/n*Math.PI*2, c=Math.cos(t), q=Math.sin(t), f=v=>Math.sign(v)*Math.abs(v)**round;
        pos.push(bend(z)+w*f(c)*(q>0?1-.1*q:1),(lo+hi)/2+(hi-lo)/2*f(q),z);
      }
      for(let k=1;k<rows.length;k++) for(let i=0;i<n;i++) { const a=(k-1)*n+i,b=(k-1)*n+(i+1)%n; index.push(a,a+n,b,b,a+n,b+n); }
      if(ends) for(const k of [0,rows.length-1]) for(let i=1;i<n-1;i++) index.push(k*n,k*n+(k?i+1:i),k*n+(k?i:i+1));
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(index); g.computeVertexNormals(); add(foot,mat,g);
    };
    last(rubber,sole,.42);
    last(trim,sole.map(([z,w,,hi])=>[z*.995,w+.002,hi-.009,hi+.001]),.35);
    last(fabric,upper,.72);
    last(shell,over(-.213,-.146,.005,-.064,7),.7);
    last(rubber,over(-.149,-.143,.0065,-.064,2),.7);
    last(shell,over(.103,.045,.005,-.064,6).map(r=>[r[0],r[1],r[2],Math.min(r[3],.018)]),.62);
    last(orange,over(.1,.047,.0065,-.02,5).map(r=>[r[0],r[1],-.012,-.003]),.5);
    for(const [z,mat] of [[-.103,trim],[-.062,trim]]) {
      last(mat,over(z+.012,z-.012,.006,-.064,3),.7);
      const r=at(upper,z); box(foot,metal,s*(r[1]*.62),r[3]-.004,z,.026,.012,.03,.004,-s*.42);
    }
    for(let i=0;i<9;i++) { const z=.088-i*.0345; if(i===3) continue; const [,w,low]=at(sole,z); box(foot,rubber,-s*.012*Math.sin((z+.216)/.323*Math.PI),low+.001,z,w*1.72,.011,.017,.003); }
    band(foot,metal,.045,.08,.086,.03,.02); band(foot,rubber,.024,.083,.088,.014,.02);
    line(foot,rubber,.007,[0,-.03,.103],[0,.02,.106],[0,.062,.1]);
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
    // Index to little finger, each of its own length, and the thumb.
    for(let i=0;i<4;i++) {
      const z=(i-1.5)*.0255, y=-.445+[.004,-.003,.001,.011][i], w=[1,1.03,1,.88][i];
      finger(elbow,rubber,trim,.0136*w,.0104*w,[[s*.013,-.36,z*.94],[s*.0185,-.407,z],[s*.004,y+.004,z],[-s*.018,y+.005,z*.98],[-s*.031,y+.017,z*.96]]);
      oval(elbow,trim,s*.027,-.384,z*.97,.0075,.0125,.0098);
    }
    finger(elbow,rubber,trim,.0185,.0128,[[-s*.01,-.334,-.03],[-s*.034,-.358,-.054],[-s*.049,-.385,-.056],[-s*.055,-.407,-.045]]);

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
    boot(foot,s);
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
  function bake() {
    for(const [joint,materials] of batches) for(const [m,parts] of materials) {
      const mesh=new THREE.Mesh(mergeGeometries(parts),m);
      mesh.layers.enable(1); joint.add(mesh);
    }
    batches.clear();
  }
  bake();
  function holster() {
    const cradle=new THREE.Group();
    cradle.name='holster';
    cradle.position.set(.17,-.265,-.041);
    box(cradle,rubber,-.037,0,.026,.028,.158,.118,.013);
    box(cradle,metal,.037,0,0,.017,.127,.097,.008);
    for(const s of [-1,1]) box(cradle,metal,0,0,s*.044,.075,.128,.016,.006);
    box(cradle,shell,.045,-.012,0,.012,.082,.084,.006);
    box(cradle,orange,.051,.016,0,.006,.014,.073,.003);
    bake();
    return cradle;
  }
  const swim=new SwimCycle();
  const {clamp,lerp,smoothstep}=THREE.MathUtils;
  const previousInverse=new THREE.Quaternion();
  const upper=-limbs[0].knee.position.y, lower=-limbs[0].foot.position.y;
  const local=V(), jets=V(), zero=V();
  let time=0,phase=0,flight=0,forward=0,side=0,turn=0;
  let airtime=0,descent=0,impact=0,landing=1;
  let float=0; const idle={speed:0,stroke:0};

  // Round off a minimum over a small interval on either side of the limit.
  function softMin(value,limit,margin) {
    const overlap=Math.max(0,margin-Math.abs(value-limit));
    return Math.min(value,limit)-overlap*overlap/(4*margin);
  }

  function animate(dt,speed,airborne,force,riding=false,pilot=false,water=null) {
    swim.step(dt,speed,water);
    if(riding)swim.weight=0;
    time+=dt;
    const thrust=force || zero;
    for(let i=0;i<outlets.length;i++)outlets[i](thrust,time,dt);
    const blend=1-Math.exp(-dt*16);
    jets.lerp(thrust,blend);
    const bank=clamp(jets.x/25,-1,1), push=clamp(-jets.z/25,-1,1), lift=clamp(jets.y/25,-1,1);

    // Outside, velocity is in world space. The cabin supplies just a speed.
    // Measure yaw about the suit's own up axis, even on a rotating planet.
    previousInverse.multiply(group.quaternion);
    const yaw=2*previousInverse.y*Math.sign(previousInverse.w);
    const yawRate=dt>0 && Math.abs(yaw)<.6?clamp(yaw/dt,-4,4):0;
    previousInverse.copy(group.quaternion).invert();
    if(water?.velocity)local.copy(water.velocity).applyQuaternion(previousInverse);
    else local.set(0,0,-speed);
    const swimming=water?.swimming || water?.diving;
    const grounded=!airborne && !riding && !swimming;
    forward+=((grounded?-local.z:0)-forward)*blend;
    side+=((grounded?local.x:0)-side)*blend;
    turn+=((grounded?yawRate:0)-turn)*blend;

    // Ignore brief losses of contact on slopes and transitions into water.
    if(riding || swimming) {
      airtime=impact=0;
    } else if(airborne) {
      airtime+=dt;
      descent=Math.max(0,-(water?.vy ?? -10*airtime));
      impact=0;
    } else if(airtime) {
      impact=smoothstep(airtime,.04,.18)*clamp(.24+descent*.09,0,1);
      landing=airtime=0;
    }
    landing+=dt;
    const crouch=impact*smoothstep(landing,0,.085)*(1-smoothstep(landing,.085,.38));
    const flying=airborne && !riding && !swimming;
    flight+=((flying?1:0)-flight)*(1-Math.exp(-dt*(flying?10:26)));

    // Phase counts full left/right cycles. As strides lengthen, shorten
    // ground contact so the planted boot never has to outrun the leg.
    const pace=Math.sqrt(forward*forward+side*side);
    const drive=Math.max(pace,.32*Math.abs(turn));
    const stride=smoothstep(drive,0,.85), run=smoothstep(pace,1.9,3.8);
    const sprint=smoothstep(pace,3.8,8);
    const lateral=Math.abs(side)/Math.max(.5,pace);
    const cadence=Math.min(2.16,.71+.23*Math.min(drive,2)+.133*Math.max(0,drive-2)+.25*lateral);
    phase=(phase+dt*cadence*smoothstep(drive,0,.26))%1;
    const travel=pace/cadence;
    const stanceLength=(.78+.065*run+.035*sprint)/(1+1.4*lateral*lateral);
    const contact=Math.min(.62,stanceLength/Math.max(.01,travel));
    const center=contact*(.46-.045*run+.04*lateral);
    const angle=2*Math.PI*(center-phase);
    const swing=Math.sin(angle), support=Math.cos(angle);
    const pump=forward/Math.max(.9,pace);
    const reach=pump*swing;
    const breath=Math.sin(time*1.65), shift=Math.sin(time*.91);
    const bob=Math.cos(4*Math.PI*(phase-lerp(.045,center,run)));
    const height=lerp(.89,.849,run)-(.025+.016*run)*bob-.045*lateral;
    hips.position.y=lerp(.928+.002*breath,height,stride)-.13*crouch;
    hips.position.x=lerp(.012*shift,(.033-.019*run+.035*lateral)*support,stride);
    hips.rotation.set(0,(.095+.055*run)*reach,0);
    chest.rotation.y=-2.05*hips.rotation.y-.032*turn;
    chest.rotation.x=-.044-(.047+.145*run)*pump-.24*crouch-flight*(.09+.17*push)+.009*breath;
    chest.rotation.z=-.012*shift*(1-stride)-.032*stride*support-.095*side/Math.max(3,pace)-.16*bank*flight;
    chest.rotation.z=lerp(chest.rotation.z,-.004*thrust.x,swim.weight);
    if(riding) {
      hips.position.set(0,.68,0);
      hips.rotation.y=chest.rotation.y=0;
      chest.rotation.x=pilot?.04:-.38;
      chest.rotation.z=-.004*thrust.x;
    }
    head.rotation.z=-chest.rotation.z*.85;
    head.rotation.x=riding?(pilot?-.08:.34):-chest.rotation.x;
    head.rotation.y=.055*Math.sin(time*.93)-hips.rotation.y-chest.rotation.y;

    const hipSin=Math.sin(hips.rotation.y), hipCos=Math.cos(hips.rotation.y);
    for(let i=0;i<limbs.length;i++) {
      const {s,arm,elbow,thigh,knee,foot}=limbs[i];
      if(riding) {
        thigh.rotation.set(pilot?1.54:1.32,-s*(pilot?.12:.35),0,'YXZ');
        knee.rotation.x=-1.66;
        foot.rotation.set(.33,s*.18,0,'XYZ');
        arm.rotation.set(pilot?.46:.92,0,s*.19);
        elbow.rotation.set(.94,0,-s*.12);
        continue;
      }

      // During stance the sole moves back at exactly ground speed. A
      // smoothstep adds one stride during recovery, matching both end speeds.
      const t=(phase+(s<0?.5:0))%1;
      const u=Math.max(0,(t-contact)/(1-contact));
      const arc=4*u*(1-u);
      const overrun=(1-contact)*u*(1-u)*(1-2*u)/(1+(1+3*run)*arc);
      const step=u?contact*(1-smoothstep(u,0,1))+overrun:t;
      const track=(center-step)/cadence;
      const pivot=clamp(turn*track,-.45,.45);
      // Widen the stance for lateral travel so the boots don't cross.
      const width=.145-.025*stride+Math.abs(side)*(s*side>0?contact-center:center)/cadence;
      const x=-s*softMin(-(width+s*side*track),-.104,.016);
      const z=forward*track+x*pivot;

      // Roll from heel to toe, then let the toe hang until late swing.
      const heel=1-smoothstep(t,0,.23*contact)+smoothstep(u,.65,.95);
      const toe=smoothstep(t,(.7-.1*run)*contact,contact)*(1-smoothstep(u,.2,.77));
      const pitch=pump*((.23-.1*run)*heel-(.42+.23*run+.35*arc)*toe);
      const edge=pitch>0?-.098:.199;
      const sin=Math.sin(pitch), cos=Math.cos(pitch);
      const clearance=arc*arc*(.052+.14*run+.048*sprint)*stride*(1.61-1.22*u)*(1-.32*lateral);
      const ankle=.1045*cos-edge*sin+clearance+.065*arc*arc*Math.abs(turn)/4;

      // Two-link solve in metres, undoing the hip twist and suit scale.
      // Roll the leg into the target plane, then flex the knee in that plane.
      const dx=x/group.scale.x-hips.position.x-thigh.position.x*hipCos;
      const dz=z/group.scale.z-thigh.position.x*hipSin+edge*(1-cos)-.1045*sin;
      const drop=hips.position.y-ankle;
      // Soften the last few centimetres of extension to avoid snapping
      // the knee straight as the boot swings through its furthest reach.
      const distance=Math.sqrt(dx*dx+dz*dz+drop*drop);
      const length=softMin(distance,upper+lower-.002-.006*stride,.002+.03*run+.036*arc*stride);
      const dist2=length*length;
      const bend=Math.acos(clamp((dist2-upper*upper-lower*lower)/(2*upper*lower),-1,1));
      const roll=Math.atan2(dx,drop);
      const flex=Math.atan2(dz,Math.sqrt(dx*dx+drop*drop))+
        Math.acos(clamp((dist2+upper*upper-lower*lower)/(2*upper*length),-1,1));
      const tuck=.72+.14*s+.18*lift;
      thigh.rotation.set(lerp(flex,.21+.16*s-.21*push+.11*lift,flight),
        -hips.rotation.y,lerp(roll,s*.145-.16*bank,flight),'YZX');
      knee.rotation.x=-lerp(bend,tuck,flight);
      foot.rotation.set(lerp(pitch-flex+bend,.13,flight),-s*.085+pivot,-roll*(1-flight),'XZY');

      if(swim.weight) {
        // SwimCycle blends the original XYZ joint angles.
        thigh.rotation.reorder('XYZ');
        thigh.rotation.y*=1-swim.weight;
        foot.rotation.reorder('XYZ');
        foot.rotation.y=lerp(foot.rotation.y,-s*.12,swim.weight);
        foot.rotation.z*=1-swim.weight;
      }

      const swingArm=-s*reach*(.36+.36*run);
      arm.rotation.set(lerp(-.135-.115*run+swingArm+.012*breath+.29*crouch,.18-.26*push+.09*s,flight),
        0,s*(.184+.012*breath+.08*lateral+.19*crouch+flight*(.48+.12*lift))-.19*bank*flight);
      elbow.rotation.set(lerp(.31+stride*(.18+.57*run)+.23*swingArm+.23*crouch,.63+.15*lift,flight),0,-s*.095);
    }
    if(swim.weight)swim.pose(hips,chest,head,limbs);
    // Free fall in the cabin: the relaxed posture a body takes by itself,
    // arms loose and a little bent, knees too. A push sweeps both arms back;
    // at speed arms and legs trail.
    float+=((view.free && !riding?1:0)-float)*(1-Math.exp(-dt*4));
    if(float>.002) {
      const f=view.free || idle, w=float, fast=smoothstep(f.speed,1.2,6), push=Math.sin(Math.PI*clamp(f.stroke,0,1));
      const sway=Math.sin(time*.7), sway2=Math.sin(time*.53+1);
      hips.position.x*=1-w; hips.position.y=lerp(hips.position.y,.93,w); hips.rotation.y=lerp(hips.rotation.y,.05*sway,w);
      chest.rotation.x=lerp(chest.rotation.x,-.1+.07*sway2+.12*fast,w); chest.rotation.y=lerp(chest.rotation.y,.06*sway2,w); chest.rotation.z*=1-w;
      head.rotation.x=lerp(head.rotation.x,.06+.72*fast,w); head.rotation.y=lerp(head.rotation.y,.07*sway,w); head.rotation.z*=1-w;
      for(const {s,arm,elbow,thigh,knee,foot} of limbs) {
        const k=.06*Math.sin(time*.8+s*1.3);
        arm.rotation.x=lerp(arm.rotation.x,lerp(lerp(.4+k+.07*s,-.08+.5*k,fast),-.45,push),w);
        arm.rotation.z=lerp(arm.rotation.z,s*lerp(.34+k,.27,fast)+s*.45*push,w);
        elbow.rotation.x=lerp(elbow.rotation.x,lerp(lerp(.7-k,.42,fast),.3,push),w);
        thigh.rotation.reorder('XYZ'); foot.rotation.reorder('XYZ');
        thigh.rotation.set(lerp(thigh.rotation.x,.42*(1-fast)+(.05+.05*fast)*Math.sin(time*(1+1.5*fast)+s*1.57)+.1*s*(1-fast),w),thigh.rotation.y*(1-w),lerp(thigh.rotation.z,s*.1,w));
        knee.rotation.x=lerp(knee.rotation.x,-lerp(.72+.1*s,.22,fast)-.5*push*(1-fast),w);
        foot.rotation.set(lerp(foot.rotation.x,-.32,w),foot.rotation.y*(1-w),foot.rotation.z*(1-w));
      }
    }
    // Something in the right hand: held out in front of the chest, higher in
    // first person, where it has to be in view.
    if(view.hold>.002) {
      const {arm,elbow}=limbs.find(l=>l.s>0), w=view.hold, p=view.pov;
      arm.rotation.x=lerp(arm.rotation.x,lerp(.62,1.02,p),w); arm.rotation.z=lerp(arm.rotation.z,lerp(.12,-.02,p),w);
      elbow.rotation.x=lerp(elbow.rotation.x,lerp(.98,.86,p),w); elbow.rotation.z*=1-w;
    }
    // A thing that has its own place (in the view, or before the chest): the
    // palm goes to it whatever the body does. grip: where, in the suit's space.
    { const r=limbs.find(l=>l.s>0); if(r) { r.home??=r.arm.position.clone(); r.arm.position.copy(r.home);
      if(view.grip && view.hold>.002) { weapons??=aimRig(hips,chest,head,limbs,holster); group.updateMatrixWorld(true);
        const to=chest.worldToLocal(group.localToWorld(V().copy(view.grip))); weapons.reach(r,to,view.hold); group.updateMatrixWorld(true);
        const at=chest.worldToLocal(r.elbow.localToWorld(V(.035,-.385,.02))); r.arm.position.addScaledVector(to.sub(at),view.hold); } } }
    if(view.aim?.on>0) weapons??=aimRig(hips,chest,head,limbs,holster);
    if(weapons?.active || view.aim?.on>0)
      weapons.pose(dt,view.aim,view.pov,grounded && !view.free ? 1-run : 0);
    // First person: no helmet in front of the eye; the arms keep the same
    // pose as in the chase view (down at rest, swinging on the stride).
    head.visible=view.pov<.5;
    // Aiming turns the chest under the eye: its collar would stand in the
    // picture, so only the arms and the weapon stay.
    const bare=view.pov>.5 && view.aim?.on>0;
    // Far overhead the forearm would come before the eye as well.
    if(limbs.length) for(const l of limbs) if(l.elbow) l.elbow.visible=!(bare && view.aim.dir.y>(l.s>0?.93:.72));
    if(bare!==!!torso) {
      if(bare) { torso=chest.children.filter(o=>o.visible && o!==head && !limbs.some(l=>l.arm===o) && !o.userData.gun);
        for(const l of limbs) torso.push(...l.arm.children.filter(o=>o.visible && o!==l.elbow)); for(const o of torso) o.visible=false; }
      else { for(const o of torso) o.visible=true; torso=null; }
    }
  }
  // free: {speed, stroke, near} while floating in the cabin, else null.
  let torso=null;
  const view={pov:0,free:null,hold:0,grip:null,aim:null};
  let weapons;
  animate(0,0,false,false);
  // The rider's eye, in the suit's own space.
  function eye(out){
    group.updateMatrixWorld(true);
    return group.worldToLocal(head.localToWorld(out.set(0,.13,-.17)));
  }
  // The right palm, in the space the suit stands in.
  const right=limbs.find(l=>l.s>0).elbow;
  function palm(out){
    group.updateMatrixWorld(true);
    return group.localToWorld(group.worldToLocal(right.localToWorld(out.set(-.035,-.385,.02)))).sub(group.position.clone().setFromMatrixPosition(group.matrixWorld)).add(group.position);
  }
  function muzzle(out) {
    const gun=weapons?.active;
    if(!gun || !view.aim || view.aim.on<.9 || gun.group.name!==view.aim.kind) return null;
    gun.group.updateWorldMatrix(true,false);
    return out.copy(gun.muzzle).applyMatrix4(gun.group.matrixWorld);
  }
  return {group,animate,wake,equip,view,eye,palm,muzzle};
}

// Both targets live in chest space. This keeps gait, jet banking and the
// non-uniform suit scale out of the inverse kinematics.
function aimRig(hips,chest,head,[left,right],holster) {
  const {clamp,smoothstep}=THREE.MathUtils, X=V(1,0,0), Y=V(0,1,0), forward=V(0,0,-1);
  const cache=new Map(), basis=new THREE.Matrix4();
  const armQ=new THREE.Quaternion(), elbowQ=new THREE.Quaternion();
  const x=V(), y=V(), z=V();
  const a=-right.elbow.position.y, b=V(.035,-.385,.02).length(), scale=right.arm.scale.z;
  const align=[left,right].map(({s})=>new THREE.Quaternion().setFromUnitVectors(
    V(-s*.035,-.385,.02).normalize(),V(0,-1,0)));

  function reach({arm,elbow,s},target,weight) {
    if(!weight) return;
    y.subVectors(arm.position,target);
    const d=clamp(y.length(),.225,a+b-.001);
    y.normalize();
    // Local +Z points toward the elbow. Project an outward/downward
    // pole onto the plane perpendicular to the shoulder-to-palm line.
    z.set(s*.54,-1,.56);
    x.crossVectors(y,z);
    if(x.lengthSq()<1e-8) x.crossVectors(y,X);
    x.normalize();
    z.crossVectors(x,y);
    // The upper sleeve scales the forearm's Z component. Solve
    // d² = (a + b cos flex)² + (scale b sin flex)² for cos flex.
    const A=b*b*(1-scale*scale), B=2*a*b, C=a*a+(scale*b)**2-d*d;
    const cos=clamp(-2*C/(B+Math.sqrt(B*B-4*A*C)),-1,1);
    const flex=Math.acos(cos), drop=Math.atan2(scale*b*Math.sin(flex),a+b*cos);
    armQ.setFromRotationMatrix(basis.makeBasis(x,y,z)).multiply(elbowQ.setFromAxisAngle(X,-drop));
    elbowQ.setFromAxisAngle(X,flex).multiply(align[s===1?1:0]);
    arm.quaternion.slerp(armQ,weight);
    elbow.quaternion.slerp(elbowQ,weight);
  }

  const body=new THREE.Quaternion(), inverse=new THREE.Quaternion(), turn=new THREE.Quaternion();
  const barrel=new THREE.Quaternion(), goal=V(), support=V(), dir=V(), up=V(), side=V(), delta=V();
  const rack=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,-.7,'ZXY'))
    .multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),Math.PI/2));
  const down=new THREE.Quaternion().setFromAxisAngle(X,-Math.PI/2);
  let active,cradle,kick=0,velocity=0;
  function pose(dt,aim,pov,walking) {
    const on=aim?.on??0, heavy=aim?.kind==='blast';
    if(on>0 && !cache.has(aim.kind)) {
      const tool=aim.kind==='foam' || aim.kind==='weld';
      cache.set(aim.kind,tool?makeTool(aim.kind):aim.kind==='pulse'?makePulse():aim.kind==='laser'?makeLaser():makeBlaster(aim.kind));
      if(!heavy && !tool) cradle??=holster();
    }
    const gun=cache.get(aim?.kind);
    if(active!==gun) {
      active?.group.removeFromParent();
      cradle?.removeFromParent();
      active=gun;
      kick=velocity=0;
      if(!gun) return;
      gun.group.userData.gun=true; chest.add(gun.group);
      if(cradle && !heavy && aim.kind!=='foam' && aim.kind!=='weld') right.thigh.add(cradle);
    }
    const {position,quaternion}=gun.group;
    const take=smoothstep(on,0,.24), lift=smoothstep(on,.24,1);
    // Instant impulse, critically damped return. Also accept an already
    // decaying kick from the caller without requiring a fire event.
    const rate=heavy?26:52, decay=Math.exp(-rate*dt), travel=(velocity+rate*kick)*dt;
    kick=(kick+travel)*decay;
    velocity=(velocity-rate*travel)*decay;
    if(aim.kick>kick) { kick=aim.kick; velocity=0; }
    if(!on) kick=velocity=0;
    gun.update(dt,{...aim,draw:on,kick});

    // Turn the torso and visor together, measuring the cone before
    // twisting so the supporting arm releases at the edge of its reach.
    body.multiplyQuaternions(hips.quaternion,chest.quaternion);
    dir.copy(aim.dir).applyQuaternion(inverse.copy(body).invert());
    const angle=forward.angleTo(dir);
    const assist=heavy?1:walking*(1-smoothstep(angle,Math.PI*.23,Math.PI*50/180));
    turn.setFromUnitVectors(forward,dir);
    chest.quaternion.multiply(inverse.identity().rotateTowards(turn,Math.min(angle*.86,.56)*lift));
    head.quaternion.premultiply(inverse.identity().rotateTowards(turn,Math.min(angle*.12,.05)*lift));
    chest.rotateZ(.035*kick*lift);
    body.multiplyQuaternions(hips.quaternion,chest.quaternion);
    inverse.copy(body).invert();
    dir.copy(aim.dir).applyQuaternion(inverse);
    side.crossVectors(aim.dir,Y);
    if(side.lengthSq()<1e-8) side.copy(X);
    side.normalize().applyQuaternion(inverse);
    up.crossVectors(side,dir);
    barrel.setFromRotationMatrix(basis.makeBasis(side,up,z.copy(dir).negate()));

    // The pistol clears its thigh scabbard vertically. The launcher
    // swings around the outside of the pack before meeting the shoulder.
    if(heavy) {
      position.set(.184,.375,.435);
      quaternion.copy(rack);
    } else {
      const thigh=right.thigh;
      inverse.copy(chest.quaternion).invert();
      position.set(.17,-.12,.04).applyQuaternion(thigh.quaternion).add(thigh.position)
        .sub(chest.position).applyQuaternion(inverse);
      quaternion.multiplyQuaternions(inverse,thigh.quaternion).multiply(down);
    }
    if(!on) return;
    if(lift) {
      goal.copy(right.arm.position).addScaledVector(dir,heavy?.301:.686)
        .addScaledVector(side,heavy?-.039:-.167*assist)
        .addScaledVector(up,heavy?-.102:.038);
      if(pov) {
        // Match chaseView's visor lean when looking down. Put the gun
        // below and to the right of that ray even at the bottom of a stride.
        const lean=Math.max(0,-aim.dir.y);
        delta.set(0,1.65-.1*lean,(-.13-.22*lean)/hips.parent.scale.z)
          .sub(hips.position).applyQuaternion(inverse.copy(hips.quaternion).invert())
          .sub(chest.position).applyQuaternion(inverse.copy(chest.quaternion).invert());
        delta.addScaledVector(dir,heavy?.46:.54).addScaledVector(side,heavy?.28:.23)
          .addScaledVector(up,heavy?-.38:-.34);
        goal.lerp(delta,pov);
      }
      // Share the reach between shoulders when the support grip would
      // otherwise run past the left glove, particularly on a cross-body shot.
      support.copy(gun.grip).applyQuaternion(barrel);
      delta.copy(goal).add(support).sub(left.arm.position);
      if(delta.length()>.699) goal.addScaledVector(delta,assist*(1-pov)*(.699/delta.length()-1));
      // In first person the weapon keeps its place in the view; pulled back
      // to what the arm can reach it would fill the picture on looking up.
      delta.subVectors(goal,right.arm.position);
      if(pov<.5) delta.clampLength(.236,.696);
      goal.copy(right.arm.position).add(delta)
        .addScaledVector(dir,-kick*(heavy?.069:.037)).addScaledVector(up,kick*(heavy?.026:.021));
      position.lerp(goal,lift);
      const arc=4*lift*(1-lift);
      position.x+=arc*(heavy?.31:.115);
      position.y+=arc*(heavy?.105:.09);
      position.z-=arc*(heavy?.06:.085);
      quaternion.slerp(barrel,heavy?lift:smoothstep(on,.4,1));
    }
    reach(right,position,take);
    support.copy(gun.grip).applyQuaternion(quaternion).add(position);
    reach(left,support,assist*smoothstep(on,.49,.93));
  }
  return {pose,reach,get active(){return active;}};
}
