// A place picked on the map, and the way there: a blue line on both maps, the next turn on screen, and a marker over the spot.
// It is for finding your way in free driving. It has nothing to do with the checkpoints of a stage, and it keeps quiet during a race
import {W,nearestRoad,navRoute,groundHeight} from './world.js';
const H=Math.hypot,$=q=>document.getElementById(q),BLUE='#2369c4';
export const far=(d,mph)=>mph?(d<305?Math.max(1,Math.round(d*3.281/50))*50+' ft':(d/1609.3).toFixed(d<16093?1:0)+' mi'):d<950?Math.max(1,Math.round(d/10))*10+' m':(d/1000).toFixed(1)+' km';
const ICON=t=>{const a=Math.min(Math.abs(t),165)*Math.PI/180,s=t>0?-1:1,x=32+s*Math.sin(a)*19,y=32-Math.cos(a)*19,ux=s*Math.sin(a),uy=-Math.cos(a),q=(k,w)=>`${(x+ux*k-uy*w).toFixed(1)} ${(y+uy*k+ux*w).toFixed(1)}`;
  return`<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 60V32L${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="#15181a" stroke-width="8" stroke-linejoin="round"/><path d="M${q(12,0)}L${q(-3,11)}L${q(-3,-11)}Z" fill="${BLUE}"/></svg>`};
const word=t=>{const a=Math.abs(t),s=t>0?'left':'right';return a>150?'Turn round':a<50?'Bear '+s:a>112?'Sharp '+s:'Turn '+s};
// the pieces of a long line that can show on the little map, which reaches 392 m from the car at the most
export function nearLine(c,P,i,x,z,R=430){let on=false;for(let n=P.length-1;i<n;i++){const a=P[i],b=P[i+1];if(a[0]<x-R&&b[0]<x-R||a[0]>x+R&&b[0]>x+R||a[1]<z-R&&b[1]<z-R||a[1]>z+R&&b[1]>z+R){on=false;continue}if(!on){on=true;c.moveTo(-a[0],-a[1])}c.lineTo(-b[0],-b[1])}}
export class Waypoint{
  constructor(A){this.A=A;this.at=null;this.r=null;this.key='';this.t=0;this.wait=0}
  // on a road when the pick is near one, otherwise exactly where it was picked. Never out in the water
  put(x,z,snap=0){const n=nearestRoad(x,z);if(n.d<Math.max(8,snap)||groundHeight(x,z)<.5){x=n.x;z=n.z}this.at=[x,z];this.plan();return this.at}
  off(){this.at=this.r=null;this.show('')}
  plan(){const m=this.A.me();if(!this.at||!m)return;this.r=navRoute([m.pos.x,m.pos.z,m.pos.y,m.yaw],this.at);this.i=0;this.best=0;this.wait=1.5}
  // how far still to go, by road and then straight on to the pin
  left(){const r=this.r,p=this.A.me().pos;return r?r.len-r.s[this.i]+H(r.pts.at(-1)[0]-this.at[0],r.pts.at(-1)[1]-this.at[1]):H(p.x-this.at[0],p.z-this.at[1])}
  update(dt,on){if(!this.at)return this.show('');if(!on)return this.show('');this.t-=dt;this.wait-=dt;if(this.t<=0){this.t=.12;this.look()}}
  look(){const m=this.A.me(),p=m.pos,d=H(p.x-this.at[0],p.z-this.at[1]);if(d<22&&Math.abs(p.y-this.high())<6){this.off();this.A.there();return}
    const r=this.r;if(r){let b=1e9,bi=this.i;const seek=(a,z)=>{for(let i=Math.max(0,a);i<Math.min(r.pts.length,z);i++){const q=r.pts[i],e=H(q[0]-p.x,q[1]-p.z)+(Math.abs((q[2]??p.y)-p.y)>4?30:0);if(e<b){b=e;bi=i}}};seek(this.i-40,this.i+60);this.i=bi;this.best=Math.max(this.best,r.s[bi]);
      // left the line, or driving away along it: work out a new way from here
      if(this.wait<0&&(b>38&&r.s[bi]<r.len-60||this.best-r.s[bi]>45)&&m.v.length()>3)this.plan()}else if(this.wait<0)this.plan();
    this.card()}
  high(){const n=this.r?.pts.at(-1);return n&&H(n[0]-this.at[0],n[1]-this.at[1])<3?n[2]:groundHeight(...this.at)}
  card(){const r=this.r,mph=this.A.mph(),go=far(this.left(),mph);if(!r)return this.show('go|Waypoint|'+go);const s=r.s[this.i],m=this.A.me(),q=r.pts[Math.min(r.pts.length-1,this.i+4)],a=r.pts[Math.max(0,Math.min(r.pts.length-5,this.i))],back=Math.cos(Math.atan2(q[0]-a[0],q[1]-a[1])-m.yaw)<-.5&&r.len-s>30;
    if(back)return this.show(`180|Turn round|${go} to go`);const t=r.turns.find(t=>t.s>s+4);if(!t||t.s-s>1500)return this.show(`0|Straight on|${go} to go`);const D=t.s-s;this.show(`${Math.round(t.a)}|${word(t.a)}|${D<18?'now':'in '+far(D,mph)}|${go} to go`)}
  show(k){if(k===this.key)return;const n=$('nav'),a=k.split('|'),b=this.key.split('|');this.key=k;n.classList.toggle('hide',!k);if(!k){$('navpin').style.display='none';return}if(a[0]!==b[0]||!n.firstElementChild||a[1]!==b[1]){n.innerHTML=`${ICON(+a[0]||0)}<div><b></b><span></span></div>`;n.querySelector('b').textContent=a[1]}n.querySelector('span').textContent=a.slice(2).join(', ')}
  // the marker for the place, small and well up in the air over it, so that the road there can be seen under it. The further off, the higher it has to be
  pin(cam,v,VIEW,on){const e=$('navpin');if(!this.at||!on){e.style.display='none';return}v.set(this.at[0],this.high(),this.at[1]);const d=v.distanceTo(cam.position);v.y+=7+Math.min(140,d*.075);v.project(cam);const s=v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05;e.style.display=s?'':'none';if(s){e.style.transform=`translate(${((v.x*.5+.5)*VIEW.w).toFixed(1)}px,${((-v.y*.5+.5)*VIEW.h).toFixed(1)}px) translate(-50%,-100%)`;const t=far(d,this.A.mph());if(t!==this.pt)e.lastElementChild.textContent=this.pt=t}}
  // drawn on the little map and the big one. z: scale, k: line width
  draw(c,z,k,near){if(!this.at)return;const r=this.r,P=this.at,ln=(w,col,dash)=>{if(r){c.beginPath();c.lineJoin=c.lineCap='round';const a=this.A.me().pos;c.moveTo(-a.x,-a.z);if(near){const q=r.pts[this.i];c.lineTo(-q[0],-q[1]);nearLine(c,r.pts,this.i,a.x,a.z)}else for(let i=this.i;i<r.pts.length;i+=z<.2?4:1)c.lineTo(-r.pts[i][0],-r.pts[i][1]);const e=r.pts.at(-1);c.lineTo(-e[0],-e[1]);c.lineWidth=w/z;c.strokeStyle=col;c.stroke();if(H(e[0]-P[0],e[1]-P[1])>12){c.beginPath();c.setLineDash([9/z,9/z]);c.moveTo(-e[0],-e[1]);c.lineTo(-P[0],-P[1]);c.stroke();c.setLineDash([])}}};
    ln(k+4,'#fbfbf7');ln(k,BLUE)}
  mark(c,z,k,turn=0){if(!this.at)return;const x=0,y=0,R=k/z;c.save();c.translate(-this.at[0],-this.at[1]);c.rotate(-turn);c.beginPath();c.moveTo(x,y);c.bezierCurveTo(x-R*.5,y-R*1.1,x-R*1.05,y-R*1.4,x-R*1.05,y-R*2.1);c.arc(x,y-R*2.1,R*1.05,Math.PI,0);c.bezierCurveTo(x+R*1.05,y-R*1.4,x+R*.5,y-R*1.1,x,y);c.closePath();c.lineJoin='round';c.lineWidth=R*.5;c.strokeStyle='#fbfbf7';c.stroke();c.fillStyle=BLUE;c.fill();c.beginPath();c.arc(x,y-R*2.1,R*.42,0,7);c.fillStyle='#fbfbf7';c.fill();c.restore()}
}
