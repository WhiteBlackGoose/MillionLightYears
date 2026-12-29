// The Cinder Choir. Build along Y, with local +Z facing out on each spoke.
// The orbital foundry turns the whole assembly onto +Z at bake time.
import * as T from 'three';

const tau = Math.PI*2, sides = [-1,1];
const voidBlack = 0x0d0e13, basalt = 0x202029, coal = 0x312f36, iron = 0x49434a;
const oxide = 0x773d31, rust = 0xa15134, nickel = 0x84736c, scorched = 0x502927;
const red = 0xff1a07, fire = 0xff4808, spark = 0xff922c;

function random(seed) {
  return () => {
    seed = (seed+0x9e3779b9)|0;
    let x = Math.imul(seed^(seed>>>16),0x21f0aaad);
    x = Math.imul(x^(x>>>15),0x735a2d97);
    return ((x^(x>>>15))>>>0)/4294967296;
  };
}

class Batch {
  positions = [];
  colors = [];
  indices = [];
  tint = new T.Color();

  constructor(frame) {
    this.frame = frame;
  }

  face(c,points) {
    const {sin,cos,x,y,z} = this.frame;
    const start = this.positions.length/3, {r,g,b} = this.tint.setHex(c);
    for (const p of points) {
      this.positions.push(x+p[0]*cos+p[2]*sin,y+p[1],z-p[0]*sin+p[2]*cos);
      this.colors.push(r,g,b);
    }
    for (let i=2; i<points.length; i++) this.indices.push(start,start+i-1,start+i);
  }

  join(c,a,b) {
    for (let i=0; i<a.length; i++) {
      const j = (i+1)%a.length;
      this.face(c,[a[i],a[j],b[j],b[i]]);
    }
  }

  solid(c,...rings) {
    this.face(c,rings[0].slice().reverse());
    for (let i=1; i<rings.length; i++) this.join(c,rings[i-1],rings[i]);
    this.face(c,rings.at(-1));
  }

  box(c,x,y,z,w,h,d) {
    this.solid(c,...[z-d/2,z+d/2].map(v => [
      [x-w/2,y-h/2,v],[x+w/2,y-h/2,v],[x+w/2,y+h/2,v],[x-w/2,y+h/2,v]
    ]));
  }

  // Horizontal sections, bottom to top: height, half-width, half-depth,
  // radial and tangential offsets. Deep corner cuts catch the rim light.
  pier(c,...sections) {
    this.solid(c,...sections.map(([y,w,d,z=0,x=0]) => [
      [-.61*w,d],[.61*w,d],[w,.61*d],[w,-.61*d],
      [.61*w,-d],[-.61*w,-d],[-w,-.61*d],[-w,.61*d]
    ].map(([u,v]) => [x+u,y,z+v])));
  }

  turn(x,z,n,stops) {
    let a, color;
    const last = stops.at(-1), closed = stops[0][0]===last[0] && stops[0][1]===last[1];
    for (const [y,r,c] of stops) {
      const b = [];
      for (let i=0; i<n; i++) b.push([x+r*Math.sin(tau*i/n),y,z+r*Math.cos(tau*i/n)]);
      if (a) this.join(color,a,b);
      else if (!closed) this.face(c,b.slice().reverse());
      color = c;
      a = b;
    }
    if (!closed) this.face(color,a);
  }

  drum(c,x,z,r,low,high,n=10) {
    this.turn(x,z,n,[[low,r,c],[high,r,c]]);
  }

  rod(c,a,b,r,n=5) {
    const dir = new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),dir);
    const ends = [[],[]];
    for (let i=0; i<n; i++) {
      const v = new T.Vector3(r*Math.cos(tau*i/n),r*Math.sin(tau*i/n),0).applyQuaternion(q);
      ends[0].push([a[0]+v.x,a[1]+v.y,a[2]+v.z]);
      ends[1].push([b[0]+v.x,b[1]+v.y,b[2]+v.z]);
    }
    this.solid(c,...ends);
  }

  bake(m,name,material) {
    const g = new T.BufferGeometry(), p = new Float32Array(this.positions.length);
    for (let i=0; i<p.length; i+=3) {
      const x = this.positions[i]*m.scale, y = this.positions[i+1]*m.scale, z = this.positions[i+2]*m.scale;
      p[i] = x;
      p[i+1] = m.space ? -z : y;
      p[i+2] = m.space ? y : z;
      m.radiusSq = Math.max(m.radiusSq,p[i]**2+p[i+1]**2+p[i+2]**2);
    }
    g.setIndex(this.indices);
    g.setAttribute('position',new T.BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    if (material.isMeshStandardMaterial) g.computeVertexNormals();
    const mesh = new T.Mesh(g,material);
    mesh.name = name;
    m.root.add(mesh);
    return mesh;
  }
}

function spoke(m,angle,d=0,y=0) {
  const sin = Math.sin(angle), cos = Math.cos(angle);
  Object.assign(m.frame,{sin,cos,x:d*sin,z:d*cos,y});
}

function point(m,x,y,z) {
  const f = m.frame;
  const p = new T.Vector3(f.x+x*f.cos+z*f.sin,y+f.y,f.z-x*f.sin+z*f.cos);
  if (m.space) p.set(p.x,-p.z,p.y);
  return p.multiplyScalar(m.scale);
}

function hit(m,y,z,r) {
  m.solids.push({p:point(m,0,y,z),r:r*m.scale});
}

function mast(m,x,y,z,h) {
  m.h.drum(iron,x,z,.49,y-.6,y+h*.38,6);
  m.h.drum(nickel,x,z,.16,y+h*.3,y+h,6);
  m.h.box(oxide,x,y+h*.64,z,1.3,.44,.47);
  m.signal.box(red,x,y+h,z,.46,.54,.46);
}

function cable(m,a,b,sag,r) {
  let prev = a;
  for (let i=1; i<=9; i++) {
    const t = i/9, p = a.map((v,k) => v+(b[k]-v)*t);
    p[1] -= 4*sag*t*(1-t);
    m.h.rod(voidBlack,prev,p,r);
    prev = p;
  }
}

// A stepped nave around an exposed furnace. Curved prongs stop short of
// the ember, leaving the hot centre visible through the cage from above.
function furnace(m,y) {
  const {h,l,signal} = m;
  spoke(m,0,0,y);
  m.core = point(m,0,0,0);
  hit(m,0,0,7.5);
  h.turn(0,0,20,[[-15,14,basalt],[-11,14,iron],[-9,11,oxide],[-8.3,11,voidBlack],[-7,8,coal]]);
  l.drum(fire,0,0,9.7,-8,-7.55,24);
  const sphere = [];
  for (let j=1; j<16; j++) {
    const a = Math.PI*j/16;
    sphere.push([-6.1*Math.cos(a),6.1*Math.sin(a),j<4 || j>12 ? red : j%4===0 ? spark : fire]);
  }
  l.turn(0,0,24,sphere);
  for (const k of sides) {
    const v = k*3.1;
    h.turn(0,0,32,[[v,6.6,scorched],[v,7.6,iron],[v+.62,7.6,oxide],[v+.62,6.6,voidBlack],[v,6.6]]);
  }
  for (let i=0; i<8; i++) {
    spoke(m,i*tau/8+.39,0,y);
    h.pier(i%2 ? coal : oxide,[-11,1.9,1.75,10],[-3,1.11,1.38,8.9],
      [3,1.04,1.02,8.8],[i%2 ? 10 : 7,.32,.5,6.1]);
    signal.box(fire,0,-.7,10.06,.38,5.2,.38);
  }
}

// A choir pipe has a recessed hot bore, two collars, a long slit and
// companion flues. Its height also sets the reach of its flying buttress.
function tower(m,a,d,base,height,w,main) {
  const {h,l,rand,signal} = m;
  spoke(m,a,d,base);
  const top = height, shoulder = top*.7, depth = w*.82;
  const skin = rand()<.4 ? oxide : iron;
  h.pier(basalt,[-4,w*1.35,depth*1.46],[top*.31,w*1.23,depth*1.14],
    [shoulder,w,depth],[top,w*.81,depth*.84]);
  h.pier(coal,[-2,w*1.42,depth*1.5],[top*.22,w*1.38,depth*1.34],[top*.51,w*.88,depth]);
  // Outer armour follows the taper on both the inward and outward faces.
  for (const s of sides) {
    h.pier(skin,[top*.21,w*.69,.93,s*depth*1.22],[shoulder,w*.64,.91,s*depth],
      [top-1,w*.52,.88,s*depth*.83],[top+1.6,w*.34,.57,s*depth*.68]);
    h.box(voidBlack,0,top*.58,s*(depth+.87),w*.47,top*.53,1.52);
    l.box(red,0,top*.595,s*(depth+1.69),w*.15,top*.47,.28);
    for (let j=0; j<4; j++) h.box(iron,0,top*.37+j*1.12,s*(depth+1.92),w*.54,.38,.38);
    const x = s*w*1.1, high = top*(.56+.42*rand()), r = w*.32;
    h.turn(x,0,10,[[-1,r*1.27,iron],[high*.51,r*1.14,oxide],[high*.58,r,coal],
      [high-1.6,r,iron],[high-.5,r*1.16,rust],[high,r*1.16,voidBlack]]);
    l.drum(fire,x,0,r*.78,high-.3,high+.11);
    for (let j=0; j<3; j++) {
      const y = high*(.61+.102*j);
      h.drum(j===1 ? oxide : iron,x,0,r*1.14,y,y+.53,10);
    }
    // Cooling slots just below the crown, with a second skin behind.
    h.box(coal,0,top*.906,s*(depth+.15),w*.88,.118*top,1.52);
    for (let j=-2; j<=2; j++) {
      h.box(voidBlack,j*w*.166,top*.904,s*(depth+.99),w*.12,.083*top,.28);
      signal.box(fire,j*w*.166,top*.919,s*(depth+1.17),w*.06,.031*top,.21);
    }
    for (let j=0; j<3; j++) {
      const z = (j-1)*1.32, y = high*(.32+.23*rand());
      h.drum(j===1 ? oxide : coal,x*1.27,z,.61,-1.7,y,7);
      signal.drum(red,x*1.27,z,.48,y-.12,y+.14,7);
    }
  }
  h.turn(0,0,12,[[top-2,w*.78,voidBlack],[top+.3,w*.79,iron],[top+.97,w*.68,oxide],
    [top+.97,w*.52,voidBlack],[top-.25,w*.51,basalt]]);
  l.drum(fire,0,0,w*.51,top+.05,top+.23,12);
  for (let j=0; j<3; j++) {
    const y = shoulder+j*1.34;
    h.box(j===1 ? oxide : coal,0,y,0,w*1.97,.81,depth*1.89);
    signal.box(fire,w*.994,y,0,.24,.31,depth);
    for (const s of sides) {
      h.box(iron,s*w*.68,y,0,w*.32,.67,2*depth+1.13);
      signal.box(spark,s*w*.68,y,depth+.64,w*.19,.28,.24);
    }
  }
  if (main || rand()<.52) mast(m,-w*.49,top,-w*.44,4+rand()*5);
  if (main) mast(m,w*.47,top,w*.4,4.2);

  const foot = 9+rand()*6;
  h.pier(iron,[m.space ? -5 : -10.6,w*.77,5,foot-2],[4,w*.61,3,foot-1],[top*.53,w*.38,1.8,depth]);
  h.pier(oxide,[-2,w*.31,2,foot+1],[4,w*.33,1.34,foot+1],[top*.44,w*.21,1,depth+2.6]);
  h.box(basalt,0,1.64,foot+2.63,w*.54,4.7,.58);
  for (let j=0; j<4; j++) {
    h.box(iron,0,.23+j*.93,foot+2.94,w*.49,.51,.36);
    signal.box(red,0,.64+j*.93,foot+3,w*.36,.24,.36);
  }
  for (const s of sides) {
    h.rod(iron,[s*w*.84,-1,foot],[s*w*.74,top*.47,depth*.67],.55,7);
    if (main || rand()>.48) cable(m,[s*w*.76,top*.68,depth*.52],[s*w*.84,1,foot],top*.19,.22);
  }
  // Chain the hit volumes up the shaft, omitting the thin mast.
  const count = main ? 4 : top>32 && m.extra>0 ? 3 : 2;
  if (count===3) m.extra--;
  for (let i=0; i<count; i++) hit(m,(i+.5)*top/count,i===0 ? 2 : 0,
    Math.max(w*(i===0 ? 1.53 : 1.1),top/count*.56));
}

// Radial loading lock. The spawn point sits beyond the lintel and over
// the unobstructed centre stripe of the apron.
function gate(m,a,d,y) {
  const {h,l,signal,rand} = m;
  spoke(m,a,d,y);
  const low = m.space ? -7.3 : -13.6/m.scale-y;
  hit(m,0,-9,9.6);
  m.bays.push(point(m,0,.31,2));
  h.pier(basalt,[low,11,10,-10],[-3.4,11.6,10.7,-10],[-2.8,10.8,10,-10]);
  h.box(voidBlack,0,0,-11,19.5,9.4,14);
  h.box(scorched,0,.1,-3.93,15.2,6.8,.51);
  for (let j=0; j<5; j++) {
    h.box(iron,0,-2.36+j*1.16,-3.49,14,1,.62);
    l.box(j%2 ? red : fire,0,-2.89+j*1.16,-3.16,13.8,.19,.3);
  }
  h.pier(coal,[3.2,11.2,10.6,-8.7],[5.3,11.2,10.7,-8.7],[7,9,8.2,-9.6]);
  h.box(oxide,0,4.62,1.72,14.4,2.1,1.46);
  l.box(fire,0,3.8,2.52,10.6,.36,.33);
  for (let i=0; i<6; i++) {
    h.box(iron,0,7.16,-14.5+i*1.76,10,.62,1.18);
    h.box(voidBlack,0,7.48,-14.5+i*1.76,7.8,.26,.56);
  }
  h.pier(iron,[-4.7,8.4,7.9,4],[-3.14,9.5,8.2,4]);
  h.pier(coal,[-3.35,7.9,7.4,4],[-2.83,7.8,7.4,4]);
  // Recessed service hatch and paired coolant manifolds under the lock.
  if (m.space) {
    h.drum(iron,0,-10,7.31,-8.6,-7.1,12);
    h.drum(voidBlack,0,-10,6.31,-8.94,-8.3,12);
    h.drum(oxide,0,-10,4.27,-9.6,-8.7,12);
    l.drum(red,0,-10,3.54,-9.85,-9.38,12);
    h.drum(basalt,0,-10,3.07,-10.26,-9.45,12);
    for (let j=-2; j<=2; j++) h.box(iron,j*1.43,-4.95,6,.86,1.32,10.43);
    for (const s of sides) {
      for (let j=0; j<3; j++) {
        const x = s*(6.85+j*1.26);
        h.rod(j===1 ? oxide : iron,[x,-7.61,-16],[x,-7.61,-2.36],.54,7);
        signal.box(spark,x,-8.21,-4,.59,.33,1.14);
      }
      h.rod(iron,[s*7,-7.16,-6],[s*6,-4.33,9],.82,8);
    }
  }
  for (const s of sides) {
    h.pier(iron,[-4,2.7,9.4,-7,s*8.97],[.8,2.23,9.5,-7,s*8.98],[5.7,2.47,9.3,-7,s*8.21]);
    h.box(oxide,s*8.51,.06,2.24,2.93,7.3,1.41);
    l.box(red,s*7.57,.1,3.05,.42,5.12,.36);
    h.box(iron,s*7.04,7.01,-8,2.22,1.44,11.42);
    for (let j=0; j<5; j++) {
      signal.box(spark,s*6.4,-2.71,1+j*2,.4,.32,1);
      h.box(nickel,s*4.8,-2.8,1+j*2,.37,.22,1.6);
      h.box(coal,s*8.88,-1.96+j*1.04,3,1.52,.5,.32);
      h.box(oxide,s*11.18,.32,-3-j*2.52,1.6,8.67,1.14);
    }
    if (rand()<.63) mast(m,s*7,7.59,-11,3.2+rand()*6);
  }
}

// A segmented induction ring, hung on the radial braces. The station's
// broad wheel carries projecting teeth and a second, finer collector.
function ring(m,y,r) {
  const {h,l,signal,space} = m, n = space ? 36 : 24;
  spoke(m,0,0,y);
  h.turn(0,0,n,[[-1.42,r-1.6,coal],[-1.42,r+1.6,basalt],[1,r+1.6,iron],
    [1.46,r+1,oxide],[1.46,r-1.6,voidBlack],[-1.42,r-1.6]]);
  const lip = (r+1.6)*Math.cos(Math.PI/n);
  for (let i=0; i<n; i++) {
    spoke(m,(i+.5)*tau/n,lip,y);
    const w = 2*lip*Math.tan(Math.PI/n);
    h.box(i%3 ? iron : oxide,0,0,.2,w*.91,3.54,1.17);
    h.box(voidBlack,0,.19,.88,w*.82,1.22,.33);
    l.box(i%3 ? red : fire,0,.16,1.12,w*.76,.39,.27);
    if (i%3===0) {
      h.box(coal,0,-1.31,-8,2.4,1.74,16.3);
      h.rod(oxide,[0,-1,-1],[0,-y+2,-lip+17],.55);
    }
    if (!space) continue;
    const length = i%3 ? 5 : 10;
    h.pier(i%3 ? coal : iron,[-2.2,2.6,2.8,-1],[2,2.4,2.6,0],[length,1.18,1.62,3]);
    signal.box(fire,0,length+.07,3,.68,.34,1.77);
    h.box(iron,0,-2.16,-5.7,1.12,1,6.52);
  }
  if (space) {
    spoke(m,0,0,y);
    h.turn(0,0,n,[[-2.6,r-8,iron],[-2.6,r-6.7,oxide],[-.7,r-6.7,iron],[-.7,r-8,coal],[-2.6,r-8]]);
  }
}

function foundation(m) {
  const {h,l,signal,scale} = m;
  const bottom = -14/scale;
  spoke(m,0);
  h.turn(0,0,24,[[bottom,29,basalt],[1,29,iron],[3,27,coal],[6.3,27,voidBlack],
    [7.6,26,iron],[9.2,24,coal],[11.3,23,iron],[13,21,basalt]]);
  hit(m,-1,0,23);
  for (let i=0; i<24; i++) {
    spoke(m,(i+.5)*tau/24);
    const z = 31+m.rand()*3.5;
    h.pier(i%3 ? coal : iron,[bottom+.17+i*.06,4.2,6.2,z-5],[1.4,3.86,5,z-5],[6.38,3.21,4.24,24]);
    h.box(iron,0,2.9,z-2.7,4.37,4.72,2.23);
    l.box(red,0,7,26.86,5.96,.43,.65);
    h.box(i%3 ? basalt : oxide,0,9.97,22.7,5.54,3.54,2.14);
    for (let j=-1; j<=1; j++) {
      h.box(iron,j*1.52,10.05,23.98,.98,2.77,.68);
      signal.box(spark,j*1.52,10.74,24.45,.42,.46,.32);
    }
  }
  furnace(m,27);
}

// Exhaust bells point down the negative axis. Longitudinal ribs bind
// each bank to the central pressure vessel.
function drive(m,a,d,bottom) {
  const {h,heat,signal} = m;
  spoke(m,a,d);
  hit(m,(bottom-6)/2,0,13);
  h.turn(0,0,16,[[bottom,6.8,iron],[bottom,8.4,coal],[bottom+6,7.53,oxide],
    [bottom+7,8.32,iron],[bottom+11,8.32,basalt],[bottom+13,9.1,coal],
    [-10,9.1,iron],[-6,7.35,oxide],[-3,6,basalt],[-3,4,voidBlack],
    [bottom+7,4,voidBlack],[bottom,6.8]]);
  heat.drum(fire,0,0,5.9,bottom+3,bottom+5,16);
  h.drum(voidBlack,0,0,3.27,bottom+1,bottom+4,12);
  heat.drum(spark,0,0,2.14,bottom+.72,bottom+2,12);
  for (let i=0; i<10; i++) {
    const x = Math.sin(i*tau/10), z = Math.cos(i*tau/10);
    h.drum(i%3 ? iron : oxide,x*8.9,z*8.9,.87,bottom+10,-9,6);
    signal.drum(red,x*8.9,z*8.9,.99,bottom+12,bottom+13,6);
    h.rod(iron,[x*8.57,bottom+.47,z*8.57],[x*7.61,bottom+6,z*7.61],.46);
  }
  h.pier(iron,[bottom+6,2,2,7],[-13,4,7,12],[-5,4,5,12]);
  h.pier(oxide,[bottom+9,1,1,9],[-12,2.3,4,16],[-6,2,2,17]);
  for (const s of sides) {
    for (let j=0; j<3; j++) {
      const x = s*(3.74+j*1.33);
      h.rod(j===1 ? oxide : iron,[x,bottom+9,6],[x,-14,12.41],.54,7);
      h.drum(coal,x,11,.72,-16,-11,7);
    }
    cable(m,[s*6,bottom+8,4],[s*6,-12,14],4,.31);
  }
}

function station(m,offset) {
  const {h,l,signal,rand} = m;
  spoke(m,0);
  h.turn(0,0,16,[[-36,7,iron],[-32,11,coal],[-19,15,oxide],[-16,22,iron],
    [-13,25,basalt],[-6,25,coal],[1,21,iron],[4,16,voidBlack]]);
  hit(m,-20,0,16);
  hit(m,-4,0,20);
  h.drum(coal,0,0,6.43,-37,-35,12);
  h.drum(oxide,0,0,4.84,-38,-36.8,12);
  l.drum(red,0,0,3.86,-38.24,-37.4,12);
  h.drum(basalt,0,0,3.24,-38.89,-38,12);
  for (let i=0; i<10; i++) {
    spoke(m,i*tau/10,5.55);
    h.drum(iron,0,0,.69,-39.27,-36.41,6);
    signal.drum(fire,0,0,.41,-39.48,-38.92,6);
  }
  for (let i=0; i<4; i++) drive(m,offset+i*tau/4,15,-38-rand()*10);
  for (let i=0; i<16; i++) {
    spoke(m,(i+.5)*tau/16);
    h.pier(i%2 ? iron : coal,[-14,4.3,6,21],[-7,4.9,6.5,23],[.5,3.87,5,21],[4,3,4,17]);
    h.box(oxide,0,-8.4,29.3,6.8,3.1,1.1);
    l.box(red,0,-8.47,30,5.67,.67,.4);
    for (let j=-1; j<=1; j++) {
      h.drum(iron,j*2.15,24.8,.89,-8,2.27,8);
      signal.drum(fire,j*2.15,24.8,.65,2.12,2.43,8);
    }
  }
  furnace(m,18);
}

function layout(m) {
  const {space,rand} = m;
  const angle = rand()*tau, count = 2+Math.floor(rand()*3);
  const towers = (space ? 3 : 4)+Math.floor(rand()*3), wheel = rand()<.55;
  if (space) station(m,angle+.67);
  else foundation(m);

  for (let i=0; i<count; i++) {
    const a = angle+tau*i/count+(rand()-.5)*.29;
    gate(m,a,space ? 38+rand()*4 : 35+rand()*4,space ? -5.7 : 6);
  }

  // Leave one quadrant open in front of the heart. The high pipe can
  // occupy either shoulder or the back of the crescent.
  const leader = Math.floor(rand()*towers), span = 4.12+rand()*.63;
  const base = space ? 0 : 10, anchors = [], perimeter = [];
  // Reserve two spheres per shaft and four for the tallest.
  m.extra = 24-m.solids.length-2*towers-2;
  for (let i=0; i<towers; i++) {
    const main = i===leader, a = angle+Math.PI+span*(i/(towers-1)-.5)+(rand()-.5)*.13;
    const d = 14.8+rand()*5.4;
    const height = main ? (space ? 40+rand()*12 : 49+rand()*21) : 14+rand()*(space ? 21 : 29);
    tower(m,a,d,base,height,main ? 6.4 : 3.3+rand()*1.8,main);
    anchors.push({x:d*Math.sin(a),z:d*Math.cos(a),y:base+height*.81});
    if (space && !wheel) {
      spoke(m,a);
      const end = 39+rand()*9;
      m.h.pier(iron,[-6,4.2,7,25],[3,3.5,11,30],[11,2.23,5,end-4],[21,1,1.7,end]);
      m.h.rod(oxide,[0,3,22],[0,20,end],1.28);
      cable(m,[0,height*.75,d],[0,17,end-1],8,.39);
      m.l.box(red,0,21.13,end,1.05,.48,2.4);
      perimeter.push(point(m,0,7,end-6));
    }
  }
  spoke(m,0);
  for (let i=1; i<towers; i++) {
    const a = anchors[i-1], b = anchors[i];
    for (const s of sides) {
      cable(m,[a.x,a.y+s,a.z],[b.x,b.y+s,b.z],6+s*1.25,.19);
    }
  }
  // Fill the widest gaps between the gate and tower hit volumes first.
  // Thin wheel segments and antennae are deliberately clear for flight.
  for (let i=0; i<24; i++) {
    spoke(m,i*tau/24,space ? 23 : 24,space ? -7 : 1);
    perimeter.push(point(m,0,0,0));
  }
  while (m.solids.length<24) {
    let best, clearance = 0;
    for (const p of perimeter) {
      let gap = Infinity;
      for (const s of m.solids) gap = Math.min(gap,s.p.distanceTo(p)-s.r);
      if (gap>clearance) { best = p; clearance = gap; }
    }
    if (clearance<m.scale) break;
    m.solids.push({p:best,r:8*m.scale});
  }
  if (wheel) ring(m,space ? 10 : 21+rand()*7,space ? 40 : 27);
}

export function buildOutpost(kind,seed) {
  const space = kind==='space', rand = random(seed), root = new T.Group(), frame = {};
  root.name = 'Cinder Choir '+kind;
  const scale = space ? 3.26+rand()*.39 : .94+rand()*.09;
  const m = {space,rand,root,scale,frame,radiusSq:0,solids:[],bays:[],
    h:new Batch(frame),l:new Batch(frame),signal:new Batch(frame),heat:new Batch(frame)};
  layout(m);
  const paint = new T.MeshStandardMaterial({vertexColors:true,metalness:.39,roughness:.52});
  const lamps = new T.MeshBasicMaterial({vertexColors:true});
  m.h.bake(m,'armour',paint);
  m.l.bake(m,'furnace',lamps);
  const signal = m.signal.bake(m,'running lights',lamps);
  const heat = space && m.heat.bake(m,'drive',lamps).geometry.attributes.color;
  const fuel = heat && heat.array.slice();
  const {solids,bays,core} = m;
  let radius = Math.sqrt(m.radiusSq);
  for (const {p,r} of solids) radius = Math.max(radius,p.length()+r);

  function update(t,{hp=1,alert=0,dead=false}={}) {
    paint.color.setScalar(dead ? .14 : 1);
    lamps.color.setScalar(dead ? 0 : 1.64+alert*(1.5+.54*Math.sin(t*7)));
    signal.visible = !dead && (hp>=.5 || Math.sin(t*37)+Math.sin(t*61)<hp*3-1.3);
    if (heat) {
      const power = .13+alert*3.1;
      for (let i=0; i<fuel.length; i++) heat.array[i] = fuel[i]*power;
      heat.needsUpdate = true;
    }
  }
  update(0);
  return {root,radius,solids,bays,core,update};
}
