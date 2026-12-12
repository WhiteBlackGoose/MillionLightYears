import * as THREE from 'three';

// Integrate the luminous gas inside a short cylinder. Local Z points out
// of the port, so the same volume works from behind and from the side.
const volume=new THREE.CylinderGeometry(1,1,1,18).rotateX(Math.PI/2).translate(0,0,.5);
const vertexShader=/*glsl*/`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  varying vec3 entry,eye;
  void main(){
    entry=position;
    eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
  }`;
const fragmentShader=/*glsl*/`
  #include <common>
  #include <logdepthbuf_pars_fragment>
  varying vec3 entry,eye;
  uniform float power,tick;
  uniform vec3 gasColor;
  void main(){
    #include <logdepthbuf_fragment>
    vec3 ray=normalize(entry-eye);
    float b=dot(ray.xy,entry.xy),a=max(dot(ray.xy,ray.xy),.000001);
    float side=(sqrt(max(b*b+a*(1.-dot(entry.xy,entry.xy)),0.))-b)/a;
    float cap=(ray.z>0.?1.-entry.z:entry.z)/max(abs(ray.z),.0001);
    float span=min(side,cap);
    vec3 sum=vec3(0.);
    for(int i=0;i<14;i++){
      vec3 p=entry+ray*span*(float(i)+.5)/14.;
      float z=clamp(p.z,0.,1.), wave=z*31.-tick*19.;
      vec2 curl=vec2(sin(wave*.71+p.y*4.),cos(wave+p.x*4.))*z*.105;
      float r=length(p.xy+curl);
      float cells=.5+.5*cos(z*46.-z*z*18.-tick*1.6);
      float width=.23+.32*z+.09*cells;
      float core=exp(-r*r*22.)*exp(-z*5.);
      float gas=exp(-r*r/(width*width))*(1.-z)*(1.-z);
      sum+=vec3(3.9,5.3,6.)*core+gasColor*gas*(.56+.64*cells+.15*sin(wave));
    }
    gl_FragColor=vec4(sum*span*power/14.,1.);
  }`;

export function exhaust(parent,origin,direction,radius,wake,warm=false) {
  const uniforms={gasColor:{value:warm?new THREE.Vector3(2.5,.65,.065):new THREE.Vector3(.09,.48,1.45)},power:{value:0},tick:{value:0}};
  const material=new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    blending:THREE.AdditiveBlending,transparent:true,depthWrite:false});
  const plume=new THREE.Mesh(volume,material);
  plume.position.copy(origin);
  plume.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction.normalize());
  parent.add(plume);
  const port={mesh:plume,level:0,budget:0};
  wake.ports.push(port);
  return (force,time,dt)=>{
    const target=Math.min(1,Math.sqrt(Math.max(0,force)/35));
    const tau=target>port.level ? .066 : .084;
    port.level+=(target-port.level)*(1-Math.exp(-dt/tau));
    if(port.level<.018 && !target) port.level=0;
    const level=port.level;
    plume.visible=level>0;
    if(!plume.visible) return;

    uniforms.tick.value=time+origin.x*11;
    uniforms.power.value=level*(.98+.035*Math.sin(time*67));
    plume.scale.set(radius*3,radius*3,radius*(1+23*level));
  };
}

// A single pooled draw for every nozzle. Particles use axes parallel to the
// world, with the suit's feet as origin, so turning doesn't rotate old trails.
export function makeWake() {
  const count=480, geometry=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(new Float32Array(count*3),3);
  const values=new THREE.BufferAttribute(new Float32Array(count*4),4);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('life',values);
  const pixels={value:800};
  const material=new THREE.ShaderMaterial({
    uniforms:{pixels},transparent:true,depthWrite:false,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 life;
      uniform float pixels;
      varying vec4 v;
      void main(){
        v=life;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(life.y*pixels*projectionMatrix[1][1]*.5/max(.1,-mv.z),1.,200.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec4 v;
      void main(){
        #include <logdepthbuf_fragment>
        vec2 p=gl_PointCoord*2.-1.;
        float t=v.x;
        if(v.z>0.){
          float a=v.w+t*3.;
          float w=sin(p.x*7.+a)*cos(p.y*6.-a)+.43*sin((p.x+p.y)*14.+a);
          float haze=1.-smoothstep(.0,1.,length(p)+.1*w);
          float alpha=haze*smoothstep(0.,.16,t)*(1.-t)*(1.-t);
          vec3 color=mix(vec3(.48,.68,.94),vec3(.39,.42,.49),smoothstep(.05,.46,t));
          gl_FragColor=vec4(color,alpha*v.z);
        }else{
          float intensity=exp(-dot(p,p)*4.)*(1.-t);
          gl_FragColor=vec4(mix(vec3(2.,4.,6.),vec3(.13,.5,1.3),t),intensity);
        }
      }`
  });
  const points=new THREE.Points(geometry,material);
  points.frustumCulled=false;
  points.renderOrder=15;
  const viewport=new THREE.Vector4();
  points.onBeforeRender=r=>{ pixels.value=r.getCurrentViewport(viewport).w; };
  const ports=[], pool=Array.from({length:count},()=>({
    pos:new THREE.Vector3(), velocity:new THREE.Vector3(), remaining:0
  }));
  let next=0;
  const origin=new THREE.Vector3(), axis=new THREE.Vector3();
  function update(dt,suit,motion,pressure) {
    points.position.copy(suit.position);
    suit.updateMatrixWorld(true);
    const air=Math.min(1,Math.sqrt(Math.max(pressure,0)));
    for(const port of ports) {
      if(!port.level) continue;
      origin.setFromMatrixPosition(port.mesh.matrixWorld).sub(points.position);
      axis.set(0,0,1).transformDirection(port.mesh.matrixWorld);
      port.budget+=dt*port.level*(100+air*62);
      while(port.budget>=1) {
        port.budget--;
        const p=pool[next];
        next=(next+1)%count;
        const haze=air>0 && Math.random()<.54;
        p.smoke=haze ? air*.36 : 0;
        p.phase=Math.random()*6.28;
        p.size=haze ? .2+Math.random()*.32 : .008+Math.random()*.016;
        p.remaining=p.duration=haze ? .38+Math.random()*.46 : .09+Math.random()*.13;
        p.pos.copy(origin).addScaledVector(axis,Math.random()*.13);
        p.velocity.randomDirection().multiplyScalar(haze ? .78 : 1.15)
          .addScaledVector(axis,(haze ? 3.5 : 10)*(.45+port.level*Math.random())).add(motion);
      }
    }
    let n=0;
    for(const p of pool) {
      p.remaining-=dt;
      if(p.remaining<=0) continue;
      const t=1-p.remaining/p.duration;
      p.pos.addScaledVector(p.velocity,dt).addScaledVector(motion,-dt);
      if(p.smoke) p.velocity.multiplyScalar(Math.exp(-dt*3*air));
      positions.setXYZ(n,p.pos.x,p.pos.y,p.pos.z);
      values.setXYZW(n++,t,p.size*(p.smoke ? .18+2.2*t : 1),p.smoke,p.phase);
    }
    positions.needsUpdate=values.needsUpdate=true;
    geometry.setDrawRange(0,n);
    points.visible=n>0;
  }
  function reset() {
    points.visible=false;
    for(const p of pool) p.remaining=0;
    for(const port of ports) { port.level=port.budget=0; port.mesh.visible=false; }
  }
  reset();
  return {points,ports,update,reset};
}
