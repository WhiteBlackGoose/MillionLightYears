// Equipment outside the pressure shell, in metres.
import { BufferGeometry, Float32BufferAttribute, Vector3, Quaternion } from 'three';
import { at, TEAM, PAL } from '../versus/forge.js';
import * as guns from '../versus/models.js';
import { fit } from './rooms.js';
import { domeOut } from './frame.js';
import { reactorOut } from './shapes.js';
import { FITTED } from './fitted.js';
export { ITEM } from './goods.js';

export function within(k,t){ if(FITTED(t))fit(t)(k); }

const { black, dark, grey, steel, white, gold, orange, copper, ice, blue, warm, red } = PAL;
const ink=0x14223c, lime=0x9aca60, mint=0x65ffe1, violet=0xad84ff, sea=0x1678a1;
const sides = [-1, 1], pi = Math.PI, half = pi / 2;
const loop = (n, fn) => Array.from({ length: n }, (_, i) => fn(i * 2 * pi / n, i));

// Small parts use explicit facet counts. All transforms, including nonuniform
// scales, go through Kit so normals and the player's paint mask survive batching.

const sides_ = (n, r) => n < 5 ? n : Math.max(n, Math.min(44, Math.ceil(38 * r ** .32)));
function frame(k, base = at()) {
  const size = base.getMaxScaleOnAxis();
  const place = (...p) => base.clone().multiply(at(...p));
  const sub = (...p) => frame(k, place(...p));
  const scale = (x, y, z) => frame(k, base.clone().scale(new Vector3(x,y,z)));
  function faces(v, c, e = 0) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    k.put(g, base, c, e);
  }
  function quad(a,b,c,d, color, glow) {
    faces([...a,...b,...c, ...a,...c,...d], color, glow);
  }
  function box(x,y,z,w,h,d,c,e = 0,rx = 0,ry = 0,rz = 0) {
    k.box(place(x,y,z,rx,ry,rz), w,h,d,c,e);
  }

  function mark(x,y,z,w,h,c,e = 0,roll = 0) {
    const a = w/2, b = h/2;
    sub(x,y,z,0,0,roll).quad([-a,-b,0],[a,-b,0],[a,b,0],[-a,b,0],c,e);
  }
  // Profile around Y. Each point gives height, radius and the finish of
  // the band leading to it. Return inwards for hollow rims and bowls.
  function turn(n, start, ...bands) {
    n = sides_(n, Math.max(start[1],...bands.map(b => b[1])) * size);
    const ring = (y,r) => loop(n, a => [r*Math.sin(a),y,r*Math.cos(a)]);
    let prev = ring(...start), radius = start[1];
    for (const [y,r,c,e] of bands) {
      const next = ring(y,r), v = [];
      for (let i = 0; i < n; i++) {
        const j = (i+1)%n;
        if (radius) v.push(...prev[i],...prev[j],...next[i]);
        if (r) v.push(...prev[j],...next[j],...next[i]);
      }
      faces(v,c,e);
      prev = next;
      radius = r;
    }
  }

  function rod(a,b,r,c,e = 0,tip = r,n = 6) {
    if (n > 4) n = Math.max(r,tip) * size > .012 ? 12 : 8;
    const p = new Vector3(...a), q = new Vector3(...b), axis = q.clone().sub(p);
    const m = at();
    m.makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.clone().normalize()));
    m.setPosition(p.lerp(q,.5));
    k.cyl(base.clone().multiply(m), r,tip,axis.length(),c,e,n);
  }
  return { sub, scale, box, mark, faces, quad, turn, rod };
}

// Service runs live on the shoulders. The centre of every face stays
// open even when a shaft and a window are fitted to the same module.
const signal={hall:warm,quarters:warm,life:mint,workshop:gold,refinery:orange,
  garden:lime,store:copper,lab:violet,hangar:ice,spy:blue,medbay:red};

function handle(f,x,y,z,w,c=orange){
  for(const s of sides){
    const g=f.sub(x+s*w/2,y,z,half);
    g.turn(10,[0,.059],[.042,.059,dark],[.057,.029,steel],[.139,.029,c],[.139,0,steel]);
    f.rod([x+s*w/2,y,z+.118],[x+s*(w/2-.056),y,z+.169],.024,c);
  }
  f.rod([x-w/2+.043,y,z+.166],[x+w/2-.043,y,z+.166],.024,c);
}
function radiator(f,w,h,n){
  f.box(0,0,0,w,h,.119,dark);
  for(const s of sides){
    f.rod([s*(w/2-.046),-h/2,.083],[s*(w/2-.046),h/2,.083],.041,copper);
    for(const t of sides)f.box(s*(w/2-.046),t*(h/2-.065),.092,.133,.105,.109,steel);
  }
  for(let i=0;i<n;i++)f.box(0,(i+.5-n/2)*(h-.11)/n,.093,w-.167,.048,.118,steel,0,.43);
}
function dish(f){
  f.turn(24,[-.14,.47],[.036,.429,dark],[.079,.243,TEAM],[.185,.184,steel],[.185,0,dark]);
  const m=f.sub(0,.154,0,-.343);
  m.turn(48,[0,0],[.016,.205,steel],[.057,.394,grey],[.128,.558,white],[.158,.587,TEAM],
    [.192,.587,steel],[.192,.562,dark],[.123,.443,white],[.071,.299,white],[.042,.137,white],[.042,0,dark]);
  loop(12,a=>{
    const g=m.sub(0,0,0,0,a);
    g.rod([0,.045,.099],[0,.088,.334],.009,steel);
    g.rod([0,.088,.334],[0,.191,.566],.009,steel);
  });
  loop(3,a=>m.sub(0,0,0,0,a).rod([0,.177,.529],[0,.413,.041],.013,dark));
  m.turn(12,[.357,.092],[.439,.067,gold],[.469,.071,dark],[.479,0,steel]);
}
function shoulders(f,t){
  for(const s of sides){
    const g=f.sub(2.799*s,2.526,0,-half);
    g.box(0,0,0,.865,6.207,.182,dark);
    for(const a of sides){
      const m=g.sub(0,a*2.612,.113);
      m.box(0,0,0,.807,.869,.103,steel);
      m.mark(0,0,.056,.676,.624,TEAM);
      for(let j=-1;j<=1;j++)m.mark(0,j*.137,.061,.356,.049,signal[t],0,s*.419);
      handle(m,0,.313,.046,.52);
    }
    for(let i=-1;i<=1;i++){
      const m=g.sub(0,1.399*i,.113);
      if(t==='spy'&&!i)dish(f.sub(s*2.799,2.721,0,0,s*half));
      else if(t==='medbay'&&!i){
        m.box(0,0,0,.833,1.372,.142,white);
        m.mark(0,0,.074,.634,.211,red);
        for(const v of sides)m.mark(0,v*.211,.074,.211,.211,red);
      }else if(t==='life'||t==='refinery'){
        m.turn(22,[-.679,0],[-.607,.251,steel],[-.518,.309,TEAM],[.519,.309,white],[.604,.262,TEAM],[.677,0,steel]);
        for(const a of sides)m.turn(22,[a*.308-.054,.311],[a*.308+.054,.311,dark]);
      }else if(!i||t==='lab'||t==='workshop')radiator(m,.812,1.347,12);
      else{
        m.box(0,0,0,.811,1.347,.154,white);
        handle(m,0,.362,.078,.547,steel);
        m.mark(0,-.111,.079,.599,.237,dark);
        for(let j=-2;j<=2;j++)m.mark(j*.104,-.111,.081,.044,.151,signal[t],0,.287);
      }
    }
  }
}

function collector(f) {
  f.box(0,-.538,0,6.461,.526,2.68,dark);
  for (const s of sides) {
    const unit = f.sub(1.646*s,0,0);
    for(const a of sides){
      const g=unit.sub(a*.836,-1.341,0,0,a*half);
      radiator(g,3.627,.685,6);
      for(const t of sides)handle(g,t*1.173,.517,-.129,.873);
    }
    loop(16,a=>{
      const g=unit.sub(0,.782,0,0,0,a);
      g.rod([0,1.027,1.493],[0,1.569,2.946],.029,steel);
      g.box(0,1.572,3.096,.119,.074,.259,grey);
    });
    // Flared mouth with an illuminated throat and external compression bands.
    unit.sub(0,.782,0,half).turn(12,[-3.219,0],[-3.219,.473,black],[-2.695,.782,steel],
      [-1.242,.782,TEAM],[-1.064,.832,gold],[.437,.802,dark],[1.545,1.044,grey],
      [2.914,1.569,TEAM],[3.271,1.569,white],[3.271,1.439,gold],
      [2.209,1.063,dark],[1.216,.782,grey],[.855,.424,blue],[.855,0,ice,2]);
    for (const u of sides) {
      const band = unit.sub(0,.782,-1.592+u*.823,half);
      band.turn(10,[-.115,.773],[-.115,.94,grey],[.115,.94,steel],[.115,.766,grey]);
    }
    unit.sub(0,-1.337,0,half).turn(10,[-2.796,0],[-2.477,.844,steel],[-2.113,.884,TEAM],
      [-1.929,.884,ice,1.5],[1.923,.884,sea],[2.107,.884,white],[2.467,.841,TEAM],[2.809,0,grey]);
    for (const u of sides) unit.box(0,-.68,u*1.376,2.157,.656,.366,steel);
    unit.rod([0,-1.365,-2.707],[0,-1.365,-3.143],.191,copper);
    unit.rod([0,-1.365,-3.064],[0,.757,-3.064],.177,gold);
  }
  f.box(0,.043,0,.641,1.183,5.319,steel);
  for (let i = -3; i <= 3; i++) f.box(0,.616,i*.653,.474,.177,.289,TEAM);
}

function prism(f) {
  f.turn(12,[-2.214,0],[-2.214,1.237,dark],[-1.878,1.317,grey],[-1.563,1.132,TEAM],
    [-1.346,2.276,dark],[-1.069,2.544,steel],[-.965,2.329,gold],[-.965,.821,ink],
    [-.477,.838,TEAM],[-.304,.65,mint,1.7],[-.304,0,white]);
  f.turn(6,[-.102,0],[.912,.729,sea,1.4],[2.135,.632,ice,1.7],[3.276,0,mint,2.2]);
  for (let i = 0; i < 8; i++) {
    const arm = f.sub(0,0,0,0,i*pi/4);
    handle(arm,0,-1.231,3.224,.381);
    for(const a of sides){
      arm.rod([a*.204,-1.066,2.955],[a*.493,.511,2.283],.023,steel);
      arm.rod([a*.493,.511,2.283],[0,2.272,2.804],.021,steel);
    }
    radiator(arm.sub(0,-1.548,2.393,half),.622,1.399,12);
    arm.box(0,-1.223,2.346,.484,.578,1.908,TEAM);
    arm.rod([0,-1.313,2.946],[0,.489,2.562],.131,gold);
    const mirror = arm.sub(0,.633,2.167,.35).scale(1,1,.294);
    mirror.turn(6,[-1.817,0],[-1.127,.693,grey],[-.96,.736,gold],[.769,.741,i%2 ? violet : sea,1.4],
      [1.761,0,ice,1.8]);
    mirror.faces([0,-1.412,-.432,-.548,.53,-.534,0,1.37,-.41,
      0,1.37,-.41,.548,.53,-.534,0,-1.412,-.432],i%2 ? ice : mint,1.9);
  }
}

function drill(f) {
  for (const s of sides) for (const u of sides) {
    const leg = f.sub(0,0,0,0,Math.atan2(s,u));
    leg.box(0,-2.051,3.617,1.263,.498,1.362,dark);
    leg.rod([0,-1.971,3.711],[0,2.786,1.197],.264,TEAM,0,.201);
    leg.rod([0,-1.889,3.256],[0,.961,1.063],.12,steel);
    leg.box(0,-1.769,3.661,.922,.331,.968,gold);
    f.box(s*1.917,1.394,u*1.918,.539,.43,.527,grey);
  }
  for (const s of sides) {
    f.box(s*1.911,1.352,0,.369,.332,4.369,dark);
    f.box(0,1.388,s*1.918,4.321,.283,.346,steel);
    f.box(0,2.691,s*.894,2.753,.541,.458,TEAM);
    f.box(s*.907,2.688,0,.473,.663,2.69,grey);
  }
  f.turn(12,[-2.297,0],[-1.344,.858,steel],[.593,.858,dark],[.714,1.246,steel],
    [.994,1.246,TEAM],[1.127,1.135,gold],[1.377,.641,grey],[2.461,.641,steel],
    [2.517,1.091,dark],[2.973,1.091,TEAM],[3.264,.852,grey],[3.264,0,black]);
  // Two-start helical cutting edge, tapered into the tip of the bit.
  for (const s of sides) {
    let last;
    for (let i = 0; i <= 40; i++) {
      const a = i*.307, y = -2.202+i*.067, r = Math.min(1,(y+2.297)/.984);
      const point = (radius,h) => [s*Math.sin(a)*radius*r,y+h*r,s*Math.cos(a)*radius*r];
      const next = [point(.751,-.086),point(1.314,0),point(1.214,.157),point(.764,.211)];
      if (last) for (let j = 0; j < 3; j++)
        f.quad(last[j],next[j],next[j+1],last[j+1],[grey,gold,steel][j]);
      last = next;
    }
  }
}

export function outside(k,t) {
  const f = frame(k);
  if (t === 'collector') collector(f);
  else if (t === 'prism') prism(f);
  else if (t === 'drill') drill(f);
  else if (t==='dome') domeOut(k);
  else if (t==='reactor') reactorOut(k);
  else if (['armor','shield','pulse','rail','missile','flak','bay','mender'].includes(t)){
    f.box(0,0,0,6.828,4.412,6.828,dark);
    for(const a of [0,half,pi,-half]){
      const m=f.sub(0,0,0,0,a);
      for(const y of [-2.034,2.034]){
        m.box(0,y,3.415,6.813,.262,.074,steel);
        for(let i=-3;i<=3;i++)m.box(i*.929,y,3.46,.838,.194,.034,grey);
      }
    }
    guns.outside(k,t);
    for(const a of [half,pi,-half]){
      const m=f.sub(0,0,0,0,a);
      for(const s of sides){
        const g=m.sub(s*2.844,0,3.519);
        radiator(g,.839,2.767,18);
        for(const y of [-1.654,1.654])handle(g,0,y,0,.737);
      }
    }
  }
  else if (Object.hasOwn(signal,t)) {
    shoulders(f,t);
  }
}

// Home mounts keep the moving head and its bearing in separate frames.
export function mount(k){
  guns.mount(k);
  const f=frame(k);
  for(let i=0;i<8;i++){
    const m=f.sub(0,0,0,0,0,(i+.5)*pi/4);
    handle(m,0,1.224,.719,.72);
    m.box(0,1.212,.642,.859,.193,.177,grey);
    for(const s of sides)m.sub(s*.257,1.374,.424,half).turn(8,[0,.059],[.086,.059,steel],[.086,0,black]);
  }
}
export function head(k,t){
  guns.head(k,t);
  const f=frame(k);
  for(const s of sides){
    const m=f.sub(s*(t==='rail'?1.017:t==='missile'?1.358:1.291),0,0,0,s*half);
    handle(m,0,.431,.012,.756);
    radiator(m.sub(0,-.178,.054),.948,.596,6);
    if(t==='rail'){
      for(let i=0;i<6;i++)m.box(-s*(1.677+i*.68),0,-.164,.106,.423,.127,copper);
    }else if(t!=='missile'){
      for(const y of t==='pulse'?[0]:[-.42,.42]){
        const b=f.sub(s*(t==='pulse'?.58:.49),y,1.549,half);
        const r=t==='pulse'?.441:.253;
        for(let j=0;j<4;j++)b.turn(24,[j*.158,r-.077],[j*.158,r+.013,dark],[j*.158+.068,r,steel],[j*.158+.068,r-.077,dark]);
      }
    }
  }
}
