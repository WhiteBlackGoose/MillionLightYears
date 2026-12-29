// Floodlights on short booms all over the hull. What their light reaches is
// worked out once, into a grid of two-metre cells over the ship: the shader
// needs one look-up for all of them, shadows included.
import * as T from 'three';
import { V, Yard, K, S, LAMP } from './yard.js';
import { flood, NX, NY, NZ, CELL, X0, Y0, Z0 } from './flood-light.js';

const REACH=30, BOOM=3.4;
// Where the booms stand: seen from all round, on every eleventh metre of length.
function rays() {
  const list=[];
  for(let j=0;j<23;j++) for(let i=0;i<6;i++) list.push({y:-92+j*10.6,a:(i+(j%2)*.5)*Math.PI/3,r:0,n:V()});
  return list;
}

// The outermost surface each ray meets, from the triangles themselves.
function land(list,parts) {
  const rows=new Map();
  for(const l of list) { l.c=Math.cos(l.a); l.s=Math.sin(l.a); const k=Math.round((l.y+92)/10.6); if(!rows.has(k)) rows.set(k,[]); rows.get(k).push(l); }
  for(const {geometry:g} of parts) {
    const p=g.attributes.position.data.array, ix=g.index?.array, n=ix?g.userData.fine??ix.length:p.length/12;
    for(let i=0;i<n;i+=3) {
      const a=(ix?ix[i]:i)*12,b=(ix?ix[i+1]:i+1)*12,c=(ix?ix[i+2]:i+2)*12;
      const lo=Math.min(p[a+1],p[b+1],p[c+1]), hi=Math.max(p[a+1],p[b+1],p[c+1]);
      const k=Math.ceil((lo+92)/10.6), row=k*10.6-92<=hi&&rows.get(k);
      if(!row||p[a+11]>2) continue;
      for(const l of row) {
        // In the ray's own plane: u across it, v along the ship.
        const ua=p[a+2]*l.c-p[a]*l.s, ub=p[b+2]*l.c-p[b]*l.s, uc=p[c+2]*l.c-p[c]*l.s;
        if((ua>0&&ub>0&&uc>0)||(ua<0&&ub<0&&uc<0)) continue;
        const va=p[a+1]-l.y, vb=p[b+1]-l.y, vc=p[c+1]-l.y;
        const wa=ub*vc-uc*vb, wb=uc*va-ua*vc, wc=ua*vb-ub*va, w=wa+wb+wc;
        if(Math.abs(w)<1e-7||wa*w<0||wb*w<0||wc*w<0) continue;
        const r=(wa*(p[a]*l.c+p[a+2]*l.s)+wb*(p[b]*l.c+p[b+2]*l.s)+wc*(p[c]*l.c+p[c+2]*l.s))/w;
        if(r>l.r&&r<44) { l.r=r; l.n.set(p[a+3],p[a+4],p[a+5]); }
      }
    }
  }
  // Thin struts and edges seen from the side carry no boom.
  return list.filter(l=>l.r>3&&l.n.x*l.c+l.n.z*l.s>.55);
}

export function floodlights(plan,mat) {
  const parts=plan.children.filter(m=>m.isInstancedMesh&&m.count===1&&m.geometry.attributes.position.data?.stride===12);
  const spots=land(rays(),parts);
  const solid=new Uint8Array(NX*NY*NZ), at=(x,y,z)=>x<0||y<0||z<0||x>=NX||y>=NY||z>=NZ?-1:x+NX*(y+NY*z);
  for(const {geometry:g} of parts) {
    const p=g.attributes.position.data.array;
    for(let i=0;i<p.length;i+=12) { const k=at(Math.floor((p[i]-X0)/CELL),Math.floor((p[i+1]-Y0)/CELL),Math.floor((p[i+2]-Z0)/CELL)); if(k>=0) solid[k]=1; }
  }
  const sum=new Float32Array(NX*NY*NZ*4), b=new Yard();
  for(const l of spots) {
    const out=V(l.c,0,l.s), lamp=V(l.c*(l.r+BOOM),l.y,l.s*(l.r+BOOM));
    const f=b.axis(out.clone().multiplyScalar(l.r).setY(l.y),out);
    f.cyl(K,.1,.3,.3,.24,10); f.cyl(S,BOOM/2,BOOM,.055,.055,8);
    f.box(K,0,BOOM+.1,0,.95,.3,.62); f.box(0xfff0d8,0,BOOM-.09,0,.8,.09,.48,LAMP);
    const cx=(lamp.x-X0)/CELL-.5, cy=(lamp.y-Y0)/CELL-.5, cz=(lamp.z-Z0)/CELL-.5, R=REACH/CELL;
    for(let z=Math.max(0,Math.ceil(cz-R));z<=Math.min(NZ-1,cz+R);z++) for(let y=Math.max(0,Math.ceil(cy-R));y<=Math.min(NY-1,cy+R);y++) for(let x=Math.max(0,Math.ceil(cx-R));x<=Math.min(NX-1,cx+R);x++) {
      const dx=cx-x, dy=cy-y, dz=cz-z, d=Math.hypot(dx,dy,dz)*CELL;
      if(d>=REACH) continue;
      // Nothing outward past the lamp's own housing.
      const q=Math.max(d,.5), down=(dx*l.c+dz*l.s)*CELL/q; if(down<-.12) continue;
      let light=5.6/(1+d*d*.06)*(1-(d/REACH)**2)*Math.min(1,(down+.12)*2.4);
      for(let t=3;t<d-3.5&&light>.004;t+=CELL) { const k=t/d; if(solid[at(Math.round(cx-dx*k),Math.round(cy-dy*k),Math.round(cz-dz*k))]) light*=.45; }
      const k=(x+NX*(y+NY*z))*4, s=light*CELL/q;
      sum[k]+=dx*s; sum[k+1]+=dy*s; sum[k+2]+=dz*s; sum[k+3]+=light;
    }
  }
  const grid=new Uint8Array(sum.length);
  for(let i=0;i<sum.length;i++) grid[i]=127.5+127.5*Math.sign(sum[i])*Math.sqrt(Math.min(1,Math.abs(sum[i])/8))+.5;
  const t=new T.Data3DTexture(grid,NX,NY,NZ);
  t.format=T.RGBAFormat; t.minFilter=t.magFilter=T.LinearFilter; t.needsUpdate=true;
  flood.uFlood.value=t;
  b.mesh(plan,mat,'Floodlights');
  // From the drawn world back to the ship's own metres, whenever the ship moves.
  const move=plan.updateMatrixWorld;
  plan.updateMatrixWorld=function(force) { move.call(this,force); flood.uToShip.value.copy(this.matrixWorld).invert(); };
  return spots.length;
}
