// Inner pressure liner. A cassette is drawn once, with its bed in XY and
// positive Z towards the cabin. Only the mounting frames depend on the room.
import { Color, Matrix4, Shape, ExtrudeGeometry } from 'three';
import { ROOM, VOLS, WINDOWS, HUBS, HATCHES, ringOf, polar, volDist, winDist } from './plan.js';
import { of, METAL, SATIN, RUBBER, POWDER, PAINT } from './surface.js';
import { B, C, T, M, I, V, H, TAU, signs } from './rooms/instruments.js';

export const REPLACES = { lamps: true, bulkheads: true, collars: true };
const lamp = 0xffe2b8, signal = 0x9debd6, black = of(RUBBER,0x151d27), ink = of(SATIN,0x2a3644),
  gun = of(SATIN,0x495766), steel = of(METAL,0x899aa7), bright = of(METAL,0xc0cbd2),
  pearl = of(POWDER,0xd7dcd9), ash = of(POWDER,0xaab5bc), tile = of(SATIN,0x737f8b),
  ochre = of(PAINT,0xee9a32), red = of(PAINT,0xd44837), copper = of(METAL,0xbc7544),
  marine = of(SATIN,0x397d98), sage = of(POWDER,0x8db6a4), sand = of(POWDER,0xd8c9af),
  dusk = of(POWDER,0x596981);
const { sin, cos, tan, ceil, min, max, abs } = Math;
const frame = (p,x,y,z) => new Matrix4().makeBasis(x,y,z).setPosition(p);
const colour = new Color(), normal = V(), edge = V();
function face(k,f,c,a,b,d,e,glow=0) {
  const p = [a,b,d,e].filter(Boolean).map(q=>V(...q).applyMatrix4(f));
  normal.crossVectors(normal.subVectors(p[1],p[0]),edge.subVectors(p[2],p[0])).normalize();
  colour.set(c);
  for (const i of e ? [0,1,2,0,2,3] : [0,1,2]) k.bin.corner(p[i],normal,colour,glow,0,0,0);
}
function mark(k,f,x,y,z,w,h,c,glow=0,slant=0) {
  const a=w/2,b=h/2;
  face(k,f,c,[x-a-slant,y-b,z],[x+a-slant,y-b,z],[x+a+slant,y+b,z],[x-a+slant,y+b,z],glow);
}
// Folded sheet with clipped corners and a returned lip. No hidden back.
function lid(k,f,x,y,w,h,back,z,c,r=.05) {
  r=min(r,w*.435,h*.435);
  const t=min(r*.48,(z-back)*.55), a=w/2,b=h/2;
  const loop=(q,Z)=>[[a-q,b-r],[a-r,b-q],[r-a,b-q],[q-a,b-r],
    [q-a,r-b],[r-a,q-b],[a-r,q-b],[a-q,r-b]].map(([u,v])=>[x+u,y+v,Z]);
  const A=loop(0,back), D=loop(0,z-t), E=loop(t,z);
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    face(k,f,c,A[i],A[j],D[j],D[i]);
    face(k,f,c,D[i],D[j],E[j],E[i]);
    if(i && j)face(k,f,c,E[0],E[i],E[j]);
  }
}
function screw(k,f,x,y,z,r=.021) {
  const g=M(f,x,y,z,0,H);
  C(k,g,0,0,0,r,.014,ink,0,12);
  C(k,g,0,.009,0,r*.64,.012,bright,0,6);
}
function label(k,f,x,y,z,c) {
  B(k,f,x,y,z,.265,.088,.016,ink);
  mark(k,f,x-.086,y,z+.016,.055,.055,c);
  for(let i=0;i<3;i++)mark(k,f,x+.028-i*.01,y+.021-i*.021,z+.016,.148-i*.02,.009,pearl);
}
function grille(k,f,x,y,z,w,h,n) {
  lid(k,f,x,y,w,h,z-.009,z+.012,black,.026);
  for(let i=0;i<n;i++)B(k,M(f,x,y+((i+.5)/n-.5)*(h-.045),z+.024,0,.51),0,0,0,w-.06,(h-.045)/n*.72,.013,steel);
}
function light(k,f,x,y,w,h) {
  const g=M(f,x,y);
  lid(k,g,0,0,w+.172,h+.16,.018,.099,ink,.063);
  lid(k,g,0,0,w+.091,h+.086,.085,.112,bright,.04);
  mark(k,g,0,0,.12,w,h,lamp,1.15);
  for(let j=-5;j<=5;j++) B(k,g,j*w/12,0,.123,.012,h+.029,.012,pearl);
  for(const s of signs){
    B(k,g,0,s*(h/2+.033),.116,w-.04,.019,.027,steel);
    for(const t of signs)screw(k,g,s*(w/2+.057),t*h*.31,.099,.014);
  }
}
function handhold(k,f,y,c) {
  const g=M(f,0,y,.09,0,0,H);
  C(k,g,0,0,0,.022,1.46,c,0,16);
  for(const s of signs){
    lid(k,f,s*.72,y,.13,.18,.016,.093,gun,.034);
    C(k,g,0,s*.65,0,.032,.066,bright);
    screw(k,f,s*.72,y+.049,.093,.017);
  }
}
function trim(k,f,h,c) {
  for(const s of signs){
    const x=s*.935;
    lid(k,f,x,0,.117,h-.024,.015,.076,c,.037);
    mark(k,f,x,0,.083,.05,h-.19,gun);
    for(let i=-4;i<=4;i++)mark(k,f,x,i*(h-.43)/9,.09,.028,.05,black);
    for(const t of signs)screw(k,f,x,t*(h/2-.138),.084);
  }
}
function panel(k,c=pearl,band=marine,grab=false) {
  mark(k,I,0,0,.015,2,2,ink);
  lid(k,I,0,.195,1.722,1.56,.014,.052,c,.087);
  lid(k,I,0,-.79,1.722,.36,.014,.06,ash);
  trim(k,I,2,ash);
  for(const s of signs){
    for(const t of signs)screw(k,I,s*.773,.195+t*.69,.052);
    mark(k,I,s*.754,-.79,.068,.095,.044,gun);
  }
  for(const s of signs)screw(k,I,s*.756,-.79,.069,.014);
  mark(k,I,0,.637,.059,1.647,.072,band);
  label(k,I,-.565,.476,.052,band);
  if(grab)handhold(k,I,-.394,band===gun?ochre:bright);
  else grille(k,I,.4,-.79,.06,.577,.23,5);
}
function service(k,type) {
  mark(k,I,0,0,.015,2,2,gun);
  lid(k,I,0,.52,1.74,.918,.014,.055,pearl,.085);
  label(k,I,-.58,.737,.055,type==='fire'?red:marine);
  trim(k,I,2,steel);
  lid(k,I,0,-.465,1.74,.978,.014,.03,black);
  const g=M(I,0,-.47);
  if(type==='water'){
    for(const [j,c] of [marine,copper,steel,ochre].entries()){
      const y=.32-.208*j,r=j===3 ? .021:.036, m=M(g,0,y,.069,0,0,H);
      C(k,m,0,0,0,r,1.72,c);
      for(const s of signs){
        C(k,m,0,s*.68,0,r+.01,.114,gun);
        for(const t of signs)C(k,m,0,s*.68+t*.04,0,r+.016,.018,bright);
      }
    }
    for(const s of signs){
      const f=M(g,s*.335,s*.104+.008,.119);
      C(k,M(f,0,0,-.031,0,H),0,0,0,.071,.066,steel);
      T(k,f,.117,.013,s<0?red:marine);
      for(let j=0;j<5;j++)B(k,M(f,0,0,0,0,0,j*TAU/5),0,.068,0,.018,.087,.014,bright);
      screw(k,f,0,0,.001,.03);
    }
  } else if(type==='loom'){
    const colours=[marine,ochre,steel,red,sage,bright];
    for(let j=0;j<6;j++){
      const c=colours[j], x=(j-2.5)*.212;
      B(k,g,x,.246,.05,.193,.294,.07,gun);
      for(let i=-1;i<=1;i++)mark(k,g,x+i*.048,.311,.093,.033,.042,black);
      B(k,g,x,.179,.088,.09,.072,.054,c);
      k.pipe([[x,.18,.1],[x,.012,.116],[x*.8,-.091,.102],[.77,-.13-.048*j,.068]].map(([u,v,z])=>V(u,v-.47,z)),.014,c,0,10);
      C(k,M(g,0,-.13-.048*j,.068,0,0,H),0,0,0,.016,1.69,c);
    }
    for(const s of signs)B(k,g,.68*s,-.25,.093,.047,.374,.043,ash);
  } else if(type==='air'){
    grille(k,g,0,0,.034,1.635,.82,14);
    for(let j=-2;j<=2;j++)B(k,g,j*.301,0,.091,.022,.842,.034,gun);
    grille(k,I,0,.384,.055,1.46,.354,7);
  } else {
    for(const s of signs){
      const f=M(g,s*.423);
      lid(k,f,0,0,.816,.911,.027,.077,type==='fire'?red:ash);
      label(k,f,0,.279,.077,ochre);
      for(const t of signs) C(k,f,s*.38,t*.269,.082,.021,.172,bright);
      lid(k,f,-s*.286,-.042,.125,.253,.068,.091,ink,.027);
      screw(k,f,-s*.286,.029,.092,.032);
      B(k,f,-s*.286,-.062,.108,.038,.151,.031,ochre);
      if(type==='fire')for(const a of [0,H])mark(k,M(f,0,-.045,0,0,0,a),0,0,a ? .093:.085,.31,.095,pearl);
      else grille(k,f,0,-.225,.077,.341,.158,4);
    }
  }
  for(const s of signs)for(const t of signs)screw(k,I,s*.777,.52+t*.353,.055);
}

// Taper the ends of deck and roof tiles to radial joints. dy is the change
// in ship radius for a metre along the tile's local Y.
function taper(k,start,R,dy) {
  const p=k.bin.p.a,n=k.bin.n.a;
  for(let i=start;i<k.bin.p.length;i+=3){
    const slope=dy/R, scale=1+slope*p[i+1];
    n[i]/=scale; n[i+1]-=p[i]*slope*n[i];
    normal.fromArray(n,i).normalize().toArray(n,i);
    p[i]*=scale;
  }
}
// Countersunk tie-down sockets and a non-slip tread, contained in the
// last seven millimetres of the deck. Use facets for the recessed dishes.
function socket(k,f,x,y,z){
  const n=20, point=(j,r,h)=>[x+sin(j*TAU/n)*r,y+cos(j*TAU/n)*r,z+h];
  for(let i=0;i<n;i++){
    const a=point(i,.045,.007), b=point(i+1,.045,.007), c=point(i,.027,.006), d=point(i+1,.027,.006);
    face(k,f,i<10?steel:bright,a,c,d,b);
    face(k,f,black,c,[x,y,z+.006],d);
  }
}
function deck(k,w,R=0){
  const start=k.bin.p.length;
  mark(k,I,0,0,.015,2,w*2,ink);
  for(const s of signs){
    const h=w-.39;
    lid(k,I,0,s*h/2,1.977,h-.022,.011,.022,tile);
    const y=s*(w-.191);
    lid(k,I,0,y,1.974,.344,.012,.022,gun);
    for(let i=-9;i<=9;i++){
      const x=i*.094;
      mark(k,I,x,y+s*.066,.029,.049,.112,black,0,.011);
      if(i%3)mark(k,I,x,s*(h-.103),.029,.064,.027,ash);
    }
    mark(k,I,0,s*(w-.335),.029,1.841,.018,ochre);
    for(const t of signs){
      mark(k,I,t*.656,y-s*.074,.029,.294,.048,lamp,.63);
      for(const a of [.112,h-.218])socket(k,I,t*.857,s*a,.022);
      for(let j=0;j<7;j++){
        const x=(j-3)*.204;
        mark(k,I,x+t*.033,s*(h*.5+t*.042),.029,.026,.067,gun,0,.017*s);
      }
      socket(k,I,t*.869,y-s*.072,.022);
    }
  }
  if(R)taper(k,start,R,-1);
  else for(const s of signs){
    // Leave the upper half of the bevel for the existing hand rails.
    const f=M(I,0,s*(w+.113),.102,0,s*Math.PI/4);
    lid(k,f,0,0,1.976,.261,.015,.045,steel);
    for(let i=-5;i<=5;i++)mark(k,f,i*.168,0,.052,.109,.029,ink);
  }
}
function shallow(k,c=ash){
  mark(k,I,0,0,.015,2,2,ink);
  for(const s of signs){
    lid(k,I,0,s*.498,1.961,.974,.012,.022,c,.078);
    for(const t of signs){
      for(const j of [.12,.875])socket(k,I,t*.874,j*s,.022);
      for(let j=0;j<4;j++)mark(k,I,t*(.56+.06*j),s*.81,.029,.026,.067,gun,0,.015*t);
    }
    for(let i=0;i<17;i++)mark(k,I,(i-8)*.081,s*.114,.029,.054,.021,gun);
  }
  for(const s of signs)for(const y of [.49,.728])socket(k,I,s*.879,y,.022);
  for(const s of signs)socket(k,I,s*.879,-.49,.022);
}
function roof(k,w,R=0){
  const start=k.bin.p.length;
  if(R)mark(k,I,0,0,.015,2,w*2,gun);
  for(const s of signs){
    const y=s*(R===26?1.54:R?w*.59:.711);
    lid(k,I,0,y,1.978,R===26 ? .884:R?w*.763:.746,.013,.046,ash);
    light(k,I,0,y,R?1.389:1.215,R===26 ? .319:R ? .374:.237);
    // Stiffening stringers either side of the overhead service tray.
    if(R){
      const cross=M(I,-.89,y);
      lid(k,cross,0,0,.114,.582,.038,.091,steel,.033);
      mark(k,cross,0,0,.098,.039,.364,ink);
      for(const t of signs)screw(k,cross,0,t*.221,.091,.014);
    }
    if(R===46){
      const m=M(I,0,s*.217,.074,0,0,H);
      C(k,m,0,0,0,.041,1.986,s>0?steel:copper);
      for(const t of signs)C(k,m,0,t*.752,0,.056,.079,gun);
    }
  }
  if(R===46){
    lid(k,I,0,0,1.97,.28,.012,.102,pearl);
    grille(k,I,0,0,.102,1.36,.184,4);
  }
  if(R)taper(k,start,R,1);
}
function slope(k){
  mark(k,I,0,0,.015,2,.8,ink);
  lid(k,I,0,0,1.962,.752,.013,.055,ash);
  grille(k,I,0,.138,.055,1.58,.274,6);
  for(const s of signs)for(const t of signs)screw(k,I,.884*s,t*.279,.055);
  for(const s of signs)screw(k,I,s*.84,-.082,.055);
  handhold(k,I,-.19,steel);
}

// A continuous pressure web behind the two retracted door leaves. Keep the
// lintel thin between 2.75 and 3.82 for the habitat signs and their ducts.
function door(k,w,h){
  const a=w-.012,b=h-.012;
  const outline=[[-a,.62],[.62-a,.012],[-1.152,.012],[-1.152,2.052],[-.752,2.452],
    [.752,2.452],[1.152,2.052],[1.152,.012],[a-.62,.012],[a,.62],[a,b-.62],
    [a-.62,b],[.62-a,b],[-a,b-.62]];
  const shape=new Shape();
  outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
  shape.closePath();
  k.put(new ExtrudeGeometry(shape,{depth:.082,bevelEnabled:false}).translate(0,0,-.041),I,gun);
  for(const side of signs){
    const f=M(I,0,0,0,side>0?0:Math.PI);
    let inner=0;
    for(const [d,z,c,depth] of [[.055,.221,black,.201],[.112,.201,bright,.175],[.19,.175,ink,.143],[.244,.143,steel,.033]]){
      const path=t=>[[-1.153-t,.026],[-1.153-t,2.052+t*.414],[-.752-t*.414,2.453+t],
        [.752+t*.414,2.453+t],[1.153+t,2.052+t*.414],[1.153+t,.026]];
      const A=path(inner),D=path(d);
      for(let j=0;j<5;j++){
        const u=A[j],v=A[j+1],p=D[j],q=D[j+1];
        face(k,f,c,[...u,z],[...v,z],[...q,z],[...p,z]);
        if(!inner)face(k,f,c,[...u,0],[...v,0],[...v,z],[...u,z]);
        face(k,f,c,[...p,depth],[...p,z],[...q,z],[...q,depth]);
      }
      inner=d;
    }
    for(const s of signs){
      const x=s*1.902;
      lid(k,f,x,1.396,.962,2.591,.034,.077,ash,.108);
      lid(k,f,s*1.45,1.387,.077,2.504,.038,.102,steel);
      lid(k,f,s*2.087,1.341,.54,1.849,.069,.109,pearl,.108);
      for(const t of signs){
        B(k,f,s*2.021,1.387+t*1.163,.11,.682,.072,.054,ink);
        for(let i=0;i<5;i++)mark(k,f,s*(1.768+i*.124),1.387+t*1.163,.146,.069,.061,ochre,0,s*.022);
        screw(k,f,s*2.087,1.341+t*.768,.109);
      }
      // Inspection slot, locking pin and the folded release lever.
      const latch=M(f,s*2.087,1.31,.109);
      lid(k,latch,0,0,.276,.739,-.008,.022,gun,.065);
      lid(k,latch,0,0,.207,.655,.015,.039,black,.056);
      C(k,M(latch,0,.194,.038,0,H),0,0,0,.073,.052,bright,0,24);
      B(k,M(latch,0,.194,.072,0,0,s*.14),0,-.183,0,.066,.401,.052,steel);
      lid(k,latch,s*.041,-.189,.085,.141,.04,.109,ochre,.024);
      label(k,f,s*2.087,1.864,.109,ochre);
      if(w<3){
        const g=M(f,s*1.04,3.257);
        lid(k,g,0,0,1.964,.863,.032,.099,dusk,.123);
        lid(k,g,0,0,1.807,.608,.089,.124,ink,.097);
        for(const t of signs){
          C(k,M(g,0,t*.117,.169,0,0,H),0,0,0,.041,1.698,bright);
          C(k,M(g,s*.361,t*.117,.169,0,0,H),0,0,0,.074,.832,gun);
          for(const j of signs)C(k,M(g,s*.361+j*.341,t*.117,.169,0,0,H),0,0,0,.082,.061,steel);
        }
        lid(k,g,-s*.516,0,.392,.555,.102,.248,ash,.055);
        for(const t of signs)screw(k,g,-s*.516,t*.178,.248,.028);
        label(k,g,-s*.516,0,.248,red);
      }
      if(w>3){
        lid(k,f,s*2.804,1.677,.695,1.973,.034,.119,ash,.085);
        grille(k,f,s*2.804,2.243,.119,.486,.512,9);
        label(k,f,s*2.804,1.844,.119,ochre);
      }
      for(let j=0;j<4;j++){
        const g=M(f,s*1.329,.318+j*.539);
        lid(k,g,0,0,.174,.26,.131,.209,gun,.041);
        B(k,g,0,0,.218,.204,.107,.041,j===2?ochre:steel);
        for(const t of signs)screw(k,g,0,.089*t,.209,.017);
      }
      lid(k,f,s*1.039,2.401,.146,.226,.139,.196,gun,.028);
      for(const t of signs)screw(k,f,s*1.039,2.401+t*.068,.196);
      lid(k,f,s*(w-.94),4.09,1.117,.472,.034,.12,ash);
      grille(k,f,s*(w-.94),4.09,.12,.934,.346,6);
    }
    lid(k,f,0,2.609,.924,.17,.158,.234,ink);
    mark(k,f,0,2.609,.242,.507,.064,signal,.83);
    for(const s of signs)for(let i=0;i<3;i++)mark(k,f,s*(.316+i*.045),2.609,.242,.024,.077,ochre,0,s*.016);
    lid(k,f,0,4.32,(w-1.56)*2,.899,.034,.129,pearl,.109);
    grille(k,f,0,4.453,.129,1.846,.277,7);
    for(const s of signs)for(const t of signs)screw(k,f,s*(w-1.719),4.317+t*.29,.129);
    label(k,f,0,4.107,.129,marine);
  }
}

// Tunnel end ferrule, centred on its section, X down the bore.
function collar(k,w){
  const h=w-.55;
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,d=i%2?(w+h)*Math.SQRT1_2:w,
      l=i%2 ? .55*Math.SQRT2:h*2, floor=i===0;
    const f=M(M(I,0,0,0,0,a-H),0,0,-d);
    lid(k,f,0,0,.347,l-.02,.009,floor ? .022:.117,ink,.047);
    if(floor)continue;
    for(const s of signs){
      lid(k,f,s*.112,0,.079,l-.076,.094,.162,steel,.025);
      for(const t of signs)screw(k,f,s*.112,t*(l/2-.117),.162);
    }
    if(i%2){
      lid(k,f,0,0,.285,.358,.14,.192,ochre);
      for(let j=-1;j<=1;j++)mark(k,f,0,.083*j,.20,.179,.037,ink,0,.018);
    }else{
      for(let j=-5;j<=5;j++)mark(k,f,0,j*.15,.125,.061,.082,black);
      for(const s of signs)B(k,f,0,s*.65,.17,.295,.118,.074,gun);
    }
  }
}

export const PIECES = {
  recess:k=>recess(k,ash),recessBlue:k=>recess(k,dusk),recessSand:k=>recess(k,sand),
  visor,skylamp:k=>coffer(k,true,ink),indigo:k=>coffer(k,false,dusk),shell:k=>coffer(k,false,ash),
  annulus,crown,shaftPanel,portal,bronze:k=>barrel(k,sand),blue:k=>barrel(k,dusk),armour:k=>barrel(k,tile),
  ceramic:k=>barrel(k,pearl),extract:k=>barrel(k,ash,true),
  hoop:k=>hoop(k,true),hatchBand:k=>hoop(k,false),trunk:k=>trunk(k,false),rungs:k=>trunk(k,true),
  pearl:k=>panel(k), linen:k=>panel(k,sand,copper), moss:k=>panel(k,sage,pearl),
  night:k=>panel(k,dusk,steel), grab:k=>panel(k,ash,gun,true),
  marine:k=>panel(k,dusk,marine,true),rescue:k=>panel(k,sand,red,true),
  water:k=>service(k,'water'), loom:k=>service(k,'loom'), air:k=>service(k,'air'),
  stores:k=>service(k,'stores'), fire:k=>service(k,'fire'),
  shallow:k=>shallow(k), slate:k=>shallow(k,dusk), slope, deckA:k=>deck(k,2.68,46), deckB:k=>deck(k,2.18,26),
  roofA:k=>roof(k,1.69,46), roofB:k=>roof(k,1.99,26),
  doorA:k=>door(k,3.3,5.2), doorB:k=>door(k,2.8,5),
  tread:k=>deck(k,1.132), canopy:k=>roof(k,1.123),
  collar:k=>collar(k,1.7), inclined:k=>collar(k,1.6)
};
const palettes={
  galley:['linen','water','air'], lounge:['linen','stores','air'], gym:['pearl','air','fire'],
  medical:['pearl','water','stores'], quarters:['linen','stores','fire'], wardrobe:['pearl','stores','air'],
  garden:['moss','water','air'], workshop:['linen','fire','water'], lab:['pearl','water','loom'],
  observatory:['night','loom','air'], data:['night','loom','fire'], hydro:['moss','water','stores']
};
// Tile an interval exactly; the end plates are never slivers.
function divide(a,b,length,draw){
  const n=ceil((b-a)/length);
  for(let i=0;i<n;i++)draw(a+(b-a)*(i+.5)/n,(b-a)/n,i,n);
}
function ring(r,put){
  const {w,h,R,y}=ringOf(r),letter=r.ring.at(-1), A=letter==='A', lobby=r.id.startsWith('lobby');
  const mid=(r.from+r.to)/2,half=(r.to-r.from)*R/2,end=half-.213, high=h*2;
  const at=(s,u,v,yaw=0,pitch=0)=>M(new Matrix4().makeRotationY(mid+s/R),0,y-h+v,R+u,yaw,pitch);
  const [base,one,two]=palettes[r.id]||[A?'pearl':'night','air','fire'];
  put('door'+letter,at(-half,0,0,-H));
  const link=lobby && !(+r.id.at(-1)%2);
  for(const top of [false,true]){
    const gap=top ? (link&&A?1.98:r.id==='data'?1.04:0) : (link&&!A?2.89:lobby?1.44:1.04);
    const run=(a,b)=>divide(a,b,A?2.48:2.08,(s,l)=>{
      put((top?'roof':'deck')+letter,at(s,top&&r.id==='quarters' ? .215:0,top?high:0,0,top?H:-H),R*tan(l/(2*R)));
    });
    if(gap){run(-end,-gap);run(gap,end);}else run(-end,end);
  }
  // The convex inner wall takes a tangent. Seat the outer chords at their
  // ends to keep the back of each cassette inside the pressure shell.
  const skin=base==='night'?'slate':'shallow';
  function wall(side,a,b,lo,hi,style){
    const rad=R+side*w;
    divide(a,b,A?2.52:1.84,(s,l,i)=>{
      const q=l/(2*R), radius=side<0?rad:rad*cos(q);
      const piece=style||[base,one,base,base,two,base][i%6];
      const width=radius*tan(q);
      const mount=(name,bottom,top)=>put(name,at(s,radius-R,(top+bottom)/2,side>0?Math.PI:0),width,(top-bottom)/2);
      if(piece===one||piece===two){
        // Keep valve wheels circular, independent of the height of the pier.
        const split=lo+2*width;
        if(split<hi-.4){
          mount(piece,lo,split);
          mount(base,split+.012,hi);
          return;
        }
      }
      mount(piece,lo,hi);
    });
  }
  const pier=end-.12;
  if(!lobby){
    const blind=['wardrobe','data'].includes(r.id);
    // Habitat waist rail and science cable uprights.
    if(A&&!blind)wall(1,-pier,pier,.67,1.289,r.id==='lounge'?skin:base);
    let last=-pier;
    for(let i=0;i<=(blind?0:4);i++){
      const centre=half*((i+.5)/2-1),span=R*Math.asin(((A?2.4:2.1)+.179)/(R+w-.14));
      const stop=blind||i===4?pier:centre-span;
      if(blind)wall(1,last,stop,.64,high-.81,skin);
      else if(A)wall(1,last,stop,1.57,high-.81,[one,base,two,base,one][i]);
      else {
        const post=[-13.841,-7.45,0,7.45,13.841][i];
        for(const [a,b] of [[last,post-.39],[post+.39,stop]])if(b-a>.44)wall(1,a,b,1.38,4.14,base);
      }
      last=centre+span;
    }
    // Long fitted units on the inner radius. Use shallow access plates
    // under their mounting rails, full depth in the unoccupied bays.
    if(A){
      if(r.id==='gym'){
        wall(-1,-pier,-7.1,.69,4.19,one);
        wall(-1,-7.1,4.1,.69,4.19,skin);
        wall(-1,4.1,pier,.69,3.8,skin);
      }else wall(-1,-pier,pier,.66,4.38,skin);
    }else{
      const gap=r.id==='data'?1.39:r.id==='hydro'?0:8.48;
      wall(-1,-pier,-gap,.66,4.06);
      wall(-1,gap,pier,.66,4.06);
      if(gap>2)wall(-1,-gap,gap,.66,4.06,skin);
    }
  }else{
    for(const s of signs){
      const a=A?1.704:1.511;
      wall(1,s>0?a:-pier,s>0?pier:-a,A?1.823:.642,A?4.345:4.19,A?(s>0?one:base):skin);
    }
    if(!A&&link)wall(-1,-2.61,2.61,.64,4.35);
  }
  for(const d of signs)for(const t of signs){
    if(t>0 && !lobby && (A?d>0:d<0))continue;
    const limit=lobby&&d<0?2.12:link&&!A&&t<0?2.84:0;
    const free=t>0 && d<0 && (lobby||['galley','lounge'].includes(r.id));
    for(const sign of signs)divide(sign<0?-end:limit,sign<0?-limit:end,A?2.55:1.98,(s,l)=>{
      const rad=R+d*(w-.3),q=l/(2*R);
      const m=at(s,(d>0?rad*cos(q):rad)-R,t>0?high-.3:.3,d>0?Math.PI:0,t*Math.PI/4);
      put(free?'slope':skin,m,rad*sin(q),free ? .95:.373);
    });
  }
}

function tunnel(v,put){
  const {id,w,h,L,t,side,up}=v, link=id.startsWith('link'),arm=id.startsWith('arm'),gun=id.startsWith('gunway');
  const at=(s,u,y,yaw=0,pitch=0)=>M(frame(v.a,t,up,side),s,y,u,yaw,pitch);
  const a=link?2.48:1.784,b=L-(link?2.29:arm||gun?1.68:1.954);
  for(const x of [a,b])put(link?'inclined':'collar',at(x,0,0));
  const lo=a+.19,hi=b-.19;
  divide(lo,hi,4.49,(x,l)=>put('tread',at(x,0,-h,0,-H),l/2,(w-.55)/1.15));
  const roofRun=(a,b)=>divide(a,b,4.43,(x,l)=>put('canopy',at(x,0,h,0,H),l/2,(w-.55)/1.15));
  let prev=lo;
  const n=L>25?Math.floor(L/8.5):gun?3:4,pitch=L/n;
  if(arm||link)for(let i=1;i<n;i+=2){
    const x=(i+.5)*pitch,d=link?1.28:1.58;
    roofRun(prev,min(hi,x-d));prev=x+d;
  }
  roofRun(prev,hi);
  for(const s of signs){
    const run=(a,b)=>divide(max(lo,a),min(b,hi),3.14,(x,l)=>{
      put(gun?'rescue':link||arm&&s<0?'marine':'grab',at(x,s*w,.029,s>0?Math.PI:0),l/2,h-.848);
    });
    if(L>25)for(let i=0;i<n;i++){
      const x=i*pitch,p=id.startsWith('spokeA')?2.76:1.13;
      run(x+(i?p:0),x+pitch/2-1.431);
      run(x+pitch/2+1.431,x+pitch-(i+1<n?p:0));
    }else for(let i=0;i<n;i++)run(i*pitch+.994,(i+1)*pitch-.994);
  }
}

export function place(id){
  const out=[],r=ROOM[id],v=VOLS.find(o=>o.id===id);
  const put=(piece,m,x=1,y=1,z=1)=>out.push({piece,m:m.scale(V(x,y,z))});
  if(r?.ring)ring(r,put);
  else if(r?.tunnel)tunnel(v,put);
  else if(id==='spine')shaft(v,put);
  else if(v?.kind==='drum')drum(v,put);
  else if(v?.kind==='ball')dome(v,put);
  return out;
}

// Turned parts. The section travels up the bore, across the ceiling or
// back towards the axis on the floor. Profiles list the finish of each run.
const arc=TAU/32;
function sweep(k,f,profile,width=arc,n=12,reverse=false){
  for(let j=1;j<profile.length;j++){
    const [r,y]=profile[j-1], [R,Y,c,g]=profile[j];
    const point=(i,r,h)=>{const a=(reverse?-1:1)*width*(i/n-.5);return [r*sin(a),h,r*cos(a)];};
    for(let i=0;i<n;i++)face(k,f,c,point(i,r,y),point(i,R,Y),point(i+1,R,Y),point(i+1,r,y),g);
  }
}
function annulus(k){
  sweep(k,I,[[9.92,.012],[9.92,.022,gun],[9.6,.022,gun],[9.6,.015,ink],
    [9.44,.015,black],[9.44,.023,steel],[9.38,.023,steel],[9.38,.016,gun],
    [7.28,.016,ink],[7.28,.023,bright],[7.2,.023,bright],[7.2,.015,gun],[7.03,.015,black]],arc,24,true);
  sweep(k,I,[[9.35,.014],[9.32,.023,tile],[7.36,.023,tile],[7.33,.014,gun]],arc-.004,24,true);
  for(const s of signs){
    const f=M(I,0,0,0,s*.077);
    for(const z of [7.56,8.35,9.12])socket(k,M(f,0,0,z,0,-H),0,0,.023);
    for(let j=0;j<7;j++){
      const g=M(I,0,0,0,s*(.009+j*.013));
      mark(k,M(g,0,0,9.77,0,-H),0,0,.029,.067,.176,ink);
    }
    mark(k,M(I,0,0,7.52,0,-H),s*.25,0,.03,.365,.039,ochre);
  }
}
function crown(k){
  sweep(k,I,[[8.49,-.015],[8.49,-.064,gun],[8.505,-.092,steel],[8.519,-.092,ash],
    [8.527,-.066,gun],[8.537,-.066,black],[8.57,-.109,bright],[9.32,-.109,ink],
    [9.342,-.066,bright],[9.355,-.066,black],[9.361,-.094,gun],[9.42,-.094,ash],
    [9.44,-.056,steel],[9.44,-.015,gun]],arc,19,true);
  sweep(k,I,[[8.59,-.117],[9.29,-.117,lamp,1.14]],.157,19,true);
  for(let i=-6;i<=6;i++){
    const f=M(I,0,0,0,i*.0126);
    B(k,f,0,-.121,8.94,.014,.019,.743,bright);
  }
  for(const s of signs){
    const f=M(I,0,0,0,s*.088);
    B(k,f,0,-.113,8.94,.124,.05,.85,gun);
    for(const r of [8.548,9.39])screw(k,M(f,0,-.093,r,0,H),0,0,0,.033);
  }
  for(let i=-6;i<=6;i++)mark(k,M(M(I,0,0,0,i*.011),0,-.103,9.39,0,H),0,0,0,.062,.036,ink);
}
// One 11.25 degree sector of a nominal 10 m drum. The continuous rolled
// returns are concentric even on the smallest hub. The bolts sit on tangents.
function recess(k,c){
  // Behind machinery: an embossed panel with captive flush fasteners.
  sweep(k,I,[[9.981,-1.5],[9.969,-1.5,gun],[9.969,-1.339,steel],[9.981,-1.339,ink],
    [9.981,1.339,gun],[9.969,1.339,ink],[9.969,1.5,steel],[9.981,1.5,gun]],arc,24);
  for(const s of signs){
    const y=s*.659;
    sweep(k,M(I,0,y),[[9.983,-.64],[9.974,-.605,steel],[9.974,.605,c],[9.983,.64,gun]],arc-.009,22);
    for(const t of signs){
      const f=M(M(I,0,0,0,.079*t),0,y,9.974,Math.PI);
      for(const j of signs)socket(k,f,0,j*.48,0);
    }
    for(let i=-5;i<=5;i++)sweep(k,M(I,0,0,0,i*.011),[[9.964,y-.053],[9.964,y+.053,ink]],.006,2);
  }
}
function barrel(k,c,vent=false) {
  sweep(k,I,[[9.971,-1.5],[9.942,-1.5,gun],[9.942,-1.34,steel],[9.963,-1.318,gun],
    [9.963,1.318,ink],[9.931,1.346,gun],[9.931,1.5,steel],[9.971,1.5,gun]]);
  for(const s of signs){
    const y=s<0?-.741:.58, h=s<0 ? .542:.705;
    sweep(k,M(I,0,y),[[9.968,-h],[9.945,-h+.039,steel],[9.945,h-.039,c],[9.967,h,steel]],arc-.018);
    const f=M(M(I,0,0,0,s*.093),0,0,9.961,Math.PI);
    lid(k,f,0,0,.086,2.788,-.01,.058,ash,.026);
    for(let j=-2;j<=2;j++)screw(k,f,0,j*.571,.057,.015);
    sweep(k,M(I,0,0,0,s*.042),[[9.954,-.17],[9.913,-.157,gun],[9.913,-.081,vent?ochre:steel],[9.958,-.063,gun]],.076);
  }
  const f=M(I,0,0,9.945,Math.PI);
  if(vent){
    for(let i=0;i<10;i++){
      const y=.244+i*.078;
      sweep(k,I,[[9.957,y],[9.914,y+.028,gun],[9.914,y+.051,steel],[9.954,y+.057,ink]],.133);
    }
  }else label(k,f,0,.973,.004,c===sand?ochre:marine);
}

// Glass and penetrations take precedence over a whole sector. Probe both
// radii, including the side returns, on a finer grid than the frame width.
function clearBay(v,a,width,lo,hi){
  const nearby=WINDOWS.filter(w=>abs(w.p.y-(lo+hi)/2)<(hi-lo)/2+4 && abs(Math.hypot(w.p.x,w.p.z)-v.r)<1);
  const ways=VOLS.filter(o=>o.kind==='tunnel'&&abs(o.a.y-lo)<hi-lo+2);
  for(let j=0;j<=8;j++)for(const r of [v.r-.14,v.r]){
    const p=polar(a+width*(j/8-.5),r);
    if(v.id==='dock'&&p.z<0&&abs(p.x)<2.06&&lo<v.y0+3.68)return false;
    for(const w of nearby){
      p.y=max(lo,min(hi,w.p.y));
      if(winDist(w,p.x,p.y,p.z)<.17)return false;
    }
    for(const o of ways){
      p.y=max(lo,min(hi,o.a.y));
      if(volDist(o,p.x,p.y,p.z)<.12)return false;
    }
  }
  return true;
}
function drum(v,put){
  const {id,r,y0,y1}=v, scale=r/10;
  for(const o of VOLS)if(o.kind==='tunnel'&&abs(o.a.y-y0-o.h)<.01){
    const a=Math.atan2(o.t.x,o.t.z);
    put('portal',M(M(I,0,y0,0,a),0,0,r,Math.PI),1,1,8.5/r);
  }
  const wall=({dock:'bronze',core:'blue',command:'blue',power:'bronze',defence:'armour'})[id]||'ceramic';
  for(let i=0;i<32;i++){
    const a=arc*(i+.5),at=y=>M(I,0,y,0,a);
    const path=abs(a>Math.PI?a-TAU:a);
    if((id!=='dock'||abs(a-Math.PI)>.36) && (r>9||path>.394) && clearBay(v,a,arc,y0,y0+.05))put('annulus',at(y0),scale,1,scale);
    const radius=({core:11.92,atrium:7.45,power:7.08,science:6.63,defence:5.72,command:11.34})[id]||r;
    if(id!=='core'||abs(a-Math.PI)>.397){
      const offset=id==='science'&&abs(a-Math.PI)<1.0 ? .68:0;
      put('crown',at(y1),radius/10+offset/10,1,radius/10+offset/10);
    }
    const n=r>9&&id!=='core'?3:4;
    const low=y0+.055,height=(y1-.195-low)/n;
    for(let j=0;j<n;j++){
      const y=low+j*height;
      if(!clearBay(v,a,arc,y,y+height))continue;
      const filled=!(id==='command'&&path<.19&&j===2||id==='atrium'&&j===3&&i%8===3||
        id==='defence'&&j===3&&[12,19].includes(i)||
        id==='power'&&path<2.23&&j>=2);
      const inset=wall==='blue'?'recessBlue':wall==='bronze'?'recessSand':'recess';
      // Allow for the chord of the original low resolution pressure hull.
      const seat=scale-(filled&&r<9 ? .0017:0);
      put(filled?inset:(i+2*j)%5===2?'extract':wall,at(y+height/2),seat,height/3,seat);
    }
  }
}

// The long services already at +/-49 and 180 +/-46 degrees in habitat.js
// pass through breaks in the frames. A shallow saddle carries each cable run.
function hoop(k,lit){
  const w=.99;
  sweep(k,I,[[4.16,-.209],[4.093,-.209,gun],[4.028,-.161,steel],[4.028,-.122,ash],
    [4.069,-.111,ink],[4.069,.111,gun],[4.028,.122,ink],[4.028,.161,ash],
    [4.093,.209,steel],[4.16,.209,gun]],w,28);
  sweep(k,I,[[4.056,-.092],[4.056,.092,lit?lamp:ochre,lit?1.12:0]],.889,28);
  for(let i=-7;i<=7;i++){
    const f=M(M(I,0,0,0,i*.066),0,0,4.071,Math.PI);
    B(k,f,0,0,.033,.024,.285,.027,steel);
    if(i%3===0){
      lid(k,f,0,0,.145,.38,.015,.077,ink);
      for(const s of signs)screw(k,f,0,s*.116,.076);
    }
  }
}
function trunk(k,rail){
  for(const s of signs){
    const x=s*.252;
    lid(k,I,x,0,.117,3.98,.027,.059,gun,.044);
    C(k,I,x,0,.09,.031,3.965,rail?ochre:steel);
    for(let j=-2;j<=2;j++){
      const y=j*.92;
      B(k,I,x,y,.066,.123,.064,.081,ink);
      C(k,I,x,y,.09,.043,.081,bright);
    }
  }
  if(rail)for(let i=-4;i<=4;i++)C(k,M(I,0,i*.443,.092,0,0,H),0,0,0,.018,.504,steel);
  else{
    for(const [i,c] of [copper,black,marine,ash].entries())C(k,I,(i-1.5)*.101,0,.068,.04,3.986,c);
    for(let j=-2;j<=2;j++) B(k,I,0,j*.92,.116,.409,.047,.023,ash);
  }
}
function shaftPanel(k){
  sweep(k,I,[[4.14,-2],[4.115,-1.96,steel],[4.115,-1.83,gun],[4.13,-1.8,ink],
    [4.13,1.8,ink],[4.115,1.83,steel],[4.115,1.96,gun],[4.14,2,steel]],.974,19);
  for(const s of signs){
    const g=M(I,0,0,0,s*.241);
    sweep(k,g,[[4.132,-1.78],[4.113,-1.72,steel],[4.113,1.72,ash],[4.132,1.78,steel]],.466,16);
    for(const t of signs){
      const f=M(M(g,0,0,0,t*.201),0,0,4.114,Math.PI);
      for(const y of [-1.57,1.57])screw(k,f,0,y,0,.025);
    }
    const f=M(g,0,0,4.114,Math.PI);
    if(s>0)label(k,f,0,1.35,.004,ochre);
    else grille(k,f,0,-1.34,.009,.815,.284,8);
  }
}
function shaft(v,put){
  HUBS.forEach(([,,,bottom],i)=>{
    const y0=bottom+.087,y1=i===HUBS.length-1?133.3:HATCHES[i].p.y-.259;
    const lines=[y0+.22,y1-.22];
    const n=ceil((y1-y0)/5.62);
    for(let j=1;j<n;j++){
      let h=y0+(y1-y0)*j/n;
      for(const w of WINDOWS)if(abs(Math.hypot(w.p.x,w.p.z)-v.r)<.01&&abs(w.p.y-h)<1.56)
        h=w.p.y+(w.p.y>h?-1.56:1.56);
      if(lines.every(y=>abs(h-y)>1.3))lines.push(h);
    }
    lines.sort((a,b)=>a-b);
    lines.forEach((y,j)=>{
      for(let q=0;q<4;q++){
        if(q===2&&!j)continue;
        put(j===lines.length-1?'hatchBand':'hoop',M(I,0,y,0,q*H));
      }
      if(!j)return;
      const low=lines[j-1]+.227,hi=y-.227;
      for(let q=1;q<=3;q++){
        let a=q===2&&j===1?max(low,bottom+1.88):low;
        const span=b=>{
          if(b-a>.93)put('shaftPanel',M(I,0,(a+b)/2,0,q*H),1,(b-a)/4);
        };
        for(const w of WINDOWS)if(abs(w.p.x-v.r*sin(q*H))<.01&&abs(w.p.z-v.r*cos(q*H))<.01&&
          w.p.y+1.3>a&&w.p.y-1.3<hi){
          span(w.p.y-1.3);
          a=w.p.y+1.3;
        }
        span(hi);
      }
      for(const s of signs){
        const a=s*.359;
        put(s<0?'rungs':'trunk',M(M(I,0,(hi+low)/2,0,a),0,0,v.r,Math.PI),1,(hi-low)/4);
      }
    });
  });
}

// Spherical coffer, drawn on a five metre form. Each new latitude has
// fewer neighbours; rotate the whole mould onto its new surface normal.
const capPoint=(x,y,d)=>{
  const r=5-d;
  return [-r*sin(x)*cos(y),r*sin(y),r*cos(x)*cos(y)];
};
function coffer(k,lit,c){
  const skin=(w,h,z,t,col,e=0)=>{
    const nx=7,ny=6;
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      const x=w*(2*i/nx-1),y=h*(2*j/ny-1),X=x+2*w/nx,Y=y+2*h/ny;
      const A=capPoint(x,y,z),D=capPoint(X,y,z),E=capPoint(X,Y,z),F=capPoint(x,Y,z);
      face(k,I,col,A,D,E,F,e);
      if(!i)face(k,I,steel,A,F,capPoint(x,Y,t),capPoint(x,y,t));
      if(!j)face(k,I,steel,D,A,capPoint(x,y,t),capPoint(X,y,t));
      if(i===nx-1)face(k,I,steel,E,D,capPoint(X,y,t),capPoint(X,Y,t));
      if(j===ny-1)face(k,I,steel,F,E,capPoint(X,Y,t),capPoint(x,Y,t));
    }
  };
  skin(.085,.085,.064,.043,gun);
  skin(.08,.08,.074,.061,c);
  if(lit){
    skin(.073,.065,.082,.071,bright);
    skin(.068,.06,.09,.079,lamp,1.15);
    for(let i=-3;i<=3;i++){
      const f=M(I,0,0,0,i*.018);
      for(let j=-2;j<=2;j++)B(k,M(f,0,0,0,0,j*.025),0,0,4.907,.011,.114,.012,pearl);
    }
  }else{
    for(const s of signs){
      const f=M(M(I,0,0,0,0,s*.035),0,0,4.928,Math.PI);
      lid(k,f,0,0,.626,.283,-.018,.011,c,.054);
      for(const t of signs)screw(k,f,t*.243,0,.011);
      if(s>0)label(k,f,0,0,.011,ochre);
      else for(let j=-3;j<=3;j++)mark(k,f,j*.044,0,.024,.024,.126,gun);
    }
  }
  for(const s of signs)for(const t of signs){
    const f=M(M(I,0,0,0,s*.073,t*.073),0,0,4.926,Math.PI);
    screw(k,f,0,0,0,.018);
  }
}
function dome(v,put){
  const {p,r,floor,id}=v, scale=(r-(r<4 ? .069:r<6 ? .034:0))/5, cockpit=id==='cockpit',low=Math.asin((floor-p.y)/r);
  const windows=WINDOWS.filter(w=>abs(w.p.distanceTo(p)-r)<.01);
  const mouths=VOLS.filter(o=>o.kind==='tunnel'&&o.b.distanceTo(p)<r);
  const tiles=[];
  function clear(m){
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const q=V(...capPoint(i*.043,j*.043,.098)).multiplyScalar(scale).applyMatrix4(m);
      if(q.y<floor+.05||windows.some(w=>winDist(w,q.x,q.y,q.z)<.173))return false;
      if(mouths.some(o=>volDist(o,q.x,q.y,q.z)<.18))return false;
    }
    return true;
  }
  for(let row=0;row<10;row++){
    const lat=low+.114+row*.181;
    if(lat>1.49)break;
    // Near a small cupola's equator use the knuckles of the original
    // fourteen-sided latitude rings; the chord centres are much deeper.
    const n=r<4&&lat<.81?14:Math.floor(TAU*cos(abs(lat)+.086)/.176);
    for(let i=0;i<n;i++){
      const a=i*TAU/n;
      // Press and seat supports in the drone bays, thermal screens over
      // the array consoles. Keep the two cheeks of each window free.
      const relative=Math.acos(cos(a-Math.atan2(p.x,p.z)));
      if(!cockpit){
        if(lat<.43&&(relative<.83||relative>1.91))continue;
        if(r>4&&lat>=.43&&lat<.78&&relative<1.78)continue;
        if(r<4&&lat>=.43&&lat<1.15&&relative>1.33&&relative<2.1)continue;
      }
      const m=M(I,p.x,p.y,p.z,a,-lat);
      if(clear(m))tiles.push({m,lat,i});
    }
  }
  const eligible=tiles.filter(t=>t.lat>.56), lights=new Set();
  const count=min(eligible.length,Math.round(Math.PI*cos(low)**2/(12*.136*.12)));
  for(let i=0;i<count;i++)lights.add(eligible[Math.floor((i+.5)*eligible.length/count)]);
  for(const t of tiles)put(lights.has(t)?'skylamp':cockpit?'indigo':'shell',t.m,scale,scale,scale);
  const s=r*cos(low)/10;
  for(let i=0;i<32;i++){
    const a=arc*(i+.5);
    const q=polar(a,r*cos(low)*.88).add(p);q.y=floor;
    if(cockpit)put('visor',M(I,p.x,p.y,p.z,a));
    if(cockpit&&abs(q.x)<1.86&&q.z>0)continue;
    if(mouths.some(o=>volDist(o,q.x,q.y,q.z)<.86))continue;
    put('annulus',M(I,p.x,floor,p.z,a),s,1,s);
  }
}

// A narrow latitude between the two rows of cockpit windows.
function visor(k){
  const turn=(a,d,c,e)=>[(7-d)*cos(a),(7-d)*sin(a),c,e];
  sweep(k,I,[turn(.586,.051),turn(.586,.087,gun),turn(.593,.111,steel),turn(.601,.111,dusk),
    turn(.605,.098,ink),turn(.679,.098,black),turn(.683,.111,ink),turn(.691,.111,dusk),
    turn(.698,.087,steel),turn(.698,.051,gun)],arc,25);
  sweep(k,I,[turn(.608,.116),turn(.639,.116,lamp,1.14),turn(.676,.116,lamp,1.14)],.158,18);
  for(let i=-6;i<=6;i++){
    const f=M(I,0,0,0,i*.0125,-.642);
    B(k,f,0,0,6.875,.012,.51,.019,bright);
  }
  for(const s of signs){
    const f=M(M(I,0,0,0,s*.088,-.642),0,0,6.91,Math.PI);
    lid(k,f,0,0,.086,.519,-.011,.033,ash,.031);
    for(const t of signs)screw(k,f,0,t*.176,.031,.015);
  }
}

// Room-side half of the ferrule. Form it over the round hub wall, then
// scale only the draw depth in proportion to the curvature of that hub.
function portal(k){
  const start=k.bin.p.length;
  const path=d=>{
    const a=1.7+d,b=1.15+.414*d,h=3.4+d;
    return [[-a,.048],[-a,2.85+.414*d],[-b,h],[-.65,h],[0,h],[.65,h],[b,h],[a,2.85+.414*d],[a,.048]];
  };
  let inner=.034;
  for(const [w,z,c] of [[.092,.133,black],[.143,.111,bright],[.276,.098,gun],[.298,.067,steel]]){
    const A=path(inner),D=path(w);
    for(let i=0;i<A.length-1;i++){
      const a=A[i],b=A[i+1],p=D[i],q=D[i+1];
      face(k,I,c,[...a,z],[...b,z],[...q,z],[...p,z]);
      face(k,I,c,[...p,.031],[...p,z],[...q,z],[...q,.031]);
      if(inner===.034)face(k,I,c,[...a,.031],[...b,.031],[...b,z],[...a,z]);
    }
    inner=w;
  }
  for(const s of signs){
    for(let j=0;j<5;j++){
      const f=M(I,s*1.89,.356+j*.561);
      lid(k,f,0,0,.151,.252,.089,.132,ash,.038);
      screw(k,f,0,.067,.132);
      mark(k,f,0,-.042,.14,.088,.049,j===2?ochre:ink);
    }
    const f=M(I,s*1.576,3.271,0,0,0,-s*Math.PI/4);
    lid(k,f,0,0,.294,.206,.067,.149,ochre);
    for(const t of signs)screw(k,f,t*.092,0,.149);
  }
  lid(k,I,0,3.604,.821,.149,.084,.142,ink);
  for(const s of signs)for(let i=1;i<=5;i++)mark(k,I,i*s*.067,3.604,.15,.035,.072,ash,0,s*.016);
  const p=k.bin.p.a,n=k.bin.n.a;
  for(let i=start;i<k.bin.p.length;i+=3){
    const x=p[i],z=Math.sqrt(8.5**2-x*x);
    p[i+2]+=8.5-z;
    n[i]-=x/z*n[i+2];
    normal.fromArray(n,i).normalize().toArray(n,i);
  }
}
