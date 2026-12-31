// The three corners, in order round the lift. The fourth stays free.
const cyan=0x66eaff, mint=0x44fbc2, amber=0xffaa43;
export const PLAN={
  quarters:[['bed',0x2f5f94],null,['bed',0x9a4a3a]],
  life:[['scrub'],['desk',mint,1],['tank',true]],
  workshop:[['arm'],['press'],['store',2]],
  refinery:[['forge'],['press'],['tank']],
  garden:[['grow',0x6fd08a,4],['bed2'],['grow',0xffc35a,3]],
  store:[['store',0],['store',1],['store',2]],
  lab:[['lab',false],['scope'],['lab',true]],
  hangar:[['capsule',amber],['desk',amber,0],['capsule',cyan]],
  medbay:[['scan'],['desk',mint,1],['shelf']],
  spy:[['ears',0],['desk',cyan,0],['racks',cyan]],
  reactor:[['coils'],['desk',cyan,3],['coils']],
};
export const FITTED=t=>Object.hasOwn(PLAN,t);
// Where the matter leaves the building tool (goods.js), in its own metres.
export const BUILDER_TIP = [0, .061, -.244];
