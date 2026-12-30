// What years in a barn do to a car, and taking it off again
import {trimS,trimR} from './cars.js';
import {rng,lerp,clamp} from './util.js';
// always the same for the same car, so it can be put back whenever something else tidied it up
const MUD=.60,grime=(m,a,b)=>m.root.traverse(o=>{if(o.material===a)o.material=b});
export function batter(m,k){const s=m.s,R=rng(5200+[...k].reduce((a,c)=>a+c.charCodeAt(0)*7,0));m.worn=null;m.restore(null);const side=R()<.5?1:-1,D=(x,y,z,nx,ny,nz,d)=>m.dent(clamp(x,-s.W,s.W),y*s.roof/1.35,clamp(z,s.zR,s.zF),nx,ny,nz,d,false);
  // one corner of the front and one of the back took a knock, the bonnet and the roof had things put on them, and both sides were scraped along
  D(side*.55*s.W,.60,s.zF,0,-.1,-1,.17);D(-side*.6*s.W,.55,s.zF,0,.1,-1,.09);D(side*.3*s.W,.50,s.zR,0,0,1,.10);D(-side*.1,.95,s.zF*.62,-.2,-1,.1,.13);D(side*.25,1.32,-.15,0,-1,0,.09);D(-side*.2,1.0,s.zR*.7,0,-1,0,.08);
  for(let i=0;i<8;i++){const q=i%2?side:-side,z=lerp(s.zR*.75,s.zF*.72,(i+R())/8);D(q*s.W,.45+R()*.35,z,-q,(R()-.5)*.3,(R()-.5)*.4,.07+R()*.09)}
  let n=0;const max=Math.max(2,Math.round(m.parts.length*.34));for(const p of m.parts.map(p=>[R(),p]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]))if(n<max&&!/glass|screen/i.test(p.name||'')){p.on=false;p.m.visible=false;n++}
  m.mud=MUD;m.bodyM.uniforms.uMud.value=MUD;trimR.uniforms.uGr.value=1;grime(m,trimS,trimR);m.bodyM.uniforms.uRust.value=1;m.worn=m.snap()}
export function tidy(m){grime(m,trimR,trimS);m.worn=null;m.restore(null);m.mud=0;m.bodyM.uniforms.uMud.value=0;m.bodyM.uniforms.uRust.value=0}
