import * as THREE from 'three';
import { Bin } from '../kit.js';

export const PI = Math.PI, H = PI / 2, TAU = 2 * PI, D = PI / 180, signs = [-1, 1];
export const ink = 0x101822, caseBlue = 0x273546, steel = 0x8094a6, white = 0xd7e2e7,
  cream = 0xffedcd, brass = 0xe7a454, fire = 0xfa5026, red = 0xe83e41,
  cyan = 0x66eaff, blue = 0x367fea, mint = 0x44fbc2, amber = 0xffaa43;
export const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
export const I = new THREE.Matrix4();
export function M(f,x=0,y=0,z=0,yaw=0,pitch=0,roll=0) {
  const b = new THREE.Matrix4();
  if (yaw || pitch || roll) b.makeRotationFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ'));
  return b.setPosition(x,y,z).premultiply(f);
}
export const P = f => V().setFromMatrixPosition(f);
export const radial = (f,i,n,r,y=0) => M(M(f,0,y,0,i*TAU/n),0,0,r);
export const sequence = (n,fn) => { for(let i=0;i<n;i++) fn(i); };

// Transform cached unit primitives directly into Kit's triangle stream. The
// lighting bake needs a normal per corner, even on adjacent flat panels.
const cache = new Map(), normal = new THREE.Matrix3(), pos = V(), nor = V(), tint = new THREE.Color();
function primitive(k,key,create,f,x,y,z,w,h,d,c,e) {
  let g = cache.get(key);
  if (!g) {
    g = create();
    if (g.index) g = g.toNonIndexed();
    cache.set(key,g);
  }
  const m = M(f,x,y,z).scale(V(w,h,d)), {position,normal:ns} = g.attributes;
  normal.getNormalMatrix(m); tint.set(c);
  for (let i=0;i<position.count;i++) {
    pos.fromBufferAttribute(position,i).applyMatrix4(m);
    nor.fromBufferAttribute(ns,i).applyNormalMatrix(normal);
    k.bin.corner(pos,nor,tint,e,0,0,0);
  }
}
export function B(k,f,x,y,z,w,h,d,c,e=0) {
  primitive(k,'box',()=>new THREE.BoxGeometry(),f,x,y,z,w,h,d,c,e);
}
export function C(k,f,x,y,z,r,h,c,e=0,n=16) {
  primitive(k,'c'+n,()=>new THREE.CylinderGeometry(1,1,1,n),f,x,y,z,r,h,r,c,e);
}
export function O(k,f,x,y,z,w,h,d,c,e=0,n=8) {
  primitive(k,'o'+n,()=>new THREE.SphereGeometry(1,n,Math.ceil(n*.6)),f,x,y,z,w,h,d,c,e);
}
export function T(k,f,r,t,c,e=0,n=32,arc=TAU) {
  k.put(new THREE.TorusGeometry(r,t,5,n,arc),f,c,e);
}
export function ring(k,f,y,r,t,c,e=0,n=32) { T(k,M(f,0,y,0,0,H),r,t,c,e,n); }
export function block(k,f,x,y,z,w,h,d,c) {
  B(k,f,x,y,z,w,h,d,c); k.solid(M(f,x,y,z),w/2,h/2,d/2);
}
export function drum(k,f,y,r,h,c,e=0,n=32) {
  C(k,f,0,y,0,r,h,c,e,n); k.post(M(f,0,y),r,h/2);
}
// A straight strut or a piece of duct between two local points.
export function beam(k,f,a,b,w,d,c,e=0,solid=false) {
  const p = V(...a), dir = V(...b).sub(p), h = dir.length();
  const g = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1),dir.clone().normalize()));
  g.setPosition(p.addScaledVector(dir,.5)).premultiply(f);
  B(k,g,0,0,0,w,h,d,c,e);
  if (solid) k.solid(g,w/2,h/2,d/2);
}
export function cable(k,f,points,r,c,e=0) {
  k.pipe(points.map(p=>V(...p).applyMatrix4(f)),r,c,e,5);
}

const moving = new THREE.MeshStandardMaterial({vertexColors:true,metalness:.3,roughness:.42});
const luminous = new THREE.MeshBasicMaterial({vertexColors:true});
export function merged(k,build,mat=moving) {
  const kit = Object.create(k), b = kit.bin = new Bin();
  build(kit);
  const g = new THREE.BufferGeometry();
  for (const [name,val] of [['position',b.p],['color',b.c],['normal',b.n]]) g.setAttribute(name,new THREE.Float32BufferAttribute(val,3));
  return new THREE.Mesh(g,mat);
}
export function rotor(k,f,build,speed,mat=luminous) {
  const obj = merged(k,build,mat), q = new THREE.Quaternion().setFromRotationMatrix(f);
  return k.live(obj,f,(dt,t)=>obj.quaternion.setFromAxisAngle(V(0,1),speed(t,dt)).premultiply(q));
}

const portable = new Map();
export function item(k,type,f,c=amber) {
  const key = type+c;
  let model = portable.get(key), radius = .11;
  if (!model) {
    const mesh = merged(k,b=>{
      switch(type) {
        case 'tomato':
          radius=.083; O(b,I,0,0,0,.085,.078,.085,0xfa3822,0,10);
          sequence(5,i=>B(b,radial(I,i,5,.021,.074),0,0,0,.019,.012,.053,0x568b23));
          C(b,I,0,.086,0,.008,.03,0x83a522,0,6); break;
        case 'reel':
          for (const s of signs) T(b,M(I,0,0,s*.029),.083,.022,white,0,12);
          T(b,I,.08,.031,c,0,12); break;
        case 'driver':
          radius=.125; C(b,I,0,-.055,0,.035,.126,c,0,8); C(b,I,0,.063,0,.012,.12,steel,0,6);
          C(b,I,0,-.015,0,.04,.031,ink,0,8); break;
        case 'lens':
          C(b,I,0,0,0,.087,.12,ink,0,12); C(b,I,0,.062,0,.068,.018,c,0,12);
          C(b,I,0,-.023,0,.09,.019,brass,0,12); break;
        case 'chip':
          radius=.09; B(b,I,0,0,0,.135,.105,.04,c); B(b,I,.028,0,0,.045,.112,.046,ink);
          for(let i=0;i<5;i++) B(b,I,-.069,i*.019-.038,0,.021,.011,.036,brass); break;
        case 'mug':
          C(b,I,0,0,0,.071,.165,c); C(b,I,0,.079,0,.06,.022,ink);
          T(b,M(I,.066,0),.045,.013,c,0,10); break;
        case 'sample':
          radius=.099; C(b,I,0,0,0,.058,.154,white,0,10); C(b,I,0,.074,0,.062,.041,c,0,10);
          C(b,I,0,-.028,0,.06,.042,caseBlue,0,10); break;
        case 'nut':
          radius=.079; T(b,I,.055,.024,c,0,6); break;
        case 'probe':
          radius=.13; C(b,I,0,0,0,.042,.14,brass,0,8);
          B(b,I,0,0,0,.26,.02,.08,blue); C(b,I,0,.075,0,.055,.03,white,0,8); break;
      }
    });
    model = {mesh,radius}; portable.set(key,model);
  }
  const mesh = model.mesh.clone(); mesh.userData = { what: { mug: 'cup', nut: 'nut', chip: 'circuit board', driver: 'screwdriver', reel: 'cable reel', lens: 'lens', probe: 'probe', sample: 'sample', tomato: 'tomato' }[type] };
  return k.loose(mesh,f,model.radius,.36);
}

// Panels face +Z. One shared, animated instrument atlas per room. Each
// instrument occupies a quadrant, UVs are baked into the display quads.
const panels = new WeakMap();
export function screen(k,f,w,h,mode=0,col=cyan) {
  let a = panels.get(k);
  if (!a) {
    a = {p:[],uv:[]}; panels.set(k,a);
    const mesh = k.screen(I,1,1,(g,W,H,t)=>{
      const s=W/2;
      for(let j=0;j<4;j++) {
        g.save(); g.translate((j%2)*s,(j>>1)*s); g.scale(s/300,s/180);
        readout(g,t,j,col); g.restore();
      }
    },{px:640,hz:5});
    a.mesh=mesh;
    // Geometry is complete by the first update, before the first render.
    k.tick(function finish() {
      if (!a.p) return;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(a.p,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(a.uv,2));
      mesh.geometry.dispose(); mesh.geometry=g; a.p=a.uv=null;
    });
  }
  B(k,f,0,0,-.06,w+.115,h+.106,.12,ink);
  for(const [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
    a.p.push(...V((x-.5)*w,(y-.5)*h,.018).applyMatrix4(f).toArray());
    a.uv.push((mode%2+.013+x*.974)/2,(1-(mode>>1)+.013+y*.974)/2);
  }
}
function readout(g,t,j,col) {
  const a = '#'+col.toString(16).padStart(6,'0'), b='#ffad55', mid='#235275';
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const line=(p,c,w=1)=>{g.beginPath();for(const [x,y] of p)g.lineTo(x,y);g.strokeStyle=c;g.lineWidth=w;g.stroke();};
  const arc=(x,y,r,c,w=1,end=TAU,start=0)=>{g.beginPath();g.arc(x,y,r,start,end);g.strokeStyle=c;g.lineWidth=w;g.stroke();};
  rect(0,0,300,180,'#071729'); rect(8,7,284,3,mid); rect(8,7,36,3,a);
  for(let i=0;i<10;i++) rect(165+i*13,15,9,3,i<t*3%11?a:mid);
  for(let x=14;x<290;x+=18) for(let y=24;y<174;y+=18) rect(x,y,1.8,1.8,mid);
  if(j===0) {
    for(let i=1;i<=4;i++) arc(92,94,i*18,mid,2);
    for(let i=0;i<8;i++) line([[92,94],[92+72*Math.cos(i*PI/4),94+72*Math.sin(i*PI/4)]],mid);
    line([[92,94],[92+72*Math.cos(t),94+72*Math.sin(t)]],a,2);
    for(let i=1;i<8;i++) arc(92+8*i*Math.cos(45*i+t*.1),94+8*i*Math.sin(45*i+t*.1),3,i%2?b:a,3);
  } else if(j===1) {
    for(let i=0;i<3;i++) {
      const y=49+i*46;
      line([[14,y],[167,y]],mid);
      line(Array.from({length:145},(_,x)=>[x+15,y+Math.sin(x*.085*(i+1)+t*3)*Math.sin(.035*x+t)*19]),i===1?b:a,2.4);
    }
  } else if(j===2) {
    arc(93,92,55,mid,9); arc(93,92,55,a,9,4+Math.sin(t));
    arc(93,92,37,b,4,TAU,2+Math.cos(t));
    line([[93,70],[108,103],[93,96],[78,103],[93,70]],a,3);
    for(let i=0;i<28;i++) rect(13+i*5.6,164,3,6,i<18?a:mid);
  } else {
    for(let i=0;i<3;i++) {
      const x=43+i*48;
      arc(x,92,16,a,3); line([[x,37],[x,76]],mid,4); line([[x,108],[x,148]],mid,4);
      rect(x-15,33,30,8,i===2?b:a); rect(x-15,143,30,8,a); arc(x,92,6+3*Math.sin(t+i),b,4);
    }
  }
  for(let i=0;i<9;i++){
    rect(186,34+15*i,96,7,mid); rect(186,34+15*i,50+40*Math.sin(t*.6+i*i),7,i%4? a:b);
    rect(176,34+15*i,5,7,'#e1faff');
  }
}
export function keys(k,f,w,c=cyan) {
  B(k,f,0,0,0,w,.23,.05,ink);
  const n=Math.floor(w/.087);
  for(let i=0;i<n;i++) for(let j=0;j<2;j++) {
    const lit = (i+j*3)%5===0;
    B(k,f,(i+.5-n/2)*.087,(j-.5)*.09,.035,.067,.057,.032,lit?(j?amber:c):steel,lit?.75:0);
  }
}

// Shock-mounted flight couch with thigh bolsters, lap latch and stirrup.
export function chair(k,f,trim=brass) {
  C(k,f,0,.065,0,.44,.13,caseBlue); C(k,f,0,.32,0,.114,.48,steel);
  C(k,f,0,.19,0,.18,.11,ink); C(k,f,0,.45,0,.21,.08,trim);
  k.soft(f,.71,.18,.65,ink,.055,0,0,.54);
  const back=M(f,0,.98,.323,0,.15);
  k.soft(back,.74,.98,.2,caseBlue,.07);
  k.soft(back,.56,.27,.25,trim,.065,0,0,.53);
  for(let i=0;i<4;i++) B(k,back,0,-.302+i*.2,-.104,.55,.173,.09,0x516176);
  for(const s of signs) {
    B(k,back,s*.216,0,-.167,.061,.9,.03,trim);
    B(k,f,s*.374,.696,0,.08,.35,.15,steel);
    k.soft(f,.144,.103,.51,ink,.036,0,s*.375,.87,-.065);
    B(k,f,s*.38,.924,-.218,.09,.04,.1,trim);
  }
  B(k,f,0,.644,-.19,.25,.06,.12,steel);
  k.solid(M(f,0,.49),.43,.49,.33); k.solid(back,.37,.66,.16);
}
export function consoleDesk(k,f,w,c=cyan,mode=0) {
  block(k,f,0,.5,-.096,w*.72,1,.43,caseBlue);
  B(k,f,0,.45,.135,w*.52,.7,.066,steel);
  for(let i=0;i<4;i++) B(k,f,0,.38+i*.067,.18,w*.38,.03,.044,ink);
  k.soft(f,w,.19,.86,white,.069,0,0,.97);
  k.solid(M(f,0,.97),w/2,.095,.43);
  const panel=M(f,0,1.376,-.169,0,-.45);
  screen(k,panel,w-.23,.637,mode,c);
  k.solid(panel,(w-.1)/2,.36,.078);
  B(k,panel,0,0,-.139,w*.65,.47,.057,caseBlue);
  B(k,panel,0,-.087,-.183,w*.48,.18,.044,steel);
  B(k,panel,0,.123,-.183,.27,.031,.038,c,.9);
  B(k,f,0,.46,-.331,w*.54,.64,.06,steel);
  B(k,f,0,.57,-.367,w*.37,.27,.048,caseBlue);
  keys(k,M(f,0,1.09,.252,0,-H),w*.59,c);
  for(const s of signs) {
    B(k,f,s*(w*.5-.099),1.08,.199,.12,.064,.367,caseBlue);
    C(k,f,s*(w*.5-.099),1.145,.27,.047,.09,s<0?c:fire,.48,8);
  }
  B(k,f,0,.967,.44,w*.67,.03,.03,c,.82);
}


// Wedge-shaped deck following a drum. Its collision box is tangent to
// the arc at mid-span. Narrow expansion joints keep deck faces separate.
export function deck(k,angle,r,h,width,depth,top,c=caseBlue) {
  const f=k.pol(angle,r,top-h/2), g=new THREE.BoxGeometry(1,h,depth);
  const a=g.attributes.position;
  for(let i=0;i<a.count;i++) a.setX(i,a.getX(i)*(2*(r+a.getZ(i))*Math.tan(width*D/2)-.026));
  g.computeVertexNormals(); k.put(g,f,c);
  k.solid(f,r*Math.tan(width*D/2),h/2,depth/2);
  return f;
}
// Electronics rack with removable cards and latches.
export function rack(k,f,w,h,accent=amber,n=5) {
  block(k,f,0,0,0,w,h,.4,caseBlue);
  for(const s of signs) B(k,f,s*(w/2-.055),0,.237,.076,h-.045,.11,steel);
  const pitch=(h-.16)/n;
  sequence(n,i=>{
    const y=(i+.5-n/2)*pitch;
    B(k,f,0,y,.229,w-.25,pitch-.035,.095,i%3===0?white:ink);
    B(k,f,-w*.22,y,.293,w*.21,.04,.055,i%3===0?ink:steel);
    for(let j=0;j<3;j++) B(k,f,w*.166+j*.083,y,.296,.054,.044,.05,(i+j)%3?accent:mint,.8);
  });
  k.rail(M(f,-w*.5+.068,-h*.35,.38,PI),M(f,-w*.5+.068,h*.35,.38,PI),accent);
}

