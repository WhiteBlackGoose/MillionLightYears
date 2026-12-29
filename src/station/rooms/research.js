import * as THREE from 'three';
import { PI,H,TAU,D,signs,ink,caseBlue,steel,white,cream,brass,fire,red,cyan,blue,mint,amber,V,I,M,P,radial,sequence,B,C,O,T,ring,block,drum,beam,cable,merged,rotor,item,screen,keys,chair,consoleDesk,deck,rack } from './instruments.js';

// Ring B utilities follow the curvature, leaving the transit envelope and
// the two rows of built-in lamps clear. Different services use different
// cable trays, bindings and ceiling fixtures.
function overhead(k,col,kind) {
  const l=k.len*.5-.3;
  const rails=kind===2?[-.82,-.67,.67,.82]:[-.38,-.226,.226,.38];
  rails.forEach((u,i)=>{
    const points=Array.from({length:15},(_,j)=>k.at((j/7-1)*l,u,4.658+.089*Math.cos(j*2.03+i)));
    k.pipe(points,i%2?.059:.042,[ink,col,steel,white][i],0,5);
  });
  for(let i=0;i<9;i++){
    const s=(i-4)*3.377, f=k.at(s,0,4.693);
    B(k,f,0,.167,0,.197,.297,2.273,steel);
    B(k,f,0,-.179,0,.239,.116,2.189,caseBlue);
    for(const z of [-1,0,1])B(k,f,0,0,z,.167,.41,.075,brass);
    if(i%2===0) {
      // Split extraction fan beneath the cableway.
      const g=M(f,0,-.28,0);
      B(k,g,0,0,0,1.19,.179,1.164,caseBlue);
      C(k,g,0,-.093,0,.476,.084,ink);
      for(let j=0;j<7;j++)B(k,M(g,0,-.14,0,j*TAU/7,.077),0,0,.248,.128,.043,.346,steel);
      C(k,g,0,-.17,0,.132,.068,col,.46,10);
      k.solid(g,.589,.112,.581);
    } else k.rail(M(f,-1.207,-.316,0,0,-H),M(f,1.207,-.316,0,0,-H),col);
    if(i===0||i===8)continue;
    const g=k.at(s,-2.323,4.442,0,.61);
    B(k,g,0,0,0,2.51,.64,.59,caseBlue);
    for(const x of [-.795,0,.795]){
      B(k,g,x,0,.313,.742,.529,.099,kind===2?steel:white);
      B(k,g,x,.053,.376,.231,.083,.05,ink);
      B(k,g,x,-.171,.376,.465,.038,.045,col,.58);
    }
    k.solid(g,1.255,.316,.33);
  }
  for(const s of [-13.841,-7.45,0,7.45,13.841]){
    const f=k.at(s,2.495,2.478,PI);
    for(const x of [-.192,.192]) {
      C(k,f,x,0,0,.131,4.619,x<0?steel:col,0,10);
      for(const y of [-2.1,-1.62,0,1.62,2.1]) B(k,f,x,y,-.101,.317,.135,.521,caseBlue);
      for(const y of [-1.939,1.939])C(k,f,x,y,0,.144,.133,brass,0,10);
    }
    k.rail(M(f,0,-1.263,.187,PI),M(f,0,1.324,.187,PI),col);
  }
}

function counter(k,f,w,col,doors=3) {
  block(k,f,0,.493,0,w-.131,.986,.823,caseBlue);
  B(k,f,0,.956,.062,w,.133,1.085,white);
  k.solid(M(f,0,.956,.062),w/2,.067,.54);
  const a=(w-.239)/doors;
  sequence(doors,i=>{
    const x=(i+.5-doors/2)*a;
    B(k,f,x,.498,.417,a-.036,.752,.071,steel);
    B(k,f,x,.646,.46,a*.43,.065,.044,ink);
    B(k,f,x,.299,.46,.153,.071,.047,col,.47);
  });
  k.rail(M(f,-w*.419,.837,.565,PI),M(f,w*.419,.837,.565,PI),col);
}

function gloveBox(k,f,flame) {
  const col=flame?0xff7c41:0x43fbed;
  counter(k,f,3.326,col,4);
  // A sealed experiment bay with cuffs, gauntlets, overhead lighting
  // and a slight blue reflection across the front pane.
  B(k,f,0,1.917,-.429,3.104,1.816,.135,ink);
  for(const x of [-1.471,1.471]){
    B(k,f,x,1.902,0,.163,1.871,1.036,white);
    B(k,f,x,1.798,.555,.102,1.297,.113,steel);
    B(k,f,x,2.362,.632,.058,.164,.071,col,.89);
  }
  B(k,f,0,2.837,0,3.176,.282,1.098,white);
  B(k,f,0,2.676,0,2.337,.076,.621,col,1);
  B(k,f,0,2.837,.571,1.368,.103,.069,ink);
  for(let i=0;i<9;i++)B(k,f,(i-4)*.141,2.837,.618,.074,.061,.045,col,.78);
  k.solid(M(f,0,1.998),1.58,.99,.531);
  k.live(new THREE.Mesh(new THREE.PlaneGeometry(2.789,1.665),k.glow(0x578aff,.07)),M(f,0,1.854,.493));
  for(const s of signs){
    const g=M(f,s*.879,1.57,.51);
    T(k,g,.293,.059,steel,0,20); T(k,M(g,0,0,.067),.26,.037,ink,0,20);
    C(k,M(g,0,0,-.044,0,H),0,0,0,.245,.124,caseBlue);
    cable(k,g,[[0,0,0],[0,0,-.31],[-s*.064,-.238,-.495],[-s*.276,-.318,-.495]],.137,cream);
    O(k,g,-s*.286,-.319,-.495,.133,.107,.099,brass);
    for(let i=0;i<4;i++)O(k,g,-s*.361,-.367+i*.037,-.477,.098,.021,.029,brass,0,6);
    B(k,f,s*1.168,2.255,-.302,.226,.536,.091,caseBlue);
    for(let i=0;i<5;i++)B(k,f,s*1.168,2.081+i*.082,-.241,.146,.039,.037,col,.58);
    cable(k,f,[[s*1.178,2.966,0],[s*1.076,3.39,.047],[s*.648,3.653,-.243],[s*.648,4.165,-.394]],.059,steel);
  }
  k.light(M(f,0,2.362,.076),col,.912,3);
  const pos=M(f,0,1.844,.016);
  if(flame) {
    C(k,f,0,1.155,.017,.278,.244,steel);
    C(k,f,0,1.329,.017,.094,.154,brass);
    const fireball=merged(k,b=>{
      O(b,I,0,0,0,.351,.351,.351,blue,0,16);
      O(b,I,0,0,0,.273,.273,.273,fire,0,16);
      O(b,I,0,0,0,.189,.189,.189,amber,0,12);
    },k.glow(white,.51,{vertexColors:true}));
    const sparks=[];
    sequence(152,i=>{
      const a=i*2.39,y=2*(i+.5)/152-1,r=Math.sqrt(1-y*y),d=.369+.055*Math.sin(i*17);
      sparks.push(d*r*Math.cos(a),d*y,d*r*Math.sin(a));
    });
    const sparkGeo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(sparks,3));
    const flare=k.live(new THREE.Points(sparkGeo,new THREE.PointsMaterial({size:.016,color:0xffb443})),pos);
    let heat=.42;
    k.live(fireball,pos,(dt,t,ctx)=>{
      heat=Math.max(.42,heat-dt*.229);
      const r=.706+.237*heat+.023*Math.sin(16*t);
      fireball.scale.set(r,ctx.heavy?r*1.63:r,r);
      fireball.position.y=k.floor+(ctx.heavy?1.866:1.817+.096*Math.sin(2*t));
      flare.position.copy(fireball.position); flare.scale.copy(fireball.scale); flare.rotation.y=t;
    });
    k.spot('flame',M(f,0,1.427,.659),1.62,'Feed the flame',ctx=>{
      heat=1.712;ctx.tone(88,.468,.09,'triangle',179);
      ctx.toast(ctx.heavy?'Convection stretches the flame':'Free fall · spherical combustion');
    });
  } else {
    C(k,f,0,1.219,0,.441,.37,steel);
    C(k,f,0,1.417,0,.414,.088,ink);
    C(k,f,0,2.485,0,.37,.378,steel);
    ring(k,f,2.356,.372,.03,mint,.8);
    let magnetic=0;
    const spikes=merged(k,b=>{
      sequence(19,i=>{
        const g=radial(I,i*.382,1,.081*Math.sqrt(i));
        const h=.808-i*.021;
        b.cyl(M(g,0,h*.5),.084,.008,h,0x263344,0,7);
        O(b,g,0,h,0,.025,.023,.025,cyan,0,6);
      });
    });
    k.live(spikes,M(f,0,1.438,0),(dt,t)=>{
      magnetic=Math.max(0,magnetic-dt);
      spikes.scale.y=magnetic?.878+.15*Math.sin(t*7):.258+.066*Math.sin(t*3);
      spikes.rotation.y=t*.422;
    });
    k.spot('field',M(f,0,1.389,.66),1.632,'Magnetise fluid',ctx=>{
      magnetic=5; ctx.tone(218,.72,.098,'sine',85);ctx.toast('Ferrofluid · field engaged');
    });
  }
}
export function lab(k) {
  overhead(k,blue,0);
  gloveBox(k,k.at(-1.967,-2.14,0),true);
  gloveBox(k,k.at(1.967,-2.14,0),false);
  for(const s of signs) {
    // Reagent carousel and pipetting head opposite the experiment bays.
    const g=k.at(s*3.743,2.143,0,PI);
    counter(k,g,3.816,mint,5);
    C(k,g,0,1.081,0,.455,.101,ink);
    rotor(k,M(g,0,1.205),b=>{
      C(b,I,0,0,0,.437,.093,steel,0,18);
      sequence(12,i=>{
        const f=radial(I,i,12,.329);
        C(b,f,0,.115,0,.056,.285,white,0,7);
        C(b,f,0,.261,0,.068,.077,[red,blue,mint,amber][i%4],0,7);
      });
    },t=>s*.524*t);
    k.post(M(g,0,1.255),.443,.239);
    for(const x of [-.647,.647])C(k,g,x,1.358,0,.039,.648,steel,0,8);
    B(k,g,0,1.659,0,1.409,.119,.132,white);
    C(k,g,.337,1.565,0,.019,.106,caseBlue,0,6);
    screen(k,M(g,-1.303,1.29,.116,0,-.403),.812,.451,s>0?1:3,mint);
    const v=k.at(s*5.587,-2.144,0);
    counter(k,v,2.832,blue);
    // Inclined binocular microscope on a translating sample stage.
    C(k,v,0,1.093,0,.39,.118,white);
    B(k,v,0,1.449,-.23,.222,.802,.231,steel);
    B(k,v,0,1.378,.028,.719,.072,.448,ink);
    B(k,v,0,1.431,.052,.194,.039,.32,mint,.67);
    B(k,v,0,1.812,0,.374,.221,.612,white);
    for(const x of [-.107,.107]){
      C(k,M(v,x,1.991,.247,0,.655),0,0,0,.067,.446,ink);
      C(k,v,x,1.595,.047,.048,.207,brass,0,8);
    }
    screen(k,M(v,.917,1.455,.022,0,-.412),.737,.621,2);
    // A tall refrigerated archive with individual pull-out trays.
    const h=k.at(s*8.351,-2.272,2.025);
    rack(k,h,1.836,3.976,mint,11);
    for(const x of [-.911,.911])B(k,h,x,0,.18,.066,3.85,.406,white);
    const p=k.at(s*10.854,-2.105,0);
    counter(k,p,2.547,blue);
    for(let j=0;j<3;j++){
      B(k,p,0,1.162+j*.705,-.069,2.37,.094,.563,caseBlue);
      for(let i=0;i<8;i++){
        const x=(i-3.5)*.274,y=1.45+j*.705;
        C(k,p,x,y,0,.103,.489,white,0,8);
        C(k,p,x,y+.224,0,.11,.095,[mint,blue,amber,red][(i+j)%4],0,8);
        B(k,p,x,y,.095,.089,.148,.037,steel);
      }
    }
    for(const x of [-1.176,1.176])B(k,p,x,2.041,0,.08,2.102,.589,steel);
    rack(k,k.at(s*13.307,-2.296,1.789),1.472,3.578,blue,7);
    const r=k.at(s*11.233,2.338,.619,PI);
    block(k,r,0,0,0,3.733,1.237,.731,caseBlue);
    for(let j=0;j<4;j++) k.soft(r,.844,.883,.223,cream,.076,0,(j-1.5)*.907,0,.381);
    k.rail(M(r,-1.699,.532,.594,PI),M(r,1.699,.532,.594,PI),blue);
    k.light(M(v,0,2.54,.854),cyan,.894,4);
    screen(k,k.at(s*5.61,-2.472,3.245,0,.19),2.491,1.135,s===1?0:1);
    for(const x of [-1.056,1.056])B(k,v,x,3.277,-.497,.118,1.32,.361,steel);
  }
  item(k,'sample',k.at(-4.989,-1.656,1.621),mint); item(k,'lens',k.at(5.41,-1.29,1.521),blue);
  item(k,'chip',k.at(-1.403,-1.146,1.629),red);item(k,'sample',k.at(3.147,1.905,1.784),fire);
}


function telescope(k) {
  const x=-k.len/8, f=k.at(x,1.926,0);
  drum(k,f,.094,.681,.188,caseBlue);
  drum(k,f,.609,.224,1.034,steel);
  for(const y of [.309,.908,1.056]) C(k,f,0,y,0,.273,.074,brass);
  C(k,f,0,1.186,0,.537,.184,ink);
  for(const s of signs) {
    const p=M(f,s*.512,0,0);
    block(k,p,0,1.662,0,.166,1.083,.293,white);
    const q=M(p,0,2.139,0,0,0,H);
    C(k,q,0,0,0,.23,.391,caseBlue);
    C(k,q,0,-s*.2,0,.172,.078,brass);
    C(k,q,0,-s*.244,0,.093,.047,ink);
    cable(k,p,[[s*.113,2.076,0],[s*.159,1.717,-.071],[s*.042,1.302,-.239],[-s*.448,.661,-.165]],.028,fire);
  }
  const barrel=M(f,0,2.139,0,0,.855);
  C(k,barrel,0,.021,0,.354,1.062,white,0,28);
  for(const [y,r,h,c] of [[-.911,.095,.193,ink],[-.806,.139,.11,brass],[-.689,.127,.152,caseBlue],[-.594,.239,.116,steel],[-.492,.384,.142,ink],[-.353,.372,.059,brass],[.324,.375,.047,brass],[.443,.426,.259,ink],[.585,.424,.04,steel],[.611,.377,.035,0x2355c7]]) C(k,barrel,0,y,0,r,h,c,0,24);
  k.solid(barrel,.374,.649,.369);
  C(k,barrel,0,-1.013,0,.071,.032,cyan,.824);
  const scope=M(barrel,.227,.011,-.354);
  for(const y of [-.236,.238])B(k,scope,-.055,y,.071,.162,.061,.17,brass);
  C(k,scope,0,0,0,.076,.917,ink);
  C(k,scope,0,-.454,0,.091,.171,brass);
  k.spot('gaze',k.at(x,1.237,1.419),1.69,'Look through telescope',null);
  k.light(k.at(x,.676,2.835),0x6da0ff,.891,3.8);
}

function orrery(k) {
  const g=k.at(2.095,-2.018,0);
  drum(k,g,.147,.647,.294,caseBlue);
  drum(k,g,.623,.363,.674,brass);
  drum(k,g,.974,.721,.184,ink);
  C(k,g,0,1.091,0,.681,.078,brass);
  C(k,g,0,1.616,0,.054,1.063,steel);
  O(k,g,0,2.211,0,.197,.197,.197,amber,1.5,14);
  const back=k.at(2.095,-2.607,2.214);
  B(k,back,0,0,-.078,3.126,3.317,.238,0x141d2e);
  for(const r of [.917,1.321,1.438])T(k,M(back,0,0,.093),r,.019,r>1.4?brass:0x7087ab,.34,44);
  sequence(48,i=>{
    const f=M(back,0,0,.104,0,0,i*TAU/48);
    B(k,f,0,1.25,0,.019,i%4?.093:.233,.027,i%4?steel:amber,.57);
    if(i%4===0) O(k,f,0,1.012,0,.051,.051,.051,cream,.97,6);
  });
  for(const h of [.338,.476,.854])ring(k,g,h,.368,.019,ink,0,24);
  sequence(24,i=>B(k,radial(g,i,24,.647,1.141),0,0,0,.031,.027,.063,i%3?ink:cream,.43));
  let speed=.167,angle=0;
  k.tick(dt=>{angle+=dt*speed;speed=Math.max(.167,speed*Math.exp(-dt*.31));});
  for(let i=0;i<4;i++) {
    const y=1.275+i*.171, r=.652-i*.107;
    rotor(k,M(g,0,y),b=>{
      C(b,I,0,0,0,.113,.11,brass,0,10);
      B(b,I,0,0,r*.5,.039,.037,r,brass);
      C(b,I,0,(2.14-y)/2,r,.016,2.14-y,steel,0,6);
      const size=[.121,.064,.084,.043][i];
      O(b,I,0,2.14-y,r,size,size,size,[0xffbb79,fire,blue,mint][i],0,12);
      if(!i) T(b,M(I,0,2.14-y,r,0,1.226),.173,.015,brass,0,20);
    },()=>angle*(.644+i*.567)+i*4.29);
  }
  const crank=M(g,0,.667,.398,0,H);
  rotor(k,crank,b=>{
    C(b,I,0,0,0,.083,.237,ink,0,10);
    B(b,I,0,.103,.119,.047,.05,.284,brass);
    C(b,I,0,.19,.243,.059,.191,fire,0,10);
  },()=>angle*3);
  k.post(M(g,0,1.738),.744,.609);
  k.light(M(g,0,2.229,.412),0xffbd63,1.341,3);
  k.spot('wind',M(g,0,1.182,.718),1.609,'Wind the orrery',ctx=>{
    speed=Math.min(5,speed+2.332);
    ctx.tone(733,.132,.066,'triangle',266); ctx.toast('Clockwork engaged');
  });
}

function skyChart(k,f) {
  block(k,f,0,0,-.185,3.992,2.516,.422,ink);
  for(const s of signs) B(k,f,0,s*1.271,.073,3.989,.066,.094,brass);
  // A slow sweep across a synthetic spiral sky survey.
  k.screen(M(f,0,0,.071),3.816,2.335,(g,w,h,t)=>{
    g.save();g.translate(w/2,h/2); g.rotate(-.246);
    const cloud=g.createRadialGradient(0,0,1,0,0,201);
    cloud.addColorStop(0,'#ffd3ac');cloud.addColorStop(.23,'#753769');cloud.addColorStop(1,'#0a142f');
    g.fillStyle=cloud;g.fillRect(-w,-h,2*w,2*h);
    for(let i=0;i<1632;i++){
      const r=259*Math.sqrt(i/1632),a=i*TAU/3+.021*r+.203*Math.sin(i*i)+t*.017;
      const x=Math.sin(a)*r+21*Math.sin(i*37),y=.521*Math.cos(a)*r+15*Math.cos(i*17);
      g.fillStyle=i%3?'#a1ceff':'#ffce99';g.fillRect(x,y,1+i%3,1+i%3);
    }
    g.strokeStyle='#ffcb84';g.lineWidth=1.5;
    for(let i=0;i<5;i++){
      g.beginPath();g.ellipse(0,0,54+i*39,29+i*21,0,0,TAU);g.stroke();
    }
    const a=t*.22;g.beginPath();g.moveTo(0,0);g.lineTo(224*Math.cos(a),116*Math.sin(a));g.stroke(); g.restore();
  },{px:512,hz:3});
}

export function observatory(k) {
  overhead(k,brass,1);
  telescope(k); orrery(k);
  skyChart(k,k.at(-2.482,-2.345,2.521));
  for(const s of signs) {
    const q=k.at(s*11.233,2.014,0,PI);
    // Single reclining stargazer couches with foot restraints.
    for(const x of [-.827,.827])B(k,q,x,.336,0,.23,.671,.71,steel);
    block(k,q,0,.669,0,2.53,.152,1.017,caseBlue);
    for(let j=0;j<5;j++)k.soft(q,.481,.229,.971,0x607ba4,.083,0,(j-2)*.49,.851);
    k.soft(q,.446,.223,.812,cream,.079,0,s*.918,1.032);
    for(const z of [-.343,.343])B(k,q,-s*.87,1.021,z,.092,.331,.066,brass);
    B(k,q,-s*.87,1.173,0,.119,.066,.737,fire);
    k.rail(M(q,-1.019,.653,.611,PI),M(q,1.019,.653,.611,PI),brass);
    const p=k.at(s*7.68,-2.151,0);
    counter(k,p,2.96,brass,4);
    screen(k,M(p,0,1.769,.036,0,-.166),2.627,1.257,s===1?0:1,0xffbb73);
    keys(k,M(p,0,1.05,.381,0,-H),1.61,brass);
    for(const x of [-.97,.97])C(k,p,x,1.334,-.21,.059,.713,steel);
    k.light(M(p,0,2.344,.626),0x889aff,.675,4);
    rack(k,k.at(s*13.268,-2.38,1.776),1.691,3.552,brass,6);
    // A removable optical bench with tilted filters and focus gauges.
    const r=k.at(s*10.751,-2.064,0);
    counter(k,r,2.547,brass);
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.527, y=1.451+.224*Math.cos(j);
      C(k,r,x,1.17,0,.047,.306,steel);
      const lens=M(r,x,y,0,.15*s,-.2);
      C(k,r,x,(1.061+y)/2,0,.039,y-1.061,steel);
      T(k,lens,.202,.036,brass,0,18);
      C(k,M(lens,0,0,0,0,H),0,0,0,.188,.052,[0x548cff,0xe68c43,0x39cabe,0xb070d5][j],.438);
    }
  }
  for(const s of [-5.347,4.831]){
    const f=k.at(s,-2.382,1.749);
    rack(k,f,1.287,3.498,brass,7);
    k.light(M(f,0,1.977,.773),0x837fef,.691,3.245);
  }
  for(const s of [-5.244,-2.267,2.228,5.257]){
    const f=k.at(s,2.312,.541,PI);
    block(k,f,0,0,0,1.363,1.082,.578,caseBlue);
    B(k,f,0,.041,.327,1.192,.808,.13,steel);
    for(let i=0;i<5;i++)B(k,f,0,.248-i*.102,.415,.94,.045,.066,ink);
    k.rail(M(f,-.527,.444,.478,PI),M(f,.527,.444,.478,PI),brass);
  }
  // Instrument carriage below the map.
  counter(k,k.at(-2.491,-2.189,0),3.81,brass,6);
  const desk=k.at(3.742,2.117,0,PI);
  counter(k,desk,3.158,brass);
  for(const x of [-.748,.748]){
    screen(k,M(desk,x,1.342,0,0,-.401),1.216,.534,x<0?2:0);
    keys(k,M(desk,x,1.058,.351,0,-H),1.042,cyan);
  }
  item(k,'lens',k.at(-2.523,-1.81,1.18),blue);item(k,'probe',k.at(3.356,-1.937,1.719));
  item(k,'mug',k.at(4.019,1.656,1.392),brass);item(k,'chip',k.at(-6.77,-1.35,1.669),red);
}


export function data(k) {
  const violet=0x9b75ff;
  overhead(k,cyan,2);
  const f=k.at(0,-1.994,0);
  drum(k,f,2.5,.689,5,ink);
  for(const s of signs){
    const p=M(f,0,s===1?0:5,0,0,s===1?0:PI);
    C(k,p,0,.481,0,.759,.974,caseBlue,0,24);
    for(let i=0;i<4;i++)C(k,p,0,.14+i*.219,0,.774,.057,i===3?cyan:steel,i===3?.89:0,24);
    C(k,p,0,1.094,0,.721,.266,steel,0,24);
    ring(k,p,1.229,.709,.033,violet,1.36);
  }
  let signal=0,mode=0,spin=0;
  // Three bands of moving optical memory. Pattern updates write one
  // instanced colour buffer, independent of the static room bake.
  const bits=new THREE.InstancedMesh(new THREE.BoxGeometry(.111,.081,.033),new THREE.MeshBasicMaterial(),32*21);
  const c=new THREE.Color();
  sequence(672,i=>{
    bits.setMatrixAt(i,radial(I,i%32,32,.693,1.374+Math.floor(i/32)*.113));bits.setColorAt(i,c);
  });
  let wait=0;
  k.live(bits,f,(dt,t)=>{
    signal=Math.max(0,signal-dt);
    spin+=dt*(.272+signal*.157);
    bits.rotation.y=k.mid+spin;
    if((wait-=dt)>0)return;
    wait=.079;
    for(let i=0;i<672;i++){
      const x=i%32,y=Math.floor(i/32);
      const a=signal?Math.cos((mode+1)*Math.hypot(x-16,y-10)-t*9):Math.sin(x*4.4+y*.67+t*3)+.39*Math.cos(y*13.4+x);
      bits.setColorAt(i,c.set(a>.624?(signal?[amber,mint,white][mode]:cyan):a>0?violet:0x142a43));
    }
    bits.instanceColor.needsUpdate=true;
  });
  screen(k,M(f,0,.604,.783,0,-.116),.771,.338,3,cyan);
  k.spot('query',M(f,0,1.17,.805),1.725,'Ping data core',ctx=>{
    mode=(mode+1)%3; signal=5;
    ctx.tone(236+mode*83,.66,.09,'sine',951-mode*90);
    ctx.toast(['Parity check · clean','Memory echo · received','Optical link · locked'][mode]);
  });
  k.light(M(f,0,2.451,1.039),cyan,1.82,5);
  for(const s of signs){
    // Coolant manifolds and server cards. Individual fault lamps break up
    // the striped ranks of drives. The inner banks feed the central column.
    for(let i=0;i<6;i++) {
      const p=k.at(s*(2.006+i*2.236),-2.128,1.988);
      if(i===2||i===5){
        for(const x of [-.54,0,.54]){
          const g=M(p,x,-1.988);
          drum(k,g,2.052,.233,4.104,steel,0,12);
          for(let j=0;j<7;j++) C(k,g,0,.341+j*.544,0,.255,.112,j===4?cyan:caseBlue,j===4?.91:0,10);
          C(k,g,0,4.46,0,.119,.774,brass,0,8);
          B(k,g,0,2.028,.24,.051,2.869,.037,mint,.75);
        }
      } else {
        rack(k,p,1.793,3.966,i%2?cyan:violet,12);
        for(const x of [-.768,.768])B(k,p,x,0,.292,.039,3.808,.087,blue,.56);
      }
    }
    for(const j of [0,1,2,3]){
      const points=[];
      for(let i=0;i<8;i++)points.push(k.at(s*(13.41-i*1.711),-1.583,3.498+j*.122));
      points.push(k.at(s*.901,-1.593,3.493+j*.127),k.at(s*.411,-1.589,4.139+j*.147));
      k.pipe(points,.041,[blue,cyan,ink,violet][j],j%2?.936:0,5);
    }
    const p=k.at(s*2.036,2.097,0,PI);
    counter(k,p,2.741,cyan,5);
    for(let i=0;i<3;i++)screen(k,M(p,0,1.492+i*.819,-.16,0,.14*i-.135),2.441,.67,(i+(s>0?1:0))%4);
    keys(k,M(p,0,1.073,.347,0,-H),1.742,violet);
    for(const x of [-1.189,1.189])B(k,p,x,2.184,-.438,.133,2.38,.543,steel);
    k.solid(M(p,0,2.26,-.188),1.304,1.194,.171);
    for(const j of [0,1,2,3]){
      const g=k.at(s*[4.571,6.192,8.739,12.403][j],2.228,0,PI);
      block(k,g,0,2.262,-.059,1.498,4.524,.677,ink);
      for(const x of [-.628,.628])B(k,g,x,2.36,.282,.094,4.201,.127,steel);
      // Optical blade magazines mounted vertically in the opposing racks.
      for(let n=0;n<3;n++) {
        const y=.876+n*1.372;
        B(k,g,0,y,.349,1.048,1.275,.152,caseBlue);
        for(let i=0;i<7;i++){
          const x=(i-3)*.131;
          B(k,g,x,y,.458,.086,1.046,.125,i%3?steel:ink);
          B(k,g,x,y-.052+.311*Math.sin(i*i+j*n),.544,.047,.261,.071,(n+i+j)%3?cyan:violet,.81);
        }
      }
      k.rail(M(g,.631,.545,.44,PI),M(g,.631,3.928,.44,PI),brass);
    }
    // Large liquid return line with a visible impeller.
    const g=k.at(s*10.548,2.244,2.143,PI);
    block(k,g,0,0,0,1.838,4.286,.871,caseBlue);
    for(const y of [-.901,.901]){
      const h=M(g,0,y,.499,0,H);
      C(k,h,0,0,0,.737,.149,ink,0,24);
      ring(k,h,.102,.724,.045,steel);
      rotor(k,h,b=>{
        sequence(8,i=>B(b,M(radial(I,i,8,.417,.093),0,0,0,.355),0,0,0,.119,.093,.486,blue));
        C(b,I,0,.133,0,.186,.121,cyan,0,12);
      },t=>s*t*1.75);
    }
    k.light(k.at(s*9.332,.941,2.891),violet,1.138,5.6);
    k.light(k.at(s*5.79,-.67,1.814),blue,.972,4.1);
  }
  item(k,'chip',k.at(2.42,1.93,1.268),violet);item(k,'chip',k.at(-.3,-1.066,2.173),mint);
  item(k,'driver',k.at(-4.171,-1.36,1.153),blue);item(k,'reel',k.at(7.122,1.502,2.716),white);
}


const pink=0xff4cba, green=0x75d651;
// Fold a leaf along its midrib. Six triangles on each face give a
// crisp silhouette even when viewed edge-on or from underneath.
const leafGeo=(()=>{
  const g=new THREE.BufferGeometry(),p=[];
  const base=[0,0,0], ridge=[0,.21,.53],tip=[0,.025,1];
  for(const s of signs){
    const l=[s*.459,.071,.326], r=[s*.383,.019,.725];
    for(const [a,b,c] of [[base,l,ridge],[l,r,ridge],[r,tip,ridge]])p.push(...a,...b,...c,...a,...c,...b);
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.computeVertexNormals();return g;
})();
function leaf(k,f,len,w,col) {
  k.put(leafGeo.clone(),f.clone().scale(V(w,len,len)),col,.052);
}
function rosette(k,f,seed,col) {
  for(let i=0;i<9;i++){
    const g=M(f,0,.027,0,i*2.39+seed,-.121-i*.152);
    leaf(k,g,.311+.065*Math.sin(i*31+seed),.224,i%3?col:0xa9d846);
  }
}
function growRack(k,s,n,accent) {
  const f=k.at(s,-2.083,0);
  for(const x of [-1.416,1.416]){
    B(k,f,x,1.997,0,.129,3.994,.809,white);
    B(k,f,x,1.992,.414,.065,3.387,.072,accent);
    for(const y of [.508,2.067,3.47]) B(k,f,x,y,.401,.161,.143,.163,steel);
  }
  k.solid(M(f,0,2.002),1.481,2.002,.441);
  B(k,f,0,2.02,-.427,2.832,3.827,.106,caseBlue);
  B(k,f,0,3.94,0,2.849,.14,.839,steel);
  for(let j=0;j<n;j++){
    const gap=3.624/n, y=.371+gap*j;
    B(k,f,0,y,0,2.742,.253,.853,steel);
    B(k,f,0,y+.142,0,2.561,.059,.767,ink);
    B(k,f,0,y,.439,2.603,.089,.056,white);
    B(k,f,0,y+gap-.158,0,2.732,.064,.644,caseBlue);
    for(const z of [-.208,.208])B(k,f,0,y+gap-.197,z,2.524,.043,.115,pink,1.631);
    for(let i=0;i<5;i++){
      const g=M(f,(i-2)*.487,y+.167,Math.sin(i*9+j)*.142);
      C(k,g,0,.038,0,.155,.091,0x936643,0,8);
      rosette(k,M(g,0,.066),i+j*7+s,[0x57ad35,0x87e156,0x459865,0x6bb92f][(i+j)%4]);
      if(n===3 && i%2===0) {
        C(k,g,0,.337,0,.015,.648,green,0,5);
        for(let l=0;l<4;l++)leaf(k,M(g,0,.271+l*.078,0,l*2,-.282),.202,.124,green);
        O(k,g,0,.656,0,.088,.071,.088,accent,.294,6);
      }
    }
  }
  k.light(M(f,0,2.889,.557),pink,1.768,3.27);
  k.light(M(f,0,1.115,.573),0xff8cda,1.117,2.91);
}

export function hydro(k) {
  overhead(k,green,3);
  const f=k.at(0,-2.069,0);
  // Tomato cordons trained up a wire trellis, growing in a recirculating bed.
  counter(k,f,3.849,green,5);
  for(const x of [-1.804,1.804])B(k,f,x,2.454,0,.082,2.876,.339,steel);
  for(let j=0;j<7;j++)B(k,f,0,1.197+j*.416,-.167,3.621,.033,.031,0x7d9690);
  for(let i=0;i<6;i++) {
    const x=(i-2.5)*.608;
    C(k,f,x,1.137,0,.197,.224,ink,0,10);
    B(k,f,x,2.464,-.167,.022,2.684,.03,white);
    const stem=j=>[x+.092*Math.sin(j+i),1.198+j*(.201+.014*Math.cos(i*13)),.059+.079*Math.cos(j+i)];
    const points=Array.from({length:13},(_,j)=>stem(j));
    cable(k,f,points,.021,green);
    for(let j=1;j<12;j++){
      const g=M(f,...stem(j));
      for(const s of signs){
        const p=M(g,0,0,0,s*(1.331+.747*Math.sin(j+2*i)),-.742*Math.cos(i+j));
        leaf(k,p,.361,.17,s===1?0x479c37:0x9bd944);
        leaf(k,M(p,0,0,.119,s*.89,-.29),.222,.124,0x6ac74a);
        leaf(k,M(p,0,0,.151,-s*.887,.26),.201,.117,0x358636);
        leaf(k,M(p,0,0,.258,s*.714,.29),.169,.087,0xb5c533);
      }
      if((j+[1,3,2,1,0,2][i])%4===1) {
        beam(k,g,[0,0,0],[.102,-.059,.234],.016,.016,green);
        for(let l=0;l<2+(i+j)%2;l++){
          const a=[0,.137,.256][l], b=-.087-l*.048, z=.146+l%2*.111;
          beam(k,g,[.102,-.059,.234],[a,b+.049,z],.014,.016,green);
          const h=M(g,a,b,z),r=.082+.011*Math.sin(i+j*6+l*3);
          O(k,h,0,0,0,r,r*.97,r,[0xff260b,0xed451f,0xff9219,0x8cbe2f,0xe93126][(j+i*3+l)%5],.135,8);
          B(k,h,0,r,0,.098,.018,.052,green);
        }
      }
    }
  }
  k.solid(M(f,0,2.399,.025),1.843,1.373,.351);
  B(k,f,0,3.867,0,3.789,.176,.813,caseBlue);
  for(const z of [-.223,0,.223])B(k,f,0,3.752,z,3.613,.075,.137,pink,1.73);
  k.light(M(f,0,3.631,.504),pink,1.975,4);
  k.light(M(f,0,1.773,1.337),cream,.926,3.74);
  let ripen=0;
  const fruit=k.live(merged(k,b=>{
    O(b,I,0,0,0,.105,.099,.105,0xff3011,0,12);
    for(let i=0;i<5;i++)B(b,radial(I,i,5,.026,.097),0,0,0,.031,.011,.061,green);
  }),M(f,.382,1.731,.472));
  cable(k,f,[[.306,1.92,.1],[.359,1.978,.314],[.382,1.824,.472]],.017,green);
  k.tick(dt=>{ripen=Math.max(0,ripen-dt);fruit.scale.setScalar(1-ripen/3);});
  k.spot('harvest',M(f,.382,1.416,.621),1.662,'Pick a tomato',ctx=>{
    if(ripen>0){ctx.toast('Still ripening');return;}
    ripen=3;
    const o=item(k,'tomato',M(f,.382,1.707,.548));
    o.temp=true;o.life=48;
    o.v.set(.391,.399,1.262).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(f));
    ctx.tone(574,.083,.086,'sine',219); ctx.toast(ctx.heavy?'Fresh from the vine':'Catch your lunch!');
  });
  for(const s of signs){
    growRack(k,s*4.078,s<0?4:3,s<0?amber:cream);
    growRack(k,s*11.688,s>0?4:3,s>0?amber:pink);
    const g=k.at(s*7.916,-2.137,0);
    // Reverse osmosis train, pumps and nutrient injectors.
    for(let j=0;j<3;j++){
      const h=M(g,(j-1)*.924,0);
      drum(k,h,1.636,.392,3.272,white,0,12);
      for(const y of [.362,2.671,3.086]) C(k,h,0,y,0,.413,.136,[green,blue,brass][j],0,12);
      B(k,h,0,1.548,.401,.134,1.511,.043,ink);
      B(k,h,0,1.322-j*.143,.431,.071,.934-j*.27,.038,cyan,.79);
      cable(k,h,[[0,3.21,0],[0,3.541,.1],[s*.386,3.762,.163],[s*.386,4.282,0]],.056,[green,blue,brass][j]);
    }
    const p=k.at(s*3.746,2.148,0,PI);
    counter(k,p,3.172,green,4);
    screen(k,M(p,0,1.337,.068,0,-.441),1.394,.521,s<0?3:1,green);
    for(const x of [-1.11,1.11]){
      C(k,p,x,1.109,0,.164,.18,white,0,8);
      rosette(k,M(p,x,1.17),x,green);
    }
    const q=k.at(s*11.231,2.072,0,PI);
    block(k,q,0,.379,0,3.896,.758,.782,white);
    B(k,q,0,.779,0,3.759,.093,.691,ink);
    for(let j=0;j<7;j++)rosette(k,M(q,(j-3)*.517,.81,Math.sin(j)*.093),j,0x4abc59);
    k.rail(M(q,-1.784,.529,.49,PI),M(q,1.784,.529,.49,PI),green);
  }
  item(k,'tomato',M(f,-.525,1.446,.728));item(k,'sample',k.at(3.986,1.728,1.262),green);
  item(k,'tomato',k.at(5.844,-1.153,2.374));item(k,'mug',k.at(-3.129,1.545,1.263),amber);
}

