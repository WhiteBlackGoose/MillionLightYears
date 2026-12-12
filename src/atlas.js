import {makeHeight,noise} from './height.js';
import {buildSystem} from './system.js';
import {starName,starClass} from './stars.js';

// The preview uses the same continental field and palette as the surface.
function globe(canvas,b) {
  const size=64,ctx=canvas.getContext('2d'),image=ctx.createImageData(size,size);
  const height=b.P && makeHeight(b.P);
  for(let i=0;i<size*size;i++){
    const x=(i%size-31.5)/32,y=(31.5-Math.floor(i/size))/32,z=Math.sqrt(1-x*x-y*y);
    if(!z) continue;
    const h=height?height(x,y,z,b.R/100):0;
    const sea=b.P?.sea && h<0;
    const color=sea?(b.lava?[1,.19,.015]:b.water?.toArray()):b.pal?.[h>b.hs*.24?3:h>0?1:0]?.toArray();
    const grain=noise(x*11,y*11,z*11,b.P?.seed||0);
    const albedo=color||[.78,.53,.32];
    const bands=height?1+.35*grain:.8+.22*Math.sin(52*y+grain*2);
    const light=.04+Math.max(0,.66*z+.47*y-.6*x)*bands;
    for(let k=0;k<3;k++) image.data[4*i+k]=255*Math.sqrt(Math.max(0,albedo[k]*light+.16*(1-z)**4));
    image.data[4*i+3]=255;
  }
  ctx.putImageData(image,0,0);
}

function features(b) {
  if(!b.P) return 'Cloud bands · no solid surface';
  return [b.lava?'Volcanoes & lava':b.frozen?'Frozen terrain':b.P.sea?(b.P.province?'Islands & diving':'Seas & diving'):null,
    b.plants?'Flora':null,b.crystals?'Crystals':null,b.weather?.includes('acid')?'Acid rain':null,
    b.P.vents&&!b.lava?'Geysers':null,b.P.province?'Caverns':null,b.P.canyon?'Canyons':null,b.P.dune?'Dunes':null,
    b.P.crater?'Craters':null,b.P.terrace?'Terraces':null].filter(Boolean).join(' · ')||'Rock spires & ravines';
}

export function openAtlas(near,anchor,fly) {
  const panel=document.querySelector('#atlas');
  panel.replaceChildren();
  const ids=new Set();
  for(const [star,ly] of near) {
    if(ids.has(star.id) || ids.size>=10) continue;
    const system=buildSystem(star);
    const planets=system.bodies.filter(b=>!b.moon&&!b.swarm&&['gas','rock'].includes(b.kind));
    if(!planets.length) continue;
    ids.add(star.id);
    const item=document.createElement('details');
    item.innerHTML=`<summary><em>${star.id===anchor.id?'Here':ly.toFixed(2)+' ly'}</em>${starName(star)}<small>${starClass(star)} · ${planets.length} planets</small></summary>`;
    item.ontoggle=()=>{
      if(!item.open) return;
      for(const other of panel.children) if(other!==item) other.open=false;
      if(item.childElementCount>1) return;
      for(const b of planets) {
        const row=document.createElement('div');
        row.innerHTML=`<canvas width="64" height="64"></canvas><div><b>${b.name}</b><small>${b.label}${b.grav?' · '+b.grav+' g':''}</small>${features(b)}</div><button>Fly there</button>`;
        globe(row.querySelector('canvas'),b);
        row.querySelector('button').onclick=()=>fly({star,here:star.id===anchor.id,body:b.name,name:b.name,label:b.label});
        item.append(row);
      }
    };
    panel.append(item);
  }
  if(panel.firstChild) panel.firstChild.open=true;
  else panel.textContent='No planetary systems in range';
}
