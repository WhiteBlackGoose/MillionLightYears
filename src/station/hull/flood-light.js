// The grid of light around the ship and how the hull's shader reads it.
import { Matrix4 } from 'three';

export const NX=50, NY=150, NZ=50, CELL=2, X0=-50, Y0=-114, Z0=-50;
export const flood = {
  uFlood:{value:null}, uFloodOn:{value:1}, uToShip:{value:new Matrix4()}
};
export const FLOOD = /* glsl */`
uniform highp sampler3D uFlood;uniform float uFloodOn;uniform mat4 uToShip;
vec3 floods(vec3 world,vec3 n){
  vec3 p=((uToShip*vec4(world,1.)).xyz-vec3(${X0}.,${Y0}.,${Z0}.))/vec3(${NX*CELL}.,${NY*CELL}.,${NZ*CELL}.);
  if(any(lessThan(p,vec3(0.)))||any(greaterThan(p,vec3(1.))))return vec3(0.);
  vec4 l=texture(uFlood,p)*2.-1.;l*=abs(l)*8.; // kept as signed roots: fine steps in the dark
  return vec3(1.,.93,.82)*uFloodOn*(max(0.,dot(l.xyz,mat3(uToShip)*n))+.24*l.w);
}`;
