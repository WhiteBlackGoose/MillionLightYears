// Where the ship's own guns may point: for each turret a map of directions
// about its trunnion (yaw all round, pitch), worked out from the hull's own
// triangles by studio/gun-mask.mjs. Run that again when the hull changes; the
// test checks the guns against the hull. 0 free, 1 a shot would strike the ship, 2 the barrels would.
export const NYAW=120, STEP=Math.PI/60, LOW=-.42, NPITCH=38;
export const lookup=(m,yaw,pitch)=>{
  const i=((Math.round(yaw/STEP)%NYAW)+NYAW)%NYAW, j=Math.max(0,Math.min(NPITCH-1,Math.round((pitch-LOW)/STEP)));
  return m[i+NYAW*j];
};
const around=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
// Can the barrels swing straight from one direction to the other?
export const straight=(m,y0,p0,y1,p1)=>{
  const dy=around(y0,y1),dp=p1-p0,n=Math.ceil(Math.max(Math.abs(dy),Math.abs(dp))/(STEP*.4));
  for(let k=1;k<=n;k++) if(lookup(m,y0+dy*k/n,p0+dp*k/n)===2) return false;
  return true;
};
// Something stands between: where to swing first on the shortest way round it.
export function wayRound(m,y0,p0,y1,p1) {
  const cell=(y,p)=>((Math.round(y/STEP)%NYAW)+NYAW)%NYAW+NYAW*Math.max(0,Math.min(NPITCH-1,Math.round((p-LOW)/STEP)));
  const from=cell(y0,p0),to=cell(y1,p1),back=new Int16Array(m.length).fill(-1),go=[to]; back[to]=to;
  for(let q=0;q<go.length&&back[from]<0;q++) { const k=go[q],i=k%NYAW,j=(k-i)/NYAW;
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) { const J=j+b,K=(i+a+NYAW)%NYAW+NYAW*J; if(J>=0&&J<NPITCH&&back[K]<0&&m[K]<2) { back[K]=k; go.push(K); } } }
  if(back[from]<0) return null;
  let best=null; for(let k=back[from],n=0;n<200;n++) { const i=k%NYAW,y=i*STEP,p=LOW+(k-i)/NYAW*STEP; if(n&&!straight(m,y0,p0,y,p)) break; best=[y,p]; if(k===to) break; k=back[k]; }
  return best;
}
const SIGN='.-#';
export const pack=m=>{ let s='',i=0; while(i<m.length) { let k=i; while(k<m.length&&m[k]===m[i]) k++; s+=SIGN[m[i]]+(k-i>1?(k-i).toString(36):''); i=k; } return s; };
export const unpack=s=>{ const m=new Uint8Array(NYAW*NPITCH); let i=0; for(const [,c,n] of s.matchAll(/([.#-])([0-9a-z]*)/g)) { const k=n?parseInt(n,36):1; m.fill(SIGN.indexOf(c),i,i+k); i+=k; } return m; };
export const PACKED=[
  '#g.o-4#x-4.o#r.s-6#t-6.s#b.2#9.t-7#r-7.t#9.15-a#l-a.27-b#j-b.27-b#j-b.28-b#h-b.2a-7.-2#h-2.-7.2j-4#d-4.2r-9#3-9.2r-l.2r-l.2g-6.4-6#3-d.2f-9.2-4#7-c.2d-a.-4#9-c.2c-e#a-e.28-g#a-l.20-h#b-l.1y-j#a-m.1x-j#9-n.1w-l#8-o.1v-n#4-q.1u-1i.1u-1i.1u-j#l-e.1u-h#p-c.1v-f#r-b.1x-d#r-c.1y-a#t-b.1x-c#r-c.5-.1r-d#p-o.1m-f#l-t.1k-k#9-11.1i-1v.1h-1v.1k-1p.1q-1p.23-19.h',
  '.15#13.29#13.29-#11-.29-2#z-2.29-4#v-4.29-6#r-6.29-9#l-9.2a-7#n-7.2d-5#n-5.2h-2#p-2.2i-2#r-2.2h-#t-.2g-2#t-2.2e-2#v-2.2c-2#x-2.29-3#z-3.24-5#11-5.1x-8#13-8.1d-5.8-a#d-#c-2#d-a.19-6.5-c#e-3#9-3#e-c.16-7.2-d#e-h#e-d.15-k#f-h#f-f.12-j#f-j#f-h.y-j#f-l#f-j.q-o#e-n#e-o.a-z#d-p#d-1y#b-r#b-20#8-v#8-6i.-3a.-oi',
  '#g.o-4#x-4.o#r.s-6#t-6.s#b.2#9.t-7#r-7.t#9.15-a#l-a.27-b#j-b.27-b#j-b.28-b#h-b.2a-7.-2#h-2.-7.2j-4#d-4.2r-9#3-9.2r-l.2r-l.2g-6.4-6#3-d.2f-9.2-4#7-c.2d-a.-4#9-c.2c-e#a-e.28-g#b-k.20-h#b-l.1y-j#a-m.1x-j#9-n.1w-l#8-o.1v-n#4-q.1u-1i.1u-1i.1u-j#l-e.1u-h#p-b.1w-f#r-a.1y-d#r-b.1z-a#t-a.1y-c#r-c.1x-d#p-d.1x-f#l-f.1y-k#9-k.1z-1d.1z-1d.22-17.28-11.2r-5.1l',
  '.15#13.29#13.29-#11-.29-2#z-2.29-4#v-4.29-6#r-6.29-9#l-9.2a-7#n-7.2d-4#p-4.2h-2#p-2.2i-2#r-2.2h-#t-.2g-2#t-2.2e-2#v-2.2c-2#x-2.29-3#z-3.24-5#11-5.1x-8#13-8.1d-5.8-a#15-a.19-6.5-c#17-c.16-7.2-d#19-d.15-k#1b-f.12-j#1d-h.y-j#z-#f-j.q-o#x-4#e-o.a-z#x-5#d-1y#b-#k-6#b-20#8-3#k-8#8-2e#g-3o.-3a.-oi'];
export const MASKS=PACKED.map(unpack);
