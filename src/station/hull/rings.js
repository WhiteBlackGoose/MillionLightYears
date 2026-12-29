import * as T from 'three';
import { polar, VOLS, RING_A, RING_B } from '../plan.js';
import { V, both, tau, deg, W, P, S, D, K, O, G, C, I, R, M, TILE, METAL, LAMP, BLINK } from './yard.js';

// A removable panel over a service trough. Leave the actual hatch recessed,
// with two grab handles and the release lever on the lock side.
export function hatch(f,x,y,z) {
  f.plate(K,x,y,z,1.58,2.24,.15,.37);
  f.plate(P,x,y,z+.08,1.34,2.03,.15,.28,0,.06);
  f.box(O,x,y+.55,z+.17,1.06,.17,.052);
  f.box(D,x+.32,y-.13,z+.175,.23,.48,.077);
  f.box(G,x+.32,y-.08,z+.23,.08,.28,.09);
  for(const s of both) rail(f,x+.91*s,y,z-.11,.8);
}
function rail(f,x,y,z,h) {
  f.box(G,x,y,z+.19,.065,h,.056,METAL);
  for(const s of both) f.box(S,x,y+s*(h/2-.075),z+.1,.098,.08,.293);
}

function ring(b,g,count) {
  const {R:r,w,h,y}=g, big=g===RING_A, arc=tau/count, inner=r-w-.45, out=r+w+.45;
  // Continuous internal chord and return manifolds.
  for(const s of both) {
    for(let j=0;j<4;j++) {
      const rail=b.rad((j+.5)*tau/4,0,y+s*1.65);
      const gap=tau/4-arc-(big?.082:0);
      rail.turn(K,[[-.41,inner+.21],[.41,inner+.21],[.41,inner-.93],[-.41,inner-.93]],count*3/4,METAL,gap);
      rail.turn(s>0?C:S,[[-.155,inner-.87],[.155,inner-.87],[.155,inner-1.25],[-.155,inner-1.25]],count/2,METAL,gap-.003);
    }
  }
  for(let i=0;i<count;i++) {
    const a=arc*i, half=arc*.5, width=2*Math.sin(half)*r, index=i%(count/4);
    const f=b.rad(a,0,y), splice=index===0, blind=big?(i>25&&i<30):(i>12&&i<18);
    const skin=splice?O:i%7===1?P:W;
    // Faceted Whipple shield cassettes with a chamfered lip on both edges.
    for(const s of both) {
      const t=h+.32, H=t+(splice?.98:.72), q=s>0?f:f.at(V(),0,0,Math.PI);
      const gap=arc-.006;
      const link=splice&&i%(count/2)===0&&s===(big?1:-1);
      const spoke=splice&&(big||i%(count/2)!==0);
      if(link) continue;
      q.turn(skin,[[t,out+.81],[H,out-.34],[H,inner-.27],[t,inner-1.09]],3,TILE,gap);
      q.turn(splice?K:P,[[h-.58,out+.66],[t+.04,out+.88],[t+.04,out-.31],[h-.58,out-.34]],3,0,gap-.003);
      if(!spoke) q.turn(D,[[t-.71,inner+.26],[t,inner+.26],[t,inner-1.05],[t-.71,inner-.46]],2,METAL,gap);
      if(splice) {
        for(const x of both) {
          q.box(K,x*width*.36,H+.11,r,.72,.36,5.54);
          q.box(P,x*width*.36,H+.35,r,.54,.24,5.71);
          q.box(I,x*width*.36,H+.49,r+1.87,.31,.07,1.25,LAMP);
        }
      } else {
        const lid=q.at(V(0,H,r),0,-Math.PI/2);
        if((i+(s>0?0:3))%5===1) {
          lid.plate(D,0,0,.065,width*.7,2.84,.22,.33);
          lid.plate(K,0,0,.18,width*.62,2.51,.1,.22);
          for(let l=-3;l<=3;l++) lid.box(S,0,l*.31,.26,width*.54,.117,.15,METAL);
        } else {
          lid.plate(i%3?P:S,0,.56,.07,width*.68,2.31,.2,.26,0,.085);
          if(i%4===0) hatch(lid,.38,.45,.21);
          else {
            lid.box(D,0,1.28,.19,width*.51,.11,.08);
            for(const x of both) lid.box(S,x*width*.26,.39,.2,.12,1.16,.11);
          }
          lid.box(i%3?D:O,0,-1.47,.05,width*.7,.4,.19);
          lid.box(i%3?O:K,width*.23,-1.47,.16,.53,.27,.11);
        }
      }
    }
    const edge=big&&(index===0||index===count/4-1);
    const spine=f.rad(half,inner-(edge?.4:1.23));
    spine.box(D,0,0,0,.68,4.76,.71);
    for(const s of both) spine.box(S,0,1.94*s,0,.88,.53,1.04);
    spine.box(G,0,0,-.35,.24,3.37,.11);
    if(!splice) {
      const L=inner-(big&&(index===1||index===count/4-1)?.56:1.37);
      f.rod(S,polar(-half,L,-1.95),polar(half,L,1.95),.19);
      f.rod(P,polar(half,L,-1.95),polar(-half,L,1.95),.145);
    }
    if(blind) {
      f.plate(S,0,0,out+.02,width*.9,3.21,.46,.39);
      if(i%2) hatch(f,0,0,out+.27);
      else {
        f.plate(K,0,0,out+.28,4.22,2.5,.3,.2);
        for(let l=-4;l<=4;l++) f.box(C,l*.39,0,out+.47,.22,2.23,.19,METAL);
      }
    }
    if(splice) {
      for(const s of both) {
        const x=s*(big?2.54:2.22);
        f.plate(P,x,0,out+.05,.78,3.91,.73,.11);
        f.box(K,x,0,out+.45,.41,3.36,.18);
        f.box(i===0?I:(i>count/2?R:M),x,.22,out+.57,.17,2.42,.09,LAMP);
      }
      f.ball(W,0,-2.36,out+.88,.21,.21,8,BLINK);
    }
  }
}

function tunnels(b) {
  for(const v of VOLS) {
    if(v.kind!=='tunnel') continue;
    const link=v.id.startsWith('link'), arm=v.id.startsWith('arm'), gun=v.id.startsWith('gun');
    const f=b.at(v.a,new T.Matrix4().makeBasis(v.t,v.up,v.side));
    const a=link?3.5:arm?2.3:gun?2.35:3.18;
    const end=v.L-(link?2.57:arm?1.53:gun?1.97:1.9);
    const n=Math.floor(v.L/8.5), w=v.w+.45;
    // Cable trays and orange EVA handholds clear both side and roof glass.
    const start=arm?a+.25:a, l=end-start, mid=(end+start)/2;
    for(const s of both) {
      f.box(D,mid,-w+.18,s*(w-.29),l,.52,.76);
      f.box(s>0?C:S,mid,-w+.18,s*(w+.136),l-.13,.18,.24,METAL);
      f.box(D,mid,w-.26,s*(w-.31),l,.57,.79);
      f.box(W,mid,w-.22,s*(w+.1),l-.13,.27,.22);
      f.box(G,mid,w+.17,s*(w-.24),l,.083,.086,METAL);
    }
    f.box(K,mid,-w-.13,0,l,.48,2.32);
    for(let i=1;i<n;i++) {
      const x=v.L*i/n;
      if(x<a||x>end||(arm&&x>51))continue;
      for(const s of both) {
        f.box(S,x,0,s*w,.83,4.03,.49);
        f.box(i%3?D:O,x,0,s*(w+.27),.56,3.94,.34);
        f.box(W,x,0,s*(w+.46),.35,2.97,.14);
        f.box(I,x,.99,s*(w+.56),.22,.44,.082,LAMP);
        f.box(P,x,s*w,0,1.04,.58,4.06);
        f.box(K,x,s*(w+.29),0,.62,.22,3.77);
      }
      for(const d of both) for(const s of both)
        f.box(S,x+d*2.35,w+.08,s*(w-.24),.108,.33,.13);
    }
    if(!gun) {
      // A Warren truss below the air tube. Twin longerons run out to the
      // rotor shoulder or the inner rim, with feed lines between the webs.
      const last=arm?51.92:end, bays=Math.ceil((last-a)/4.3), d=(last-a)/bays;
      for(const s of both) {
        const depth=arm?4.8:link?3.3:3.71;
        f.box(P,(last+a)/2,-depth,s*1.18,last-a,.33,.41);
        f.box(s>0?O:C,(last+a)/2,-depth-.18,s*1.18,last-a-.17,.143,.21);
        for(let i=0;i<bays;i++) {
          const x=a+d*i, tip=V(x+d/2,-depth,s*1.18);
          for(const j of [0,1]) f.rod(S,V(x+j*d,-w-.12,s*.98),tip,.122,.122,5);
          f.box(D,x+d/2,-depth,s*1.18,.37,.58,.61);
          if(s===1) f.box(S,x+d/2,-depth,0,.24,.25,2.42);
        }
      }
    }
  }
}

export function habitats(b) {
  ring(b,RING_A,40);
  ring(b,RING_B,24);
  tunnels(b);
  // Prestressed stays fan out between the compression rings and the keel.
  for(let i=0;i<8;i++) {
    const a=(i+.5)*tau/8;
    for(const [r,y,R,Y] of [[43,15.92,7.88,43],[43,9.28,13.43,-8],[23.6,69.3,8.15,50.9],[23.6,75.78,7.3,95.26]]) {
      const A=polar(a,r,y),B=polar(a,R,Y);
      b.rod(S,A.clone().lerp(B,.04),B.clone().lerp(A,.04),.094,.094,6);
      for(const s of [0,1]) {
        const p=s?B:A,q=s?A:B;
        b.rod(D,p,p.clone().lerp(q,.14),.39,.18);
        b.rod(G,p.clone().lerp(q,.08),p.clone().lerp(q,.108),.33);
      }
    }
  }
}
