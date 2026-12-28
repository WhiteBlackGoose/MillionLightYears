import { Vector3, MathUtils } from 'three';

// walk.pos is the rider reference. The deck origin is 1.75 m below it.
const DECK=1.75, SKID=.12, CLEARANCE=2, MAX_GRADE=Math.tan(Math.PI/3);
const pads=[[-.866,1.04],[.866,1.04],[-.926,-1.04],[.926,-1.04]];
const guards=[...pads, [0,1.93],[0,-1.67],[0,0]];
const clamp=MathUtils.clamp;

// A separate controller keeps the flight arc independent of suit gravity,
// braking and jump assistance. All positions are relative to the planet.
export function advanceRover(walk,body,props,dt,input,boost,heading) {
  const pos=walk.pos.clone().sub(body.pos), up=pos.clone().normalize();
  const forward=(heading || walk.fwd || input).clone();
  if (forward.lengthSq()<1e-8) forward.set(0,0,-1);
  const right=new Vector3(), grade=new Vector3(), normal=new Vector3();
  const velocity=walk.velocity, desired=new Vector3(), tangent=new Vector3();
  const sample=new Vector3(), probe=new Vector3(), offset=new Vector3();
  const gravity=Math.max(.002,body.g);
  const tilt=walk.hoverUp ??= up.clone();
  const along=new Vector3(), across=new Vector3();
  // Ground at the deck's level: the floor of a cavity when inside one.
  const gnd=dir=>body.terrain.floor ? body.terrain.floor(dir,pos.length()-DECK+.4) : body.terrain.height(dir);
  const heightAt=(x,z)=>gnd(sample.copy(pos)
    .addScaledVector(right,x).addScaledVector(forward,z).normalize());
  let blocked=false;
  walk.airDrive=0;
  // One pressure vessel. Release to fire, then vent and refill before rearming.
  walk.vent=Math.max(0,(walk.vent||0)-dt);
  walk.burst=Math.max(0,(walk.burst||0)-dt);
  // Limit travel between contacts even when falling at high speed.
  const steps=Math.max(1,Math.ceil(dt*Math.max(60,Math.hypot(velocity.length(),walk.vy)/.28)));
  const h=dt/steps;
  for(let i=0;i<steps;i++) {
    up.copy(pos).normalize();
    if(Math.abs(forward.dot(up))>.999999*forward.length()) forward.set(Math.abs(up.x)<.8?1:0,0,Math.abs(up.x)<.8?0:1);
    right.crossVectors(forward,up).normalize();
    forward.crossVectors(up,right).normalize();
    const ground=gnd(up);
    const altitude=pos.length()-body.R-DECK-ground;
    const fl=heightAt(-.866,1.04), fr=heightAt(.866,1.04);
    const rl=heightAt(-.926,-1.04), rr=heightAt(.926,-1.04);
    const rise=(fl+fr-rl-rr)/4.16;
    const cross=((fr-fl)/1.732+(rr-rl)/1.852)*.5;
    grade.copy(forward).multiplyScalar(rise).addScaledVector(right,cross);
    const steep=grade.length()>MAX_GRADE+1e-4;
    // A cliff edge isn't a ramp. Don't aim the front pods down the cliff
    // or let the uphill ones pull the rover vertically up a wall.
    const continuous=!steep && Math.abs((fl+fr+rl+rr)*.25-ground)<.85;
    normal.copy(up);
    if(continuous) normal.sub(grade).normalize();
    const cosine=normal.dot(up);
    const gap=altitude*cosine-SKID;
    const supported=gap<CLEARANCE+1.15 && (continuous || altitude<CLEARANCE+.65);
    if(i===0) {
      const ready=!walk.vent;
      const charge=walk.pressure||0;
      if(!walk.spaceHeld && (walk.jumpArmed || charge>0)) {
        walk.jumpArmed=false;
        walk.vy=Math.max(0,walk.vy)+Math.min(15,Math.sqrt(2*gravity*(1.2+5.3*charge)));
        walk.burst=.25;
        if(charge>.08) walk.vent=2.4;
        walk.coasting=true;
      }
      walk.pressure=ready && walk.spaceHeld ? Math.min(1,charge+dt/.95) : 0;
      walk.clearance=Math.max(0,gap);
      walk.grade=Math.atan(grade.length())*180/Math.PI;
    }
    const uphill=steep && grade.dot(input)>1e-4;
    if(supported && uphill) blocked=true;

    velocity.addScaledVector(up,-velocity.dot(up));
    if((supported || walk.wallContact) && (!walk.coasting || walk.vy<=0)) {
      // Cap speed along the slope rather than adding vertical speed for free.
      const slope=continuous ? grade.dot(input) : 0;
      desired.copy(input).multiplyScalar((boost?40:23)/Math.hypot(1,slope));
      if(uphill) desired.addScaledVector(grade,-desired.dot(grade)/grade.lengthSq());
      tangent.copy(desired).sub(velocity).clampLength(0,h*(boost?35:21));
      velocity.add(tangent);
      if(steep && velocity.dot(grade)>0) velocity.addScaledVector(grade,-velocity.dot(grade)/grade.lengthSq());
    }else if(!walk.wallContact && input.lengthSq()>0 && !(supported && uphill)){
      // Only the rear jets have authority in flight. Add thrust along the
      // nose as it turns, preserving lateral momentum and the vertical arc.
      const throttle=clamp(forward.dot(input),0,1);
      const limit=boost?40:23,accel=boost?13:7;
      const speed=velocity.length();
      if(throttle>0 && velocity.dot(forward)<limit){
        velocity.addScaledVector(forward,throttle*accel*h).clampLength(0,Math.max(speed,limit));
        walk.airDrive=throttle*(boost?1:.6);
      }
    }

    // Use active damping near the surface, even on low-gravity worlds.
    // Release it on a crest: the terrain is falling away from our trajectory.
    const groundRate=continuous ? grade.dot(velocity) : 0;
    const rate=(walk.vy-groundRate)*cosine;
    const crest=(walk.groundRate ?? groundRate)-groundRate>1 && rate>1.5;
    walk.groundRate=groundRate;
    if(!supported || crest) walk.coasting=true;
    if(supported && rate<=0) walk.coasting=false;
    const error=CLEARANCE-gap;
    const falloff=1-MathUtils.smoothstep(gap,CLEARANCE+.25,CLEARANCE+1.15);
    const spring=(85*error-11*rate)/cosine;
    const lift=supported && !walk.coasting ? clamp(gravity+spring,-65,gravity+180)*falloff : 0;
    walk.vy+=(lift-gravity)*h;
    pos.addScaledVector(velocity,h).addScaledVector(up,walk.vy*h);

    // Keep the launch attitude briefly, then ease back towards level in flight.
    tilt.lerp(normal,1-Math.exp(-h*(supported && continuous ? 10 : 1.7))).normalize();
    across.crossVectors(forward,tilt).normalize();
    along.crossVectors(tilt,across).normalize();
    // Check clearance at the actual tilted footprint, not just at the centre.
    // The short travel stop is only reached on a hard landing or sharp ridge.
    walk.wallContact=false;
    let correction=0;
    for(const [x,z] of guards) {
      offset.copy(across).multiplyScalar(x).addScaledVector(along,z);
      sample.copy(pos).addScaledVector(up,-DECK).add(offset);
      const r=sample.length();
      const floor=body.R+gnd(sample.divideScalar(r));
      const intrusion=floor+.37-r;
      if(intrusion<=0) continue;
      // A downhill-facing skid may be many metres above the centre ground.
      // Resolve steep contacts horizontally so a wall cannot act as a shelf.
      const tip=probe.copy(sample).multiplyScalar(r);
      const at=(axis,d)=>gnd(sample.copy(tip).addScaledVector(axis,d).normalize());
      const dx=(at(right,.08)-at(right,-.08))/.16;
      const dz=(at(forward,.08)-at(forward,-.08))/.16;
      const slope=Math.hypot(dx,dz);
      if(slope>MAX_GRADE+.001) {
        tangent.copy(right).multiplyScalar(dx).addScaledVector(forward,dz).normalize();
        const into=velocity.dot(tangent);
        if(into>0) velocity.addScaledVector(tangent,-into);
        pos.addScaledVector(tangent,-Math.min(.32,intrusion/slope+.012));
        blocked=walk.wallContact=true;
        continue;
      }
      const travel=velocity.length()*h;
      if(travel>1e-7 && floor-body.R-gnd(sample.copy(tip).addScaledVector(velocity,-h).normalize())>travel*(MAX_GRADE+.001)) {
        pos.addScaledVector(velocity,-h);
        velocity.set(0,0,0);
        blocked=walk.wallContact=true;
        break;
      }
      correction=Math.max(correction,intrusion);
    }
    if(correction>0) {
      pos.addScaledVector(up,correction);
      if(walk.vy<0) walk.vy=Math.min(3,-walk.vy*.1);
    }

    // Ship and rock meshes have overhangs. Keep individual pod and rider
    // contacts instead of lifting the entire vehicle on any side impact.
    for(const [x,z] of guards) {
      const centre=x===0 && z===0;
      offset.copy(across).multiplyScalar(x).addScaledVector(along,z)
        .addScaledVector(tilt,centre?1.02:x===0?.34:.09).addScaledVector(up,-DECK);
      probe.copy(pos).add(offset);
      const n=props.collide(probe,centre ? .68 : x===0 ? .34 : .47,.04);
      if(!n) continue;
      const vertical=n.dot(up);
      tangent.copy(n).addScaledVector(up,-vertical);
      if(vertical<.5 && tangent.lengthSq()>.001 && velocity.dot(tangent)<0) {
        // A wall reaction may stop or deflect us, never power a climb.
        tangent.normalize();
        velocity.addScaledVector(tangent,-velocity.dot(tangent));
        pos.addScaledVector(tangent,probe.sub(offset).sub(pos).dot(n)/tangent.dot(n));
        blocked=true;
      } else {
        pos.copy(probe).sub(offset);
        if(vertical>.5 && walk.vy<0) walk.vy=0;
        if(vertical<-.5 && walk.vy>0) walk.vy=0;
      }
    }
    // Cavity walls and ceiling: back out of the rock and slide along it.
    for(const [x,z,y,m] of [[0,0,-DECK+.3,1.1],[0,1.9,-DECK+.4,.6],[0,-1.7,-DECK+.4,.6],[1,0,-DECK+.4,.6],[-1,0,-DECK+.4,.6],[0,0,.3,.6]]) {
      probe.copy(pos).addScaledVector(right,x).addScaledVector(forward,z).addScaledVector(up,y);
      const d=body.terrain.pushOut?.(probe,m);
      if(!d) continue;
      pos.add(d);
      const n=d.normalize(),into=velocity.dot(n);
      if(into<0) velocity.addScaledVector(n,-into);
      const v=n.dot(up);
      if(v>.5 && walk.vy<0) walk.vy=0;
      if(v<-.5 && walk.vy>0) walk.vy=0;
    }
  }
  up.copy(pos).normalize();
  walk.grounded=false;
  walk.footing=null;
  walk.pos.copy(body.pos).add(pos);
  return {up,jets:new Vector3(),blocked};
}
