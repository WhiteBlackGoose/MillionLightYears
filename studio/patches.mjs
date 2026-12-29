// The game's source, changed only while a picture is taken. Every patch must
// match exactly as often as stated, so a change in the game cannot silently
// switch one of them off.
//
// The main idea: uLens is how much nearer the lens brings things. All close-up
// detail (grass, relief, fine shadows) fades by distance / uLens, so what looks
// 25 m away is drawn as if it were 25 m away.
const S = 'globalThis.__studio';
const P = {
  'detail.js': [
    ['uDB: { value: null } };', 'uDB: { value: null }, uLens: { value: 1 } };']],
  'terrain.js': [
    ['uniform bool uEconomy;uniform vec3 uCamP', 'uniform float uLens;uniform bool uEconomy;uniform vec3 uCamP'],
    [/(smoothstep\(\d+\.,\d+\.),D\)/g, (m, a) => a === 'smoothstep(6000.,4200.' ? m : a + ',D/uLens)', 'many'],
    ['&&D<32.)', '&&D/uLens<32.)'], ['if(D<60.)', 'if(D/uLens<60.)'],
    ['far = this.matF && ', 'far = false && ']],
  'flora.js': [
    ['float dd=length(vWq),', 'float dd=length(vWq)/uLens,', 2],
    ['uniform float uHzK,uFq;', 'uniform float uHzK,uFq,uLens;'],
    // Undergrowth and loose stones reach further out from the place in the picture.
    ['const add = (geo, matO, o) => {', 'const add = (geo, matO, o) => { const dense = globalThis.__studio?.dense; if (this.photo && o.tree && !o.g && dense) o = { ...o, cell: o.cell * dense, rad: Math.round(o.rad / dense), max: Math.max(4000, o.max) }; if (this.photo && !o.g && !o.tree && !o.studio) { const k = matO.rock ? 1.5 : 2.2; o = { ...o, rad: Math.round(o.rad * k), max: Math.round((o.max || 500) * k * k) }; if (!matO.rock && o.near) o.near *= 3; if (!matO.rock && o.far) o.far *= 3; }'],
    ['    // boulders and landmarks on a coarse grid', `    if (this.photo) add(rock(s + 9, 11, 0), { color: RC.clone(), rock: 1, rough: .92, c2: G2, fq: .3 }, { studio: true, g: 0, cell: 8, rad: 0, p: -1, s: [1, 1], pow: 1, surface: true, seedK: 999, max: 4 });\n    // boulders and landmarks on a coarse grid`],
    ['continue; const H = t => hash01(i, j, s.seedK * 10 + t, seed + f); if (H(0) > s.p) continue;', `continue; const H = t => hash01(i, j, s.seedK * 10 + t, seed + f); if (H(0) > (s.tree && !s.g ? Math.min(1, s.p * (${S}?.trees || 1)) : s.p)) continue;`],
    ['if (s.reg) { const w = noise(', `if (s.reg && !(s.tree && ${S}?.trees)) { const w = noise(`], // woods everywhere, not only in groves
    ['this.clr.r) continue; const sc = s.s[0] + (s.s[1] - s.s[0]) * Math.pow(H(3), s.pow);', `this.clr.r) continue; const sc = (s.s[0] + (s.s[1] - s.s[0]) * Math.pow(H(3), s.pow)) * (${S}?.grow?.(up, s, s.s[0] + (s.s[1] - s.s[0]) * Math.pow(H(3), s.pow), h, H(8)) || 1);`],
    ['rad:Math.round(420/po.cell),max:1600', `rad:Math.round((${S}?.woods||420)/po.cell),max:${S}?.woods?9000:1600`],
    ['if (s.slope && s.slope < 1) { const e = 2.5 / R, h2 = T.hf(d[0] + e, d[1], d[2] + e, 3)', `if (s.slope && s.slope < 1 && !(s.tree && ${S}?.grow)) { const e = 2.5 / R, h2 = T.hf(d[0] + e, d[1], d[2] + e, 3)`],
    ['< .4) continue; if (s.wet && (', `< .4) continue; if (s.wet && !(s.tree && ${S}?.grow) && (`],
    ['pos.copy(up).multiplyScalar(R + h - sc * (s.sink || 0)); const dist', `pos.copy(up).multiplyScalar(R + h - sc * (s.sink || 0)); if (${S}?.clear?.(pos, sc, s)) continue; const dist`],
    ["      if(s.vent) {\n        const g=this.plumes.geometry;", `      if (s.studio) for (const m of ${S}?.rocks?.(this.base) || []) { s.keys.push('studio'); s.m.setMatrixAt(s.n++, m); s.surfaces.push(instanceSurface(s.m.geometry, m, m.getMaxScaleOnAxis())); }\n      if(s.vent) {\n        const g=this.plumes.geometry;`],
    ['this.grass?.update(cam,', 'this.grass?.update(eye,'],
    ['this.rest(eye,', 'this.rest(cam,']],
  'near-ground.js': [
    ['this.at.c.distanceTo(cam) > 26 + alt)) this.job = this.fill(body, cam.clone())', `this.at.c.distanceTo(${S}?.focus || cam) > 26 + alt)) this.job = this.fill(body, (${S}?.focus || cam).clone())`]],
  'grass.js': [
    [/capacity: (\d+)/g, (m, n) => 'capacity: ' + n * 12, 3],
    ['uniform float uTm,uPxR;', 'uniform float uTm,uPxR,uLens;'],
    ['smoothstep(.65*root.w,root.w,d)', 'smoothstep(.65*root.w,root.w,d/uLens)'],
    ['>(76+node.size)**2', '>(76*detailU.uLens.value+node.size)**2'],
    ['>(band.range+node.size)**2', '>(band.range*detailU.uLens.value+node.size)**2'],
    ['distance>band.range+sphere.radius', 'distance>band.range*detailU.uLens.value+sphere.radius'],
    ['if(normal.dot(node.dir)<.934)continue;', 'if(normal.dot(node.dir)<.85)continue;'], // up slopes of 32 degrees, not 21
    ['>.72+.75*vigor+patch*.2', '>1.+.5*vigor+patch*.2'],
    ['(jobs.length>24 ? 2.5 : .8)', '250']],
  'shadow.js': [
    ['[[85, 1536, 2], [420, 1280, 9]', '[[120, 4096, 2], [420, 4096, 9]'],
    ['c.cam.position.add(s);', `c.cam.position.add(s); if (i < 2 && ${S}?.focus) c.cam.position.add(${S}.focus.clone().sub(local).applyQuaternion(terrain.q));`]],
  'astronaut.js': [
    ['    if(swim.weight)swim.pose(hips,chest,head,limbs);', `    ${S}?.pose?.({hips,chest,head,limbs,group,upper,lower});\n    if(swim.weight)swim.pose(hips,chest,head,limbs);`]],
  'main.js': [
    // The ship drawn smaller about its feet: the same as standing further off (scene: "ship").
    ['ship.group.position.copy(shipRel);', `ship.group.position.copy(shipRel); { const k = ${S}?.o?.ship || 1; ship.group.scale.setScalar(SCALE * k); if (k !== 1 && nb?.terrain) { const u = upAt(nb, P.pos); ship.group.position.addScaledVector(u, nb.R + nb.terrain.height(u) + LEGS * k - P.pos.distanceTo(nb.pos)); } }`],
    // Entry heat as a soft cap on the nose streaming back, not a shell with a rim.
    ['float e=pow(f,3.)*smoothstep(3.,-6.,vP.z)*n;gl_FragColor=vec4(mix(vec3(1.,.25,.05),vec3(1.,.7,.4),e)*e*uI*1.8,1.);', 'float c=1.-f,z=-vP.z/7.,cap=pow(c,2.2)*smoothstep(.35,1.,z),wake=pow(c,3.)*smoothstep(-1.,.9,z)*(.75+.25*sin(atan(vP.x,vP.y)*17.+sin(vP.z*2.)*.6));gl_FragColor=vec4((vec3(1.,.42,.16)*wake*.34+mix(vec3(1.,.36,.12),vec3(1.,.86,.7),cap)*cap*1.5)*uI,1.);'],
    [`plasma.material.uniforms.uI.value += (heat - plasma`, `plasma.material.uniforms.uI.value += ((${S}?.heat ?? heat) - plasma`],
    ['best() { quality.sample = () => false; renderer.setPixelRatio(2); resize(); post.configure({ scale: 1, samples: 8,', 'best(ratio = 2, samples = 8) { quality.sample = () => false; renderer.setPixelRatio(ratio); resize(); post.configure({ scale: 1, samples,'],
    ['if (paused) { post.render(scene, cam); return; }', `if (paused || ${S}?.freeze) { post.render(scene, cam); return; }`],
    ['from: inside ? 14 : 0', 'from: photo?.from ?? (inside ? 14 : 0)'],
    ['if (import.meta.env.DEV) window.__g = {', `window.__land = async db => { toCockpit(); const b = nb, u = db.clone().applyQuaternion(b.spinQ); P.pos.copy(b.pos).addScaledVector(u, b.R + b.terrain.raw(u) + 600); P.w = 0; P.ref = b; await new Promise(r => setTimeout(r, 1200)); devLand(db.clone()); await new Promise(r => setTimeout(r, 600)); stepOut(); };\nif (import.meta.env.DEV) window.__g = { plasma, rover, mist,`]],
  // Ambient occlusion, which the game itself does not have: laid under the mist
  // in the same pass, from the same depth. A small radius for blades, stones and
  // boots, a large one for the shade under crowns.
  'fog.js': [
    ['transparent: true, depthTest: false', 'transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false'],
    ['varying vec3 vD;\n      void main(){', `varying vec3 vD;uniform mat3 uRot;uniform vec2 uTan;
      const float LK=\${Math.log2(FAR + 1).toPrecision(9)};
      float wAt(ivec2 c){return exp2(texelFetch(tD,c,0).r*LK)-1.;}
      vec3 at(ivec2 c,vec2 S){float w=wAt(c);return vec3(((vec2(c)+.5)/S*2.-1.)*uTan,-1.)*w;}
      float occl(){ivec2 c=ivec2(gl_FragCoord.xy),M=textureSize(tD,0);vec2 S=vec2(M);vec3 p=at(c,S);float w=-p.z;if(w>4000.)return 1.;
        vec3 l=at(c-ivec2(1,0),S),r=at(c+ivec2(1,0),S),d=at(c-ivec2(0,1),S),u=at(c+ivec2(0,1),S);
        vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(d.z-p.z)<abs(u.z-p.z)?p-d:u-p;vec3 n=normalize(cross(dx,dy));
        float ro=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.28318,ao=1.;
        for(int k=0;k<2;k++){float R=k==0?.9:5.,px=min(R/(w*uTan.y)*S.y*.5,S.y*.25),s=0.;if(px<2.)continue;
          for(int i=0;i<40;i++){float f=(float(i)+.5)/40.,a=float(i)*2.39996+ro;ivec2 q=clamp(c+ivec2(vec2(cos(a),sin(a))*sqrt(f)*px),ivec2(0),M-1);vec3 v=at(q,S)-p;float dd=dot(v,v);
            s+=max(0.,dot(v,n)-.02*R-w*2e-5)*max(0.,1.-dd/(R*R*2.))/(dd+.012*R*R);}
          ao*=clamp(1.-s*R*(k==0?.85:.75)/40.,.18,1.);}
        return ao;}
      void main(){`],
    ['gl_FragColor=vec4(uC,1.-exp(-od));', 'float T=exp(-od);gl_FragColor=vec4(uC*(1.-T),1.-T*occl());']],
};
export default {
  name: 'studio', enforce: 'pre',
  transform(code, id) {
    const m = id.split('?')[0].match(/\/src\/([\w-]+\.js)$/), L = m && P[m[1]]; if (!L) return;
    for (const [a, b, n = 1] of L) { const k = typeof a === 'string' ? code.split(a).length - 1 : [...code.matchAll(a)].length; if (n === 'many' ? !k : k !== n) throw Error(`studio: ${m[1]} no longer has (${k}×): ${a}`); code = typeof a === 'string' ? code.split(a).join(b) : code.replace(a, b); }
    return { code, map: null };
  },
};
