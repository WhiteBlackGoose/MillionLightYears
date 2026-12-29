import { survey, spread, drawScope } from '../../combat/scope.js';
import * as THREE from 'three';
import { PI, H, signs, ink, caseBlue, steel, white, cream, brass, fire, red, cyan, blue, mint,
  amber, V, I, M, radial, sequence, B, C, O, T, ring, block, drum, beam, merged, rotor, item, screen, consoleDesk, rack, gun, black, alloy, stud, inset, disc, pad, lamps, toggle } from './instruments.js';
import { of, METAL, SATIN, PLASTIC, SOFT, RUBBER, CERAMIC, PAINT, POWDER } from '../surface.js';

import { turned, vial, loom, strip } from './research.js';

// High-voltage switchgear. Above each isolator, a climbing discharge
// between two divergent electrodes shows which circuit just opened.
export function power(k) {
  const yellow=0xffc333;
  const f=k.pol(180,6.39,0,PI);
  const pivots=[], state=[false,true,false];
  let discharge=0, selected=1;
  for(let i=0;i<3;i++){
    const g=k.pol(180+(i-1)*15,6.53,0,PI);
    block(k,g,0,2.447,-.143,1.58,4.894,.61,caseBlue);
    B(k,g,0,1.407,.176,1.436,2.53,.129,of(POWDER,0xe3aa38));
    B(k,g,0,1.44,.259,1.219,1.74,.083,ink);
    for(let j=0;j<5;j++) B(k,g,0,.183+j*.07,.251,1.172,.04,.05,ink);
    for(const s of signs) {
      B(k,g,s*.362,1.48,.303,.21,1.52,.045,of(PLASTIC,0x354153));
      inset(k,g,s*.362,1.48,.331,.122,1.41,black);
      C(k,g,s*.362,1.48,.384,.071,1.316,brass);
      for(const y of [.864,2.079])for(const x of signs)stud(k,g,s*.362+x*.111,y,.478,.02,gun);
      for(const y of [.864,2.079])B(k,g,s*.362,y,.377,.317,.263,.19,steel);
      beam(k,g,[s*.125,2.88,.261],[s*.463,4.346,.261],.052,.074,brass);
      for(let j=0;j<3;j++)C(k,g,s*.125,2.754+j*.112,.26,.119,.078,of(CERAMIC,white),0,20);
      strip(k,M(g,s*.609,3.664,.162,0,0,H),1.538,amber,.51);
    }
    const p=M(g,0,1.396,.413);
    C(k,M(p,0,0,0,0,0,H),0,0,0,.098,1.033,of(METAL,0x465269),0,20);
    for(const s of signs) {
      B(k,p,s*.484,0,-.038,.106,.304,.194,white);
      C(k,M(p,s*.484,0,.071,0,H),0,0,0,.049,.097,ink,0,6);
      k.rail(M(g,s*.677,.639,.342,PI),M(g,s*.677,2.214,.342,PI),steel);
      loom(k,g,[[s*.358,2.13,.377],[s*.358,2.409,.35],[s*.125,2.531,.258],[s*.125,2.828,.258]],.042,ink);
    }
    for(let j=0;j<7;j++)B(k,M(g,(j-3)*.153,2.453,.264,0,0,-.51),0,0,0,.079,.208,.051,ink);
    lamps(k,g,0,1.992,.301,3,i,amber);
    for(const s of signs)toggle(k,M(g,.138*s,.932,.301),s>0);
    const lever=k.live(merged(k,b=>{
      for(const s of signs)B(b,I,s*.341,0,.175,.094,.133,.432,steel);
      pad(b,I,0,0,.396,.942,.184,.153,of(SOFT,0xcd4824),.049);
      for(const s of signs) {
        for(let j=0;j<5;j++) B(b,I,s*(.168+.034*j),0,.473,.016,.103,.015,of(SOFT,0xa13119));
        disc(b,I,s*.399,0,.476,.039,.028,gun);
        stud(b,I,s*.399,0,.495,.019,alloy);
      }
      pad(b,I,0,0,.481,.242,.052,.036,of(PLASTIC,white),.012,true);
    }),p);
    lever.rotation.reorder('YXZ'); // about the cabinet's own axis, whichever way it faces
    lever.rotation.x=state[i]?-.96:.96;
    pivots.push(M(g,0,2.952,.28));
    k.tick(dt=>lever.rotation.x+=((state[i]?-.96:.96)-lever.rotation.x)*Math.min(1,dt*14));
    k.spot('breaker'+i,p,1.43,'Throw breaker',ctx=>{
      selected=i; state[i]=!state[i]; discharge=1.71;
      ctx.tone(88,.28,.127,'square',47);ctx.tone(1700,.23,.033,'triangle',182);
      ctx.toast('Bus '+(i+1)+(state[i]?' connected':' isolated'));
    });
    screen(k,M(g,0,4.649,.259),1.111,.394,i===1?3:1,yellow);
    k.light(M(g,0,3.826,1.091),0xffcf82,.87,4);
  }
  const arc=merged(k,b=>{
    for(let i=0;i<12;i++){
      const point=j=>[j/6-1,j===0||j===12?0:.144*Math.sin(22*j),0];
      beam(b,I,point(i),point(i+1),.061,.051,white);
    }
  },k.glow(0xaaeeff,2.91));
  k.live(arc,f,(dt,t)=>{
    discharge=Math.max(0,discharge-dt);
    const a=discharge?1-discharge% .57/.57:.065+.018*Math.sin(t*23);
    arc.position.setFromMatrixPosition(pivots[selected]); arc.position.y+=a*1.315;
    arc.scale.set(.141+a*.311,.62+.41*Math.sin(69*t),.77);
  });
  for(const s of signs){
    const g=k.pol(s*146,6.391,0,PI);
    // Stacked ceramic feedthroughs and copper buses.
    drum(k,g,.386,.539,.772,ink);
    drum(k,g,1.24,.28,1.29,brass);
    for(let i=0;i<6;i++) C(k,g,0,.862+i*.164,0,.46,.089,of(CERAMIC,white),0,32);
    C(k,g,0,1.795,0,.351,.126,of(PAINT,fire),0,28);
    for(const x of [-.192,.192]){
      const p=k.pol(s*64,6.67,0,PI);
      C(k,p,x,2.76,0,.147,5.52,x<0?alloy:brass,0,20);
      for(const y of [.67,2.91,4.92])C(k,p,x,y,0,.174,.165,ink);
    }
    // Battery modules recessed under the portholes.
    for(const deg of [44,133]){
      const p=k.pol(s*deg,6.514,0,PI);
      block(k,p,0,.772,0,2.534,1.544,.551,ink);
      for(let i=0;i<6;i++){
        const x=(i-2.5)*.406;
        B(k,p,x,.773,.318,.341,1.238,.142,i%2?steel:white);
        B(k,p,x,1.06,.412,.212,.455,.072,of(PLASTIC,ink));
        lamps(k,p,x,1.198,.448,3,i%4-1,i?mint:amber);
        for(let j=0;j<6;j++)inset(k,p,x,.921+j*.035,.453,.139,.014,steel);
        B(k,p,x,.626,.396,.264,.099,.054,gun);
        B(k,p,x,.635,.424,.202,.048,.033,of(SOFT,black));
        for(const y of [.316,1.343])stud(k,p,x,y,.394,.021,gun);
      }
    }
    rack(k,k.pol(s*112,6.649,1.937,PI),1.133,3.874,fire,8);
    for(let j=0;j<3;j++){
      const r=5.187+j*.204;
      T(k,M(k.at(0,0,5.744),0,0,0,0,H,s===1?0:PI),r,.083,of(RUBBER,[ink,fire,brass][j]),0,48,PI);
      const p=k.pol(s*148,r,5.744,PI);
      loom(k,p,[[0,0,0],[0,-.52,0],[s*1.41,-.546,-.33],[s*1.65,-1.03,-1.45]],.08,[ink,fire,brass][j]);
    }
    for(const a of [7,52,84,119,164]) B(k,k.pol(a*s,5.4,5.816),0,0,0,.179,.39,.933,steel);
  }
  const solar=k.pol(21,6.488,0,PI);
  consoleDesk(k,solar,1.83,yellow,2);
  k.spot('solar',M(solar,0,1.205,.496),1.72,'Solar arrays',null);
  const q=k.pol(-18,6.58,0,PI);
  rack(k,M(q,0,1.244),2.026,2.488,yellow);
  // Mirror of the two array wings on a local sun-angle indicator.
  rotor(k,M(solar,0,2.683,.079,0,H),b=>{
    O(b,I,0,0,0,.193,.193,.193,yellow);
    B(b,I,0,0,0,1.81,.06,.045,steel);
    for(const s of signs)for(let i=0;i<4;i++)B(b,I,s*(.337+i*.164),0,0,.141,.064,.412,blue);
  },t=>.39*Math.sin(t*.51));
  C(k,M(solar,0,2.681,-.201,0,H),0,0,0,.104,.641,steel);
  k.light(M(solar,0,2.21,.721),cream,1,3);
  item(k,'driver',M(solar,.55,1.414,.343),yellow);
  item(k,'reel',k.pol(172,5.45,1.77),fire);item(k,'nut',k.pol(114,5.666,2.3),steel);
}

function surveyGlobe(k,g) {
  const p=[],colors=[];
  sequence(7600,i=>{
    const y=1-(2*i+1)/7600,r=Math.sqrt(1-y*y),a=2.399963*i;
    p.push(r*Math.cos(a),y,r*Math.sin(a)); colors.push(0,0,0);
  });
  const pointGeo=new THREE.BufferGeometry();
  pointGeo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  pointGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const globe=new THREE.Points(pointGeo,new THREE.PointsMaterial({vertexColors:true,size:.033}));
  let seed;
  k.live(globe,g,(dt,t,ctx)=>{
    globe.rotation.y=t*.169;
    const next=ctx.planet?.P?.seed??2;
    if(next===seed)return;
    seed=next;
    const c=pointGeo.attributes.color;
    for(let i=0;i<c.count;i++){
      const x=p[3*i],y=p[3*i+1],z=p[3*i+2];
      const h=Math.sin(6*x+seed)+Math.cos(8*y-5*x)+Math.sin(z*12+y*5)+.39*Math.sin(24*z+29*x);
      if(Math.abs(y)>.9)c.setXYZ(i,.71,.95,1);
      else if(h>.35)c.setXYZ(i,.11+.08*h,.83,.5);
      else c.setXYZ(i,.034,.206,.84);
    }
    c.needsUpdate=true;
  });
  O(k,g,0,0,0,.945,.945,.945,0x0b2654,.52,20);
  T(k,M(g,0,0,0,0,0,.41),1.166,.021,brass);
  T(k,M(g,0,0,0,0,H,.41),1.13,.013,mint,.8);
}

export function science(k) {
  const base=k.pol(193,6.135,0,PI);
  drum(k,base,.549,.787,1.098,caseBlue);
  C(k,base,0,1.079,0,.898,.189,of(CERAMIC,white),0,48);
  ring(k,base,1.182,.659,.009,mint,.68,48);
  surveyGlobe(k,M(base,0,2.396));
  C(k,base,0,1.203,0,.081,.224,brass);
  for(const s of signs){
    const p=k.pol(180+s*14,7.199,0,PI);
    B(k,p,0,2.283,-.105,2.36,4.566,.277,steel);
    for(let i=0;i<6;i++) B(k,p,(i-2.5)*.371,2.302,.067,.312,4.16,.193,i%2?white:caseBlue);
    screen(k,M(p,0,4.251,.217,0,.16),2.021,1.004,s>0?0:1);
    for(const x of [-.87,.87])B(k,p,x,3.588,.224,.054,.492,.053,blue);
    k.rail(M(p,-.87,3.408,.341,PI),M(p,.87,3.408,.341,PI),brass);
    const q=k.pol(180+s*27,7.069,0,PI);
    for(const x of [-.203,.203]){
      C(k,q,x,2.761,0,.137,5.522,x>0?of(POWDER,white):of(PAINT,blue),0,20);
      for(let j=0;j<4;j++)B(k,q,x,.522+j*1.51,-.092,.32,.153,.68,steel);
    }
  }
  rack(k,k.pol(180,7.133,2.374,PI),.924,4.748,mint,8);
  k.post(M(base,0,2.346),1.138,1.142);
  screen(k,M(base,0,.693,.784,0,-.201),.933,.442,2,mint);
  k.light(M(base,0,3.324,1.336),mint,1.11,5);
  const f=k.pol(165,6.089,0,PI);
  drum(k,f,.693,1.113,1.386,of(POWDER,0x8597a4),0,56);
  C(k,f,0,1.385,0,1.227,.113,of(SATIN,0x394659),0,56);
  turned(k,f,[[1.23,1.35],[1.23,1.432],[1.213,1.458],[1.06,1.458],[1.048,1.439]],of(POWDER,white),56);
  for(const y of [.187,1.176])ring(k,f,y,1.122,.048,of(PAINT,blue),0,56);
  for(const r of [.49,.568,1.016])ring(k,f,1.444,r,.011,gun,0,48);
  for(const x of [-.86,.86])B(k,f,x,1.653,-.769,.071,.617,.092,caseBlue);
  for(let j=0;j<24;j++){
    const p=radial(f,j,24,1.164);
    stud(k,M(p,0,1.464,0,0,-H),0,0,0,.018,gun);
    if(j%6===3){
      B(k,p,0,1.663,0,.091,.456,.067,steel);
      pad(k,p,0,1.92,0,.15,.142,.135,of(PLASTIC,caseBlue),.025);
      stud(k,p,0,1.92,.073,.023,alloy);
    }
    if(j<2||j>22)continue;
    const plate=M(p,0,.644,-.058);
    B(k,plate,0,0,0,.256,.804,.062,of(POWDER,0xc0cfd2));
    for(let i=0;i<6;i++)inset(k,plate,0,-.294+i*.045,.036,.154,.019,black);
    stud(k,plate,0,.336,.036,.016,gun);
    if(j%4===0)lamps(k,plate,0,.171,.031,3,j%3);
  }
  ring(k,f,1.94,1.164,.054,of(SATIN,0x506178),0,64);
  screen(k,M(f,0,.88,1.117,0,-.17),1.052,.416,1);
  let speed=.39, angle=0, drive=0;
  rotor(k,M(f,0,1.64),b=>{
    C(b,I,0,0,0,.327,.4,of(SATIN,0x6a8296),0,40);
    turned(b,I,[[.337,.098],[.337,.182],[.305,.213],[.232,.213],[.232,.19]],of(POWDER,white),40);
    C(b,I,0,.218,0,.219,.073,of(PLASTIC,caseBlue),0,32);
    C(b,I,0,.255,0,.13,.027,alloy,0,24);
    C(b,I,0,.273,0,.075,.038,gun,0,6);
    sequence(8,i=>{
      const g=radial(I,i,8,.742);
      const h=M(g,0,0,.059,0,-.3);
      for(const s of signs) {
        beam(b,g,[s*.072,.061,-.462],[s*.165,-.006,.063],.066,.099,steel);
        stud(b,M(g,s*.112,.087,-.262,0,-H),0,0,0,.02,gun);
      }
      for(const s of signs)C(b,M(g,s*.191,0,.059,0,0,H),0,0,0,.039,.073,alloy);
      turned(b,M(h,0,-.046),[[.148,-.089],[.185,-.064],[.185,.018],[.196,.036],[.196,.055],[.151,.055],[.151,-.074]],of(SATIN,0x48576a),32);
      turned(b,M(h,0,-.046),[[.183,.041],[.183,.067],[.168,.078],[.139,.078],[.139,.041]],of(RUBBER,black),28);
      vial(b,M(h,0,-.116),.133,.364,i,true);
    });
  },(t,dt)=>{
    drive=Math.max(0,drive-dt);
    speed+=((drive?9:.39)-speed)*dt*1.7;
    angle+=speed*dt; return angle;
  });
  k.post(M(f,0,1.667),1.152,.288);
  k.spot('spin',M(f,0,1.23,1.072),1.648,'Spin samples',ctx=>{
    drive=drive?0:7; ctx.tone(drive?125:922,1.84,.077,'sine',drive?922:125);
    ctx.toast(drive?'Centrifuge accelerating':'Coasting down');
  });
  for(const s of signs){
    // Colour-coded cryogenic specimen sleeves, supplied from overhead.
    const g=k.pol(s*24,7.011,0,PI);
    block(k,g,0,2.561,-.179,1.59,5.122,.487,caseBlue);
    for(let i=0;i<3;i++){
      const x=.461*(i-1);
      C(k,g,x,1.879,.132,.197,3.226,of(POWDER,white),0,24);
      for(let j=0;j<7;j++)C(k,g,x,.494+j*.444,.132,.208,.114,j===5?of(PLASTIC,[mint,blue,amber][i]):steel,0,24);
      loom(k,g,[[x,3.47,.137],[x,3.945,.132],[x+s*.671,4.536,.271],[x+s*.751,5.942,.302]],.059,steel);
    }
    for(const a of [45,135]){
      const p=k.pol(a*s,6.98,0,PI);
      block(k,p,0,.761,0,2.837,1.522,.617,white);
      for(const x of [-.905,0,.905]){
        B(k,p,x,.792,.326,.823,1.227,.109,steel);
        B(k,p,x,1.082,.397,.287,.06,.067,ink);
        lamps(k,p,x,.379,.381,3,x>0?-1:0);
        B(k,p,x,1.099,.437,.241,.027,.039,of(SOFT,gun));
      }
      k.rail(M(p,-1.236,1.439,.413,PI),M(p,1.236,1.439,.413,PI),blue);
      // Slanted spectrometer displays above the glass.
      screen(k,M(p,0,4.964,.24,0,.34),2.49,.915,a===45?1:3);
      for(const x of [-1.12,1.12])B(k,p,x,5.312,-.11,.105,1.409,.42,steel);
    }
    rack(k,k.pol(s*117,7.131,2.011,PI),1.32,4.022,mint,8);
    k.light(k.pol(90*s,6.36,3.835),cyan,1.08,4.5);
    for(let i=0;i<5;i++){
      const p=k.pol(180+s*(i+.54)*10,5.676,5.599,PI);
      B(k,p,0,.142,0,.873,.573,.857,steel);
      for(const z of [-.141,.141])strip(k,M(p,0,-.145,z,0,H),.708,i%2?white:mint);
    }
  }
  item(k,'sample',k.pol(151,5.71,2.154),mint);item(k,'sample',k.pol(-131,6.922,1.731),red);
  item(k,'probe',k.pol(-171,4.621,2.129));item(k,'chip',k.pol(-36,6.337,1.919),blue);
}

export function defence(k) {
  const f=k.pol(180,5.311,0,PI);
  drum(k,f,.554,.749,1.108,caseBlue);
  C(k,f,0,1.09,0,.901,.145,steel,0,48);
  ring(k,f,1.171,.748,.01,fire,.78,48);
  screen(k,M(f,0,.738,.727,0,-.224),.966,.463,0,0xff7847);
  const centre=M(f,0,2.276);
  // The ship as it lies in space, and round it whatever flies near, each at
  // its true bearing (combat/scope.js). Red and blinking: a hostile is close.
  const heart=new THREE.Matrix4().setPosition(V().setFromMatrixPosition(centre));
  let pulse=0,sight=survey([]),wait=0,ping=0,blink=false;
  const vessel=merged(k,b=>{
    C(b,I,0,0,0,.02,.5,white,0,8);
    for(const [y,r] of [[-.136,.04],[.005,.027],[.174,.036]])C(b,I,0,y,0,r,.038,amber,0,8);
    for(const [y,r] of [[-.069,.132],[.103,.077]])ring(b,I,y,r,.012,white,0,24);
    B(b,I,0,.042,0,.47,.012,.013,brass);
    for(const x of [-.21,.21])B(b,I,x,.042,0,.068,.152,.013,blue);
  });
  k.live(vessel,heart);
  const panel=new THREE.IcosahedronGeometry(.936,2);
  const shell=k.live(new THREE.LineSegments(new THREE.EdgesGeometry(panel),new THREE.LineBasicMaterial({color:0xff6937,transparent:true,opacity:.35})),heart);
  const shield=k.live(new THREE.Mesh(panel,k.glow(0xffffff,.1)),heart);
  const MAX=48,blips=k.live(new THREE.InstancedMesh(new THREE.OctahedronGeometry(.03),new THREE.MeshBasicMaterial({color:0xffffff}),MAX),heart);
  blips.frustumCulled=false;blips.setColorAt(0,new THREE.Color());blips.count=0;
  const stems=k.live(new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0x9fd8ff,transparent:true,opacity:.35})),heart);
  stems.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(MAX*6),3).setUsage(THREE.DynamicDrawUsage));stems.frustumCulled=false;
  const m4=new THREE.Matrix4(),tint=new THREE.Color(),one=new THREE.Quaternion(),big=V(),place=V();
  k.tick((dt,t,ctx)=>{
    pulse=Math.max(0,pulse-dt);blink=t*2.6%1<.5;
    if((wait-=dt)<0){
      wait=.1;sight=survey(ctx.contacts?.()||[]);
      const n=blips.count=Math.min(MAX,sight.list.length),line=stems.geometry.attributes.position;
      for(let i=0;i<n;i++){
        const c=sight.list[i];place.set(c.x,c.y,c.z).multiplyScalar(.9*spread(c.d)/(c.d||1));
        blips.setMatrixAt(i,m4.compose(place,one,big.setScalar(c.far?.6:c.hostile?1.25:.85)));
        blips.setColorAt(i,tint.set(c.hostile?0xff2a18:0x58b8ff).multiplyScalar(c.far?.6:c.hostile&&blink?3.2:1.6));
        line.setXYZ(i*2,place.x,place.y,place.z);line.setXYZ(i*2+1,place.x,0,place.z);
      }
      blips.instanceMatrix.needsUpdate=blips.instanceColor.needsUpdate=line.needsUpdate=true;stems.geometry.setDrawRange(0,n*2);
    }
    const red=sight.alarm;
    shell.scale.setScalar(1+.119*pulse);shield.scale.copy(shell.scale);
    shell.material.color.set(pulse?cyan:red?0xff1a0c:sight.hostile?0xffa040:0x3fd8b8);
    shell.material.opacity=pulse?.8:red?(blink?.95:.25):.3;
    shield.material.color.set(pulse?0x1fb0ff:0xff1808);shield.material.opacity=pulse?.5+.3*Math.sin(t*22):red&&blink?1:0;
    if(red&&(ping-=dt)<0&&ctx.person&&ctx.person.p.distanceTo(heart0)<9){ping=1.15;ctx.tone(740,.16,.05,'square',560);}
  });
  const heart0=V().setFromMatrixPosition(centre);
  k.spot('shield',M(f,0,1.183,.913),1.727,'Pulse test shield',ctx=>{
    pulse=2.686;ctx.tone(82,.68,.138,'triangle',615);ctx.tone(692,1.36,.083,'sine',72);
    ctx.toast('Shield test pulse');
  });
  k.light(M(f,0,2.964,.38),fire,1.21,4);
  for(const s of signs){
    const g=k.pol(s*90,6.105,0,PI);
    // Protected gun linking relays sit on the wall outside the car's path.
    block(k,g,0,2.419,-.13,3.31,4.838,.413,caseBlue);
    for(const x of [-1.073,0,1.073]){
      B(k,g,x,1.28,.101,.988,2.164,.175,steel);
      for(let j=0;j<4;j++) {
        const y=.583+j*.452;
        B(k,g,x,y,.245,.799,.313,.155,ink);
        const panel=M(g,x,y,.323);
        toggle(k,M(panel,-.236),j===0);
        lamps(k,panel,.16,.069,0,3,j%3,j===0?amber:mint);
        for(const d of signs) {
          const key=M(panel,.16+d*.072,-.033);
          B(k,key,0,0,.012,.123,.092,.032,gun);
          B(k,key,0,0,.033,.1,.074,.029,of(PLASTIC,d<0?white:0xb74c32));
          stud(k,panel,d*.355,.095,.005,.014,alloy);
        }
      }
    }
    screen(k,M(g,0,3.523,.219),2.561,1.487,3);
    k.screen(M(g,0,3.523,.262),2.4,1.33,(c,w,h,t)=>drawScope(c,w,h,t,sight,blink),{px:384,hz:8,k:1.3});
    k.rail(M(g,-1.417,2.458,.226,PI),M(g,1.417,2.458,.226,PI),fire);
    for(const a of [45,135]){
      const h=k.pol(s*a,5.909,4.18,PI);
      B(k,h,0,0,0,3.36,.959,.526,ink);
      for(let i=0;i<9;i++){
        const plate=M(h,(i-4)*.337,0,.281);
        B(k,plate,0,0,0,.229,.634,.087,i%3===0?of(POWDER,0xb74022):steel);
        for(let j=0;j<6;j++)inset(k,plate,0,.199-j*.052,.049,.169,.028,ink);
        if(i%3===0)strip(k,M(plate,0,-.203,.044),.193,amber);
      }
      k.light(M(h,0,-.313,.524),amber,.89,4);
    }
    const p=k.pol(180+s*15,6.151,2.353,PI);
    block(k,p,0,0,0,.682,4.706,.559,steel);
    for(let i=0;i<6;i++){
      const y=(i-2.5)*.683;
      C(k,p,0,y,.251,.26,.599,of(SATIN,caseBlue),0,24);
      C(k,p,0,y+.151,.251,.268,.108,of(POWDER,fire),0,24);
    }
    loom(k,p,[[0,2,.212],[0,2.334,.42],[s*1.13,2.425,.472],[s*1.53,2.425,.062]],.091,brass);
  }
  for(const s of signs)for(const deg of [66,114,157,23]){
    const f=k.pol(deg*s,6.166,0,PI);
    for(const x of [-.131,.131]){
      C(k,f,x,2.5,0,.104,5,x<0?alloy:brass,0,20);
      for(const y of [.389,1.25,2.713,4.123]) B(k,f,x,y,-.092,.247,.111,.522,caseBlue);
    }
    k.rail(M(f,0,.741,.179,PI),M(f,0,2.665,.179,PI),red);
  }
  rack(k,k.pol(0,6.239,3.643,PI),2.433,1.984,fire,5);
  item(k,'chip',M(f,1.168,1.291,.752),red);item(k,'nut',k.pol(102,5.18,1.79),brass);
  item(k,'driver',k.pol(-95,5.312,2.344),fire);
}

