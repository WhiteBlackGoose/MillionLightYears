// The sky around the fight, painted once into a cube: stars, clouds of gas, a ringed giant and the sun.
export const SPACE_GLSL = /* glsl */`
varying vec3 vD;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec3(3.1,1.7,5.3);a*=.5;}return s;}
void main(){vec3 d=normalize(vD);vec3 c=vec3(.0022,.003,.006);
 vec3 q=d*2.2;float w=fb(q+2.*fb(q*1.3+4.));float g=smoothstep(.42,.86,w),band=exp(-pow(dot(d,normalize(vec3(.2,.9,.35)))*2.4,2.));
 c+=mix(vec3(.02,.05,.13),vec3(.22,.05,.09),smoothstep(.35,.7,fb(d*3.+9.)))*g*(.35+1.1*band);c+=vec3(.3,.16,.07)*pow(g,4.)*band*.7;
 for(int k=0;k<3;k++){float s=70.+float(k)*85.;vec3 p=d*s,i=floor(p);float r=h(i+float(k)*7.);if(r>.972){vec3 o=vec3(h(i+1.3),h(i+2.7),h(i+4.1))*.6+.2;float l=length(p-i-o);c+=mix(vec3(1.,.75,.55),vec3(.6,.78,1.),h(i+9.))*smoothstep(.16,.0,l)*(pow(h(i+5.),7.)*5.+.25);}}
 vec3 S=normalize(vec3(-120.,90.,40.));float m=max(0.,dot(d,S));c+=vec3(1.,.86,.66)*(smoothstep(.9996,.99985,m)*60.+pow(m,900.)*2.2+pow(m,60.)*.16);
 // A giant with a ring, off to one side and below.
 vec3 P=vec3(150.,-64.,20.);float R=74.;float b=dot(d,P),e=b*b-dot(P,P)+R*R;vec3 N=normalize(vec3(.28,.9,.33));float t=e>0.?b-sqrt(e):1e9;
 if(e>0.&&b>0.){vec3 s=normalize(d*t-P);float y=dot(s,N),z=fb(vec3(y*13.+.7*fb(s*4.),y*3.,1.));vec3 a=mix(vec3(.42,.2,.11),vec3(.86,.66,.44),z);a=mix(a,vec3(.25,.33,.42),smoothstep(.55,.95,abs(y)));float L=smoothstep(-.12,.5,dot(s,S));c=a*L*.75+vec3(.25,.4,.8)*pow(1.-max(0.,dot(s,-d)),4.)*L*.6;}
 float k=dot(P,N)/dot(d,N);if(k>0.&&k<t){vec3 u=d*k-P;float r=length(u)/R;if(r>1.25&&r<2.2){float a=smoothstep(1.25,1.32,r)*smoothstep(2.2,2.1,r)*(.35+.65*n(vec3(r*46.,0.,0.)))*(1.-.85*smoothstep(.018,.0,abs(r-1.82)));float sh=dot(u,S)<0.&&length(u-S*dot(u,S))<R?.06:1.;c=mix(c,vec3(.6,.5,.4)*sh*.62,a*.8);}}
 gl_FragColor=vec4(c,1.);}`;
