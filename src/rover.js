import { exhaust } from './exhaust.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const v=(...p)=>new THREE.Vector3(...p);

// Longitudinal stations [z, centre height, half beam, half depth, lateral offset].
// The short facets at the chines pick up highlights along the edges of a panel.
function fairing(rows) {
  const section=[[-.62,1],[.62,1],[.73,.94],[.97,.53],[1,.4],[1,-.38],
    [.94,-.55],[.63,-.96],[.51,-1],[-.51,-1],[-.63,-.96],[-.94,-.55],
    [-1,-.38],[-1,.4],[-.97,.53],[-.73,.94]];
  const points=[],indices=[],n=section.length;
  for(const [z,y,w,h,x=0] of rows) {
    const start=points.length/3;
    for(const [a,b] of section) points.push(x+a*w,y+b*h,z);
    if(start) for(let j=0;j<n;j++){
      const a=start+j,b=start+(j+1)%n;
      indices.push(a-n,a,b,b,b-n,a-n);
    }
  }
  const last=points.length/3-n;
  for(let i=1;i<n-1;i++) indices.push(0,i,i+1,last,last+i+1,last+i);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setIndex(indices);
  const flat=g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

export function makeRover() {
  const group=new THREE.Group(), batches=new Map(), jets=[], wake={ports:[]};
  group.visible=false;
  const finish=(color,metalness,roughness)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const ceramic=finish(0xeff1eb,.22,.31), carbon=finish(0x273342,.42,.4);
  const rubber=finish(0x0d131b,.04,.74), titanium=finish(0x526479,.67,.33);
  const alloy=finish(0xa6b6bf,.74,.24), orange=finish(0xff5611,.28,.32), bronze=finish(0xbb7341,.7,.32);
  const light=(r,g,b)=>new THREE.MeshBasicMaterial({color:new THREE.Color(r,g,b)});
  const cyan=light(.045,1.8,3.8), rear=light(3,.09,.014), running=light(2.4,2.7,3), lens=light(0,0,0);
  const glass=finish(0x246686,.32,.11);
  Object.assign(glass,{transparent:true,opacity:.58,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  const halfPi=Math.PI/2, sides=[-1,1];
  function part(m,g,x=0,y=0,z=0,rx=0,ry=0,rz=0,parent=group) {
    if(!batches.has(parent)) batches.set(parent,new Map());
    const batch=batches.get(parent);
    if(!batch.has(m)) batch.set(m,[]);
    if(rx||ry||rz) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'ZYX')));
    if(x||y||z) g.translate(x,y,z);
    g.deleteAttribute('uv');
    batch.get(m).push(g.index?g.toNonIndexed():g);
  }
  const hull=(m,...rows)=>part(m,fairing(rows));
  const box=(m,x,y,z,w,h,d,...rot)=>part(m,new THREE.BoxGeometry(w,h,d),x,y,z,...rot);
  const pad=(m,x,y,z,w,h,d,...rot)=>part(m,new RoundedBoxGeometry(w,h,d,1,.015),x,y,z,...rot);
  const tube=(m,r,...pts)=>part(m,new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(pts.map(p=>v(...p))),pts.length*3,r,7,false));
  const disc=(m,x,y,z,r,d,rx=0,rz=0,n=16)=>part(m,new THREE.CylinderGeometry(r,r,d,n),x,y,z,rx,0,rz);
  const ring=(m,x,y,z,r,t,rx=0)=>part(m,new THREE.TorusGeometry(r,t,6,24),x,y,z,rx);
  // Side plates are drawn in profile (z,y), with a narrow machined bevel.
  function panel(m,x,depth,outline,bevel=.004) {
    const shape=new THREE.Shape(outline.map(([z,y])=>new THREE.Vector2(z,y)));
    const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,
      bevelSize:bevel,bevelSegments:1});
    part(m,g,x+depth/2,0,0,0,-halfPi);
  }
  // Collars and pistons share an axis, with spans measured along it.
  function shaft(a,b) {
    const start=v(...a),delta=v(...b).sub(start),length=delta.length();
    const q=new THREE.Quaternion().setFromUnitVectors(v(0,1,0),delta.clone().normalize());
    return (m,r,lo=0,hi=1,n=12)=>{
      const centre=start.clone().addScaledVector(delta,(lo+hi)/2);
      part(m,new THREE.CylinderGeometry(r,r,length*(hi-lo),n).applyQuaternion(q),...centre);
    };
  }
  function bolt(x,y,z,r=.012) {
    const out=Math.sign(x);
    disc(carbon,x,y,z,r*1.35,.005,0,halfPi,10);
    disc(alloy,x+out*.003,y,z,r,.005,0,halfPi,6);
    disc(rubber,x+out*.006,y,z,r*.46,.002,0,halfPi,6);
  }

  // A deep battery spine narrows between the rider's knees. The front
  // bulkhead and rear swingarm pivot carry the independent lift bogies.
  hull(carbon,[-1.81,.292,.106,.066],[-1.44,.31,.225,.144],[-.94,.34,.248,.232],
    [-.61,.274,.149,.22],[-.33,.241,.124,.205],[.27,.232,.13,.179],
    [.66,.324,.209,.196],[1.23,.385,.157,.109],[1.56,.418,.085,.043]);
  hull(titanium,[-1.54,.183,.094,.035],[-.76,.076,.157,.049],[-.43,.04,.125,.053],
    [.33,.045,.138,.056],[.79,.154,.139,.054],[1.26,.28,.081,.035]);
  pad(carbon,0,.002,-.04,.191,.049,.731);
  for(let i=0;i<8;i++) box(titanium,0,-.021,-.328+i*.083,.15,.016,.03,-.27);
  for(const end of sides){
    const z=end*1.451;
    disc(alloy,0,.265,z,.041,.218,0,halfPi);
    pad(titanium,0,.314,z,.139,.195,.143);
    for(let i=-1;i<=1;i++) box(carbon,0,.251+i*.027,z+end*.073,.093,.014,.011);
  }
  hull(rubber,[-.65,.425,.086,.041],[-.39,.444,.12,.064],[.27,.422,.157,.081],[.57,.487,.18,.069]);
  for(const s of sides) {
    const x=a=>s*a;
    panel(rubber,x(.127),.023,[[-.525,.33],[-.32,.11],[.24,.106],[.43,.293],[.315,.396],[-.4,.396]]);
    for(let i=0;i<11;i++) box(titanium,x(.151),.245,-.287+i*.048,.026,.188,.021,-.32);
    panel(carbon,x(.158),.025,[[-.431,.391],[-.329,.29],[.18,.287],[.29,.341],[.266,.405],[-.41,.436]]);
    panel(ceramic,x(.176),.022,[[-.423,.425],[-.306,.348],[.083,.343],[.129,.38],[.025,.447],[-.336,.477]]);
    for(let i=0;i<3;i++) box(orange,x(.193),.393,-.257+i*.038,.004,.064,.017,-.53);
    for(const z of [-.336,.013]) bolt(x(.192),.402,z,.009);
    tube(alloy,.031,[x(.185),.417,-.91],[x(.193),.235,-.68],[x(.171),.087,-.427],
      [x(.17),.09,.21],[x(.254),.333,.58]);
    tube(orange,.013,[x(.185),.3,-.683],[x(.209),.136,-.455],[x(.208),.13,.14],[x(.249),.251,.472]);
    tube(rubber,.019,[x(.154),.395,.064],[x(.187),.35,.165],[x(.19),.174,.225],[x(.231),.173,.422],[x(.247),.315,.545]);
    // Serrated footboards, heel stops and tie rods.
    pad(carbon,x(.263),.046,-.279,.219,.066,.552);
    pad(titanium,x(.27),.077,-.281,.193,.022,.514);
    for(let i=0;i<10;i++) box(rubber,x(.27),.092,-.493+i*.047,.177,.012,.026);
    panel(titanium,x(.367),.018,[[-.546,.067],[-.46,.014],[-.04,.014],[.092,.17],[.055,.191],[-.057,.069]]);
    for(const z of [-.446,-.096]) bolt(x(.38),.044,z,.009);
    const damper=shaft([x(.178),.19,.079],[x(.228),.463,.472]);
    damper(alloy,.021);
    damper(carbon,.046,.33,.93);
    for(let i=0;i<7;i++) damper(i===0?orange:bronze,.05,.33+i*.077,.364+i*.077);
    for(const [y,z] of [[.19,.079],[.444,.454]]) {
      disc(titanium,x(.211),y,z,.047,.085,0,halfPi);
      bolt(x(.256),y,z,.023);
    }
  }

  // Cantilevered saddle, welt, separately crowned pads and short stitches.
  hull(titanium,[-.45,.486,.069,.025],[-.27,.47,.12,.024],[.18,.478,.158,.033],[.48,.57,.17,.028]);
  const seat=[[-.432,.501,.068,.026],[-.246,.51,.117,.051],[.04,.514,.139,.055],
    [.19,.53,.151,.055],[.365,.587,.164,.056],[.459,.622,.156,.047]];
  hull(rubber,...seat);
  for(const s of sides){
    tube(orange,.004,...seat.map(([z,y,w])=>[s*w,y+.011,z]));
  }
  for(let i=0;i<12;i++){
    const z=-.244+i*.053, w=.167+i*.006;
    const top=.561+(z+.244)*.037+.064*Math.max(0,z-.04)+.23*Math.max(0,z-.19);
    const pitch=z>.19?-.32:z>.04?-.1:-.037;
    pad(carbon,0,top+.001,z,w,.03,.049,pitch);
    for(const s of sides) for(const offset of [-.011,.011]){
      box(alloy,s*(w/2-.016),top+.016-pitch*offset,z+offset,.003,.002,.013,pitch);
    }
  }

  // Split prow. A dark gasket remains visible between the hood, brow
  // and cheek armour. The centre stripe follows the crown of the hood.
  hull(rubber,[-1.88,.346,.154,.073],[-1.635,.393,.23,.112],[-1.166,.478,.262,.162],
    [-.938,.488,.244,.191],[-.654,.397,.131,.132]);
  hull(ceramic,[-1.91,.427,.126,.019],[-1.754,.448,.188,.053],[-1.33,.525,.253,.099],
    [-1.128,.566,.249,.107],[-1.064,.577,.216,.094]);
  hull(orange,[-1.915,.444,.045,.006],[-1.754,.499,.052,.006],[-1.33,.622,.067,.006],
    [-1.128,.671,.061,.006],[-1.062,.669,.053,.006]);
  hull(ceramic,[-1.05,.571,.214,.097],[-.922,.559,.221,.112],[-.754,.51,.159,.079],[-.621,.438,.104,.055]);
  hull(titanium,[-1.903,.27,.12,.02],[-1.709,.249,.196,.035],[-1.35,.206,.179,.04],[-1.063,.21,.206,.026]);
  pad(carbon,0,.343,-1.882,.312,.142,.054);
  pad(rubber,0,.344,-1.911,.282,.113,.018);
  disc(alloy,0,.346,-1.921,.049,.015,halfPi);
  disc(rubber,0,.346,-1.934,.042,.016,halfPi);
  disc(cyan,0,.346,-1.943,.026,.004,halfPi);
  disc(carbon,0,.346,-1.946,.018,.004,halfPi);
  disc(glass,0,.346,-1.95,.036,.004,halfPi);
  for(const s of sides) {
    const x=a=>s*a;
    for(const offset of [.071,.115]){
      disc(titanium,x(offset),.346,-1.923,.022,.009,halfPi);
      disc(lens,x(offset),.346,-1.93,.017,.007,halfPi);
    }
    pad(running,x(.092),.386,-1.923,.079,.011,.008);
    // Paired louvres follow the slope of the bonnet.
    pad(carbon,x(.11),.594,-1.449,.067,.014,.213,-.282);
    for(let i=0;i<5;i++){
      box(titanium,x(.11),.58+i*.01,-1.519+i*.034,.052,.009,.017,-.57);
    }
    // Flared side fairing above the weapon, with a slotted intake aft.
    hull(ceramic,[-1.78,.417,.027,.028,x(.192)],[-1.441,.489,.108,.069,x(.264)],
      [-1.146,.529,.125,.095,x(.299)],[-1.002,.552,.101,.079,x(.3)],[-.829,.544,.027,.029,x(.206)]);
    tube(carbon,.016,[x(.212),.416,-1.767],[x(.373),.471,-1.44],[x(.418),.501,-1.153]);
    tube(cyan,.008,[x(.223),.417,-1.751],[x(.387),.474,-1.44],[x(.43),.504,-1.153]);
    bolt(x(.425),.544,-1.144,.009);
    panel(carbon,x(.266),.061,[[-1.195,.451],[-.94,.274],[-.746,.268],[-.677,.435],[-.821,.569],[-1.092,.571]]);
    panel(ceramic,x(.303),.024,[[-.987,.557],[-.891,.489],[-.779,.486],[-.699,.395],[-.672,.475],[-.806,.579],[-.946,.588]]);
    for(let i=0;i<5;i++) box(alloy,x(.301),.391,-.968+.048*i,.022,.136,.016,-.51);
    bolt(x(.32),.536,-.845);
    // Recoil cradle and trunnion, vented barrel jacket, inset bore.
    disc(titanium,x(.319),.372,-1.146,.105,.224,0,halfPi);
    disc(carbon,x(.438),.372,-1.146,.079,.024,0,halfPi);
    disc(orange,x(.454),.372,-1.146,.057,.013,0,halfPi);
    bolt(x(.462),.372,-1.146,.027);
    const gun=shaft([x(.357),.372,-1.165],[x(.357),.372,-1.766]);
    gun(carbon,.067,0,.5,16);
    gun(alloy,.049,.5,.91,16);
    gun(titanium,.082,.054,.253);
    gun(orange,.078,.27,.325);
    for(let i=0;i<5;i++) gun(carbon,.063,.52+i*.061,.55+i*.061);
    gun(titanium,.067,.829,.959);
    gun(rubber,.056,.959,.994);
    ring(alloy,x(.357),.372,-1.762,.053,.007);
    ring(cyan,x(.357),.372,-1.764,.039,.004);
    tube(bronze,.012,[x(.277),.334,-.938],[x(.336),.286,-1.028],[x(.354),.283,-1.2],[x(.348),.326,-1.381]);
  }

  // Curved flyscreen swept back around the instrument binnacle.
  const windscreen=[],screenIndices=[];
  for(let i=0;i<=12;i++) {
    const u=i/6-1;
    const base=[u*.232,.636-.038*u*u,-1.274+.161*u*u];
    const top=[u*.203,.921-.06*u*u,-.883+.067*u*u];
    windscreen.push(...base,...top);
    if(i) screenIndices.push(2*i-2,2*i-1,2*i,2*i,2*i-1,2*i+1);
    if(i===0||i===12) shaft(base,top)(titanium,.012);
  }
  const screen=new THREE.BufferGeometry();
  screen.setAttribute('position',new THREE.Float32BufferAttribute(windscreen,3));
  screen.setIndex(screenIndices);
  screen.computeVertexNormals();
  part(glass,screen);
  tube(carbon,.007,...[-1,-.5,0,.5,1].map(u=>[u*.203,.921-.06*u*u,-.883+.067*u*u]));
  disc(titanium,0,.627,-.834,.092,.146);
  pad(carbon,0,.698,-.803,.286,.063,.098);
  const display=(m,x,y,z,w,h,d)=>pad(m,x,.779+y*.866+z*.5,-.797-y*.5+z*.866,w,h,d,-Math.PI/6);
  display(titanium,0,0,0,.348,.168,.061);
  display(rubber,0,0,.031,.326,.146,.018);
  display(glass,0,0,.044,.314,.133,.006);
  display(cyan,0,.045,.049,.271,.006,.003);
  for(let i=0;i<12;i++){
    const h=.012+i*.004;
    display(i<9?cyan:orange,.015+i*.01,-.039+h/2,.049,.006,h,.003);
  }
  ring(cyan,-.075,.779+.05*.5,-.797+.05*.866,.032,.003,-Math.PI/6);
  display(running,-.075,0,.05,.038,.005,.003);
  for(const s of sides){
    const x=a=>s*a;
    tube(titanium,.024,[x(.034),.674,-.827],[x(.115),.707,-.765],[x(.176),.751,-.724],[x(.223),.752,-.707]);
    const bar=shaft([x(.177),.75,-.724],[x(.393),.762,-.646]);
    bar(alloy,.024);
    bar(carbon,.045,.01,.186);
    bar(orange,.039,.186,.215);
    bar(rubber,.034,.215,.91);
    for(let i=0;i<9;i++) bar(carbon,.036,.247+i*.075,.265+i*.075);
    bar(alloy,.036,.914,.984);
    pad(s===1?orange:cyan,x(.204),.773,-.684,.026,.015,.017);
    tube(alloy,.009,[x(.194),.757,-.747],[x(.243),.759,-.778],[x(.343),.763,-.748],[x(.365),.764,-.731]);
    tube(carbon,.015,[x(.194),.736,-.752],[x(.289),.73,-.816],[x(.406),.748,-.756],[x(.394),.761,-.646]);
    pad(orange,x(.32),.749,-.803,.158,.057,.039,0,-s*.29);
    for(let k=0;k<2;k++) tube(k?bronze:rubber,.008,[x(.184),.735,-.731],
      [x(.196+k*.02),.655,-.678],[x(.15+k*.025),.56,-.69],[x(.175),.456,-.793]);
  }

  // Raised tail bridge with a recessed radiator between the two engines.
  hull(carbon,[.27,.447,.144,.069],[.505,.553,.211,.119],[.748,.575,.234,.119],
    [1.302,.526,.18,.091],[1.658,.489,.119,.052]);
  hull(ceramic,[.351,.536,.163,.044],[.513,.597,.213,.093],[.678,.621,.242,.092],[.82,.614,.214,.06]);
  hull(orange,[.461,.649,.047,.015],[.52,.68,.054,.018],[.678,.708,.073,.012],[.818,.67,.051,.011]);
  hull(rubber,[.814,.664,.161,.025],[1.33,.578,.117,.037],[1.592,.513,.086,.016]);
  for(let i=0;i<11;i++) {
    const z=.848+i*.051;
    box(titanium,0,.692-i*.0075,z,.292-i*.009,.028,.031,.45);
  }
  hull(ceramic,[1.403,.534,.142,.054],[1.574,.508,.148,.066],[1.724,.49,.108,.038]);
  pad(carbon,0,.468,1.719,.232,.083,.045);
  pad(rear,0,.482,1.746,.207,.019,.013);
  for(const s of sides) {
    const x=a=>s*a, axis=x(.357), y=.389;
    tube(alloy,.022,[x(.186),.618,.571],[x(.211),.687,.814],[x(.188),.667,1.165],[x(.135),.56,1.48]);
    tube(rubber,.015,[x(.134),.487,1.49],[x(.227),.405,1.552],[x(.277),.381,1.43]);
    hull(carbon,[.389,.366,.052,.056,x(.192)],[.705,.397,.154,.162,x(.288)],
      [1.003,y,.177,.176,axis],[1.531,y,.153,.148,axis],[1.634,y,.139,.136,axis]);
    hull(ceramic,[.342,.414,.022,.038,x(.203)],[.588,.487,.111,.117,x(.28)],
      [.848,.505,.161,.117,x(.334)],[1.037,.509,.158,.099,axis]);
    hull(ceramic,[1.053,.509,.158,.098,axis],[1.331,.513,.17,.086,axis],
      [1.529,.509,.156,.078,axis],[1.652,.492,.097,.038,axis]);
    hull(orange,[.489,.531,.017,.024,x(.258)],[.588,.598,.037,.012,x(.28)],
      [.848,.619,.05,.01,x(.334)],[1.037,.603,.049,.012,axis]);
    // The intake throat, heat exchanger and swept stabilizer share a
    // shoulder spar. The outer shield leaves the exchanger fins exposed.
    panel(rubber,x(.49),.05,[[.775,.397],[.922,.304],[1.454,.302],[1.553,.426],[1.384,.507],[.94,.496]]);
    for(let i=0;i<10;i++) box(i===0?orange:alloy,x(.519),.399,.923+i*.047,.021,.129,.018,-.45);
    panel(ceramic,x(.528),.024,[[.85,.49],[1.036,.55],[1.408,.55],[1.548,.48],[1.468,.454],[1.31,.478],[.99,.478]]);
    panel(titanium,x(.512),.02,[[.784,.386],[.93,.309],[1.387,.31],[1.478,.382],[1.431,.29],[.945,.265]]);
    for(const z of [1.012,1.381]) bolt(x(.545),.511,z,.009);
    panel(carbon,x(.394),.064,[[1.046,.561],[1.179,.629],[1.613,.75],[1.493,.541]]);
    panel(orange,x(.394),.044,[[1.09,.601],[1.248,.674],[1.696,.783],[1.577,.632],[1.431,.601]]);
    panel(ceramic,x(.421),.004,[[1.388,.662],[1.523,.72],[1.551,.727],[1.459,.67]],0);
    pad(carbon,x(.401),.548,1.598,.117,.038,.049);
    pad(rear,x(.401),.549,1.623,.093,.017,.012);
    // Turbine bell with a rolled lip, a recessed stator and overlapping
    // heat shields. The nozzle axis is local +Z, matching the plume.
    const bell=shaft([axis,y,1.513],[axis,y,1.86]);
    bell(titanium,.154,0,.31,24);
    bell(rubber,.147,.31,.51,24);
    bell(bronze,.153,.348,.41,24);
    bell(carbon,.149,.46,.58,24);
    const profile=[[.147,1.681],[.137,1.786],[.122,1.851],[.113,1.858],[.101,1.858],
      [.098,1.846],[.107,1.789],[.119,1.704]];
    part(titanium,new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),32),axis,y,0,halfPi);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8, dx=Math.cos(a),dy=Math.sin(a);
      box(i%2?carbon:alloy,axis+dx*.136,y+dy*.136,1.774,.014,.042,.151,0,-.151,a);
      box(alloy,axis+dx*.073,y+dy*.073,1.735,.081,.009,.041,.44,0,a+.31);
    }
    bell(rubber,.117,.56,.58,24);
    bell(carbon,.044,.58,.82,16);
    bell(cyan,.034,.82,.836,16);
    ring(cyan,axis,y,1.815,.099,.009);
    ring(alloy,axis,y,1.85,.114,.007);
    ring(bronze,axis,y,1.695,.149,.006);
    // drive() consumes each side in order: main, forward lift, aft lift.
    jets.push(exhaust(group,v(axis,y,1.86),v(s*.035,0,1),.072,wake));

    for(const end of sides) {
      const z=end*1.092, cx=x(.406);
      // Forks tie each pod back to the spine. A double-acting ram and
      // flexible supply lines span the opening between the two forks.
      for(const k of sides) {
        const pivot=z+k*.359;
        const link=shaft([x(.18),.232,pivot],[cx,.109,z+k*.214]);
        disc(carbon,x(.175),.265,pivot,.073,.156,0,halfPi);
        bolt(x(.256),.265,pivot,.027);
        link(carbon,.049);
        link(titanium,.053,.51,.69);
        link(alloy,.033,.69,1);
        disc(titanium,cx,.123,z+k*.214,.05,.12,0,halfPi);
        bolt(x(.47),.123,z+k*.214,.024);
      }
      const ram=shaft([x(.249),.268,z-end*.359],[x(.418),.12,z-end*.091]);
      ram(alloy,.026);
      ram(titanium,.045,.02,.57);
      ram(orange,.048,.464,.525);
      ram(rubber,.043,.865,.991);
      tube(bronze,.012,[x(.18),.23,z+end*.36],[x(.298),.208,z+end*.238],[cx,.155,z+.026],[cx,.082,z]);
      for(let j=0;j<2;j++) tube(j?orange:rubber,.011,[x(.214),.243,z-end*.401],
        [x(.336+j*.022),.153,z-end*.417],[x(.419+j*.022),.154,z-end*.364],[x(.457+j*.017),.078,z-end*.276]);

      // Laminated field shoe, twin luminous windings and copper bindings.
      // Both tips kick up, with the longer tip facing away from the rider.
      const rail=(m,y,h,w,length)=>hull(m,...[
        [-.92,.025,.5,.84,-.054],[-.58,.002,.96,.93,-.009],[-.33,0,1,1,0],
        [.42,0,1,1,0],[.81,.036,.79,.94,-.024],[1,.084,.32,.77,-.085]
      ].map(([t,lift,width,height,shift])=>[z+end*t*length,y+lift,w*width,h*height,cx+x(shift)])
        .sort((a,b)=>a[0]-b[0]));
      rail(carbon,-.018,.074,.149,.637);
      rail(titanium,-.069,.023,.151,.616);
      rail(cyan,-.046,.009,.154,.62);
      rail(rubber,-.014,.024,.153,.615);
      rail(cyan,.016,.009,.155,.625);
      rail(titanium,.036,.011,.15,.632);
      rail(ceramic,.071,.036,.148,.666);
      pad(titanium,x(.33),.086,z+end*.628,.116,.094,.051,-end*.21);
      pad(carbon,x(.353),.023,z-end*.577,.157,.121,.043);
      for(let j=-1;j<=1;j++) box(titanium,x(.353),.019+j*.021,z-end*.6,.091,.009,.009);
      for(let j=0;j<12;j++) {
        const d=(j-5.5)*.043;
        box(bronze,x(.561),-.014,z+d,.012,.049,.021,.24*end);
      }
      panel(carbon,x(.538),.035,[[z-.174,.065],[z-.134,.108],[z+.138,.108],[z+.166,.065]]);
      for(let j=-2;j<=2;j++) box(cyan,x(.56),.087,z+j*.044,.006,.008,.027);
      for(const k of sides){
        const dz=z+k*.329;
        pad(orange,x(.393),.106,dz,.127,.019,.116,-k*.084);
        for(let i=-1;i<=1;i++) box(carbon,x(.393),.117+i*.002,dz+i*k*.027,.082,.008,.009,-k*.084);
        bolt(x(.551),.069,z+k*.223,.009);
      }
      pad(end<0?running:rear,x(.321),.149,z+end*.662,.083,.018,.011);
      // Lower guard and radial jump vanes around the venturi.
      disc(titanium,cx,-.088,z,.133,.036,0,0,24);
      disc(rubber,cx,-.109,z,.119,.024,0,0,24);
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6;
        box(alloy,cx+.072*Math.cos(a),-.123,z+.072*Math.sin(a),.079,.018,.008,0,-a+.28);
      }
      disc(carbon,cx,-.125,z,.042,.018);
      ring(cyan,cx,-.131,z,.09,.008,halfPi);
      ring(alloy,cx,-.129,z,.116,.009,halfPi);
      jets.push(exhaust(group,v(cx,-.14,z),v(0,-1,0),.099,wake));
    }
  }
  for(const [parent,materials] of batches) for(const [mat,parts] of materials) {
    const mesh=new THREE.Mesh(mergeGeometries(parts),mat);
    if(mat.isMeshStandardMaterial && !mat.transparent) mesh.layers.enable(1);
    parent.add(mesh);
  }
  batches.clear();
  const wash=new THREE.PointLight(0x42caff,6,3);
  wash.position.y=-.22;group.add(wash);
  group.setLights=on=>{
    if(on)lens.color.setRGB(6.5,8,10);
    else lens.color.setRGB(.043,.074,.1);
  };
  let t=0;
  group.drive=(dt,speed,auto,burst,pressure,airDrive=0,parked=false)=>{
    t+=dt;
    const power=Math.max(airDrive,Math.min(1,speed/40));
    jets.forEach((fire,i)=>fire(i%3===0 ? (parked?0:1.6+29*power) : 35*Math.min(1,burst*8),t,dt));
    wash.intensity=3+power*2+pressure*2+burst*45;
    rear.color.setRGB(auto?1:3,auto?.46:.09,.014);
  };
  return group;
}

// Great-circle steering keeps the return route on the surface, even on tiny moons.
export function homeCourse(walk,ship,body) {
  const up=walk.pos.clone().sub(body.pos).normalize();
  const target=ship.pos.clone().sub(body.pos).normalize();
  const distance=up.angleTo(target)*body.R;
  const direction=target.addScaledVector(up,-target.dot(up));
  if(direction.lengthSq()<1e-14) direction.copy(walk.fwd);
  return {distance,direction:direction.normalize()};
}
