import * as THREE from 'three';
import {rng,clock} from './glsl.js';
import {noise} from './height.js';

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
      const tint=color.clone().multiplyScalar(rand.range(.95,1.05));
      face(a[j],b[j],a[k],tint);
      face(a[k],b[j],b[k],tint);
    }
  };
  if(kind==='tube'){
    // Dense enough that the walls read as rock: coherent relief at three
    // scales, flow ridges along the tube and a lumpy floor line.
    const NI=66,NJ=48,o=seed*.37;
    const relief=(x,y,z,k)=>.11*noise(x*1.3+o,y*1.3,z*1.1,seed+k)+.05*noise(x*3.7,y*3.7+o,z*3.2,seed+k+1)+.022*noise(x*9,y*9,z*8+o,seed+k+2);
    let last;
    for(let i=0;i<=NI;i++){
      const z=(i-NI/2)*.19*22/NI, row=[];
      for(let side of [1,-1]) for(let j=0;j<=NJ;j++){
        const angle=Math.PI*(side>0?j:NJ-j)/NJ,c=Math.cos(angle),sn=Math.sin(angle);
        const ridge=.035*Math.sin(angle*7+noise(z*.8,c,sn,seed+9)*3)*(side>0?1:.6);
        const radius=(side>0?1.2:.715)+.07*Math.sin(z/.19*.68)+relief(c,sn,z,side>0?0:5)*(side>0?1:.55)+ridge;
        row.push([c*radius+.22*Math.sin(z*1.6),
          sn*radius*1.2-(j===0||j===NJ?.74:0),z+.03*noise(c*2,sn*2,z*2,seed+7)]);
      }
      const tone=.68+.24*noise(z*1.4,0,0,seed+11)+(i%9===0?-.12:0);
      if(last) join(last,row,base.clone().multiplyScalar(tone));
      if(!i||i===NI) for(let j=0;j<NJ;j++){
        const tint=base.clone().lerp(ore,.17);
        // The two end rings have opposite winding. Keep the shell oriented
        // consistently so solid sampling leaves both tunnel mouths open.
        const a=row[j],b=row[j+1],c=row[2*NJ-j],d=row[2*NJ+1-j];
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
      const sides=vent?17:24, lean=vent?0:rand.range(-.34,.34);
      const rings=vent?[[-.5,1],[.21,.88],[.28,.92],[.7,.49],[.91,.4],[1,.44],[.98,.25],[.73,.17],[.72,0]]:
        [[-.85,1],[.17,1],[.35,.78],[.4,.94],[.52,.9],[.55,.72],[.72,.68],[.74,.94],[.91,.9],[1,.72],[1,0]];
      let last;
      // Insert a ring between each designed pair and roughen every vertex
      // with coherent noise, so faces read as weathered rock, not facets.
      const dense=[];
      rings.forEach(([y,r],k)=>{
        if(k&&!vent){const [y0,r0]=rings[k-1];for(const f of [1/3,2/3])dense.push([y0+(y-y0)*f,(r0+(r-r0)*f)*rand.range(.93,1.05),1]);}
        dense.push([y,r,0]);
      });
      let band=rand.range(.7,1.15);
      for(const [y,r,mid] of dense){
        const row=[];
        for(let j=0;j<sides;j++){
          const theta=j*2*Math.PI/sides+a, c=Math.cos(theta), sn=Math.sin(theta);
          const rough=vent?0:.15*noise(c*1.7+i*3.1,y*3.2,sn*1.7,seed)+.07*noise(c*4.3,y*8.1+i,sn*4.3,seed+1)+.03*noise(c*10,y*19+i,sn*10,seed+3)+.04*Math.sin(theta*9+noise(c,y*2,sn,seed+4)*4);
          const d=w*r*(rand.range(.95,1.05)+rough);
          row.push([x+d*c+lean*y,h*(y+.038*Math.cos(theta*3)*r+(vent?0:.025*noise(c*3,y*5,sn*3,seed+2))),z+d*sn]);
        }
        // Strata: each layer keeps one tone, a few shift sharply.
        if(!mid && rand()<.45)band=rand.range(.6,1.2);
        if(last) join(last,row,vent && y<=.73 && r<.2?ore.clone().multiplyScalar(3):
          base.clone().multiplyScalar(band*rand.range(.92,1.08)));
        last=row;
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  smoothFacets(geo,.75);
  return geo;
}
// Blend flat face normals toward the normal averaged over every face that
// shares the vertex, keeping a hint of the fracture planes.
function smoothFacets(geo,k){
  const p=geo.attributes.position,n=geo.attributes.normal,sum=new Map(),key=i=>`${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for(let i=0;i<p.count;i++){const q=key(i),a=sum.get(q)||[0,0,0];a[0]+=n.getX(i);a[1]+=n.getY(i);a[2]+=n.getZ(i);sum.set(q,a);}
  for(let i=0;i<p.count;i++){const a=sum.get(key(i)),l=Math.hypot(...a)||1;
    const x=n.getX(i)*(1-k)+a[0]/l*k,y=n.getY(i)*(1-k)+a[1]/l*k,z=n.getZ(i)*(1-k)+a[2]/l*k,m=Math.hypot(x,y,z)||1;
    n.setXYZ(i,x/m,y/m,z/m);}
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
