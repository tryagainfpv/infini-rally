// Other rally cars out on the lanes in free drive. A small pool of full-physics cars that wander the road network near
// the player, sometimes in pairs, and move somewhere new once nobody can see them.
import * as THREE from 'three';
import {W,heightBase,nearestRoad,forestAt,roadKind,roadAsph,halfW,obstaclesNear,buildRoute} from './world.js';
import {CARS,ORDER} from './specs.js';
import {CarModel} from './cars.js';
import {Vehicle,wx} from './physics.js';
import {roughRoute,paceRoute,aiDrive,locate} from './race.js';
import {clamp,wrapPi} from './util.js';
import {deckAt} from './deck.js';
const R=Math.random,H=.15,NT=19,PX=new Float32Array(NT),PZ=new Float32Array(NT),PY=new Float32Array(NT),PS=new Float32Array(NT),PV=new Float32Array(NT),ob=[];
export class Roam{
  constructor(gfx){this.gfx=gfx;this.pool=[];this.cars=[];this.on=false;this.t=0;this.q=0}
  set(on,me){if(on===this.on)return;this.on=on;if(!on){for(const c of this.pool)c.m.root.visible=false;this.cars=[];return}
    const n=[3,4,5][this.gfx.q]??4,ks=ORDER.filter(k=>k!==me.key).sort(()=>R()-.5);while(this.pool.length<n){const k=ks[this.pool.length%ks.length],v=new Vehicle(CARS[k],k),m=new CarModel(k,CARS[k],Math.floor(R()*6),this.gfx,1024);v.repair();this.gfx.scene.add(m.root);m.root.visible=false;this.pool.push({k,veh:v,m,e:{},race:{route:null,t:9,state:'run'},live:false})}
    for(const c of this.pool)c.live=false;this.cars=[];this.q=.2}
  // a run along the lanes from an edge, always carrying on forward, bending back toward the player when it strays
  wander(ei,dir,me,len=2600){const pts=[],E=W.edges;let e=E[ei],L=0,seen=new Set;for(let q=0;q<60&&L<len;q++){const P=dir>0?e.pts:e.pts.slice().reverse();for(let i=pts.length?1:0;i<P.length;i++)pts.push([P[i][0],P[i][1],P[i][2]]);L+=e.len;seen.add(ei);const n=dir>0?e.b:e.a,o=pts.at(-1),b=pts.at(-4)||pts[0],hd=Math.atan2(o[0]-b[0],o[1]-b[1]),C=[];
      for(const id of W.nodes[n].e){const x=E[id];if(id===ei||x.a===x.b||x.site)continue;const d=x.a===n?1:-1,p=d>0?x.pts:x.pts.slice(-5).reverse(),k=p[Math.min(4,p.length-1)],turn=Math.abs(wrapPi(Math.atan2(k[0]-o[0],k[1]-o[1])-hd));if(turn>1.95)continue;const z=d>0?x.pts.at(-1):x.pts[0],far=Math.hypot(z[0]-me.x,z[1]-me.z),now=Math.hypot(o[0]-me.x,o[1]-me.z);C.push([id,d,(x.asph===2?-3:x.asph===0?.7:0)+(seen.has(id)?-2.5:0)-turn*.25+(now>420?(now-far)/350:0)+R()*1.3])}
      if(!C.length)break;C.sort((a,b)=>b[2]-a[2]);[ei,dir]=C[0];e=E[ei]}
    if(pts.length<30)return null;const r=roughRoute(pts);r.last=[ei,dir];return r}
  // a run that goes right past where the player is, or is about to be, and on out the other side
  cross(x,z,tgt,hd){for(let t=0;t<3;t++){const a=R()*6.283,d=500+R()*500,far=nearestRoad(tgt.x+Math.sin(a)*d,tgt.z+Math.cos(a)*d),e=W.edges[far.e];if(e.site||e.asph===2&&!e.av)continue;const r=buildRoute([[x,z],[tgt.x,tgt.z],[far.x,far.z]],false);if(!r||r.turns.length||r.pts.length<90||r.len>3200)continue;const P=r.pts;if(hd!==undefined&&Math.cos(Math.atan2(P[6][0]-P[0][0],P[6][1]-P[0][1])-hd)<.5)continue;let hw=0;for(let i=0;i<P.length;i+=4)if(roadKind(P[i][0],P[i][1])>1.6)hw++;if(hw>9)continue;const n=P.length-1,y=Math.atan2(P[n][0]-P[n-4][0],P[n][1]-P[n-4][1]);r.last=[far.e,Math.cos(y-far.yaw)>0?1:-1];return paceRoute(r)}return null}
  // can the camera see this spot? Hills and woods count as cover
  seen(x,z){const c=this.gfx.cam.position,d=Math.hypot(x-c.x,z-c.z);if(d>620)return false;const f=this.gfx.cam.getWorldDirection(this.f||(this.f=new THREE.Vector3)),dot=((x-c.x)*f.x+(z-c.z)*f.z)/Math.max(1,d);if(d>90&&dot<.1)return false;const y=heightBase(x,z)+1.2;let wood=0;for(let i=1;i<24;i++){const u=i/24,X=c.x+(x-c.x)*u,Z=c.z+(z-c.z)*u,h=heightBase(X,Z);if(h>c.y+(y-c.y)*u)return false;if(forestAt(X,Z)>.4&&h+9>c.y+(y-c.y)*u)wood+=d/24}return wood<70}
  // put a car back into the world out of sight, already moving
  spawn(c,me,with_){let r,i,P;if(with_){r=with_.race.route;i=with_.e.i-11;if(i<2)return false;P=r.pts}else{let ok=false,tries=0;for(let t=0;t<26&&!ok;t++){const an=R()*6.283,rd=180+R()*560,nr=nearestRoad(me.pos.x+Math.sin(an)*rd,me.pos.z+Math.cos(an)*rd),ei=nr.e,e=W.edges[ei];if(e.site||e.asph===2&&!e.av||e.a===e.b)continue;const j=nr.i,p=e.pts[j],d=Math.hypot(p[0]-me.pos.x,p[1]-me.pos.z);if(d<170||d>760||this.seen(p[0],p[1])||this.cars.some(o=>Math.hypot(o.veh.pos.x-p[0],o.veh.pos.z-p[1])<140))continue;
        // half of them aim at the road ahead of the player, so paths cross
        const tgt={x:me.pos.x+me.v.x*13+(R()-.5)*60,z:me.pos.z+me.v.z*13+(R()-.5)*60};const near=t<14&&R()<.75&&(tries++)<2&&this.cross(p[0],p[1],tgt);if(near){r=near;P=r.pts;i=2;ok=true;continue}const q=[1,-1].map(d=>{const z=d>0?e.pts.at(-1):e.pts[0];return[d,Math.hypot(z[0]-tgt.x,z[1]-tgt.z)]}).sort((a,b)=>a[1]-b[1]);r=this.wander(ei,q[0][0],tgt);if(!r)continue;i=q[0][0]>0?j:e.pts.length-1-j;i=clamp(i,2,r.pts.length-20);ok=r.pts.length>40;P=r.pts}if(!ok)return false}
    const a=P[i],b=P[i+1],y=Math.atan2(b[0]-a[0],b[1]-a[1]),v=c.veh,s=Math.min(r.v[i]*.8,20);v.repair();c.m.restore(null);c.m.dn=c.m.ver=0;c.m.vs?.clear();v.reset(a[0],a[1],y,a[2]===undefined?a[2]:a[2]+1);v.v.set(Math.sin(y)*s,0,Math.cos(y)*s);for(const w of v.wheels)w.om=s/v.spec.R;v.pp=null;v.assist.auto=true;c.e={i,lane:0,lt:with_?.6:0,skill:with_?with_.e.skill:.80+R()*.16,fin:null,prog:r.s[i]};c.race={route:r,t:9,state:'run'};c.live=true;c.hid=0;c.bad=0;c.m.root.visible=true;this.cars=this.pool.filter(q=>q.live);return true}
  // every physics tick
  tick(dt,me,hx){if(!this.on)return;this.q-=dt;if(this.q<0){this.q=.35;const c=this.pool.find(q=>!q.live);if(c){const pal=R()<.3&&this.cars.find(o=>o.e.i>30&&!this.seen(...o.race.route.pts[o.e.i-11])&&!this.cars.some(q=>q!==o&&q.race.route===o.race.route));this.spawn(c,me,pal||null)}
      for(const o of this.cars){const v=o.veh,d=Math.hypot(v.pos.x-me.pos.x,v.pos.z-me.pos.z),r=o.race.route;o.vis=d<620&&this.seen(v.pos.x,v.pos.z);if(!o.vis&&(d>900||o.bad>4||v.dmg&&v.dmg.engine>.8)){o.live=false;o.m.root.visible=false}
        else if(r.len-r.s[o.e.i]<320){const[ei,dir]=r.last,nx=R()<.6&&(o.nt=(o.nt||0)+1)<4?this.cross(v.pos.x,v.pos.z,{x:me.pos.x+me.v.x*10,z:me.pos.z+me.v.z*10},v.yaw):null,n=nx||this.wander(ei,dir,me.pos);if(n){o.nt=0;const st={i:0};let b=1e9;for(let i=0;i<n.pts.length;i++){const q=Math.hypot(n.pts[i][0]-v.pos.x,n.pts[i][1]-v.pos.z);if(q<b){b=q;st.i=i}}
            // already on the last road: carry on from here. Otherwise splice what is left of the old run onto the new one
            let P;if(b<12)P=n.pts.slice(Math.max(0,st.i-1));else{const cut=n.pts[0];let j=o.e.i;for(let i=o.e.i,m=1e9;i<r.pts.length;i++){const q=Math.hypot(r.pts[i][0]-cut[0],r.pts[i][1]-cut[1]);if(q<m){m=q;j=i}}P=[...r.pts.slice(o.e.i,j),...n.pts]}const x=roughRoute(P);x.last=n.last;o.race.route=x;o.e.i=0;o.e.pP=-1e9;o.race.t=9}}}
      this.cars=this.pool.filter(q=>q.live)}
    for(const c of this.cars){const v=c.veh,e=c.e;if(v.kin)continue;c.race.t+=dt;locate(c.race.route,e,v.pos.x,v.pos.z);e.prog=c.race.route.s[e.i];
      // in plain view a stuck car digs itself out instead of jumping back to the road
      if(c.vis){if((e.stuck||0)>3.4){e.stuck=1.5;c.bad++}e.pT=c.race.t}else if((e.stuck||0)>3)c.bad=9;if(((c.n=(c.n||0)+1)%10)===0)this.careful(c,me,hx);if(e.dodge&&(e.dodge.v<3||e.dodge.back))e.stuck=0;aiDrive(v,e,c.race,dt,hx);v.step()}}
  // Looking after everyone else on the road. Each driver plays the next few seconds forward for a handful of lines and speeds
  // against where the other cars are heading, and takes the calmest one that touches nobody.
  careful(c,me,hx){const v=c.veh,e=c.e,r=c.race.route,P=r.pts,n=P.length,sp=v.v.length(),px=v.pos.x,pz=v.pos.z,near=[];
    for(const o of hx)if(o!==v){const d=Math.hypot(o.pos.x-px,o.pos.z-pz);if(d<40+sp*3.4+o.v.length()*2.6&&Math.abs(o.pos.y-v.pos.y)<3.8)near.push(o)}
    if(!near.length){e.dodge=null;return}
    const yawAt=i=>{const a=P[clamp(i,0,n-2)],b=P[clamp(i,0,n-2)+1];return Math.atan2(b[0]-a[0],b[1]-a[1])},side=(i,x,z)=>{const y=yawAt(i);return(x-P[i][0])*Math.cos(y)-(z-P[i][1])*Math.sin(y)},y0=yawAt(e.i),lat0=side(e.i,px,pz),hw=deckAt(px,pz,v.pos.y)?.hw??halfW(roadKind(P[e.i][0],P[e.i][1])),edge=hw-.95,lv0=(()=>{const y=yawAt(e.i);return v.v.x*Math.cos(y)-v.v.z*Math.sin(y)})(),grip=(4.6+2.6*roadAsph(px,pz))*(1-.2*wx.wet),vr=Math.max(3,r.v[e.i]*e.skill);
    // who is on this road, how far off, and closing how fast. Lanes: left is positive, so meeting traffic keep to the negative side
    let cap=99,right=false,still=false;const T=[];for(const o of near){const q={o,x:o.pos.x,z:o.pos.z,vx:o.v.x,vz:o.v.z,w:clamp(o.w.y,-.9,.9),yw:o.yaw,hl:o.hz||2.1,hw:o.spec?.W||.9,L:(o.hz||2.1)+(v.hz||2.1),W:(o.spec?.W||.9)+v.spec.W,i:-1,mine:o===me?1:.55};T.push(q);let b=49;const i1=Math.min(n-2,e.i+Math.ceil((60+sp*4.5)/3));for(let i=Math.max(0,e.i-14);i<=i1;i++){const d=(P[i][0]-q.x)**2+(P[i][1]-q.z)**2;if(d<b){b=d;q.i=i}}
      if(q.i<0)continue;const y=yawAt(q.i);{const a=Math.abs(Math.cos(q.yw-y)),b=Math.abs(Math.sin(q.yw-y));q.W=q.hw*a+q.hl*b+v.spec.W;q.L=q.hw*b+q.hl*a+(v.hz||2.1)}const al=q.al=q.vx*Math.sin(y)+q.vz*Math.cos(y);q.lat=side(q.i,q.x,q.z);const gap=r.s[q.i]-r.s[e.i],free=gap-q.L-2;{const cl=sp-al,t=Math.abs(gap)/Math.max(1,gap>0?cl:-cl);q.near=gap*cl>0&&t<4.5;if(gap>0&&Math.abs(al)<1)still=true}if(gap>2){const cl=sp-al,E2=Math.abs(al)<2.5?hw+1.9:edge,room=Math.max(E2-q.lat,q.lat+E2); // widest gap past them, centre to centre
          if(al<-2){const t=gap/Math.max(1,cl);if(t<4.2){right=true;cap=Math.min(cap,Math.max(t<2.4?8:12,vr*(roadAsph(px,pz)>.5?.62:.5)))}}
          else if(room<q.W+.35){cap=Math.min(cap,Math.max(al*.96,0)+Math.sqrt(2*grip*.55*Math.max(0,free-8)))}
          else if(cl>3)cap=Math.min(cap,Math.max(al+7,7)+Math.sqrt(2*grip*.5*Math.max(0,free-3)))}
      else if(gap<-1&&-gap<30&&al>sp-2){right=true;if(Math.abs(q.lat-lat0)>q.W+.2)cap=Math.min(cap,Math.max(9,vr*.82))}} // someone quicker behind: move over
    const lanes=[0,-edge*.5,edge*.5,-edge,edge,-(hw-.25),hw-.25];lanes.push(-(hw+.45),hw+.45);if(sp<16)lanes.push(-(hw+.95),hw+.95);if(sp<9)lanes.push(-(hw+1.9),hw+1.9);const old=e.dodge,modes=[0,1,2,3];if(v.speed<2.5)modes.push(4);const top=Math.max(16,sp*.97,Math.min(sp+5,vr*1.08));let best=null,bc=1e9;
    for(const m of modes){let s=0,u=v.speed;const tgt=Math.min(vr,cap);for(let k=0;k<NT;k++){const a=m===0?(u<tgt?2.6:-grip*.7):m===1?-grip*.5:m===2?-grip*.92:m===3?4:-3;u=m===4?Math.max(-4,u+a*H):m===0?(a>0?Math.min(tgt,u+a*H):Math.max(tgt,u+a*H)):Math.max(0,Math.min(m===3?top:99,u+a*H));s+=u*H;PV[k]=u;const j=e.i+s/3,i=clamp(Math.floor(j),0,n-2),f=clamp(j-i,-6,1),y=yawAt(i);PX[k]=P[i][0]+(P[i+1][0]-P[i][0])*f;PZ[k]=P[i][1]+(P[i+1][1]-P[i][1])*f;PY[k]=y;PS[k]=s}
      for(const l of m===4?[lat0]:lanes){const a=Math.abs(l);let cost=(right?Math.max(0,l+edge)*.9:a*.35)+(a>edge+.05?1.2+(a-edge)*1.6+sp*.10:0)+[0,1.6,3.6,2.2,still?15:5][m]+(old?Math.min(1.5,Math.abs(l-old.lane)*.35)+(old.m===m?0:.5):0);// hold a side once it is chosen: never dive across somebody's bows
        for(const q of T)if(q.near&&m!==4){const d0=lat0-q.lat,d1=l-q.lat;if(Math.abs(d0)>.45&&d0*d1<0)cost+=150;if(c.sdO===q.o&&c.sd*d1<0)cost+=30;if(q.i>=0&&q.i<e.i&&(m===1||m===2))cost+=18}cost+=m===4?0:Math.max(0,Math.min(vr,7)-PV[NT-1])*(still?.8:.32)*(1+Math.min(6,(c.wait||0)*.6));if(cost>bc)continue;
        // off the edge only where there is nothing to hit
        if(a>edge+.3&&m!==4){let bad=false;for(let k=1;k<NT&&!bad;k+=3){const x=PX[k]+Math.cos(PY[k])*l,z=PZ[k]-Math.sin(PY[k])*l;obstaclesNear(x,z,3,ob);bad=ob.some(q=>!q.gone&&(q.box?Math.hypot(q.x-x,q.z-z)<Math.min(q.hx,q.hz)+1.5:Math.hypot(q.x-x,q.z-z)<(q.r||.3)+1.25))}if(bad)continue}
        let L=lat0,lv=lv0;for(let k=0;k<NT;k++){const t=(k+1)*H,V=Math.abs(PV[k]),mx=Math.min(3.4,V*.40),ay=Math.min(6.5,V*V/8+.1)*(k<2?.4:1)*H;lv=clamp(lv+clamp(clamp((l-L)*2,-mx,mx)-lv,-ay,ay),-mx-1,mx+1);L+=lv*H;const sy=Math.sin(PY[k]),cy=Math.cos(PY[k]),x=PX[k]+cy*L,z=PZ[k]-sy*L;
          for(const q of T){for(let h=0;h<2;h++){let ox,oz;if(h===0){const w=q.w*Math.min(t,1.2)*.5,a=Math.cos(w),b=Math.sin(w);ox=q.x+(q.vx*a+q.vz*b)*t;oz=q.z+(q.vz*a-q.vx*b)*t}else{if(q.i<0)break;const j=clamp(q.i+q.al*t/3,0,n-1.001),i=Math.floor(j),yy=yawAt(i),f=j-i;ox=P[i][0]+(P[Math.min(n-1,i+1)][0]-P[i][0])*f+Math.cos(yy)*q.lat;oz=P[i][1]+(P[Math.min(n-1,i+1)][1]-P[i][1])*f-Math.sin(yy)*q.lat}
            const dx=ox-x,dz=oz-z,gl=Math.abs(dx*sy+dz*cy)-q.L-.1,gw=Math.abs(dx*cy-dz*sy)-q.W-.06,g=Math.max(gl,gw);if(g<0){cost+=(220+(3-t)*70+Math.hypot(q.vx-PV[k]*sy,q.vz-PV[k]*cy)*5)*q.mine;break}else if(g<1.2)cost+=(1.2-g)*2.6*q.mine*.5}}if(cost>bc)break}
        if(cost<bc){bc=cost;best={lane:l,m}}}}
    if(!best){e.dodge=null;return}
    {const q=T.filter(q=>q.near).sort((a,b)=>Math.abs(r.s[Math.max(0,a.i)]-r.s[e.i])-Math.abs(r.s[Math.max(0,b.i)]-r.s[e.i]))[0];if(!q)c.sdO=null;else if(c.sdO!==q.o&&best.m!==4&&Math.abs(best.lane-q.lat)>.5){c.sdO=q.o;c.sd=Math.sign(best.lane-q.lat)}}
    // no clean way out: shed all the speed there is, unless the trouble is coming from behind
    if(bc>200&&best.m!==4&&best.m!==2&&!T.some(q=>q.near&&q.i>=0&&q.i<e.i))best.m=2;
    e.dodge={lane:best.m===4?lat0:best.lane,m:best.m,v:best.m===0?Math.min(vr,cap):best.m===1?Math.max(0,sp-grip*.5*.35):best.m===2?0:best.m===3?top:0,hard:best.m===2&&sp>1.5,back:best.m===4,go:best.m===3&&sp<top};
    // giving way is not being stuck
    if(e.dodge.v<3||best.m===4||cap<3){e.stuck=0;e.pT=c.race.t;c.wait=(c.wait||0)+1/30;if(!c.vis&&c.wait>12)c.bad=9}else c.wait=Math.max(0,(c.wait||0)-1/60)}
  save(){return this.pool.map(c=>c.live?[c.race.route,c.e.i,c.veh.save(),c.m.ver||0]:null)}
  load(a){if(!a||!this.on)return;a.forEach((s,i)=>{const c=this.pool[i];if(!c||!s||!c.live||c.race.route!==s[0])return;c.e.i=s[1];c.e.stuck=0;c.e.pP=-1e9;c.veh.load(s[2]);c.m.unmark(s[3]);c.veh.events.length=0})}
}
