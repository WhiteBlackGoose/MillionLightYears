import { landing } from './hull/landing.js';
import { propulsion } from './hull/drive.js';
import { artillery } from './hull/guns.js';
import { keel } from './hull/keel.js';
import { habitats } from './hull/rings.js';
import { collector } from './hull/solar.js';
import * as T from 'three';
import { SCALE } from './plan.js';
import { LIFT as oldLift, outerLift, titanium, finish, fields } from '../craft.js';
import { V, Yard, paint, shade } from './hull/yard.js';
import { flood } from './hull/flood-light.js';
import { hullClose, hullIsClose } from './surface.js';
import { floodlights } from './hull/floods.js';
import { envelope } from './hull/envelope.js';

const k=13/SCALE;
const resize=o=>Object.fromEntries(Object.entries(o).map(([a,b])=>[a,typeof b==='number'?b*k:resize(b)]));
const door=12.6/SCALE;
export const LIFT={...resize(oldLift),zd:44/SCALE,door,seg:oldLift.seg,y:-door+k*(oldLift.y+oldLift.door)};

function dockLift(body) {
  const root=new T.Group();
  root.position.set(0,oldLift.door*k-door,LIFT.zd-oldLift.zd*k);
  root.scale.setScalar(k); body.add(root);
  const lift=outerLift(root,{metal:titanium(),light:finish(.24,.24,{emissive:0x63cfff,emissiveIntensity:2})});
  // Shorter vestibule behind the sill to meet the cylindrical dock skin.
  root.traverse(m=>{
    if(m.name!=='Airlock' && m.name!=='Airlock back') return;
    const p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++) {
      const y=p.getY(i);
      if(y>-.79) p.setY(i,-.79+(y+.79)*.42);
    }
  });
  const update=({out=0,len=3.94-LIFT.zd,car=0,door=0,moving=false,drop=0,cab=0})=>{
    lift(out,len/k,car,door,moving,drop/k,cab);
    // Keep the folded head outside the pressure vessel during extension.
    const head=root.getObjectByName('Lift head').parent;
    head.position.y=Math.min(head.position.y,-oldLift.door-oldLift.pad.y);
  };
  update({});
  update.back=root.getObjectByName('Airlock back');
  return update;
}

const eye=V();
export function buildShip() {
  const group=new T.Group(), body=new T.Group(), plan=new T.Group();
  group.scale.setScalar(SCALE); group.add(body); body.add(plan);
  plan.rotation.x=-Math.PI/2; plan.scale.setScalar(1/SCALE);
  const glow={value:V(1,.68,.35)}, thrust={value:0}, mat=paint(thrust), clearPanes={value:0};
  const panes=envelope(plan,mat,paint(thrust,clearPanes));
  const b=Yard.sized(240000), solar=collector(plan,b,mat);
  habitats(b);
  keel(b);
  const guns=artillery(plan,b,mat);
  b.mesh(plan,mat,'Primary structure');
  const stern=Yard.sized(280000);
  const drive=propulsion(plan,stern,glow);
  const gear=landing(body,stern,mat);
  stern.mesh(plan,mat,'Propulsion deck');
  shade(plan);
  floodlights(plan,mat);
  const {halo,shield,shock}=fields(body,glow);
  halo.position.z=3.12; halo.scale.setScalar(.68);
  shield.position.z=-.91;
  const ease=(v,t,dt,k)=>T.MathUtils.lerp(v,t,1-Math.exp(-dt*k));
  let last=-1;
  const setLift=dockLift(body);
  const st={spread:1,gear:0,spin:0,pow:0,lift:0,open:-.28,ch:0};
  const ship={
    group,body,plan,glow,thrust,st,setLift,
    legs:gear.legs,legCount:gear.legCount,footAt:gear.footAt,
    // The inner wall of the airlock porch goes when the real airlock is there.
    setInside(v,outside=false) {ship.inside=v; panes.visible=!v||outside; setLift.back.visible=!v;},
    turrets:guns.turrets,clearPanes,panelsInWay:solar.inWay,
    // How close the camera is decides about the plates' relief.
    watch(camera) {
      const p=eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(flood.uToShip.value), r=Math.hypot(p.x,p.z), far=hullIsClose()?44:38;
      hullClose(r<far&&p.y>-118&&p.y<150);
    },
    setArray:solar.setArray,arrays:solar.arrays,
    tips:drive.tips,flame:drive.flame,
    kick() { shock.reduce((a,b)=>a.t>b.t?a:b).t=0; },
    animate(dt,a) {
      const acc=a.acc||V(), bank=a.bank??0, g=Math.floor(a.g??-1);
      const power=Math.max(0,-acc.z), rate=(bank-(st.bk??bank))/Math.max(.004,dt);
      st.bk=bank;
      const landed=a.state==="landed"||a.state==="walk";
      st.gear=ease(st.gear,landed||a.final?1:0,dt,landed?4.7:2.2);
      st.spread=ease(st.spread,landed?.12:st.ch>.5?.66:1,dt,2.6);
      gear.step(dt,st.gear,a.legs);
      if(last>=0&&g>last&&g>=2) ship.kick();
      last=g;
      st.pow=ease(st.pow,power,dt,power>st.pow?5:2);
      st.ch=ease(st.ch,power>.3?1:0,dt,2.5);
      st.spin+=dt*(.12+st.pow*16);
      st.open=ease(st.open,power>.01?.05+.25*power:-.28,dt,5);
      thrust.value=ease(thrust.value,st.pow,dt,4);
      solar.step(dt,a.sun); guns.step(dt); drive.step(dt,acc,rate);
      halo.material.uniforms.uI.value=st.pow*1.5;
      halo.visible=st.pow>.01;
      const effect=shield.material.uniforms.uI;
      effect.value=ease(effect.value,(a.rel??0)*(.4+st.pow*.6),dt,3);
      shield.visible=effect.value>.01;
      for(const s of shock) {
        s.t+=dt; s.m.visible=s.t<1.1;
        if(!s.m.visible) continue;
        const t=s.t/1.1;
        s.m.scale.set(2+t*22,2+t*22,1+t*3);
        s.m.position.z=2+t*9;
        s.m.material.uniforms.uK.value=(1-t)**2*3.5;
      }
    }
  };
  ship.animate(0,{acc:V(),g:-1});
  return ship;
}
