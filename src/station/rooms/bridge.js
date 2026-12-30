import * as F from '../fittings.js';
import * as THREE from 'three';
import { PI,H,TAU,D,signs,ink,caseBlue,steel,white,cream,brass,fire,red,cyan,blue,mint,amber,V,I,M,P,radial,sequence,B,C,O,T,ring,block,drum,beam,cable,merged,rotor,item,screen,keys,chair,consoleDesk,deck,rack,gun,black,alloy,vent,stud,inset } from './instruments.js';

// Treads and coamings meet the deck directly. Leave out their hidden
// bottom faces where the curved runs overlap at floor level.
function floorBlock(k,f,x,y,z,w,h,d,c) {
  const box=new THREE.BoxGeometry(w,h,d), m=M(f,x,y,z);
  box.setIndex(Array.from(box.index.array).filter(i=>box.attributes.normal.getY(i)>=0));
  k.put(box,m,c);
  k.solid(m,w/2,h/2,d/2);
}

function hologram(k,base) {
  drum(k,base,.095,2.1,.19,ink,0,56);
  drum(k,base,.47,1.49,.62,caseBlue);
  k.cyl(M(base,0,.817),1.48,2.22,.31,steel,0,48);
  drum(k,base,.989,2.34,.235,ink,0,56);
  C(k,base,0,1.116,0,1.935,.036,0x1b3555,.4,56);
  ring(k,base,1.136,1.93,.031,cyan,1.1,56);
  ring(k,base,.955,2.351,.036,amber,.85,56);
  // Optical bed. Radial scales are grouped around the four projector
  // stations with a separate track for the fine graduations.
  for(const r of [.49,1.036,1.551])
    ring(k,base,1.14,r,.008,0x3371a2,.49,48);
  sequence(80,i=>{
    const f=radial(base,i,80,1.786);
    B(k,f,0,1.141,0,i%5?.016:.033,.011,i%5?.066:.136,i%5?steel:cyan,.57);
  });
  sequence(20,i=>{
    const f=radial(base,i,20,2.131);
    B(k,f,0,1.12,0,.55,.062,.243,i%5===0?brass:caseBlue);
    F.bar(k,M(f,0,1.161,0,0,-H,H),.176,.061,.034,i%5===0?amber:cyan,.88);
    for(const s of signs) {
      const up=M(f,s*.222,1.157,0,0,-H);
      stud(k,up,0,0,0,.019);
      inset(k,up,0,0,.005,.019,.006);
      for(let j=0;j<3;j++)
        B(k,f,s*(.092+.042*j),1.152,0,.026,.015,.083,j===1?steel:ink);
    }
    B(k,f,0,1.044,.205,.512,.089,.036,gun);
    for(let j=-2;j<=2;j++)inset(k,f,j*.078,1.043,.229,.051,.035,j?black:alloy);
    if(i%5===0) {
      // Feed trunk from the plinth to each of the four projectors.
      B(k,f,0,.457,-.632,.359,.556,.142,caseBlue);
      for(const s of signs) {
        C(k,f,s*.083,.452,-.541,.047,.584,brass,0,10);
        for(const y of [.271,.583])C(k,f,s*.083,y,-.541,.062,.047,gun,0,8);
      }
      return;
    }
    B(k,f,0,.42,-.633,.3,.49,.108,steel);
    F.bar(k,M(f,0,.427,-.56,0,0,H),.38,.078,.068,cyan,.77);
  });
  const centre=M(base,0,2.59);
  // A tilted, three dimensional miniature system. Thin loops in one draw,
  // with the planets and their moon tracks moving independently of the table.
  const path=[], particles=[], colors=[], coords=[];
  for(let i=0;i<6;i++) {
    const radius=.56+i*.283, tilt=-.36+Math.sin(i*3.1)*.86+i*.13;
    const orbit=(a)=>[radius*Math.sin(a),radius*Math.cos(a)*Math.sin(tilt),radius*Math.cos(a)*Math.cos(tilt)];
    sequence(96,j=>path.push(...orbit(j*TAU/96),...orbit((j+1)*TAU/96)));
    coords.push(orbit);
  }
  const lines=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(path,3));
  k.live(new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:0x79ceff,transparent:true,opacity:.72})),centre);
  const planets=Array.from({length:6},(_,i)=>new THREE.SphereGeometry([.058,.092,.127,.069,.21,.111][i],28,16));
  const orbs = merged(k,b=>{
    for(const [i,g] of planets.entries()) b.put(g,I,[amber,white,cyan,fire,0xf5c38b,blue][i]);
  },new THREE.MeshBasicMaterial({vertexColors:true}));
  const attr=orbs.geometry.attributes.position, original=attr.array.slice();
  k.live(orbs,centre,(dt,t)=>{
    let offset=0;
    coords.forEach((orbit,i)=>{
      const p=orbit(i*5.7+t*.71/(1+i*.7)), count=planets[i].index.count*3;
      for(let j=0;j<count;j++) attr.array[offset+j]=original[offset+j]+p[j%3];
      offset+=count;
    });
    attr.needsUpdate=true;
  });
  orbs.frustumCulled=false;
  sequence(2000,i=>{
    const a=2.4*i,r=1.5+Math.sin(i*7.58)*.122,y=Math.sin(i*2.27)*.053;
    particles.push(Math.sin(a)*r,y+Math.cos(a)*.12,Math.cos(a)*r);
    colors.push(.23,.45+i%3*.13,1);
  });
  const dust=new THREE.BufferGeometry();
  dust.setAttribute('position',new THREE.Float32BufferAttribute(particles,3));
  dust.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const belt=k.live(new THREE.Points(dust,new THREE.PointsMaterial({vertexColors:true,size:.021})),centre);
  k.tick((dt,t)=>belt.rotation.y=t*.04);
  const glow=k.glow(0xff912d,.19);
  rotor(k,centre,b=>{
    for(const r of [.337,.409,.5,.68])O(b,I,0,0,0,r,r,r,white,0,16);
  },()=>0,glow);
  O(k,centre,0,0,0,.32,.32,.32,0xffce73,2,20);
  const projector=k.live(new THREE.Mesh(new THREE.CylinderGeometry(.28,1.83,1.43,40,1,true),k.glow(0x2aafff,.093)),M(base,0,1.86));
  k.tick((dt,t)=>projector.material.opacity=.8+.14*Math.sin(t*5));
  k.light(centre,cyan,2.3,6);
  k.spot('map',M(base,0,1.22,1.7),2,'Open star map',null);
}

function wallChart(k,f,ship) {
  block(k,f,0,0,-.17,5.68,3.54,.36,ink);
  for(const s of signs){
    B(k,f,s*2.84,0,.05,.116,3.58,.22,steel);
    F.bar(k,M(f,s*2.84,.93,.188,0,0,H),1.35,.064,.067,amber,.92);
    B(k,f,0,s*1.76,.062,5.53,.1,.132,caseBlue);
  }
  for(const s of signs) {
    for(let j=-2;j<=2;j++) {
      const x=j*1.082;
      B(k,f,x,s*1.686,.051,1.057,.068,.094,gun);
      for(const d of signs)stud(k,f,x+d*.482,s*1.686,.104,.019);
    }
    for(const y of [-1.512,-.756,0,.756,1.512]) {
      B(k,f,s*2.744,y,.067,.059,.699,.088,caseBlue);
      B(k,f,s*2.742,y,.113,.028,.394,.021,alloy);
    }
  }
  k.screen(M(f,0,0,.06),5.41,3.27,(g,w,h,t)=>{
    const fill=(x,y,a,b,c)=>{g.fillStyle=c; g.fillRect(x,y,a,b);};
    const ellipse=(x,y,a,b,c,sw=2)=>{
      g.lineWidth=sw; g.strokeStyle=c; g.beginPath(); g.ellipse(x,y,a,b,0,0,TAU); g.stroke();
    };
    const ice='#68dafa', gold='#ffb05b', dim='#235674';
    fill(0,0,w,h,'#071931');
    for(let i=0;i<w;i+=22)for(let j=0;j<h;j+=22)fill(i,j,2,2,dim);
    if(ship){
      // Longitudinal system cutaway, coolant trunk, arrays, pressure rings.
      fill(57,147,326,14,dim);
      for(const [x,r] of [[65,18],[101,23],[160,14],[217,13],[260,13],[305,11],[350,20],[381,10]]) {
        fill(x,154-r,14,2*r,ice); fill(x+3,154-r+3,8,r*2-6,dim);
      }
      for(const s of signs) {
        for(const [x,r] of [[163,82],[265,48]]){
          fill(x,154,5,r*s,ice); ellipse(x+3,154,12,r,ice,4);
        }
        fill(222,154,4,s*128,gold);
        for(let i=0;i<5;i++) fill(196,154+s*(74+i*11),57,9*s,dim);
        fill(164,154+82*s,104,2,gold);
        for(let i=0;i<3;i++) fill(24,128+i*21,35,10,dim);
      }
      fill(64+(t*41)%319,100,2,108,gold);
    } else {
      for(let i=1;i<=5;i++)ellipse(212,154,i*34,i*25,dim);
      for(let i=0;i<170;i++){
        const a=i*3.21,r=12+158*(i/170);
        const x=212+Math.cos(a+r*.021)*r,y=154+Math.sin(a+r*.021)*r*.72;
        fill(x,y,3,3,ice);
        if(i%17===2) ellipse(x,y,6+Math.sin(t),6+Math.sin(t),gold);
      }
      g.strokeStyle=gold; g.lineWidth=2; g.beginPath();g.moveTo(212,154);
      g.lineTo(212+170*Math.cos(t*.32),154+125*Math.sin(t*.32));g.stroke();
    }
    for(let i=0;i<13;i++){
      fill(412,32+i*20,81,8,dim); fill(412,32+i*20,49+27*Math.sin(i*i+t),8,i%4?ice:gold);
    }
    fill(12,9,92,4,gold);fill(110,9,382,4,dim);
  },{px:512,hz:5});
}

export function command(k,st) {
  hologram(k,k.at(0,-7.33,0));
  const port=0x5bcaff,star=0xffac5a;
  // Two banks on either side of the plot. Low front row, raised outer
  // row with its own coaming, foot lights and angled display repeaters.
  for(const s of signs) {
    const trim=s>0?star:port;
    for(const [a,count,r,y,pitch] of [[74,3,6.53,.19,24],[63,6,9.81,1.02,16]]) {
      for(let i=0;i<count;i++){
        const deg=s*(a+pitch*i);
        const f=deck(k,deg,r,y,pitch,r>8?3.29:2.79,y);
        F.bar(k,M(f,0,0,r>8?-1.65:-1.4,PI),1.97,.065,.044,trim,.85);
        if(r>8){
          B(k,f,0,.014,-1.62,2.27,.55,.096,ink);
          for(let j=0;j<4;j++)B(k,f,0,.2-.11*j,-1.69,1.69,.041,.046,steel);
          F.bar(k,M(f,0,.402,-1.651,PI),2.11,.041,.047,trim,.93);
          for(const d of signs){
            const plate=M(f,d*.948,.013,-1.682,PI);
            B(k,plate,0,0,0,.126,.448,.056,gun);
            for(const h of [-.154,.154]) stud(k,plate,0,h,.034,.023);
          }
        }
        const g=k.pol(deg,r-.63,y);
        if(i!==3 || r<8){
          consoleDesk(k,g,i%2?1.82:2.03,cyan,(i+(s>0?2:0))%4);
          chair(k,M(g,0,0,1.25),trim);
        } else {
          rack(k,M(g,0,.83,0),1.76,1.66,trim,5);
          screen(k,M(g,0,1.975,.15,0,-.17),1.44,.59,0);
        }
        if(i%2===0)k.light(M(g,0,2.36,.63),i===2?cream:0x9bdcff,1.13,4.2);
      }
    }
    for(let j=0;j<5;j++){
      const f=k.pol(s*(45+j*2.11),9.62,.092+j*.09);
      k.solid(f,.173,.092+j*.09,1.29);
      F.stair(k,M(f,0,.092+j*.09,0,-s*H),2.58,.354,.184+j*.18,.184,caseBlue,amber,.95,s/9.62);
    }
    wallChart(k,k.pol(s*29,11.44,4.44,PI),s>0);
    for(const a of [15,30,45]) rack(k,k.pol(s*a,11.61,1.21,PI),2.02,2.42,trim,6);
    k.light(k.pol(s*27,9.64,4.29),port,1.32,5);
    // Suspended secondary navigation instruments for free fall.
    for(const a of [54,92,130,168]) {
      const f=k.pol(s*a,9.04,7.3,PI,.21);
      screen(k,f,2.53,1.31,Math.floor(a/38)%4);
      for(const x of [-1.12,1.12]) {
        B(k,f,x,1.04,-.15,.122,1.5,.205,steel);
        B(k,f,x,-.74,0,.11,.44,.2,brass);
      }
      k.rail(M(f,-1.12,-.91,.158,PI),M(f,1.12,-.91,.158,PI),trim,.128);
      k.solid(f,1.36,.71,.12);
    }
  }
  // Observatory coaming and radiating ribs between window frames.
  sequence(11,i=>{
    const f=k.pol(55+i*25,11.704,0,PI);
    floorBlock(k,f,0,1.44,.01,4.65,2.88,.41,caseBlue);
    B(k,f,0,2.8,.22,4.26,.092,.093,steel);
    for(const s of signs) {
      B(k,f,s*1.03,1.58,.23,1.93,1.78,.086,ink);
      for(const d of signs) {
        B(k,f,s*1.03+d*.907,1.56,.277,.054,1.565,.046,gun);
        for(const y of [.872,2.248])stud(k,f,s*1.03+d*.907,y,.306,.019);
      }
      for(let j=0;j<5;j++) inset(k,f,s*1.03+(j-2)*.283,2.256,.279,.211,.039,steel);
      for(let j=0;j<4;j++)B(k,f,s*1.03,1+j*.33,.29,1.73,.131,.075,steel);
    }
    if(i<10) {
      const g=k.pol(67.5+i*25,11.801,4.5,PI);
      B(k,g,0,0,0,.298,9,.418,steel);
      F.bar(k,M(g,0,.7,.231,0,0,H),3.46,.135,.074,cyan,.92);
      beam(k,g,[0,3.22,.18],[0,4.45,3.76],.318,.354,caseBlue);
    }
  });
  // Captain's command island with a split handrail and a guarded alarm.
  const f=k.at(0,8.99,0);
  drum(k,f,.58,2.27,1.16,caseBlue);
  ring(k,f,.89,2.266,.045,brass);
  C(k,f,0,1.17,0,2.19,.06,steel,0,40);
  k.post(M(f,0,1.17),2.19,.03);
  // Segmented skirt around the captain's turntable. Each handrail
  // terminates in a saddle and a deck flange.
  sequence(20,i=>{
    const g=radial(f,i,20,2.242);
    B(k,g,0,.48,0,.564,.664,.089,gun);
    B(k,g,0,.475,.049,.513,.596,.039,caseBlue);
    if(i%4===0)vent(k,g,0,.52,.074,.374,.321);
    else for(const s of signs) {
      B(k,g,s*.156,.484,.075,.037,.459,.028,steel);
      for(const y of [.226,.721])stud(k,g,s*.208,y,.074,.015);
    }
    B(k,g,0,1.032,.024,.467,.076,.056,ink);
    F.bar(k,M(g,0,1.032,.057),.379,.029,.017,i%5?steel:amber,i%5?0:.78);
  });
  chair(k,M(f,0,1.2,.09),red);
  for(const s of signs) {
    const g=M(f,s*.981,1.2,-.398,-s*.77);
    consoleDesk(k,g,1.074,cyan,s<0?2:0);
    for(let j=0;j<4;j++) {
      const p=radial(f,s*(j+.5),12,2.072,1.2);
      B(k,p,0,.45,0,.05,.9,.064,steel);
      C(k,p,0,.028,0,.096,.073,gun,0,10);
      C(k,p,0,.089,0,.052,.095,alloy,0,10);
      F.casting(k,M(p,0,.849,0),.095,.089,.094,gun);
    }
  }
  T(k,M(f,0,2.1,0,0,H,-PI/12),2.072,.043,brass,0,24,7*PI/6);
  const alarm=M(M(f,.981,1.2,-.398,-.77),.34,1.12,.21);
  F.carrier(k,M(alarm,0,-.036,0,0,-H),.347,.354,.068);
  F.push(k,M(alarm,0,.053,0,0,-H),.145,.116,fire,.95);
  T(k,M(alarm,0,.068,0,0,H),.165,.021,white,0,12);
  for(const s of signs) {
    F.casting(k,M(alarm,s*.158,.042,0),.03,.072,.054,gun);
    F.casting(k,M(alarm,0,.043,s*.158),.054,.072,.03,gun);
  }
  k.spot('alert',M(f,1.58,1.98,-.39),1.74,'Toggle red alert',ctx=>{
    const on=st.u.uAlarm.value===0;
    st.u.uAlarm.value=on?1:0; st.u.uDim.value=on?.21:1;
    ctx.tone(on?320:640,.93,.13,'triangle',on?640:320);
    ctx.toast(on?'Red alert':'Normal lighting restored');
  });
  k.light(M(f,0,4,-.54),cream,1.43,5);
  for(let j=0;j<6;j++){
    const p=M(f,2.36+.316*(5-j),0,0);
    k.solid(M(p,0,.1*(j+1),0),.156,.1*(j+1),.735);
    F.stair(k,M(p,0,.2*(j+1),0,H),1.47,.316,.2*(j+1),.2,caseBlue,amber,.95);
  }
  item(k,'mug',M(f,-.68,2.55,-.24),red); item(k,'chip',k.pol(106,7.53,1.41),brass);
  item(k,'probe',k.pol(162,5.82,1.93)); item(k,'reel',k.pol(-55,8.35,2.64),blue);
}

