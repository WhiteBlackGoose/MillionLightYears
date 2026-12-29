// Player craft. Nose -Z, up +Y. Shop dimensions in mm, flight data in metres.
import * as T from 'three';

const sides = [-1,1], tau = 2*Math.PI;
const ink = 0x101822, graphite = 0x293440, steel = 0x536372, alloy = 0xa2b1b8;
const enamel = 0xeeeede, pearl = 0xc6d0cc, orange = 0xf65a10, gold = 0xf3ae44;
const lens = 0x09435d, ice = 0x27dbff;
const paint = new T.MeshStandardMaterial({vertexColors:true, metalness:.29, roughness:.37});
const cache = new Map();

class Batch {
  positions = [];
  colors = [];
  indices = [];
  tint = new T.Color();

  vertices(c, points) {
    const start = this.positions.length/3, {r,g,b} = this.tint.setHex(c);
    for (const p of points) {
      this.positions.push(...p);
      this.colors.push(r,g,b);
    }
    return start;
  }

  face(c, points) {
    const j = this.vertices(c,points);
    for (let i=2; i<points.length; i++) this.indices.push(j,j+i-1,j+i);
  }

  solid(c, ...rings) {
    this.face(c,rings[0].slice().reverse());
    for (let k=1; k<rings.length; k++) {
      const a = rings[k-1], b = rings[k];
      for (let i=0; i<a.length; i++) {
        const j = (i+1)%a.length;
        this.face(c,[a[i],a[j],b[j],b[i]]);
      }
    }
    this.face(c,rings.at(-1));
  }

  box(c,x,y,z,w,h,d) {
    this.solid(c,...[z-d/2,z+d/2].map(v => [
      [x-w/2,y-h/2,v],[x+w/2,y-h/2,v],[x+w/2,y+h/2,v],[x-w/2,y+h/2,v]
    ]));
  }

  // Cross sections from nose to tail: z, half width, half height, y, x.
  shell(c,...sections) {
    this.solid(c,...sections.map(([z,w,h,y=0,x=0]) => [
      [-.68*w,-h],[.68*w,-h],[w,-.53*h],[w,.53*h],
      [.68*w,h],[-.68*w,h],[-w,.53*h],[-w,-.53*h]
    ].map(([u,v]) => [x+u,y+v,z])));
  }

  // Smooth around the circumference, hard across each shoulder. Each
  // stop gives the colour of the strip leading to the next stop.
  turn(x,y,z,axis,n,stops) {
    let a, color;
    for (const [d,r,c] of stops) {
      const b = [];
      for (let i=0; i<n; i++) {
        const u = r*Math.cos(tau*i/n), v = r*Math.sin(tau*i/n);
        b.push(axis==='y' ? [x+v,y+d,z+u] : axis==='x' ? [x+d,y+u,z+v] : [x+u,y+v,z+d]);
      }
      if (a) {
        const j = this.vertices(color,a), k = this.vertices(color,b);
        for (let i=0; i<n; i++) {
          const l = (i+1)%n;
          this.indices.push(j+i,j+l,k+l,j+i,k+l,k+i);
        }
      } else if (d!==stops.at(-1)[0] || r!==stops.at(-1)[1]) this.face(c,b.slice().reverse());
      a = b;
      color = c;
    }
    if (stops.at(-1)[2]!==undefined) this.face(color,a);
  }

  drum(c,x,y,z,r,d,axis='z',n=12) {
    this.turn(x,y,z,axis,n,[[-d/2,r,c],[d/2,r,c]]);
  }

  bake(root,name,material,count) {
    const g = new T.BufferGeometry();
    g.setIndex(this.indices);
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.scale(.001,.001,.001);
    if (material===paint) g.computeVertexNormals();
    const mesh = count ? new T.InstancedMesh(g,material,count) : new T.Mesh(g,material);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  }
}

function screw(h,x,y,z,r) {
  h.drum(steel,x,y,z,r,r*.44,'y',8);
  h.drum(ink,x,y+r*.24,z,r*.49,r*.18,'y',6);
}

// Nested optical coatings, iris and an illuminated retaining ring.
function eye({h,l},x,y,z,r) {
  h.turn(x,y,z,'z',32,[
    [0,.45*r,lens],[.08*r,.64*r,ink],[.14*r,.91*r,steel],
    [.23*r,r,graphite],[.79*r,r,ink]
  ]);
  l.turn(x,y,z,'z',32,[
    [.095*r,.69*r,ice],[.095*r,.84*r,ice],[.18*r,.84*r,ice],[.095*r,.69*r]
  ]);
  h.drum(ink,x,y,z-.02*r,.31*r,.075*r,'z',24);
  l.drum(ice,x,y,z-.062*r,.16*r,.026*r);
  l.drum(enamel,x-.21*r,y+.21*r,z-.021*r,.073*r,.05*r);
}

function cannon(m,x,y,z,r) {
  const {h} = m;
  h.turn(x,y,z,'z',16,[
    [.5*r,.56*r,ink],[0,.56*r,alloy],[0,1.04*r,steel],[.26*r,1.19*r,ink],[1.8*r,1.19*r,steel],
    [2*r,.82*r,graphite],[5*r,.82*r,alloy],[5.3*r,1.31*r,steel],
    [7*r,1.31*r,graphite],[7.3*r,1.67*r,ink],[12*r,1.67*r,ink]
  ]);
  h.drum(orange,x,y,z+1.54*r,1.22*r,.24*r);
  for (let i=0; i<3; i++) h.drum(steel,x,y,z+(8+i)*r,1.79*r,.44*r);
  m.muzzles.push(new T.Vector3(x,y,z).multiplyScalar(.001));
}

// A split racing fairing with a single underslung needle gun. The rear
// fan pair rides higher and wider to clear the front pair's wake.
function interceptor(m) {
  const {h,l,moving} = m;
  h.shell(graphite,[-290,69,55],[-123,105,73],[136,84,66,8],[287,36,32,28]);
  h.shell(enamel,[-293,62,18,46],[-188,102,39,55],[-58,95,34,65]);
  h.shell(orange,[-52,96,32,65],[2,93,33,65]);
  h.shell(enamel,[7,92,32,65],[128,82,30,59],[273,39,22,44]);
  h.shell(orange,[-287,12,10,57],[-187,24,17,81],[-55,22,16,87]);
  h.shell(ink,[49,43,9,91],[150,36,10,80],[241,22,9,68]);
  for (let i=0; i<6; i++) h.box(steel,0,101-i*3,70+i*26,69-i*6,7,10);
  h.shell(pearl,[-268,44,21,-57],[-97,78,23,-59],[204,47,19,-28]);
  h.shell(ink,[-174,34,10,-76],[-89,43,12,-77],[119,31,9,-56]);
  for (let i=0; i<6; i++) h.box(steel,0,-89+3*i,-83+i*29,68-3*i,8,13);
  l.box(orange,0,-66,104,30,7,10);
  eye(m,0,0,-332,58);
  m.camera = new T.Vector3(0,0,-.339);
  cannon(m,0,-78,-328,10);
  for (const s of sides) {
    h.shell(orange,[-276,8,19,-4,s*67],[-161,17,27,1,s*101],[-36,11,18,7,s*102]);
    l.box(ice,s*69,6,-277,8,17,5);
    h.shell(ink,[126,8,22,51,s*59],[272,6,47,84,s*71],[295,4,36,93,s*73]);
    h.shell(orange,[210,7,8,101,s*67],[277,7,11,124,s*72],[297,4,5,129,s*73]);
    l.box(orange,s*23,24,287,19,10,6);
    for (const k of sides) {
      const x = s*(k<0 ? 280 : 303), z = k*177, y = k*26;
      h.shell(graphite,[z-94,51,14,y,s*106],[z-29,65,22,y,s*105],[z+77,52,15,y,s*116]);
      h.shell(pearl,[z-63,39,9,y+16,s*111],[z-24,51,12,y+17,s*113],[z+37,40,9,y+16,s*114]);
      screw(h,s*122,y+29,z-23,7);
      h.box(orange,s*117,y-21,z-16,70,7,19);
      h.turn(x,y,z,'y',32,[
        [-42,115,steel],[-42,132,graphite],[-32,144,ink],[-16,145,enamel],
        [25,147,enamel],[39,137,orange],[39,116,graphite],[29,110,ink],[-42,115]
      ]);
      for (let i=0; i<4; i++) {
        const a = i*tau/4, u = Math.sin(a), v = Math.cos(a);
        h.box(steel,x+65*u,y-28,z+65*v,14+98*Math.abs(u),9,14+98*Math.abs(v));
        screw(h,x+127*u,y+40,z+127*v,5);
      }
      h.drum(ink,x,y-23,z,36,36,'y',16);
      l.drum(ice,x,y-43,z,26,6,'y',16);
      l.box(ice,x+s*145,y+4,z,4,10,43);
      for (const j of sides) {
        h.box(graphite,x+s*141,y+4,z+34*j,8,29,9);
        h.box(steel,x+s*139,y+4,z+48*j,7,29,5);
      }
      m.mounts.push(new T.Vector3(x,y,z).multiplyScalar(.001));
      m.engines.push({p:new T.Vector3(x,y-46,z).multiplyScalar(.001),r:.11});
    }
  }
  moving.turn(0,0,0,'y',20,[[-11,33,steel],[21,33,orange],[29,25,enamel],[32,19,graphite]]);
  for (let i=0; i<8; i++) {
    const a = tau*i/8, u = Math.cos(a), v = Math.sin(a);
    const blade = (r,d,w) => [[d-w,9],[d+w,-6],[d+w,-1],[d-w,14]]
      .map(([b,y]) => [r*u-b*v,y,r*v+b*u]).reverse();
    moving.solid(steel,blade(27,0,9),blade(82,12,17),blade(102,25,11));
  }
}

// Seven recessed launch tubes in each armoured cassette.
function pod({h,l},x) {
  h.shell(graphite,[-678,166,154,149,x],[-607,179,164,149,x],[53,158,132,154,x]);
  h.shell(enamel,[-634,183,170,149,x],[-323,187,172,149,x]);
  h.shell(orange,[-312,187,172,149,x],[-220,186,170,149,x]);
  h.shell(pearl,[-208,184,169,149,x],[46,172,149,155,x],[89,147,115,158,x]);
  h.box(ink,x,323,-479,129,11,238);
  for (let i=0; i<6; i++) h.box(steel,x,331,-564+i*34,114,10,17);
  for (const s of sides) {
    screw(h,x+s*96,320,-580,11);
    screw(h,x+s*96,322,-369,11);
    l.box(ice,x+s*84,265,-680,38,10,8);
  }
  for (let i=0; i<7; i++) {
    const a = tau*i/6, r = i===6 ? 0 : 99, u = x+r*Math.cos(a), v = 149+r*Math.sin(a);
    h.turn(u,v,-691,'z',16,[[0,35,alloy],[0,45,steel],[18,46,ink]]);
    h.drum(ink,u,v,-693,36,7,'z',16);
    h.turn(u,v,-716,'z',12,[[0,12,orange],[14,24,graphite],[26,27,ink]]);
  }
}

// Four trunnions carry identical vectoring nacelles. Local +Z is exhaust.
function nacelle({moving:h,heat}) {
  h.turn(0,0,0,'z',32,[
    [-323,148,steel],[-323,177,orange],[-309,193,enamel],[-275,208,enamel],
    [-56,220,graphite],[-38,217,ink],[61,217,steel],[79,210,pearl],
    [183,201,orange],[215,194,graphite],[235,176,steel],[326,154,alloy],
    [333,133,ink],[209,109,graphite],[-250,126,ink],[-323,148]
  ]);
  h.drum(ink,0,0,-238,134,48,'z',24);
  h.turn(0,0,0,'z',20,[[-316,34,gold],[-307,51,steel],[-254,65,ink]]);
  for (let i=0; i<12; i++) {
    const a = tau*i/12;
    const point = (r,b,z) => [r*Math.cos(a+b),r*Math.sin(a+b),z];
    h.solid(steel,...[[-286,52],[-272,131]].map(([z,r]) => [
      point(r,-.19,z),point(r,.17,z+14),point(r,.17,z+22),point(r,-.19,z+8)
    ]));
    h.solid(i%3 ? graphite : steel,...[[-26,215],[49,215]].map(([z,r]) => [
      point(r,-.19,z),point(r+10,-.18,z),point(r+10,.18,z),point(r,.19,z)
    ]));
    h.solid(graphite,...[[227,175],[309,155]].map(([z,r]) => [
      point(r,-.2,z),point(r+12,-.2,z),point(r+12,.2,z),point(r,.2,z)
    ]));
  }
  h.drum(gold,0,0,-82,221,15,'z',32);
  for (const s of sides) {
    h.box(graphite,0,s*214,-174,94,12,123);
    for (let i=0; i<4; i++) h.box(steel,0,s*221,-216+28*i,79,6,14);
    h.box(orange,s*214,0,-173,13,75,136);
    h.box(ink,s*221,0,-163,8,48,103);
    heat.box(ice,s*225,0,-159,4,15,66);
  }
  heat.drum(ice,0,0,228,121,22,'z',32);
  h.drum(ink,0,0,245,65,38,'z',20);
  heat.drum(enamel,0,0,263,44,9,'z',20);
  heat.drum(ice,0,0,-318,22,7,'z',16);
}

function gunship(m) {
  const {h,l} = m;
  h.shell(graphite,[-787,171,135],[-445,353,216],[314,372,205,18],[820,207,144,61]);
  h.shell(enamel,[-797,168,53,117],[-546,277,94,152],[-84,318,101,172]);
  h.shell(orange,[-74,316,106,167],[112,316,104,161]);
  h.shell(pearl,[124,315,104,159],[501,263,93,154],[829,204,62,125]);
  h.shell(orange,[-801,39,24,154],[-545,79,31,223],[-92,92,28,253]);
  h.shell(ink,[198,148,31,239],[476,132,26,228],[776,91,29,177]);
  for (let i=0; i<8; i++) h.box(steel,0,276-i*7.7,242+i*62,264-i*13,18,28);
  h.shell(graphite,[759,189,108,52],[928,153,87,74],[987,109,66,79]);
  h.shell(enamel,[785,181,41,131],[912,165,37,141],[998,121,22,121]);
  h.shell(orange,[838,48,21,159],[927,49,21,158],[996,31,11,139]);
  l.box(ice,0,62,988,121,18,8);
  h.shell(steel,[-727,148,66,-93],[-475,294,69,-180],[427,285,53,-154],[729,165,68,-79]);
  h.shell(graphite,[-569,128,26,-201],[-458,172,34,-239],[293,151,35,-207],[527,90,18,-165]);
  h.shell(pearl,[-497,79,18,-260],[-359,148,23,-259],[-12,136,18,-244]);
  h.box(orange,0,-282,-351,205,15,53);
  for (let i=0; i<7; i++) h.box(steel,0,-262+3*i,41+i*43,207-i*5,12,21);
  // Ball turret, pitch bearings, and two ranging apertures.
  h.drum(ink,0,-2,-781,125,345,'x',24);
  h.turn(0,-2,-783,'z',32,[[-151,94,steel],[-118,140,graphite],[-63,166,ink],
    [0,178,steel],[103,147,graphite],[163,72,ink]]);
  eye(m,0,0,-990,119);
  m.camera = new T.Vector3(0,0,-1.005);
  for (const s of sides) {
    h.drum(gold,s*163,-2,-781,96,32,'x',24);
    h.shell(pearl,[-846,35,76,-2,s*184],[-768,51,133,0,s*198],[-502,69,114,0,s*234]);
    l.box(ice,s*184,4,-847,22,71,9);
    h.shell(graphite,[-733,76,71,-158,s*256],[-579,100,98,-151,s*273],[99,113,68,-129,s*289]);
    h.shell(pearl,[-667,87,50,-204,s*265],[-504,97,48,-219,s*272],[-87,108,36,-176,s*283]);
    cannon(m,s*256,-159,-986,36);
    pod(m,s*508);
    h.shell(steel,[-293,48,27,-65,s*523],[151,72,37,-71,s*507],[482,51,28,-42,s*459]);
    h.shell(orange,[-231,32,14,-88,s*523],[-97,39,18,-93,s*520]);
    for (let i=0; i<5; i++) h.box(ink,s*511,-104-i,3+i*31,90,12,17);
    for (let i=0; i<4; i++) h.box(gold,s*273,-262+i*4,-492+i*48,91,16,19);
    h.shell(ink,[-329,137,73,4,s*543],[268,141,96,18,s*511],[705,76,57,54,s*411]);
    h.shell(enamel,[134,132,83,56,s*519],[367,121,99,66,s*492],[691,72,61,73,s*424]);
    h.shell(orange,[327,45,51,127,s*487],[656,29,72,272,s*573],[731,24,52,285,s*593]);
    h.shell(graphite,[412,35,63,102,s*496],[648,32,113,195,s*557],[779,17,111,225,s*597]);
    l.box(ice,s*597,286,777,18,62,12);
    h.drum(ink,s*142,64,873,52,124,'z',24);
    l.drum(orange,s*142,64,936,38,10,'z',24);
    for (const k of sides) {
      const x = 975*s, y = k*117, z = k<0 ? -442 : 560;
      h.shell(steel,[z-155,136,35,y,s*556],[z-67,304,68,y,s*531],[z+134,174,42,y,s*519]);
      h.drum(graphite,s*718,y,z,111,216,'x',20);
      h.drum(gold,s*735,y,z,115,32,'x',20);
      h.shell(enamel,[z-108,72,21,y+49,s*612],[z-55,116,31,y+55,s*603],[z+99,86,33,y+47,s*586]);
      m.mounts.push(new T.Vector3(x,y,z).multiplyScalar(.001));
    }
    for (let i=0; i<4; i++) screw(h,132*s,251+i*6,-494+116*i,12);
  }
  nacelle(m);
}

function assemble(kind) {
  const root = new T.Group(), small = kind==='small';
  root.name = kind;
  const m = {root,mounts:[],muzzles:[],engines:[],h:new Batch(),l:new Batch(),moving:new Batch(),heat:new Batch()};
  if (small) interceptor(m);
  else gunship(m);
  const lamps = new T.MeshBasicMaterial({vertexColors:true});
  m.h.bake(root,'shell',paint);
  m.l.bake(root,'optics',lamps);
  m.moving.bake(root,'motors',paint,4);
  if (!small) m.heat.bake(root,'exhaust',lamps,4);

  // The maximum over a full turn about each bearing also covers all
  // intermediate positions between updates.
  let radius = 0;
  const p = new T.Vector3();
  for (const mesh of root.children) {
    const pos = mesh.geometry.attributes.position;
    for (let i=0; i<pos.count; i++) {
      p.fromBufferAttribute(pos,i);
      if (!mesh.isInstancedMesh) radius = Math.max(radius,p.length());
      else for (const q of m.mounts) {
        radius = Math.max(radius,small ?
          Math.hypot(p.y+q.y,Math.hypot(p.x,p.z)+Math.hypot(q.x,q.z)) :
          Math.hypot(p.x+q.x,Math.hypot(p.y,p.z)+Math.hypot(q.y,q.z)));
      }
    }
  }
  for (const mesh of root.children) {
    if (mesh.isInstancedMesh) mesh.boundingSphere = new T.Sphere(new T.Vector3(),radius);
  }
  const model = {root,radius,mounts:m.mounts,camera:m.camera,muzzles:m.muzzles,engines:m.engines};
  cache.set(kind,model);
  return model;
}

export function buildDrone(kind) {
  const model = cache.get(kind) || assemble(kind), root = model.root.clone();
  const camera = model.camera.clone(), muzzles = model.muzzles.map(p => p.clone());
  const motors = root.getObjectByName('motors'), exhaust = root.getObjectByName('exhaust');
  const optics = root.getObjectByName('optics');
  const lamps = optics.material = optics.material.clone();
  if (exhaust) exhaust.material = lamps;
  const engines = model.mounts.map((p,i) => exhaust ?
    {p:p.clone(),r:.133} : {p:model.engines[i].p.clone(),r:model.engines[i].r});
  const rotors = model.mounts.map(p => {
    const pivot = new T.Object3D();
    pivot.position.copy(p);
    return pivot;
  });

  let last = 0, spin = 0;
  function update(t,{thrust=0,boost=0}={}) {
    spin = (spin+(t-last)*(19+63*thrust+50*boost))%tau;
    last = t;
    lamps.color.setScalar(1.7+thrust*1.6+boost*4);
    for (let i=0; i<4; i++) {
      const pivot = rotors[i];
      if (exhaust) pivot.rotation.x = .99-.66*thrust-.28*boost;
      else pivot.rotation.y = (i===1 || i===2 ? -1 : 1)*spin;
      pivot.updateMatrix();
      motors.setMatrixAt(i,pivot.matrix);
      if (exhaust) {
        exhaust.setMatrixAt(i,pivot.matrix);
        engines[i].p.set(0,0,.333).applyMatrix4(pivot.matrix);
      }
    }
    motors.instanceMatrix.needsUpdate = true;
    if (exhaust) exhaust.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return {root,radius:model.radius,camera,muzzles,engines,rotors,update};
}
