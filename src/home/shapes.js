// Station modules in metres. The glass is a separate pass. Keep the apertures
// open even on the backs of the plates and the undersides of the decks.
import { BufferGeometry, Float32BufferAttribute, Quaternion, Vector3 } from 'three';
import { at, PAL, TEAM } from '../versus/forge.js';

const FIELD = 0xff00ff, STRIP = 0x00ffff, EDGE = 0xffff01, BOARD = 0xff0002;
const { black, dark, grey, steel, white, copper, gold, orange, warm, ice } = PAL;
const graphite = 0x414b59, porcelain = 0xbfc9d3, cyan = 0x52eaff, arcBlue = 0x2689e9;
const pi = Math.PI, half = pi / 2, tau = 2*pi, sides = [-1,1];
const { sin, cos, sqrt } = Math;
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

// The two sizes of horizontal pressure tunnel share the same glazing line.
function tunnel(f,halfLength,short) {
  const z=halfLength-(short ? .15 : .35);
  const keel=pi+pi/16;
  f.arc(14,keel,3*pi-keel,[-z,1.95],[z,1.95,porcelain]);
  f.arc(2,half-pi/16,half+pi/16,[-z,1.95],[z,1.95,white]);
  for (const s of sides) {
    f.box(s*1.89,-.39,0,.17,.13,2*z,graphite);
    f.box(s*.36,1.887,0,.086,.14,2*z,steel);
    if (!short) {
      f.box(s*1.88,-.54,0,.085,.054,2*z,TEAM);
      f.rod([s*.62,-1.87,-z],[s*.62,-1.87,z],.081,dark,6,0,true);
    }
    const end=f.yaw(s<0?pi:0);
    if (short) {
      end.turn(24,[z,1.82],[z,2.025,grey],[halfLength,2.025,steel],[halfLength,1.8,dark]);
    } else {
      end.turn(32,[z,1.82],[z,2.12,dark],[z+.065,2.27,steel],[z+.157,2.27,white],
        [z+.21,2.27,TEAM,1.25],[z+.302,2.27,graphite],[halfLength,2.21,grey],
        [halfLength,1.8,dark]);
      loop(12,a=>{
        const shoe=end.roll(a);
        shoe.sub(2.088,0,z,0,pi).turn(6,[0,.112],[.073,.081,graphite],[.073,0,steel]);
      });
    }
  }
  for (const p of short?[0]:[-.61,0,.61]) {
    f.turn(short?24:32,[p-.047,1.84],[p-.047,2,dark],[p+.047,2,p?steel:white],[p+.047,1.84,grey]);
  }
}

function passage(f,length,short) {
  const z=length/2;
  for (const s of sides) {
    const flank=f.yaw(s<0?pi:0);
    flank.arc(3,-pi/4,-pi/16,[z,1.8],[-z,1.8,FIELD]);
    flank.arc(2,-9*pi/26,-pi/4,[z,1.8],[-z,1.8,STRIP]);
    f.box(s*1.064,-1.391,0,.074,.071,length,warm,1.15);
    f.rod([s*1.46,-.49,-z],[s*1.46,-.49,z],.042,steel);
    for (const p of short?[0]:[-.99,0,.99]) {
      f.rod([s*1.46,-.5,p],[s*1.65,-.81,p],.033,graphite,5,0,true);
    }
    f.box(s*1.74,-.37,0,.13,.076,length,EDGE);
    f.box(s*.316,1.747,0,.065,.09,length,EDGE);
  }
  f.up(0,-1.42,0).mark(0,0,0,2.2,length,BOARD);
  f.arc(2,half-pi/16,half+pi/16,[z,1.8],[-z,1.8,FIELD]);
  f.box(0,1.724,0,.126,.055,length,warm,1.4);
  const ribs=short?[-z+.07,0,z-.07]:[-z+.16,-.61,0,.61,z-.16];
  for (const p of ribs) {
    const w=Math.abs(p)>.9?.136:.055;
    f.arc(short?18:24,-.93,pi+.93,[p+w,1.89],[p+w,1.755,grey],
      [p-w,1.755,EDGE],[p-w,1.89,grey]);
  }
  if (!short) for (const s of sides) {
    f.yaw(s<0?pi:0).turn(32,[z,1.8],[z-.116,1.8,graphite],
      [z-.164,1.8,ice,.87],[z-.35,1.8,EDGE]);
    const deck=f.up(0,-1.397,0);
    for (const p of [-1.18,-.39,.39,1.18]) {
      deck.mark(s*.895,p,0,.062,.64,graphite);
      deck.mark(s*.795,p,0,.06,.105,orange,0,s*.46);
    }
  }
}

export function tubeOut(k) { tunnel(frame(k),1.52,false); }
export function tubeIn(k) { passage(frame(k),3.04,false); }
export function armOut(k) { tunnel(frame(k).sub(0,-.68,2.8),.7,true); }
export function armIn(k) { passage(frame(k).sub(0,-.68,2.8),1.4,true); }

export function shaftOut(k) {
  const f=frame(k);
  for (const s of sides) {
    const end=f.sub(0,0,0,-s*half);
    end.turn(24,[.62,1.47],[.62,1.67,dark],[.7,1.77,steel],[.85,1.77,white],
      [.92,1.69,TEAM],[.92,1.45,graphite]);
  }
  loop(6,a=>{
    const rib=f.yaw(a);
    rib.box(0,0,1.565,.147,1.31,.11,steel);
    rib.box(0,0,1.633,.072,.78,.046,TEAM);
  });
}

export function shaftIn(k) {
  const f=frame(k);
  for (const s of sides) {
    f.sub(0,0,0,-s*half).turn(24,[.92,1.44],[.773,1.44,EDGE],[.69,1.44,cyan,1.9],
      [.614,1.44,graphite],[.614,1.51,grey]);
  }
  loop(6,a=>{
    const rib=f.yaw(a);
    rib.box(0,0,1.48,.14,1.3,.085,EDGE);
    rib.sub(0,0,1.415,0,pi).mark(0,0,0,.046,.83,ice,1.35);
  });
  f.up().turn(24,[-.032,1.54],[.032,1.54,steel],[.032,1.435,ice,1.25],
    [-.032,1.435,cyan,1.65],[-.032,1.54,ice,1.25]);
}

// The engine of a station that flies: a mount, a bell with ribs, a hot throat. It hangs under a room and burns down.
export function drive(k) {
  const f=frame(k);
  f.box(0,.02,0,3.5,.22,3.5,dark);
  f.box(0,-.13,0,2.9,.12,2.9,steel);
  for (const x of sides) for (const z of sides) {
    f.rod([x*1.35,-.1,z*1.35],[x*.62,-.92,z*.62],.075,grey,8,0,true);
    f.box(x*1.5,-.13,z*1.5,.3,.2,.3,TEAM);
  }
  const bell=f.up();
  bell.turn(40,[-.18,.62],[-.42,.68,graphite],[-.5,.5,orange],[-.8,.52,steel],[-1.05,.72,steel],
    [-1.4,.98,grey],[-1.85,1.2,grey],[-1.93,1.24,graphite],[-1.93,1.12,black],[-1.4,.88,dark],[-.9,.42,copper],[-.82,0,warm,1.1]);
  for (const y of [1.12,1.42,1.7]) bell.turn(40,[-y-.035,.6],[-y-.035,.86+(y-1.12)*.62,dark],[-y+.035,.85+(y-1.12)*.6,copper],[-y+.035,.6,dark]);
}

export function strut(k) {
  const f=frame(k);
  loop(4,a=>{
    const side=f.roll(a);
    side.box(.352,.352,0,.097,.097,3.04,steel);
    for (let i=0;i<4;i++) {
      const x=i%2?.35:-.35;
      side.rod([x,.351,i*.69-1.38],[-x,.351,i*.69-.69],.048,i%2?grey:white,4,0,true);
    }
    side.rod([.18,.18,-1.52],[.18,.18,1.52],.041,a?black:orange,5,0,true);
  });
  f.turn(10,[-1.52,.144],[-.22,.144,graphite],[-.16,.19,grey],[.16,.19,TEAM],
    [.22,.144,grey],[1.52,.144,graphite]);
  for (const s of sides) {
    f.box(0,0,s*1.43,.91,.91,.18,dark);
    f.box(0,0,s*1.393,.95,.95,.066,TEAM);
  }
}

export function post(k) {
  const f=frame(k);
  for (const x of sides) for (const z of sides) {
    const leg=f.sub(3*x,0,3*z);
    leg.up().turn(8,[-.92,.337],[-.73,.337,grey],[-.62,.206,dark],[-.39,.206,TEAM],
      [.62,.206,steel],[.74,.337,graphite],[.92,.337,white]);
    for (const s of sides) {
      leg.rod([0,.18*s,0],[-x*.65,.855*s,0],.083,grey,5,0,true);
      leg.rod([0,.18*s,0],[0,.855*s,-z*.65],.083,steel,5,0,true);
    }
  }
}

// A wall is tiled in horizontal courses following the actual polygon of
// the bore. At the threshold the jambs and mouldings end on the floor.
function bulkhead(k,door,out) {
  const root=frame(k), cy=door?-.68:.15, f=root.sub(0,cy,0);
  const w=out?3.48:3.43, h=out?2.29:2.1, back=out?-.12:-.1;
  const r=door?(out?1.85:1.72):1.5, flat=door&&!out;
  const angles = radius => {
    const a=flat?-Math.asin(1.42/radius):-half;
    return [a,pi-a];
  };
  const n=(flat?26:32)*3;
  const [start,end]=angles(r), low=-h-cy, high=h-cy;
  const rows=[[w,low]];
  for (let i=0;i<=n/2;i++) {
    const a=start+(end-start)*i/n;
    rows.push([r*cos(a),r*sin(a)]);
  }
  // Continue the outer door flange below the bottom edge of the hull.
  if (rows[1][1]<low-1e-6) {
    while (rows[2][1]<low) rows.splice(1,1);
    const [[x,y],[u,v]]=rows.slice(1,3);
    rows[1]=[x+(u-x)*(low-y)/(v-y),low];
    rows.shift();
  } else if (flat) rows.shift();
  else rows[0][0]=0;
  rows.push([0,high]);
  for (const s of sides) {
    for (let i=1;i<rows.length;i++) {
      const [x,y]=rows[i-1], [u,v]=rows[i];
      const l=s<0?-w:x, b=s<0?-x:w, t=s<0?-w:u, d=s<0?-u:w;
      f.quad([l,y,0],[b,y,0],[d,v,0],[t,v,0],out?white:FIELD);
      f.quad([t,v,back],[d,v,back],[b,y,back],[l,y,back],out?graphite:dark);
    }
    root.box(s*(w-.036),0,back/2,.072,h*2,-back-.012,out?grey:EDGE);
    const x=s*(out?2.765:2.68), pw=out?1.25:1.36;
    root.box(x,out?0:.32,.015,pw,out?4.39:2.83,.08,out?steel:FIELD);
    root.box(x,-1.49,.018,pw,out?.29:.625,.124,out?TEAM:STRIP);
    root.mark(x,out?-1.17:-1.038,.082,pw,.048,out?graphite:EDGE);
    if (out) {
      for (let i=0;i<6;i++) root.mark(x,1.72-i*.126,.08,.73,.067,dark);
      for (const y of [-1.96,1.96]) for (const j of sides) root.mark(x+j*.48,y,.08,.083,.083,graphite);
    } else {
      root.box(s*2.52,-2,.044,1.81,.193,.127,EDGE);
      root.mark(s*3.23,.38,.081,.046,2.28,EDGE);
    }
  }
  const face=out?(door ? .094 : .274):.194;
  f.loft(n/3,angles,[.001,r+.305],[face-.074,r+.305,out?graphite:EDGE],
    [face,r+.24,out?steel:grey],[face,r+.111,out?white:EDGE],
    [face-.036,r+.059,dark],[face-.036,r,out?steel:EDGE],[back,r,graphite]);
  if (!out) {
    root.box(0,2.006,.047,6.76,.11,.142,warm,.95);
    f.arc(14,.22,pi-.22,[face-.009,r+.057],[face-.009,r+.012,warm,1.35]);
    if (door) {
      const lock=root.sub(2.34,-.65,.112);
      lock.box(0,0,0,.325,.532,.136,dark);
      lock.mark(0,.067,.092,.218,.204,black);
      lock.mark(0,.07,.115,.118,.074,cyan,1.6);
      for (let i=-1;i<=1;i++) lock.mark(i*.064,-.127,.093,.037,.036,i?grey:orange);
      for (const s of sides) for (let i=0;i<4;i++)
        root.mark(s*(2.18+.115*i),-1.49,.104,.065,.22,orange,0,-s*.43);
    } else {
      root.box(0,-1.95,.054,3.25,.25,.157,STRIP);
      const sill=root.sub(0,-1.675,.137);
      const section=[[-.164,-.094],[.164,-.094],[.205,-.05],[.205,.05],
        [.164,.094],[-.164,.094],[-.205,.05],[-.205,-.05]];
      const edge=(x,i)=>[x,section[i][1],section[i][0]];
      for (let i=0;i<8;i++) {
        const j=(i+1)%8;
        sill.quad(edge(-1.145,i),edge(1.145,i),edge(1.145,j),edge(-1.145,j),0x536274);
      }
      for (const s of sides) for (let i=1;i<=6;i++) {
        const v=[edge(s*1.145,0),edge(s*1.145,i),edge(s*1.145,i+1)];
        sill.faces((s>0?v.reverse():v).flat(),graphite);
      }
    }
  }
  loop(out || door ? 12 : 10,a=>{
    if (door && sin(a)*(r+.18)<low+.07) return;
    const lug=f.roll(a).sub(r+.177,0,face);
    lug.turn(6,[.001,.052],[.026,.041,dark],[.026,0,grey]);
  });
}

export function wallDoor(k) { bulkhead(k,true,false); }
export function wallRound(k) { bulkhead(k,false,false); }
export function skinDoor(k) { bulkhead(k,true,true); }
export function skinRound(k) { bulkhead(k,false,true); }

// Rectangular sections follow the meridians. The ribs fan out only after
// clearing the four sockets so the lower bays can take either glass or doors.
function meridian(f,index) {
  let prev;
  function step(a,t,y) {
    const point=(w,h)=>{
      const r=3.45*cos(t)+h*cos(t);
      return [r*sin(a)+w*cos(a), y+h*sin(t), r*cos(a)-w*sin(a)];
    };
    const next=[point(-.052,-.066),point(-.052,.066),point(.052,.066),point(.052,-.066)];
    if (prev) for (let j=0;j<4;j++) {
      const l=(j+1)%4;
      f.quad(prev[j],prev[l],next[l],next[j],[grey,white,steel,graphite][j]);
    }
    prev=next;
  }
  const a=pi/4+index*.128;
  step(a,0,-1.55);
  step(a,0,.9);
  for (let i=1;i<=7;i++) {
    const t=i*.204, spread=Math.max(0,(i-1)/6);
    step(a+index*(pi/6-.128)*spread,t,.9+2.4*sin(t));
  }
}

export function domeOut(k) {
  const f=frame(k), drum=f.up();
  drum.turn(40,[-2.3,0],[-2.3,3.25,graphite],[-2.19,3.45,steel],[-2.12,3.45,dark]);
  loop(4,a=>{
    const bay=f.yaw(a);
    bay.up().arc(4,.659,half-.659,[-2.12,3.45],[-1.93,3.45,white],
      [-1.81,3.45,TEAM],[-1.61,3.45,steel],[-1.55,3.37,grey],
      [-1.55,3.24,graphite],[-2.12,3.24,dark]);
    for (let i=-1;i<=1;i++) meridian(bay,i);
  });
  for (const [y,r] of [[1.45,3.36],[2.74,2.214]]) {
    drum.turn(36,[y-.07,r-.094],[y-.07,r+.109,dark],[y+.062,r+.109,white],
      [y+.062,r-.094,grey],[y-.07,r-.094,graphite]);
  }
  drum.turn(20,[3.137,0],[3.137,.63,dark],[3.25,.69,steel],[3.34,.5,white],
    [3.34,.185,TEAM],[3.45,.146,graphite],[3.56,.126,orange,2],[3.59,0,warm,1.6]);
}

export function domeIn(k) {
  const f=frame(k), deck=f.up(0,-2.1,0);
  deck.turn(48,[0,3.4],[0,2.99,BOARD],[0,2.95,warm,.82],[0,2.192,BOARD],
    [0,2.172,ice,.32],[0,1.136,BOARD],[0,1.118,ice,.29],[0,0,BOARD]);
  loop(4,a=>{
    const bay=f.yaw(a+pi/4);
    bay.up().arc(5,-half-.052,-half+.052,[-2.09,3.36],[-1.37,3.36,EDGE],
      [-1.37,3.21,grey],[-1.66,3.18,STRIP],[-1.66,2.956,FIELD],
      [-1.71,2.915,EDGE],[-1.78,2.915,warm,1.1],[-2.09,2.915,graphite]);
    for (const s of sides) bay.box(s*.16,-1.786,3.15,.054,.609,.39,EDGE);
    const panel=bay.sub(0,-1.494,3.144,.105,pi);
    panel.mark(0,0,0,.269,.18,black);
    for (let i=0;i<3;i++) panel.mark(-.037*i,.052-i*.048,.023,.196-i*.073,.017,ice,.73);
  });
  loop(48,(a,i)=>deck.roll(a).mark(2.313,0,.023,i%3?.075:.16,.025,ice,.35));
  // An irregular chain of stars in each quadrant of the planisphere.
  loop(4,(a,i)=>{
    const map=deck.roll(a+.19*i);
    let last;
    for (const [j,r] of [1.73,1.28,1.5,.9,.51,.73,1.58,1.86].entries()) {
      const t=j*.157+i*.052, d=r+.121*sin(4*j+i);
      const x=d*cos(t), y=d*sin(t);
      map.mark(x,y,.052,j%3?.048:.083,j%3?.048:.083,j%3?ice:warm,.92,pi/4);
      if (last) {
        const [u,v]=last, len=Math.hypot(x-u,y-v);
        map.mark((x+u)/2,(y+v)/2,.026,len-.038,.015,ice,.38,Math.atan2(y-v,x-u));
      }
      last=[x,y];
    }
  });
}

export function domePortal(k) {
  const f=frame(k).sub(0,-.68,0);
  f.turn(32,[2.95,1.72],[2.95,1.894,steel],[3.03,1.944,dark],[3.38,1.944,white],
    [3.45,1.944,TEAM,1],[3.6,1.944,graphite],[3.6,1.72,grey],
    [3.129,1.72,graphite],[3.069,1.72,warm,1],[2.95,1.72,grey]);

}

// Six faces of a cube projected onto a sphere. Matching samples on the
// square borders let adjacent collars share a shell even at the diagonals.
function hub(k,inside) {
  const f=frame(k).sub(0,-.68,0), radius=inside?2.46:2.5;
  function socket(face,vertical,top) {
    const r=vertical?1.42:1.72, z=sqrt(radius*radius-r*r);
    const end=vertical?2.4:2.1, outer=vertical?1.59:1.94;
    function edge(a) {
      const d=1/Math.max(Math.abs(cos(a)),Math.abs(sin(a)));
      const h=radius/sqrt(1+d*d);
      return polar(a,h*d,h);
    }
    loop(96,(a,j)=>{
      const i=Math.floor(j/3), b=a+tau/96, mid=(a+b)/2;
      if ((top || (!vertical && sin(mid)>0)) && i%8>0 && i%8<7) return;
      const p=polar(a,r,z), q=polar(b,r,z), u=edge(a), v=edge(b);
      const c=inside?(i%8<2?EDGE:FIELD):(i%8<2?steel:porcelain);
      if (inside) face.quad(p,q,v,u,c);
      else face.quad(u,v,q,p,c);
    });
    if (inside) {
      face.turn(32,[end,r],[end-.085,r,EDGE],[end-.136,r,vertical?cyan:warm,1.1],
        [z,r,graphite]);
      if (vertical&&!top) face.turn(32,[z,r],[1.42,r,STRIP]);
    } else {
      face.turn(32,[z,r],[end-.114,outer,graphite],[end-.025,outer,vertical?TEAM:steel],
        [end-.025,r,dark]);
    }
  }
  loop(4,a=>socket(f.yaw(a),false,false));
  for (const s of sides) socket(f.sub(0,0,0,-s*half),true,s>0);
  if (!inside) return;
  // An annular crossing deck with four tongues reaching into the arms.
  const floor=f.up(0,-1.42,0);
  loop(4,a=>{
    const d=floor.roll(a);
    const rim=i=>polar(i*pi/16,1.48,0);
    for (let i=-2;i<2;i++) d.quad([2.1,i*.485,0],[2.1,(i+1)*.485,0],rim(i+1),rim(i),BOARD);
    const shoulder=i=>polar(.504+i*(half-1.008)/4,2.025,0);
    d.faces([2.1,.97,0,...shoulder(0),...rim(2)],BOARD);
    for (let i=0;i<4;i++) d.quad(shoulder(i),shoulder(i+1),rim(i+3),rim(i+2),BOARD);
    d.faces([...shoulder(4),.97,2.1,0,...rim(6)],BOARD);
  });
  floor.turn(32,[0,1.48],[0,1.42,cyan,1.1]);
}

export function hubOut(k) { hub(k,false); }
export function hubIn(k) { hub(k,true); }

export function hubCap(k) {
  const f=frame(k).sub(0,-.68,0);
  f.turn(32,[2.105,1.49],[2.105,1.75,grey],[2.3,1.75,white],
    [2.36,1.672,steel],[2.36,1.49,graphite],[2.25,1.49,TEAM],[2.105,1.49,dark]);
  for (const s of sides) f.box(0,0,2.245,.085,3.07,.1+s*.024,steel,0,0,0,s*pi/4);
  f.turn(8,[2.149,0],[2.149,.159,dark],[2.33,.159,grey],[2.33,0,ice,1]);
}

export function hubLid(k) {
  const f=frame(k).up();
  f.turn(32,[1.596,0],[1.596,1.09,porcelain],[1.596,1.143,warm,.95],
    [1.596,1.45,graphite],[1.781,1.45,steel],[1.781,1.274,TEAM],
    [1.846,1.18,dark],[1.846,0,white]);
  loop(8,a=>f.roll(a).mark(.926,0,1.871,.32,.073,grey));
}

// Paired coolant manifolds feed a toroidal containment vessel. A faceted
// cross section keeps the large ring cheap and leaves room for the coils.
export function reactorOut(k) {
  const f=frame(k);
  f.up().turn(32,[2.29,1.974],[2.29,2.927,dark],[2.54,3.104,grey],
    [2.71,3.104,graphite],[2.885,3.218,steel],[3.18,3.218,cyan,1.96],
    [3.445,3.071,graphite],[3.614,2.789,white],[3.614,2.466,arcBlue,2.15],
    [3.487,2.154,steel],[3.229,1.969,graphite],[2.876,1.969,ice,1.65],
    [2.29,1.974,dark]);
  loop(16,(a,i)=>{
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

export function reactorIn(k) {
  const f=frame(k);
  for (const [x,z] of [[1,-1],[1,1],[-1,1]]) {
    const cell=f.sub(2.415*x,0,2.415*z,0,Math.atan2(-x,-z));
    const vessel=cell.up();
    vessel.turn(12,[-2.095,.774],[-1.75,.774,graphite],[-1.61,.664,steel],
      [-1.48,.664,orange],[-1.33,.515,dark],[-1.244,.438,ice,1.7],
      [1.244,.438,cyan,2.3],[1.347,.535,ice,1.9],[1.542,.691,graphite],
      [1.664,.691,orange],[1.838,.771,steel],[2.091,.771,dark]);
    loop(6,a=>{
      const rib=cell.yaw(a);
      rib.box(0,.016,.562,.082,3.084,.092,grey);
      rib.box(0,0,.602,.119,.413,.136,graphite);
    });
    for (const s of sides) {
      cell.rod([s*.709,-2.095,-.257],[s*.709,1.829,-.257],.087,copper);
      cell.rod([s*.709,1.784,-.257],[s*.46,1.883,-.257],.091,steel,5,0,true);
      vessel.turn(12,[s*.922-.057,.42],[s*.922-.057,.627,grey],
        [s*.922+.057,.627,graphite],[s*.922+.057,.42,steel]);
    }
    const meter=cell.sub(0,-.667,.681);
    meter.box(0,0,0,.623,.435,.194,dark);
    meter.sub(-.119,0,0).turn(12,[.089,.156],[.145,.144,steel],[.145,0,warm,.72]);
    meter.mark(-.098,.041,.171,.021,.153,black,0,-.48);
    for (let i=0;i<5;i++) meter.mark(.154,i*.054-.108,.121,.155-i*.013,.029,i>3?orange:ice,1.2);
  }
}

export function solarHub(k) {
  const f=frame(k);
  f.turn(12,[-1.33,0],[-1.33,.551,graphite],[-1.054,.816,steel],[-.642,.816,white],
    [-.561,.816,TEAM],[.736,.816,dark],[1.115,.816,white],[1.334,.56,grey],[1.334,0,dark]);
  loop(4,(a,i)=>{
    const boom=f.yaw(a);
    boom.turn(6,[.51,.263],[2.951,.263,steel],[3.031,.361,graphite],
      [3.23,.361,TEAM],[3.5,.361,grey],[3.5,0,dark]);
    for (const s of sides) boom.rod([s*.38,.465,.52],[s*.134,0,2.39],.071,dark,5,0,true);
    if (i%2) boom.turn(10,[.71,.535],[1.162,.535,white],[1.276,.472,TEAM],[1.276,.261,graphite]);
  });
  f.up().turn(8,[.67,.33],[1.301,.182,grey],[1.372,.326,dark],[1.492,.326,steel],[1.566,0,ice,1.5]);
}

export function solarWing(k) {
  const f=frame(k), face=f.up();
  f.box(2.46,-.017,0,4.48,.087,8.6,steel);
  f.box(2.36,-.108,0,4.62,.155,.235,graphite);
  f.turn(8,[-.528,.121],[.528,.121,dark],[.528,0,TEAM]);
  for (const s of sides) {
    f.box(2.435,-.084,s*3.147,4.424,.108,.107,dark);
    f.rod([.24,-.112,0],[3.93,-.117,s*3.146],.06,grey,4,0,true);
    f.box(.153,0,s*.339,.298,.301,.188,TEAM);
  }
  // Narrow streets of the silver substrate separate four strings of cells.
  for (let i=0;i<4;i++) for (let j=0;j<8;j++) {
    const x=.84+i*1.08, y=(j-3.5)*1.046;
    face.mark(x,y,.05,1.047,1.014,[0x153977,0x1b4688,0x235098][(i+j*j)%3]);
    for (let l=-1.5;l<=1.5;l++) face.mark(x+l*.235,y,.073,.011,.985,0x91acce);
  }
  for (const x of [.277,4.648]) f.box(x,.042,0,.084,.085,8.552,graphite);
  for (const z of [-2.092,0,2.092]) f.box(2.46,.044,z,4.289,.078,.052,grey);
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

// The controls of the station: a desk one stands at, screens round it, a throttle, a stick and a ball that shows the way
// of flight. The pilot stands at +z.
export function helm(k) {
  const lit=0x6fe6ff, warm=0xffb45e, V3=(x,y,z)=>new Vector3(x,y,z);
  k.cyl(at(0,.05,-.05),.46,.42,.1,graphite,0,40); k.cyl(at(0,.115,-.05),.43,.43,.03,orange,0,40);
  k.cyl(at(0,.45,-.08),.2,.15,.66,white,0,32); for(const y of [.26,.45,.64]) k.torus(at(0,y,-.08,Math.PI/2),.19-(y-.26)*.09,.012,black);
  for(const s of [-1,1]) k.pipe([V3(s*.16,.12,-.2),V3(s*.24,.45,-.24),V3(s*.2,.8,-.2)],.026,orange,0,12);
  k.soft(at(0,.86,.02,.3),1.06,.12,.52,white,.05); k.soft(at(0,.915,.04,.3),.94,.03,.42,black,.012);
  k.soft(at(0,.83,.275,.3),1.1,.05,.05,graphite,.02);
  for(const s of [-1,0,1]) { const m=at(s*.62,1.2,-.24+Math.abs(s)*.17,-.16,-s*.62); k.soft(m,.62,.42,.05,graphite,.03); k.soft(m.clone().multiply(at(0,0,.024)),.56,.36,.02,black,.012); const q=(x,y,w,h,c,g)=>k.box(m.clone().multiply(at(x,y,.036)),w,h,.004,c,g);
    if(!s) { k.torus(m.clone().multiply(at(0,0,.037)),.13,.0035,lit,1.6); k.torus(m.clone().multiply(at(0,0,.037)),.075,.0025,lit,1.1); q(0,0,.3,.003,lit,1); q(0,0,.003,.3,lit,1); q(.05,.045,.02,.02,warm,2); }
    else { for(let i=0;i<6;i++) q(-.2+i*.08,-.13+(.05+.1*Math.abs(Math.sin(i*2.1+s)))/2,.05,.05+.1*Math.abs(Math.sin(i*2.1+s)),i===3?warm:lit,1.1); for(let i=0;i<4;i++) q(-.09-(i%2)*.03,.135-i*.034,.3-(i%2)*.06,.01,lit,.7); }
    k.pipe([V3(s*.5,.86,-.16+Math.abs(s)*.1),V3(s*.58,1,-.27+Math.abs(s)*.15)],.03,steel,0,12); }
  k.cyl(at(.36,.96,.05,.3),.055,.06,.05,graphite,0,28); k.cyl(at(.36,1.04,.03,.12),.018,.016,.14,steel,0,16); k.soft(at(.36,1.13,.02,.12),.05,.09,.055,black,.02); k.ball(at(.36,1.18,.02),.013,orange,1.4);
  k.box(at(-.36,.94,.05,.3),.1,.03,.22,graphite); k.box(at(-.36,.958,.05,.3),.014,.006,.19,warm,1.3); k.cyl(at(-.36,1,.01,-.25),.012,.012,.1,steel,0,14); k.soft(at(-.36,1.055,0,-.25),.11,.035,.045,orange,.015);
  k.cyl(at(0,.945,.03,.3),.09,.1,.03,steel,0,40); k.torus(at(0,.965,.03,1.87),.088,.006,lit,2); for(const r of [[0,0],[1.57,0],[1.57,1.57]]) k.torus(at(0,1.075,.0,r[0],r[1]),.075,.0022,lit,1.6); k.ball(at(0,1.075,0),.018,warm,2);
  for(let i=0;i<5;i++) k.box(at(-.16+i*.08,.915,.16,.3),.045,.02,.03,i===1?orange:steel,i===1?1.2:.15);
}
// The switch of the plates in the floors, on the wall: a lever that points up or down.
function plates(k,on) {
  const c=on?0x7dffd0:0xff9b55; k.soft(at(0,0,.02),.34,.52,.05,graphite,.04); k.soft(at(0,.02,.048),.28,.42,.02,black,.02); k.box(at(0,.21,.062),.2,.022,.006,c,2);
  for(const s of [-1,1]) { k.box(at(s*.055,.01,.062),.018,.25,.02,steel); k.cyl(at(s*.13,.22,.05,Math.PI/2),.011,.011,.02,steel,0,6); k.cyl(at(s*.13,-.22,.05,Math.PI/2),.011,.011,.02,steel,0,6); }
  const a=on?.75:-.75; k.pipe([new Vector3(0,.01,.06),new Vector3(0,.01-Math.sin(a)*.13,.06+Math.cos(a)*.13)],.014,steel,0,14); k.soft(at(0,.01-Math.sin(a)*.15,.06+Math.cos(a)*.15),.15,.04,.04,orange,.018);
  for(let i=0;i<3;i++) { const y=-.135-i*.028+(on?0:.0); k.box(at(-.022,y,.062,0,0,-.6),.055,.009,.005,c,on?1.7:.35); k.box(at(.022,y,.062,0,0,.6),.055,.009,.005,c,on?1.7:.35); }
}
export function gravOn(k) { plates(k,true); }
export function gravOff(k) { plates(k,false); }
