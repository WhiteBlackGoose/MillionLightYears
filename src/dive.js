import {Vector3,MathUtils} from 'three';

export function swimmable(b) {
  return b.P?.sea && !b.lava && !b.frozen;
}

export function swim(w,b,contacts,dir,dt,rise,sink,fast) {
  const pos=w.pos.clone().sub(b.pos), up=pos.clone().normalize();
  const target=dir.clone().multiplyScalar(w.swimming?(fast?6:3):(fast?12:5));
  w.velocity.lerp(target,1-Math.exp(-5*dt));
  const airGap=pos.length()-b.R;
  // Keep the helmet above the waves. The seabed supports the boots in shallows.
  const vertical=w.swimming ? (.74-airGap)*5 : (Number(rise)-Number(sink))*(fast?10:5);
  w.vy=MathUtils.damp(w.vy,vertical,w.swimming?12:6,dt);
  w.flying=w.jumpPressed=w.grounded=false;
  w.spaceHeld=rise;
  w.footing=null;
  const steps=Math.ceil(dt*18/.16), probe=new Vector3();
  for(let i=0;i<steps;i++){
    pos.addScaledVector(w.velocity,dt/steps).addScaledVector(up,w.vy*dt/steps);
    up.copy(pos).normalize();
    const floor=b.R+b.terrain.raw(up)+1.75;
    if(pos.length()<floor) {
      pos.copy(up).multiplyScalar(floor);
      w.vy=Math.max(0,w.vy);
    }
    for(const offset of [-1.43,-.83,-.25]){
      probe.copy(pos).addScaledVector(up,offset);
      if(contacts.collide(probe,.32,.04)) pos.copy(probe).addScaledVector(up,-offset);
    }
  }
  const bed=b.terrain.raw(up);
  if(bed>=-.04) {
    w.swimming=w.diving=false;
    w.vy=0;
    w.grounded=true;
    pos.copy(up).multiplyScalar(b.R+Math.max(0,bed)+1.75);
  } else if(w.diving && !sink && pos.length()>=b.R+Math.max(.5,bed+1.74)) {
    w.diving=false;
    w.swimming=true;
    w.vy=0;
  }
  w.pos.copy(b.pos).add(pos);
  w.depth=Math.max(0,b.R+1.75-pos.length());
  return {up,jets:new Vector3()};
}

// Camera-relative scatter at the limit of underwater visibility.
import {Mesh,SphereGeometry,ShaderMaterial,BackSide} from 'three';
export function waterHaze(){
  const shell=new Mesh(new SphereGeometry(150,32,16),new ShaderMaterial({
    side:BackSide,
    uniforms:{up:{value:new Vector3()},depth:{value:0}},
    vertexShader:`
      varying vec3 ray;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 up;
      uniform float depth;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float d=max(0.,dot(normalize(ray),up));
        vec3 c=vec3(.006,.078,.11)*exp(-depth*.006);
        c+=vec3(.11,.43,.48)*pow(d,6.)*exp(-depth*.024);
        gl_FragColor=vec4(c,1.);
      }`
  }));
  shell.visible=false;
  return shell;
}
