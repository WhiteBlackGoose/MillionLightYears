import * as THREE from 'three';
import { PI,H,TAU,D,signs,ink,caseBlue,steel,white,cream,brass,fire,red,cyan,blue,mint,amber,V,I,M,P,radial,sequence,B,C,O,T,ring,block,drum,beam,cable,merged,rotor,item,screen,keys,chair,consoleDesk,deck,rack,black,gun,alloy,linen,pad,disc,stud,inset,vent } from './instruments.js';
import { CAPS, IRIS } from '../plan.js';

const enamel=0xe6e1d3, hide=0x794635, web=0xef852e, graphite=0x293342;

// Small turned parts on the pod use real relief. The cradle is a single
// moving mesh, so its highlights come from geometry rather than the bake.
function bolt(k,f,x,y,z,r=.013,c=alloy) {
  disc(k,f,x,y,z,r,.016,c,6);
  stud(k,f,x,y,z+.013,r*.49,ink);
}
function socket(k,f,x,y,z,c) {
  disc(k,f,x,y,z,.041,.033,black,12);
  disc(k,f,x,y,z+.024,.036,.035,alloy,8);
  disc(k,f,x,y,z+.049,.027,.039,c,10);
  disc(k,f,x,y,z+.071,.022,.021,ink,10);
}
function couch(b) {
  // The original seat pan and back are inside this two-piece fairing.
  const pan=M(I,0,-.619,0,0,-H);
  pad(b,pan,0,0,0,.775,.743,.124,graphite,.099);
  pad(b,I,0,-.226,.425,.758,.759,.137,enamel,.098);
  pad(b,I,0,-.225,.49,.644,.661,.062,black,.064);
  pad(b,I,0,-.217,.514,.603,.609,.056,gun,.055);
  pad(b,I,0,.142,.399,.482,.233,.177,graphite,.078);
  pad(b,I,0,.135,.32,.412,.18,.122,hide,.05);
  pad(b,I,0,.146,.489,.326,.124,.038,alloy,.029);
  B(b,I,0,.143,.51,.245,.054,.014,ink);
  for(let i=0;i<5;i++)B(b,I,(i-2)*.044,.143,.518,.033,.019,.013,i<3?cyan:steel);
  // Heat exchanger with a split guard and latches.
  pad(b,I,0,-.183,.545,.474,.342,.061,ink,.039);
  vent(b,I,0,-.182,.581,.412,.267,7);
  for(const s of signs) {
    B(b,I,s*.139,-.18,.609,.024,.299,.022,alloy);
    for(const d of signs)bolt(b,I,s*.139,-.18+d*.126,.621,.009,gun);
    B(b,I,s*.266,-.178,.548,.036,.222,.026,enamel);
    B(b,I,s*.266,-.135,.564,.022,.103,.015,web);
    for(const d of signs)bolt(b,I,s*.249,-.222+d*.243,.545,.016);
  }
  pad(b,I,0,-.426,.545,.406,.099,.042,caseBlue,.019);
  for(let i=-1;i<=1;i++) {
    const x=i*.132;
    socket(b,I,x,-.427,.568,i?brass:alloy);
    cable(b,I,[[x,-.427,.638],[x,-.442,.69],[x,-.559,.694],[x*.86,-.65,.53],[x*.6,-.674,.325]],.016,i?web:ink);
  }
  B(b,I,0,-.665,.316,.257,.081,.078,gun);
  for(let i=0;i<3;i++)pad(b,I,0,-.338+i*.158,.319,.526,.15,.117,hide,.046);
  for(const s of signs) {
    // Side wings, leather pads and welt along the join of the two covers.
    const wing=M(I,s*.307,-.207,.302,-s*.29,0,-s*.064);
    pad(b,wing,0,0,0,.157,.593,.202,graphite,.068);
    pad(b,wing,0,0,-.062,.129,.563,.132,hide,.049);
    B(b,wing,0,.002,-.13,.01,.46,.009,brass);
    pad(b,pan,s*.164,.03,.143,.321,.604,.102,hide,.065);
    pad(b,pan,s*.316,.058,.143,.121,.568,.144,graphite,.052);
    B(b,pan,s*.278,.064,.198,.011,.451,.013,brass);
    // Follow the existing shoulder webbing all the way to its anchor.
    const strap=M(I,s*.21,-.18,.31,0,0,s*.25);
    pad(b,strap,0,.414,.02,.151,.093,.099,ink,.02);
    B(b,strap,0,.051,-.079,.104,.675,.02,web);
    for(const d of signs)B(b,strap,d*.041,.052,-.092,.006,.656,.009,linen);
    B(b,strap,0,.088,-.099,.129,.117,.024,ink);
    for(const y of [.05,.125])B(b,strap,0,y,-.113,.124,.021,.022,alloy);
    for(const d of signs) {
      B(b,strap,d*.051,0,-.021,.009,.862,.014,hide);
      B(b,strap,d*.049,.366,.022,.008,.153,.013,hide);
    }
    B(b,strap,0,.391,0,.148,.073,.069,gun);
    B(b,strap,0,.39,-.034,.112,.032,.019,web);
    B(b,strap,0,.367,-.054,.116,.058,.082,gun);
    B(b,strap,0,-.231,-.059,.138,.126,.112,gun);
    B(b,strap,0,-.224,-.115,.102,.056,.028,web);
    // Fore-aft slide, carriage, pinned arm rest and thumb switch.
    const slide=M(I,s*.269,-.69,0);
    B(b,slide,0,0,0,.097,.073,.772,ink);
    B(b,slide,0,-.032,0,.065,.044,.795,alloy);
    for(const d of signs) {
      B(b,slide,0,-.046,d*.248,.109,.066,.132,gun);
      bolt(b,M(slide,s*.056,-.05,d*.249,s*H),0,0,0,.019);
    }
    const arm=M(I,s*.421,-.306,0);
    B(b,arm,0,-.137,.113,.087,.279,.136,steel);
    B(b,arm,0,-.034,0,.123,.074,.626,enamel);
    pad(b,M(arm,0,.028,0,0,-H),0,0,0,.146,.636,.089,ink,.06);
    pad(b,M(arm,0,.072,.062,0,-H),0,0,0,.125,.441,.037,hide,.033);
    const pivot=M(arm,s*.044,-.177,.113,s*H);
    disc(b,pivot,0,0,0,.075,.059,gun);
    disc(b,pivot,0,0,.035,.057,.024,brass);
    bolt(b,pivot,0,0,.052,.025,gun);
    for(const z of [-.203,-.266])B(b,arm,0,.077,z,.066,.029,.045,z<-.25?fire:alloy);
  }
}

// The roll race is concentric with the inner gimbal. Sleeves follow the
// cradle, leaving the outer yaw ring and the open centre unobstructed.
function wheel(b) {
  const sleeve=(a,arc,r,c,n)=>b.put(new THREE.TorusGeometry(1.307,r,10,n,arc),M(I,0,0,0,0,0,a),c);
  for(const s of signs) {
    const a=s>0?0:PI;
    for(const d of signs) {
      const t=a+d*.65;
      sleeve(t-.26,.52,.072,graphite,16);
      for(const end of signs) {
        sleeve(t+end*.235-.018,.036,.079,gun,3);
        sleeve(t+end*.202-.009,.018,.076,brass,2);
      }
      for(let j=-3;j<=3;j++)sleeve(t+j*.05-.006,.012,.077,ink,2);
    }
    const f=M(I,s*1.27,-.28,0,0,0,-s*.215);
    pad(b,f,0,0,0,.179,.318,.183,gun,.038);
    disc(b,f,0,0,0,.134,.234,ink,20);
    for(const d of signs) {
      const h=M(f,0,0,d*.119,d<0?PI:0);
      disc(b,h,0,0,0,.118,.043,alloy,20);
      disc(b,h,0,0,.024,.085,.033,gun,16);
      bolt(b,h,0,0,.043,.053,brass);
      for(let i=0;i<6;i++)bolt(b,M(h,0,0,0,0,0,i*TAU/6),0,.1,.025,.009,ink);
    }
    for(const d of signs) B(b,f,0,d*.145,0,.155,.035,.2,brass);
    // Routed loom, clamped to the diagonal tie, and a box section spoke.
    const p=[s*.34,-.48,.21], q=[s*1.27,-.28,0];
    beam(b,I,p,q,.112,.13,steel);
    beam(b,I,[s*.26,-.04,.384],q,.067,.084,caseBlue);
    beam(b,I,[s*.4,-.468,.26],[s*1.21,-.294,.078],.048,.033,gun);
    cable(b,I,[[s*.31,-.077,.479],[s*.55,-.094,.324],[s*.92,-.189,.183],[s*1.25,-.28,.071]],.016,web);
    for(const t of [.22,.68]) {
      const x=.34+t*.93,y=-.48+t*.2,z=.21*(1-t);
      const clamp=M(I,s*x,y,z,s*.222,0,s*.208);
      B(b,clamp,0,0,0,.096,.141,.163,gun);
      B(b,clamp,0,0,.081,.061,.116,.016,enamel);
      bolt(b,clamp,0,0,.091);
      beam(b,I,[s*x,y,z],[s*x,-.04-.24*(x-.26)/1.01,.384*(1-(x-.26)/1.01)],.044,.05,gun);
    }
  }
  // Telescoping lower strut.
  beam(b,I,[0,-.55,0],[0,-1.31,0],.135,.19,steel);
  for(const [y,r,h,c] of [[-.722,.193,.19,gun],[-.834,.149,.112,brass],[-.999,.127,.258,gun],[-1.226,.145,.186,ink],[-1.166,.152,.036,alloy]])
    C(b,I,0,y,0,r,h,c,0,16);
  for(const d of signs) {
    const h=M(I,0,-1.284,d*.099,d<0?PI:0);
    disc(b,h,0,0,0,.103,.062,steel);
    bolt(b,h,0,0,.035,.054,gun);
  }
}

function gauge(b,f,angle,c) {
  disc(b,f,0,0,0,.058,.032,alloy,20);
  disc(b,f,0,0,.014,.051,.017,black,20);
  for(let j=-5;j<=5;j++) {
    const g=M(f,0,0,.028,0,0,j*.448);
    inset(b,g,0,.04,0,.004,j%2?.009:.015,j< -2?web:linen);
  }
  B(b,M(f,0,0,.033,0,0,angle),0,.016,0,.006,.052,.006,c);
  disc(b,f,0,0,.033,.009,.02,steel,8);
}
function flightPanel(b) {
  const panel=M(I,0,.05,-.75,0,-.5);
  B(b,panel,0,0,-.05,1.047,.521,.092,ink);
  pad(b,panel,0,0,-.103,.987,.478,.104,gun,.056);
  const rear=M(panel,0,0,-.152,PI);
  vent(b,rear,0,.03,.009,.453,.212,6);
  for(const s of signs) {
    // The full .9 x .4 live image is at z=0. Keep the inner lip low.
    B(b,panel,0,s*.232,-.002,1.019,.051,.016,graphite);
    B(b,panel,s*.488,0,-.002,.058,.406,.017,gun);
    B(b,panel,s*.512,0,.009,.013,.332,.017,alloy);
    B(b,panel,0,s*.251,.008,.895,.009,.012,steel);
    for(const d of signs) {
      bolt(b,panel,s*.481,d*.231,.009,.015);
      bolt(b,panel,s*.488,d*.179,.009,.011,ink);
      bolt(b,rear,s*.417,d*.171,.009,.017);
    }
    for(let i=0;i<5;i++) {
      const y=(i-2)*.058;
      B(b,panel,s*.482,y,.01,.032,.043,.021,black);
      B(b,panel,s*.482,y,.02,.023,.028,.012,i===1?(s<0?cyan:amber):steel);
    }
    pad(b,rear,s*.342,0,.018,.141,.32,.069,caseBlue,.032);
    socket(b,rear,s*.34,-.073,.056,brass);
    cable(b,rear,[[s*.34,-.073,.131],[s*.337,-.105,.157],[s*.339,-.243,.142],[s*.39,-.309,.037],[s*.409,-.284,-.055]],.017,s<0?web:ink);
    // Inclinometer and guarded toggles in two subpanels under the glass.
    const bank=M(panel,s*.258,-.357,-.048,0,-.245);
    pad(b,bank,0,0,0,.506,.179,.131,graphite,.037);
    B(b,bank,0,0,.067,.475,.143,.022,caseBlue);
    gauge(b,M(bank,s*.135,0,.086),s>0?-.92:.52,s<0?cyan:amber);
    for(let i=0;i<4;i++) {
      const x=s*(i*.064-.179);
      B(b,bank,x,.043,.08,.048,.017,.014,i===1?fire:i%2?steel:cyan);
      disc(b,bank,x,-.016,.087,.022,.023,ink,8);
      const toggle=M(bank,x,-.016,.099,0,H+((i+(s>0))%3?.52:-.52));
      C(b,toggle,0,.025,0,.009,.053,gun,0,8);
      C(b,toggle,0,.053,0,.013,.029,i===1?fire:steel,0,8);
    }
    for(const x of [-.222,.058])B(b,bank,s*x,-.013,.106,.011,.097,.067,steel);
    // Arm-mounted throttle quadrant. Paired levers share a pivot.
    beam(b,I,[s*.298,-.44,-.168],[s*.487,-.254,-.74],.056,.059,steel);
    const pod=M(I,s*.497,-.349,-.438,-s*.166,-.25);
    pad(b,pod,0,0,0,.202,.152,.323,gun,.038);
    for(const d of signs) {
      B(b,pod,d*.04,.076,0,.041,.016,.232,black);
      const lever=M(pod,d*.04,.035,0,0,-.27+d*.14);
      B(b,lever,0,.078,0,.017,.118,.028,alloy);
      pad(b,lever,0,.142,0,.071,.064,.102,ink,.022);
      B(b,lever,0,.172,0,.047,.018,.071,s<0?web:cyan);
    }
    for(let j=0;j<7;j++)B(b,pod,0,.081,(j-3)*.033,.019,.012,.006,linen);
    // Toe brake, heel stop and the actuator below the foot rail.
    const foot=M(I,s*.16,-.815,-.685,0,-.58);
    const axle=M(foot,0,-.071,-.042,0,0,H);
    beam(b,I,[s*.266,-.679,-.213],P(axle).toArray(),.062,.062,gun);
    // Pick up the outside end of the brake shaft and pin the link to
    // the diagonal console stay, below the throttle quadrant.
    const pin=[s*.414,-.326,-.519];
    beam(b,I,P(M(axle,0,-s*.095)).toArray(),pin,.031,.033,steel);
    C(b,M(I,...pin,0,0,H),0,0,0,.042,.102,gun,0,10);
    pad(b,foot,0,0,0,.219,.31,.069,alloy,.041);
    B(b,foot,0,0,.036,.173,.253,.023,ink);
    for(let j=-2;j<=2;j++)B(b,foot,0,j*.046,.049,.153,.017,.015,steel);
    B(b,foot,0,-.138,.061,.216,.031,.104,gun);
    C(b,axle,0,0,0,.039,.249,brass,0,10);
  }
  for(let i=0;i<13;i++) {
    B(b,panel,(i-6)*.035,.229,.009,.026,.014,.013,i<3?amber:i<9?cyan:gun);
    B(b,panel,(i-6)*.047,-.227,.012,.037,.021,.022,graphite);
    inset(b,panel,(i-6)*.047,-.227,.028,.022,.007,i%4?alloy:cyan);
  }
}

// The retaining plates sit on the fixed slab around the iris, clear of
// the moving leaves and of the separate opening for the lift.
function sill(k) {
  const f=k.at(IRIS.x,IRIS.z,0);
  k.put(new THREE.RingGeometry(1.863,2.543,96),M(f,0,.026,0,0,-H),ink);
  for(const r of [1.894,2.509])ring(k,f,.034,r,.014,steel,0,72);
  sequence(32,i=>{
    const g=radial(f,i,32,2.196,.03), up=M(g,0,0,0,0,-H);
    const plate=new THREE.BoxGeometry(1,.018,.549), pos=plate.attributes.position;
    for(let j=0;j<pos.count;j++)pos.setX(j,pos.getX(j)*(2*(2.196+pos.getZ(j))*Math.tan(PI/32)-.013));
    plate.computeVertexNormals(); k.put(plate,g,i%4?gun:caseBlue);
    for(const d of signs) {
      for(const s of signs) stud(k,up,s*.142,d*.217,.015,.017,alloy);
      B(k,g,0,.012,d*.163,.221,.01,.024,ink);
    }
    if(i%4) {
      for(let j=-1;j<=1;j++)B(k,g,0,.012,j*.067,.283,.012,.02,steel);
    } else {
      for(const s of signs) B(k,M(g,s*.087,.013,0,s*.61),0,0,0,.162,.014,.046,i%8?brass:cyan,i%8?0:.66);
    }
  });
}
function plinth(k,f) {
  C(k,f,0,.239,0,.657,.041,gun,0,32);
  C(k,f,0,1.055,0,.497,.101,ink,0,24);
  C(k,f,0,1.106,0,.489,.048,steel,0,24);
  sequence(12,i=>{
    const g=radial(f,i,12,.565);
    C(k,g,0,.286,0,.037,.034,alloy,0,6);
    C(k,g,0,.302,0,.019,.016,ink,0,6);
    if(i%3) {
      B(k,g,0,.605,-.095,.148,.309,.032,gun);
      for(let j=-2;j<=2;j++)inset(k,g,0,.61+j*.048,-.073,.108,.023);
    } else {
      B(k,g,0,.596,-.079,.106,.47,.057,steel);
      B(k,g,0,.591,-.047,.042,.298,.021,ink);
      B(k,g,0,.663,-.034,.022,.111,.011,amber,.76);
    }
  });
}
// Clevis plates and the inspection covers of the suspension gearboxes.
function gearbox(k,f) {
  for(const d of signs) {
    const face=M(f,0,0,d*.342,d<0?PI:0);
    disc(k,face,0,0,-.015,.281,.067,gun,24);
    disc(k,face,0,0,.025,.154,.038,ink,20);
    disc(k,face,0,0,.035,.117,.014,alloy,20);
    sequence(8,i=>{
      const g=M(face,0,0,0,0,0,i*PI/4);
      bolt(k,g,0,.247,.023,.02);
      B(k,g,0,.332,-.03,.061,.071,.033,i%2?ink:brass);
    });
  }
}
function suspension(k,f,a,b,first,last) {
  const x=b[0]-a[0],y=b[1]-a[1],h=Math.hypot(x,y);
  // Keep the full collision span. The two castings at each elbow
  // finish inside the bearing instead of sharing a face under its cover.
  const dir=V(...b).sub(V(...a)), span=dir.length();
  const axis=new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0,1),dir.clone().normalize()));
  axis.setPosition(V(...a).addScaledVector(dir,.5)).premultiply(f);
  k.solid(axis,.185,span/2,.26);
  const start=first?0:.119,end=last?0:.119;
  B(k,axis,0,(start-end)/2,0,.37,span-start-end,.52,caseBlue);
  const g=M(f,(a[0]+b[0])/2,(a[1]+b[1])/2,0,0,0,Math.atan2(-x,y));
  for(const s of signs) {
    const face=M(g,0,0,s*.261,s<0?PI:0);
    B(k,face,-.131,0,.003,.055,h-.4,.036,gun);
    B(k,face,-.131,0,.023,.025,h-.693,.015,steel);
    for(const d of signs) {
      const t=d*(h*.5-.392);
      B(k,face,0,t,.029,.342,.102,.069,gun);
      for(const u of signs)bolt(k,face,u*.132,t,.069,.021);
    }
    B(k,face,0,0,.045,.099,h*.29,.031,caseBlue);
    for(let i=0;i<5;i++)B(k,face,0,(i-2)*.059,.063,.071,.027,.014,i===4?brass:alloy);
  }
  for(const s of signs) {
    const side=M(g,s*.183,0,0,s*H);
    B(k,side,0,0,.004,.377,h-.693,.036,ink);
    for(const d of signs)C(k,side,.109*d,0,.031,.034,h-.649,d<0?steel:brass,0,8);
    for(const d of signs)B(k,side,0,d*(h*.5-.393),.039,.411,.059,.068,gun);
  }
}


export function cockpit(k) {
  sill(k);
  const centre=k.at(CAPS.x,CAPS.z,CAPS.y-k.floor);
  // Fixed suspension engages the yaw bearing at its pole. A lateral
  // attachment would cut through the outer gimbal as the pilot turns.
  // Three spokes ride with the pod, so its roll bearing stays in the
  // inner ring even when all three gimbal angles change.
  const cradle=merged(k,b=>{
    couch(b);
    wheel(b);
    flightPanel(b);
  });
  k.live(cradle,centre,(dt,t,ctx)=>cradle.quaternion.copy(k.st.podQ ||= new THREE.Quaternion()));
  C(k,centre,0,1.605,0,.192,.088,gun,0,24);
  sequence(10,i=>C(k,radial(centre,i,10,.254),0,1.653,0,.027,.037,alloy,0,6));
  C(k,centre,0,1.576,0,.137,.3,steel);
  for(const [h,r,c] of [[1.702,.32,ink],[1.815,.4,brass],[1.906,.344,steel],[1.993,.3,cyan]]) C(k,centre,0,h,0,r,.097,c,c===cyan?1:0);
  for(const s of signs) {
    const f=M(centre,s*5.021,-4,0);
    plinth(k,f);
    drum(k,f,.14,.65,.28,caseBlue);
    drum(k,f,.69,.474,.86,white);
    for(const y of [.34,.87]) ring(k,f,y,.478,.045,brass,0,20);
    const run=[[s*5.021,-3.05,0],[s*4.77,-.69,0],[s*3.79,.74,0],[s*2.7,1.44,0],[s*.17,1.803,0]];
    for(let i=1;i<run.length;i++){
      const a=run[i-1],b=run[i];
      suspension(k,centre,a,b,i===1,i===run.length-1);
      // Stop the face strips inside the gearboxes.
      const offset=V(...b).sub(V(...a)).setLength(.136);
      for(const z of [-.27,.27]) beam(k,centre,[a[0]+offset.x,a[1]+offset.y,z],
        [b[0]-offset.x,b[1]-offset.y,z],.155,.076,i===2?brass:white);
      if(i<run.length-1){
        const p=M(centre,...b,0,H);
        gearbox(k,M(centre,...b));
        for(const [h,r,c] of [[.62,.385,steel],[.685,.303,ink],[.74,.22,brass],[.784,.086,cyan]]) C(k,p,0,0,0,r,h,c,c===cyan?.8:0,16);
      }
    }
    cable(k,centre,run.map(([x,y])=>[x,y-.143,.265]),.049,fire);
    k.rail(M(f,0,1.43,.34,PI),M(f,-s*.18,2.88,.34,PI),brass);
    const consoleFrame=k.pol(s*120,5.439,0,PI);
    consoleDesk(k,consoleFrame,2.08,cyan,s<0?2:1);
    chair(k,M(consoleFrame,0,0,1.11),s>0?blue:brass);
    k.light(M(consoleFrame,0,2.07,1.04),cyan,1.05,4);
    // Fold-out camera monitors below the pod, with a matching fixed handhold.
    const monitor=M(centre,s*2.06,-.57,-.026,-s*1.1,-.23);
    screen(k,monitor,1.053,.59,s>0?0:3);
    k.solid(monitor,.58,.36,.15);
    const rear=M(monitor,0,0,-.116,PI);
    B(k,rear,0,0,.015,.864,.443,.051,gun);
    for(const d of signs) {
      vent(k,rear,d*.301,.034,.046,.183,.209,4);
      socket(k,rear,d*.311,-.14,.043,brass);
      cable(k,rear,[[d*.311,-.14,.11],[d*.292,-.176,.176],[d*.127,-.159,.163],[0,-.064,.084]],.014,d<0?fire:ink);
    }
    disc(k,rear,0,0,.061,.137,.118,ink,18);
    disc(k,rear,0,0,.123,.114,.055,brass,18);
    beam(k,centre,[s*2.08,-.524,-.12],[s*4.8,-1.424,.076],.095,.137,gun);
    cable(k,centre,[[s*2.12,-.564,-.123],[s*2.49,-.806,-.135],[s*3.77,-1.22,-.052],[s*4.64,-1.51,.055],[s*4.891,-1.556,.154]],.026,brass);
    beam(k,centre,[s*2.08,-.57,-.18],[s*4.8,-1.47,0],.166,.218,steel,0,true);
    k.rail(M(monitor,-.47,-.28,.08,PI),M(monitor,.47,-.28,.08,PI),amber);
    for(const deg of [29,56,151]){
      const g=k.pol(s*deg,6.43,.632,PI);
      rack(k,g,2.05,1.262,deg===56?amber:cyan,3);
      if(deg!==151) {
        const r=M(g,0,0,.49);
        k.rail(M(r,-.97,.539,0,PI),M(r,.97,.539,0,PI),brass);
      }
    }
    // Small manoeuvring handsets pointing at the flight path.
    const g=k.pol(s*16,6.04,0,PI);
    block(k,g,0,.487,0,1.32,.975,.55,ink);
    screen(k,M(g,0,1.19,.044,0,-.52),1.32,.536,1);
    // A projecting keyboard needs support back to the plinth.
    pad(k,g,0,.915,.268,1.24,.081,.299,gun,.027);
    B(k,g,0,.453,.276,1.119,.785,.033,caseBlue);
    vent(k,g,0,.539,.299,.691,.254);
    for(const d of signs) {
      B(k,g,d*.462,.444,.299,.085,.652,.044,steel);
      B(k,g,d*.46,.586,.324,.033,.262,.015,brass);
      C(k,g,d*.526,.973,.314,.058,.056,ink,0,12);
      C(k,g,d*.526,1.005,.314,.044,.024,d<0?fire:steel,0,12);
      B(k,g,d*.38,.87,.342,.071,.089,.092,gun);
    }
    keys(k,M(g,0,.97,.295,0,-H),.89,cyan);
  }
  k.light(M(centre,0,.31,1.6),cream,1.14,5);
  // Inertial reference projected in front of the pilot. Fade the
  // alignment reticle after a short check to leave the view unobstructed.
  let check=0;
  const reticle=k.live(merged(k,b=>{
    T(b,I,.7,.009,white,0,48);
    sequence(36,i=>B(b,M(I,0,0,0,0,0,i*TAU/36),0,.794,0,.016,i%3?.092:.17,.015,white));
    for(const s of signs)B(b,I,s*.53,0,0,.54,.017,.02,white);
  },k.glow(cyan)),M(centre,0,0,-3.81));
  k.tick(dt=>{
    check=Math.max(0,check-dt); reticle.visible=check>0;
    reticle.rotation.z=check*check*.13; reticle.scale.setScalar(1+check*.11);
    reticle.material.opacity=Math.min(1,check);
  });
  k.spot('align',k.pol(120,4.87,1.22),1.9,'Align flight sight',ctx=>{
    check=8;ctx.tone(442,.6,.07,'sine',880);ctx.toast('Sight alignment check');
  });
  item(k,'mug',k.pol(113,4.62,1.37),blue); item(k,'lens',k.pol(-64,5.7,1.68),cyan);
  item(k,'probe',k.pol(-121,4.84,2.3));
}

export function turret(k) {
  const i=+k.id.at(-1), col=[amber,0xff7151,0xaceaff,mint][i], a=45+i*90;
  const f=k.pol(a,0,0,PI);
  drum(k,f,.074,1.22,.148,ink);
  drum(k,f,.17,1.067,.083,steel);
  ring(k,f,.159,1.136,.032,col,.83);
  sequence(20,j=>B(k,radial(f,j,20,.96,.223),0,0,0,.058,.032,.152,j%5?caseBlue:col,j%5?0:.85));
  chair(k,M(f,0,.211,.12),col);
  for(const s of signs){
    const g=M(f,s*.776,.211,-.64,-s*.645);
    block(k,g,0,.395,0,.57,.79,.51,caseBlue);
    k.soft(g,.71,.18,.72,steel,.067,0,0,.843);
    screen(k,M(g,0,1.058,-.1,0,-.56),.59,.377,(i+(s>0?1:0))%4,col);
    const joy=M(g,0,.9,.245,0,.21);
    C(k,joy,0,.066,0,.111,.16,ink,0,10);
    C(k,joy,0,.202,0,.061,.276,caseBlue,0,8);
    O(k,joy,0,.356,0,.075,.069,.081,fire,.7);
    // Flexible gaiter, finger stops, thumb rocker and trigger guard.
    for(let j=0;j<3;j++)C(k,joy,0,.063+j*.036,0,.119-.004*j,.021,gun,0,12);
    for(const y of [.169,.284,.319])C(k,joy,0,y,0,.067,.017,ink,0,10);
    B(k,joy,0,.322,.058,.081,.084,.044,gun);
    B(k,joy,0,.338,.082,.054,.03,.021,white);
    B(k,joy,0,.235,-.063,.043,.081,.045,fire);
    for(const d of signs) {
      B(k,g,d*.214,.94,.229,.101,.033,.172,ink);
      for(let j=0;j<3;j++)B(k,g,d*.214,.962,.18+j*.049,.072,.024,.032,j===1?col:steel,j===1?.7:0);
    }
    vent(k,g,0,.434,.261,.429,.255);
    B(k,g,0,.127,.258,.467,.086,.049,gun);
    const q=k.pol(a+35*s,3.124,1.68,PI);
    B(k,q,0,0,-.18,.57,2.38,.29,caseBlue);
    B(k,q,0,.168,-.018,.379,1.54,.088,steel);
    for(let j=0;j<7;j++)B(k,q,0,.738-j*.185,.053,.264,.092,.084,(j+i)%5?ink:col,(j+i)%5?0:.91);
    k.rail(M(q,s*.21,-.96,.069,PI),M(q,s*.21,.48,.069,PI),fire);
    cable(k,q,[[0,1.096,-.08],[0,1.4,.136],[0,1.76,.353],[0,2.061,.61],[0,2.458,.821]],.072,ink);
    // Twin hydraulic actuators, trunnions and an emergency hand wheel.
    const p=M(f,s*1.62,0,.48);
    drum(k,p,.805,.288,1.61,caseBlue,0,16);
    for(const y of [.29,1.35,1.53]) C(k,p,0,y,0,.31,.089,brass);
    C(k,p,0,1.86,0,.164,.62,steel);
    C(k,p,0,.086,0,.324,.129,gun);
    C(k,p,0,1.636,0,.213,.086,ink);
    for(const y of [1.71,2.025])C(k,p,0,y,0,.183,.041,brass);
    for(const d of signs) {
      const axle=M(p,0,2.112,d*.134,d<0?PI:0);
      disc(k,axle,0,0,0,.192,.151,gun,16);
      disc(k,axle,0,0,.075,.137,.041,alloy,16);
      disc(k,axle,0,0,.102,.069,.053,brass,8);
      for(let j=0;j<6;j++)stud(k,M(axle,0,0,0,0,0,j*PI/3),0,.105,.102,.014,ink);
      C(k,p,d*.219,.808,.192,.032,1.052,steel,0,8);
    }
    socket(k,p,0,1.487,.296,brass);
    beam(k,p,[0,2.12,0],[s*1.18,2.91,.73],.259,.32,caseBlue,0,true);
    k.rail(M(p,-s*.36,.36,0,-s*H),M(p,-s*.36,1.34,0,-s*H),col);
    cable(k,p,[[0,1.5,.23],[0,1,.59],[0,.39,.61],[s*.92,.28,.66]],.053,fire);
    const side=k.pol(a+180+s*52,2.685,1.46,PI);
    if((i%2===0)===(s>0))rack(k,side,1.28,2.12,col,5);
    else {
      block(k,side,0,0,0,1.28,1.72,.44,caseBlue);
      for(let j=0;j<3;j++){
        const d=M(side,0,(j-1)*.52,.23,0,0,H);
        C(k,d,0,0,0,.186,.99,steel);
        for(const t of signs){
          C(k,d,0,t*.492,0,.153,.078,gun,0,10);
          C(k,d,0,t*.548,0,.071,.061,brass,0,8);
        }
        B(k,d,0,0,.185,.092,.424,.028,gun);
        B(k,d,0,.066,.201,.031,.236,.014,col,.58);
        for(const y of [-.388,.388])C(k,d,0,y,0,.201,.09,col);
      }
    }
  }
  // Reflex sight on a sight bridge, open centre with etched holographic ticks.
  const sight=M(f,0,1.73,-1.306);
  k.cyl(f,.108,.108,1.282,ink,0,16,0,.641,-1.306,true);
  k.post(M(f,0,.641,-1.306),.108,.641);
  T(k,sight,.486,.069,caseBlue);
  T(k,M(sight,0,0,.049),.486,.031,brass);
  T(k,sight,.405,.009,col,.99);
  sequence(24,j=>{
    const g=M(sight,0,0,0,0,0,j*TAU/24);
    B(k,g,0,.374,0,.011,j%6?.047:.128,.018,col,.93);
  });
  // Four collimator mounts stay outside the illuminated sight.
  for(let i=0;i<4;i++){
    const g=M(sight,0,0,0,0,0,i*H);
    B(k,g,0,.499,0,.147,.106,.157,gun);
    B(k,g,0,.498,.078,.115,.068,.025,ink);
    for(const d of signs)stud(k,g,d*.038,.498,.096,.012);
  }
  for(const y of [.377,1.024,1.164,1.285])C(k,f,0,y,-1.306,.128,.053,gun);
  B(k,f,0,.7,-1.202,.074,.556,.036,steel);
  const cross=k.live(merged(k,b=>{
    T(b,I,.079,.007,white,0,18);
    for(let j=0;j<4;j++) B(b,M(I,0,0,0,0,0,j*H),0,.161,0,.01,.133,.012,white);
  },k.glow(col,1.72)),sight);
  k.tick((dt,t)=>cross.scale.setScalar(.91+.14*Math.sin(t*2)));
  k.solid(sight,.5,.5,.069);
  k.light(M(f,0,2.5,-.51),col,1.1,3.8);
  k.spot(k.id,M(f,0,1.19,.281),1.85,'Take gunner seat',null);
  item(k,'nut',M(f,1.186,.57,-.062),brass); item(k,'chip',M(f,-1.16,1.28,.73),col);
  item(k,'lens',M(f,1.11,1.61,-.559),col);
}

export function arrayDeck(k) {
  const s=k.id==='starArray'?1:-1, col=s===1?amber:mint;
  const f=k.pol(s*90,0,0,PI);
  const desk=M(f,0,0,-2.16);
  consoleDesk(k,desk,2.122,col,3); chair(k,M(desk,0,0,1.21),col);
  k.spot('solar',M(desk,0,1.24,.689),2,'Solar arrays',null);
  k.light(M(f,0,2.38,-1.11),col,.98,5);
  for(const d of signs) {
    const g=M(desk,d*1.47,0,.437,-d*.71);
    block(k,g,0,.421,0,.803,.843,.632,steel);
    screen(k,M(g,0,1.032,-.03,0,-.69),.825,.638,d<0?2:1);
    keys(k,M(g,0,.893,.269,0,-H),.64,col);
    B(k,g,0,.849,.238,.735,.056,.335,gun);
    B(k,g,0,.432,.32,.686,.651,.036,ink);
    vent(k,g,0,.495,.345,.479,.259);
    for(const x of [-.282,.282]){
      B(k,g,x,.339,.348,.052,.365,.039,gun);
      stud(k,g,x,.466,.373,.016);
    }
    // Azimuth handwheels flank the window. Their shafts disappear into
    // the gimbal housing between the panes.
    const p=k.pol(90*s+32*d,4.436,1.63,PI);
    block(k,p,0,0,-.246,.57,2.88,.439,caseBlue);
    C(k,M(p,0,0,.07,0,H),0,0,0,.147,.31,steel);
    T(k,M(p,0,0,.247),.334,.034,brass,0,24);
    disc(k,p,0,0,.009,.232,.088,gun,20);
    disc(k,p,0,0,.184,.174,.059,ink,20);
    disc(k,p,0,0,.25,.097,.067,gun,16);
    bolt(k,p,0,0,.288,.049,brass);
    for(let j=0;j<3;j++) {
      const spoke=M(p,0,0,.243,0,0,j*TAU/3);
      B(k,spoke,0,.187,0,.041,.276,.041,steel);
      B(k,spoke,0,.265,.008,.062,.108,.054,gun);
      bolt(k,spoke,0,.269,.037,.016);
      T(k,M(spoke,0,0,.004,0,0,.644),.333,.043,ink,0,9,1.84);
    }
    vent(k,p,0,-.903,-.018,.377,.411);
    for(let j=0;j<6;j++)B(k,p,0,.514+j*.132,-.013,.184,.081,.052,gun);
    for(const x of [-.17,.17])B(k,p,x,.847,.008,.077,.896,.074,col,.84);
    k.rail(M(p,0,-1.26,.095,PI),M(p,0,-.58,.095,PI),fire);
    const q=k.pol(90*s+117*d,4.234,1.57,PI);
    rack(k,q,1.85,2.71,col,7);
    for(const x of [-.48,.48]) cable(k,q,[[x,1.2,0],[x,1.76,.014],[x*.8,2.69,.58],[x*.3,3.09,.61]],.071,x<0?brass:ink);
    k.light(M(q,0,1.1,1.17),cream,.72,4);
    // Reclined side observation pads below the glass.
    const h=k.pol(s*90+d*68,3.378,0,PI);
    block(k,h,0,.31,0,1.994,.62,.845,caseBlue);
    for(let i=0;i<3;i++) {
      const x=(i-1)*.66;
      pad(k,M(h,x,.691,0,0,-H),0,0,0,.632,.881,.149,cream,.058);
      B(k,h,x,.304,.425,.616,.439,.038,ink);
      B(k,h,x,.309,.444,.586,.401,.025,gun);
      B(k,h,x,.37,.459,.203,.074,.024,black);
      B(k,h,x,.391,.478,.172,.028,.021,steel);
    }
    k.rail(M(h,-.924,.509,.532,PI),M(h,.924,.509,.532,PI),col);
  }
  // Thermal screens stowed above the side panes.
  for(const d of signs) {
    const p=k.pol(90*s+66*d,4.35,3.556,PI,-.44);
    B(k,p,0,0,0,3.1,.382,.406,caseBlue);
    C(k,M(p,0,0,.19,0,0,H),0,0,0,.156,2.753,white,0,12);
    for(const x of [-1.22,-1.13,1.13,1.22])B(k,p,x,0,.204,.052,.377,.377,brass);
    const q=k.pol(90*s+32*d,3.91,4.39,PI,-.69);
    screen(k,q,1.36,.639,d<0?0:1);
    for(const x of [-.56,.56])B(k,q,x,0,-.199,.116,.881,.338,steel);
    k.solid(q,.71,.372,.16);
  }
  // Ephemeris model driven by a pair of opposed sun vanes.
  const pedestal=M(f,s*2.73,0,.555);
  drum(k,pedestal,.09,.643,.18,steel); drum(k,pedestal,.69,.316,1.2,caseBlue);
  C(k,pedestal,0,1.28,0,.547,.102,white);
  ring(k,pedestal,1.34,.491,.024,col,.95);
  for(let i=0;i<12;i++){
    const g=radial(pedestal,i,12,.314);
    B(k,g,0,.743,0,.078,.776,.042,gun);
    B(k,g,0,.936,.023,.039,.249,.016,i%3?steel:col,i%3?0:.72);
    C(k,g,0,.186,.17,.029,.031,gun,0,6);
    B(k,g,0,1.336,.08,.019,.016,.093,gun);
  }
  C(k,pedestal,0,1.536,0,.069,.46,brass);
  rotor(k,M(pedestal,0,1.823,0),b=>{
    O(b,I,0,0,0,.181,.181,.181,amber);
    B(b,I,0,0,0,1.72,.041,.05,steel);
    for(const d of signs)for(let j=0;j<5;j++){
      const g=M(I,d*(.319+.119*j),0,0,0,.76);
      B(b,g,0,0,0,.109,.391,.059,s>0?blue:0x238a82);
      B(b,g,0,0,.038,.046,.362,.024,cyan);
    }
  },t=>t*.17*s);
  k.post(M(pedestal,0,1.79),.84,.249);
  item(k,'probe',M(f,-s*2.81,1.99,.336));item(k,'driver',M(f,s*1.71,1.2,-.873),col);
  item(k,'mug',M(f,.655,1.315,-1.785),white);item(k,'lens',M(f,-s*3.08,.93,-1.35),col);
}

