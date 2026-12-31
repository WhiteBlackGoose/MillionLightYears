// Local metres, +Y towards the lamps. All the plants share the room's draw.
import { Vector3, Color } from 'three';
import { LEAF, SOFT, PAINT, POWDER, CERAMIC, RUBBER } from './surface.js';

const {sin,cos,PI,abs,min,max,sqrt}=Math, turn=2*PI, spiral=2.39996323, sides=[-1,1];
const V=(...a)=>new Vector3(...a), up=V(0,1,0), series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/(n-1)));
const polar=(a,r,y=0)=>V(r*sin(a),y,r*cos(a)), add=(p,v)=>p.clone().add(v);
const tint=(c,k=1)=>new Color(c).multiplyScalar(k), mix=(a,b,t)=>tint(a).lerp(tint(b),t);
const stalk=0x63833c, bark=0x795442, lime=0xb3c95b, gold=0xffb52c;
const green=[0x286744,0x45833d,0x377a46,0x649744,0x348456,0x528841];

// Accumulate normals on the connected skin before writing unindexed corners.
// A sharp crease gets its own normal if averaging would turn it inside out.
class Skin {
  faces=[];
  constructor(k,f,kind=SOFT){
    this.bin=k.bin;this.f=f;this.kind=kind;this.flip=f.determinant()<0;
  }
  point(p,c){
    return {p:p.clone().applyMatrix4(this.f),n:V(),c:tint(c)};
  }
  tri(a,b,c,shade=false){
    if(this.flip)[a,b]=[b,a];
    const n=b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p)).normalize();
    a.n.add(n);b.n.add(n);c.n.add(n);
    this.faces.push([a,b,c,n,shade]);
  }
  band(a,b,skip,striped=false){
    for(let i=0;i<a.length;i++){
      if(skip?.has(i))continue;
      const j=(i+1)%a.length,shade=striped&&i%2===0;
      if(a[i]!==a[j])this.tri(a[i],a[j],b[i],shade);
      if(b[i]!==b[j])this.tri(b[i],a[j],b[j],shade);
    }
  }
  cap(row){
    for(let i=2;i<row.length;i++)this.tri(row[0],row[i-1],row[i]);
  }
  finish(two=false){
    // The paler underside also keeps the two skins separate in home/afar.
    const reverse=V(),t=new Color();
    const emit=(v,n,shade,back=false)=>{
      const q=v.n.normalize(),normal=q.dot(n)>.08?q:n;
      const c=back?t.copy(v.c).multiplyScalar(.92).addScalar(.021):shade?t.copy(v.c).multiplyScalar(.88):v.c;
      this.bin.corner(v.p,back?reverse.copy(normal).negate():normal,c,0,this.kind,0,0);
    };
    for(const [a,b,c,n,shade] of this.faces){
      emit(a,n,shade);emit(b,n,shade);emit(c,n,shade);
      if(two){emit(c,n,shade,true);emit(b,n,shade,true);emit(a,n,shade,true);}
    }
  }
}

// A die holds stations along the rib and across each half. The central
// strip stays intact beside the windows in a mature monstera.
const dies=new Map();
// In a station of one's own the plants are finer: further away they get simpler there by themselves (home/afar.js).
let fine=false;
export const lush=draw=>{const was=fine;fine=true;try{return draw();}finally{fine=was;}};
// A smooth curve through the stations of a leaf, twice as many of them.
const rounded=rows=>rows.flatMap((b,i)=>{
  if(i===rows.length-1)return [b];
  const a=rows[max(0,i-1)],c=rows[i+1],d=rows[min(rows.length-1,i+2)];
  return [b,b.map((q,j)=>q.map((v,n)=>(9*(v+c[j][n])-a[j][n]-d[j][n])/16))];
});
function bladeDie(type,level){
  const round=type!=='monstera'&&(fine||type==='petal'||level===2),key=type+level+round;
  if(dies.has(key))return dies.get(key);
  const split=type==='monstera',lobed=type==='tomato',ruffle=type==='lettuce',ivy=type==='ivy';
  const count=split?[4,8,11][level]:ivy?[5,7,9][level]:lobed||ruffle?[4,7,9][level]:[3,5,8][level];
  const ribs=level<2?[0,1]:split?[0,.22,.46,1]:[0,.121,1];
  const rows=series(count+1,(i,t)=>{
    let w=sin(PI*t)**.77,fold=-.22,sweep=.087;
    if(split){w=sin(PI*t**.59)**.57;fold=-.18;sweep=.18;}
    if(ivy){
      w=[[0,1,.62,.86,.37,0],[0,.85,1,.57,.88,.42,.29,0],[0,.77,1,.65,.56,.9,.45,.36,.19,0]][level][i];
      sweep=-.165;fold=-.135;
    }
    if(lobed)w*=i%2?1.06:.71;
    if(ruffle){w=sin(PI*t**1.66)**.47*(i%2?.94:1.05);fold=.26;}
    if(type==='grass')w=(1-t)**.55;
    if(type==='petal'){w=sin(PI*t**1.55)**.52;fold=.31;}
    if(type==='calathea')w=sin(PI*t)**.62;
    if(type==='lance')w*=1.24-.55*t;
    const edge=split&&i%3===0?.55:1;
    return ribs.map(u=>{
      const x=w*u*(u===1?edge:1);
      const z=t+sweep*x*(1-t)*(split?Math.tanh(i-2):1);
      const vein=type==='petal'?.12*(1-u):u===0?(level===2?.37:.095):i%2&&u>.1?.097:0;
      const light=type==='calathea'&&u>.1&&i%2?.44:vein;
      const wave=ruffle?.257:type==='petal'||split?.02:.054,zig=type==='petal'||split?0:ivy?.018:ruffle||lobed?.054:.03;
      const ridge=level===2&&u===0?.053:0;
      return [x,z,x*(fold+wave*sin(31*t+1.4*u))+w*(ridge+zig*(i%2)*u),light];
    });
  });
  const all=round?rounded(rows):rows,die={rows:all,count:all.length-1};dies.set(key,die);return die;
}
function blade(k,f,type,p,d,w,c,level=1,bow=.14,roll=0){
  const petal=type==='petal',g=new Skin(k,f,LEAF),z=d.clone().normalize();
  const x=V(z.z,0,-z.x).normalize().applyAxisAngle(z,roll),y=z.clone().cross(x);
  const {rows,count}=bladeDie(type,level),tip=add(p,d);
  const base=g.point(p,tint(c,.59)),end=g.point(tip,petal?mix(c,0xfff1de,.32):mix(c,lime,.36));
  const mid=[],arch=d.length()*bow;
  for(const s of sides){
    let prev;
    rows.forEach((row,i)=>{
      const a=row.map(([u,t,h,v],j)=>{
        if(!i)return base;
        if(i===count)return end;
        if(!j&&mid[i])return mid[i];
        const q=p.clone().addScaledVector(d,t).addScaledVector(x,w*(s*u+.076*sin(turn*t)))
          .addScaledVector(y,arch*sin(PI*t)+w*(h+s*u*.06*sin(t*9)));
        const col=mix(c,petal?0xffe6d9:type==='calathea'?0xa4cd8b:lime,v+.09*t*t);
        const b=g.point(q,col.multiplyScalar(.69+.37*t));
        if(!j)mid[i]=b;
        return b;
      });
      if(prev)for(let j=1;j<a.length;j++){
        if(type==='monstera'&&level===2&&j===2&&(i===4||i===7||i===10)){
          const [l,r,u,v]=[prev[1],prev[2],a[1],a[2]];
          // Chamfer the shoulders, leaving an elongated opening between veins.
          for(const [b,d,e] of [[l,u,r],[v,r,u]]){
            const corner={p:b.p.clone().lerp(d.p,.55),c:b.c,n:V()};
            s>0?g.tri(b,corner,e):g.tri(b,e,corner);
          }
          continue;
        }
        const l=prev[j-1],r=prev[j],u=a[j-1],v=a[j];
        if(l!==r)s>0?g.tri(l,u,r):g.tri(l,r,u);
        if(u!==v)s>0?g.tri(u,v,r):g.tri(u,r,v);
      }
      prev=a;
    });
  }
  g.finish(true);
}

// Carry the cross section round a bend without twisting the stem.
function stem(k,f,path,r,c=stalk,n=5,end=.48,kind=SOFT){
  const g=new Skin(k,f,kind);
  let prev,x;
  path.forEach((p,i)=>{
    const t=i/(path.length-1),axis=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize();
    if(!x)x=abs(axis.y)<.9?up:V(1,0,0);
    const y=axis.clone().cross(x).normalize();x=y.clone().cross(axis);
    const radius=r*(1-t+end*t);
    const row=series(n,j=>{
      const a=turn*j/n;
      return g.point(p.clone().addScaledVector(x,radius*cos(a)).addScaledVector(y,radius*sin(a)),tint(c,.74+.34*t));
    });
    // Fine longitudinal stripes keep slender stalks in the distant mesh.
    if(prev)g.band(prev,row,null,r<.022);
    prev=row;
  });
  g.cap(prev);
  g.finish();
}

// Radial profiles start at the lower pole. Use one vertex at each pole.
function skin(k,f,p,r,profile,c,n,kind=SOFT,lobes=0){
  const g=new Skin(k,f,kind);
  let prev;
  for(const [w,h,light=1,depth=0] of profile){
    const pole=!w&&g.point(add(p,V(0,h*r,0)),tint(c,light));
    const row=series(n,i=>{
      if(!w)return pole;
      const a=turn*i/n,b=depth*cos(lobes*a+.23*h);
      return g.point(add(p,polar(a,w*r*(1+b),r*(h-b*.32))),tint(c,light*(1+b*1.6)));
    });
    if(prev)g.band(prev,row);
    prev=row;
  }
  g.finish();
}
function bud(k,f,p,r,c,n=5){
  if(fine)n=Math.ceil(n*1.6);
  skin(k,f,p,r,[[0,-.8,.47],[.89,-.27,.72],[.72,.59],[0,1.3,1.25]],c,n);
}

export function substrate(k,f,r,n=16){
  const moss=0x556037;
  skin(k,f,V(),r,[[1,-.03,.59],[.98,.006,.73],[.63,.073],[0,.056,.78]],moss,16);
  for(let i=0;i<n;i++){
    const a=spiral*i,d=sqrt((i+.5)/n),p=polar(a,r*d*.87,r*(.068-.031*d));
    const size=r*(.77+.2*sin(i*7))/sqrt(n);
    skin(k,f,p,size,[[.88,-.22,.57],[1,.06,.78],[.73,.41],[0,.57,1.13]],
      [0x946548,0x71503d,0x7d8c46,0xad7754,0x586f37][i%5],fine?9:5,POWDER);
  }
  stem(k,f,[V(-r*.8,-.012,0),V(-r*.73,r*.19,0),V(-r*.48,r*.22,.08*r),V(-.4*r,.095*r,.12*r)],min(.012,r*.043),0x212f35,6,1,RUBBER);
}

export function fruit(k,f,type,r,c,detail=1,p=V()){
  const pepper=type==='pepper',orange=type==='orange',n=[10,16,24][detail];
  const profile=orange?
    [[0,-.86,.52],[.26,-.91,.73],[.68,-.68,.84],[.94,-.32],[1,.08],[.9,.47],[.64,.77,1.08],[.3,.91,1.14],[.1,.85,.85],[0,.76,.53]]:
    pepper?
    [[0,-1.02,.52],[.45,-1.19,.74,.15],[.74,-.98,.83,.09],[.86,-.11,1,.075],[.98,.64,1,.11],[.73,.95,1.06,.12],[.32,.9,.76,.14],[0,.71,.45]]:
    [[0,-.81,.49],[.36,-.87,.69,.038],[.73,-.64,.87,.024],[.94,-.32,.96,.027],[.986,.11,1,.031],
     [.92,.47,1.04,.054],[.66,.794,1.12,.071],[.36,.861,.97,.094],[.16,.762,.62,.082],[0,.694,.38]];
  skin(k,f,p,r,profile,c,n,orange?CERAMIC:PAINT,pepper?4:6);
  const a=add(p,V(0,r*.817,0)),b=add(p,V(.074*r,r*1.14,0));
  stem(k,f,[add(p,V(0,r*.69,0)),a,b],r*(pepper?.15:.083),orange?0x627039:stalk,5,.72);
  for(let i=0;i<5;i++){
    const t=i*turn/5+.33;
    blade(k,f,'lance',a,polar(t,r*(orange?.32:.74+.14*sin(7*i)),r*(orange?.11:.006)),.12*r,0x598335,detail===2?1:0,orange?.25:.251);
  }
  if(orange)blade(k,f,'citrus',b,V(.85*r,.064*r,.22*r),r*.237,0x497b3b,1,.164,.58);
}

function flower(k,f,p,r,c,seed,level=1){
  const n=level?7:5;
  for(let j=0;j<2;j++)for(let i=0;i<n;i++){
    const a=turn*(i+j*.5)/n+seed;
    const d=polar(a,r*(1-.35*j+.045*cos(i*4)),r*(.29+.18*j+.14*sin(i*7)));
    d.y-=d.z*.48;
    blade(k,f,'petal',p,d,r*(j?.24:.36),j?mix(c,0xffcf80,.23):c,level===2?1:0,-.1,.14*sin(a));
  }
  bud(k,f,add(p,V(0,.15*r,.073*r)),.24*r,gold,7);
  for(let i=0;i<5;i++){
    const v=add(p,polar(i*spiral,.145*r,.43*r));v.z+=r*.19;
    stem(k,f,[p,v],r*.026,0xffce65,3,.8);
    bud(k,f,v,r*.055,0xffe788,4);
  }
}

// Thick, closed, spoon-shaped leaves, with a blushed terminal point.
function succulent(k,f,p,a,d,w,c,level){
  const g=new Skin(k,f,LEAF),x=polar(a+PI/2,w),y=d.clone().cross(x).normalize();
  let prev;
  const n=[4,6,8][level];
  series([5,6,8][level],(i,t)=>{
    const q=p.clone().addScaledVector(d,t).addScaledVector(y,-.38*w*sin(PI*t));
    const s=sin(PI*t**1.32)**.64,clr=mix(c,0xbad59d,t*.37).multiplyScalar(.58+.54*t);
    const pole=(t===1||!t)&&g.point(q,t?0xde9270:clr);
    const row=series(n,j=>{
      const b=j*turn/n;
      return pole||g.point(q.clone().addScaledVector(x,s*cos(b)).addScaledVector(y,w*s*(.37*sin(b)+.27*cos(b)**2)),
        t>.8?mix(clr,0xef9574,.26):tint(clr,.91+.16*sin(b)));
    });
    if(prev)g.band(prev,row);
    prev=row;
  });
  g.finish();
}
export function seedling(k,f,seed){
  substrate(k,f,.159);
  const base=V(0,.007,0);
  for(let i=0;i<22;i++){
    const t=i/22,a=i*spiral+seed;
    succulent(k,f,base,a,polar(a,.215*(1-t**1.6),.061+.303*t),.061-.031*t,
      mix(seed%2?0x317961:0x438781,0x99b973,t),i<12?2:1);
  }
}

// Each pinna starts on a sampled node of the rachis.
function frond(k,f,type,p,a,r,h,bow,c,level){
  const palm=type==='palm',tomato=type==='tomato',n=(palm?[5,8,11]:tomato?[2,3,4]:[4,6,9])[level];
  const path=series(n+1,(i,t)=>add(p,polar(a,.88*r*t,.88*h*t+bow*sin(.88*PI*t))));
  const len=Math.hypot(r,h);
  stem(k,f,path,len*(palm?.016:.012),mix(c,lime,.33),level?5:3,.18);
  for(let i=1;i<=n;i++)for(const s of sides){
    const t=i/(n+1),size=len*(.55+.45*sin(t*PI))*(palm?.353:tomato?.38:.276)*(1-.48*t*t);
    const b=a+s*((palm?1.32:1.55)-t*.55)+.063*sin(i*7+s);
    const d=polar(b,size,size*((palm?-.44:-.18)+.21*cos(4*t)+.18*s*sin(i*3)));
    blade(k,f,tomato?'tomato':'lance',path[i],d,size*(palm?.157:tomato?.32:.227),
      mix(c,lime,.04+.115*t+.04*s),tomato?min(1,level):level===2&&i%2?1:0,.14,s*.29);
  }
  blade(k,f,tomato?'tomato':'lance',path[n],polar(a,len*.22,len*(h<0?-.23:-.07)),len*.059,c,min(1,level),.09);
}
export function palm(k,f){
  const path=series(15,(i,t)=>V(0,.49+1.51*t,.096*sin(PI*t)));
  stem(k,f,path,.083,0x86724b,14,.62);
  for(let i=0;i<14;i++){
    const p=path[i],r=.086-i*.002;
    skin(k,f,p,r,[[.92,0,.54],[1,.19],[.94,.37,.9]],i>10?0x658442:0x97835a,12);
  }
  for(let i=0;i<14;i++){
    const t=i/13,a=i*spiral+.19;
    frond(k,f,'palm',path[13+(i%2)],a,.53-.211*t*t,-.53+.87*t,.353-.071*t,green[i%6],i<6?2:1);
  }
  for(let i=0;i<6;i++)blade(k,f,'lance',path[14],polar(i*spiral,.137,.49-i*.026),.043,0x84a951,1,.08);
}
export function grass(k,f,seed,big){
  for(let i=0;i<10;i++){
    const a=i*spiral+seed,h=.268+(big?.47:.218)*abs(sin(seed+i));
    blade(k,f,'grass',V(),polar(a,.128-.009*i,h),.034,green[(i+seed)%6],i%3===0?2:1,.14,.53*sin(i));
  }
}
function spray(k,f,p,a,r,h,w,c,type,level){
  const elbow=add(p,polar(a,r*.18,h*.39)),q=add(p,polar(a,r*.34,h*.49));
  stem(k,f,[p,elbow,q],w*.082,mix(c,lime,.31),level?5:3,.57);
  blade(k,f,type,q,polar(a,.66*r,h*.51),w,c,level,.15,.37*sin(7*a));
}

export function tropical(k,f,seed,high=false){
  const p=V(0,0,.198);
  for(let i=0;i<22;i++){
    const t=i/22,a=(i*spiral+seed)%turn*.445-1.4;
    const r=(.49+.084*sin(i*7))*(1-.71*t*t),h=.14+.652*t+.059*sin(13*i);
    spray(k,f,p,a,r,h,.125+.042*sin(6*i),mix(green[i%6],lime,.19*t),i%3?'calathea':'monstera',high?1:2);
  }
}
export function houseplant(k,f){
  for(let i=0;i<26;i++){
    const a=i*spiral,t=i/26,h=.131+.692*t+.043*sin(i*9);
    spray(k,f,V(),a,.306-.214*t*t,h,.087+.016*sin(i*3),mix(green[i%6],lime,.17*t),i%3?'calathea':'monstera',i%3===1?1:2);
  }
  for(const s of sides){
    const p=V(s*.071,0,0),q=V(s*.084,.585,.026);
    stem(k,f,[p,V(s*.042,.348,.026),q],.007);
    flower(k,f,q,.076,s<0?0xff653b:0xff9a5c,s,2);
  }
}

export function windowBox(k,f,i){
  const h=.276+.066*cos(i*4),p=V(0,.003,0),q=V(.029*sin(i*4),h,.026);
  substrate(k,f,.081,6);
  stem(k,f,[p,V(-.014,h*.48,0),q],.007);
  for(let j=0;j<10;j++){
    const t=j/10;
    spray(k,f,p,j*spiral+i,.15-.1*t,.049+.164*t,.037,green[(i+j)%6],'lance',j<6?1:0);
  }
  const b=add(q,V(.048,-.092,.014));
  stem(k,f,[V(-.014,h*.48,0),b],.004);
  const col=[0xff6047,0xffcb49,0xe586cf,0xfff1de][i%4];
  bud(k,f,b,.015,col);
  flower(k,f,q,.082,col,i,1);
}

export function runner(k,f,length,seed,n=11){
  const small=n<8;
  const path=series(n+1,(i,t)=>{
    const y=small?-length*t:-.239-(length-.239)*t;
    const z=small?.016*sin(t*PI):max(-.025,.075+.305*y);
    return V((small?.023:.047)*sin(7*t+seed)*sin(PI*t),y,z);
  });
  if(!small){
    // The lip projects furthest at the middle of the pot.
    const z=seed%3===2?.078:.016;
    const lead=[V(0,.015,-.125),V(0,.035,-.125),V(0,.035,-.054),V(0,.033,z),V(0,.002,z),V(0,-.139,z),path[0]];
    stem(k,f,lead,.012,0x416237,6,.86);
  }
  stem(k,f,path,small?.005:.011,0x416237,5,.37);
  for(let i=0;i<n;i++){
    const s=(i+seed)%2?1:-1,t=i/n,size=(small?.154:.22)*(1-.32*t+.18*sin(i*4+seed));
    const p=path[i],q=add(p,V(s*.107*size,-size*.11,size*(small?.207:.103)));
    stem(k,f,[p,q],size*.019,stalk,3);
    const d=V(size*s*(.37+.21*sin(seed+i)),-size*.82,size*(small?.17:.064));
    const roll=s*(small?1.12+.19*sin(seed+i):1.41+.043*sin(seed+i));
    blade(k,f,'ivy',q,d,.486*size,mix(0x19593c,0x9bb64b,.15+.3*t+.14*sin(seed*7+i)),small?0:1,.087,roll);
  }
}

// Cut a window between two trunk rings for each limb. Its entire rim
// becomes the first ring of the branch, sharing the bark and normals.
function timber(k,f,trunk,limbs,large){
  const n=large?20:16;
  const g=new Skin(k,f,SOFT);
  const wood=(p,i,t)=>g.point(p,tint(bark,(.8+.24*sin(17*i+t)+.15*cos(i*7))*(.76+.31*t)));
  const rings=trunk.map(([p,r],j)=>series(n,i=>{
    const a=turn*i/n,t=j/trunk.length,flare=j===0?.34:j===1?.12:0;
    const relief=.065*sin(17*i+t)+flare*cos(a*6);
    return wood(add(p,polar(a,r*(1+relief))),i,t);
  }));
  for(let i=1;i<rings.length;i++){
    const lo=rings[i-1],hi=rings[i],skip=new Set();
    for(const [j,end,r] of limbs){
      if(j!==i)continue;
      const centre=trunk[i][0].clone().lerp(trunk[i-1][0],.5),d=end.clone().sub(centre);
      const h=Math.round(Math.atan2(d.x,d.z)*n/turn),a=h*turn/n;
      const ids=series(5,u=>(h+n+u-2)%n);
      ids.slice(0,4).forEach(id=>skip.add(id));
      let row=ids.map(id=>lo[id]).concat(ids.reverse().map(id=>hi[id]));
      const x=polar(a+PI/2,1),reach=Math.hypot(d.x,d.z);
      const knee=add(centre,polar(a,min(reach*.56,trunk[i-1][1]*1.53),d.y*.096));
      const bend=centre.clone().lerp(end,.61+.115*cos(a+j)).addScaledVector(x,r*sin(j*9)*1.31);
      bend.y+=d.y*(.18*cos(j*4+a)-.076);
      if(large){
        const fork=add(bend,V(.36*sin(j*9),.306+.22*cos(a+j),.113*sin(j*5+a)));
        const tip=add(fork,V(.36*sin(j*7),.312+.15*sin(j),.073));
        stem(k,f,[bend,fork,tip],r*.54,bark,8,.27);
        crown(k,f,tip,j+11,.663,'garden',2);
        crown(k,f,fork,j,.584,'garden',0);
        const spur=add(bend,V(.082,.069,.235));
        stem(k,f,[bend,spur],r*.31,bark,6,.33);
        crown(k,f,spur,j+3,.505,'garden',0);
      }
      for(const [p,axis,w] of [[knee,polar(a,1,.29),r],[bend,end.clone().sub(knee),r*.63],[end,end.clone().sub(bend),r*.23]]){
        const y=axis.clone().cross(x).normalize(),u=y.clone().cross(axis).normalize();
        const next=series(10,l=>{
          const b=(l-4.5)*turn/10;
          return wood(p.clone().addScaledVector(u,w*cos(b)).addScaledVector(y,w*sin(b)),l,.74);
        });
        g.band(row,next);row=next;
      }
      g.cap(row);
    }
    g.band(lo,hi,skip);
  }
  g.cap(rings.at(-1));
  g.finish();
}

// Twigs radiate from a branch tip. Stagger the shoots along each twig
// so both the fruit and the youngest leaves spring from a node.
function crown(k,f,p,seed,r,mode,fruitCount){
  const mini=mode==='bonsai',large=mode==='garden',count=large?8:mini?5:4;
  for(let i=0;i<count;i++){
    const a=seed+i*spiral,u=i/count;
    const q=add(p,polar(a,r*(.58-.25*u),r*(.71*u-.21+.12*sin(seed*9+i))));
    if(large)q.z=p.z+.79*(q.z-p.z);
    const twig=series(mini?4:6,(j,t)=>{
      const v=p.clone().lerp(q,t);
      v.y+=.091*r*sin(PI*t);
      return add(v,polar(a+PI/2,r*.051*sin(turn*t)));
    });
    stem(k,f,twig,r*.029,bark,4,.34);
    const leaves=large?18:mini?11:13;
    for(let j=0;j<leaves;j++){
      const t=j/leaves,b=a+j*spiral,young=t>.74;
      const base=twig[1+Math.floor(t*(twig.length-1))];
      const len=r*(.416+.124*sin(i*7+j*3+seed))*(mini?1:.94);
      const c=mix(green[(j+i+seed)%6],lime,young?.19:.016);
      const d=polar(b,len,len*(1.19*t-.61+.37*sin(j+seed)));
      const detail=large||mini?j%3===0:j%4===3;
      blade(k,f,'citrus',base,d,len*(mini?.42:.37),c,detail?1:0,.16,.53*sin(7*b));
    }
    if(i<fruitCount){
      const size=large?.089:.064;
      const b=add(q,V(.023,-size*.95,.034)),centre=add(b,V(-.074*size,-size*1.14,0));
      stem(k,f,[q,b],size*.075,stalk,4,.83);
      fruit(k,f,'orange',size,(seed+i)%6===1?0x97ad38:(seed+i)%3?0xff8622:0xffae28,large?1:0,centre);
    }
  }
}

export function tree(k,f,mode,compact=false){
  const large=mode==='garden',mini=mode==='bonsai',limbs=[],trunk=[];
  if(mini){
    for(const [x,y,r] of [[0,.119,.052],[-.024,.152,.036],[-.039,.19,.031],[-.015,.227,.028],
      [.025,.263,.024],[.018,.307,.021],[.033,.344,.016],[.067,.39,.009]])trunk.push([V(x,y,0),r]);
    limbs.push([2,V(-.132,.227,.014),.018],[3,V(.13,.269,.057),.016],[5,V(-.08,.338,-.057),.014]);
  }else if(large){
    for(const [x,y,z,r] of [[0,.778,0,.487],[-.083,1.103,.04,.312],[-.2,1.428,.067,.25],[-.242,1.73,.076,.228],
      [-.143,1.985,.066,.209],[.026,2.251,.044,.194],[.177,2.54,.034,.18],[.139,2.771,.061,.16],
      [-.011,3.012,.133,.146],[-.184,3.241,.168,.126],[-.312,3.491,.192,.107],[-.377,3.864,.16,.062]])trunk.push([V(x,y,z),r]);
    for(const [i,x,y,z,r] of [[3,-2.53,2.67,.11,.159],[4,2.24,2.438,.073,.152],
      [5,-1.69,3.346,-.053,.132],[6,2.526,3.142,.092,.13],[7,-.833,3.69,.211,.119],
      [8,1.536,3.737,.121,.11],[9,-1.77,3.996,.072,.089]])
      limbs.push([i,V(x,y,z),r]);
  }else{
    trunk.push([V(0,.62,0),.186],[V(.022,.769,0),.117]);
    for(let i=0;i<=16;i++){
      const t=i/16;
      trunk.push([V(.046*sin(8*t),1.01+1.214*t,.033*cos(7*t)),.104-.068*t]);
      if(i<16&&(!compact||i<15&&i%3===0))limbs.push([3+i,polar(i*spiral+.164,.535-.237*t,1.526+1.061*t+.116*sin(i*5)),.046-.023*t]);
    }
    trunk.push([V(0,2.552,0),.021]);
  }
  timber(k,f,trunk,limbs,large);
  if(large){
    const p=trunk.at(-1)[0],tip=V(.056,4.422,.089);
    stem(k,f,[p,V(-.274,4.207,.099),tip],.055,bark,9,.35);
    crown(k,f,tip,21,.63,mode,0);
  }
  const size=large?.716:mini?.121:.391;
  limbs.forEach(([,p],i)=>crown(k,f,p,i,size,mode,mini?0:large?2:1+i%2));
  crown(k,f,trunk.at(-1)[0],limbs.length,size,mode,0);
}

export function lettuce(k,f,seed,col){
  substrate(k,f,.136,9);
  const c=mix(0x407138,col,.27);
  for(let i=0;i<13;i++){
    const t=i/13,a=i*spiral+seed;
    const d=polar(a,.222*(1-t**1.5),.092+.238*t+.026*sin(i*7+seed));
    blade(k,f,'lettuce',V(0,.006,0),d,.105-.045*t,mix(c,lime,.61*t),i%3===2?1:2,.131,.3*sin(7*a));
  }
}
export function pepper(k,f,seed){
  const path=series(7,(i,t)=>V(.034*sin(i*1.52),.61*t,.023*cos(i*2)));
  stem(k,f,path,.011);
  for(let i=1;i<7;i++){
    const a=seed+spiral*i;
    spray(k,f,path[i],a,.202-i*.009,.019+i*.009,.056,green[i-1],'citrus',2);
    spray(k,f,path[i],a+2.93,.155,.05,.05,green[6-i],'lance',1);
  }
  const p=add(path[5],V(.064,.015,.066)),r=.071;
  stem(k,f,[path[5],p],.006);
  fruit(k,f,'pepper',r,seed%2?0xe05226:0xf5aa22,1,add(p,V(-.074*r,-1.14*r,0)));
  flower(k,f,path[6],.034,0xfff5dc,seed);
}

export function vine(k,f,i,home=false){
  const x=home?(i-2)*.36:(i-2.5)*.608;
  const path=series(home?9:13,j=>home?
    V(x+.06*sin(j*1.3+i),.614+j*.28,j===0?-.72+.05*cos(i):-.659+.021*cos(j+i)):
    V(x+.092*sin(j+i),min(3.707,1.198+j*(.201+.014*cos(i*13))),.059+.079*cos(j+i)));
  const scale=home?.47:1;
  stem(k,f,path,.021*scale,0x548035,8,.35);
  for(let j=1;j<path.length;j++){
    const p=path[j],top=j===path.length-1;
    for(const s of sides){
      const a=s*(1.027+.379*sin(j+2*i+s));
      const size=(.353+.037*sin(j*2+i+s))*scale*(top?.59:1);
      const outward=abs(p.x)>(home?.61:1.403)&&s*p.x>0;
      frond(k,f,'tomato',p,outward?a*(home?-.12:.22):a,size,top?-.087:(.141*cos(i+j)+.026)*scale,
        top?.031:.094*scale,green[(i+j+s)%6],home||j>9?1:2);
    }
    if(j>1&&!top&&j%2){
      const a=i+spiral*j;
      const shoot=add(p,polar(abs(p.x)>(home?.58:1.39)?0:sin(a),.076*scale,.09*scale));
      stem(k,f,[p,shoot],.008*scale);
      for(let m=-1;m<=1;m++)blade(k,f,'tomato',shoot,polar(m*.96,.137*scale,.051*scale),.044*scale,0x69993c,1);
      bud(k,f,shoot,.015*scale,0xb6bc4c);
    }
    if(j%4===2){
      const tendril=series(15,(l,t)=>add(p,V(.095*t+.039*t*sin(t*12),t*(.156+.049*cos(t*12)),.092*t).multiplyScalar(scale)));
      stem(k,f,tendril,.004*scale,stalk,4);
      flower(k,f,tendril.at(-1),.039*scale,gold,i+j);
    }
    if(home?(i+j)%3===1:!top&&(j+[1,3,2,1,0,2][i])%4===1){
      const q=add(p,V(.102,-.019,.234).multiplyScalar(scale));
      stem(k,f,[p,q],.012*scale);
      for(let l=0;l<(home?1:2+(i+j)%2);l++){
        const b=home?V(x+.08,.55+j*.28,-.6):add(p,V([0,.137,.256][l],-.087-l*.048,.146+l%2*.111));
        if(!home&&j===1)b.y=max(b.y,1.34);
        const r=home?.05:.082+.011*sin(i+j*6+l*3);
        stem(k,f,[q,add(b,V(.074*r,1.14*r,0))],.008*scale,stalk,5,.79);
        fruit(k,f,'tomato',r,[0xe83818,0xed5126,0xff9119,0x92b336,0xcb2422][(j+i*3+l)%5],home?0:1,b);
      }
    }
  }
  if(!home&&i===3)stem(k,f,[path[3],V(.306,1.92,.1)],.014);
}

// Wall pockets lean out over their drip rail. Keep the high tier clear
// of the lamp and the back leaves in front of the felt.
export function pocket(k,f,seed,r,c,high,column){
  substrate(k,f,.09,5);
  for(let i=0;i<11;i++){
    const yaw=1.46*sin(seed+i*spiral),t=i/11;
    const a=abs(column)===4&&column*yaw>0?yaw*.32:yaw;
    const h=.087+.417*t+.042*sin(seed+i);
    const col=mix(green[(i+seed)%6],lime,.23*t);
    spray(k,f,V(),a,r*(.82-.54*t),h,.115,col,seed%3?'calathea':'lance',high||i%3===0?0:1);
  }
  if(c){
    const p=V(.03,.213,.306);
    stem(k,f,[V(),V(0,.149,.12),p],.009);
    flower(k,f,p,.12,c,seed);
  }
}
export function fern(k,f,seed,small,red){
  const r=small?.25:.528;
  substrate(k,f,r*.46,9);
  for(let i=0;i<(small?8:13);i++){
    const a=i*spiral+seed,t=i/(small?8:13);
    frond(k,f,'fern',V(),a,r*(.91-.63*t*t),r*(.18+.91*t),r*.432,green[(i+seed)%6],small?0:1);
  }
  if(red){
    const p=V(0,.307,.354),q=add(p,V(0,.079,0));
    stem(k,f,[V(),V(.024,.321,.206),q],.012);
    berry(k,f,p,.079,red);
  }
}

// Achenes follow staggered rows on the taper of the strawberry.
function berry(k,f,p,r,c){
  const profile=[[0,-1.13,.73],[.31,-.99,.86],[.6,-.65],[.84,-.23],[.97,.23],[.92,.56],[.66,.794],[.32,.81,.81],[0,.72,.69]];
  skin(k,f,p,r,profile,c,18,PAINT);
  for(let i=1;i<=6;i++){
    const [w,h]=profile[i],n=Math.round(14*w);
    for(let j=0;j<n;j++){
      const a=turn*(j+i*.49)/n;
      bud(k,f,add(p,polar(a,r*w*.982,r*h)),r*.043,0xf6be61,4);
    }
  }
  const q=add(p,V(0,r*.77,0));
  stem(k,f,[q,add(p,V(0,r*1.056,0))],.006);
  for(let j=0;j<7;j++)blade(k,f,'lance',q,polar(j*turn/7,r*.83,r*.24),r*.195,0x538435,1,.115);
}
