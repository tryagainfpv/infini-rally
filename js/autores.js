// Picks how many pixels the 3D picture gets, from how long frames take. A slow frame does not say who is slow: a screen or a browser held at
// 30 frames a second looks just like a graphics card that is out of breath. So before anything is taken away there is one short look at half
// size. If that is no faster, the pixels were not the problem, and the picture stays whole.
const N=90,LOOK=45,SKIP=8;
export class AutoRes{
  constructor(){this.reset()}
  reset(){this.L=[];this.st='';this.fast=0;this.capped=0;this.slow0=0;this.fail=9;this.hold=0;this.back=6;this.at=[1,0]}
  // one frame of ms, at the given size and quality. Answers what to change, or null
  frame(ms,s,q){const L=this.L;L.push(ms);if(this.st==='look'?L.length<LOOK+SKIP:L.length<N)return null;
    const a=(this.st==='look'?L.slice(SKIP):L).sort((x,y)=>x-y),m=a[a.length>>1],w=a.reduce((x,y)=>x+y,0)/a.length;this.L=[];if(this.hold>0)this.hold--;
    if(this.st==='look'){this.st='';[s,q]=this.at;if(m>this.slow0*.9){this.capped=m;return{s,q}}this.fast=m;this.hold=this.back;return{s:Math.max(.5,s*.86),q}}
    // the middle frame and the average must both be slow, so a few long frames while something loads count for nothing
    if(m>19&&w>24&&m>this.capped*1.25){
      if(!this.fast){this.st='look';this.at=[s,q];this.slow0=m;this.capped=0;return{s:.5,q}}
      if(s>.5){this.fail=s;this.hold=this.back;this.back=Math.min(80,this.back*2);return{s:Math.max(.5,s*.86),q}}
      if(m>30&&q>0)return{s,q:q-1,low:true};return null}
    // room to spare: one step up, but a size that was too much is left alone for a while, longer each time
    if(s<1&&!this.hold&&(w<17.2||this.fast&&w<this.fast*1.06)){const u=Math.min(1,s*1.06);if(u>=this.fail*.985){this.fail=9}this.hold=1;return{s:u,q}}
    return null}
}
