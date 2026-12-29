import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {threatOf,THREAT} from '../src/combat/threat.js';
import {WEAPONS,POWER,perSecond} from '../src/combat/weapons.js';
import {SECTIONS,NEXT,strike,spotFor,middle,safeRoute,climbTo,beside,DECKS,passes,sectionAt} from '../src/combat/sections.js';
import {ShipDamage,RULES} from '../src/combat/damage.js';
import {STOPS,NODES,DOORS,route,roomAt,nearestStop} from '../src/station/plan.js';
import {clearance} from '../src/station/body.js';

const V=(x,y,z)=>new Vector3(x,y,z);
const seq=(...a)=>{let i=0;return()=>a[i++%a.length];};
const wound=(d,id,amount,q=middle(id))=>d.hit(id,amount,q.clone(),V(1,0,0));

test('a world keeps its threat level; some are peaceful, some deadly',()=>{
  const n=[0,0,0,0,0];
  for(let i=0;i<4000;i++)n[threatOf(519817853,'World '+i)]++;
  for(const [k,share] of [.24,.26,.24,.17,.09].entries())assert.ok(Math.abs(n[k]/4000-share)<.03,k+': '+n[k]);
  assert.equal(threatOf(7,'Vega II'),threatOf(7,'Vega II'));
  assert.ok([...Array(40).keys()].some(s=>threatOf(s,'Vega II')!==threatOf(7,'Vega II')),'another universe differs');
  assert.equal(THREAT[0].raids,false);
  for(let i=2;i<5;i++)assert.ok(THREAT[i].every<THREAT[i-1].every&&THREAT[i].dmg>THREAT[i-1].dmg);
});
test('power: missiles, then turrets, the rover, what one carries',()=>{
  for(let i=1;i<POWER.length;i++){
    assert.ok(WEAPONS[POWER[i-1]].dmg>WEAPONS[POWER[i]].dmg,POWER[i]);
    // The pistol makes up for its small shots by their number.
    if(POWER[i]!=='pistol')assert.ok(perSecond(POWER[i-1])>perSecond(POWER[i]),POWER[i]);
  }
});
test('a shot from anywhere at a section strikes the hull, mostly that section',()=>{
  let right=0,all=0;
  for(const id of SECTIONS)for(let k=0;k<12;k++){
    const m=middle(id),a=k*.5236,out=V(Math.sin(a),k%3*.5-.5,Math.cos(a)).normalize(),s=strike(m.clone().addScaledVector(out,400),m);
    assert.ok(s,id);assert.ok(SECTIONS.includes(s.id));assert.ok(Math.abs(s.n.length()-1)<1e-6);all++;right+=s.id===id;
  }
  assert.ok(right/all>.4,right/all);
  assert.equal(strike(V(300,400,0),V(-300,400,0)),null);
  assert.equal(strike(V(300,34,0),V(200,34,0)),null,'stops short of the ship');
});
test('hits hurt a section, then set it on fire; other sections stay well',()=>{
  const d=new ShipDamage({random:()=>.99});
  wound(d,'galley',20);assert.equal(d.state('galley'),'ok');
  wound(d,'galley',20);assert.equal(d.state('galley'),'damaged');assert.equal(d.state('lounge'),'ok');
  d.random=()=>0;wound(d,'galley',5);assert.equal(d.state('galley'),'burning');
  d.step(10);assert.ok(d.w.get('galley').fire>.3);
});
test('fire left alone goes to a neighbour, slowly; one that is fought does not',()=>{
  const d=new ShipDamage({random:()=>0});wound(d,'lab',60);
  let t=0;while(d.burning<2&&t<200){d.step(.5);t+=.5;}
  assert.ok(t>=RULES.alone&&t<60,'after '+t+' s');
  const other=[...d.w.keys()].find(k=>k!=='lab');assert.ok(NEXT.lab.has(other));
  for(let i=0;i<2000;i++)d.step(.5);
  assert.ok(d.burning<=RULES.most);
  const e=new ShipDamage({random:()=>0});wound(e,'lab',60);
  for(let i=0;i<300;i++){e.step(.5);e.applyEvent({t:'fire',id:'lab',f:1});e.work('lab',.01);}
  assert.equal(e.w.size,1);
  const c=new ShipDamage({random:()=>0});c.calm=true;wound(c,'lab',60);for(let i=0;i<300;i++)c.step(.5);assert.equal(c.w.size,1);
});
test('a fire burns out in the end and leaves the section wrecked, not lost',()=>{
  const d=new ShipDamage({random:()=>0});d.calm=true;wound(d,'gym',60);
  for(let i=0;i<700;i++)d.step(.5);
  assert.equal(d.state('gym'),'damaged');assert.equal(d.w.get('gym').hp,0);
});
test('mending: the fire first, then the damage, in seconds',()=>{
  const d=new ShipDamage({random:()=>0});wound(d,'data',100);d.applyEvent({t:'fire',id:'data',f:1});
  let t=0;while(d.state('data')==='burning'){d.work('data',.05);t+=.05;assert.equal(d.w.get('data').hp,0);}
  assert.ok(Math.abs(t-RULES.douse)<.2,t);
  while(d.w.has('data')){assert.equal(d.state('data'),'damaged');d.work('data',.05);t+=.05;}
  assert.ok(Math.abs(t-RULES.douse-RULES.mend)<.3,t);
  assert.equal(d.state('data'),'ok');assert.equal(d.any,false);
});
test('the place to mend is on the floor of its section, within reach, off the transit ring',()=>{
  for(const id of SECTIONS)for(let k=0;k<8;k++){
    const m=middle(id),p=m.clone().add(V(Math.sin(k*.785)*30,k*5-20,Math.cos(k*.785)*30)),q=spotFor(id,p);
    assert.equal(roomAt(q).id,id,id);
    assert.ok(clearance(q.x,q.y,q.z,0)<-.35,id+' free');
    assert.ok(clearance(q.x,q.y-1.05-.12,q.z,0)>-.05,id+' floor '+clearance(q.x,q.y-1.17,q.z,0));
  }
  const d=new ShipDamage({random:()=>1});wound(d,'medical',50);const at=d.w.get('medical').at;
  assert.equal(d.near(V(...at)),'medical');assert.equal(d.near(V(at[0]+3,at[1],at[2])),null);
});
test('a fire hurts whoever stands in its section, more the nearer',()=>{
  const d=new ShipDamage({random:()=>0});wound(d,'garden',60);d.applyEvent({t:'fire',id:'garden',f:1});
  const at=V(...d.w.get('garden').at);
  assert.ok(d.scald(at)>5);assert.ok(d.scald(middle('garden'))>0);assert.ok(d.scald(at)>=d.scald(middle('garden')));
  assert.equal(d.scald(middle('lab')),0);
});
test('cars neither stop in or beside a hurt section nor pass through it',()=>{
  for(const id of ['power','atrium','gym','lobbyA1','armStar','turret2','cockpit']){
    const bad=new Set([id]),no=beside(bad);let ways=0;
    for(const a of STOPS)for(const b of STOPS){
      if(a===b)continue;const r=safeRoute(a,b,bad);
      if(no.has(a)||no.has(b)){assert.equal(r,null);continue;}
      if(!r)continue;ways++;
      for(let i=1;i<r.pts.length;i++)for(let t=0;t<=1;t+=.1)assert.notEqual(roomAt(r.pts[i-1].clone().lerp(r.pts[i],t)).id,id,`${a} ${b} through ${id}`);
    }
    assert.ok(ways>0,id);
  }
});
test('the cars find a way round where there is one',()=>{
  const bad=new Set(['power']),direct=route('workshop','lab'),r=safeRoute('dock','command',bad);
  assert.ok(direct.L>0);assert.ok(r,'round by the ring links');assert.ok(r.L>route('dock','command').L);
});
test('nobody is ever locked in: by hand every deck can be reached, on foot every room of it',()=>{
  for(const to of STOPS){const deck=climbTo(to);assert.ok(DECKS.some(q=>q.id===deck));assert.ok(route('dock','atrium').L>0);if(deck!=='dock')assert.ok(route('dock',deck).L>0);
    // from the deck to the stop through doors only
    const seen=new Set([deck]),go=[deck];while(go.length)for(const n of DOORS[go.pop()]||[])if(n!=='spine'&&n!=='linkN'&&n!=='linkS'&&!seen.has(n)){seen.add(n);go.push(n);}
    assert.ok(seen.has(to),to+' from '+deck);}
});
test('another player with the same events has the same ship',()=>{
  const a=new ShipDamage({random:seq(.05,.5,.9,.01)}),b=new ShipDamage();
  for(let i=0;i<400;i++){
    if(i%3===0&&i<200)wound(a,SECTIONS[i%7],6);
    if(i>300&&a.any)a.work([...a.w.keys()][0],.5);
    a.step(.5);b.drift(.5);for(const e of a.take())b.applyEvent(JSON.parse(JSON.stringify(e)));
  }
  assert.deepEqual([...b.w.keys()].sort(),[...a.w.keys()].sort());
  for(const [k,s] of a.w){assert.ok(Math.abs(b.w.get(k).hp-s.hp)<1.5,k);assert.equal(b.state(k),a.state(k));}
  const c=new ShipDamage();c.importState(JSON.parse(JSON.stringify(a.exportState())));
  assert.deepEqual(c.exportState(),a.exportState());
  c.importState({w:[{id:'nowhere',at:[1,2,3]},{id:'gym'},null]});assert.equal(c.any,false);
});

// ---- the ship's own guns, against the hull's real triangles
import {buildShip} from '../src/station/hull.js';
import {triangles,bothPoses} from '../studio/gun-mask.mjs';
import {SCALE} from '../src/station/plan.js';
const ship=buildShip(),settle=n=>{for(let i=0;i<n;i++)ship.animate(.05,{acc:V(0,0,0),g:-1,state:'fly'});};
const toPlan=v=>V(v.x,-v.z,v.y);
function firstHit(list,o,d,from,to){ // nearest triangle on the way, or null
  let best=null;
  for(let i=0;i<list.length;i+=13){
    const x=list[i+9]-o.x,y=list[i+10]-o.y,z=list[i+11]-o.z,r=list[i+12],a=x*d.x+y*d.y+z*d.z;
    if(a<from-r||a>to+r||x*x+y*y+z*z-a*a>r*r)continue;
    const ax=list[i],ay=list[i+1],az=list[i+2],ux=list[i+3],uy=list[i+4],uz=list[i+5],vx=list[i+6],vy=list[i+7],vz=list[i+8];
    const px=d.y*vz-d.z*vy,py=d.z*vx-d.x*vz,pz=d.x*vy-d.y*vx,det=ux*px+uy*py+uz*pz;if(Math.abs(det)<1e-9)continue;
    const tx=o.x-ax,ty=o.y-ay,tz=o.z-az,u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;
    const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux,v=(d.x*qx+d.y*qy+d.z*qz)/det;if(v<0||u+v>1)continue;
    const t=(vx*qx+vy*qy+vz*qz)/det;if(t>from&&t<to&&(best===null||t<best))best=t;
  }
  return best;
}
test('the turrets turn all the way round, and neither barrel nor shot ever crosses the hull',()=>{
  const list=[];
  bothPoses(ship,()=>triangles(ship,(a,b,c)=>{const m=a.clone().add(b).add(c).divideScalar(3);list.push(a.x,a.y,a.z,b.x-a.x,b.y-a.y,b.z-a.z,c.x-a.x,c.y-a.y,c.z-a.z,m.x,m.y,m.z,Math.max(m.distanceTo(a),m.distanceTo(b),m.distanceTo(c)));}));
  const tris=Float64Array.from(list);assert.ok(tris.length/13>5e5);
  let held=0,open=0;let missed=0;const wide=ship.turrets.map(()=>new Set());
  for(let k=0;k<44;k++){
    const want=ship.turrets.map((g,i)=>{const e=Math.asin(((k*.754878)%1)*1.98-.99),a=k*2.39996+i;return V(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e));});
    const go=ship.turrets.map((g,i)=>g.aim(want[i]));settle(70);
    ship.turrets.forEach((g,i)=>{
      const dir=g.dir(),d=toPlan(dir),pivot=V(0,0,0).setFromMatrixPosition(g.base),up=V(0,0,0).setFromMatrixColumn(g.base,1);
      if(dir.distanceTo(go[i])>.05)missed++;
      const mz=g.muzzles().map(m=>toPlan(m).multiplyScalar(SCALE));
      const f=d.clone().addScaledVector(up,-d.dot(up));if(f.length()>.2)wide[i].add(Math.round(Math.atan2(f.x,f.z)/(Math.PI/6)));
      for(const m of mz){
        assert.ok(m.clone().sub(pivot).normalize().dot(d)>.99,'barrel along the line of fire');
        const back=m.clone().addScaledVector(d,-10.16);
        assert.equal(firstHit(tris,back,d,5.3,10.2),null,`turret ${i} barrel through the hull, ${d.toArray()}`);
        if(g.free()){open++;assert.equal(firstHit(tris,m,d,0,400),null,`turret ${i} shoots the ship, ${d.toArray()}`);}else held++;
      }
    });
  }
  assert.ok(open>90&&held>20,`${open} free, ${held} held`);
  assert.ok(missed<4,missed+' never got where they were sent');
  for(const w of wide)assert.ok(w.size>=10,'all round: '+[...w].sort((a,b)=>a-b));
});
test('a solar panel in the way is seen as it stands',()=>{
  settle(80);let hit=0;
  for(let i=0;i<400;i++){const z=(i%20-10)*3,x=(i/20|0)+56;if(ship.panelsInWay(V(x,200,z),V(0,-1,0)))hit++;}
  assert.ok(hit>30,hit);
  assert.equal(ship.panelsInWay(V(200,45,0),V(1,0,0)),false);
  assert.equal(ship.panelsInWay(V(0,120,0),V(0,1,0)),false);
});
