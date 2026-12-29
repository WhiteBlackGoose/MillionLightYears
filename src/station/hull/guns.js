import * as T from 'three';
import { polar, SCALE, VOLS } from '../plan.js';
import { MASKS, LOW, lookup, straight, wayRound } from './gun-mask.js';
import { V, Yard, fleet, both, tau, deg, W, P, S, D, K, O, G, C, I, TILE, METAL, LAMP } from './yard.js';

const length=10.16, track=1.09;
export const TOP=1.5; // pitch: over the table's own edge, to all but straight up

function yoke() {
  const b=new Yard();
  b.cyl(D,-2.05,.73,2.52,2.3,20);
  b.cyl(O,-1.69,.24,2.35,2.35,20);
  for(const s of both) {
    b.plate(P,s*2.08,-.63,0,.94,3.43,2.4,.24,0,.16);
    const bearing=b.at(V(s*2.33,0,0),0,0,-s*Math.PI/2);
    bearing.cyl(D,0,.86,1.14,1.14,14);
    bearing.cyl(S,.52,.33,.92,.79,14,METAL);
    bearing.cyl(G,.74,.15,.53,.53,12);
    bearing.cyl(K,.86,.14,.29,.29,10);
    b.box(D,s*2,-.55,-1.34,.83,1.78,.61);
  }
  return b;
}

function breech() {
  const b=new Yard();
  b.plate(K,0,0,-.35,3.94,2.38,4.1,.56);
  b.plate(W,0,.21,-.37,3.64,2.42,3.84,.49,TILE,.2);
  b.plate(S,0,0,1.81,3.81,2.21,.66,.48,METAL);
  b.box(D,0,1.41,-.66,1.27,.68,2.31);
  b.box(I,0,1.51,.53,.81,.21,.08,LAMP);
  for(const s of both) {
    b.box(O,s*.94,1.4,-.54,.34,.15,3.19);
    for(let i=0;i<5;i++) b.box(S,s*.79,i*.36-.63,-2.47,1.31,.14,.21,METAL);
    const f=b.at(V(s*track,0,2.18),0,Math.PI/2);
    f.cyl(K,0,.37,.84,.84,12);
    f.band(G,.21,.77,.23,.16,12);
  }
  return b;
}
// One barrel on its slide: each recoils by itself.
function barrel() {
  const b=new Yard();
  {
    const f=b.at(V(),0,Math.PI/2);
    f.cyl(D,3.34,2.81,.61,.52,12,METAL);
    for(let j=0;j<4;j++) f.cyl(j?S:O,2.49+j*.36,.19,.68,.68,12,METAL);
    f.cyl(S,6.51,4.68,.46,.39,12,METAL);
    for(const k of both) {
      f.box(K,k*.42,6.12,0,.18,4.29,.34);
      f.box(C,k*.53,6.07,0,.09,3.97,.13,METAL);
    }
    f.cyl(K,8.85,1.15,.59,.63,10);
    f.cyl(O,8.69,.27,.68,.68,10);
    f.band(S,9.64,.53,1.04,.21,12);
    f.cyl(I,9.44,.05,.22,.22,10,LAMP);
  }
  return b;
}

export function artillery(plan,b,mat) {
  const swivel=fleet(plan,yoke(),mat,'Azimuth tables',4,125);
  const carriage=fleet(plan,breech(),mat,'Trunnions',4,125);
  const slides=fleet(plan,barrel(),mat,'Recoil slides',8,125);
  const mounts=Array.from({length:4},(_,i)=>{
    const a=deg*(45+90*i), top=!(i%2), s=top?1:-1;
    const ball=VOLS.find(v=>v.id==='turret'+i);
    // Upper tables are set back to clear the inclined observation glass.
    const bearing=polar(a,top?17.68:19.5,ball.p.y+(top?6.85:-5.72));
    const base=new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeRotationZ(top?0:Math.PI)).setPosition(bearing);
    const f=b.at(bearing,base.clone());
    if(top) {
      f.cyl(D,-2.94,.69,1.37,1.75,16);
      f.rod(S,V(0,-4.22,-4.26),V(0,-2.87,-1.69),.76,.73,12);
      f.cyl(O,-3.11,.31,1.92,1.92,16);
    } else {
      f.cyl(P,-3.09,1.22,3.31,2.42,20,TILE);
      f.cyl(O,-3.3,.28,3.11,3.11,20);
    }
    f.cyl(K,-2.47,.45,2.28,2.28,20);
    const blister=b.at(ball.p,a);
    if(top) {
      blister.cyl(S,-2.44,.62,2.79,3.33,18);
      blister.cyl(D,-2.93,.44,1.65,2.67,18);
      blister.cyl(I,-3.21,.16,1.22,1.22,16,LAMP);
    }
    const root=b.rad(a,11.89,97.7);
    for(const d of both) {
      root.plate(d===s?W:D,0,2.48*d,0,5.51,1.08,7.71,.32,TILE);
      root.box(O,0,2.77*d,.39,5.67,.42,1.01);
      root.box(K,2.39*d,0,.26,.61,4.28,5.98);
      for(let j=0;j<4;j++) root.box(P,2.75*d,0,j*1.41-1.82,.33,3.48,.78);
    }
    // Full circle; up and down as far as the ship lets it. The mask says for
    // every direction: free, a shot would strike the ship (it is held back), or
    // the barrels themselves would (they do not go there, they rise over it).
    const mask=MASKS[i], solid=(y,p)=>lookup(mask,y,p)===2;
    const lift=(y,p)=>{ while(p<TOP&&solid(y,p)) p=Math.min(TOP,p+.02); return p; };
    const turnTo=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
    let yaw=s*.59,pitch=lift(yaw,.29),wantYaw=yaw,wantPitch=pitch,still=false;
    const travel=[0,0];
    const table=new T.Matrix4(), gun=new T.Matrix4(), tubes=[new T.Matrix4(),new T.Matrix4()];
    const turn=new T.Quaternion().setFromRotationMatrix(base), inverse=turn.clone().invert();
    const toShip=(y,p)=>{ const d=V(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)).applyQuaternion(turn); return V(d.x,d.z,-d.y); };
    const pose=()=>{
      table.multiplyMatrices(base,table.makeRotationY(yaw));
      gun.multiplyMatrices(table,gun.makeRotationX(-pitch));
      swivel(i,table); carriage(i,gun);
      both.forEach((sign,k)=>{ tubes[k].multiplyMatrices(gun,tubes[k].makeTranslation(sign*track,0,-travel[k])); slides(i*2+k,tubes[k]); });
    };
    return {
      turret:{
        base,
        // dir: ship axes. Gives back the nearest direction the gun can take.
        aim(dir) {
          const d=V(dir.x,-dir.z,dir.y).applyQuaternion(inverse);
          wantYaw=Math.atan2(d.x,d.z);
          wantPitch=lift(wantYaw,T.MathUtils.clamp(Math.asin(T.MathUtils.clamp(d.y,-1,1)),LOW,TOP));
          return toShip(wantYaw,wantPitch);
        },
        // Where the barrels point now, and whether a shot that way passes the ship.
        dir:()=>toShip(yaw,pitch),
        free:()=>lookup(mask,yaw,pitch)===0,
        muzzles() {
          return both.map(sign=>{
            const p=V(sign*track,0,length).applyMatrix4(gun);
            return V(p.x,p.z,-p.y).divideScalar(SCALE);
          });
        },
        recoil(k){ travel[k%2]=1.05; }
      },
      step(dt) {
        const moved=Math.abs(turnTo(yaw,wantYaw))>1e-5||Math.abs(wantPitch-pitch)>1e-5||travel[0]+travel[1]>1e-4;
        const rest=!moved&&still; still=!moved; if(rest) return false;
        const to=straight(mask,yaw,pitch,wantYaw,wantPitch)?null:wayRound(mask,yaw,pitch,wantYaw,wantPitch);
        const dy=turnTo(yaw,to?to[0]:wantYaw), dp=(to?to[1]:wantPitch)-pitch, l=Math.hypot(dy,dp);
        const k=l>1e-9?Math.min(to?1:1-Math.exp(-dt*15),dt*3.6/l):0, y=yaw+dy*k, p=pitch+dp*k;
        if(!solid(y,p)) {yaw=y;pitch=p;}
        travel[0]*=Math.exp(-dt*10); travel[1]*=Math.exp(-dt*10);
        return true;
      },
      pose
    };
  });
  return {turrets:mounts.map(m=>m.turret),step(dt){ let any=false; for(const m of mounts) any=m.step(dt)||any; if(any) for(const m of mounts) m.pose(); }};
}
