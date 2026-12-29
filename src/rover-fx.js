import {traceProps} from './landscape-damage.js';
import {shared} from './core.js';
import {viewPoint,beginPath,advancePath,groundGap,singleMode,burstMode,burstOffsets} from './rover-view.js';
import {projectileArt,turbulence} from './salvo-art.js';
import * as T from 'three';

const V=(...a)=>new T.Vector3(...a);
const random=()=>V().randomDirection();

// Keep the whole effect in rotating planet coordinates. Upload only
// camera-relative positions to avoid precision loss on large planets.
export function roverEffects(scene,audio){
  let debris=null,botHit=null,botSplash=null; // botHit(b,from,to): a craft or turret on the shot's way (hostiles.js) // fast rock fragments thrown by each hit (laser.js spray)
  const max=2400,geo=new T.BufferGeometry();
  const attr=(name,n)=>{
    const a=new T.BufferAttribute(new Float32Array(max*n),n).setUsage(T.DynamicDrawUsage);
    geo.setAttribute(name,a);
    return a;
  };
  const pos=attr('position',3),tint=attr('tint',3),style=attr('style',3);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{cloud:{value:turbulence()},pixels:{value:1}},
    vertexShader:`
      attribute vec3 tint,style;
      varying vec3 colorFX;
      varying vec2 fade;
      uniform float pixels;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(style.x*pixels/max(.1,gl_Position.w),1.,420.);
        colorFX=tint;
        fade=style.yz;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      uniform sampler2D cloud;
      float billow(vec2 p){
        return texture2D(cloud,p).r*.52+texture2D(cloud,p*2.15).r*.28+
          texture2D(cloud,p*4.6).r*.14+texture2D(cloud,p*9.4).r*.06;
      }
      varying vec3 colorFX;
      varying vec2 fade;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        vec2 uv=gl_PointCoord*2.-1.;
        float r=length(uv);
        if(r>1.) discard;
        if(fade.y>1.5){
          vec2 p=uv*.024+vec2(fade.y*.77,fade.x*.027);
          float n=billow(p+.012*billow(p*1.6));
          float d=1.-r+n*.85-.4;
          float density=smoothstep(.04,.65,d)*fade.x*(colorFX.r==0.?.24:1.);
          float heat=max(0.,fade.x*1.6+n*.9-r*.32-.99)*colorFX.r;
          vec3 ash=colorFX.gbb*(.38+n*.86-uv.y*.27);
          vec3 fire=mix(vec3(.83,.045,.003),vec3(3.9,1.24,.09),smoothstep(.15,.72,heat));
          fire+=vec3(3.,3.,1.4)*smoothstep(.68,1.1,heat);
          gl_FragColor=vec4((ash+fire*heat)*density,density*.93);
        }else{
          float shape=exp(-5.*r*r)*(1.-smoothstep(.75,1.,r));
          if(fade.y>.5) shape=exp(-abs(r-.78)*56.)*.35;
          gl_FragColor=vec4(colorFX*fade.x*shape,0.);
        }
      }`
  });
  const points=new T.Points(geo,material);
  points.frustumCulled=false;points.visible=false;points.renderOrder=11;scene.add(points);
  const lamp=new T.PointLight(0xff8234,0,18);
  scene.add(lamp);
  const lifetime=20;
  // Allow a full burst to overlap the last frame of sustained single fire.
  const rate=Math.max(...[singleMode,burstMode].map(mode=>mode.xs.length/mode.reload));
  const capacity=Math.ceil(lifetime*rate)+burstMode.xs.length;
  const make=projectileArt(),models=Array.from({length:capacity},make);
  scene.add(...models);
  const axis=V(0,0,-1);
  const shots=[],particles=[],up=V(),tmp=V(),probe=V(),eye=V();
  let cooldown=0,reload=singleMode.reload,side=1,body,flash=0,source=V();
  function puff(p,v,life,size,color,ring=0){
    if(particles.length<max-50) particles.push({p:p.clone(),v,life,size,color,ring,t:0});
  }
  function burst(p){
    flash=1;source.copy(p);
    const volume=1/(1+p.distanceTo(eye)/65);
    audio.boom(.78*volume,1050);audio.tone(105,.56,.27*volume,'sine',28);
    puff(p,V(),.17,13,[6,3,1]);
    puff(p,V(),.42,30,[2.1,1.25,.48],1);
    const vertical=p.clone().normalize();
    for(let i=0;i<21;i++){
      const v=random().multiplyScalar(3+Math.random()*9).addScaledVector(vertical,4);
      puff(p,v,1.15+Math.random()*1.25,4+Math.random()*5,[1.25,.105,.086],2+Math.random());
    }
    for(let i=0;i<30;i++){
      const v=random().multiplyScalar(5+Math.random()*13).addScaledVector(vertical,5);
      puff(p,v,.4+Math.random()*.6,.2+Math.random()*.24,[5,1.5,.2]);
      if(i<5) for(let j=1;j<=7;j++)
        puff(p,v.clone().multiplyScalar(1-j*.061),.31+.46*(1-j/8),.64,[3,.65,.08]);
    }
  }
  function splash(p){
    body.terrain.waves.unshift({p:p.clone().setLength(body.R),start:shared.uTime.value});
    body.terrain.waves.length=Math.min(6,body.terrain.waves.length);
    const vertical=p.clone().normalize(),water=body.water;
    const spray=[.46+water.x,.62+water.y,.78+water.z];
    audio.boom(.44/(1+p.distanceTo(eye)/60),2200);
    for(let i=0;i<125;i++){
      const v=random().projectOnPlane(vertical).multiplyScalar(3+Math.random()*9)
        .addScaledVector(vertical,5+Math.random()*14);
      puff(p,v,.58+Math.random()*.95,.18+Math.random()*.79,spray);
    }
    for(let i=0;i<15;i++)puff(p,random().multiplyScalar(5).addScaledVector(vertical,5),1.2,3,[0,.72,.86],2+Math.random());
  }
  function impact(s,hit,props){
    const p=s.p;
    const u=p.clone().normalize();
    const raw=body.terrain.hf(u.x,u.y,u.z,2);
    const liquid=body.P.sea && raw<=0 && !body.frozen;
    if(hit==='ground' && liquid && !body.lava){splash(p);return;}
    burst(p);
    if(hit==='ship' || hit==='bot' || !hit)return;
    const gap=groundGap(body,p);
    if(!liquid && !body.frozen && gap<3.5){
      // A wall, a shallow shot or the inside of a cavity: blast a cavity into
      // the rock, so shots drill tunnels. A steep shot into level ground
      // leaves a crater in the surface.
      const E=body.terrain.edits,e=1.5/body.R;
      const h0=raw,hx=body.terrain.hf(u.x+e,u.y,u.z,2),hz=body.terrain.hf(u.x,u.y,u.z+e,2),hy=body.terrain.hf(u.x,u.y+e,u.z,2);
      const slope=Math.max(Math.abs(hx-h0),Math.abs(hy-h0),Math.abs(hz-h0))/1.5;
      const inside=E.holes?.length && E.holeDist(p.x,p.y,p.z)<2;
      const down=s.dir ? -s.dir.dot(u) : 1;
      // Always a real cavity: into walls it bores, into level ground it digs.
      if(true){
        {const cc=p.clone().addScaledVector(s.dir||u.clone().negate(),1.4);E.carve(cc,3.3);E.erode(cc,3.3,3);}
        body.recordChanges?.();
      } else E.excavate(body.terrain,p);
    }
    if(props?.body===body)props.ruins.impact(p,hit==='ground'?null:hit);
    if(!liquid && debris) debris(body,p,u,3,{n:12,vmin:7,vmax:42,size:.34,hot:.25});
    body.recordChanges?.();
    if(gap<4 && !liquid){
      for(let j=0;j<20;j++){
        const dust=random().projectOnPlane(u).multiplyScalar(7+Math.random()*10).addScaledVector(u,Math.random()*5);
        puff(p,dust,1.3+Math.random()*.9,4,[0,.24,.15],2+Math.random());
      }
    }
  }
  function clear(){
    for(const model of models)model.visible=false;
    shots.length=particles.length=0;points.visible=false;lamp.intensity=flash=cooldown=0;
    if(body?.terrain)body.terrain.u.uImpact.value.w=0;
    body=null;
  }
  // A charge from somebody's hands: at, dir and target in the body's frame.
  // ghost: somebody else's, whose own game says whom it hit. rover: out of a rover's gun.
  function lob(at,dir,target,{ghost=false,rover=false,speed=0}={}){
    if(shots.length>=capacity)return;
    shots.push({p:at.clone(),dir:dir.clone(),path:beginPath(at,dir,target),age:rover?0:.25,run:0,speed,hand:!rover,ghost});
    puff(at,V(),.1,1.1,[4,1.2,.15]);
    const volume=1/(1+at.distanceTo(eye)/60);
    audio.tone(240,.42,.06*volume,'triangle',58);audio.boom(.26*volume,1700);
  }
  function update(b,walk,suit,camPos,dt,fire,contacts,props,camera){
    if(body!==b)clear();
    body=b;
    const {q,qi}=b.terrain;
    eye.copy(camPos).sub(b.pos).applyQuaternion(qi);
    if(props?.body===b && props.ruins?.landings.length){
      for(const {contact,size,up} of props.ruins.landings){
        const scale=Math.min(9,size);
        audio.boom(.055*scale/(1+contact.distanceTo(eye)/60),470);
        for(let i=0;i<6+scale*2;i++){
          const drift=random().projectOnPlane(up).multiplyScalar(scale*(.5+Math.random()))
            .addScaledVector(up,Math.random()*2);
          puff(contact,drift,.9+Math.random()*1.1,1+scale*.65,[0,.24,.15],2+Math.random());
        }
      }
      props.ruins.landings.length=0;
    }
    cooldown=Math.max(0,cooldown-dt);
    flash*=Math.exp(-dt*8);
    if(fire && !cooldown){
      const mode=walk.burstMode?burstMode:singleMode;
      // The shot that started a reload owns its duration, even if the
      // player scrolls to the other mode before it finishes.
      cooldown=reload=mode.reload;
      side*=-1;
      const flashed=new Set();
      const offsets=walk.burstMode?burstOffsets(walk.burstSpread):mode.xs;
      for(const x of offsets){
        const port=Math.sign(x)||side;
        const p=V(port*.357,.372,-1.79).applyQuaternion(suit.quaternion).add(suit.position).applyQuaternion(qi).add(eye);
        const dir=V(0,0,-1).applyQuaternion(suit.quaternion).applyQuaternion(qi);
        const target=viewPoint(b,props,camera,eye,x);
        if(shots.length>=capacity)break;
        shots.push({p,dir,path:beginPath(p,dir,target),age:0,run:0,speed:walk.velocity.length()});
        api.fired?.(p,dir,target,walk.velocity.length());
        if(!flashed.has(port))puff(p,V(),.1,1.3,[4,1.2,.15]);
        flashed.add(port);
      }
      audio.tone(280,.36,.065,"triangle",66);
      audio.boom(walk.burstMode?.38:.24,1900);
    }
    let count=0;for(const m of models)m.visible=false;
    function draw(p,size,color,alpha,ring=0){
      if(count>=max)return;
      tmp.copy(p).sub(eye).applyQuaternion(q);
      pos.setXYZ(count,tmp.x,tmp.y,tmp.z);
      tint.setXYZ(count,...color);
      style.setXYZ(count++,size,alpha,Number(ring));
    }
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i],travel=dt*(s.speed+9+101*T.MathUtils.smoothstep(s.age,0,.68));
      const steps=Math.ceil(travel/.43);
      let hit=null;
      s.age+=dt;
      const segment=V(),old=V();
      // One prop query covers a straight frame. Only the brief port
      // animation needs to check individual curved segments.
      const straight=s.path.distance>=s.path.length;
      const next=straight?traceProps(props,s.p,s.dir,travel):null;
      for(let j=0;j<steps;j++){
        old.copy(s.p);
        advancePath(s,travel/steps);
        segment.copy(s.p).sub(old);
        const length=segment.length();
        if(straight){
          if(next && next.distance<=(j+1)*travel/steps){
            hit=next;
            s.p.copy(old).addScaledVector(s.dir,hit.distance-j*travel/steps);
            break;
          }
        }else if(length>0){
          hit=traceProps(props,old,segment.normalize(),length);
          if(hit){s.p.copy(old).addScaledVector(segment,hit.distance);break;}
        }
        if(botHit){const bh=botHit(b,old,s.p,s.hand,s.ghost);if(bh){s.p.copy(bh.p);s.struck=bh.bot;hit='bot';break;}}
        if(groundGap(b,s.p)<=.035){hit='ground';break;}
        probe.copy(s.p).applyQuaternion(q);
        if(contacts.shipOnly(probe,.22)){hit='ship';break;}
        s.run+=travel/steps;
        if(s.run>.88 && s.age>.17){
          s.run=0;
          puff(tmp.copy(s.p).addScaledVector(s.dir,-2.95),random().multiplyScalar(.76),.67,.82,[0,.58,.55],2+Math.random());
        }
      }
      if(hit || s.age>=lifetime){
        botSplash?.(b,s.p,s.hand?'blast':'rover',{ghost:s.ghost,skip:s.struck});
        impact(s,hit,props);shots.splice(i,1);continue;
      }
      const model=models[i];
      model.visible=true;
      model.position.copy(s.p).sub(eye).applyQuaternion(q);
      model.quaternion.setFromUnitVectors(axis,tmp.copy(s.dir).applyQuaternion(q));
      model.rotateZ(s.age*1.7);
      model.burn(s.age,dt);
    }
    for(let i=particles.length-1;i>=0;i--){
      const a=particles[i],f=(a.t+=dt)/a.life;
      if(f>=1){particles[i]=particles[particles.length-1];particles.pop();continue;}
      if(!a.ring && a.v.lengthSq()>1) a.v.addScaledVector(up.copy(a.p).normalize(),-dt*12);
      if(a.ring>=2) a.v.addScaledVector(up.copy(a.p).normalize(),dt*2);
      a.p.addScaledVector(a.v,dt);
      a.v.multiplyScalar(Math.exp(-dt*1.6));
      draw(a.p,a.size*(a.ring===1?Math.sqrt(f):a.ring>=2?.29+1.24*Math.sqrt(f):.62+f),a.color,a.ring>=2?1-f:(1-f)**2,a.ring);
    }

    lamp.position.copy(source).sub(eye).applyQuaternion(q);
    lamp.intensity=flash*230;
    b.terrain.u.uImpact.value.set(lamp.position.x,lamp.position.y,lamp.position.z,flash);if(b.terrain.u.uImpactR)b.terrain.u.uImpactR.value=17;
    points.visible=count>0;
    if(count){
      material.uniforms.pixels.value=innerHeight*Math.min(devicePixelRatio,1.5);
      geo.setDrawRange(0,count);
      for(const a of [pos,tint,style]){
        a.clearUpdateRanges();a.addUpdateRange(0,count*3);a.needsUpdate=true;
      }
    }
  }
  const api={update,clear,lob,fired:null,get busy(){return shots.length+particles.length>0||flash>.01;},get body(){return body;},get progress(){return 1-cooldown/reload;},set debris(f){debris=f;},set botHit(f){botHit=f;},set botSplash(f){botSplash=f;}};
  return api;
}
