// The outposts in the fight, run without a picture: their craft come out of
// them, a station dodges, missiles bring them down, and then it is quiet.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const el=()=>new Proxy({style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){}},append(){},querySelector:()=>el()},{get:(o,k)=>k in o?o[k]:undefined,set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:el,body:el()};globalThis.innerWidth=800;globalThis.innerHeight=600;
const {hostiles,HOST}=await import('../src/hostiles.js');
const {Posts,outpostsOf,siteOf}=await import('../src/combat/outposts.js');
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),none=()=>{},R=5e6;Object.assign(HOST,{on:true,level:'normal'});
const world=()=>({name:'Test',kind:'rock',type:'terran',R,hMax:4000,pos:V(),vel:V(),spinQ:new T.Quaternion(),g:8,P:{seed:1},terrain:{qi:new T.Quaternion(),R,height:()=>0,hf:()=>0,edits:{height:()=>0,holes:[]},ready:true}});
const seed=[...Array(500).keys()].find(s=>{const l=outpostsOf(s,world());return l.length===3&&l.filter(e=>e.space).length===1;});
function game(kind,off,over={}){
  const said=[],fell=[],laser={fx:{puff:none,burst:none,fireball:none},missiles:[],spray:none,impact:none,flash:none,dropMissile:none},bots=hostiles(new T.Scene(),{boom:none,tone:none,shot:none},laser),b=world(),cam=new T.PerspectiveCamera(64,1.5,.1,1e9),posts=new Posts();
  const e=outpostsOf(seed,b).find(q=>q.space===(kind==='space')),u=V(...(e.space?e:siteOf(e,()=>0,R,false)).dir),at=u.clone().multiplyScalar(R+(e.space?e.high:0)),side=V(-u.z,0,u.x).normalize(),shipPos=at.clone().addScaledVector(side,off).addScaledVector(u,e.space?0:90);
  const c={dt:.03,camera:cam,ref:b,nb:b,world:b,seed,outposts:posts,bodies:[b],W:1,alt:e.space?e.high:90,state:e.space?'fly':'landed',inside:true,dead:false,cave:false,threat:3,aimDir:V(0,1,0),shipPos,shipQ:new T.Quaternion(),shipR:64,walkPos:shipPos.clone(),strike:()=>null,hit:none,say:none,toast:t=>said.push(t),onPost:q=>{posts.fall(q.id);fell.push(q.id);},...over};
  c.camPos=c.aimFrom=c.shipPos.clone();const upd=()=>{c.posts=posts.of(seed,b);bots.update(c);};
  return {bots,c,b,e,said,fell,posts,laser,upd,run(s,each){for(let t=0;t<s;t+=c.dt){upd();if(each?.(t))return true;}return false;}};
}
test('the drones come out of the gates of the outpost close by, and turrets stand round it',()=>{
  const g=game('ground',700);g.upd();const m=g.bots.bots.find(m=>m.kind==='nest');assert.ok(m&&m.post.id===g.e.id);
  let from=null;g.run(200,()=>{const w=g.bots.bots.find(q=>q.dom==='g'&&!q.post&&q.kind!=='turret');if(w)from=w.p.distanceTo(m.p);return !!w;});assert.ok(from!==null&&from<130,`${from} m from the outpost`);assert.ok(g.bots.bots.filter(q=>q.kind==='turret').length>=3);
});
test('two missiles or one splitting charge bring it down, also when they burst beside it',()=>{
  for(const kind of ['missile','splitter']){const g=game('ground',700);g.upd();let m=g.bots.bots.find(m=>m.post);const w=m.p.clone();g.bots.missileGround(g.b,w,false,kind);if(kind==='missile'){assert.equal(g.fell.length,0);g.upd();g.bots.missileGround(g.b,w,false,kind);}assert.deepEqual(g.fell,[g.e.id],kind);g.run(5);assert.ok(!g.bots.bots.some(q=>q.post&&q.post.id===g.e.id));}
  // From orbit, with nobody near it.
  const g=game('ground',3e4);g.upd();assert.ok(!g.bots.bots.some(q=>q.post));const p=g.bots.field.byId(g.e.id).p.clone();for(let i=0;i<2;i++)g.bots.missileGround(g.b,p,false,'missile');assert.deepEqual(g.fell,[g.e.id]);
});
test('a station moves off when a missile leaves, stays near its place, fires back and sends raiders',()=>{
  const g=game('space',6500);g.run(3);const e=g.bots.field.byId(g.e.id),p0=e.p.clone();g.laser.missiles.push({p:g.c.shipPos.clone(),ref:null});g.run(6);assert.ok(e.p.distanceTo(p0)>120,`${e.p.distanceTo(p0)|0} m in 6 s`);assert.ok(g.said.some(t=>/moving/.test(t)));
  let shots=0,raiders=false;g.run(90,()=>{shots=Math.max(shots,g.bots.counts().bolts);raiders||=g.bots.bots.some(m=>m.kind==='dart');return false;});assert.ok(shots>0&&raiders,`${shots} ${raiders}`);assert.ok(e.p.distanceTo(e.home)<4e4);
});
test('nothing homes on a station; straight at it a missile hits its walls and two are enough',()=>{
  const g=game('space',3000);g.run(.2);const m=g.bots.bots.find(q=>q.kind==='forge'),from=g.c.shipPos,dir=m.p.clone().sub(from).normalize();assert.equal(g.bots.lockOn(from,dir),null);
  const h=g.bots.hitBots(from,dir,9000);assert.ok(h&&h.bot===m&&h.t<3000,'hit');assert.equal(g.bots.hitBots(from,dir.clone().negate(),9000),null);g.bots.missileHit(h,false,'missile');assert.ok(m.alive);g.upd();g.bots.missileHit(h,false,'missile');assert.deepEqual(g.fell,[g.e.id]);
});
test('once all have fallen nobody comes any more, at the hardest level too',()=>{
  HOST.level='hard';const g=game('ground',700,{threat:4});for(const e of outpostsOf(seed,g.b))g.posts.fall(e.id);assert.ok(g.posts.of(seed,g.b).free);g.run(420);HOST.level='normal';assert.equal(g.bots.bots.length,0);
});
test('a second game sees the same outposts, their health and their fall',()=>{
  const a=game('ground',700),b=game('ground',700);a.bots.share(true);b.bots.follow(true);a.upd();b.upd();b.bots.importState(JSON.parse(JSON.stringify(a.bots.exportState())));const m=b.bots.bots.find(q=>q.kind==='nest');assert.ok(m?.post?.id===a.e.id);
  a.bots.missileGround(a.b,a.bots.field.byId(a.e.id).p.clone(),false,'missile');b.bots.importState(JSON.parse(JSON.stringify(a.bots.exportState())));b.upd();assert.ok(m.post.hp<.5);
  a.bots.missileGround(a.b,a.bots.field.byId(a.e.id).p.clone(),false,'missile');for(const e of a.bots.take())b.bots.applyEvent(JSON.parse(JSON.stringify(e)));assert.deepEqual(b.fell,[a.e.id]);
});
