// Furniture in metres. Local +Z faces the room, +Y is up.
import { BufferGeometry, Float32BufferAttribute, SphereGeometry, Vector3, Quaternion } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { of, CLOTH } from '../station/surface.js';
import { at, TEAM, PAL } from '../versus/forge.js';

const { black, dark, grey, steel, white, cloth, gold, orange, copper, ice, blue, warm, green, red } = PAL;
const walnut = 0x53332d, oak = 0xb7784c, honey = 0xe9ac68, ivory = 0xffedcf, ink = 0x14223c;
const pine = 0x206055, jade = 0x40a575, lime = 0x9aca60, mint = 0x65ffe1;
const rose = 0xff7190, plum = 0x613766, violet = 0xad84ff, sea = 0x1678a1;
const sides = [-1, 1], pi = Math.PI, half = pi / 2;
const loop = (n, fn) => Array.from({ length: n }, (_, i) => fn(i * 2 * pi / n, i));

// Small parts use explicit facet counts. All transforms, including nonuniform
// scales, go through Kit so normals and the player's paint mask survive batching.
// The player's colour, woven; and white bed linen.
const WOVEN = of(CLOTH, TEAM), linen = of(CLOTH, ivory);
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
  function pad(x,y,z,w,h,d,c,r = .045) {
    r = Math.min(r,w*.4,h*.45,d*.45);
    k.put(new RoundedBoxGeometry(w,h,d,r > .03 ? 3 : 2,r), place(x,y,z), c);
  }
  // A stuffed cushion: full in the middle, pinched along the seam.
  function pillow(w,h,d,c) {
    const g = new SphereGeometry(1,28,18), p = g.attributes.position;
    const full = v => Math.sign(v)*Math.abs(v)**.55;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      p.setXYZ(i,full(x)*w*.5,full(y)*h*.5,z*d*.5);
    }
    g.computeVertexNormals();
    k.put(g, place(0,0,0), c);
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
  function oval(x,y,z,a,b,d,c,n = 8,e = 0) {
    n = sides_(n, Math.max(a,b,d) * size);
    k.put(new SphereGeometry(1,n,Math.ceil(n/2)).scale(a,b,d), place(x,y,z), c,e);
  }
  function rod(a,b,r,c,e = 0,tip = r,n = 6) {
    if (n > 4) n = Math.max(r,tip) * size > .012 ? 12 : 8;
    const p = new Vector3(...a), q = new Vector3(...b), axis = q.clone().sub(p);
    const m = at();
    m.makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),axis.clone().normalize()));
    m.setPosition(p.lerp(q,.5));
    k.cyl(base.clone().multiply(m), r,tip,axis.length(),c,e,n);
  }
  function wire(points,r,c,e = 0) {
    for (let i = 1; i < points.length; i++) rod(points[i-1],points[i],r,c,e,r,6);
  }
  return { sub, scale, box, pad, pillow, mark, faces, quad, turn, oval, rod, wire };
}

function legs(f,x,z,h,r,c = walnut, splay = .035) {
  for (const s of sides) for (const u of sides) {
    const a = s*x, b = u*z;
    f.rod([a,.022,b],[s*(x-splay),h,u*(z-splay)],r*.72,c,0,r);
    f.sub(a,.012,b).turn(6,[-.012,0],[-.012,r*.82,dark],[.042,r*.84,gold],[.042,0,gold]);
  }
}

function lounge(f,sofa) {
  const w = sofa ? 2.1 : .95, h = sofa ? .85 : .95, z = sofa ? .475 : .45;
  legs(f,w/2-.117,z-.11,.22,.056);
  f.pad(0,.224,0,w-.048,.188,z*2-.048,walnut,.046);
  f.box(0,.259,z-.023,w-.22,.019,.045,honey);
  const count = sofa ? 3 : 1, span = (w-.32)/count;
  for (let i = 0; i < count; i++) {
    const x = (i-(count-1)/2)*span;
    f.pad(x,.36,.076,span-.012,.14,z*2-.18,WOVEN,.052);
    const back = f.sub(x,(h+.31)/2,-z+.144,-.135);
    back.pad(0,0,0,span-.011,h-.31,.215,WOVEN,.08);
    back.box(0,.104,.104,span-.119,.014,.049,ivory);
    for (const s of sides) back.oval(.126*s,-.013,.11,.016,.016,.011,gold,6);
    f.box(x,.359,z-.016,span-.106,.012,.05,cloth);
  }
  for (const s of sides) {
    const x = s*(w/2-.081);
    f.pad(x,.447,-.01,.162,.443,2*z-.024,WOVEN,.058);
    f.box(x,.488,z-.034,.081,.217,.078,oak);
    f.mark(x,.54,z+.028,.036,.036,gold,0,pi/4);
    if (sofa) {
      const pillow = f.sub(s*.714,.577,-.052,-.21,0,-s*.2);
      pillow.pillow(.33,.34,.2,s < 0 ? of(CLOTH,honey) : linen);
      pillow.mark(0,0,.103,.119,.119,s < 0 ? ivory : oak,0,pi/4);
    }
  }
}

function pedestal(f,h,r) {
  f.scale(r,h,r).turn(12,[0,0],[0,1,dark],[.074,1,walnut],[.12,.87,gold],
    [.19,.42,TEAM],[.31,.26,walnut],[.71,.26,TEAM],[.76,.29,gold],
    [.94,.63,walnut],[1,.68,dark],[1,0,dark]);
}

function drawer(f,x,y,z,w,h,c = TEAM) {
  f.box(x,y,z,w,h,.064,c);
  f.box(x,y+.045,z+.054,w*.39,.036,.064,gold);
  f.mark(x,y-.025,z+.054,w*.34,.016,walnut);
}

function bed(f,double,bunk) {
  const w = double ? 1.9 : 1.1, d = double ? 2.15 : 2.1;
  if (bunk) {
    for (const s of sides) for (const t of sides) {
      f.box(s*.5,.95,t*.982,.087,1.9,.095,walnut);
      f.box(s*.5,1.815,t*.993,.104,.047,.11,gold);
    }
    for (const z of [.35,.8]) f.box(.527,.843,z,.054,1.686,.057,oak);
    for (let i = 0; i < 6; i++) f.box(.527,.2+i*.253,.575,.047,.046,.483,honey);
    for (const s of sides) f.box(-.5,1.66+s*.094,0,.066,.089,1.99,oak);
    f.box(.482,1.702,-.35,.064,.175,1.35,TEAM);
    f.box(.48,1.59,.313,.08,.51,.08,walnut);
  } else {
    legs(f,w/2-.107,d/2-.11,.3,.065);
    const top = double ? 1.1 : .9;
    f.pad(0,top/2+.083,-d/2+.064,w,top-.166,.128,walnut,.05);
    f.pad(0,(top+.4)/2,-d/2+.128,w-.112,top-.51,.095,WOVEN);
    for (let i = -2; i <= 2; i++) f.mark(i*w*.155,top-.169,-d/2+.196,.032,.032,honey,0,pi/4);
  }
  for (const y of bunk ? [.45,1.47] : [.55]) {
    const layer = f.sub(0,y,0);
    layer.box(0,-.214,0,w-.023,.152,d-.009,bunk ? TEAM : walnut);
    layer.box(0,-.228,d/2-.008,w-.183,.024,.048,gold);
    layer.pad(0,-.112,.045,w-.105,.175,d-.245,linen,.062);
    layer.pad(0,-.065,.293,w-.064,.13,d-.605,WOVEN,.054);
    layer.box(0,-.022,-.311,w-.088,.086,.165,cloth);
    for (const z of [.686,.764]) layer.box(0,-.041,z,w-.019,.127,.032,honey);
    for (const x of double ? [-.437,.437] : [0]) {
      const pillow = layer.sub(x,.021,-.669,-.117);
      pillow.pad(0,0,0,double ? .763 : .81,.162,.448,linen,.078);
      pillow.box(.249,0,0,.033,.194,.459,oak);
    }
  }
}

// A closed sweep along Z. Sections run left to right across the upper face,
// then back underneath. Shared section edges keep the curves watertight.
function sweep(f,sections,colors) {
  const n = colors.length;
  for (let i = 1; i < sections.length; i++) {
    const a = sections[i-1], b = sections[i];
    for (let j = 0; j < n; j++) {
      const l = (j+1)%n;
      f.quad(a[j],b[j],b[l],a[l],colors[j]);
    }
  }
  for (const row of [sections[0],sections.at(-1).slice().reverse()]) {
    for (let j = 0; j < n/2-1; j++) f.quad(row[j],row[j+1],row[n-2-j],row[n-1-j],colors[j]);
  }
}

export const ITEM = {
  chair(k) {
    const f = frame(k);
    legs(f,.222,.218,.381,.036);
    f.pad(0,.35,0,.55,.09,.55,oak,.037);
    f.pad(0,.419,.015,.529,.102,.492,WOVEN);
    for (const s of sides) {
      f.box(s*.223,.632,-.218,.044,.608,.052,walnut,0,-.092);
      f.mark(s*.222,.347,.296,.024,.024,gold);
    }
    const back = f.sub(0,.781,-.208,-.092);
    back.pad(0,0,0,.547,.331,.089,WOVEN);
    for (const y of [-.107,.107]) back.box(0,y,.044,.451,.013,.043,honey);
    for (const x of [-.124,0,.124]) back.oval(x,0,.047,.015,.015,.009,ivory,6);
  },
  stool(k) {
    const f = frame(k);
    f.turn(16,[.57,0],[.57,.166,walnut],[.606,.2,oak],[.625,.2,gold],
      [.678,.199,TEAM],[.7,.173,TEAM],[.7,0,TEAM]);
    for (const x of sides) for (const z of sides) {
      f.rod([x*.172,.018,z*.172],[x*.088,.6,z*.088],.026,walnut,0,.033);
      f.sub(x*.172,0,z*.172).turn(6,[0,0],[0,.029,dark],[.048,.03,gold],[.048,0,gold]);
    }
    for (const s of sides) {
      f.rod([-.15,.211,s*.143],[.15,.211,s*.143],.017,gold);
      f.rod([s*.134,.258,-.14],[s*.134,.258,.14],.016,TEAM);
    }
  },
  armchair(k) { lounge(frame(k),false); },
  sofa(k) { lounge(frame(k),true); },
  bench(k) {
    const f = frame(k);
    for (const s of sides) {
      f.box(s*.57,.195,0,.097,.36,.348,walnut);
      f.box(s*.57,.03,0,.154,.06,.425,gold);
      f.pad(s*.394,.402,0,.774,.136,.438,WOVEN);
      for (const x of [-.282,.282]) f.box(.394*s+x,.413,0,.021,.129,.45,ivory);
    }
    f.box(0,.31,0,1.6,.126,.449,oak);
    f.box(0,.174,0,1.218,.08,.075,walnut);
  },
  throne(k) {
    const f = frame(k);
    f.turn(8,[0,0],[0,.5,dark],[.1,.5,gold],[.16,.41,walnut],[.431,.363,TEAM]);
    f.pad(0,.416,0,1.048,.13,.965,walnut);
    f.pad(0,.488,.083,.792,.124,.797,WOVEN);
    f.pad(0,1.11,-.378,.965,1.408,.22,walnut,.09);
    f.pad(0,1.118,-.27,.766,1.213,.154,WOVEN,.064);
    for (const s of sides) {
      f.box(.45*s,1.169,-.29,.061,1.37,.179,gold);
      f.box(.46*s,.596,.276,.102,.455,.153,oak);
      f.pad(.459*s,.805,.025,.182,.129,.894,WOVEN);
      f.box(.459*s,.734,.039,.159,.044,.898,gold);
      for (let i = 0; i < 3; i++) f.mark(s*.186,.753+i*.195,-.171,.04,.04,honey,0,pi/4);
      f.box(s*.161,1.478,-.188,.24,.055,.072,gold,0,0,0,s*.46);
    }
    f.box(0,1.718,-.273,.252,.252,.184,gold,0,0,0,pi/4);
    f.mark(0,1.718,-.16,.135,.135,rose,1,pi/4);
  },
  table(k) {
    const f = frame(k);
    legs(f,.703,.354,.685,.055);
    f.box(0,.636,0,1.406,.113,.72,walnut);
    f.pad(0,.701,0,1.6,.098,.9,TEAM,.04);
    for (const s of sides) {
      f.box(s*.689,.721,0,.062,.104,.889,honey);
      f.box(s*.619,.722,0,.019,.099,.882,walnut);
      f.mark(s*.689,.691,.471,.055,.019,gold);
    }
  },
  roundtable(k) {
    const f = frame(k);
    pedestal(f,.68,.377);
    f.turn(24,[.646,0],[.646,.54,walnut],[.679,.6,oak],[.715,.6,gold],
      [.75,.573,walnut],[.75,.536,honey],[.75,.511,walnut],[.75,0,TEAM]);
  },
  coffee(k) {
    const f = frame(k);
    legs(f,.456,.225,.369,.04);
    f.pad(0,.379,0,1.1,.082,.6,TEAM,.034);
    f.box(0,.143,0,.978,.042,.483,oak);
    for (let i = 0; i < 3; i++) {
      const book = f.sub(-.19,.182+i*.043,0,0,.13-i*.19);
      book.box(0,0,0,.33,.041,.271,[red,pine,walnut][i]);
      book.mark(0,0,.156,.286,.024,ivory);
    }
    for (const s of sides) f.box(.421*s,.388,0,.032,.106,.592,gold);
  },
  desk(k) {
    const f = frame(k);
    f.box(.505,.353,-.034,.497,.706,.635,walnut);
    for (let i = 0; i < 3; i++) drawer(f,.505,.157+i*.198,.287,.46,.178);
    f.box(-.703,.352,0,.094,.704,.718,TEAM);
    f.box(-.266,.573,-.298,1.098,.213,.071,oak);
    f.pad(0,.712,0,1.6,.088,.8,TEAM,.034);
    f.box(-.167,.868,-.253,.134,.275,.075,dark);
    monitor(f.sub(-.167,.999,-.224).scale(.76,.393,1),ice);
    const keys = f.sub(-.181,.774,.146,-half);
    keys.box(0,0,0,.51,.198,.043,black);
    for (let i = 0; i < 4; i++) keys.mark(-.032,-.062+i*.041,.043,.384,.023,steel);
    keys.mark(.202,0,.043,.05,.101,orange);
    cup(f.sub(.521,.751,-.04),ivory);
  },
  bar(k) {
    const f = frame(k);
    f.box(0,.52,-.035,2.067,1.04,.47,walnut);
    for (let i = -3; i <= 3; i++) {
      f.box(i*.286,.55,.208,.265,.89,.075,TEAM);
      f.mark(i*.286,.787,.267,.105,.105,gold,0,pi/4);
    }
    f.pad(0,1.06,0,2.2,.12,.7,oak);
    f.box(0,1.021,.319,2.102,.031,.072,warm,1.2);
    f.rod([-1,.181,.323],[1,.181,.323],.025,gold);
    for (const s of [-1,0,1]) f.rod([s*.849,.178,.174],[s*.849,.178,.336],.021,copper);
    for (const s of sides) f.box(s*.99,.554,-.051,.109,.845,.521,TEAM);
  },
  poker(k) {
    const f = frame(k);
    pedestal(f,.671,.441);
    f.turn(16,[.64,0],[.64,.691,walnut],[.681,.75,oak],[.739,.75,walnut],
      [.754,.724,gold],[.754,.659,walnut],[.723,.639,honey],[.723,0,TEAM]);
    for (let i = 0; i < 5; i++) {
      const seat = f.sub(0,0,0,0,i*2*pi/5);
      for (const s of sides) {
        const card = seat.sub(s*.052,.747,.458,-half,0,s*.14);
        card.mark(0,0,0,.085,.131,ivory);
        card.mark(0,0,.021,.027,.027,s < 0 ? black : red,0,pi/4);
      }
      seat.sub(.205,0,.397).turn(8,[.711,.045],[.742,.045,red],[.753,.045,ivory],
        [.78,.045,blue],[.78,.029,ivory],[.78,0,blue]);
    }
  },
  bed(k) { bed(frame(k),false,false); },
  doublebed(k) { bed(frame(k),true,false); },
  bunk(k) { bed(frame(k),false,true); },
  hammock(k) {
    const f = frame(k);
    f.box(0,.095,0,.105,.094,2.21,walnut);
    for (const s of sides) {
      f.box(0,.048,s*.914,.9,.096,.137,oak);
      f.rod([0,.058,s*.85],[0,1.255,s*1.235],.061,oak,0,.048);
      f.oval(0,1.24,s*1.227,.061,.061,.061,gold);
      f.rod([-.414,.971,s*.933],[.414,.971,s*.933],.028,walnut);
      for (let j = -2; j <= 2; j++) f.rod([0,1.194,s*1.19],[j*.19,.973,s*.933],.011,ivory);
    }
    const sections = [];
    for (let i = -6; i <= 6; i++) {
      const a = i/6;
      const row = [-1,-.84,-.74,0,.74,.84,1].map(x =>
        [x*(.45-.055*a*a),.6+.373*a*a+.112*x*x*(1-a*a),a*.936]);
      sections.push([...row,...row.slice().reverse().map(([x,y,z]) => [x,y-.035,z])]);
    }
    sweep(f,sections,[oak,ivory,TEAM,TEAM,ivory,oak,gold,oak,ivory,TEAM,TEAM,ivory,oak,gold]);
  },
  shelf(k) {
    const f = frame(k);
    f.box(0,1.05,-.161,1.176,2.1,.058,TEAM);
    for (const s of sides) f.box(s*.566,1.038,.008,.068,2.026,.357,walnut);
    for (let i = 0; i <= 5; i++) {
      const y = .064+i*.397;
      f.box(0,y,.009,1.136,.056,.362,oak);
      if (i === 5) break;
      const row = f.sub(0,y+.024,0);
      for (let j = 0; j < 7; j++) {
        const h = .217+((j*7+i*2)%5)*.026, z = (j%3)*.016;
        const x = (i%2 ? -1 : 1)*(-.471+j*.093);
        const c = [TEAM,plum,gold,TEAM,pine,red,TEAM][(j+i)%7];
        row.box(x,h/2,z,.084,h,.231,c);
        row.mark(x,h-.056,z+.137,.057,.018,ivory);
        row.mark(x,.044,z+.137,.038,.033,honey);
      }
      if (i%2) {
        row.sub(-.336,0,0).turn(6,[0,.081],[.1,.12,TEAM],[.206,.062,TEAM],[.243,.056,gold],[.243,0,walnut]);
      } else {
        for (let j = 0; j < 3; j++) {
          row.box(.35,.03+j*.069,.013,.282,.065,.253,[pine,TEAM,walnut][j]);
          row.mark(.35,.03+j*.069,.161,.242,.039,cloth);
        }
      }
    }
  },
  locker(k) {
    const f = frame(k);
    f.pad(0,.975,-.042,.9,1.95,.416,dark);
    for (const s of sides) {
      const door = f.sub(s*.215,.983,.172);
      door.pad(0,0,0,.411,1.806,.076,TEAM,.032);
      for (const y of [-.741,.588]) for (let j = 0; j < 4; j++)
        door.mark(0,y+j*.049,.059,.269,.023,black);
      door.box(-s*.126,-.04,.061,.041,.271,.055,steel);
      door.mark(0,.425,.059,.179,.069,ivory);
      door.mark(-s*.126,.168,.059,.041,.025,mint,1);
      for (const y of [-.546,.342]) door.box(.185*s,y,.028,.026,.13,.066,grey);
    }
  },
  chest(k) {
    const f = frame(k);
    f.pad(0,.193,0,.937,.386,.524,TEAM,.04);
    f.pad(0,.467,0,.95,.166,.55,oak,.059);
    f.box(0,.383,0,.901,.039,.536,walnut);
    for (const s of sides) {
      f.box(s*.326,.276,0,.069,.55,.574,walnut);
      for (const y of [.067,.305,.485]) f.mark(s*.326,y,.301,.027,.027,gold,0,pi/4);
      const end = f.sub(s*.469,.215,0,0,s*half);
      end.box(0,0,0,.199,.043,.058,gold);
    }
    f.box(0,.364,.252,.136,.172,.051,gold);
    f.mark(0,.358,.299,.031,.052,black);
  },
  kitchen(k) {
    const f = frame(k);
    f.box(0,.434,-.026,2.327,.868,.581,walnut);
    f.pad(0,.891,0,2.4,.098,.7,ivory,.033);
    f.box(0,1.485,-.301,2.365,1.191,.064,TEAM);
    for (let j = 0; j < 4; j++) {
      const x = (j-1.5)*.574;
      if (j === 2) {
        f.pad(x,.471,.273,.553,.71,.084,dark,.034);
        f.mark(x,.398,.336,.443,.381,ink);
        f.box(x,.642,.327,.4,.037,.052,steel);
        for (let i = -1; i <= 1; i++) f.rod([x+i*.146,.758,.302],[x+i*.146,.758,.35],.037,grey);
        for (const s of sides) for (const t of sides)
          f.sub(x+s*.137,0,t*.138).turn(12,[.931,.12],[.954,.12,black],[.954,.083,steel],
            [.954,.057,t > 0 ? red : dark,t > 0 ? 1 : 0],[.954,0,black]);
      } else if (j === 3) {
        for (let i = 0; i < 3; i++) drawer(f,x,.215+i*.245,.283,.55,.219);
      } else drawer(f,x,.462,.283,.55,.712);
      if (j !== 1) {
        f.box(x,1.811,-.161,.562,.578,.354,oak);
        drawer(f,x,1.823,.031,.531,.523);
        f.box(x,1.517,-.123,.505,.039,.123,warm,1.3);
      }
    }
    // Inset sink, arched tap, open dish cubby and a pair of enamel mugs.
    f.box(-.814,.937,-.011,.573,.047,.421,steel);
    f.mark(-.814,1.213,-.246,.563,.032,honey);
    f.sub(-.814,.981,-.011,-half).mark(0,0,0,.499,.353,dark);
    f.wire([[-.826,.921,-.246],[-.826,1.249,-.246],[-.826,1.288,-.202],
      [-.826,1.288,-.047],[-.826,1.21,-.047]],.024,steel);
    f.box(-.287,1.546,-.135,.562,.06,.36,oak);
    f.box(-.287,2.066,-.135,.562,.068,.36,oak);
    for (let i = 0; i < 5; i++) f.sub(-.298,1.573+i*.045,-.125).scale(1,.48,1)
      .turn(12,[0,.107],[.043,.164,ivory],[.084,.164,i%2 ? sea : gold],[.084,0,ivory]);
    cup(f.sub(-.338,.937,.061),rose);
    cup(f.sub(.927,.936,-.043,0,.51),TEAM);
  },
  fridge(k) {
    const f = frame(k);
    f.pad(0,.925,-.063,.75,1.85,.574,steel,.061);
    for (const [y,h] of [[.643,1.164],[1.532,.573]]) {
      f.pad(0,y,.238,.739,h,.128,TEAM);
      f.box(-.268,y,.321,.036,h*.54,.066,ivory);
    }
    f.mark(.09,1.618,.323,.318,.071,dark);
    for (let i = 0; i < 3; i++) f.mark(.014+.073*i,1.618,.344,.046,.023,mint,1);
    f.mark(.123,.913,.323,.205,.28,ivory,0,-.17);
    for (let i = 0; i < 3; i++) f.mark(.124-i*.009,.953-i*.043,.344,.132,.011,walnut,0,-.17);
    f.oval(.149,1.038,.329,.037,.037,.022,red,6);
  },
  bath(k) {
    const f = frame(k);
    f.scale(1,1,2.038).turn(24,[0,0],[0,.305,dark],[.065,.305,gold],[.121,.362,TEAM],
      [.536,.411,TEAM],[.558,.425,gold],[.603,.425,ivory],[.626,.405,ivory],
      [.626,.351,ivory],[.566,.337,white],[.3,.294,white],[.3,.05,cloth],[.3,0,grey]);
    f.pad(0,.567,-.712,.409,.166,.213,TEAM,.07);
    for (const s of sides) {
      f.box(s*.378,.611,0,.052,.082,.34,gold);
      f.rod([s*.133,.42,.613],[s*.133,.598,.724],.042,steel);
    }
    f.rod([0,.516,.79],[0,.629,.859],.033,gold);
  },
  shower(k) {
    const f = frame(k);
    f.pad(0,.081,0,.95,.162,.95,white);
    f.box(0,1.145,-.408,.869,2.11,.09,TEAM);
    for (const s of sides) {
      f.box(.434*s,1.128,.01,.063,2.066,.861,white);
      f.box(.434*s,1.142,.427,.081,2.069,.072,steel);
      f.box(.434*s,1.562,.449,.022,.976,.067,ice,1.3);
    }
    f.box(0,2.127,.421,.871,.097,.097,dark);
    f.box(0,1.408,-.351,.218,1.427,.105,steel);
    f.box(0,2.086,-.119,.09,.078,.571,grey);
    f.turn(16,[1.958,0],[1.958,.173,ice,1.3],[1.958,.21,dark],[2.028,.21,steel],[2.058,.044,grey]);
    for (const s of sides) f.rod([s*.058,.934,-.341],[s*.058,.934,-.214],.04,s < 0 ? red : blue);
    f.box(-.25,1.273,-.281,.299,.046,.18,white);
    for (const s of sides) f.sub(-.25+.072*s,1.29,-.245).turn(8,[0,.048],[.146,.048,s < 0 ? rose : lime],
      [.169,.024,white],[.214,.024,gold],[.214,0,white]);
    f.sub(0,.183,.264,-half).mark(0,0,0,.16,.13,grey);
  },
  toilet(k) {
    const f = frame(k);
    f.pad(0,.584,-.241,.409,.519,.198,TEAM,.04);
    f.box(0,.807,-.205,.42,.058,.222,ivory);
    f.box(.094,.834,-.227,.081,.037,.046,steel);
    f.sub(0,0,.071).scale(1,1,1.29).turn(20,[0,0],[0,.143,white],[.057,.145,ivory],
      [.209,.119,white],[.326,.203,white],[.391,.21,ivory],[.408,.191,dark],
      [.436,.205,TEAM],[.45,.19,TEAM],[.45,.14,TEAM],[.415,.135,ivory],
      [.244,.081,cloth],[.244,0,sea]);
    f.sub(0,.591,-.116,half-.078).scale(1,1,1.22).turn(16,[-.021,0],[-.021,.18,white],
      [.012,.19,white],[.028,.172,ivory],[.028,0,ivory]);
  },
  floorlamp(k) { shade(frame(k),1.7,.225); },
  desklamp(k) { shade(frame(k),.45,.14); },
  lantern(k) {
    const f = frame(k);
    f.turn(12,[0,0],[0,.143,dark],[.043,.15,TEAM],[.07,.116,gold],[.231,.114,warm,2],
      [.249,.148,TEAM],[.293,.072,TEAM],[.31,.062,gold],[.31,0,dark]);
    for (let i = 0; i < 6; i++) {
      const rib = f.sub(0,0,0,0,i*pi/3);
      rib.rod([0,.054,.121],[0,.255,.121],.01,walnut);
    }
    f.wire([[-.079,.282,0],[-.079,.356,0],[-.042,.39,0],[.042,.39,0],[.079,.356,0],[.079,.282,0]],.011,gold);
  },
  strip(k) {
    const f = frame(k);
    f.box(0,-.024,0,2,.048,.14,TEAM);
    f.box(0,-.052,0,1.806,.056,.109,white,2.3);
    for (const s of sides) f.box(.948*s,-.053,0,.065,.054,.121,dark);
  },
  chandelier(k) {
    const f = frame(k);
    f.turn(8,[-.845,0],[-.794,.113,copper],[-.683,.169,TEAM],[-.601,.032,TEAM],
      [-.119,.036,gold],[-.092,.106,gold],[-.018,.178,TEAM],[0,0,dark]);
    for (let i = 0; i < 8; i++) {
      const arm = f.sub(0,0,0,0,i*pi/4);
      arm.rod([0,-.734,.081],[0,-.669,.558],.023,gold);
      arm.sub(0,0,.554).turn(6,[-1,0],[-.861,.061,warm,1.4],[-.783,0,ivory,1.3]);
      arm.sub(0,0,.554).turn(6,[-.814,0],[-.718,.038,gold],[-.654,.092,TEAM],
        [-.622,.096,TEAM],[-.604,.065,ivory],[-.458,.065,warm,2],[-.4,0,ivory,1.7]);
    }
  },
  neon(k) {
    const f = frame(k,at(0,0,0,half));
    f.turn(36,[0,.399],[0,.5,dark],[.039,.5,TEAM],[.052,.477,TEAM],
      [.092,.456,rose,2.4],[.092,.426,rose,2.4],[.057,.403,rose,1.7],[.044,.399,TEAM],[0,.399,dark]);
    f.turn(32,[.027,.287],[.067,.312,TEAM,1.4],[.092,.294,rose,2],[.061,.278,rose,2],[.027,.287,TEAM]);
    for (const s of sides) f.box(s*.36,.029,0,.167,.018,.044,gold);
  },
  plant(k) {
    const f = frame(k);
    pot(f,.282,.441);
    for (let i = 0; i < 19; i++) {
      const a = i*2.4, r = .291-i*.009, h = .383+i*.023;
      leaf(f,[0,.401,0],[r*Math.cos(a),.401+h,r*Math.sin(a)],.074,i);
    }
  },
  palm(k) {
    const f = frame(k);
    pot(f,.354,.524);
    for (let i = 0; i < 11; i++) {
      const y = .473+i*.143, x = .076*Math.sin(i*.47);
      f.sub(x,y,0).turn(8,[0,.086],[.149,.113,oak],[.183,.079,walnut],[.183,0,honey]);
    }
    for (let i = 0; i < 15; i++) {
      const r = i < 8 ? .608 : .423;
      leaf(f.sub(0,0,0,0,i*2.4),[0,1.987,0],[0,i < 8 ? 1.736+i*.029 : 2.243, r],.122,i,.341);
    }
    for (let i = 0; i < 3; i++) leaf(f,[0,1.969,0],[.169*(i-1),2.49,.088],.086,i);
  },
  bonsai(k) {
    const f = frame(k);
    pot(f.scale(1,1,.77),.213,.119);
    f.wire([[-.068,.097,0],[-.094,.202,.019],[.048,.251,0],[-.013,.406,-.013]],.034,walnut);
    for (const [x,y,z] of [[-.147,.311,.044],[.139,.34,-.063],[.028,.423,.066],[-.025,.451,-.071]]) {
      f.rod([0,.239,0],[x,y,z],.02,oak,0,.012);
      f.oval(x,y,z,.107,.049,.112,pine);
      f.oval(x-.014,y+.026,z,.087,.033,.098,jade);
    }
  },
  planter(k) {
    const f = frame(k);
    trough(f,1.6,.33,.5);
    for (let i = 0; i < 11; i++) {
      const plant = f.sub(-.687+i*.137,.305,i%2 ? .101 : -.091);
      const h = .17+i*3%5*.045;
      plant.rod([0,0,0],[0,h,0],.011,pine);
      for (const s of sides) leaf(plant,[0,.038,0],[s*.093,h*.7,s*.084],.058,i);
      plant.sub(0,h,0).turn(6,[-.04,0],[.037,.071,[rose,gold,ivory,violet][i%4]],[.018,.032,orange],[.039,0,honey]);
    }
  },
  ivy(k) {
    const f = frame(k);
    f.box(0,0,.034,1.6,2,.068,TEAM);
    for (let i = 0; i < 7; i++) {
      const x = (i-3)*.222, len = 1.81-(i*7%5)*.178;
      f.rod([x,.966,.106],[x,.95-len,.107],.014,pine);
      for (let j = 0; j < 9; j++) {
        const y = .96-j*len/9, s = (i+j)%2 ? 1 : -1;
        leaf(f,[x,y,.102],[x+s*.124,y-.219,.222],.092,i+j,.031);
      }
    }
    for (const y of [-.923,.913]) f.box(0,y,.088,1.59,.097,.122,oak);
  },
  tree(k) { citrus(frame(k)); },
  aquarium(k) { reef(frame(k),false); },
  fishwall(k) { reef(frame(k),true); },
  fireplace(k) {
    const f = frame(k);
    f.pad(0,.132,0,1.58,.264,.499,walnut);
    f.pad(0,1.324,0,1.6,.152,.498,oak);
    f.box(0,.759,-.189,1.45,1.119,.122,black);
    f.box(0,1.137,-.012,1.42,.271,.412,TEAM);
    f.mark(0,1.141,.215,1.187,.04,gold);
    f.box(0,1.138,.206,.164,.164,.046,honey,0,0,0,pi/4);
    for (const s of sides) {
      f.pad(s*.624,.734,0,.259,1.131,.433,TEAM);
      for (let i = -1; i <= 1; i++) f.mark(s*.624+i*.056,.693,.238,.023,.69,gold);
      for (const y of [.302,1.071]) f.box(s*.619,y,0,.301,.104,.471,oak);
      f.rod([s*.382,.293,.051],[-s*.392,.415,.04],.078,walnut);
    }
    for (let i = -4; i <= 4; i++) {
      const h = .559-Math.abs(i)*.068+(i%2)*.098;
      const flame = f.sub(i*.092,.347,.013,0,0,Math.sin(i*3.7)*.213);
      flame.turn(7,[0,.068],[h*.29,.11,orange,1.4],[h,0,red,1.6]);
      flame.sub(0,0,.087).turn(6,[0,.042],[h*.19,.067,warm,2.4],[h*.67,0,gold,2]);
      f.rod([i*.099,.203,.196],[i*.099,.419,.196],.014,grey);
    }
    f.box(0,.398,.196,.961,.033,.039,dark);
  },
  fountain(k) {
    const f = frame(k);
    f.turn(14,[0,0],[0,.676,walnut],[.146,.85,TEAM],[.31,.85,TEAM],[.352,.809,gold],
      [.352,.741,ivory],[.267,.716,white],[.267,.153,sea,1.1],[.461,.148,ivory],
      [.647,.458,TEAM],[.756,.464,gold],[.756,.403,ivory],[.7,.374,white],[.7,.073,ice,1.2],
      [1.046,.058,gold],[1.112,0,mint,1.5]);
    for (let i = 0; i < 6; i++) {
      const jet = f.sub(0,0,0,0,pi*i/3);
      jet.wire([[0,.726,.36],[0,.805,.484],[0,.71,.564],[0,.257,.613]],.021,ice,1.3);
      if (i%2) jet.wire([[0,1.042,0],[0,1.426,.095],[0,1.48,.174],[0,1.354,.237],[0,.69,.316]],.017,mint,1.4);
    }
  },
  hologlobe(k) {
    const f = frame(k);
    projector(f);
    const globe = f.sub(0,1.26,0,0,.26,.257);
    for (let i = 0; i < 3; i++) orbit(globe.sub(0,0,0,half,i*pi/3),.519,ice,10);
    for (let i = -1; i <= 1; i++) orbit(globe.sub(0,.283*i,0),Math.sqrt(.27-(i*.283)**2),i ? ice : mint,10);
    globe.wire([[-.21,.34,.337],[-.062,.224,.461],[-.128,.104,.497],[.065,-.047,.521],[.098,-.223,.466]],.018,warm,2);
    for (const s of sides) globe.oval(s*.485,.11,.158,.046,.046,.046,orange,4,2);
  },
  holoship(k) {
    const f = frame(k);
    projector(f);
    const ship = f.sub(0,1.176,0,.19,.126,-.152);
    const nose = [0,.517,.026], keel = [0,-.415,.141];
    for (const s of sides) {
      const wing = [s*.492,-.314,0], aft = [s*.15,-.351,-.128];
      ship.wire([keel,wing,nose,aft,wing],.011,ice,2);
      ship.wire([nose,[s*.102,.019,.14],keel,aft],.009,mint,1.8);
      ship.wire([[s*.212,.155,0],[s*.346,-.341,-.024],[s*.258,-.291,.029],[s*.212,.155,0]],.01,mint,2);
      ship.wire([[s*.085,.182,.06],[s*.055,.037,.164],[0,-.077,.152]],.01,warm,2);
      ship.sub(s*.312,-.336,-.006).turn(6,[-.162,0],[-.035,.051,ice,1.7],[.032,.042,warm,2]);
    }
    ship.wire([nose,keel],.009,ice,2);
    ship.wire([[-.15,-.351,-.128],[.15,-.351,-.128]],.012,mint,2);
    orbit(f.sub(0,.657,0),.428,sea,16);
  },
  piano(k) {
    const f = frame(k);
    for (const [x,z] of [[-.606,.632],[.606,.632],[-.312,-.616]]) {
      f.rod([x,.049,z],[x,.79,z],.049,black,0,.091);
      f.oval(x,.046,z,.063,.046,.063,gold);
    }
    f.box(0,.419,.29,.145,.549,.094,walnut);
    for (let j = -1; j <= 1; j++) f.box(j*.083,.138,.392,.052,.034,.236,gold,0,-.13);
    // The soundboard and hinged lid share the bent outline of the case.
    const outline = [[-.75,.496],[-.75,-.473],[-.674,-.693],[-.497,-.85],[-.186,-.85],
      [.022,-.748],[.217,-.36],[.423,-.218],[.616,-.174],[.75,.001],[.75,.496]];
    const lid = f.sub(-.75,.939,0,0,0,.319).sub(.75,0,0);
    for (let i = 0; i < outline.length; i++) {
      const [x,z] = outline[i], [u,v] = outline[(i+1)%outline.length];
      for (const [part,b,t,c,top] of [[f,.656,.921,TEAM,oak],[lid,0,.05,TEAM,TEAM]]) {
        part.quad([x,b,z],[x,t,z],[u,t,v],[u,b,v],c);
        part.faces([-.456,t,.312,u,t,v,x,t,z],top);
        part.faces([-.456,b,.312,x,b,z,u,b,v],black);
      }
    }
    for (let i = 0; i < 15; i++) {
      const x = -.596+i*.085, z = x < -.08 ? -.688 : x < .215 ? -.341 : -.088;
      f.rod([x,.948,.397],[x-.027,.948,z],.007,gold,0,.007,4);
    }
    f.rod([.574,.912,.327],[.493,1.393,.326],.025,walnut);
    f.box(0,.683,.658,1.49,.104,.382,black);
    for (const s of sides) f.box(s*.709,.768,.65,.081,.121,.381,TEAM);
    for (let i = 0; i < 35; i++) {
      const x = (i-17)*.0374;
      f.box(x,.753,.661,.035,.063,.333,ivory);
      if (![2,6].includes(i%7)) f.box(x+.019,.799,.601,.023,.058,.201,black);
    }
    f.box(0,.854,.493,1.351,.026,.057,gold);
    f.box(0,1.003,.43,.571,.213,.047,walnut,0,-.22);
  },
  jukebox(k) {
    const f = frame(k);
    f.pad(0,.603,-.034,.9,1.206,.581,TEAM,.082);
    const arch = f.sub(0,1.15,-.023,half);
    arch.turn(24,[-.292,0],[-.292,.443,walnut],[.283,.443,TEAM],[.315,.415,gold],
      [.315,.377,rose,2],[.292,.354,copper],[.292,0,ink]);
    arch.turn(20,[.301,.258],[.339,.258,black],[.339,.183,dark],[.339,.127,black],
      [.339,.086,mint,1.3],[.339,.029,orange],[.339,0,gold]);
    for (const s of sides) {
      f.box(.398*s,.637,.259,.07,1.044,.096,gold);
      f.box(.398*s,.681,.307,.041,.901,.043,rose,1.9);
    }
    f.pad(0,.441,.263,.642,.66,.097,walnut);
    for (let i = -4; i <= 4; i++) {
      f.mark(.062*i,.43,.333,.028,.505,gold);
      f.mark(.056*i,.798,.333,.036,.047,i%2 ? ice : warm,1.4);
    }
    f.box(0,.871,.274,.678,.075,.101,copper);
  },
  arcade(k) {
    const f = frame(k);
    f.box(0,.875,-.163,.679,1.706,.574,dark);
    for (const s of sides) {
      f.box(.343*s,.908,-.092,.064,1.816,.686,TEAM);
      const side = f.sub(s*.362,1,-.078,0,s*half);
      for (let i = -1; i <= 1; i++) side.mark(i*.119,0,.034,.061,1.114,i ? honey : rose,0,-.184);
    }
    f.box(0,1.722,.068,.747,.256,.452,TEAM);
    f.mark(0,1.723,.315,.631,.134,violet,1.8);
    for (let i = -2; i <= 2; i++) f.mark(i*.107,1.723,.336,.067,.067,ink,0,pi/4);
    const screen = f.sub(0,1.287,.171,-.166);
    screen.box(0,0,0,.629,.582,.105,black);
    screen.mark(0,0,.074,.552,.481,ink,1.2);
    for (let i = -2; i <= 2; i++) for (const y of [.042,.134]) {
      screen.mark(i*.1,y,.096,.061,.041,y < .1 ? mint : rose,1.6);
      for (const s of sides) screen.mark(i*.1+s*.031,y-.032,.096,.016,.018,warm,1.4);
    }
    screen.mark(-.073,-.147,.096,.114,.032,violet,2);
    screen.mark(-.073,-.11,.096,.031,.039,ice,2);
    f.pad(0,.927,.26,.703,.149,.38,TEAM);
    f.rod([-.182,.977,.317],[-.182,1.1,.317],.018,steel);
    f.oval(-.182,1.117,.317,.046,.046,.046,red);
    for (let i = 0; i < 3; i++) f.rod([.067+.086*i,.985,.338],[.067+.086*i,1.027,.338],.035,[gold,rose,mint][i],1.2);
    f.box(0,.52,.139,.284,.314,.096,grey);
    f.mark(0,.539,.208,.039,.127,black);
  },
  billiard(k) {
    const f = frame(k);
    legs(f,.59,1.081,.697,.113,walnut);
    f.pad(0,.676,0,1.461,.214,2.516,walnut,.062);
    f.box(0,.763,0,1.381,.106,2.435,TEAM);
    for (const s of sides) {
      f.pad(s*.691,.808,0,.118,.144,2.583,oak);
      f.pad(0,.803,s*1.243,1.365,.143,.114,oak);
      for (const z of [-1.183,0,1.183]) {
        f.sub(s*.639,0,z).turn(12,[.789,.089],[.889,.087,gold],[.889,.068,walnut],[.889,0,black]);
      }
      for (let j = -3; j <= 3; j++) if (j) f.sub(s*.69,.901,j*.292,-half).mark(0,0,0,.026,.026,ivory,0,pi/4);
    }
    const colors = [gold,blue,red,plum,black,orange,pine,rose,ivory,sea];
    let index = 0;
    for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++)
      f.oval((j-i/2)*.065,.848,-.394-i*.057,.032,.032,.032,colors[index++]);
    f.oval(-.048,.848,.599,.032,.032,.032,ivory);
    f.rod([-.5,.831,.946],[-.443,.828,-.543],.016,honey,0,.007);
  },
  telescope(k) {
    const f = frame(k);
    for (const [x,z] of [[-.422,.39],[.422,.39],[0,-.515]]) {
      f.sub(x,0,z).turn(6,[0,0],[0,.034,dark],[.051,.032,TEAM],[.051,0,gold]);
      f.rod([x,.021,z],[x*.035,1.051,z*.035],.026,oak,0,.045);
      f.rod([x*.46,.596,z*.46],[0,.521,0],.015,gold);
    }
    f.sub(0,.561,0).turn(12,[-.047,.181],[.01,.184,TEAM],[.01,0,walnut]);
    f.box(0,1.073,0,.226,.213,.227,dark);
    f.rod([-.225,1.161,0],[.225,1.161,0],.096,gold);
    const tube = f.sub(0,1.213,.024,half+.51);
    tube.turn(16,[-.632,0],[-.632,.105,sea,1.3],[-.674,.146,black],[-.674,.169,gold],
      [-.586,.169,walnut],[-.56,.145,gold],[-.132,.145,TEAM],[-.101,.15,gold],
      [.084,.15,dark],[.113,.138,gold],[.407,.121,TEAM],[.452,.081,copper],
      [.455,.047,black],[.669,.047,steel],[.692,.061,dark],[.708,.061,black],[.708,0,ice,1.2]);
    tube.rod([0,.011,-.187],[0,.404,-.187],.039,walnut);
    for (const y of [.04,.31]) tube.box(0,y,-.149,.049,.033,.09,gold);
  },
  treadmill(k) {
    const f = frame(k);
    f.pad(0,.092,0,.85,.184,1.8,TEAM);
    f.box(0,.167,.074,.647,.067,1.559,black);
    for (let i = -4; i <= 4; i++) f.box(0,.195,.065+i*.165,.612,.028,.015,grey);
    f.pad(0,.209,-.747,.775,.152,.304,TEAM);
    for (const s of sides) {
      f.box(.369*s,.675,-.624,.078,1.154,.096,TEAM,0,.169);
      f.rod([s*.369,1.032,-.594],[s*.369,1.032,.055],.039,steel);
      f.rod([s*.369,1.032,-.263],[s*.369,1.032,.104],.052,dark);
      f.box(.381*s,.181,.076,.073,.06,1.523,TEAM);
    }
    monitor(f.sub(0,1.181,-.513,-.586).scale(.802,.314,1),mint);
  },
  bag(k) {
    const f = frame(k);
    f.turn(16,[-2.2,0],[-2.2,.176,walnut],[-2.147,.225,dark],[-2.058,.225,gold],
      [-1.252,.225,TEAM],[-1.222,.225,ivory],[-.936,.225,TEAM],[-.903,.225,ivory],
      [-.804,.225,dark],[-.757,.17,walnut],[-.757,0,black]);
    f.turn(10,[-.391,0],[-.349,.028,gold],[-.086,.026,steel],[-.049,.101,dark],[0,.101,TEAM],[0,0,dark]);
    for (let i = 0; i < 4; i++) {
      const strap = f.sub(0,0,0,0,i*half+.53);
      strap.rod([0,-.84,.208],[0,-.35,.025],.018,gold);
      strap.box(0,-.897,.214,.057,.218,.048,black);
    }
    f.sub(0,-1.086,.246,half).turn(4,[0,.103],[0,.054,ivory]);
    f.mark(0,-1.086,.246,.049,.049,red,0,pi/4);
  },
  slide(k) {
    const f = frame(k);
    const sections = [];
    for (let i = -2; i <= 21; i++) {
      const t = Math.max(0,Math.min(1,i/20)), z = -1.352+i*.15;
      const y = 2-1.855*(.5-.5*Math.cos(t*pi)), h = .2-.133*t**4;
      const row = [[-.5,h-.032],[-.465,h],[-.395,h],[-.348,.021],[-.292,0],
        [.292,0],[.348,.021],[.395,h],[.465,h],[.5,h-.032]];
      sections.push([...row.map(([x,b]) => [x,y+b,z]),...row.slice().reverse().map(([x]) => [x,y-.087,z])]);
    }
    sweep(f,sections,[gold,honey,TEAM,TEAM,ivory,TEAM,TEAM,honey,gold,
      TEAM,TEAM,TEAM,TEAM,TEAM,TEAM,TEAM,TEAM,TEAM,TEAM,TEAM]);
    for (const s of sides) {
      f.rod([s*.406,.022,-1.741],[s*.406,2.116,-1.514],.047,TEAM);
      f.rod([s*.406,.035,-.853],[s*.406,1.975,-1.211],.042,steel);
      f.box(s*.404,.061,1.617,.153,.122,.311,TEAM);
      for (const z of [-1.714,-.861]) f.box(s*.406,.043,z,.159,.086,.164,dark);
    }
    for (let i = 0; i < 7; i++) f.box(0,.224+i*.261,-1.717+i*.028,.86,.066,.132,i%2 ? honey : orange);
  },
  stairs(k) {
    const f = frame(k);
    for (let i = 0; i < 6; i++) {
      const y = (i+1)*.2, z = (2.5-i)*1.6/6;
      f.box(0,(y-.038)/2,z,1.147,y-.038,.258,TEAM);
      f.box(0,y-.036,z,1.2,.072,.264,oak);
      f.box(0,y-.039,z+.123,1.124,.024,.062,gold);
      for (const s of sides) f.mark(.442*s,y-.116,z+.15,.126,.024,warm,1.3);
    }
  },
  statue(k) {
    // A winged navigator holding a star above the plinth.
    const f = frame(k);
    f.turn(12,[0,0],[0,.4,dark],[.093,.4,gold],[.154,.328,walnut],[.356,.328,TEAM],
      [.396,.346,gold],[.427,.267,ivory],[.53,.237,ivory],[1.028,.116,TEAM],
      [1.096,.125,gold],[1.329,.195,TEAM],[1.412,.067,ivory],[1.534,.078,gold]);
    f.oval(0,1.535,0,.127,.168,.132,ivory,10);
    f.oval(0,1.591,-.049,.144,.139,.128,gold);
    for (const s of sides) {
      f.rod([s*.158,1.335,0],[s*.261,1.555,.074],.067,ivory,0,.048);
      f.rod([s*.261,1.555,.074],[s*.143,1.831,.018],.051,ivory,0,.034);
      for (let i = 0; i < 3; i++)
        f.rod([s*.089,1.045,-.061],[s*(.386-.057*i),1.532-.187*i,-.232],.089,gold,0,0,4);
      f.rod([s*.054,1.058,.083],[s*.148,.452,.154],.012,gold,0,.023);
    }
    f.sub(0,1.904,0).turn(5,[-.191,0],[0,.173,gold],[.196,0,warm,1.5]);
    f.mark(0,.253,.35,.231,.081,honey);
  },
  rocketmodel(k) {
    const f = frame(k);
    f.turn(16,[0,0],[0,.248,walnut],[.068,.25,gold],[.106,.215,dark],[.106,0,black]);
    f.turn(12,[.097,.119],[.257,.071,copper],[.293,.121,black],[.45,.155,TEAM],
      [.511,.156,gold],[.914,.155,ivory],[.973,.142,gold],[1.195,.092,TEAM],[1.4,0,TEAM]);
    for (let i = 0; i < 4; i++) {
      const fin = f.sub(0,0,0,0,pi/4+i*half);
      fin.box(0,.326,.191,.054,.337,.11,TEAM,0,-.344);
      fin.box(0,.151,.229,.077,.098,.064,dark);
    }
    f.sub(0,.763,0,half).turn(12,[.126,.106],[.174,.097,gold],[.174,.072,black],[.155,0,sea,1.3]);
    f.mark(-.022,.796,.186,.035,.017,ice,1.5,.57);
  },
  rug(k) {
    const f = frame(k);
    f.box(0,.014,0,2.213,.028,1.6,walnut);
    f.sub(0,.035,0,-half).mark(0,0,0,2.208,1.59,TEAM);
    const face = f.sub(0,.056,0,-half);
    for (const s of sides) {
      for (let i = -12; i <= 12; i++) f.box(s*1.151,.011,i*.062,.098,.02,.034,ivory);
      face.mark(s*.996,0,0,.039,1.427,honey);
      face.mark(0,s*.695,0,1.94,.035,honey);
      for (let j = -4; j <= 4; j++) face.mark(j*.196,s*.548,0,.067,.067,ivory,0,pi/4);
      for (const u of sides) for (let j = 0; j < 3; j++)
        face.mark(s*(.19+.163*j),u*(.235-.038*j),0,.41-j*.056,.056,j%2 ? ivory : honey,0,-s*u*.73);
      face.mark(s*.755,0,0,.161,.161,ivory,0,pi/4);
    }
    face.mark(0,0,0,.166,.166,honey,0,pi/4);
  },
  painting(k) {
    const f = frame(k);
    f.box(0,0,.014,1.356,.905,.028,walnut);
    for (const s of sides) {
      f.box(.663*s,0,.043,.074,.941,.061,TEAM);
      f.box(0,.441*s,.043,1.247,.068,.061,TEAM);
    }
    // Pixel sunset. Assemble runs of adjacent colours on one picture plane.
    const sky = [ink,ink,ink,0x353461,plum,0xaf5366,rose,honey,warm];
    for (let j = 0; j < 26; j++) {
      let start = 0, last;
      for (let i = 0; i <= 40; i++) {
        const x = i-26, y = j-10;
        let c = sky[Math.min(8,Math.floor(j/2))];
        if ((i*17+j*31)%89 === 4 && j < 10) c = ivory;
        if (x*x+y*y < 48) c = x*x+(y+3)**2 < 33 ? ivory : warm;
        if (Math.abs(y+x*.31) < .68 && Math.abs(x) < 12 && (x*x+y*y > 49 || x <= 2)) c = orange;
        if (j > 15+Math.sin(i*.4)*2+Math.cos(i*.75)) c = TEAM;
        if (j > 21-Math.abs(i-18)*.36+Math.sin(i*.47)) c = plum;
        if (j > 23-Math.abs(i-21)*.24+Math.cos(i*.61)) c = ink;
        if (i && (last !== c || i === 40)) {
          f.mark((start+i-40)*.01565,(12.5-j)*.0313,.049,(i-start)*.0313,.0313,last);
          start = i;
        }
        last = c;
      }
    }
  },
  mapwall(k) {
    const f = frame(k);
    f.pad(0,0,.026,2,1.2,.052,TEAM,.024);
    f.mark(0,0,.073,1.887,1.079,ink,1.2);
    const stars = [[-.81,-.219],[-.59,.316],[-.332,.184],[-.064,.394],[.157,.056],[.609,.214],[.831,-.177],[.442,-.37],[.157,.056],[-.307,-.258],[-.332,.184]];
    f.wire(stars.map(([x,y]) => [x,y,.094]),.009,sea,1.4);
    for (const [x,y] of stars.slice(0,-1).filter((_,i) => i !== 8)) {
      f.oval(x,y,.094,.035,.035,.013,x < 0 ? ice : warm,6,2.2);
      f.mark(x+.064,y-.062,.094,.1,.011,ice,1.3);
    }
    for (let i = 0; i < 59; i++) f.mark(Math.sin(i*342)*.898,Math.cos(i*81)*.486,.094,.012,.012,white,1.6);
  },
  clock(k) {
    const f = frame(k);
    f.sub(0,0,0,half).turn(32,[0,0],[0,.299,TEAM],[.062,.299,TEAM],[.083,.277,gold],
      [.083,.231,TEAM],[.054,.218,walnut],[.054,0,ivory]);
    for (let i = 0; i < 12; i++) f.sub(0,0,0,0,0,i*pi/6).mark(0,.186,.075,i%3 ? .012 : .025,.041,walnut);
    for (const [angle,length,z] of [[1.047,.113,.075],[-.94,.171,.096]])
      f.sub(0,0,z,0,0,angle).mark(0,length/2,0,.019,length,ink);
    f.oval(0,0,.094,.029,.029,.013,red,8);
  },
  tv(k) {
    const f = frame(k);
    f.pad(0,0,.024,1.8,1.05,.048,TEAM,.023);
    f.mark(0,.014,.069,1.719,.946,ink,1.2);
    // Orbital sunrise over a striped gas giant.
    const screen = f.sub(.378,.046,.09,half);
    screen.turn(32,[0,.36],[0,.336,ice,2],[0,.289,sea,1.5],[0,.235,blue,1.3],[0,0,TEAM,1.3]);
    for (let i = 0; i < 6; i++) f.mark(-.492,.264-i*.054,.09,.495-i*.054,.02,i ? sea : warm,1.4);
    for (let i = 0; i < 23; i++) f.mark(-.757+i*.069,-.378,.09,.043,.036+.038*Math.cos(i*.79),mint,1.5);
    f.mark(.77,-.489,.069,.061,.013,warm,1.4);
  },
  banner(k) {
    const f = frame(k);
    f.rod([-.45,.966,.026],[.45,.966,.026],.026,gold);
    f.box(0,.125,.014,.794,1.703,.028,walnut);
    f.mark(0,.125,.049,.794,1.702,TEAM);
    f.faces([-.397,-.726,.049,0,-1,.049,.397,-.726,.049,
      .397,-.726,.011,0,-1,.011,-.397,-.726,.011],TEAM);
    for (const s of sides) {
      f.mark(s*.339,.124,.07,.026,1.683,honey);
      for (const u of sides) f.mark(s*.141,.126+u*.224,.07,.057,.414,ivory,0,s*u*.52);
      f.mark(0,.126+s*.57,.07,.082,.082,gold,0,pi/4);
    }
    f.mark(0,.126,.07,.151,.151,gold,0,pi/4);
  },
  robot(k) {
    const f = frame(k);
    for (const s of sides) {
      f.pad(s*.147,.087,.058,.197,.174,.461,dark);
      f.box(s*.147,.219,-.01,.116,.216,.127,grey);
      f.box(s*.147,.099,.272,.106,.039,.072,warm,1.4);
      f.rod([s*.184,.539,0],[s*.252,.309,.139],.054,gold);
      f.oval(s*.245,.319,.152,.073,.068,.086,white);
    }
    f.pad(0,.439,-.046,.412,.364,.391,TEAM,.074);
    f.box(0,.448,.151,.257,.152,.069,white);
    f.mark(0,.449,.207,.161,.057,black);
    for (let i = -1; i <= 1; i++) f.mark(i*.045,.449,.228,.027,.033,i === 1 ? orange : mint,1.4);
    f.rod([0,.561,0],[0,.721,0],.089,grey);
    f.pad(0,.777,-.04,.569,.302,.501,TEAM,.082);
    f.pad(0,.776,.191,.47,.216,.114,black);
    for (const s of sides) f.oval(.114*s,.791,.248,.041,.059,.022,mint,8,2);
    f.rod([.13,.888,-.119],[.176,.981,-.143],.015,gold);
    f.oval(.176,.979,-.143,.03,.03,.03,rose,6,1.4);
  },
  catbed(k) { sleepingCat(frame(k)); },
};

function monitor(f,c) {
  f.box(0,0,0,1,1,.08,dark);
  f.mark(0,0,.061,.931,.867,ink,1.2);
  for (let i = 0; i < 5; i++) {
    f.mark(-.238,.277-i*.121,.082,.314-.033*i,.044,i ? ice : c,1.3);
    const h = .236+.154*Math.sin(i*1.62);
    f.mark(.071+.076*i,h/2-.224,.082,.051,h,i === 3 ? gold : c,1.4);
  }
  f.mark(0,-.333,.082,.778,.024,sea,1.2);
}

function cup(f,c) {
  f.turn(12,[0,.041],[.118,.052,c],[.127,.052,honey],[.127,.043,ivory],[.113,.043,ivory],[.113,0,walnut]);
  f.wire([[.037,.099,0],[.083,.097,0],[.086,.041,0],[.036,.022,0]],.01,c);
}

function shade(f,h,r) {
  const y = h-1.36*r;
  f.turn(16,[0,0],[0,r*.85,dark],[r*.24,r*.85,TEAM],[r*.39,r*.42,gold],
    [r*.49,r*.108,copper],[y+.062,r*.108,gold],[y+.091,r*.31,dark],[y+.14,0,warm,2]);
  f.turn(20,[y,0],[y,r*.923,warm,2.2],[y,r,gold],[y+.029,r,TEAM],
    [h-.053,.72*r,TEAM],[h-.028,.7*r,gold],[h,.61*r,TEAM],[h,0,ivory,1.6]);
  f.oval(0,y,0,r*.45,r*.226,r*.45,warm,10,2);
}

function projector(f) {
  f.turn(12,[0,0],[0,.536,black],[.082,.55,steel],[.139,.498,TEAM],[.169,.451,ice,1.7],
    [.417,.379,TEAM],[.481,.45,TEAM],[.551,.45,dark],[.551,.369,mint,1.5],
    [.504,.306,ink],[.504,.158,sea,1.6],[.571,0,ice,2.4]);
}

function orbit(f,r,c,n) {
  f.turn(n,[-.007,r-.008],[-.007,r+.008,c,1.7],[.007,r+.008,c,1.7],
    [.007,r-.008,c,1.7],[-.007,r-.008,c,1.7]);
}

// Folded leaves. The ridge follows the stem and the outer edges droop.
function leaf(f,a,b,w,i,bow = .056) {
  const x = b[0]-a[0], z = b[2]-a[2], d = Math.hypot(x,z) || 1;
  const mid = a.map((v,j) => (v+b[j])*.5);
  mid[1] += bow;
  const l = [mid[0]+w*z/d,mid[1],mid[2]-w*x/d];
  const r = [mid[0]-w*z/d,mid[1],mid[2]+w*x/d];
  const ridge = [mid[0]-x*.09,mid[1]+w*.54,mid[2]-z*.09];
  const c = [jade,green,lime,pine][i%4];
  const keel = [mid[0]+x*.03,mid[1]-w*.37,mid[2]+z*.03];
  f.faces([...a,...ridge,...l, ...l,...ridge,...b, ...a,...l,...keel, ...l,...b,...keel],c);
  f.faces([...a,...r,...ridge, ...ridge,...r,...b, ...a,...keel,...r, ...keel,...b,...r],i%2 ? jade : green);
}

function pot(f,r,h) {
  f.scale(r,h,r).turn(16,[0,0],[0,.681,walnut],[.109,.701,TEAM],[.156,.72,gold],
    [.759,.91,TEAM],[.81,1,honey],[.922,1,TEAM],[1,.93,TEAM],[1,.807,honey],
    [.893,.783,walnut],[.893,0,walnut]);
}

function trough(f,w,h,d) {
  f.pad(0,h/2,0,w,h,d,TEAM);
  f.box(0,h-.016,0,w-.098,.074,d-.085,walnut);
  for (const s of sides) f.box(s*w*.342,h*.51,0,.033,h*.989,d+.036,honey);
}

function citrus(f, compact = false) {
  if (compact) trough(f,1.153,.531,1.153);
  else pot(f,.524,.619);
  f.rod([0,.511,0],[-.103,1.763,.03],.119,walnut,0,.056);
  for (let i = 0; i < 10; i += compact ? 2 : 1) {
    const limb = f.sub(0,0,0,0,i*2.4);
    const y = 1.614+.101*i, r = i < 6 ? .473 : i < 9 ? .342 : .072;
    limb.rod([0,1.129+i*.061,0],[0,y,r],.055,oak,0,.027);
    limb.oval(0,y,r,.394,.364,.387,i%2 ? jade : pine,compact ? 7 : 8);
    limb.oval(.073,y+.157,r,.271,.214,.313,i%3 ? green : lime,6);
    for (const s of sides) {
      limb.oval(s*.169,y-.138,r+.291,.083,.086,.084,orange,4);
      leaf(limb,[s*.161,y-.067,r+.291],[s*.282,y+.038,r+.331],.063,i);
    }
  }
}

function fish(f,c) {
  f.oval(0,0,0,.129,.072,.044,c,6);
  f.rod([-.086,0,0],[-.185,0,0],.009,c,0,.064,4);
  f.rod([-.036,.031,0],[-.057,.108,0],.036,honey,0,0,4);
  for (const s of sides) {
    const side = f.scale(1,1,s);
    side.mark(.068,.021,.047,.021,.021,black,0,pi/4);
    side.mark(-.037,0,.048,.024,.094,ivory,0,-.256);
  }
}

function reef(f,big) {
  const w = big ? 3 : 1.8, h = big ? 2.4 : 1.5, d = big ? .8 : .6;
  f.box(0,.154,0,w,.308,d,TEAM);
  f.box(0,h-.063,0,w,.126,d,TEAM);
  f.box(0,h/2,-d/2+.043,w-.058,h-.146,.066,0x114f83,1.3);
  f.box(0,.301,0,w-.077,.067,d-.041,sea,1.5);
  f.box(0,h-.129,0,w-.096,.057,d-.124,ice,1.8);
  for (const s of sides) {
    f.box(s*(w/2-.038),h/2,d/2-.041,.059,h-.18,.064,gold);
    f.box(s*(w/2-.046),h/2,-d/2+.042,.078,h-.164,.098,dark);
    f.mark(s*w*.244,.149,d/2+.021,w*.416,.017,honey);
  }
  const count = big ? 9 : 5;
  for (let i = 0; i < count; i++) {
    const x = (w-.39)*(i/(count-1)-.5);
    const patch = f.sub(x,.316,i%2 ? .071 : -.069);
    const length = (i%2 ? .22 : .39)*(big ? 1.66 : 1);
    patch.oval(0,.041,0,.152,.092,.131,i%2 ? plum : pine,6);
    for (let j = -1; j <= 1; j++) {
      leaf(patch,[0,.06,0],[.112*j+.011,length*(j ? .92 : 1.4),.088*j],.052,i+2);
    }
    const c = [rose,orange,violet][i%3];
    for (const s of sides) patch.rod([.028,.051,.056],[.073*s,.216+.055*s,.132],.034,c,1.2,.018,4);
  }
  const school = [[-.23,.561,.053,orange],[.218,.693,-.074,rose],[.086,.278,.121,gold],
    [-.345,.793,-.163,violet],[.347,.356,.048,ice],[-.147,.352,-.143,red],[.013,.825,.093,mint]];
  for (const [x,y,z,c] of school.slice(0,big ? 7 : 3)) {
    const size = big ? 1.37 : 1;
    fish(f.sub(x*w,.322+y*(h-.469),z,0,x > 0 ? pi : 0,x*.47).scale(size,size,size),c);
  }
  for (let i = 0; i < (big ? 7 : 4); i++)
    f.oval(-w*.339+.038*Math.cos(i*2),.766+i*.082,.089,.019,.019,.019,ice,4,1.7);
}

function sleepingCat(f) {
  f.scale(1,1,.827).turn(16,[0,0],[0,.241,walnut],[.064,.273,oak],[.083,.283,honey],
    [.157,.301,TEAM],[.18,.289,honey],[.18,.26,TEAM],[.136,.247,TEAM],[.136,0,TEAM]);
  f.oval(.027,.217,-.024,.209,.112,.166,oak,12);
  for (let i = 0; i < 3; i++) f.oval(.031+i*.046,.288-i*.008,-.026,.018,.048,.083,walnut,6);
  const head = f.sub(-.101,.252,.078,-.163,-.181,.144);
  head.oval(0,0,0,.113,.094,.091,honey,10);
  for (const s of sides) {
    head.rod([s*.066,.048,0],[s*.084,.135,-.013],.048,oak,0,0,5);
    head.faces([s*.07-.027,.065,.044,s*.07+.027,.065,.044,s*.084,.119,.016],rose);
    head.wire([[s*.024,.004,.09],[s*.046,-.006,.086],[s*.069,.007,.074]],.005,walnut);
    head.oval(s*.019,-.034,.083,.028,.022,.021,ivory,6);
    head.oval(s*.056,-.081,.04,.048,.029,.056,ivory,6);
  }
  head.oval(0,-.021,.106,.011,.008,.007,plum,6);
  f.wire([[.182,.224,-.076],[.219,.204,.016],[.149,.194,.117],[.047,.186,.157]],.048,oak);
  f.oval(.031,.185,.154,.064,.039,.037,ivory);
}

// Room fittings use a local floor and face the nearest passage. Each corner
// has just under 1.85 m along either wall, including projecting controls.
function workstation(f,c,kind) {
  f.box(0,1.283,-.649,1.644,2.454,.448,dark);
  f.box(0,.497,-.044,1.564,.994,1.203,grey);
  f.box(0,.985,.002,1.72,.158,1.391,black);
  for (let j = 0; j < 3; j++) drawer(f,0,.202+j*.268,.569,1.426,.223,j ? TEAM : dark);
  for (const s of sides) {
    f.box(.801*s,1.743,-.516,.093,1.559,.178,steel);
    f.box(.801*s,1.918,-.419,.048,1.067,.073,c,1.5);
  }
  f.box(0,2.48,-.357,1.706,.169,.727,TEAM);
  f.box(0,2.392,-.226,1.353,.062,.28,warm,1.6);
  if (kind === 'tools') {
    for (let i = -3; i <= 3; i++) {
      const x = i*.191, y = 1.873+.151*Math.sin(i*3.86);
      f.rod([x,y-.359,-.36],[x,y+.161,-.36],.033,steel);
      f.box(x,y-.27,-.364,.086,.221,.112,i%2 ? gold : red);
      if (i%2) f.box(x,y+.13,-.36,.169,.109,.123,steel);
      else f.sub(x,y+.125,-.36,half).turn(6,[-.063,.044],[-.063,.093,grey],
        [.057,.093,grey],[.057,.05,steel],[.057,0,black]);
    }
    f.box(-.311,1.161,.164,.583,.222,.448,TEAM);
    for (const s of sides) f.box(-.311+s*.206,1.317,.164,.14,.181,.367,steel);
    f.rod([-.749,1.16,.183],[.172,1.16,.183],.037,gold);
    f.rod([.129,1.143,-.019],[.129,1.143,.424],.021,white);
  } else {
    monitor(f.sub(0,1.816,-.372).scale(1.37,.902,1),c);
    const panel = f.sub(0,1.108,.343,-1.288);
    panel.box(0,0,0,1.419,.409,.117,grey);
    panel.box(-.159,0,.048,.973,.336,.062,black);
    for (let j = -1; j <= 1; j++) for (let i = 0; i < 8; i++)
      panel.mark(-.565+i*.116,.089*j,.1,.087,.055,(i+j)%5 ? steel : c,.7);
    for (const s of sides) panel.rod([.502,.097*s,.016],[.502,.097*s,.146],.072,s < 0 ? orange : c,1.3);
    cup(f.sub(.588,1.062,-.142),ivory);
  }
}

function airBank(f) {
  f.box(0,1.923,-.682,1.725,3.678,.397,grey);
  for (let i = -1; i <= 1; i++) {
    const tank = f.sub(i*.541,0,-.071);
    tank.turn(10,[0,.246],[.286,.249,dark],[.363,.23,steel],[.704,.23,TEAM],
      [.773,.242,white],[2.464,.242,i ? sea : pine],[2.569,.242,TEAM],[2.814,.229,white],
      [2.993,.131,steel],[3.131,.087,gold],[3.427,.087,copper]);
    tank.box(0,1.609,.236,.056,1.358,.051,mint,1.2);
    tank.sub(0,3.071,.121,half).turn(10,[0,.123],[.138,.123,black],[.138,0,ivory]);
    tank.mark(0,3.087,.28,.014,.112,red,0,i*.73);
  }
  f.rod([-.794,3.388,-.071],[.794,3.388,-.071],.097,copper);
  for (const s of sides) f.rod([s*.74,3.389,-.721],[s*.74,3.389,-.025],.092,steel);
  f.box(0,.124,-.089,1.767,.248,1.139,dark);
}

function furnace(f) {
  f.turn(12,[0,.861],[.306,.861,black],[.421,.786,grey],[.521,.762,TEAM],
    [.766,.643,steel],[1.046,.58,copper],[2.132,.58,orange,2],[2.357,.697,copper],
    [2.697,.697,dark],[2.841,.481,TEAM],[3.191,.401,steel],[4.2,.398,grey]);
  for (let i = 0; i < 8; i++) {
    const rib = f.sub(0,0,0,0,i*pi/4);
    rib.box(0,1.576,.589,.145,1.631,.174,dark);
    rib.box(0,1.571,.663,.062,.833,.079,gold);
    rib.box(0,2.58,.679,.231,.187,.116,grey);
  }
  for (let i = 0; i < 3; i++) f.turn(12,[3.17+i*.348,.391],[3.17+i*.348,.483,copper],
    [3.283+i*.348,.483,gold],[3.283+i*.348,.391,copper]);
}

function press(f) {
  f.box(0,.517,0,1.68,1.034,1.46,TEAM);
  f.box(0,1.06,0,1.773,.209,1.677,dark);
  for (const s of sides) {
    f.rod([s*.671,.901,-.321],[s*.671,3.292,-.321],.131,steel);
    f.box(s*.664,2.768,-.318,.362,.877,.421,orange);
    f.mark(s*.664,2.736,-.087,.186,.45,black);
    for (let i = 0; i < 3; i++) f.box(s*.39,.427+i*.119,.716,.531,.054,.086,black);
  }
  f.box(0,3.244,-.044,1.708,.473,1.067,TEAM);
  f.rod([0,2.064,0],[0,3.269,0],.238,steel);
  f.box(0,2.105,0,1.096,.269,.981,dark);
  for (let i = -3; i <= 3; i++) f.mark(i*.138,2.105,.512,.077,.204,gold,0,-.48);
  for (let i = -2; i <= 2; i++) f.rod([-.648,1.176,i*.298],[.648,1.176,i*.298],.094,grey);
  for (const s of sides) f.box(.244*s,1.376,.223,.412,.224,.839,s < 0 ? copper : steel);
}

function cargo(f,folds = 3) {
  for (const s of sides) {
    f.box(s*.829,1.819,-.044,.096,3.638,1.638,dark);
    f.box(s*.829,1.803,.769,.059,3.471,.069,TEAM);
  }
  const pitch = 3.47/folds;
  for (let i = 0; i < folds; i++) {
    const rack = f.sub(0,i*pitch,0);
    rack.box(0,.114,0,1.695,.162,1.584,steel);
    for (const s of sides) {
      const crate = rack.sub(s*.386,pitch*.536,-.072);
      const h = pitch-.275;
      crate.box(0,0,0,.719,h,1.253,i%2 ? TEAM : s < 0 ? oak : grey);
      for (const u of sides) {
        crate.box(u*.247,0,0,.073,h+.031,1.327,walnut);
        crate.mark(u*.247,h*.311,.685,.052,.109,orange);
      }
      crate.box(0,h*.259,.625,.323,.082,.117,black);
      crate.mark(0,-.074,.648,.271,.129,ivory);
      for (let j = 0; j < 3; j++) crate.mark(.067*j-.067,-.074,.669,.021+.009*j,.087,dark);
    }
    rack.mark(-.497,.081,.813,.327,.055,lime,1.3);
  }
}

function growRack(f) {
  for (const s of sides) f.box(s*.797,1.801,-.544,.073,3.354,.124,steel);
  for (let i = 0; i < 3; i++) {
    const tier = f.sub(0,i*1.087,-.177);
    tier.box(0,.18,0,1.731,.36,.929,TEAM);
    tier.box(0,.337,0,1.528,.096,.816,walnut);
    tier.box(0,1.086,0,1.681,.098,.657,dark);
    tier.box(0,1.027,0,1.423,.05,.398,i%2 ? rose : warm,1.7);
    for (let j = 0; j < 5; j++) {
      const stem = tier.sub((j-2)*.296,.36,j%2 ? .167 : -.167);
      for (let a = 0; a < 4; a++) leaf(stem.sub(0,0,0,0,a*1.9+i),[0,0,0],
        [0,.247+(i+j+a)%4*.076,.193],.089,j+a);
      stem.oval(0,.255,.047,.069,.083,.061,i ? red : gold,4);
    }
  }
}

function research(f) {
  f.box(0,.466,0,1.681,.932,1.341,white);
  f.box(0,.961,0,1.766,.132,1.456,dark);
  for (const s of sides) {
    drawer(f,s*.413,.469,.674,.786,.712);
    f.box(s*.738,1.941,-.463,.104,1.881,.151,grey);
  }
  f.box(0,2.83,-.027,1.669,.259,1.16,white);
  f.box(0,2.697,0,1.517,.072,.781,violet,1.3);
  for (let i = -2; i <= 2; i++) {
    const vial = f.sub(i*.3,0,-.146);
    const fill = 1.546+.271*Math.sin(i*1.95);
    vial.turn(8,[1.011,.133],[1.143,.134,grey],[1.216,.105,steel],
      [fill,.105,[mint,rose,violet,lime,ice][i+2],1.3],[2.198,.099,sea],
      [2.263,.113,white],[2.376,.115,TEAM],[2.414,.036,grey],[2.714,.036,copper]);
    vial.mark(0,2.074,.121,.113,.046,white);
  }
  monitor(f.sub(.392,1.191,.448,-.738).scale(.741,.403,1),mint);
  f.box(-.386,1.07,.399,.603,.124,.391,grey);
  for (let i = -1; i <= 1; i++) f.rod([-.386+i*.159,1.113,.432],[-.386+i*.159,1.379,.432],.052,i ? rose : mint,1.3);
}

function capsule(f,medical) {
  const c = medical ? mint : gold;
  f.box(0,1.831,-.771,1.746,3.662,.185,dark);
  f.turn(12,[0,.84],[.239,.84,grey],[.371,.701,black],[.592,.756,TEAM],
    [.737,.762,steel],[2.689,.744,white],[2.817,.748,TEAM],[3.093,.622,grey],
    [3.245,.34,dark],[3.245,0,steel]);
  f.pad(0,1.747,.572,.916,1.946,.417,dark,.182);
  f.pad(0,2.124,.748,.78,.901,.218,medical ? sea : ink,.1);
  f.mark(-.171,2.308,.878,.087,.332,ice,1.4,-.521);
  f.mark(.059,2.377,.878,.174,.059,ice,1.3);
  f.box(0,1.278,.774,.754,.541,.134,TEAM);
  if (medical) cross(f.sub(0,1.27,.863),.371,ivory);
  else for (const s of sides) f.mark(.153*s,1.28,.862,.287,.094,c,1.3,-s*.55);
  for (const s of sides) {
    f.box(s*.632,1.748,.457,.129,2.084,.18,steel);
    f.box(s*.632,1.796,.539,.048,1.609,.073,c,1.7);
    f.rod([s*.593,2.916,-.082],[s*.593,3.516,-.082],.088,copper);
    f.rod([s*.593,3.458,-.726],[s*.593,3.458,-.034],.104,grey);
  }
}

function cross(f,w,c) {
  f.mark(0,0,0,w,w*.32,c,1.3);
  for (const s of sides) f.mark(0,s*w*.33,0,w*.32,w*.34,c,1.3);
}

function receiver(f) {
  f.box(0,1.76,-.371,1.746,3.52,.953,dark);
  for (let i = 0; i < 3; i++) {
    const rack = f.sub(0,.614+i*1.113,.093);
    rack.box(0,0,0,1.644,1.036,.227,TEAM);
    const scope = rack.sub(-.296,0,0,half);
    scope.turn(16,[.086,.468],[.213,.458,grey],[.213,.402,black],[.172,0,ink,1.2]);
    for (const r of [.151,.291]) scope.turn(16,[.237,r],[.237,r-.016,mint,1.5]);
    const trace = rack.sub(-.296,0,0,0,0,.721*i);
    trace.mark(0,.181,.261,.017,.358,lime,1.4);
    trace.mark(.106,-.15,.261,.054,.054,gold,1.3);
    for (let j = -3; j <= 3; j++) {
      rack.mark(.476,.109*j,.135,.471,.067,black);
      rack.mark(.381,.109*j,.156,.207+.138*Math.sin(i+j),.027,ice,1.3);
      rack.mark(.627,.109*j,.156,.041,.039,j%2 ? mint : rose,1.4);
    }
  }
}

function berth(f) {
  f.box(0,1.386,-.791,1.788,2.772,.142,walnut);
  f.box(0,.381,-.243,1.778,.581,1.19,oak);
  for (const s of sides) drawer(f,s*.429,.363,.369,.81,.439);
  f.pad(0,.739,-.213,1.752,.204,1.111,ivory,.086);
  f.pad(.24,.824,-.197,1.262,.182,1.147,TEAM,.072);
  f.box(-.269,.875,-.197,.114,.131,1.131,honey);
  f.pad(-.614,.897,-.193,.401,.186,.844,ivory,.08);
  f.box(0,2.669,-.328,1.768,.163,1.014,oak);
  f.box(0,2.57,-.39,1.325,.091,.156,warm,1.6);
  monitor(f.sub(.278,1.791,-.671).scale(.871,.554,1),warm);
  for (const s of sides) f.box(s*.845,1.401,-.452,.092,2.674,.694,TEAM);
}

export function within(k,t) {
  const f = frame(k);
  const a = f.sub(2.375,-2.1,-2.375);
  const b = f.sub(2.375,-2.1,2.375,0,-half);
  const c = f.sub(-2.375,-2.1,2.375,0,pi);
  switch (t) {
    case 'quarters':
      berth(a);
      berth(c);
      break;
    case 'life':
      airBank(a);
      workstation(b,mint);
      airBank(c);
      break;
    case 'workshop':
      workstation(a,gold,'tools');
      press(b);
      cargo(c,2);
      break;
    case 'refinery':
      furnace(a);
      press(b);
      furnace(c);
      break;
    case 'garden':
      growRack(a);
      citrus(b,true);
      growRack(c);
      break;
    case 'store':
      cargo(a);
      cargo(b,2);
      cargo(c);
      break;
    case 'lab':
      research(a);
      workstation(b,violet);
      research(c);
      break;
    case 'hangar':
    case 'medbay':
      capsule(a,t === 'medbay');
      workstation(b,t === 'medbay' ? mint : gold);
      capsule(c,t === 'medbay');
      break;
    case 'spy':
      receiver(a);
      workstation(b,ice);
      receiver(c);
      break;
  }
}

// Exterior overlays leave the central wall area clear for doors and glass.
// Narrow shoulder panels repeat the roof colours on stacked rooms.
const signal = {
  hall: warm, quarters: warm, life: mint, workshop: gold, refinery: orange,
  garden: lime, store: copper, lab: violet, hangar: ice, spy: blue, medbay: red,
};

function shoulders(f,t) {
  for (let i = 0; i < 4; i++) {
    const wall = f.sub(0,0,0,0,i*half);
    for (const s of sides) {
      const rail = wall.sub(2.932*s,0,3.407);
      rail.box(0,0,0,.736,4.228,.09,dark);
      rail.mark(0,.15,.067,.494,3.331,TEAM);
      rail.mark(0,1.298,.089,.541,.226,signal[t],1.2);
      if (t === 'medbay') cross(rail.sub(0,.311,.09),.451,white);
      else for (let j = 0; j < 3; j++) rail.mark(0,-1.167+j*.263,.089,.374,.106,grey,0,.316*s);
      if (i < 2) wall.box(2.971*s,-2.208,0,.409,.166,5.431,grey);
    }
  }
}

function ribs(f) {
  for (const s of sides) for (const u of sides) {
    f.box(s*3.403,0,u*3.403,.152,4.519,.152,steel);
    f.box(0,s*2.206,u*3.39,6.967,.166,.133,grey);
    f.box(u*3.38,s*2.19,0,.129,.19,6.657,grey);
    f.box(s*3.404,u*1.778,3.408,.185,.347,.18,TEAM);
    f.box(s*3.404,u*1.778,-3.408,.185,.347,.18,TEAM);
    f.box(s*1.583,u*2.214,0,.095,.134,6.814,steel);
  }
}

function roof(f,t) {
  const c = signal[t];
  if (t === 'hall' || t === 'quarters') {
    for (const s of sides) {
      f.box(s*2.593,2.284,0,.786,.293,6.506,steel);
      f.box(s*2.593,2.421,0,.463,.074,5.64,TEAM);
      for (let i = -2; i <= 2; i++) f.box(s*2.593,2.459,i*1.054,.721,.103,.188,dark);
    }
    if (t === 'quarters') for (let i = -1; i <= 1; i++) {
      const pod = f.sub(0,0,i*1.79);
      pod.box(0,2.339,0,3.884,.384,1.513,dark);
      pod.box(0,2.575,0,3.163,.347,1.358,TEAM);
      for (let j = -2; j <= 2; j++) pod.box(.563*j,2.751,0,.377,.09,.939,warm,1.4);
    }
  } else if (t === 'life' || t === 'refinery') {
    for (const s of sides) {
      const tank = f.sub(s*1.501,0,0);
      if (t === 'life') {
        tank.box(0,2.406,0,2.273,.462,5.949,dark);
        for (const u of sides) tank.sub(u*.523,2.69,0,half).turn(8,
          [-2.782,0],[-2.544,.488,steel],[-2.231,.488,TEAM],[-2.098,.488,c,1.3],
          [2.043,.488,white],[2.256,.488,TEAM],[2.491,.488,grey],[2.732,0,steel]);
      } else {
        for (const u of sides) tank.sub(0,0,u*1.493).turn(10,[2.154,1.362],[2.513,1.269,dark],
          [2.589,1.044,TEAM],[2.911,.938,copper],[3.102,1.037,steel],
          [3.102,.776,dark],[2.844,.621,black],[2.844,0,c,2]);
        tank.box(1.386*s,2.392,0,.248,.433,5.785,copper);
      }
    }
  } else if (t === 'workshop' || t === 'store' || t === 'hangar') {
    for (const s of sides) {
      const skid = f.sub(s*1.531,0,0);
      skid.box(0,2.296,0,2.804,.284,6.234,dark);
      if (t === 'hangar') {
        skid.turn(12,[2.275,1.199],[2.68,1.208,grey],[2.795,1.112,TEAM],
          [2.795,.982,ice,1.6],[2.693,.888,black],[2.693,0,steel]);
        skid.box(0,2.698,0,.102,.069,1.729,black);
        for (const u of sides) {
          skid.box(0,2.509,u*2.188,2.351,.253,1.354,TEAM);
          for (let i = -2; i <= 2; i++) skid.box(.36*i,2.642,u*2.187,.154,.091,.734,gold,0,0,.404);
        }
      } else for (let i = -1; i <= 1; i++) {
        const bay = skid.sub(0,0,i*1.971);
        bay.box(0,2.61,0,2.597,.514,1.773,t === 'store' ? TEAM : grey);
        for (const u of sides) bay.box(u*.908,2.717,0,.173,.539,1.849,dark);
        if (t === 'store') bay.box(0,2.882,0,.739,.091,.296,honey);
        else for (let j = -2; j <= 2; j++) bay.box(0,2.873,j*.294,1.295,.146,.119,j ? dark : gold);
      }
    }
  } else if (t === 'garden') {
    for (let i = -2; i <= 2; i++) {
      const bow = f.sub(0,2.203,i*1.427);
      bow.box(0,.527,0,3.654,.159,.124,steel);
      for (const s of sides) {
        bow.box(s*2.451,.257,0,1.502,.164,.143,TEAM,0,0,0,-s*.397);
        bow.box(1.783*s,.516,0,.291,.229,.261,lime,1.3);
      }
    }
    for (const s of sides) f.box(2.944*s,2.296,0,.464,.346,6.228,pine);
  } else if (t === 'spy') {
    // Shallow tilted parabolic reflector with three feed struts.
    f.turn(12,[2.137,1.463],[2.543,1.206,dark],[2.592,.794,TEAM],[2.813,.581,grey]);
    const dish = f.sub(0,2.478,0,-.116);
    dish.turn(16,[0,.504],[.121,1.349,steel],[.444,2.467,grey],[.531,2.467,TEAM],
      [.211,1.312,white],[.112,.386,steel],[.112,0,dark]);
    for (let i = 0; i < 3; i++)
      dish.sub(0,0,0,0,2*pi*i/3).rod([0,.289,1.603],[0,.616,0],.049,dark);
    dish.turn(8,[.475,.122],[.694,.171,TEAM],[.728,0,ice,1.8]);
  } else if (t === 'lab' || t === 'medbay') {
    f.turn(16,[2.125,2.792],[2.487,2.649,grey],[2.612,2.446,TEAM],[2.699,2.317,c,1.3],
      [2.854,2.166,white],[2.854,0,white]);
    if (t === 'medbay') cross(f.sub(0,2.878,0,-half),3.619,red);
    else {
      for (let i = 0; i < 3; i++) orbit(f.sub(0,2.925+i*.063,0,0,i*pi/3).scale(1,1,.367),1.838,violet,12);
      f.turn(8,[2.804,.314],[3.043,.394,TEAM],[3.239,0,ice,1.8]);
    }
  }
}

function collector(f) {
  f.box(0,-.538,0,6.461,.526,2.68,dark);
  for (const s of sides) {
    const unit = f.sub(1.646*s,0,0);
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
  else if (t === 'dome') ribs(f);
  else if (Object.hasOwn(signal,t)) {
    shoulders(f,t);
    roof(f,t);
  }
}
