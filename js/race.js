// Race state, standings, and the AI drivers. AI cars run the same physics as the player.
import {buildRoute,finishRoute,groundHeight,roadAsph,heightBase} from './world.js';
import {clamp,lerp,sstep,wrapPi,rng} from './util.js';
import {wx} from './physics.js';
import {deckAt} from './deck.js';
// height and surface of a point on a stage, whichever level it is on
const up=p=>deckAt(p[0],p[1],p[2]===undefined?p[2]:p[2]+.4),roadY=p=>up(p)?.h??heightBase(p[0],p[1]),asphOf=p=>up(p)?1:roadAsph(p[0],p[1]);
export const AI_NAMES=['Ilse Varga','Tom Akker','Runa Holt','Dario Penn','Maeve Quist','Oskar Lund','Pia Romer','Jon Teller','Suri Blom','Kit Marlow'];
export const COUNT=5;
// a route from bare road points, for cars that only wander
export const roughRoute=pts=>pace(finishRoute(pts,[0,pts.length-1],false),false);
export const paceRoute=r=>pace(r,false);
export function prepRoute(cps,loop){const r=buildRoute(cps,loop);return!r||r.len<120?null:pace(r,loop)}
function pace(r,loop){const n=r.pts.length,v=r.v=new Float32Array(n);
  for(let i=0;i<n;i++){let k=0;for(let j=-2;j<=2;j++)k=Math.max(k,Math.abs(r.k[clamp(i+j,0,n-1)]));const a=asphOf(r.pts[i]),mu=lerp(.72,.98,a)*(1-.2*wx.wet)*(wx.arc?1.2:1);v[i]=Math.min(52,Math.sqrt(mu*9.81/Math.max(k,1e-4)));
    const h=j=>roadY(r.pts[clamp(j,0,n-1)]),cr=(h(i-4)+h(i+4)-2*h(i))/144;if(cr<-.004)v[i]=Math.min(v[i],Math.sqrt(1.15*9.81/-cr*.9)+4)}
  for(let q=0;q<(loop?2:1);q++)for(let i=n-1;i>=0;i--){const j=i===n-1?(loop?0:i):i+1;if(j!==i)v[i]=Math.min(v[i],Math.sqrt(v[j]*v[j]+2*5.2*3))}
  r.crests=[];for(let i=6;i<n-6;i++){const h=j=>roadY(r.pts[j]),c=(h(i-4)+h(i+4)-2*h(i))/144;if(c<-.0062&&r.s[i]-(r.crests.at(-1)?.s??-99)>40)r.crests.push({s:r.s[i],c})}
  let as=0;for(const p of r.pts)as+=asphOf(p)>.5?1:0;r.asph=as/n;return r}
export function locate(r,st,x,z){ // track the closest route index, moving only a sensible distance per call
  const n=r.pts.length;let b=st.i??0,bd=1e9;for(let q=-12;q<=26;q++){let j=(st.i??0)+q;if(r.loop)j=(j+n-1)%(n-1);else if(j<0||j>=n)continue;const p=r.pts[j],d=(p[0]-x)**2+(p[1]-z)**2+(q<0?-.5*q:.15*q);if(d<bd){bd=d;b=j}}
  // the small extra cost above settles ties where a stage comes back along the same road
  const p=r.pts[b];st.i=b;st.off=Math.hypot(p[0]-x,p[1]-z);return b}
export class Race{
  constructor(d,route){Object.assign(this,d);this.route=route;this.t=-COUNT;this.state='count';this.entries=[];this.nCp=route.cp.length;this.total=(route.loop?this.laps:1)*(this.nCp-1)}
  slot(i){ // grid boxes on the road, front row first
    const r=this.route,n=this.entries.length||6,s=6+(n-1-i)*6.5;let j=0;while(j<r.s.length-2&&r.s[j]<s)j++;const p=r.pts[j],q=r.pts[j+1],y=Math.atan2(q[0]-p[0],q[1]-p[1]),o=(i%2?1:-1)*1.25;return{x:p[0]+Math.cos(y)*o,z:p[1]-Math.sin(y)*o,yaw:y,i:j,y:p[2]===undefined?p[2]:p[2]+1}}
  add(e){this.entries.push(Object.assign(e,{next:1,fin:null,prog:0,i:0,cpT:[]}));return e}
  cpPos(k){const c=this.nCp-1,m=k===0?0:((k-1)%c)+1;return this.route.pts[this.route.cp[m]]}
  update(dt,onCp){this.t+=dt;if(this.state==='count'&&this.t>=0)this.state='run';const r=this.route;
    for(const e of this.entries){const v=e.veh;if(!v)continue;locate(r,e,v.pos.x,v.pos.z);const lap=Math.floor((e.next-1)/(this.nCp-1));
      let s=r.s[e.i];if(r.loop){const a=r.s[r.cp[(e.next-1)%(this.nCp-1)]];if(s<a-60)s+=0;if(e.next%(this.nCp-1)===1&&s>r.len*.75)s-=r.len}e.prog=e.fin!=null?1e7-e.fin:lap*r.len+s;
      if(this.state==='run'&&e.fin==null&&!e.remote){const p=this.cpPos(e.next);if(Math.hypot(p[0]-v.pos.x,p[1]-v.pos.z)<11&&!(Math.abs(p[2]-v.pos.y)>4)&&(e.off<14||!e.me)){ // it only counts if you came by road
        e.cpT.push(this.t);e.next++;if(r.loop){const c=r.cp[((e.next-2)%(this.nCp-1))+1];e.i=c>=r.pts.length-1?0:c}if(e.next>this.total)e.fin=this.t;onCp&&onCp(e)}}}
    this.order=this.entries.slice().sort((a,b)=>b.prog-a.prog)}
}
export function aiDrive(v,e,race,dt,hx){
  const r=race.route,n=r.pts.length,c=v.ctl,sp=Math.max(0,v.speed),loop=r.loop,at=s=>{let j=e.i+Math.round(s/3);return loop?(j%(n-1)):Math.min(j,n-1)};
  if(race.state==='count'){v.hold=true;c.throttle=race.t>-1.2?.7:.1;return}v.hold=false;
  const look=(e.lost?13:4.5)+sp*.42,j=at(look),j2=(j+1)%n,p=r.pts[j],q=r.pts[j2]||p,yR=Math.atan2(q[0]-p[0],q[1]-p[1]);
  const D=e.dodge;if(D)e.lane=(e.lane??0)+clamp(D.lane-(e.lane??0),-4*dt,4*dt);else e.lane=lerp(e.lane??0,e.lt??0,dt*.7);let lane=e.lane;if(race.t<5)lane=lerp(e.g0||0,lane,race.t/5);
  const k=r.k[at(look*1.2)]||0;if(!D)lane+=clamp(k*26,-.9,.9);const tx=p[0]+Math.cos(yR)*lane,tz=p[1]-Math.sin(yR)*lane;
  const err=wrapPi(Math.atan2(tx-v.pos.x,tz-v.pos.z)-v.yaw),vd=sp>5?wrapPi(Math.atan2(v.v.x,v.v.z)-v.yaw):0;
  // steer toward the point relative to where the car is actually travelling, damped by yaw rate
  const need=2*sp*Math.sin(err)/look;c.steer=clamp(err*1.15+(need-v.w.y)*.42+(err-vd)*.9,-1,1);
  const idx=at(sp*.22);let vt=r.v[idx]*e.skill;if(e.fin!=null)vt=Math.min(vt,14);if(e.off>4.5)vt=Math.min(vt,15);if(Math.abs(err)>.6)vt=Math.min(vt,9);e.lost=Math.abs(err)>(e.lost?.7:1.25);if(e.lost)vt=Math.min(vt,3.6); // facing the wrong way: crawl round instead of orbiting
  if(D)vt=Math.min(vt,D.v);const over=sp-vt;c.throttle=over<-.5?1:over<.8?.45:0;c.brake=over>1.6?clamp(over*.18,.15,1):0;c.hand=0;
  if(Math.abs(vd)>.45)c.throttle*=.45;if(v.spec.fs===0&&Math.max(v.wheels[2].sl,v.wheels[3].sl)>2)c.throttle*=.45;
  if(D){if(D.hard){c.throttle=0;c.brake=1}if(D.v<.5&&v.speed<1.2){c.throttle=0;c.brake=0;c.hand=1}if(D.back){c.throttle=0;c.brake=.7;c.hand=0;c.steer=0}else if(D.go)c.throttle=1,c.brake=0}
  else if(hx){for(const o of hx)if(o!==v){const dx=o.pos.x-v.pos.x,dz=o.pos.z-v.pos.z,f=dx*Math.sin(v.yaw)+dz*Math.cos(v.yaw),l=dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw);if(f>0&&f<9+sp*.3&&Math.abs(l)<2){e.lt=clamp((e.lane||0)-Math.sign(l||.1)*1.8,-1.7,1.7);if(f<6&&sp>o.speed)c.throttle*=.5}}if(Math.random()<dt*.15)e.lt=(Math.random()-.5)*1.4}
  if(!(e.prog<=(e.pP??-1e9)+7)||e.fin!=null){e.pP=e.prog;e.pT=race.t}
  // recover when stuck, upside down, lost or getting nowhere
  const upY=1-2*(v.q.x*v.q.x+v.q.z*v.q.z);e.stuck=(sp<1.4||upY<.3||e.off>16)&&e.fin==null?(e.stuck||0)+dt:0;if(e.stuck>1.6&&e.stuck<3.4&&upY>.5&&e.off<9){c.throttle=0;c.brake=1;c.steer=-c.steer}
  if(e.stuck>3.6||race.t-e.pT>8){e.stuck=0;e.pP=e.prog;e.pT=race.t;e.rs=Math.abs(e.i-(e.ri??-99))<12?(e.rs||0)+4:1;e.ri=e.i;if(e.rs>1)e.i=at(3*e.rs);for(let q=0;q<9&&hx?.some(o=>o!==v&&Math.hypot(o.pos.x-r.pts[e.i][0],o.pos.z-r.pts[e.i][1])<6);q++)e.i=at(6);const g=r.pts[e.i],h=r.pts[Math.min(e.i+1,n-1)];v.reset(g[0],g[1],Math.atan2(h[0]-g[0],h[1]-g[1]),g[2]===undefined?g[2]:g[2]+1)}
}
