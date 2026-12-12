import * as THREE from 'three';
import {rng,clock} from './glsl.js';

// Faceted strata share vertices along each fracture line. The same triangles
// form the collision shell, including the inside of a lava tube.
export function formation(seed,kind,base,ore) {
  const rand=rng(seed),positions=[],colors=[];
  const face=(a,b,c,color)=>{
    positions.push(...a,...b,...c);
    for(let i=0;i<3;i++) colors.push(color.r,color.g,color.b);
  };
  const join=(a,b,color)=>{
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length;
      const tint=color.clone().multiplyScalar(rand.range(.85,1.15));
      face(a[j],b[j],a[k],tint);
      face(a[k],b[j],b[k],tint);
    }
  };
  if(kind==='tube'){
    let last;
    for(let i=0;i<=22;i++){
      const z=(i-11)*.19, row=[];
      for(let side of [1,-1]) for(let j=0;j<=16;j++){
        const angle=Math.PI*(side>0?j:16-j)/16;
        const radius=(side>0?rand.range(1.05,1.36):rand.range(.65,.78))+.07*Math.sin(i*.68);
        row.push([Math.cos(angle)*radius+.22*Math.sin(z*1.6),
          Math.sin(angle)*radius*1.2-(j===0||j===16?.74:0),z+rand.range(-.06,.06)]);
      }
      if(last) join(last,row,base.clone().multiplyScalar(i%4===0?.46:.87));
      if(!i||i===22) for(let j=0;j<16;j++){
        const tint=base.clone().lerp(ore,.17);
        // The two end rings have opposite winding. Keep the shell oriented
        // consistently so solid sampling leaves both tunnel mouths open.
        const a=row[j],b=row[j+1],c=row[32-j],d=row[33-j];
        if(i){face(a,d,b,tint);face(b,d,c,tint);}
        else {face(a,b,d,tint);face(b,c,d,tint);}
      }
      last=row;
    }
  } else {
    const vent=kind==='vent';
    for(let i=0;i<(vent?1:7);i++){
      const a=i*2.4,x=i?Math.sin(a)*.59:0,z=i?Math.cos(a)*.45:0;
      const w=vent?1:i?rand.range(.15,.43):.55,h=vent?.87:i?rand.range(.28,1.45):1.66;
      const sides=vent?17:7, lean=vent?0:rand.range(-.34,.34);
      const rings=vent?[[-.5,1],[.21,.88],[.28,.92],[.7,.49],[.91,.4],[1,.44],[.98,.25],[.73,.17],[.72,0]]:
        [[-.85,1],[.17,1],[.35,.78],[.4,.94],[.52,.9],[.55,.72],[.72,.68],[.74,.94],[.91,.9],[1,.72],[1,0]];
      let last;
      for(const [y,r] of rings){
        const row=[];
        for(let j=0;j<sides;j++){
          const theta=j*2*Math.PI/sides+a, d=w*r*rand.range(.89,1.12);
          row.push([x+d*Math.cos(theta)+lean*y,h*(y+.038*Math.cos(theta*3)*r),z+d*Math.sin(theta)]);
        }
        if(last) join(last,row,vent && y<=.73 && r<.2?ore.clone().multiplyScalar(3):
          base.clone().multiplyScalar(rand.range(.45,1.25)));
        last=row;
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}

// One draw for the whole field. A different ballistic spray cycle per vent.
export function spray(hot,max){
  const count=96,geo=new THREE.InstancedBufferGeometry();
  const data=new Float32Array(count*3);
  const rand=rng(881);
  for(let i=0;i<data.length;i++) data[i]=rand();
  geo.setAttribute('position',new THREE.BufferAttribute(data,3));
  geo.setAttribute('vent',new THREE.InstancedBufferAttribute(new Float32Array(max*4),4));
  geo.setAttribute('axis',new THREE.InstancedBufferAttribute(new Float32Array(max*3),3));
  geo.instanceCount=0;
  const mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{time:clock,hot:{value:hot?1:0}},
    vertexShader:`
    uniform float time;
    attribute vec4 vent;
    attribute vec3 axis;
    varying float fade;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){
      float t=fract(position.x+time*.53);
      float a=position.y*6.283;
      float burst=smoothstep(-.4,.67,sin(time*.88+vent.x*.21));
      float width=.11+t*t*position.z*2.;
      vec3 right=normalize(cross(axis,abs(axis.y)<.9?vec3(0,1,0):vec3(1,0,0)));
      vec3 p=vent.xyz+vent.w*((cos(a)*right+sin(a)*cross(axis,right))*width+axis*(.7+t*(1.-t)*(8.+11.*position.z)*burst));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=clamp(vent.w*165.*(.23+t)/max(1.,gl_Position.w),1.,48.);
      fade=(1.-t)*burst;
      #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
    varying float fade;
    uniform float hot;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    void main(){
      #include <logdepthbuf_fragment>
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(mix(vec3(.48,.84,1.),vec3(3.,.46,.04),hot),fade*(1.-smoothstep(.05,.5,d)));
    }`});
  const points=new THREE.Points(geo,mat);
  points.frustumCulled=false;
  return points;
}
