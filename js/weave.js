// Driving fast through heavy traffic: the race on the ring road. A driver here has no line of his own. Ten times a second he looks at what
// is ahead, tries out every pair of moves he could make in the next few seconds, and takes the one that gets him furthest.
// Positions are along the ring in the race's direction (d) and to the right of its middle line (lat), as in traffic.js.
import {clamp,lerp,wrapPi} from './util.js';
import {wx} from './physics.js';
import {recover} from './race.js';
const LATS=[1.35,4.85,3.12,5.7,-1.45],HOLD=[.35,.9,1.7],T=4.6,ST=.2,SIDE=3.7; // places across the road, how long the first move is kept, seconds looked ahead, metres a second sideways
// where the ring is s metres along the race's way, and where a car is on it
const pose=(P,dir,d,o)=>{let s=dir>0?d:P.L-d;s=((s%P.L)+P.L)%P.L;const t=s/P.st,i=Math.floor(t)%P.N,j=(i+1)%P.N,k=t-Math.floor(t);o.x=lerp(P.X[i],P.X[j],k);o.z=lerp(P.Z[i],P.Z[j],k);o.y=P.Y[i]+wrapPi(P.Y[j]-P.Y[i])*k+(dir>0?0:Math.PI);o.k=P.K[i]*dir;return o};
export function onRing(P,dir,v,q){let k=q.rk,b=1e9;if(k==null){for(let i=0;i<P.N;i+=3){const d=(P.X[i]-v.pos.x)**2+(P.Z[i]-v.pos.z)**2;if(d<b){b=d;k=i}}}b=1e9;const c=k;for(let i=-8;i<=8;i++){const j=(c+i+P.N)%P.N,d=(P.X[j]-v.pos.x)**2+(P.Z[j]-v.pos.z)**2;if(d<b){b=d;k=j}}q.rk=k;const y=P.Y[k]+(dir>0?0:Math.PI),dx=v.pos.x-P.X[k],dz=v.pos.z-P.Z[k],f=dx*Math.sin(y)+dz*Math.cos(y);
  q.d=(dir>0?k*P.st:P.L-k*P.st)+f;q.lat=-(dx*Math.cos(y)-dz*Math.sin(y));q.v=v.v.x*Math.sin(y)+v.v.z*Math.cos(y);q.vl=-(v.v.x*Math.cos(y)-v.v.z*Math.sin(y));q.off=Math.sqrt(b);return q}
const O=[],A={x:0,z:0,y:0,k:0};
// what is in the way, from a little behind to as far as matters
function around(P,dir,me,q,traf,hx){O.length=0;const L=P.L,add=(d,lat,v,h,w,ex)=>{let g=((d-q.d)%L+L)%L;if(g>L/2)g-=L;const far=v<0?420:260;if(g<-26||g>far)return;O.push({g,lat,v,h,w,ex})};
  for(const c of traf.cars){if(c.loose){if(c._s===undefined)continue;add(dir>0?c._s:L-c._s,-dir*-c._r,c.v.x*Math.sin(c._y)*dir+c.v.z*Math.cos(c._y)*dir,c.len,c.s.W+Math.abs(Math.sin(c.yw-c._y))*1.3)}else if(c.dir===dir)add(c.d,c.lat+clamp(((c.lane?4.40:1.55)+c.bias*(c.hug>0?1.5:1)-c.lat)*.5,-1.2,1.2)*(Math.abs(c.vl)>.2?1:0),c.vv,c.len,c.s.W+(Math.abs(c.vl)>.25?.5:0));else add(L-c.d,-c.lat,-c.vv,c.len,c.s.W)}
  for(const o of hx||[])if(o!==me){const r=o.rq||(o.rq={});onRing(P,dir,o,r);if(r.off<12)add(r.d,r.lat,r.v,o.human?2.7:2.1,o.human?1.3:.95,1)/* more room for somebody real: a touch at speed turns him round */}return O}
// one try: over to a, and after h seconds over to b. How far it gets, less what it risks
function rollout(q,v0,a,h,b,vm,W){let lat=q.lat,v=v0,x=0,cost=0,vl=q.vl;for(let t=ST;t<=T;t+=ST){const to=t<h?a:b,mv=Math.min(SIDE,.9+v*.07),w=clamp((to-lat)*2.6,-mv,mv);vl+=clamp(w-vl,-9*ST,9*ST);lat+=vl*ST;/* it takes a moment before a car moves sideways, and another before it stops */let lim=vm;for(const o of O){const dl=Math.abs(o.lat-lat)-o.w-W;if(dl>.34)continue;const g=o.g+o.v*t-x,r=o.h+2.25;if(g<=-r)continue;if(g<r){if(dl<.09){cost+=(o.v<0?420:150)*(1.25-t/T);x-=4}else cost+=.9;continue}
        if(dl<.09){const s=g-r-3.5;lim=Math.min(lim,o.v<0?vm:Math.max(o.v,0)+Math.sqrt(Math.max(0,s)*13));if(o.v<0&&s/(v-o.v)<1.15)cost+=26}}
      if(lat<-.4)cost+=1.3;if(Math.abs(lat)>5.2)cost+=.35;v+=clamp(lim-v,-8.5*ST,(v<20?5:v<35?2.6:1.3)*ST);x+=v*ST}
    return x+v*.8-cost-Math.abs(a-q.lat)*.25-Math.abs(b-a)*.35}
// called for a car on the ring in a race through traffic. roll: the easy pace before the start
export function weaveDrive(v,e,race,dt,hx,traf,roll){const P=traf.path,dir=race.rush.dir,c=v.ctl,q=onRing(P,dir,v,e.rq||(e.rq={})),sp=Math.max(0,v.speed),band=e.band??1,skill=Math.min(Math.max(1.02,e.skill),e.skill*band);v.hold=false;v.pow=clamp((e.pow??1)*(1+(band-1)*3.4),.1,1);
  const g=10.2*(1-.2*wx.wet);let vm=90;for(let s=0;s<Math.max(60,sp*2.6);s+=8){pose(P,dir,q.d+s,A);const w=Math.sqrt(skill*skill*g/Math.max(Math.abs(A.k),1e-4)+2*7*Math.max(0,s-4));if(w<vm)vm=w}if(roll)vm=Math.min(vm,roll);if(e.fin!=null)vm=Math.min(vm,24);
  if(!((e.wt=(e.wt||0)-dt)>0)){e.wt=.1;around(P,dir,v,q,traf,hx);if(globalThis.WD)e.sc={};const W=v.spec.W+.02;let best=-1e9,pl=null;const vt=Math.min(vm,Math.max(sp+6,46));
    for(const a of LATS)for(const h of HOLD)for(const b of LATS){if(h!==HOLD[0]&&a===b)continue;if((a<0||b<0)&&(e.cold>0||roll))continue;let s=rollout(q,sp,a,h,b,vt,W);/* whatever is to be done in a moment is better done now, or it never is */if(a===b)s+=1.5;if(e.pl)s+=a===e.pl.b?2.2:a===e.pl.a?.8:0;if(globalThis.WD)(e.sc||(e.sc={}))[a]=Math.max(e.sc[a]??-999,s);if(s>best){best=s;pl={a,h,b}}}e.pl=pl;
    // how close behind the next one he may be on the way over
    e.lead=null;for(const o of O)if(o.g>0){const at=clamp(pl.a,q.lat-1.1,q.lat+1.1),dl=Math.min(Math.abs(o.lat-q.lat),Math.abs(o.lat-at))-o.w-W;if(dl<.08&&(!e.lead||o.g<e.lead.g))e.lead={g:o.g,v:o.v,h:o.h}}}
  else if(e.lead)e.lead.g+=(e.lead.v-q.v)*dt;
  // sideways: a target that sets off and arrives gently, the heading that follows it, and the wheels to turn at that rate
  const pl=e.pl||{a:q.lat,b:q.lat},rate=Math.min(SIDE,.9+sp*.07);if(e.tl==null||Math.abs(e.tl-q.lat)>1.5){e.tl=q.lat;e.tv=clamp(q.vl,-rate,rate)}e.tv+=clamp(clamp((pl.a-e.tl)*2.4,-rate,rate)-e.tv,-8*dt,8*dt);e.tl+=e.tv*dt;
  pose(P,dir,q.d+sp*.14,A);const s8=Math.max(sp,6),yv=sp>3?Math.atan2(v.v.x,v.v.z):v.yaw,side=clamp(e.tv+(e.tl-q.lat)*1.9+A.k*105/* a bend would pull it to the inside */,-4.4,4.4),err=wrapPi(A.y-v.yaw),wy=A.k*sp-3.6*Math.asin(clamp(side/s8,-.5,.5))+3.6*wrapPi(A.y-A.k*sp*.14-yv);
  {const lim=lerp(.62,.3,clamp((sp-5)/25,0,1)),be=sp>3?wrapPi(yv-v.yaw)+v.w.y*1.2/s8:0;c.steer=clamp((.011*wy*sp+be*(1-v.assist.align))/lim+(wy-v.w.y)*.55,-1,1)}c.hand=0;let vt=vm;if(e.lead){const s=e.lead.g-e.lead.h-2.25-3.2;vt=Math.min(vt,Math.max(3,Math.max(0,e.lead.v)+(s>0?Math.sqrt(s*10)*.9:s*1.4-(s<-1.6?4:0))))}
  // nose against somebody: drop back for a moment instead of pushing him along
  e.tch=e.lead&&e.lead.g<e.lead.h+2.6?(e.tch||0)+dt:Math.max(0,(e.tch||0)-dt*2);if(e.tch>.35){e.tch=0;e.bk=1.1}if(e.bk>0){e.bk-=dt;vt=Math.min(vt,Math.max(2,(e.lead?e.lead.v:sp)-7))}
  e.lost=Math.abs(err)>(e.lost?.7:1.35);if(e.off>9)vt=Math.min(vt,17);if(e.lost)vt=Math.min(vt,4);const over=sp-vt;c.throttle=over<-.3?1:over<.8?.4:0;c.brake=over>1.4?clamp(over*.16,.1,1):0;if(sp>6&&Math.abs(wrapPi(yv-v.yaw))>.4)c.throttle*=.5;
  if(!roll)recover(v,e,race,dt,hx,race.route.pts.length,sp)}
// points along the ring for the stage, near enough to each other that no shorter way through the country is found
export function ringStage(P,dir,from,len){const o=[],n=Math.ceil(len/900);for(let i=0;i<=n;i++){pose(P,dir,(dir>0?from:P.L-from)+len*i/n,A);o.push([Math.round(A.x),Math.round(A.z)])}return o}
// side by side in the two right-hand lanes at an easy pace
export function ringPlace(P,dir,from,lat,o){pose(P,dir,(dir>0?from:P.L-from),A);o.x=A.x-Math.cos(A.y)*lat;o.z=A.z+Math.sin(A.y)*lat;o.yaw=A.y;return o}
