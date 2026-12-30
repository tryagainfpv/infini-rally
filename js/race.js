// Race state, standings, and the AI drivers. AI cars run the same physics as the player.
import {buildRoute,finishRoute,groundHeight,roadAsph,heightBase,roadKind,halfW,obstaclesNear} from './world.js';
import {clamp,lerp,sstep,wrapPi,rng} from './util.js';
import {wx} from './physics.js';
import {deckAt} from './deck.js';
// height and surface of a point on a stage, whichever level it is on
const up=p=>deckAt(p[0],p[1],p[2]===undefined?p[2]:p[2]+.4),roadY=p=>up(p)?.h??heightBase(p[0],p[1]);
export const AI_NAMES=['Ilse Varga','Tom Akker','Runa Holt','Dario Penn','Maeve Quist','Oskar Lund','Pia Romer','Jon Teller','Suri Blom','Kit Marlow'];
export const COUNT=5;
// a route from bare road points, for cars that only wander
export const roughRoute=pts=>pace(finishRoute(pts,[0,pts.length-1],false),false);
export const paceRoute=r=>pace(r,false);
export function prepRoute(cps,loop){const r=buildRoute(cps,loop);return!r||r.len<120?null:pace(r,loop)}
// both for every point of a stage
const lay=P=>{const n=P.length,Y=new Float64Array(n),S=new Float64Array(n);for(let i=0;i<n;i++){const p=P[i],u=up(p);if(u){Y[i]=u.h;S[i]=1}else{Y[i]=heightBase(p[0],p[1]);S[i]=roadAsph(p[0],p[1])}}return[Y,S]};
function pace(r,loop){const n=r.pts.length,v=r.v=new Float32Array(n),[Y,S]=lay(r.pts);
  for(let i=0;i<n;i++){let k=0;for(let j=-2;j<=2;j++)k=Math.max(k,Math.abs(r.k[clamp(i+j,0,n-1)]));const a=S[i],mu=lerp(.72,.98,a)*(1-.2*wx.wet)*(wx.arc?1.2:1);v[i]=Math.min(52,Math.sqrt(mu*9.81/Math.max(k,1e-4)));
    const h=j=>Y[clamp(j,0,n-1)],cr=(h(i-4)+h(i+4)-2*h(i))/144;if(cr<-.004)v[i]=Math.min(v[i],Math.sqrt(1.15*9.81/-cr*.9)+4)}
  for(let q=0;q<(loop?2:1);q++)for(let i=n-1;i>=0;i--){const j=i===n-1?(loop?0:i):i+1;if(j!==i)v[i]=Math.min(v[i],Math.sqrt(v[j]*v[j]+2*5.2*3))}
  r.crests=[];for(let i=6;i<n-6;i++){const c=(Y[i-4]+Y[i+4]-2*Y[i])/144;if(c<-.0062&&r.s[i]-(r.crests.at(-1)?.s??-99)>40)r.crests.push({s:r.s[i],c})}
  let as=0;for(const a of S)as+=a>.5?1:0;r.asph=as/n;return r}
// The racing line: across the whole width of the road, out, in and out again, clear of anything solid beside it, and how fast it can be
// driven. lo: metres to the side of the middle, lw: room to each side, lv: speed at the limit of grip, hb: corners worth a pull on the handbrake
const oq=[];
export function raceLine(r){const P=r.pts,n=P.length,loop=r.loop,m=loop?n-1:n,at=i=>loop?((i%m)+m)%m:clamp(i,0,m-1),nx=new Float32Array(n),nz=new Float32Array(n),L=new Float32Array(n),R=new Float32Array(n),o=new Float32Array(n);
  for(let i=0;i<m;i++){const a=P[at(i-1)],b=P[at(i+1)],a2=P[at(i-3)],b2=P[at(i+3)],dx=(b[0]-a[0])*1.5+b2[0]-a2[0],dz=(b[1]-a[1])*1.5+b2[1]-a2[1],l=Math.hypot(dx,dz)||1;/* across the road, turning evenly through a sharp corner */nx[i]=dz/l;nz[i]=-dx/l;const p=P[i],deck=up(p),lip=!deck&&[-6,-4,-2,2,4,6].some(q=>up(P[at(i+q)])),wide=deck?HALF_DECK-1.15:Math.min(lip?HALF_DECK-1.3:9,halfW(roadKind(p[0],p[1]))-1.15),full=Math.max(.5,wide+(deck||lip?0:1.7)),hy=deck?0:heightBase(p[0],p[1]);
    for(const s of[1,-1]){let d=.6;for(;d<full;d+=.45){const x=p[0]+nx[i]*s*d,z=p[1]+nz[i]*s*d;/* over the pavement or the verge, two wheels on it, where it is flat and nothing stands there */if(d>wide&&(Math.abs(heightBase(x+nx[i]*s*.8,z+nz[i]*s*.8)-hy)>.16+.05*d)){d-=.3;break}if(obstaclesNear(x,z,1.6,oq).some(q=>{if(q.gone||p[2]!==undefined&&q.y0>p[2]+2.5||q.y1<(p[2]??-1e3)-.5)return false;const X=x-q.x,Z=z-q.z;if(!q.box)return Math.hypot(X,Z)<(q.r||.2)+1.25;const c=Math.cos(q.yaw),k=Math.sin(q.yaw);return Math.abs(X*c-Z*k)<q.hx+1.2&&Math.abs(X*k+Z*c)<q.hz+1.2})){d-=.3;break}}(s>0?L:R)[i]=Math.max(.3,Math.min(d,full))}}
  // room narrows gently, so that the line never has to jump
  for(const A of[L,R])for(let q=0;q<2;q++){for(let i=1;i<(loop?2*m:m);i++)A[at(i)]=Math.min(A[at(i)],A[at(i-1)]+.45);for(let i=(loop?2*m:m)-2;i>=0;i--)A[at(i)]=Math.min(A[at(i)],A[at(i+1)]+.45)}
  // the straightest way through: every point moves to where the bend is shared out evenly between it and its neighbours
  const X=i=>P[at(i)][0]+nx[at(i)]*o[at(i)],Z=i=>P[at(i)][1]+nz[at(i)]*o[at(i)];
  // (every point goes where its bend is the mean of its neighbours' bends, so that the line opens up: wide in, across the inside, wide out. First
  // for few points far apart, then for the ones between them)
  const xs=new Float64Array(n),zs=new Float64Array(n),put=(i,w)=>{w=clamp(w,-Math.max(.2,R[i]-SPARE),Math.max(.2,L[i]-SPARE));o[i]=w;xs[i]=P[i][0]+nx[i]*w;zs[i]=P[i][1]+nz[i]*w};for(let i=0;i<m;i++)put(i,0);
  const bend=(a,x,z,b)=>{const ax=x-xs[a],az=z-zs[a],bx=xs[b]-x,bz=zs[b]-z,cx=xs[b]-xs[a],cz=zs[b]-zs[a],l=Math.sqrt((ax*ax+az*az)*(bx*bx+bz*bz)*(cx*cx+cz*cz));return l>1e-6?2*(ax*bz-az*bx)/l:0};
  const set=(a,i,b,k)=>{const dx=xs[b]-xs[a],dz=zs[b]-zs[a],q=dz*nx[i]-dx*nz[i];if(Math.abs(q)<1e-4)return;const w=(-dz*(P[i][0]-xs[a])+dx*(P[i][1]-zs[a]))/q,h=.01,x=P[i][0]+nx[i]*(w+h),z=P[i][1]+nz[i]*(w+h),g=bend(a,x,z,b);if(Math.abs(g)>1e-9)put(i,w+h*k/g)};
  for(let S=16;S>=1;S>>=1){const I=[];for(let i=0;i<m;i+=S)I.push(i);if(!loop&&I[I.length-1]!==m-1)I.push(m-1);else if(loop&&m-I[I.length-1]<S*.5)I.pop();const c=I.length,A=k=>I[loop?((k%c)+c)%c:clamp(k,0,c-1)];if(c<6)continue;
    for(let q=0,N=60*Math.sqrt(S)+(S===1?60:0);q<N;q++)for(let k=loop?0:1;k<(loop?c:c-1);k++){const a=A(k-1),i=I[k],b=A(k+1),a2=A(k-2),b2=A(k+2),ka=a2===a?0:bend(a2,xs[a],zs[a],i),kb=b2===b?0:bend(i,xs[b],zs[b],b2),la=Math.hypot(xs[i]-xs[a],zs[i]-zs[a]),lb=Math.hypot(xs[i]-xs[b],zs[i]-zs[b]);set(a,i,b,(lb*ka+la*kb)/(la+lb))}
    if(S>1)for(let k=0;k<(loop?c:c-1);k++){const a=I[k],b=A(k+1),a2=A(k-1),b2=A(k+2),ka=a2===a?0:bend(a2,xs[a],zs[a],b),kb=b2===b?0:bend(a,xs[b],zs[b],b2),l=loop?(b-a+m)%m:b-a;for(let j=1;j<l;j++)set(a,at(a+j),b,ka+(kb-ka)*j/l)}}
  const v=new Float32Array(n),K=new Float32Array(n),d=new Float32Array(n);for(let i=0;i<m;i++)d[i]=Math.max(.6,Math.hypot(X(i+1)-X(i),Z(i+1)-Z(i)));
  for(let i=0;i<m;i++){const h=(a,b)=>Math.atan2(X(b)-X(a),Z(b)-Z(a)),g=wrapPi(h(i,i+2)-h(i-2,i)),l=(d[at(i-2)]+d[at(i-1)]+d[i]+d[at(i+1)])/2;K[i]=g/l}
  const[Y,AS]=lay(P),g_=9.81*(1-.2*wx.wet),MU=new Float32Array(n);for(let i=0;i<m;i++){const a=AS[i];MU[i]=g_*(wx.arc?lerp(.88,1.1,a):lerp(.66,.95,a));v[i]=Math.min(58,Math.sqrt(MU[i]/Math.max(Math.abs(K[i]),1e-4)));
    const y=j=>Y[at(j)],cr=(y(i-4)+y(i+4)-2*y(i))/144;if(cr<-.004)v[i]=Math.min(v[i],Math.sqrt(1.25*9.81/-cr)+5)}
  // a corner that turns the car a long way in a short distance is taken on the handbrake
  const hb=new Int8Array(n);for(let i=0;i<m;i++){let a=0,l=0;for(let j=i;l<17;j++){a+=K[at(j)]*d[at(j)];l+=d[at(j)];if(!loop&&j>=m-1)break}if(Math.abs(a)>.85)hb[i]=Math.sign(a)}
  // and never slower than a car can be swung round at
  for(let i=0;i<m;i++)if(hb[i]||hb[at(i+2)]||hb[at(i-2)])v[i]=Math.max(v[i],wx.arc?FLOOR:5);
  // brakes: what grip the corner leaves over
  for(let q=0;q<(loop?2:1);q++)for(let i=m-1;i>=0;i--){const j=at(i+1);if(j===i)continue;const w=v[j],lat=Math.min(.98,w*w*Math.abs(K[j])/MU[j]),b=MU[i]*(wx.arc?1.02:.8)*Math.sqrt(1-lat*lat)*.85+1;v[i]=Math.min(v[i],Math.sqrt(w*w+2*b*d[i]))}
  if(loop)for(const A of[o,L,R,v,K,hb,MU])A[m]=A[0];Object.assign(r,{mu:MU,lo:o,ll:L,lr:R,lv:v,lk:K,hb});return r}
const HALF_DECK=3.6,FLOOR=9,SPARE=.7;/* what the line leaves free for a slide */
// How much of its engine a car may use so that it gathers speed like another one: nobody in a race out-drags a small old car, whatever they
// brought. Corners and brakes are their own. PART: the share each needs to cover the same ground from a standstill in 16 s as the Bramble
const PART={kestrel:0.513,juno:0.485,sorano:0.495,orrin:0.507,vanguard:0.509,solstice:0.526,aurelia:0.531,corvo:0.366,lierre:0.398,borealis:0.37,calder:0.433,halvard:0.527,cuneo:0.482,zest:0.57,solenne:0.593,zuffen:0.564,merle:0.653,pip:1,bastion:0.699,kuroha:0.45,vortex:0.663,sylph:0.49,hakone:0.407,baron:0.584,valkyrie:0.498,trophy:0.436,titan:2.135,dunmore:1};
export const canPace=(k,ref)=>(PART[k]??.6)<=(PART[ref]??1)*1.3;
export const enginePart=(k,ref)=>clamp((PART[k]??.6)/(PART[ref]??1),.1,1);
export function locate(r,st,x,z){ // track the closest route index, moving only a sensible distance per call
  const n=r.pts.length;let b=st.i??0,bd=1e9;for(let q=-12;q<=26;q++){let j=(st.i??0)+q;if(r.loop)j=(j+n-1)%(n-1);else if(j<0||j>=n)continue;const p=r.pts[j],d=(p[0]-x)**2+(p[1]-z)**2+(q<0?-.5*q:.15*q);if(d<bd){bd=d;b=j}}
  // the small extra cost above settles ties where a stage comes back along the same road
  const p=r.pts[b];st.i=b;st.off=Math.hypot(p[0]-x,p[1]-z);return b}
export class Race{
  constructor(d,route){Object.assign(this,d);this.route=route;this.t=-COUNT;this.state='count';this.entries=[];this.nCp=route.cp.length;this.total=(route.loop?this.laps:1)*(this.nCp-1)}
  slot(i){ // grid boxes on the road, front row first
    const r=this.route,n=this.entries.length||6,s=6+(n-1-i)*6.5;let j=0;while(j<r.s.length-2&&r.s[j]<s)j++;const p=r.pts[j],q=r.pts[j+1],y=Math.atan2(q[0]-p[0],q[1]-p[1]),o=(i%2?1:-1)*1.25;return{x:p[0]+Math.cos(y)*o,z:p[1]-Math.sin(y)*o,yaw:y,i:j,y:p[2]===undefined?p[2]:p[2]+1}}
  // (human: somebody is really driving it, so the others take more care. bot: they are one of the others)
  add(e){if(e.veh){e.veh.human=!!e.me||!!e.remote&&!/^ai/.test(e.id);e.veh.bot=!e.veh.human}this.entries.push(Object.assign(e,{next:1,fin:null,prog:0,i:0,cpT:[]}));return e}
  cpPos(k){const c=this.nCp-1,m=k===0?0:((k-1)%c)+1;return this.route.pts[this.route.cp[m]]}
  update(dt,onCp){this.t+=dt;if(this.state==='count'&&this.t>=0)this.state='run';const r=this.route;
    for(const e of this.entries){const v=e.veh;if(!v)continue;locate(r,e,v.pos.x,v.pos.z);const lap=Math.floor((e.next-1)/(this.nCp-1));
      let s=r.s[e.i];if(r.loop){const a=r.s[r.cp[(e.next-1)%(this.nCp-1)]];if(s<a-60)s+=0;if(e.next%(this.nCp-1)===1&&s>r.len*.75)s-=r.len}e.prog=e.fin!=null?1e7-e.fin:lap*r.len+s;
      if(this.state==='run'&&e.fin==null&&!e.remote){const p=this.cpPos(e.next);if(Math.hypot(p[0]-v.pos.x,p[1]-v.pos.z)<11&&!(Math.abs(p[2]-v.pos.y)>4)&&(e.off<14||!e.me)){ // it only counts if you came by road
        e.cpT.push(this.t);e.next++;if(r.loop){const c=r.cp[((e.next-2)%(this.nCp-1))+1];e.i=c>=r.pts.length-1?0:c}if(e.next>this.total)e.fin=this.t;onCp&&onCp(e)}}}
    this.order=this.entries.slice().sort((a,b)=>b.prog-a.prog)}
}
// ---- racing drivers. They follow the line at a share of the limit (skill), brake as late as that allows, turn tight corners on the handbrake,
// and look for a way past instead of queueing
export function raceDrive(v,e,race,dt,hx){
  const r=race.route,n=r.pts.length,loop=r.loop,m=loop?n-1:n,at=j=>loop?((j%m)+m)%m:clamp(j,0,m-1),c=v.ctl,sp=Math.max(0,v.speed);
  if(race.state==='count'){v.hold=true;c.throttle=race.t>-1.2?.7:.1;return}v.hold=false;
  const i=at(e.i),P=r.pts[i],Q=r.pts[at(i+1)],yR=Math.atan2(Q[0]-P[0],Q[1]-P[1]),cy=Math.cos(yR),sy=Math.sin(yR),lat=(v.pos.x-P[0])*cy-(v.pos.z-P[1])*sy,band=e.band??1,skill=Math.min(Math.max(1,e.skill),e.skill*band);e.lat=lat;v.pow=clamp((e.pow??1)*(1+(band-1)*3.4),.1,1);
  // where on the road: the line, a little of his own, and round whoever is in the way
  const own=(e.own??=(Math.random()-.5)*.9);let want=r.lo[at(i+3)]+own*(1-Math.min(1,Math.abs(r.lk[at(i+4)])*22)),lim=1e9;e.pass=Math.max(0,(e.pass||0)-dt);
  if(hx&&race.t>.4){let near=1e9;for(const o of hx){if(o===v)continue;if(o.human){const q=mind(v,o,e,r,at,i,cy,sy,lat,sp,want);if(q){want=q.want;lim=Math.min(lim,q.lim);if(q.f<near)near=q.f}continue}const dx=o.pos.x-v.pos.x,dz=o.pos.z-v.pos.z;if(dx*dx+dz*dz>1600)continue;const f=dx*sy+dz*cy,s=dx*cy-dz*sy,os=o.v.x*sy+o.v.z*cy,cl=sp-os;
      if(f>-4.6&&f<4.6&&Math.abs(s)<2.3){const k=r.lk[at(i+3)];if(Math.abs(k)>.03&&s*k>0&&f>-2.5)lim=Math.min(lim,Math.max(5,os-.7));/* the one outside gives way in a tight corner */want=clamp(want,s>0?-9:lat+s+1.95,s>0?lat+s-1.95:9);if(f>-1.5&&(s>0?lat+s-1.95<-r.lr[at(i+2)]-.1:lat+s+1.95>r.ll[at(i+2)]+.1))lim=Math.min(lim,Math.max(5,os-1.2));/* no room for two */continue} // side by side: leave him his piece of road
      if(f<=0||f>7+Math.max(0,cl)*1.5||f>near)continue;const ol=lat+s;if(Math.abs(ol-(e.pass?e.side:want))>1.95&&Math.abs(s)>1.5)continue;near=f;
      // the side with more room, by choice the one the next corner is on. It is kept for a moment, so nobody dithers
      if(!e.pass){let K=0;for(let q=1;q<13;q++){const k=r.lk[at(i+q)];if(Math.abs(k)>Math.abs(K))K=k}const cn=Math.abs(K)>.03?Math.sign(K):0,hi=r.ll[at(i+4)],lo=-r.lr[at(i+4)],A=cn<0?-9:hi-(ol+2.05),B=cn>0?-9:(ol-2.05)-lo;/* never round the outside of a tight corner */e.side=A<-.35&&B<-.35?null:(A+clamp(K*30,-1,1)+(lat>ol?.5:0)>B+(lat<ol?.5:0)?Math.min(hi+.3,ol+2.1):Math.max(lo-.3,ol-2.1));e.pass=e.side==null?.25:1.3}
      if(Math.abs(s)<1.6&&(e.side==null||f<4.9+Math.max(0,cl)*.3))lim=Math.min(lim,Math.max(4,os+.6+(f-4.7)*2.2))}
    if(e.pass&&e.side!=null)want=e.side}
  else want=lerp(e.g0||0,want,clamp((race.t-.4)/4,0,1));
  // (kept as a distance from the line, which itself crosses the road quickly in a corner)
  {const b=at(i+2),L0=r.lo[b],w=clamp(want-(e.pass&&e.side!=null?L0:r.lo[at(i+3)]),-r.lr[b]-.25-L0,r.ll[b]+.25-L0),mv=(2.6+sp*.11)*dt;e.dl=e.dl==null?lat-r.lo[i]:e.dl+clamp(w-e.dl,-mv,mv);if(Math.abs(e.dl+r.lo[i]-lat)>3)e.dl=lat-r.lo[i]+clamp(e.dl+r.lo[i]-lat,-3,3);e.lane=r.lo[i]+e.dl}
  // steering: at a point down the road, from where the car is really going, damped by how fast it already turns
  const look=(e.lost?12:4.2)+sp*.36,off=e.dl;let j=i,l=0;while(l<look&&(loop||j<m-1)){l+=3;j++}const T=at(j),U=at(j+1),p=r.pts[T],q=r.pts[U],y2=T===U?yR:Math.atan2(q[0]-p[0],q[1]-p[1]),tl=clamp(r.lo[T]+off,-r.lr[T]-.2,r.ll[T]+.2),tx=p[0]+Math.cos(y2)*tl,tz=p[1]-Math.sin(y2)*tl;
  const err=wrapPi(Math.atan2(tx-v.pos.x,tz-v.pos.z)-v.yaw),vd=sp>4?wrapPi(Math.atan2(v.v.x,v.v.z)-v.yaw):0,need=2*sp*Math.sin(clamp(err,-1.4,1.4))/look;
  const w0=e.lost?0:clamp(e.lane-lat,-2,2);e.wi=clamp((e.wi||0)*(1-.5*dt)+w0*.9*dt,-1.2,1.2);const wide=w0+e.wi;c.steer=clamp(err*1.25+(need-v.w.y)*.34+(err-vd)*.8+clamp(wide*.17,-.35,.35),-1,1); // the last term brings a car back that runs wide of its line
  // speed: as fast as the road just ahead allows. Off the road, or facing the wrong way, first things first
  let vt=1e9;for(const k of[1,2,3])vt=Math.min(vt,r.lv[at(i+Math.round(sp*.09*k/3)+k-1)]);vt*=skill;
  // off the line a corner is tighter: the further off, the more it is the bend of the road itself that counts
  {const a=Math.min(1,Math.abs(e.dl)/2.6),kc=r.lk[i];if(a>.12)for(let q=0;q<14;q++){const t=at(i+q),l=Math.abs(r.lk[t]),k=l+Math.max(0,Math.abs(r.k[t])-l)*a;if(k>.004){const w=skill*skill*r.mu[t]/k+2*r.mu[t]*.6*q*3;if(w<vt*vt)vt=Math.sqrt(w)}}
    if(Math.abs(kc)>.006)vt*=1-Math.min(.25,Math.max(0,(e.lane-lat)*Math.sign(kc)-.5)*.12)} // and running wide means: too fast
  e.lost=Math.abs(err)>(e.lost?.7:1.35);if(e.off>7)vt=Math.min(vt,17);if(e.lost)vt=Math.min(vt,4);if(e.fin!=null)vt=Math.min(vt,14);vt=Math.min(vt,lim);
  const D=e.dodge;if(D)vt=Math.min(vt,D.v);const over=sp-vt,slide=Math.abs(vd);c.throttle=over<-.4?1:over<.7?.5:0;c.brake=over>1.1?clamp(over*.22,.12,1):0;c.hand=0;
  // the handbrake: a pull as the corner comes, until the tail is round, then the power back on
  const h=r.hb[at(i+Math.round(sp*.05))]||r.hb[i];if(h&&sp>8&&!e.lost&&e.off<6&&e.fin==null){const to=wrapPi(y2-v.yaw)*h,sl=-vd*h;if(!e.hbk&&to>.5&&sl<.34&&over<4.5)e.hbk=.5;if(e.hbk){if(to<.32||sl>.5)e.hbk=0;else{c.hand=1;c.brake=0;c.steer=h;c.throttle=v.spec.fs===1?.8:.3}}}else e.hbk=0;if(e.hbk)e.hbk=Math.max(0,e.hbk-dt);
  if(!c.hand&&slide>.5)c.throttle*=.6;if(v.spec.fs===0&&Math.max(v.wheels[2].sl,v.wheels[3].sl)>2.4)c.throttle*=.55;
  // too close to somebody's rear corner: off the power, no handbrake, and not another inch towards him
  if(e.yl){c.hand=0;e.hbk=0;c.throttle=Math.min(c.throttle,.25);c.steer=e.yl>0?Math.min(c.steer,c.steer*.4-.12):Math.max(c.steer,c.steer*.4+.12)}
  recover(v,e,race,dt,hx,n,sp)}
// Round a car somebody is really driving. A nudge behind his rear wheel turns him round, so: no part of the road beside him is taken before there is
// room for it, whoever is only half alongside when a corner comes goes back behind him, and if he moves over he gets the room. Otherwise they are
// on his tail, look at both sides and go for whichever opens
const mq={want:0,lim:0,f:0};
function mind(v,o,e,r,at,i,cy,sy,lat,sp,want){const dx=o.pos.x-v.pos.x,dz=o.pos.z-v.pos.z;if(e.yl)e.yl=0;if(dx*dx+dz*dz>2500)return null;const A=v.spec,B=o.spec,f=dx*sy+dz*cy,s=dx*cy-dz*sy,os=o.v.x*sy+o.v.z*cy,ov=o.v.x*cy-o.v.z*sy,vv=v.v.x*cy-v.v.z*sy,L=(A.zF-A.zR+B.zF-B.zR)/2,ry=Math.atan2(sy,cy),
    // half of both widths, and how far a car that is sideways sticks out
    W=A.W+B.W+.1+Math.abs(Math.sin(o.yaw-ry))*1.7+Math.abs(Math.sin(v.yaw-ry))*1.1,sd=s>=0?1:-1,next=Math.max(-2,(s+clamp((ov-vv)*.45,-1.6,1.6))*sd),gap=Math.min(Math.abs(s),next)-W,ol=lat+s,cl=sp-os;mq.want=want;mq.lim=1e9;mq.f=f;
  if(f<-L-.4||f>9+L+Math.max(0,cl)*2)return null;
  let K=0;for(let q=0;q<11;q++){const k=r.lk[at(i+q)];if(Math.abs(k)>Math.abs(K))K=k}const tight=Math.abs(K)>.022,off=W+.75;
  if(f<L+.5){ // beside him
    mq.want=s>0?Math.min(want,ol-off):Math.max(want,ol+off);
    if(f>.9){/* the front of one beside the back of the other: here is where it goes wrong */if(gap<.3){mq.lim=Math.max(4,os-(gap<0?3.5:1.6));if(gap<.05)e.yl=sd}else if(tight&&f>1.8&&gap<1.1)mq.lim=Math.max(5,os-1)}
    else if(f>-1.5&&(s>0?ol-off+.4<-r.lr[at(i+2)]:ol+off-.4>r.ll[at(i+2)]))mq.lim=Math.max(5,os-1.4); // no room for two
    return mq}
  // behind him: which side, and is it clear yet
  if(!e.pass||e.pw!==o){const hi=r.ll[at(i+4)],lo=-r.lr[at(i+4)],cn=tight?Math.sign(K):0,a=cn<0?-9:hi-(ol+off-.45),b=cn>0?-9:(ol-off+.45)-lo;e.pw=o;e.side=a<0&&b<0?null:a+clamp(K*30,-1,1)+(lat>ol?.6:0)>b+(lat<ol?.6:0)?Math.min(hi+.25,ol+off):Math.max(lo-.25,ol-off);e.pass=e.side==null?.2:1.1}
  else if(e.side!=null){/* he moves, and so does the way past him */const u=e.side>ol?1:-1;e.side=ol+u*Math.max(off,Math.abs(e.side-ol)>off?off:0)}
  if(e.side!=null)mq.want=e.side;
  // no overlap before it is clear: as close as the brakes allow and no closer
  if(gap<.35){const room=f-L-(.7+sp*.035);mq.lim=Math.max(3,room>0?os+Math.sqrt(2*4.2*room)*.85:os+room*1.5)}
  return mq}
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
  recover(v,e,race,dt,hx,n,sp)
}
// not getting anywhere: back off, and in the end be put back on the road a little further on
export function recover(v,e,race,dt,hx,n,sp){const r=race.route,c=v.ctl,at=s=>{const j=e.i+Math.round(s/3);return r.loop?j%(n-1):Math.min(j,n-1)};
  if(!(e.prog<=(e.pP??-1e9)+7)||e.fin!=null){e.pP=e.prog;e.pT=race.t}
  // recover when stuck, upside down, lost or getting nowhere
  const upY=1-2*(v.q.x*v.q.x+v.q.z*v.q.z);e.stuck=(sp<1.4||upY<.3||e.off>16)&&e.fin==null?(e.stuck||0)+dt:0;if(e.stuck>1.6&&e.stuck<3.4&&upY>.5&&e.off<9){c.throttle=0;c.brake=1;c.steer=-c.steer}
  if(e.stuck>3.6||race.t-e.pT>8){e.stuck=0;e.pP=e.prog;e.pT=race.t;e.rs=Math.abs(e.i-(e.ri??-99))<12?(e.rs||0)+4:1;e.ri=e.i;if(e.rs>1)e.i=at(3*e.rs);for(let q=0;q<9&&hx?.some(o=>o!==v&&Math.hypot(o.pos.x-r.pts[e.i][0],o.pos.z-r.pts[e.i][1])<6);q++)e.i=at(6);const g=r.pts[e.i],h=r.pts[Math.min(e.i+1,n-1)];const y=Math.atan2(h[0]-g[0],h[1]-g[1]),o=race.rush?3.1:0;v.reset(g[0]-Math.cos(y)*o,g[1]+Math.sin(y)*o,y,g[2]===undefined?g[2]:g[2]+1)}
}
// The pace of the others in a race against somebody alone. How fast he really is comes out of how long he needs for the same bits of road, compared
// with them (the middle one of the last dozen, so that one mistake does not count). Whoever is in front of him drives a little slower than that, the
// further ahead the more, so that he can always be caught. Whoever is behind comes after him a little faster
const BIT=60;
export function keepNear(race,ais,me,dt,{duel=0,rush=0}={}){const t=race.t,P=race.pc||(race.pc={me:[],s:[],t});if(t<P.t-.02){/* rewound */P.me=[];for(const a of ais)a.e.pc=[]}P.t=t;const mark=(A,e,x)=>{const k=Math.floor(e.prog/BIT);if(t>0&&e.fin==null&&k>=0&&A[k]===undefined){A[k]=x;return k}return-1};
  const km=mark(P.me,me,t),took=(k)=>P.me[k]-P.me[k-1],judge=(q,k)=>{const a=q[k],b=q[k-1];if(!a||!b||!(took(k)>.5)||a.w||b.w||k<3)return;P.s.push(clamp(a.b*(a.t-b.t)/took(k),.5,1.5));if(P.s.length>12)P.s.shift();const z=P.s.slice().sort((x,y)=>x-y);P.pb=z[z.length>>1];me.pb=P.pb};
  for(const a of ais){const e=a.e,v=e.veh,Q=e.pc||(e.pc=[]),g=e.prog-me.prog;/* held up, lost or put back: that says nothing about his own pace */if(e.lost||e.pass||e.stuck>.5||e.yl)e.hu=1;const k=mark(Q,e,{t,b:e.band??1,w:e.hu});if(k>=0){e.hu=0;judge(Q,k)}if(km>0)judge(Q,km);
    let to=1;if(e.fin==null&&me.fin==null){const pb=P.s.length>3?P.pb:null;
      if(g>0){const m=clamp((g-6)/85,0,1),far=clamp((g-120)/200,0,1);to=(pb??1.0)*(1-(duel?.022:.03)-(rush?.05:duel?.075:.095)*m-(rush?.04:.10)*far);to=clamp(to,rush?.90:.66,pb==null?1-.09*m:1.0)}
      else{const m=clamp(-g/60,0,1);to=clamp((pb??1)*(1.06+(rush?.2:.10)*m),.8,1+(rush?.2:duel?.10:.12)*(pb==null?m:Math.max(.55,m)))}}
    e.band=(e.band??1)+clamp(to-(e.band??1),-1,1)*Math.min(1,dt*1.1)}}
