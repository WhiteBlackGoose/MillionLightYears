// Service hardware. The mounting plane is XY and the crew side is +Z.
import { BufferGeometry, Float32BufferAttribute, TorusGeometry } from 'three';
import { M, H, TAU, signs, B, C, pad, disc, inset, beam, vent, stud, gun, black, white, alloy } from '../station/rooms/instruments.js';
import { of, SATIN, CLOTH, RUBBER, METAL } from '../station/surface.js';

const safety=of(SATIN,0xff7026), strap=of(CLOTH,0x243748), chrome=of(METAL,0xb6c9d4), grip=of(RUBBER,0x18202b);

// Split at shoulders, smooth around the axis. End caps have one triangle per sector.
export function turned(k,f,profile,c,n=32){
  const p=[],ns=[],ix=[];
  for(let j=1;j<profile.length;j++){
    const [r,y]=profile[j-1],[R,Y]=profile[j],l=Math.hypot(R-r,Y-y);
    if(!l)continue;
    const start=p.length/3;
    for(let i=0;i<n;i++){
      const a=i*TAU/n,x=Math.sin(a),z=Math.cos(a);
      p.push(x*r,y,z*r,x*R,Y,z*R);
      for(let t=0;t<2;t++)ns.push(x*(Y-y)/l,(r-R)/l,z*(Y-y)/l);
      const u=start+2*i,v=start+2*((i+1)%n);
      if(r)ix.push(u,v,u+1);
      if(R)ix.push(u+1,v,v+1);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(p,3));
  g.setAttribute('normal',new Float32BufferAttribute(ns,3));
  g.setIndex(ix); k.put(g,f,c);
}

// Tangent bends keep even the long rails parallel to the shell.
export function rail(k,f,w,c=safety,d=.088,r=.018){
  const b=Math.min(.052,d*.77,w*.21),x=w/2;
  C(k,M(f,0,0,d,0,0,H),0,0,0,r,w-2*b,c,0,12);
  for(const s of signs){
    const g=M(f,s*x,0,0);
    B(k,g,0,0,.009,r*4,r*3.4,.018,gun);
    disc(k,g,0,0,(d-b)/2,r*1.28,d-b,chrome,10);
    k.put(new TorusGeometry(b,r,10,5,H),M(g,-s*b,0,d-b,0,H,s>0?0:H),c);
    for(const a of signs)stud(k,g,a*r*1.55,0,.019,r*.32,black);
  }
}
export function net(k,f,w,h,n=6){
  for(const s of signs){
    B(k,f,0,s*h/2,0,w,.028,.021,strap);
    B(k,f,s*w/2,0,0,.024,h,.025,strap);
    for(const a of signs)disc(k,f,a*w/2,s*h/2,.01,.024,.021,chrome,10);
    for(let j=0;j<n;j++){
      const a=j/n,b=(j+1)/n;
      beam(k,f,[w*(a-.5),s*h/2,0],[w*(b-.5),-s*h/2,0],.009,.009,alloy);
    }
  }
  for(const y of [-.25,0,.25])B(k,f,0,y*h,.004,w,.009,.009,alloy);
}
export function belt(k,f,w,c=strap){
  B(k,f,0,0,0,w,.064,.019,c);
  B(k,f,w*.19,0,.012,.104,.083,.024,chrome);
  B(k,f,w*.19,0,.027,.077,.059,.012,black);
  B(k,f,w*.19,0,.036,.055,.038,.009,safety);
  for(const s of signs)B(k,f,s*(w/2-.022),0,0,.042,.093,.027,gun);
}

// A foot bar with stirrups and a pair of swing-in thigh pads.
export function brace(k,f,w=.72,h=.59,d=.32){
  rail(k,M(f,0,.115,0),w,chrome,d,.024);
  for(const s of signs){
    const x=s*w*.42;
    B(k,f,x,h*.5,0,.084,h,.082,gun);
    B(k,f,x,h,d*.47,.056,.055,d,chrome);
    disc(k,f,x,h,d,.06,.052,gun,18);
    disc(k,f,x,h,d+.028,.034,.014,safety,12);
    pad(k,M(f,s*w*.232,h,d,0,0,-s*.13),0,0,0,w*.35,.105,.112,grip,.045);
    rail(k,M(f,s*w*.22,.126,d,0,-H),w*.235,safety,.082,.013);
  }
}

// A quilted sleeve laced to a utility panel. The net and vent are at the head.
export function sleeve(k,f,c){
  pad(k,f,0,0,.026,.87,2.035,.095,gun,.13);
  pad(k,f,0,.035,.086,.76,1.874,.081,strap,.15);
  pad(k,f,0,.604,.159,.508,.419,.103,of(CLOTH,0xdbe3df),.12);
  for(let i=0;i<8;i++){
    const t=i/7,y=-.827+i*.171,w=.41+.243*Math.sin(1.95*t);
    pad(k,f,0,y,.192,w,.19,.175,c,.076);
    B(k,f,0,y,.283,.026,.173,.013,strap);
    B(k,f,.003,y,.291,.006,.173,.005,alloy);
  }
  pad(k,f,0,.38,.239,.65,.092,.121,of(CLOTH,0xc3ced4),.044);
  B(k,f,0,.333,.304,.032,.085,.014,safety);
  for(const y of [-.68,-.18,.19]){
    belt(k,M(f,0,y,.302),.68);
    for(const s of signs)beam(k,f,[s*.33,y,.302],[s*.39,y,.072],.042,.044,strap);
  }
  for(const s of signs)rail(k,M(f,s*.374,.067,.078,0,0,H),1.18,chrome,.083);
  vent(k,f,-.18,.894,.08,.28,.112,5);
  B(k,f,.174,.913,.106,.29,.089,.101,black);
  B(k,f,.174,.9,.16,.24,.046,.014,0xffe2b8,1.32);
  pad(k,f,.323,.63,.127,.148,.326,.105,white);
  net(k,M(f,.323,.63,.188),.158,.346,3);
}
