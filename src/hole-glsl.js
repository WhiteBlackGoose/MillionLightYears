// Cavities near the camera, shared by every shader that must leave them
// empty: xyz camera-relative world position, w radius (0: unused).
import * as THREE from 'three';

export const NHOLE = 64;
export const holeU = { uHole: { value: Array.from({ length: NHOLE }, () => new THREE.Vector4(0, 0, 0, 0)) } };
export const HOLEGLSL = /* glsl */`
uniform vec4 uHole[${NHOLE}];
bool inHole(vec3 p){for(int i=0;i<${NHOLE};i++){vec4 h=uHole[i];if(h.w<=0.)break;if(distance(p,h.xyz)<h.w)return true;}return false;}
`;

// Fresh blast cavities glow and cool. A cavity's 5th number is the game time
// it was blasted; shaders get it as born - epoch + 1e6 (0: never hot), so
// single precision holds it, and saved cavities of earlier sessions are cold.
export const heat = { now: 0, epoch: null, u: { uHeatNow: { value: 0 } } };
export const heatOf = h => h[4] != null && h[4] !== 1 && heat.epoch !== null ? h[4] - heat.epoch + 1e6 : 0;
export const HEATGLSL = /* glsl */`
uniform float uHeatNow;
vec3 heatGlow(float born, vec3 p){
  if(born<.5) return vec3(0.);
  float age=uHeatNow-born; if(age<0.||age>70.) return vec3(0.);
  float k=pow(1.-age/70.,1.7);
  // A cooling crust: broad brighter and darker patches tens of metres
  // across with molten veins. Nothing fine: thin cracks broke up into
  // flickering dots on screen.
  vec3 q1=p*.018,q2=p*.045;
  float n1=sin(q1.x*1.3+sin(q1.z*.9)*2.1)*sin(q1.y*1.1+sin(q1.x*.8)*2.3)*sin(q1.z*1.5+sin(q1.y*.7)*1.9);
  float n2=sin(q2.x*1.1+sin(q2.y*.8)*1.7)*sin(q2.z*1.2+sin(q2.x*.9)*1.5);
  float crust=smoothstep(-.7,.7,n1+n2*.3);
  float c=smoothstep(.15,.0,abs(n1+n2*.15));
  vec3 hot=mix(vec3(.85,.1,.01),vec3(1.,.58,.2),k*k*(.55+.45*crust));
  return hot*((k*k*.22+k*.05)*(.35+.9*crust)+c*k*.8)*(1.+k*3.);
}`;
