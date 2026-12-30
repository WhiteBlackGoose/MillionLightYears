import {newSuit,stepSuit} from '../src/suit.js';
// The attackers against the ship, run without a picture: they come, they hit
// its real shape, peaceful worlds stay quiet, and a second game can follow.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const el=()=>new Proxy({style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},querySelector:()=>el()},{get:(o,k)=>k in o?o[k]:undefined,set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:el,body:el()};globalThis.innerWidth=800;globalThis.innerHeight=600;
const {hostiles,HOST,LEVELS}=await import('../src/hostiles.js');
const {strike}=await import('../src/combat/sections.js');
const {ShipDamage}=await import('../src/combat/damage.js');
const {WEAPONS}=await import('../src/combat/weapons.js');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const none=()=>{},R=2e6;
function world(){return {name:'Test',kind:'rock',type:'terran',R,hMax:4000,pos:V(0,0,0),vel:V(),spinQ:new T.Quaternion(),g:8,P:{seed:1},terrain:{qi:new T.Quaternion(),R,height:()=>0,edits:{height:()=>0,holes:[]},ready:true}};}
function game(over={}){
  const laser={fx:{puff:none,burst:none,fireball:none},missiles:[],spray:none,impact:none,flash:none,dropMissile:none},audio={boom:none,tone:none,shot:none};
  const bots=hostiles(new T.Scene(),audio,laser),b=world(),cam=new T.PerspectiveCamera(64,1.5,.1,1e9),D=new ShipDamage(),q=new T.Quaternion().setFromUnitVectors(V(0,0,-1),V(0,1,0)),qi=q.clone().invert();
  const st=v=>{v=v.clone().applyQuaternion(qi);return v.set(v.x,-v.z,v.y);},log={ship:0,suit:0,kinds:new Set(),low:1e9};
  const c={dt:.03,camera:cam,ref:b,nb:b,bodies:[b],W:1,alt:0,state:'landed',inside:true,dead:false,cave:false,threat:4,aimDir:V(0,1,0),shipPos:V(0,R+90,0),shipQ:q,shipR:64,walkPos:V(160,R+1.75,0),
    strike:(a,z)=>{const h=strike(st(a),st(z));if(h)h.out=V(h.n.x,h.n.z,-h.n.y).applyQuaternion(q);return h;},hit:(a,dir,kind,h)=>{log[kind==='ship'?'ship':'suit']++;if(kind==='ship'){assert.ok(h&&h.id);D.hit(h.id,1.5+a*1.6,h.p,h.n);}},say:none,toast:none,...over};
  c.camPos=c.aimFrom=c.shipPos.clone();
  return {bots,c,D,log,run(s,each){for(let t=0;t<s;t+=c.dt){bots.update(c);D.step(c.dt);for(const m of bots.bots){log.kinds.add(m.kind);if(m.dom==='s')log.low=Math.min(log.low,m.p.clone().add(b.pos).length()-R);}each?.(t);if(!isFinite(bots.bots[0]?.p.x??0))throw Error('lost');}}};
}
Object.assign(HOST,{on:true});
test('on a deadly world the standing ship is attacked with its crew inside, and hurt',()=>{
  const g=game();g.run(420);
  assert.ok(g.log.kinds.has('hover'),[...g.log.kinds].join());assert.ok(g.log.ship>10,`${g.log.ship} hits`);assert.ok(g.D.bad.size>0);assert.equal(g.log.suit,0);
  assert.ok(g.log.low>0||g.log.low===1e9,'no craft through the ground: '+g.log.low);
});
test('with the pilot on foot both the ship and the pilot are in danger',()=>{
  const g=game({state:'walk',inside:false});g.run(420);assert.ok(g.log.ship>3&&g.log.suit>3,JSON.stringify([g.log.ship,g.log.suit]));
});
test('every weapon hits drones on the ground and craft in space alike',()=>{
  for(const weapon of ['turret','pistol','rover','missile'])for(const type of ['hover','raider']){
    if(type==='raider'&&weapon==='pistol')continue; // their guns reach further than a hand weapon
    const g=game({threat:0,state:'walk',inside:weapon==='turret'}),{c,bots}=g;Object.assign(HOST,{level:'easy'});bots.update(c);bots.spawn(type,c);
    let hurt=false;
    for(let t=0;t<120&&!hurt;t+=c.dt){
      const m=bots.bots.filter(m=>type==='hover'?m.dom==='g':m.dom==='s').sort((a,b)=>a.p.length()-b.p.length())[0],hp=m?.hp;
      c.shipGun=false;c.handGun=null;c.gunFrom=undefined;
      if(m){const w=m.dom==='g'?m.p.clone():m.p.clone();
        if(weapon==='turret'){const from=c.shipPos.clone(),dir=w.clone().sub(from).normalize();c.aimDir=bots.leadMark(from,dir,WEAPONS.turret)||dir;c.shipGun=true;c.gunFrom=()=>({p:from.clone(),dir:c.aimDir.clone(),at:o=>o.copy(from)});}
        else if(weapon==='pistol'){const dir=w.clone().sub(c.walkPos).normalize();c.aimDir=bots.leadMark(c.walkPos,dir,WEAPONS.pistol)||dir;c.handGun={p:c.walkPos.clone(),dir:c.aimDir.clone()};}
        else if(weapon==='rover'){const p=w.clone();bots.roverHit(c.nb,p.clone().add(V(0,-3,0)),p.clone().add(V(0,3,0)));}
        else bots.missileHit({p:w.clone(),bot:m});}
      bots.update(c);if(m&&(m.hp<hp||!m.alive))hurt=true;}
    HOST.level='normal';assert.ok(hurt,weapon+' never hurt a '+type);}
});
test('on a peaceful world nobody comes',()=>{const g=game({threat:0});g.run(420);assert.equal(g.bots.bots.length,0);assert.equal(g.log.ship,0);});
test('in open space they find the ship too, whether the pilot sits at the controls or not',()=>{
  let n=0;for(let i=0;i<3&&!n;i++){const g=game({state:'fly',ref:null,nb:null,bodies:[],alt:Infinity,threat:4,shipPos:V(0,1e9,0)});g.run(700);n+=g.log.ship;}assert.ok(n>0);
});
test('hostiles off: nothing happens at all',()=>{HOST.on=false;const g=game();g.run(200);HOST.on=true;assert.equal(g.bots.bots.length,0);assert.equal(g.log.ship,0);});
test('a second game follows the first and can hit back',()=>{
  const a=game(),b=game();a.bots.share(true);b.bots.follow(true);let n=0;
  for(let t=0;t<300&&n<400;t+=.03){a.run(.03);const s=JSON.parse(JSON.stringify(a.bots.exportState()));for(const e of a.bots.take())b.bots.applyEvent(JSON.parse(JSON.stringify(e)));b.bots.importState(s);b.bots.update(b.c);
    if(a.bots.bots.length){n++;assert.deepEqual(b.bots.bots.map(m=>m.id).sort(),a.bots.bots.map(m=>m.id).sort());}}
  assert.ok(n>100,'none came');const m=a.bots.bots[0]||null;if(m){const hp=m.hp;a.bots.applyEvent({t:'hurt',id:m.id,a:5});assert.ok(m.hp<hp);}
});
test('hard: they come everywhere and often; easy leaves peaceful worlds alone',()=>{
  const seen=level=>{HOST.level=level;let n=0;const g=game({threat:0}),ids=new Set();for(let t=0;t<240;t+=2){g.run(2);for(const m of g.bots.bots)ids.add(m.id);}n=ids.size;HOST.level='normal';return n;};
  assert.equal(seen('easy'),0);assert.ok(seen('hard')>3);assert.deepEqual(Object.values(LEVELS).map(l=>l.name),['Easy','Medium','Hard']);assert.ok(LEVELS.hard.every<LEVELS.normal.every&&LEVELS.normal.every<LEVELS.easy.every);
});
test('a pistol shot ends where the sight was: on the ground, on a tree, never behind it',()=>{
  const g=game({threat:0,state:'walk',inside:false}),{c,bots}=g;HOST.level='easy';HOST.on=false;const ends=[];bots.probe=e=>ends.push(e.clone());bots.update(c);
  const from=V(160,R+1.6,0),ground=V(200,Math.sqrt(R*R-200*200),0);
  for(const [t,stop] of [[ground,0],[ground,ground.distanceTo(from)+.1],[V(190,R+4,0),V(190,R+4,0).distanceTo(from)]]){c.handGun={p:from.clone(),dir:t.clone().sub(from).normalize(),stop};bots.update(c);c.handGun=null;for(let i=0;i<5;i++)bots.update(c);const e=ends.at(-1);assert.ok(e.distanceTo(t)<1,`${e.distanceTo(t)} m off`);}
  assert.equal(ends.length,3);HOST.on=true;HOST.level='normal';
});

const foot=(o={})=>game({state:'walk',inside:false,shipPos:V(0,R+90,4000),threat:0,...o});
const alone=(g,kind)=>{Object.assign(HOST,{level:'normal',raiders:false,hunters:false,turrets:false});g.bots.update(g.c);g.bots.spawn(kind,g.c);return g.bots.bots.filter(m=>m.kind===kind);};
const back=()=>Object.assign(HOST,{level:'normal',raiders:true,hunters:true,turrets:true});
test('two pistol hits bring down a drone or a lancer at every level, one a mite',()=>{
  for(const level of ['easy','normal','hard'])for(const [kind,n] of [['hover',2],['lancer',2],['mite',1]]){const g=foot();alone(g,kind);HOST.level=level;g.bots.clear();g.bots.spawn(kind,g.c);const m=g.bots.bots.find(q=>q.kind===kind);let k=0,won=null;g.c.reward=q=>won=q;
    while(m.alive&&k<9){k++;const p=m.p.clone();g.c.handGun={p:p.clone().add(V(0,20,0)),dir:V(0,-1,0)};g.bots.update(g.c);g.c.handGun=null;for(let i=0;i<3&&m.alive;i++)g.bots.update(g.c);}assert.equal(k,n,kind+' '+level);assert.equal(won,kind);}back();
});
test('mites reach a person and burst; none is left',()=>{const g=foot(),l=alone(g,'mite');assert.equal(l.length,5);let by=null;const was=g.c.hit;g.c.hit=(...a)=>{by=a[5];was(...a);};g.run(120);assert.ok(g.log.suit>=3,g.log.suit+' reached');assert.equal(by,'Mite');assert.ok(l.every(m=>!m.alive));back();});
test('a lancer hits who stands still and misses who steps aside',()=>{
  const still=foot();alone(still,'lancer');still.run(40);assert.ok(still.log.suit>=2,'still '+still.log.suit);
  const quick=foot(),[m]=alone(quick,'lancer');let v=0;quick.run(40,()=>{if(m.charge>0&&m.charge<.3){const s=m.p.clone().sub(quick.c.walkPos);quick.c.walkPos.addScaledVector(V(s.z,0,-s.x).normalize(),5*quick.c.dt);}});assert.ok(quick.log.suit<=still.log.suit/2,quick.log.suit+' against '+still.log.suit);back();
});
test('a walker keeps its feet on the ground, comes near and fires',()=>{const g=foot(),[m]=alone(g,'crab');g.run(70,()=>{if(m.alive)assert.ok(Math.abs(m.p.length()-R-1.7)<.5,String(m.p.length()-R));});assert.ok(m.p.distanceTo(g.c.walkPos)<110,String(m.p.distanceTo(g.c.walkPos)));assert.ok(g.log.suit>1,String(g.log.suit));back();});
test('a hover drone is no longer a blur',()=>{const g=foot(),l=alone(g,'hover');let top=0;g.run(50,()=>{for(const m of l)if(m.alive)top=Math.max(top,m.v.length());});assert.ok(top<46&&top>8,String(top));back();});
test('the hand laser: weakest, steady, ends at what it hits, seen by the others',()=>{
  const g=foot(),[m]=alone(g,'lancer');g.bots.share(true);g.bots.take();let t=0,from=null,end=null;while(m.alive&&t<5){t+=g.c.dt;from=m.p.clone().add(V(0,30,0));end=g.bots.beam(g.c.nb,from,m.p.clone().add(V(0,-3,0)),g.c.dt);g.bots.update(g.c);}
  assert.ok(t>.6&&t<1.6,String(t));assert.ok(end.y>m.p.y-2.9);const ev=g.bots.take().filter(e=>e.t==='beam');assert.ok(ev.length>=5&&ev.length<20,String(ev.length));
  const w=foot();w.bots.follow(true);w.bots.update(w.c);w.bots.applyEvent(ev[0]);w.bots.update(w.c);back();
});
test('the hand laser bites and is drawn also when a picture takes long',()=>{
  const hits=[.016,.07,.15].map(dt=>{const g=foot(),[m]=alone(g,'turret'),hp=m.hp;for(let t=0;t<1.5-1e-6;t+=dt){g.c.dt=dt;const at=m.p.clone();g.bots.beam(g.c.nb,at.clone().add(V(0,20,0)),at.add(V(0,-2,0)),dt);g.bots.update(g.c);}return hp-m.hp;});
  for(const h of hits)assert.ok(h>=54&&h<=68,hits.join());
});
test('charges burst: two bring a walker down, a near miss hurts too, a swarm goes at once; a missile on the ground reaches far',()=>{
  const g=foot(),[m]=alone(g,'crab');let n=0;while(m.alive&&n<9){n++;const p=m.p.clone();g.bots.roverHit(g.c.nb,p.clone().add(V(0,3,0)),p.clone().add(V(0,-3,0)),true);}assert.ok(n<=2,'needed '+n);
  const h=foot(),[w]=alone(h,'crab');let hp=w.hp;const side=V(0,1,0).cross(w.p).normalize();h.bots.splash(h.c.nb,w.p.clone().addScaledVector(side,5),'blast');assert.ok(w.hp<hp-25,String(hp-w.hp));hp=w.hp;h.bots.splash(h.c.nb,w.p.clone().addScaledVector(side,5),'blast',{skip:w});h.bots.splash(h.c.nb,w.p.clone().addScaledVector(side,40),'blast');h.bots.splash(h.c.nb,w.p.clone(),'blast',{ghost:true});assert.equal(w.hp,hp);
  h.bots.splash(h.c.nb,w.p.clone().addScaledVector(side,25),'missile');assert.equal(w.alive,false);
});
test('a walker shrugs off the pistol, not the burst laser or a charge; that laser is there at once, on the ground and in space',()=>{
  const g=foot(),[m]=alone(g,'crab'),hp=m.hp,u=m.p.clone().normalize();g.bots.ray(g.c.nb,m.p.clone().addScaledVector(u,900),m.p.clone().addScaledVector(u,-3));assert.ok(m.hp<=hp-45&&m.alive,String(hp-m.hp));
  const h=foot(),[w]=alone(h,'crab');h.bots.roverHit(h.c.nb,w.p.clone().add(V(0,3,0)),w.p.clone().add(V(0,-3,0)),true);assert.equal(w.alive,false,'one charge fells it');
  const s=game({state:'fly',ref:null,nb:null,bodies:[],alt:Infinity,threat:4,shipPos:V(0,1e6,0)});s.bots.update(s.c);s.bots.spawn('raider',s.c);let q=null;for(let t=0;t<200&&!q;t+=s.c.dt){s.bots.update(s.c);q=s.bots.bots.find(x=>x.dom==='s');}assert.ok(q);const was=q.hp;s.bots.ray(null,q.p.clone().add(V(0,500,0)),q.p.clone().add(V(0,-500,0)));assert.ok(q.hp<was||!q.alive);s.bots.update(s.c);
});
test('nobody is a blur, and never do all fire at once',()=>{const g=foot();alone(g,'mite');Object.assign(HOST,{level:'hard'});for(let i=0;i<3;i++)g.bots.spawn('hover',g.c);let top=0;g.run(40,()=>{for(const m of g.bots.bots)if(m.kind==='hover'&&m.p.distanceTo(g.c.walkPos)<220)top=Math.max(top,m.v.length());});assert.ok(top<24&&top>5,String(top));back();});

test('whoever stands outside is hit from time to time at every level, the harder the more, and by craft too',()=>{
  const per=level=>{Object.assign(HOST,{on:true,level});let n=0;for(let i=0;i<3;i++){const g=game({state:'walk',inside:false,threat:2});g.c.hit=(a,dir,kind)=>{if(kind!=='ship')n+=a;};g.bots.update(g.c);g.bots.spawn('hover',g.c);g.bots.spawn('raider',g.c);g.run(60);}HOST.level='normal';return n;};
  const e=per('easy'),m=per('normal');assert.ok(e>5&&m>e&&m>30,JSON.stringify([e,m]));
});
test('a hunter falls to two rockets or one heavy drone flown into it',()=>{
  for(const [kind,most] of [['rocket',2],['ramlarge',1],['ramsmall',3]]){const g=game({state:'fly',ref:null,nb:null,bodies:[],alt:Infinity,threat:0,shipPos:V(0,1e9,0)});HOST.level='normal';g.bots.update(g.c);g.bots.spawn('hunter',g.c);{const r=Math.random;Math.random=()=>.3;try{g.bots.spawn('hunter',g.c);}finally{Math.random=r;}}for(let i=0;i<160&&!g.bots.bots.some(m=>m.kind==='brute');i++)g.run(.5);const m=g.bots.bots.find(m=>m.kind==='brute');assert.ok(m,'a hunter');let n=0;while(m.hp>0&&n<9){n++;g.bots.splash(null,m.p.clone(),kind);}assert.ok(n<=most,kind+' '+n);}
});

test('nobody on the ground outruns a sprint, and whoever flees is caught',()=>{
  for(const kind of ['hover','lancer','crab']){const g=foot(),l=alone(g,kind);let m=l[0];for(let i=0;i<20;i++)g.run(.1);m=g.bots.bots.find(x=>x.kind===kind&&x.alive);assert.ok(m);m.life=-1;m.fleeing=true;
    let d0=0,top=0;for(let t=0;t<14&&m.alive;t+=.1){const way=m.p.clone().sub(g.c.walkPos);if(t>=3&&!d0)d0=way.length();g.c.walkPos.addScaledVector(way.normalize(),.95);if(g.c.walkPos.length()<R+1.75)g.c.walkPos.setLength(R+1.75);g.run(.1);if(t>4)top=Math.max(top,m.v.length());}
    assert.ok(top<8,`${kind} flees at ${top}`);assert.ok(!m.alive||m.p.distanceTo(g.c.walkPos)<d0-15,`${kind}: ${d0} to ${m.p.distanceTo(g.c.walkPos)}`);back();}
});
test('a craft that flees is caught up with by whoever flies after it, at any speed, but not left standing',()=>{
  for(const speed of [900,2500,20000]){const g=game({state:'fly',ref:null,nb:null,bodies:[],alt:Infinity,threat:0,shipPos:V(0,1e9,0)}),{c,bots}=g;bots.update(c);{const r=Math.random;Math.random=()=>.3;try{bots.spawn('raider',c);}finally{Math.random=r;}}for(let i=0;i<300&&!bots.bots.some(m=>m.dom==='s'&&m.p.distanceTo(c.shipPos)<9000);i++)g.run(.3);
    const m=bots.bots.find(m=>m.dom==='s');assert.ok(m);m.fleeing=true;let d0=0,d1=0;for(let t=0;t<16&&m.alive;t+=.03){const w=m.p.clone().sub(c.shipPos).normalize();c.shipPos.addScaledVector(w,speed*Math.min(1,t/3)*c.dt);c.camPos=c.aimFrom=c.shipPos.clone();bots.update(c);const d=m.p.distanceTo(c.shipPos);if(t<8)d0=d;d1=d;if(d<800)break;}
    assert.ok(d1<d0-1200||d1<800,`${speed} m/s: ${d0|0} to ${d1|0} m`);}
});

test('the drones come close and fight there, they do not hang about far away',()=>{
  for(const [kind,near] of [['hover',45],['lancer',110],['crab',60]]){const g=foot();alone(g,kind);g.c.hit=()=>{};g.run(30);const l=[];g.run(20,()=>{for(const m of g.bots.bots)if(m.kind===kind){l.push(m.p.distanceTo(g.c.walkPos));assert.ok(!m.fleeing);}});l.sort((a,b)=>a-b);assert.ok(l.length,kind);assert.ok(l[l.length>>1]<near,`${kind} ${l[l.length>>1]|0} m`);back();}
});

test('an enemy under the cross is hit by the laser, though the eye is behind and above the hand',()=>{
  const share=on=>{let n=0,all=0;for(const D of [12,30,80,200])for(const up of [1,6,14]){const g=foot();alone(g,'hover');const {bots,c}=g,m=bots.bots.find(m=>m.kind==='hover');for(const o of [...bots.bots])if(o!==m)bots.bots.splice(bots.bots.indexOf(o),1);const hand=c.walkPos.clone().add(V(.25,-.3,-.4)),eye=c.walkPos.clone().add(V(-4.5,1.4,.6)),hp=m.hp;m.p.set(c.walkPos.x+D,R+up,0);bots.update(c);m.p.set(c.walkPos.x+D,R+up,0);
    const dir=m.p.clone().sub(eye).normalize(),behind=eye.clone().addScaledVector(dir,2900),to=on&&bots.aimed(c.nb,eye,dir,2900)||behind,d=to.clone().sub(hand).normalize();for(let i=0;i<5;i++)bots.beam(c.nb,hand,hand.clone().addScaledVector(d,320),.03);all++;if(m.hp<hp||!m.alive)n++;back();}return n/all;};
  const was=share(false),now=share(true);assert.equal(now,1);assert.ok(was<.8,'before: '+was);console.log('hit with the cross on it: before',was,'now',now);
});
test('whoever is about, on the ground and in space, is there again after loading, hurt as before',()=>{
  const json=o=>JSON.parse(JSON.stringify(o));
  {const g=foot();alone(g,'hover');g.run(3);const l=g.bots.bots.filter(m=>m.dom==='g'&&!m.post);assert.ok(l.length);l[0].hp*=.5;const was=l.map(m=>[m.kind,m.p.clone(),m.hp/m.maxHp]),o=json(g.bots.save());back();
    const h=foot();h.bots.load(o);assert.equal(h.bots.save().b.length,o.b.length,'saved again before they are back');h.bots.update(h.c);const n=h.bots.bots.filter(m=>m.dom==='g'&&!m.post);
    for(const [k,p,hp] of was){const m=n.find(m=>m.kind===k&&m.p.distanceTo(p)<5&&Math.abs(m.hp/m.maxHp-hp)<.01);assert.ok(m,`${k} is missing`);}h.run(5);back();}
  {const mk=()=>game({state:'fly',ref:null,nb:null,bodies:[],alt:Infinity,threat:0,shipPos:V(0,1e9,0)}),g=mk();g.bots.update(g.c);g.bots.spawn('raider',g.c);for(let i=0;i<300&&!g.bots.bots.some(m=>m.dom==='s');i++)g.run(.3);const s=g.bots.bots.filter(m=>m.dom==='s');assert.ok(s.length);const o=json(g.bots.save()),was=s.map(m=>m.p.clone().sub(g.c.shipPos));
    const h=mk();h.bots.load(o);h.bots.update(h.c);const n=h.bots.bots.filter(m=>m.dom==='s');assert.equal(n.length,s.length);was.forEach((p,i)=>assert.ok(n[i].p.clone().sub(h.c.shipPos).distanceTo(p)<200));assert.ok(n.every(m=>m.g));h.run(3);}
  {const g=foot();for(const bad of [null,undefined,{},{b:[{k:'nonsense'},null,{k:'hover',d:'g',p:[NaN,0,0]}]},{b:[],groups:[null,{type:'x'}]}]){g.bots.load(bad);g.run(.5);}back();}
});
test('a wound stays while they are near, and heals when they are gone',()=>{
  const g=foot();alone(g,'hover');g.c.hit=()=>{};const s=newSuit();s.hurt=0;let hp=60;const heal=()=>{const d=stepSuit(s,g.c.dt,{breathable:true,temp:20,fight:g.bots.inFight()},hp);if(d>0)hp+=d;};
  g.run(25,heal);assert.ok(g.bots.bots.some(m=>m.kind==='hover'));assert.equal(hp,60);for(const m of [...g.bots.bots])g.bots.bots.splice(g.bots.bots.indexOf(m),1);assert.equal(g.bots.inFight(),false);for(let t=0;t<25;t+=g.c.dt)heal();assert.ok(hp>70,String(hp));back();
});
