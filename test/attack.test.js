// The attackers against the ship, run without a picture: they come, they hit
// its real shape, peaceful worlds stay quiet, and a second game can follow.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const el=()=>new Proxy({style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},querySelector:()=>el()},{get:(o,k)=>k in o?o[k]:undefined,set:(o,k,v)=>(o[k]=v,true)});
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
  assert.equal(seen('easy'),0);assert.ok(seen('hard')>3);assert.deepEqual(Object.values(LEVELS).map(l=>l.name),['Easy','Medium','Hard']);assert.ok(LEVELS.hard.every*2<LEVELS.normal.every);
});
test('a pistol shot ends where the sight was: on the ground, on a tree, never behind it',()=>{
  const g=game({threat:0,state:'walk',inside:false}),{c,bots}=g;HOST.level='easy';HOST.on=false;const ends=[];bots.probe=e=>ends.push(e.clone());bots.update(c);
  const from=V(160,R+1.6,0),ground=V(200,Math.sqrt(R*R-200*200),0);
  for(const [t,stop] of [[ground,0],[ground,ground.distanceTo(from)+.1],[V(190,R+4,0),V(190,R+4,0).distanceTo(from)]]){c.handGun={p:from.clone(),dir:t.clone().sub(from).normalize(),stop};bots.update(c);c.handGun=null;for(let i=0;i<5;i++)bots.update(c);const e=ends.at(-1);assert.ok(e.distanceTo(t)<1,`${e.distanceTo(t)} m off`);}
  assert.equal(ends.length,3);HOST.on=true;HOST.level='normal';
});
