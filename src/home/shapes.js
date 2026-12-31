// Station modules in metres. The glass is a separate pass. Keep the apertures
// open even on the backs of the plates and the undersides of the decks.
import { BufferGeometry, Float32BufferAttribute, Quaternion, Vector3 } from 'three';
import { rail, brace } from './restraints.js';
import { fit } from './rooms.js';
import { at, PAL, TEAM } from '../versus/forge.js';

const { black, dark, grey, steel, white, copper, gold, orange, warm, ice } = PAL;
const graphite = 0x414b59, cyan = 0x52eaff, arcBlue = 0x2689e9;
const pi = Math.PI, half = pi / 2, tau = 2*pi, sides = [-1,1];
const { sin, cos } = Math;
const polar = (a,r,z) => [r*cos(a), r*sin(a), z];
const loop = (n,fn) => { for (let i=0; i<n; i++) fn(tau*i/n,i); };

// Round things are round from as near as one gets; the same factor everywhere, so that neighbours meet.
const fine = n => n>6 && n<13 ? n*2 : n*3;

function frame(k, base = at()) {
  const place = (...p) => base.clone().multiply(at(...p));
  const sub = (...p) => frame(k,place(...p));
  const up = (x=0,y=0,z=0) => sub(x,y,z,-half);
  const yaw = a => sub(0,0,0,0,a);
  const roll = a => sub(0,0,0,0,0,a);
  function faces(v,c,e=0) {
    if (!v.length) return;
    const g = new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(v,3));
    g.computeVertexNormals();
    k.put(g,base,c,e);
  }
  function quad(a,b,d,h,c,e) { faces([...a,...b,...d, ...a,...d,...h],c,e); }
  function box(x,y,z,w,h,d,c,e=0,rx=0,ry=0,rz=0) {
    k.box(place(x,y,z,rx,ry,rz),w,h,d,c,e);
  }
  function mark(x,y,z,w,h,c,e=0,rz=0) {
    const a=w/2, b=h/2;
    sub(x,y,z,0,0,rz).quad([-a,-b,0],[a,-b,0],[a,b,0],[-a,b,0],c,e);
  }
  function rod(a,b,r,c,n=6,e=0,open=false) {
    const p=new Vector3(...a), q=new Vector3(...b), axis=q.clone().sub(p);
    const m=at().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(
      new Vector3(0,1,0),axis.clone().normalize())).setPosition(p.lerp(q,.5));
    k.cyl(base.clone().multiply(m),r,r,axis.length(),c,e,n,0,0,0,open);
  }
  // Loft a profile around +Z. Positive travel faces outwards, returning
  // along -Z lines the bore. Each stop colours the band leading to it.
  function loft(n,angles,start,...bands) {
    n=fine(n);
    function ring(z,r) {
      const [a,b]=angles(r);
      return Array.from({length:n+1},(_,i)=>polar(a+(b-a)*i/n,r,z));
    }
    let prev=ring(...start), radius=start[1];
    for (const [z,r,c,e] of bands) {
      const next=ring(z,r), v=[];
      for (let i=0;i<n;i++) {
        if (radius) v.push(...prev[i],...prev[i+1],...next[i+1]);
        if (r) v.push(...prev[i],...next[i+1],...next[i]);
      }
      faces(v,c,e);
      prev=next; radius=r;
    }
  }
  const arc = (n,a,b,...p) => loft(n,()=>[a,b],...p);
  const turn = (n,...p) => arc(n,0,tau,...p);
  return { sub,up,yaw,roll,faces,quad,box,mark,rod,arc,turn,loft };
}

// Keep the original entry points on the same pressure shells as the worker.
export { tubeOut, tubeIn, armOut, armIn, shaftOut, shaftIn, drive, strut, post,
  wallDoor, wallRound, skinDoor, skinRound, domeOut, domeIn, domePortal,
  hubOut, hubIn, hubCap, hubLid, solarHub } from './frame.js';

// Paired coolant manifolds feed a toroidal containment vessel. A faceted
// cross section keeps the large ring cheap and leaves room for the coils.
export function reactorOut(k) {
  const f=frame(k);
  f.up().turn(32,[2.29,1.974],[2.29,2.927,dark],[2.54,3.104,grey],
    [2.71,3.104,graphite],[2.885,3.218,steel],[3.18,3.218,arcBlue],
    [3.445,3.071,graphite],[3.614,2.789,white],[3.614,2.466,arcBlue],
    [3.487,2.154,steel],[3.229,1.969,graphite],[2.876,1.969,steel],
    [2.29,1.974,dark]);
  loop(16,(a,i)=>{
    const m=at(0,0,0,0,a);
    rail(k,m.clone().multiply(at(0,3.587,2.553,-half)),.792,orange,.13,.024);
    for(const t of sides){
      const g=m.clone().multiply(at(t*.386,3.068,3.216));
      k.box(g,.364,.702,.074,graphite);
      for(let j=-4;j<=4;j++)k.box(g,.319,.03,.067,steel,0,0,j*.071,.058);
      k.cyl(g.clone().multiply(at(0,.348,.061,0,0,half)),.034,.034,.39,copper,0,10);
    }
    const coil=f.yaw(a);
    coil.box(0,3.516,2.597,i%2?.135:.288,.294,1.199,i%2?copper:dark);
    coil.box(0,3.069,3.169,i%2?.142:.297,.799,.248,i%2?copper:steel);
    if (!(i%2)) coil.box(0,3.696,2.643,.209,.101,.63,TEAM);
  });
  loop(4,a=>{
    const side=f.yaw(a);
    side.rod([-2.92,1.962,3.714],[2.94,1.962,3.714],.148,copper,5,0,true);
    side.box(0,2.173,3.604,5.51,.112,.329,graphite);
    for (const s of sides) {
      const x=2.78*s;
      side.box(x,1.625,3.573,1.065,1.339,.264,dark);
      side.rod([x,1.124,3.817],[x,2.455,3.817],.204,steel);
      side.rod([x,2.455,3.817],[x*.709,2.695,2.216],.189,copper,6,0,true);
      for (let i=0;i<4;i++) side.box(x,1.181+i*.219,3.817,.803,.083,.611,i===3?TEAM:graphite);
      side.box(s*1.529,1.968,3.708,.244,.403,.418,steel);
    }
  });
}

export const reactorIn=fit('reactor');

// One 4.62 m deployment bay. The mast joints overlap, the blankets do not.
// Each half folds along the copper seams. Kapton faces away from the star.
export function solarWing(k) {
  const f=frame(k),front=f.up(),back=f.sub(0,0,0,half);
  const foil=0xd49a47,wire=0xd5dfe6,edge=0x8c5729;
  const x0=.22,step=.37,span=4.44;
  f.turn(8,[-.528,.121],[.528,.121,dark],[.528,0,TEAM]);
  for(const s of sides){
    f.box(.153,0,s*.339,.298,.301,.188,TEAM);
    f.rod([.05,-.135,s*.119],[4.67,-.135,s*.119],.021,steel,10);
    f.rod([.05,.101,s*.119],[4.67,.101,s*.119],.017,steel,10);
  }
  for(let i=0;i<=12;i++){
    const x=x0+i*step;
    f.box(x,-.018,0,.041,.278,.283,i%3===0?TEAM:graphite);
    f.box(x,-.173,0,.061,.025,.278,steel);
    if(i===12)break;
    for(const s of sides){
      f.rod([x,-.135,s*.118],[x+step,.101,s*.118],.011,gold,6);
      f.rod([x,.101,s*.118],[x+step,-.135,s*.118],.009,steel,6);
      f.rod([x,.098,s*.118],[x+step,.098,-s*.118],.009,steel,6);
    }
  }
  for(const s of sides){
    for(const x of [x0,x0+span]){
      f.box(x,0,s*2.206,.08,.102,4.188,graphite);
      f.box(x,.044,s*2.231,.045,.02,4.116,steel);
      f.box(x,0,s*4.226,.078,.147,.124,gold);
      f.rod([x,-.066,s*.146],[x,-.066,s*4.208],.013,wire,8);
    }
    for(const z of [.222,4.237])f.rod([x0,0,s*z],[4.66,0,s*z],.014,wire,8);
    for(let i=0;i<12;i++){
      const x=x0+(i+.5)*step,w=i===0||i===11?.303:.354;
      const X=x+(i===0?.025:i===11?-.025:0);
      f.box(X,-.012,s*2.23,w,.024,3.913,i%2?foil:0xe9b85e);
      back.mark(X,s*2.23,.025,.029,3.884,edge);
      for(const a of sides){
        f.box(X+a*w*.478,.003,s*2.23,.009,.012,3.892,edge);
        for(const z of [.25,4.199])f.box(X+a*w*.373,.001,s*z,.028,.023,.104,steel);
      }
      for(let j=0;j<16;j++){
        const z=s*(.414+j*.242);
        front.mark(X,-z,.003,w-.028,.235,[0x0d2151,0x112e65,0x143975,0x102957][(3*i+j*j+j)%4]);
        for(const a of sides)front.mark(X+a*w*.226,-z,.005,.004,.232,0x779aba);
        front.mark(X,-z,.005,.004,.232,0x4777a5);
        if(j%4===0)back.mark(X,z,.026,w-.01,.018,edge);
      }
    }
    for(const t of sides){
      const x=t<0?.248:4.632;
      for(const z of [2.192,4.218]){
        f.rod([x,-.068,s*z],[2.44,-.144,s*.121],.008,wire,6);
        f.rod([x,-.068,s*z],[x-t*.29,-.079,s*(z-.527)],.014,steel,6);
      }
    }
  }
}
export const BUILDER_TIP = [0,.061,-.244];

export function builder(k) {
  const f=frame(k);
  function shell(m,w,h,d,c,r) { k.soft(m,w,h,d,c,r); }
  shell(at(0,0,.004,-.18),.052,.157,.064,graphite,.009);
  shell(at(0,-.069,.016,-.18),.062,.037,.078,orange,.006);
  for (let i=0;i<4;i++) f.box(0,-.046+i*.016,.013-i*.003,.056,.007,.061,black,0,-.18);
  shell(at(0,.054,-.057),.088,.082,.216,dark,.012);
  shell(at(0,.076,-.049),.097,.057,.181,white,.01);
  shell(at(0,.046,-.131),.102,.067,.076,orange,.009);
  for (const s of sides) {
    const cheek=f.sub(s*.049,.072,-.045,0,s*half);
    cheek.box(0,0,0,.079,.031,.009,graphite);
    for (let i=-2;i<=2;i++) cheek.mark(i*.013,0,.006,.006,.019,i===2?cyan:black,i===2?1.6:0,-.24);
    cheek.sub(.058,0,0).turn(6,[-.004,.008],[.004,.008,steel],[.004,0,black]);
  }
  f.box(0,-.006,-.043,.012,.038,.012,orange,0,-.4);
  f.rod([0,-.026,-.018],[0,-.026,-.065],.005,steel);
  f.rod([0,-.026,-.065],[0,.019,-.084],.005,steel);
  const display=f.sub(0,.061,.052,-.145);
  display.box(0,0,0,.076,.059,.022,black);
  display.mark(0,.002,.012,.063,.042,0x134c65,.68);
  display.sub(-.011,.002,.013).turn(16,[0,.014],[0,.011,cyan,1.9]);
  display.mark(-.011,.002,.013,.005,.005,white,1.6,pi/4);
  for (let i=0;i<4;i++) display.mark(.017,.011-i*.006,.013,.014-i*.002,.003,i===3?orange:ice,1.8);
  // Two forks support the annulus from below, leaving a clear sight line.
  const head=f.sub(...BUILDER_TIP);
  head.turn(28,[-.013,.034],[-.013,.045,steel],[-.007,.051,graphite],
    [.006,.051,orange],[.014,.045,white],[.014,.034,dark],[.01,.03,cyan,2.2],[-.013,.034,steel]);
  for (const s of sides) {
    head.rod([s*.033,-.027,.001],[s*.033,-.023,.09],.011,steel);
    head.rod([s*.033,-.027,.028],[s*.033,-.024,.052],.014,copper);
  }
  loop(3,a=>{
    const prong=head.roll(a);
    prong.box(0,.041,-.017,.02,.025,.054,graphite);
    prong.box(0,.039,-.042,.014,.017,.024,cyan,2.4);
    prong.box(0,.041,.012,.016,.018,.012,ice,1.8);
  });
  k.pipe([[-.033,.026,-.11],[-.052,.001,-.137],[-.051,-.002,-.198],[-.033,.035,-.229]]
    .map(p=>new Vector3(...p)),.005,orange);
}

// A restrained pilot faces -Z. The side displays fold on two elbow arms.
export function helm(k) {
  const lit=0x6fe6ff, warm=0xffb45e;
  k.soft(at(0,.061,-.237),1.032,.122,.501,graphite,.034);
  k.soft(at(0,.459,-.247),.628,.809,.302,white,.057);
  brace(k,at(0,0,-.077),.691,.641,.414);
  for(const s of sides){
    const x=s*.375;
    k.cyl(at(x,.464,-.254),.053,.053,.732,steel,0,16);
    rail(k,at(x,.496,-.213,0,0,half),.513,orange,.119);
    rail(k,at(s*.472,.878,.027,-half,0,half),.314,orange,.092);
    for(const y of [.196,.391,.586]){
      k.box(at(x,y,-.254),.138,.061,.136,graphite);
      k.box(at(0,y,-.407),.431,.065,.028,black);
    }
    k.pipe([new Vector3(x,.762,-.257),new Vector3(s*.493,1.062,-.278),new Vector3(s*.644,1.194,-.118)],.018,orange,0,10);
    k.cyl(at(s*.494,1.063,-.281,half),.071,.071,.11,graphite,0,24);
    k.cyl(at(s*.494,1.063,-.223,half),.047,.047,.03,steel,0,20);
    k.box(at(s*.483,1.057,-.256,0,-s*.619),.383,.074,.061,steel);
  }
  k.box(at(0,1.026,-.316),.157,.421,.093,graphite);
  k.soft(at(0,.86,.02,.3),1.06,.12,.52,white,.05); k.soft(at(0,.915,.04,.3),.94,.03,.42,black,.012);
  k.soft(at(0,.83,.275,.3),1.1,.05,.05,graphite,.02);
  for(const s of [-1,0,1]) { const m=at(s*.62,1.323,-.24+Math.abs(s)*.17,-.16,-s*.62); k.soft(m,.62,.42,.05,graphite,.03); k.soft(m.clone().multiply(at(0,0,.024)),.56,.36,.02,black,.012); const q=(x,y,w,h,c,g)=>k.box(m.clone().multiply(at(x,y,.036)),w,h,.004,c,g);
    if(!s) { k.torus(m.clone().multiply(at(0,0,.037)),.13,.0035,lit,1.6); k.torus(m.clone().multiply(at(0,0,.037)),.075,.0025,lit,1.1); q(0,0,.3,.003,lit,1); q(0,0,.003,.3,lit,1); q(.05,.045,.02,.02,warm,2); }
    else { for(let i=0;i<6;i++) q(-.2+i*.08,-.13+(.05+.1*Math.abs(Math.sin(i*2.1+s)))/2,.05,.05+.1*Math.abs(Math.sin(i*2.1+s)),i===3?warm:lit,1.1); for(let i=0;i<4;i++) q(-.09-(i%2)*.03,.135-i*.034,.3-(i%2)*.06,.01,lit,.7); }
    k.pipe([new Vector3(s*.438,.837,-.204),new Vector3(s*.493,1.071,-.263),new Vector3(s*.62,1.31,-.282+Math.abs(s)*.156)],.036,steel,0,12); }
  k.cyl(at(.36,.96,.05,.3),.055,.06,.05,graphite,0,28); k.cyl(at(.36,1.04,.03,.12),.018,.016,.14,steel,0,16); k.soft(at(.36,1.13,.02,.12),.05,.09,.055,black,.02); k.ball(at(.36,1.18,.02),.013,orange,1.4);
  k.box(at(-.36,.94,.05,.3),.1,.03,.22,graphite); k.box(at(-.36,.958,.05,.3),.014,.006,.19,warm,1.3); k.cyl(at(-.36,1,.01,-.25),.012,.012,.1,steel,0,14); k.soft(at(-.36,1.055,0,-.25),.11,.035,.045,orange,.015);
  k.cyl(at(0,.945,.03,.3),.09,.1,.03,steel,0,40); k.torus(at(0,.965,.03,1.87),.088,.006,lit,2); for(const r of [[0,0],[1.57,0],[1.57,1.57]]) k.torus(at(0,1.075,.0,r[0],r[1]),.075,.0022,lit,1.6); k.ball(at(0,1.075,0),.018,warm,2);
  for(let i=0;i<5;i++) k.box(at(-.16+i*.08,.915,.16,.3),.045,.02,.03,i===1?orange:steel,i===1?1.2:.15);
}
