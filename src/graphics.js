// Fixed steps avoid continually reallocating large WebGL render targets.
// Keep full shading until the frame time budget is consistently exceeded.
const levels = [
  {scale:1, samples:4, economy:false},
  {scale:.88, samples:2, economy:false},
  {scale:.8, samples:0, economy:true},
  {scale:.68, samples:0, economy:true},
  {scale:.56, samples:0, economy:true}
];

export class Quality {
  constructor(mode='Auto') {
    this.select(mode);
  }
  select(mode) {
    this.mode=['Auto','Performance','Quality'].includes(mode) ? mode : 'Auto';
    this.level=this.mode==='Quality'?0:this.mode==='Performance'?3:1;
    this.elapsed=this.frames=this.good=0;
  }
  sample(ms) {
    if(this.mode!=='Auto' || ms<=0 || ms>1000) return false;
    this.elapsed+=ms;
    this.frames++;
    if(this.elapsed<1000 || this.frames<4) return false;
    const cost=this.elapsed/this.frames;
    this.elapsed=this.frames=0;
    const before=this.level;
    if(cost>23) {
      this.good=0;
      this.level=Math.min(levels.length-1,this.level+(cost>48?2:1));
    } else if(cost<18) {
      if(++this.good>=6) { this.level=Math.max(0,this.level-1); this.good=0; }
    } else this.good=0;
    return before!==this.level;
  }
  get settings() { return levels[this.level]; }
}
