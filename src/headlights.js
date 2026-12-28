import {Vector3,Vector4} from 'three';

// Camera-relative like terrain vertices. Use the same light distribution on
// the planet and its props without adding a separate rendering pass.
export const lamps={
  uLampOrigin:{value:new Vector4(0,0,0,0)},
  uLampRight:{value:new Vector3()},
  uLampForward:{value:new Vector3()}
};

// The rover's twin lamps by default; single: one hand-held beam (the suit's
// flashlight) with the same light, offsets in metres along the pose.
export function aimLights(pose,on,{up:u=.22,fwd:f=1.76,single=false}={}){
  const origin=lamps.uLampOrigin.value;
  if(!on){origin.w=0;return;}
  const {position,quaternion}=pose;
  const right=lamps.uLampRight.value.set(1,0,0).applyQuaternion(quaternion);
  const forward=lamps.uLampForward.value.set(0,0,-1).applyQuaternion(quaternion);
  const up=new Vector3().crossVectors(right,forward);
  const p=up.multiplyScalar(u).addScaledVector(forward,f).add(position);
  origin.set(p.x,p.y,p.z,single?2:1);
}

export const HEADLIGHTS=`
uniform vec4 uLampOrigin;
uniform vec3 uLampRight,uLampForward;
vec3 headlight(vec3 p,vec3 normal){
  if(uLampOrigin.w<.5)return vec3(0.);
  vec3 ray=p-uLampOrigin.xyz;
  float depth=dot(ray,uLampForward);
  if(depth<=0.||depth>95.)return vec3(0.);
  vec3 up=cross(uLampRight,uLampForward);
  float x=dot(ray,uLampRight),y=dot(ray,up);
  float light=0.;
  bool one=uLampOrigin.w>1.5;
  for(int i=0;i<2;i++){
    if(one&&i==1)break;
    float s=one?0.:i==0?-1.:1.;
    vec2 uv=one?vec2(x,y)/(.32+depth)*.8:vec2(x-s*(.76+.088*depth),y+.115*depth)/(.32+depth);
    // Wide low spill, with a brighter long-range oval inside it.
    vec2 outer=uv*vec2(1.65,2.2);
    vec2 core=uv*vec2(3.9,5.8);
    float beam=.39*(1.-smoothstep(.04,1.,dot(outer,outer)))+
               1.52*(1.-smoothstep(.015,1.,dot(core,core)));
    vec3 incoming=normalize(uLampRight*(s*.76)-ray);
    light+=beam*(.12+.88*max(dot(normal,incoming),0.));
  }
  if(one)light*=1.25;
  return vec3(.87,.96,1.)*light*(1.-smoothstep(65.,95.,depth))/(1.+depth*depth*.00095);
}
`;
