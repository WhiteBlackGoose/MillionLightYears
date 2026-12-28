import * as THREE from 'three';
import {suits,helmets,outfit} from './outfits.js';

// The preview borrows the actual articulated player while simulation is paused.
export function fittingRoom(actor,post,finish){
  const root=document.querySelector('#wardrobe');
  const find=s=>root.querySelector(s);
  const stage=new THREE.Scene(),camera=new THREE.PerspectiveCamera(29,1,.05,30);
  const model=actor.group;
  const preview=find('.fitting-view');
  const entries=[];
  let choice,original,parent,rotation,zoom=0,detail=false,start;
  stage.background=new THREE.Color(0x101725);
  stage.add(new THREE.HemisphereLight(0xfffaff,0x897462,1.35));
  for(const [color,power,x,y,z] of [[0xffecdb,3,4,5,3],[0xa8dfff,4,-4,4,-2],[0xe2ecff,1,-4,1,4]]){
    const l=new THREE.DirectionalLight(color,power);
    l.position.set(x,y,z);
    stage.add(l);
  }
  const stand=new THREE.Group();
  stage.add(stand);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.76,.8,.14,96),
    new THREE.MeshStandardMaterial({color:0x233141,metalness:.65,roughness:.43}));
  base.position.y=-.078;
  stand.add(base);
  for(const [r,w,color] of [[.72,.006,0x96edff],[.66,.002,0x6ab8cc],[.34,.002,0x587383]]){
    const rim=new THREE.Mesh(new THREE.RingGeometry(r-w,r+w,100),new THREE.MeshBasicMaterial({color}));
    rim.rotation.x=-Math.PI/2;
    rim.position.y=-.006;
    stand.add(rim);
  }
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(14,8),new THREE.ShaderMaterial({
    vertexShader:'varying vec2 v;void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;void main(){
      vec2 p=(v-.5)*vec2(14.,8.);
      float l=length(p*vec2(1.,.75));
      vec3 c=vec3(.004,.008,.016)+vec3(.046,.089,.129)*exp(-l*l*.6);
      c+=vec3(.01,.026,.037)*(1.-smoothstep(.0,.004,abs(length(p)-1.52)));
      gl_FragColor=vec4(c,1.);
    }`
  }));
  shade.position.set(0,.98,-2);
  stage.add(shade);
  function refresh(){
    model.visible=true;
    actor.equip(choice);
    const {suit,helmet}=outfit(choice);
    find('#suit-name').textContent=suit.name;
    find('#helmet-name').textContent=helmet.name;
    for(const {button,type,id} of entries)
      button.setAttribute('aria-pressed',String(choice[type]===id));
    find('#inspect').textContent=detail?'Full suit':'Inspect helmet';
  }
  for(const [type,items] of [['suit',suits],['helmet',helmets]]){
    for(const {id,name} of items){
      const button=document.createElement('button');
      button.type='button';
      button.innerHTML=`<img alt="" src="./wardrobe/${id}.webp"><span>${name}</span>`;
      button.onclick=()=>{
        choice[type]=id;
        detail=type==='helmet';
        refresh();
      };
      entries.push({type,button,id});
      find('#'+type+'-choices').append(button);
    }
  }
  function close(apply){
    if(root.hidden)return;
    const equipped=apply?choice:original;
    actor.equip(equipped);
    model.rotation.set(0,0,0);
    parent.add(model);
    root.hidden=true;
    start=null;
    finish(apply?equipped:null);
  }
  find('#apply-outfit').onclick=()=>close(true);
  find('#cancel-outfit').onclick=()=>close(false);
  find('#inspect').onclick=()=>{detail=!detail;refresh();};
  find('#turn-model').onclick=()=>{rotation+=Math.PI;};
  preview.onpointerdown=e=>{
    if(e.target.closest('button'))return;
    start={x:e.clientX,angle:rotation};
    preview.setPointerCapture(e.pointerId);
  };
  preview.onpointermove=e=>{if(start)rotation=start.angle+(e.clientX-start.x)*.012;};
  preview.onlostpointercapture=()=>{start=null;};
  for(const event of ['mousedown','mouseup','mousemove','wheel','dblclick'])
    root.addEventListener(event,e=>e.stopPropagation());
  return {
    get active(){return !root.hidden;},
    open(data){
      const {suit,helmet}=outfit(data);
      original={suit:suit.id,helmet:helmet.id};
      choice={...original};
      parent=model.parent;
      stage.add(model);
      model.position.set(0,0,0);
      model.quaternion.identity();
      rotation=Math.PI+.34;
      zoom=0;
      detail=false;
      root.hidden=false;
      actor.animate(1,0,false);
      refresh();
      find('#apply-outfit').focus({preventScroll:true});
    },
    key(e){
      if(e.code==='Escape'){e.preventDefault();close(false);}
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
        rotation+=e.code==='ArrowLeft'?-.18:.18;
        e.preventDefault();
      }
    },
    render(dt){
      zoom=THREE.MathUtils.damp(zoom,detail?1:0,12,dt);
      const rect=preview.getBoundingClientRect();
      const w=innerWidth,h=innerHeight;
      const scale=Math.min(rect.height*.81,rect.width*1.52);
      const distance=(4.5-3.32*zoom)*h/Math.max(1,scale);
      const focus=.91+zoom*.725;
      camera.setViewOffset(w,h,w/2-rect.x-rect.width/2,h/2-rect.y-rect.height/2,w,h);
      camera.position.set(0,focus+distance*.083,distance);
      camera.lookAt(0,focus,0);
      model.rotation.y=rotation;
      actor.animate(dt,0,false);
      post.render(stage,camera);
    }
  };
}
