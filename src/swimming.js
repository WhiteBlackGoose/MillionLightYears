import {MathUtils} from 'three';

const {damp,lerp,clamp}=MathUtils;

// Angles are in the suit's local frame. The hips are the pivot so the
// helmet can stay above the waterline without rotating the camera.
export class SwimCycle {
  phase=0;
  weight=0;
  drive=0;
  dive=0;
  slope=0;

  step(dt,speed,water){
    const moving=!!(water?.swimming || water?.diving);
    this.weight=damp(this.weight,Number(moving),10,dt);
    if(this.weight<.001 && !moving){this.weight=0;return;}
    this.drive=damp(this.drive,clamp(speed/2.5,0,1),6,dt);
    this.dive=damp(this.dive,water?.diving?1:0,7,dt);
    this.slope=damp(this.slope,water?.diving?Math.atan2(water.vy??0,Math.max(speed,2)):0,5,dt);
    this.phase=(this.phase+dt*(2.5+Math.min(speed,8)*.72))%(Math.PI*2);
  }

  pose(hips,chest,head,limbs){
    const {phase:t,weight:w,drive,dive,slope}=this;
    // At rest scull with hands spread and a slow bicycle kick. Flatten
    // and roll through the shoulders with each reach as speed builds.
    const pull=drive*(1-.55*dive);
    const tilt=lerp(-.18-1.08*drive,-.58-.94*drive,dive)+slope;
    hips.rotation.x=tilt*w;
    hips.rotation.y=lerp(hips.rotation.y,.12*Math.sin(t)*pull,w);
    hips.position.y=lerp(hips.position.y,.936+.17*drive*(1-dive)+.028*Math.cos(t*2),w);
    chest.rotation.x=lerp(chest.rotation.x,.075+.075*Math.cos(t*2)*pull,w);
    chest.rotation.y=lerp(chest.rotation.y,.32*Math.sin(t)*pull,w);
    head.rotation.x=lerp(head.rotation.x,clamp(-tilt*.78,-.31,1.04),w);
    head.rotation.y=lerp(head.rotation.y,-.32*Math.sin(t)*pull,w);
    for(const {s,arm,elbow,thigh,knee,foot} of limbs){
      const cycle=t+(s<0?Math.PI:0);
      const kick=lerp(Math.sin(cycle),Math.sin(3*cycle),drive);
      const reach=.5-.5*Math.cos(cycle);
      const sweep=Math.sin(cycle);
      const recovery=Math.max(0,-sweep);
      // Bend the elbow on the return. Underwater, sweep both hands
      // outward with a shorter pull and let the legs carry the glide.
      const shoulder=lerp(.46+.22*sweep,2.77*reach-.34*recovery,drive);
      arm.rotation.x=lerp(arm.rotation.x,lerp(shoulder,2.47+.39*Math.cos(2*t),dive*drive),w);
      arm.rotation.z=lerp(arm.rotation.z,s*lerp(1.02+.26*Math.cos(t),.27+1.04*recovery+.24*dive,drive),w);
      elbow.rotation.x=lerp(elbow.rotation.x,.42+.48*(1-drive)+.94*recovery*pull,w);
      elbow.rotation.z=lerp(elbow.rotation.z,-s*(.22+.27*recovery),w);
      thigh.rotation.x=lerp(thigh.rotation.x,.34*(1-drive)+kick*(.36-.13*drive),w);
      thigh.rotation.z=lerp(thigh.rotation.z,s*(.22-.14*drive),w);
      knee.rotation.x=lerp(knee.rotation.x,-.14-(.39+.65*(1-drive))*Math.max(0,kick),w);
      foot.rotation.x=lerp(foot.rotation.x,.43+.23*kick,w);
    }
  }
}
