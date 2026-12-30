import * as THREE from 'three';
import { PI, H, TAU, signs, ink, caseBlue, steel, white, cream, brass, fire, red, cyan, blue,
  mint, amber, V, I, M, P, radial, sequence, B, C, O, T, ring, block, drum, beam, cable, merged, rotor, item, screen, keys, rack, gun, black, alloy, vent, stud, inset, disc, pad, lamps, dial } from './instruments.js';
import { of, METAL, SATIN, PLASTIC, SOFT, RUBBER, CERAMIC, GLASSY, CLOTH, PAINT, POWDER } from '../surface.js';

const graphite=of(PLASTIC,0x202c38), frame=of(SATIN,caseBlue), enamel=of(POWDER,white);
const stainless=of(METAL,0xb4bdc4), seal=of(RUBBER,black);

// Cross sections run up the outside and back down the bore. Rolled lips
// and actual open sockets take fewer faces than stacked solid cylinders.
export function turned(k,f,profile,c,n=32) {
  k.put(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),n),f,c);
}

export function loom(k,f,points,r,c) {
  const path=new THREE.CatmullRomCurve3(points.map(p=>V(...p)));
  k.put(new THREE.TubeGeometry(path,points.length*4,r,r>.1?16:8),f,of(RUBBER,c));
}

// Local +Z points out of the installation surface.
export function strip(k,f,w,col,power=.76) {
  B(k,f,0,0,.005,w-.014,.054,.024,graphite);
  inset(k,f,0,0,.0215,w-.073,.016,col,power);
  for(const s of signs) B(k,f,s*(w/2-.019),0,.012,.038,.058,.031,gun);
}

// A swept blade has a thick root, a cambered chord with diminishing
// pitch, and a clipped tip. Join both skins along the four free edges.
function impellerBlade(rows,cols) {
  const p=[],ix=[],stride=cols+1,side=(rows+1)*stride;
  for(const skin of signs) for(let j=0;j<=rows;j++) {
    const t=j/rows;
    for(let i=0;i<=cols;i++){
      const u=i/cols-.5, a=.59*t*t-.19*t+u*(.87-.34*t);
      const r=.127+.546*t-.063*t**5*u*u;
      p.push(r*Math.sin(a),.047+u*(.084-.047*t)-.066*u*u+skin*(.009-.005*t),r*Math.cos(a));
    }
  }
  for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
    const a=j*stride+i,b=a+stride;
    ix.push(a,a+1,b,b,a+1,b+1,side+a,side+b,side+a+1,side+b,side+b+1,side+a+1);
  }
  const edge=(a,b)=>ix.push(a,a+side,b,b,a+side,b+side);
  for(let j=0;j<rows;j++){
    const a=j*stride;
    edge(a+stride,a);edge(a+cols,a+cols+stride);
  }
  for(let i=0;i<cols;i++){edge(i,i+1);edge(side-1-i,side-2-i);}
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setIndex(ix);g.computeVertexNormals();return g;
}
const blades=[impellerBlade(3,2),impellerBlade(9,5)];

export function extractor(k,f,spin,hub) {
  const big=!!spin,n=big?48:32,face=M(f,0,0,0,0,-H);
  k.put(new THREE.CircleGeometry(.744,n),M(face,0,0,-.0065),seal);
  const wall=[[.775,-.078],[.775,.113],[.749,.144],[.709,.144],[.69,.122],[.69,-.02]];
  turned(k,f,big?wall:[wall[0],wall[1],wall[3],wall[5]],frame,n);
  const impeller=b=>{
    for(let i=0;i<8;i++) b.put(blades[1],M(I,0,0,0,i*TAU/8),of(METAL,0x7094b7));
    C(b,I,0,.046,0,.163,.119,graphite,0,24);
    b.cyl(M(I,0,.108),.151,.119,.039,of(SATIN,hub??0x597188),0,24);
    C(b,I,0,.129,0,.067,.028,stainless,0,16);
    C(b,I,0,.144,0,.032,.016,gun,0,6);
  };
  if(big) rotor(k,f,impeller,spin);
  else {
    // Stamp the fixed version into the ceiling in the same local frame.
    for(let i=0;i<8;i++) k.put(blades[0],M(f,0,0,0,i*TAU/8),of(PLASTIC,0x576a7a));
    C(k,f,0,.045,0,.167,.126,graphite,0,20);
    C(k,f,0,.11,0,.115,.035,steel,0,16);
  }
  for(const r of big?[.194,.289,.389,.489,.59,.681]:[.244,.483,.65])
    k.put(new THREE.TorusGeometry(r,.0085,big?4:3,big?40:24),M(face,0,0,.17),steel);
  for(let i=0;i<(big?4:2);i++){
    const g=M(face,0,0,0,0,0,(i+.5)*PI/(big?4:2));
    for(const s of signs){
      C(k,g,0,s*(big?.464:.489),.157,.012,big?.543:.492,gun,0,6);
      B(k,g,0,s*.73,.145,.05,.077,.046,steel);
      stud(k,g,0,s*.73,.173,.016,seal);
    }
  }
  if(big) {
    T(k,M(face,0,0,.145),.755,.009,stainless,0,48);
    for(const x of signs)for(const y of signs){
      disc(k,face,x*.687,y*.687,-.038,.052,.061,gun);
      stud(k,face,x*.687,y*.687,-.002,.027,stainless);
    }
  }
}

// The opaque material pass represents the filled portion with tinted
// glass. The meniscus rolls up to meet the clear neck. Dimensions are
// measured from the bottom of the vial, with the cap included.
export function vial(k,f,r,h,i,large=false) {
  const cap=of(PLASTIC,[0xb74d32,0x278c84,0x3764a0,0xd39839][i%4]);
  const fluid=of(GLASSY,[0xe6984b,0x38bda8,0x518ec8,0xebbf55][i%4]);
  const n=large?24:r>.08?20:16, level=h*((large?.57:.45)+.042*(i%4)),neck=h*.77;
  turned(k,f,[[r*.62,0],[r,.19*r],[r,level-.009],[r*.96,level]],fluid,n);
  turned(k,f,[[r*.96,level],[r,level+.008],[r,neck-.018],[r*.863,neck],[r*.863,h*.88]],of(GLASSY,0xacc5d4),n);
  C(k,f,0,h*.787,0,r*.98,.032*h,seal,0,n);
  C(k,f,0,h*.896,0,r*1.065,h*.184,cap,0,n);
  const ribs=large?24:10;
  for(let j=0;j<ribs;j++)B(k,radial(f,j,ribs,1.064*r,.897*h),0,0,0,r*.11,h*.132,.012,cap);
  // A shallow plug covers the end of the screw cap.
  const plug=of(PLASTIC,0xdfded1);
  turned(k,f,[[r*.835,h*.982],[r*.81,h]],plug,n);
  k.put(new THREE.CircleGeometry(r*.81,n),M(f,0,h,0,0,-H),plug);
  const top=M(f,0,h,0,0,-H);
  inset(k,top,0,0,.005,r*.83,.014,cap);
  for(let j=0;j<5;j++) inset(k,f,0,(.34+j*.075)*h,r+.005,r*(j%2?.28:.49),.007,graphite);
}

function carousel(b) {
  C(b,I,0,0,0,.437,.093,steel,0,32);
  C(b,I,0,.069,0,.196,.091,frame,0,24);
  C(b,I,0,.119,0,.071,.036,stainless);
  sequence(12,i=>{
    const f=radial(I,i,12,.329);
    turned(b,f,[[.076,.038],[.076,.098],[.07,.106],[.06,.106],[.06,.04]],graphite,16);
    vial(b,M(f,0,.048),.055,.251,i);
  });
}

// Ring B utilities follow the curvature, leaving the transit envelope and
// the two rows of built-in lamps clear. Different services use different
// cable trays, bindings and ceiling fixtures.
function overhead(k,col,kind) {
  const l=k.len*.5-.3;
  const rails=kind===2?[-.82,-.67,.67,.82]:[-.38,-.226,.226,.38];
  rails.forEach((u,i)=>{
    const points=Array.from({length:15},(_,j)=>k.at((j/7-1)*l,u,4.658+.089*Math.cos(j*2.03+i)));
    const path=new THREE.CatmullRomCurve3(points.map(P));
    k.put(new THREE.TubeGeometry(path,32,i%2?.059:.042,8),I,of(RUBBER,[ink,col,steel,white][i]));
  });
  for(let i=0;i<9;i++){
    const s=(i-4)*3.377, f=k.at(s,0,4.693);
    B(k,f,0,.167,0,.197,.297,2.273,steel);
    B(k,f,0,-.179,0,.239,.116,2.189,caseBlue);
    for(const z of [-1,0,1])B(k,f,0,0,z,.167,.41,.075,brass);
    if(i%2===0) {
      // Fixed extraction fan beneath the cableway.
      const g=M(f,0,-.28,0);
      B(k,g,0,0,0,1.19,.179,1.164,caseBlue);
      extractor(k,M(g,0,-.127,0,0,PI).scale(V(.62,.54,.62)));
      k.solid(g,.589,.112,.581);
    } else k.rail(M(f,-1.207,-.316,0,0,-H),M(f,1.207,-.316,0,0,-H),col);
    if(i===0||i===8)continue;
    const g=k.at(s,-2.323,4.442,0,.61);
    B(k,g,0,0,0,2.51,.64,.59,caseBlue);
    for(const x of [-.795,0,.795]){
      B(k,g,x,0,.313,.742,.529,.099,kind===2?steel:white);
      B(k,g,x,.053,.376,.231,.083,.05,ink);
      B(k,g,x,.069,.403,.192,.03,.021,steel);
      inset(k,g,x,-.171,.368,.465,.024,of(PLASTIC,col));
      for(const d of signs)stud(k,g,x+d*.309,.196,.368,.017,gun);
    }
    k.solid(g,1.255,.316,.33);
  }
  for(const s of [-13.841,-7.45,0,7.45,13.841]){
    const f=k.at(s,2.495,2.478,PI);
    for(const x of [-.192,.192]) {
      C(k,f,x,0,0,.131,4.619,x<0?alloy:of(SATIN,col),0,20);
      for(const y of [-2.1,-1.62,0,1.62,2.1]) B(k,f,x,y,-.101,.317,.135,.521,caseBlue);
      for(const y of [-1.939,1.939])C(k,f,x,y,0,.144,.133,brass,0,20);
    }
    k.rail(M(f,0,-1.263,.187,PI),M(f,0,1.324,.187,PI),col);
  }
}

export function counter(k,f,w,col,doors=3) {
  block(k,f,0,.493,0,w-.131,.986,.823,caseBlue);
  B(k,f,0,.956,.062,w,.133,1.085,of(CERAMIC,0xd5e0df));
  inset(k,f,0,.928,.61,w-.042,.017,frame);
  k.solid(M(f,0,.956,.062),w/2,.067,.54);
  const a=(w-.239)/doors;
  sequence(doors,i=>{
    const x=(i+.5-doors/2)*a;
    B(k,f,x,.498,.417,a-.036,.752,.071,of(POWDER,0x889da9));
    B(k,f,x,.646,.46,a*.43,.096,.044,graphite);
    B(k,f,x,.672,.487,a*.365,.034,.027,steel);
    inset(k,f,x,.299,.457,a*.25,.023,of(PLASTIC,col));
    for(const d of signs) stud(k,f,x+d*(a/2-.063),.182,.458,.012,gun);
  });
  k.rail(M(f,-w*.419,.837,.565,PI),M(f,w*.419,.837,.565,PI),col);
}

function gauntlet(k,g,s) {
  const rubber=of(SOFT,0xe6bc79), folds=of(SOFT,0xb87e43);
  const lip=M(g,0,0,0,0,H);
  turned(k,lip,[[.349,-.065],[.349,.046],[.327,.071],[.26,.071],[.247,.05],[.247,-.038]],steel,40);
  turned(k,lip,[[.266,.034],[.266,.085],[.246,.104],[.211,.104],[.19,.079],[.17,-.057],[.08,-.127],[0,-.136]],of(SOFT,0x283543),40);
  T(k,M(g,0,0,.066),.296,.011,graphite,0,40);
  for(let i=0;i<10;i++)stud(k,M(g,0,0,0,0,0,i*TAU/10),0,.317,.077,.013,gun);
  // Taper the flexible bellows from the port to the wrist. The rings
  // follow the local normal frame as the arm bends toward the sample.
  const path=new THREE.CatmullRomCurve3([V(0,0,0),V(0,-.013,-.238),V(-s*.044,-.172,-.373),V(-s*.21,-.217,-.419)]);
  const sleeve=new THREE.TubeGeometry(path,24,1,16),p=sleeve.attributes.position;
  for(let j=0;j<=24;j++){
    const t=j/24, centre=path.getPointAt(t), r=.197-.114*t+.009*Math.sin(10*PI*t);
    for(let i=0;i<=16;i++){
      const a=j*17+i,v=V().fromBufferAttribute(p,a).lerp(centre,1-r);
      p.setXYZ(a,v.x,v.y,v.z);
    }
  }
  sleeve.computeVertexNormals();
  k.put(sleeve,g,rubber);
  const hand=M(g,-s*.235,-.219,-.425,0,0,H*s);
  C(k,hand,0,-.047,0,.102,.049,folds,0,20);
  O(k,hand,0,.056,0,.112,.129,.072,rubber,0,14);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.046, end=.211+.026*Math.sin(i*1.6);
    const curve=new THREE.QuadraticBezierCurve3(V(x,.108,.008),V(x*1.18,end+.042,.023),V(x*1.08,end,-.06));
    k.put(new THREE.TubeGeometry(curve,6,.023,8),hand,rubber);
    O(k,hand,x*1.08,end,-.06,.023,.023,.024,folds);
  }
  O(k,M(hand,s*.097,.081,.013,0,0,-s*.61),0,0,0,.038,.093,.041,rubber,0,10);
}

export function gloveBox(k,f,flame) {
  const col=flame?0xff7c41:0x43fbed;
  counter(k,f,3.326,col,4);
  // A sealed experiment bay with cuffs, gauntlets, overhead lighting
  // and a slight blue reflection across the front pane.
  B(k,f,0,1.917,-.429,3.104,1.816,.135,ink);
  for(const x of [-1.471,1.471]){
    B(k,f,x,1.902,0,.163,1.871,1.036,white);
    B(k,f,x,1.798,.555,.102,1.297,.113,steel);
    lamps(k,M(f,x,2.362,.612,0,0,H),0,0,0,3,x<0?0:-1,white);
  }
  pad(k,f,0,2.837,0,3.176,.282,1.098,enamel,.052);
  for(const z of [-.227,.222])strip(k,M(f,0,2.696,z,0,H),2.337,col,1.04);
  B(k,f,0,2.837,.571,1.368,.103,.069,graphite);
  lamps(k,f,0,2.837,.606,9,flame?2:6,flame?amber:mint);
  for(const s of signs) {
    for(let j=0;j<7;j++)inset(k,f,s*(.314+.046*j),2.837,.611,.021,.057,black);
    vent(k,f,s*1.058,2.839,.557,.494,.137,4);
    B(k,f,s*.717,1.862,-.342,.073,1.59,.094,steel);
    for(let j=0;j<7;j++)inset(k,f,s*.717,1.194+j*.219,-.29,.041,.086,graphite);
    for(const y of [1.092,2.614])B(k,f,s*.891,y,-.294,.982,.054,.107,frame);
    for(const y of [1.211,2.193,2.563,2.84])stud(k,f,s*1.47,y,y>2.7?.554:y>2.45?.523:.617,.018,gun);
  }
  k.solid(M(f,0,1.998),1.58,.99,.531);
  k.live(new THREE.Mesh(new THREE.PlaneGeometry(2.789,1.665),k.glow(0x578aff,.07)),M(f,0,1.854,.493));
  for(const s of signs){
    const g=M(f,s*.879,1.57,.51);
    gauntlet(k,g,s);
    B(k,f,s*1.168,2.255,-.302,.226,.536,.091,frame);
    vent(k,f,s*1.168,2.317,-.252,.183,.284,6);
    lamps(k,f,s*1.168,2.072,-.256,3,s>0?1:-1);
    loom(k,f,[[s*1.178,2.966,0],[s*1.076,3.39,.047],[s*.648,3.653,-.243],[s*.648,4.165,-.394]],.059,0x435569);
    C(k,f,s*1.178,3.011,0,.091,.102,graphite);
  }
  k.light(M(f,0,2.362,.076),col,.912,3);
  const pos=M(f,0,1.844,.016);
  if(flame) {
    C(k,f,0,1.155,.017,.272,.244,of(CERAMIC,white),0,28);
    turned(k,M(f,0,0,.017),[[.279,1.198],[.279,1.25],[.249,1.286],[.106,1.286]],gun,28);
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
    C(k,f,0,1.219,0,.441,.37,enamel,0,32);
    C(k,f,0,1.417,0,.414,.088,of(GLASSY,ink),0,32);
    C(k,f,0,2.485,0,.37,.378,steel,0,32);
    for(const y of [2.431,2.488,2.545])C(k,f,0,y,0,.383,.024,frame,0,32);
    ring(k,f,2.356,.372,.008,mint,.56);
    let magnetic=0;
    const spikes=merged(k,b=>{
      sequence(19,i=>{
        const g=radial(I,i*.382,1,.081*Math.sqrt(i));
        const h=.808-i*.021;
        b.cyl(M(g,0,h*.5),.084,.008,h,of(GLASSY,0x263344),0,14);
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
    C(k,g,0,1.081,0,.455,.101,graphite,0,36);
    C(k,g,0,1.142,0,.388,.046,gun,0,32);
    turned(k,g,[[.46,1.039],[.46,1.104],[.45,1.123]],frame,36);
    rotor(k,M(g,0,1.205),carousel,t=>s*.524*t);
    k.post(M(g,0,1.255),.443,.239);
    for(const x of [-.647,.647]){
      C(k,g,x,1.358,0,.039,.648,stainless,0,16);
      C(k,g,x,1.056,0,.069,.081,graphite);
      C(k,g,x,1.589,0,.053,.061,gun);
      stud(k,g,x,1.659,.072,.017,gun);
    }
    pad(k,g,0,1.659,0,1.409,.119,.132,enamel,.021);
    inset(k,g,0,1.659,.071,1.106,.037,frame);
    pad(k,g,.337,1.656,0,.148,.156,.174,graphite,.019);
    lamps(k,g,.337,1.656,.087,2,0,mint);
    C(k,g,.337,1.556,0,.023,.088,stainless,0,12);
    C(k,g,.337,1.569,0,.041,.046,gun);
    B(k,g,-1.303,1.107,-.031,.153,.177,.165,frame);
    screen(k,M(g,-1.303,1.29,.116,0,-.403),.812,.451,s>0?1:3,mint);
    const v=k.at(s*5.587,-2.144,0);
    counter(k,v,2.832,blue);
    // Inclined binocular microscope on a translating sample stage.
    C(k,v,0,1.093,0,.39,.118,enamel,0,32);
    B(k,v,0,1.449,-.23,.222,.802,.231,steel);
    B(k,v,0,1.378,.028,.719,.072,.448,ink);
    B(k,v,0,1.431,.052,.194,.039,.32,of(GLASSY,0x85cbce));
    for(const d of signs)dial(k,M(v,d*.123,1.613,-.218,0,0,-d*H),d*.58,gun);
    B(k,v,0,1.812,0,.374,.221,.612,white);
    for(const x of [-.107,.107]){
      const eye=M(v,x,1.991,.247,0,.655);
      C(k,eye,0,0,0,.067,.446,graphite);
      C(k,eye,0,.126,0,.073,.028,steel);
      turned(k,eye,[[.072,.152],[.086,.223],[.076,.234],[.051,.234],[.051,.211]],of(SOFT,black),20);
      C(k,eye,0,.223,0,.047,.012,of(GLASSY,0x284362));
      C(k,v,x,1.595,.047,.048,.207,brass,0,16);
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
        const bottle=M(p,x,y-.242,0);
        turned(k,bottle,[[.127,-.011],[.127,.074],[.109,.074],[.109,-.005]],frame,20);
        vial(k,bottle,.101,.515,i+j);
        inset(k,M(bottle,0,0,0,-.64),0,.302,.106,.034,.118,enamel);
      }
    }
    for(const x of [-1.176,1.176])B(k,p,x,2.041,0,.08,2.102,.589,steel);
    rack(k,k.at(s*13.307,-2.296,1.789),1.472,3.578,blue,7);
    const r=k.at(s*11.233,2.338,.619,PI);
    block(k,r,0,0,0,3.733,1.237,.731,caseBlue);
    for(let j=0;j<4;j++) k.soft(r,.844,.883,.223,of(CLOTH,cream),.076,0,(j-1.5)*.907,0,.381);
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
  C(k,f,0,1.186,0,.537,.184,graphite,0,32);
  for(const s of signs) {
    const p=M(f,s*.512,0,0);
    block(k,p,0,1.662,0,.166,1.083,.293,white);
    const q=M(p,0,2.139,0,0,0,H);
    C(k,q,0,0,0,.23,.391,frame,0,24);
    C(k,q,0,-s*.2,0,.172,.078,brass,0,20);
    C(k,q,0,-s*.244,0,.093,.047,ink);
    loom(k,p,[[s*.113,2.076,0],[s*.159,1.717,-.071],[s*.042,1.302,-.239],[-s*.448,.661,-.165]],.028,fire);
  }
  const barrel=M(f,0,2.139,0,0,.855);
  C(k,barrel,0,.021,0,.354,1.062,white,0,28);
  for(const [y,r,h,c] of [[-.911,.095,.193,ink],[-.806,.139,.11,brass],[-.689,.127,.152,caseBlue],[-.594,.239,.116,steel],[-.492,.384,.142,ink],[-.353,.372,.059,brass],[.324,.375,.047,brass],[.443,.426,.259,ink],[.585,.424,.04,steel],[.611,.377,.035,of(GLASSY,0x2355c7)]]) C(k,barrel,0,y,0,r,h,c,0,24);
  k.solid(barrel,.374,.649,.369);
  C(k,barrel,0,-1.013,0,.071,.032,of(GLASSY,0x326291),0,20);
  turned(k,M(barrel,0,-1.008,0,0,PI),[[.101,-.041],[.114,.024],[.099,.039],[.079,.039],[.076,-.023]],of(SOFT,ink),24);
  for(const s of signs) {
    const pinion=M(f,s*.512,1.756,.151);
    disc(k,pinion,0,0,0,.078,.049,gun,20);
    dial(k,M(pinion,0,0,.023,0,H),s*.68,caseBlue);
    for(const y of [1.32,1.916])stud(k,pinion,0,y-1.756,.005,.021,gun);
  }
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
    C(b,I,0,.19,.243,.059,.191,of(SOFT,fire),0,16);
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
  for(const s of signs){
    B(k,f,s*1.954,0,.043,.071,2.411,.098,frame);
    for(const y of [-1.137,0,1.137])stud(k,f,s*1.954,y,.097,.016,stainless);
  }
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
    for(let j=0;j<5;j++)k.soft(q,.481,.229,.971,of(CLOTH,0x607ba4),.083,0,(j-2)*.49,.851);
    k.soft(q,.446,.223,.812,of(CLOTH,cream),.079,0,s*.918,1.032);
    for(const z of [-.343,.343])B(k,q,-s*.87,1.021,z,.092,.331,.066,brass);
    B(k,q,-s*.87,1.173,0,.119,.066,.737,of(SOFT,fire));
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
      const x=(j-1.5)*.527, y=1.551+.224*Math.cos(j), top=y-.2;
      C(k,r,x,1.017+(top-1.017)*.3,.04,.047,(top-1.017)*.6,steel);
      const lens=M(r,x,y,0,.15*s,-.2);
      C(k,r,x,(1.017+top)/2,.04,.039,top-1.017,steel); // up to the frame, not through the glass
      T(k,lens,.202,.036,brass,0,24);
      C(k,M(lens,0,0,0,0,H),0,0,0,.188,.052,of(GLASSY,[0x548cff,0xe68c43,0x39cabe,0xb070d5][j]),0,24);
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


export function servers(k,f,accent) {
  const w=1.793,h=3.966,pitch=(h-.16)/12;
  block(k,f,0,0,0,w,h,.4,frame);
  for(const s of signs) {
    B(k,f,s*.834,0,.24,.093,3.911,.109,steel);
    inset(k,f,s*.834,0,.3,.04,3.834,graphite);
    B(k,f,0,s*1.939,.22,1.56,.058,.078,gun);
    B(k,f,s*.77,0,.253,.023,3.805,.119,of(PAINT,accent));
  }
  for(let i=0;i<12;i++){
    const g=M(f,0,(i-5.5)*pitch);
    B(k,g,0,0,.227,1.49,.293,.091,of(SATIN,i%4?0x415369:0x75889a));
    for(const s of signs)stud(k,g,s*.705,.089,.278,.014,stainless);
    // Air slots with closely spaced cross wires behind the ejector.
    inset(k,g,.014,0,.278,.7,.198,seal);
    for(let j=-10;j<=10;j++) inset(k,g,.014+j*.032,0,.283,.009,.197,gun);
    for(let j=-3;j<=3;j++) inset(k,g,.014,j*.026,.288,.698,.005,steel);
    B(k,g,-.531,0,.283,.234,.181,.045,graphite);
    for(const x of [-.611,-.451])B(k,g,x,0,.316,.031,.067,.082,steel);
    B(k,g,-.531,0,.352,.205,.043,.039,of(SOFT,0x1d2531));
    inset(k,g,-.531,.052,.31,.112,.012,of(PAINT,accent));
    B(k,g,.535,0,.282,.242,.199,.039,graphite);
    B(k,g,.535,-.034,.308,.181,.067,.026,steel);
    inset(k,g,.535,-.034,.326,.124,.021,gun);
    lamps(k,g,.535,.045,.302,3,i%5===4?-1:i%3,i===7?amber:mint);
    for(const x of [-.834,.834]) for(const y of [-.091,0,.091])inset(k,g,x,y,.305,.022,.033,black);
  }
  k.rail(M(f,-w*.5+.068,-h*.35,.38,PI),M(f,-w*.5+.068,h*.35,.38,PI),accent);
}

// One optical memory cell, instanced around the drum. Vertex colours
// mask the animated signal so it shows through two rows of apertures.
// The housing and lenses together occupy the original 111 x 81 x 33 mm.
function memoryCell() {
  const box=new THREE.BoxGeometry(.111,.081,.0285).translate(0,0,-.00225).toNonIndexed();
  const p=Array.from(box.attributes.position.array),rgb=p.map(()=>.048);
  for(const s of signs)for(let i=0;i<4;i++){
    const x=(i-1.5)*.024, y=s*.014;
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      p.push(x+.008*a,y+.009*b,.0165);
      const light=b>0?1:.66;
      rgb.push(light,light,light);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  return geo;
}

export function data(k) {
  const violet=0x9b75ff;
  overhead(k,cyan,2);
  const f=k.at(0,-1.994,0);
  drum(k,f,2.5,.689,5,ink);
  for(const s of signs){
    const p=M(f,0,s===1?0:5,0,0,s===1?0:PI);
    C(k,p,0,.481,0,.759,.974,frame,0,48);
    for(let i=0;i<4;i++)C(k,p,0,.14+i*.219,0,.774,i===3?.017:.057,i===3?cyan:steel,i===3?.63:0,48);
    C(k,p,0,1.094,0,.721,.266,steel,0,48);
    ring(k,p,1.229,.709,.012,violet,.83,48);
    for(let i=0;i<20;i++){
      const lug=radial(p,i,20,.724,1.092);
      B(k,lug,0,0,0,.164,.183,.068,graphite);
      for(const x of signs)stud(k,lug,.052*x,0,.039,.014,alloy);
    }
  }
  let signal=0,mode=0,spin=0;
  // Three bands of moving optical memory. Pattern updates write one
  // instanced colour buffer, independent of the static room bake.
  const bits=new THREE.InstancedMesh(memoryCell(),new THREE.MeshBasicMaterial({vertexColors:true}),32*21);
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
          drum(k,g,2.052,.233,4.104,steel,0,24);
          for(let j=0;j<7;j++) C(k,g,0,.341+j*.544,0,.255,.112,j===4?of(PAINT,cyan):frame,0,24);
          C(k,g,0,4.46,0,.119,.774,brass,0,20);
          B(k,g,0,2.028,.24,.084,2.869,.037,graphite);
          inset(k,g,0,2.028,.264,.021,2.794,of(GLASSY,0x56b5bc));
          lamps(k,g,0,1.64,.264,2,0,mint);
        }
      } else {
        servers(k,p,i%2?cyan:violet);
      }
    }
    for(const j of [0,1,2,3]){
      const points=[];
      for(let i=0;i<8;i++)points.push(k.at(s*(13.41-i*1.711),-1.583,3.498+j*.122));
      points.push(k.at(s*.901,-1.593,3.493+j*.127),k.at(s*.411,-1.589,4.139+j*.147));
      k.pipe(points,.041,of(RUBBER,[blue,cyan,ink,violet][j]),0,10);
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
          B(k,g,x,y,.458,.104,1.046,.125,i%3?steel:gun);
          for(let l=0;l<8;l++)inset(k,g,x,y+.407-l*.044,.526,.072,.022,seal);
          const latch=M(g,x,y-.248,.526);
          B(k,latch,0,0,.009,.077,.39,.044,graphite);
          B(k,latch,0,-.024,.036,.048,.227,.028,steel);
          inset(k,latch,0,.068,.055,.038,.028,(n+i+j)%3?cyan:violet);
          lamps(k,M(g,x,y+.011,.521,0,0,H),0,0,0,2,(n+i+j)%3-1,mint);
        }
      }
      k.rail(M(g,.631,.545,.44,PI),M(g,.631,3.928,.44,PI),brass);
    }
    // Large liquid return line with a visible impeller.
    const g=k.at(s*10.548,2.244,2.143,PI);
    block(k,g,0,0,0,1.838,4.286,.871,caseBlue);
    for(const y of [-.901,.901]){
      const h=M(g,0,y,.499,0,H);
      extractor(k,h,t=>s*t*1.75);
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
export function leaf(k,f,len,w,col) {
  k.put(leafGeo.clone(),f.clone().scale(V(w,len,len)),col,.052);
}
export function rosette(k,f,seed,col) {
  for(let i=0;i<9;i++){
    const g=M(f,0,.027,0,i*2.39+seed,-.121-i*.152);
    leaf(k,g,.311+.065*Math.sin(i*31+seed),.224,i%3?col:0xa9d846);
  }
}
export function growRack(k,s,n,accent) {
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
    for(const z of [-.208,.208])strip(k,M(f,0,y+gap-.19,z,0,H),2.524,pink,1.631);
    for(let i=0;i<5;i++){
      const g=M(f,(i-2)*.487,y+.167,Math.sin(i*9+j)*.142);
      C(k,g,0,.038,0,.155,.091,of(CERAMIC,0x936643),0,20);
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
    C(k,f,x,1.137,0,.197,.224,graphite,0,24);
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
  for(const z of [-.223,0,.223])strip(k,M(f,0,3.779,z,0,H),3.613,pink,1.73);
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
      drum(k,h,1.636,.392,3.272,of(POWDER,white),0,32);
      for(const y of [.362,2.671,3.086]) C(k,h,0,y,0,.413,.136,of(SATIN,[green,blue,brass][j]),0,32);
      B(k,h,0,1.548,.401,.134,1.511,.043,ink);
      inset(k,h,0,1.548,.428,.071,1.417,of(GLASSY,0x496074));
      inset(k,h,0,1.322-j*.143,.433,.048,.934-j*.27,of(GLASSY,0x48a8c0));
      for(let i=0;i<16;i++)inset(k,h,-.037,.914+i*.084,.438,i%5?.016:.039,.009,white);
      disc(k,h,0,1.949,.412,.12,.082,gun,20);
      dial(k,M(h,0,1.949,.452,0,H),.71*j,caseBlue);
      loom(k,h,[[0,3.21,0],[0,3.541,.1],[s*.386,3.762,.163],[s*.386,4.282,0]],.056,[green,blue,brass][j]);
    }
    const p=k.at(s*3.746,2.148,0,PI);
    counter(k,p,3.172,green,4);
    screen(k,M(p,0,1.337,.068,0,-.441),1.394,.521,s<0?3:1,green);
    for(const x of [-1.11,1.11]){
      C(k,p,x,1.109,0,.164,.18,of(CERAMIC,white),0,20);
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

