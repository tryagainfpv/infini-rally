// A driver's first ten minutes: an FPV drone that drops out of the sky and into the driving seat, a voice on the radio, the calls, a real
// hairpin on a rally road, a crash that is taken back, a first race set up on the map, and a parking space at the car meet.
// The script reads top to bottom in run(). It waits on game time, never on the clock, so pausing pauses all of it.
import * as THREE from 'three';
import {W,WATER,groundHeight,heightBase,normalAt,nearestRoad,roadAsph,obstaclesNear} from './world.js';
import {CARS,ORDER} from './specs.js';
import {CarModel} from './cars.js';
import {Vehicle,kinematic,DT} from './physics.js';
import {prepRoute} from './race.js';
import {HOST} from './hostlines.js';
import {Leash} from './leash.js';
import {U} from './gfx.js';
import {clamp,lerp,sstep,wrapPi} from './util.js';
const TOP=12,HIGH=1650,climb=q=>q<.12?q*q/.2016:q<.8?(q-.06)/.84:1-(1-q)*(1-q)/.336; // seconds and metres of the last shot, and its easing
const $=id=>document.getElementById(id),V3=THREE.Vector3,TAU=Math.PI*2,FPV=15.4,END=18,
  // the road of the lesson: along the highway from here, first right, up the lane, on to the dirt, round this hairpin, then on to the speedway
  FROM=[.2],HAIR=[-782,-335],LEAD=1240;
const a=new V3,b=new V3,c=new V3,n=new V3,qa=new THREE.Quaternion,qb=new THREE.Quaternion,mx=new THREE.Matrix4;
// the drone's line round the car: time, angle from straight behind, distance, height. Out wide, down one side, across the bows, up the other side, over, and in
const LINE=[[0,.10,92,125],[1.7,.06,74,104],[3.7,.16,36,46],[5.3,.55,13.5,8.4],[6.8,1.5,7.6,2.6],[8.4,2.95,8.7,2.3],[10,4.4,6.6,3.6],[11.5,5.7,9.2,7.4],[12.9,6.2,12.4,9],[14.3,TAU,8.4,4.5],[15.4,TAU,5.6,1.7],[18,TAU,5.5,1.55]];
const curve=(t,k)=>{const L=LINE;let i=0;while(i<L.length-2&&L[i+1][0]<=t)i++;const p=L[Math.max(0,i-1)],q=L[i],r=L[i+1],s=L[Math.min(L.length-1,i+2)],h=r[0]-q[0],u=clamp((t-q[0])/h,0,1),m0=(r[k]-p[k])/Math.max(.1,r[0]-p[0])*h,m1=(s[k]-q[k])/Math.max(.1,s[0]-q[0])*h,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*q[k]+(u3-2*u2+u)*m0+(3*u2-2*u3)*r[k]+(u3-u2)*m1};
const flow=(t,k)=>{let s=0,w=0;for(let i=-4;i<=4;i++){const g=1-Math.abs(i)/5;s+=curve(clamp(t+i*.11,0,END),k)*g;w+=g}return s/w};
export const drone=t=>[flow(t,1),flow(t,2),flow(t,3)];
export class Tutorial{
  constructor(A){this.A=A;this.on=false;this.raw=null}
  // the recording is fetched as soon as somebody picks a new driver, long before the first word
  preload(){if(!this.raw)this.raw=fetch('./audio/host.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(()=>{this.raw=null;return null});return this.raw}
  // ---------------------------------------------------------------- the lesson's road as a line
  // the stage from the highway to the speedway, cut into even steps, with where to be on it: right-hand lane on tarmac, the middle on dirt
  lay(){const T=W.track,R=this.A.traf.path,k=Math.round(R.N*FROM[0]),g=T.to(12,133);const q=prepRoute([[R.X[k],R.Z[k]],HAIR,g],false);if(!q)throw Error('no lesson road');this.route=q;
    const st=2.5,N=Math.floor(q.len/st),P=this.P={st,N,L:N*st,X:new Float32Array(N),Z:new Float32Array(N),Y:new Float32Array(N),V:new Float32Array(N),W:new Float32Array(N)},on=i=>{let d=1e9;for(let j=0;j<R.N;j++)d=Math.min(d,(R.X[j]-P.X[i])**2+(R.Z[j]-P.Z[i])**2);return d<81};
    for(let i=0,j=0;i<N;i++){const t=i*st;while(q.s[j+1]<t)j++;const u=(t-q.s[j])/(q.s[j+1]-q.s[j]);P.X[i]=lerp(q.pts[j][0],q.pts[j+1][0],u);P.Z[i]=lerp(q.pts[j][1],q.pts[j+1][1],u);P.V[i]=lerp(q.v[j],q.v[j+1],u)}
    for(let i=0;i<N;i++){const a=Math.max(0,i-1),b=Math.min(N-1,i+1);P.Y[i]=Math.atan2(P.X[b]-P.X[a],P.Z[b]-P.Z[a])}
    let e=0;while(e<N&&on(e))e+=2;this.sExit=e*st;let d=e;while(d<N&&roadAsph(P.X[d],P.Z[d])>.5)d++;this.sDirt=d*st;
    for(let i=0;i<N;i++)P.W[i]=i<e?-4.4:i<d?-1.3:0;for(let z=0;z<3;z++){const o=P.W.slice();for(let i=0;i<N;i++){let a=0,c=0;for(let j=Math.max(0,i-6);j<=Math.min(N-1,i+6);j++){a+=o[j];c++}P.W[i]=a/c}}
    const s0=q.s[q.pts.reduce((m,p,i)=>Math.hypot(p[0]-HAIR[0],p[1]-HAIR[1])<Math.hypot(q.pts[m][0]-HAIR[0],q.pts[m][1]-HAIR[1])?i:m,0)];const h=this.hair=q.notes.reduce((m,n)=>Math.abs((n.s+n.e)/2-s0)<Math.abs((m.s+m.e)/2-s0)?n:m);this.pin=q.pts[Math.round((h.s+h.e)/6)];
    // the crash: the first bend after it with thick woods on the outside
    let best=null;for(let u=h.e+50;u<h.e+330;u+=st){const i=Math.round(u/st),y=P.Y[i];if(roadAsph(P.X[i],P.Z[i])>.5)continue;const K=wrapPi(P.Y[i+5]-P.Y[i-1])/(6*st);for(const sd of[1,-1]){let t=0,bx=0;for(let f=6;f<30;f+=6)for(let l=7;l<25;l+=5)for(const o of obstaclesNear(P.X[i]+Math.cos(y)*l*sd+Math.sin(y)*f,P.Z[i]-Math.sin(y)*l*sd+Math.cos(y)*f,2.5,[])){if(o.tree)t++;if(o.box)bx++}
      const x=P.X[i]+Math.cos(y)*16*sd+Math.sin(y)*14,z=P.Z[i]-Math.sin(y)*16*sd+Math.cos(y)*14,v=Math.min(t,60)-bx*3-Math.abs(groundHeight(x,z)-groundHeight(P.X[i],P.Z[i]))*4+(K*sd<-.006?25:0)-(u-h.e)*.06;if(!best||v>best.v)best={v,s:u,sd}}}this.spot=best}
  idx(s){return clamp(s/this.P.st,0,this.P.N-1.001)}
  lane(s){return this.P.W[Math.round(this.idx(s))]}
  pt(s,lat,o){const P=this.P,f=this.idx(s),i=Math.floor(f),j=i+1,u=f-i,y=P.Y[i]+wrapPi(P.Y[j]-P.Y[i])*u,m=Math.max(0,s-(P.N-1)*P.st)+Math.min(0,s);o.set(lerp(P.X[i],P.X[j],u)+Math.cos(y)*lat+Math.sin(y)*m,0,lerp(P.Z[i],P.Z[j],u)-Math.sin(y)*lat+Math.cos(y)*m);o.yaw=y;return o}
  where(first){const P=this.P,p=this.A.me().pos;let bd=1e9,bi=0;const at=first?0:Math.floor(this.idx(this.s)),a0=first?0:Math.max(0,at-14),b0=first?P.N-1:Math.min(P.N-1,at+30);for(let i=a0;i<=b0;i++){const d=(P.X[i]-p.x)**2+(P.Z[i]-p.z)**2+(first?0:Math.abs(i-at)*.1);if(d<bd){bd=d;bi=i}}
    const y=P.Y[bi],dx=p.x-P.X[bi],dz=p.z-P.Z[bi];this.i=bi;this.s=bi*P.st+dx*Math.sin(y)+dz*Math.cos(y);this.lat=dx*Math.cos(y)-dz*Math.sin(y);this.off=Math.hypot(dx,dz);this.yaw=y}
  ahead(s){return s-this.s}
  // ---------------------------------------------------------------- in
  start(){const A=this.A,G=A.G;A.stopDemo();A.endRace(true);this.on=true;G.tut=this;this.dead=false;this.lay();this.leash=new Leash;this.told=false;this.plan=null;this.called=new Set;this.waits=[];this.ch=0;this.line=null;this.src=null;this.t=0;this.shot='';this.stage='open';this.ctrl='auto';this.done=false;this.car=false;this.own=null;this.onClk=null;this.way=null;this.each=null;this.gf=0;this.ro=0;this.hitT=0;this.fast=0;this.askWas=null;this.traffic=false;this.crashed=false;this.state='';this.eat=false;this.u=null;this.mark=null;this.okay='';this.lim=0;this.fade=0;this.route=this.route;this.fadeTo=1;this.fadeV=1/1.6;this.parked=[];
    this.car0=A.me().key;this.preload();A.snd.start();A.setWorld('Morning',0,1);A.setCar('kestrel',0,0,0);const m=A.me();m.assist.auto=true;G.cam=0;A.radio.met=true;
    this.s=Math.max(10,this.sExit-LEAD);this.pt(this.s,this.lane(this.s),a);m.reset(a.x,a.z,a.yaw);this.go(25);this.where(true);this.sf=this.s;this.yf=m.pos.y;
    // cars coming the other way only, and none near the drone
    const R=A.traf.path;let k=0,kd=1e9;for(let i=0;i<R.N;i++){const d=Math.hypot(R.X[i]-m.pos.x,R.Z[i]-m.pos.z);if(d<kd){kd=d;k=i}}const way=Math.cos(R.Y[k]-a.yaw)>0?1:-1;A.traf.set(false);this.traffic=true;A.traf.set(true);A.traf.cars=A.traf.cars.filter(q=>q.dir!==way&&Math.hypot(q.pos.x-m.pos.x,q.pos.z-m.pos.z)>1000);
    A.hist().length=0;A.setMode('drive');this.cine(true);this.run().catch(e=>{if(e!==0){console.error(e);if(this.on)this.finish()}})}
  go(v){const m=this.A.me(),y=m.yaw;m.v.set(Math.sin(y)*v,0,Math.cos(y)*v);for(const w of m.wheels)w.om=v/m.spec.R;m.pp=m.pq=null;this.A.cams.snap=true}
  // ---------------------------------------------------------------- the script
  async run(){const A=this.A,sp=()=>A.me().v.length(),h=this.hair,near=(s,d)=>()=>this.ahead(s)<d;
    this.shot='fpv';this.t=0;await this.sleep(FPV);
    // the drone is now exactly where the driving camera is
    this.shot='';this.cine(false);this.stage='drive';this.ctrl='assist';
    // the welcome and the calls, on the highway. The car is held back just enough that the talk is over by the exit
    this.keep(this.sExit-150,['w1','w2','c1','c2','c3']);await this.sleep(.4);await this.say('w1');this.ask({key:['W','A','D'],pad:['RT','Left stick'],touch:[]},{key:'Drive and steer',pad:'Drive and steer',touch:'Gas and steering are under your thumbs'});await this.say('w2');this.ask();
    this.cards([[1,4],[0,2]]);await this.say('c1');this.cards([[0,6]]);await this.say('c2');this.cards([[1,1]]);await this.say('c3');this.cards();
    // off the highway
    await this.until(near(this.sExit,230));this.far=()=>this.ahead(this.sExit);this.cards([[0,1]],'Turn off');this.say('x1');await this.until(near(this.sExit,-14));this.cards();this.plan=null;this.lim=0;this.live=true;
    // on to the dirt, and the hairpin explained on the way to it
    await this.until(near(this.sDirt,-50));this.live=false;this.keep(h.s-95,['x2','b1','h1']);this.far=()=>this.ahead(h.s);this.cards([[h.left,0]]);await this.say('x2');await this.say('b1');await this.say('h1');
    await this.until(near(h.s,74));this.plan=null;this.lim=0;this.ask({key:['S'],pad:['LT'],touch:[]},{key:'Brake',pad:'Brake',touch:'Brake'});if(sp()>8)this.say('b2');await this.until(()=>this.ahead(h.s)<20||sp()<6);
    let held=0;this.each=dt=>{if(this.u?.hand>.5&&sp()>3)held+=dt};await this.until(near(h.s,24));this.ask({key:[h.left?'A':'D','Space'],pad:['Left stick','A'],touch:[]},{key:'Turn, and pull the handbrake',pad:'Turn, and pull the handbrake',touch:'Turn, and pull the handbrake'});this.say('h0');await this.until(near(h.e,8));this.each=null;this.ask();this.cards();this.far=null;this.pin=null;
    if(this.crashed)await this.say(held>.12?'h2':'h3');else await this.spill(held>.12?'h2':'h3');
    this.stage='after';this.live=true;this.lim=0;await this.sleep(2.5);this.live=false;this.cards();await this.pickRace()}
  // hold the car back so that these lines are finished by the time it gets there
  keep(s,ids){this.plan={s,ids:ids.slice()};this.lim=1}
  get talk(){let t=0;for(const id of this.plan?.ids||[])t+=HOST[id][1]+.35;if(this.line&&this.plan?.ids.includes(this.line.id))t-=this.line.t;return t}
  // off the road and into the trees, whatever the driver does about it
  async spill(first){const A=this.A,m=A.me(),near=this.spot;this.stage='bend';this.own=null;this.keep(near.s-25,[first,'s1']);const gone=()=>this.own!=null;
    await this.either(this.say(first),gone);if(!gone())this.say('s1');await this.until(()=>gone()||this.ahead(near.s)<34);this.plan=null;this.lim=0;
    if(!gone()){this.ctrl='auto';this.fast=17}await this.until(()=>gone()||this.ahead(near.s)<2,12);this.crashed=true;if(gone()){this.trig=this.own;this.hush();this.ctrl='lock';await this.sleep(1.4);return this.takeBack()}this.trig=A.G.clk;this.ctrl='skid';this.kt=0;this.hitT=0;this.say('s2');
    await this.until(()=>this.hitT>.1&&this.kt>.8&&m.v.length()<2.5||this.kt>5.5);this.ctrl='lock';await this.sleep(.8);await this.takeBack()}
  either(p,f){return Promise.race([p,this.until(f)])}
  async takeBack(){const A=this.A;await this.say('r0');this.state='rewind';this.ask({key:['R'],pad:['LB'],touch:['Hold here']},{key:'Hold to rewind',pad:'Hold to rewind',touch:'to rewind'},'rw');this.say('r1');
    await this.until(()=>A.G.clk<=this.trig-1.4||A.hist().length<4);this.state='';this.eat=true;this.ask();this.ctrl='assist';this.where(true);this.leash.clear();await this.say('r2');if(A.radio.keys()==='touch')A.toast('Later on, rewind is in the pause menu.',5)}
  // the player got there first: a real crash is a better lesson than ours
  hit(dv){if(this.stage==='bend'&&!this.crashed&&dv>=7&&this.own==null){this.own=this.A.G.clk;return}if(this.crashed||this.ch||!['drive'].includes(this.stage)||dv<7)return;this.oops(this.A.G.clk)}
  async oops(clk){this.crashed=true;const L=this.line;this.hush();this.ch=1;this.trig=clk;const ask=this.askWas;this.ask();const was=this.ctrl;this.ctrl='lock';await this.sleep(1.5);await this.takeBack();this.ch=0;this.ctrl=was==='auto'?'auto':'assist';if(L){L.t=0;L.over=false;this.line=L}if(ask)this.ask(...ask)}
  // too far across country: back to where it left the road
  back(){const m=this.A.me(),s=this.leash.i*this.P.st,l=this.lane(s);this.pt(s,l,a);this.pt(s+2,l,b);this.A.putBack([a.x,a.z],[b.x,b.z]);this.where(true);this.leash.clear();this.A.leaving(0);this.told=false}
  async pickRace(){const A=this.A,G=A.G,M=G.M;await this.say('p1');this.say('p2');this.stage='map';await this.until(()=>!this.line||this.line.t>4.6||G.mode==='map');this.ask({key:['M'],pad:['View'],touch:['Tap here']},{key:'Open the map',pad:'Open the map',touch:'to open the map'},'KeyM');
    const T=W.track,f=nearestRoad(...T.to(12,133)),fin=[f.x,f.z];await this.until(()=>G.mode==='map');
    // from right here if the roads allow it, otherwise from the nearest place that joins up without turning round
    let st=null;for(let q=0;q<40&&!st;q++){const d=Math.ceil(q/2)*60*(q%2?1:-1);if(q){this.pt(Math.max(0,this.s+d),0,a)}else a.copy(A.me().pos);const r=nearestRoad(a.x,a.z),z=prepRoute([[r.x,r.z],fin],false);if(z&&!z.turns.length&&z.len>700)st=[r.x,r.z]}if(!st)st=[W.villages[0].x,W.villages[0].z];
    M.cps=[];M.loop=0;M.laps=1;M.fill=1;A.menu.sync();A.fit([st,fin]);A.reroute();
    const put={key:['Click'],pad:['Right stick','X'],touch:['Tap']},step=async(line,p,what,k)=>{this.say(line);this.mark=p;this.ask(put,{key:what,pad:'Move the cross there, then drop it',touch:what});await this.until(()=>M.cps.length>=k);this.mark=null};
    await step('m1',st,'the ring around your car',1);await step('m2',fin,'the ring at the racetrack',2);this.ask();await this.say('m6');
    const pick=async(line,id,t)=>{this.say(line);this.okay=id;this.glow(id);let hit=false;const f=e=>{const q=e.target.closest('#'+id+' button,#'+id);if(q&&this.ok(q))hit=true};document.addEventListener('click',f);this.ask({key:[],pad:['A'],touch:[]},{key:t,pad:t,touch:t});await this.until(()=>hit);document.removeEventListener('click',f)};
    this.only='0';await pick('m7','oloop','Choose Point to point');this.only=null;await pick('m3','oskill','Choose their pace');await pick('m4','mtime','Choose a time of day');this.say('m5');this.okay='mstart';this.glow('mstart');this.ask({key:[],pad:['A'],touch:[]},{key:'Start the race',pad:'Start the race',touch:'Start the race'});
    await this.until(()=>G.race&&!G.demo);this.stage='race';this.route=null;this.live=false;this.cards();this.okay='';this.glow();this.ask();this.traffic=false;this.ctrl='free';await this.until(()=>this.done);await this.meet()}
  // ---------------------------------------------------------------- the car meet
  async meet(){const A=this.A,G=A.G,T=W.track,m=A.me();this.fadeTo=0;this.fadeV=1.7;await this.sleep(.7);this.hush();const ks=G.ais.map(q=>[q.veh.key,q.m.liv]);A.endRace(true);this.stage='meet';this.ctrl='lock';this.cine(true);
    while(ks.length<5)ks.push([ORDER[ks.length+2],1]);const more=ORDER.filter(k=>k!==m.key&&!ks.some(q=>q[0]===k)).slice(0,4),mine=3;let j=0;
    const add=(k,l,x,z,y)=>{const v=new Vehicle(CARS[k],k),o=new CarModel(k,CARS[k],l%6||0,A.gfx,1024);v.repair();v.reset(x,z,y);v.ctl.hand=1;for(let i=0;i<50;i++)v.step();v.events.length=0;v.yawC=v.yaw;A.gfx.scene.add(o.root);o.pose(v);this.parked.push({veh:v,m:o})};
    W.bays.forEach((q,i)=>{if(i!==mine&&ks[j]){add(...ks[j],q.x,q.z,q.yaw);j++}});const spare=[[28.75,121],[34.25,121],[-11.75,121],[1.0,106.4]];more.forEach((k,i)=>{const[x,z]=T.to(...spare[i]);add(k,i+2,x,z,T.yaw+(i===3?0:Math.PI))});
    // and everybody else: every painted space has a car in it, but for ours and the way through to it
    const rows=[],used=[...W.bays.map(q=>T.uv(q.x,q.z)),...spare,...W.wrecks.map(q=>T.uv(q.x,q.z))];for(const[v,f]of[[101,1],[106.4,0],[121,1],[141,0],[146.5,1]])for(let u=v===121||v===101||v===141?-60.6:-60.6;u<86;u+=2.75){const w=u+(Math.random()-.5)*.24,q=v+(Math.random()-.5)*.6;if(v>130&&u>.5&&u<15.5||v===121&&u>6&&u<14.5||Math.random()<.05)continue;if(used.some(o=>Math.abs(o[0]-w)<2.35&&Math.abs(o[1]-q)<4.6))continue;const[x,z]=T.to(w,q);if(obstaclesNear(x,z,3,[]).some(o=>!o.gone&&Math.hypot(o.x-x,o.z-z)<(o.box?Math.hypot(o.hx,o.hz)+1:(o.r||.3)+1.05)))continue;rows.push([x,z,T.yaw+(f?Math.PI:0)+(Math.random()-.5)*.05])}
    A.traf.lay(rows);this.traffic=true;
    // the way in: the last of the road, the gate, and a gentle line to the empty space
    const B=W.bays[mine];m.repair();m.reset(B.x,B.z,B.yaw);m.ctl.hand=1;m.ctl.throttle=0;for(let i=0;i<50;i++)m.step();m.events.length=0;this.rest=m.pos.y-groundHeight(m.pos.x,m.pos.z);
    const gn=W.nodes.findIndex(q=>q.gate),e=W.edges.find(q=>!q.site&&(q.a===gn||q.b===gn));let L=[];if(e){const p=e.a===gn?e.pts.slice(0,11).reverse():e.pts.slice(-11);L=p.map(q=>[q[0],q[1]])}const bu=T.uv(B.x,B.z);L.push(T.to(8.4,146),T.to(lerp(8.6,bu[0],.35),139),T.to(lerp(8.6,bu[0],.85),131),T.to(bu[0],126),[B.x,B.z]);for(let q=0;q<4;q++){const o=[L[0]];for(let i=0;i<L.length-1;i++){const p=L[i],r=L[i+1];o.push([lerp(p[0],r[0],.25),lerp(p[1],r[1],.25)],[lerp(p[0],r[0],.75),lerp(p[1],r[1],.75)])}o.push(L.at(-1));L=o}
    const S=[0];for(let i=1;i<L.length;i++)S.push(S[i-1]+Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]));this.way={L,S,d:0,v:10.5,len:S.at(-1)};m.kin=true;m.pp=null;A.hist().length=0;this.roll(0);this.car=true;
    this.shot='gate';this.t=0;this.fadeTo=1;this.fadeV=1.8;this.say('e1');await this.until(()=>T.uv(m.pos.x,m.pos.z)[1]<140,12);this.shot='bay';this.t=0;await this.until(()=>this.way.v<=0,12);await this.sleep(.9);
    this.haze=U.uFogD.value;this.shot='away';this.t=0;await this.sleep(TOP-2.2);$('tlogo').classList.add('on');await this.sleep(.5);this.say('e2');await this.sleep(6);this.fadeTo=0;this.fadeV=.8;$('tlogo').classList.remove('on');await this.sleep(1.5);this.finish()}
  // the parking itself: along the line, easing off to stop on the mark
  roll(dt){const w=this.way,m=this.A.me();if(!w)return;const left=w.len-w.d,v0=w.v;w.v=left<.05?0:Math.min(10.5,Math.max(.35,Math.sqrt(2*2.5*left)-.12));w.d=Math.min(w.len,w.d+w.v*dt);const at=(d,o)=>{d=clamp(d,0,w.len);let i=0;while(i<w.S.length-2&&w.S[i+1]<d)i++;const u=clamp((d-w.S[i])/Math.max(1e-6,w.S[i+1]-w.S[i]),0,1);return o.set(lerp(w.L[i][0],w.L[i+1][0],u),0,lerp(w.L[i][1],w.L[i+1][1],u))};
    at(w.d,a);at(w.d+1.4,b);at(w.d-1.4,c);const B=W.bays[3],y=w.d+1.4>w.len?lerp(0,1,clamp((w.d-w.len+1.4)/1.4,0,1)):0,yaw=Math.atan2(b.x-c.x,b.z-c.z),ya=yaw+wrapPi(B.yaw-yaw)*y;at(w.d+2.6,b);m.st=clamp(wrapPi(Math.atan2(b.x-a.x,b.z-a.z)-ya)*1.6,-.5,.5)*(w.v>0?1:0);
    m.pos.set(a.x,groundHeight(a.x,a.z)+this.rest,a.z);normalAt(a.x,a.z,n);const br=dt?clamp((v0-w.v)/dt,0,4):0;qa.setFromUnitVectors(b.set(0,1,0),n);m.q.setFromAxisAngle(b.set(0,1,0),ya).premultiply(qa).multiply(qb.setFromAxisAngle(b.set(1,0,0),br*.006));m.v.set(Math.sin(ya)*w.v,0,Math.cos(ya)*w.v);m.thr=w.v>9?.25:0;m.ctl.hand=w.v?0:1;m.brk=br>.5?.5:0;m.gear=1;m.rpm=lerp(m.rpm||1000,900+w.v*330,.15);kinematic(m,dt);m.yawC=m.yaw}
  // ---------------------------------------------------------------- out
  finish(){if(!this.on)return;const A=this.A,G=A.G;if(this.haze){U.uFogD.value=this.haze;U.uEdge.value=0;this.haze=0}this.on=false;this.dead=true;this.hush();this.ask();this.cards();this.glow();for(const q of this.parked)q.m.dispose();this.parked=[];A.others.length=0;const m=A.me();m.kin=false;G.tut=null;this.cine(false);document.body.classList.remove('tutor');$('tlogo').classList.remove('on');A.gfx.pm.uniforms.uFade.value=1;A.traf.set(false);A.leaving(0);this.route=null;this.far=null;this.live=false;if(G.race)A.endRace(true);A.setCar(this.car0,W.bays[0].x,W.bays[0].z,W.bays[0].yaw);A.done();A.toTitle('home')}
  // ---------------------------------------------------------------- waiting, talking, showing
  until(f,max=1e9){return new Promise(res=>this.waits.push({f,max,t:0,ch:this.ch,res}))}
  sleep(s){return this.until(()=>false,s)}
  say(id){this.hush();const L=this.line={id,t:0,d:HOST[id][1],ch:this.ch};$('tutw').textContent=HOST[id][2];$('tuts').classList.remove('hide');return this.until(()=>L.over,60)}
  hush(){if(this.src){try{this.src.stop()}catch(e){}this.src=null}if(this.line)this.line.over=true;this.line=null;$('tuts').classList.add('hide')}
  cine(on){document.body.classList.toggle('cine',on);document.body.classList.add('tutor')}
  ask(k,t,act){const e=$('tutp');this.askWas=k?[k,t,act]:null;if(!k){e.classList.add('hide');this.A.touch.rw=0;return}this.drawAsk()}
  drawAsk(){if(!this.askWas)return;const[k,t,act]=this.askWas,d=this.A.radio.keys(),e=$('tutp');this.askD=d;e.textContent='';for(const q of k[d]||[]){const z=document.createElement('kbd');z.textContent=q;e.append(z)}e.append(document.createTextNode(t[d]));e.classList.toggle('tap',d==='touch'&&!!act);e.onpointerdown=d==='touch'&&act?ev=>{ev.preventDefault();if(act==='rw'){try{e.setPointerCapture(ev.pointerId)}catch(q){}this.A.touch.rw=1}else this.A.act(act)}:null;e.onpointerup=e.onpointercancel=()=>{this.A.touch.rw=0};e.classList.remove('hide')}
  cards(l,name){const e=$('tutc');e.textContent='';e.classList.toggle('hide',!l);for(const[left,g]of l||[]){const d=document.createElement('div');d.className='card';d.innerHTML=this.A.noteSvg({left:!!left,g});d.append(document.createTextNode(name||(g?(left?'Left ':'Right ')+g:'Hairpin')));d.append(document.createElement('small'));e.append(d)}this.cardS=null}
  // the next corner, called and shown as it will be in a race
  notes(){const v=this.A.me().v.length();let n=null;for(const q of this.route?.notes||[])if(q.e>this.s&&q.s-this.s<v*2.5+45){n=q;break}if(!n){if(this.cardS!==0){this.cards();this.cardS=0}this.far=null;return}if(this.cardS!==n.s){this.cards([[n.left,n.g]]);this.cardS=n.s}this.far=()=>n.s-this.s;if(!this.called.has(n)&&!this.line){this.called.add(n);this.A.say([(n.left?'l':'r')+Math.min(6,n.g)])}}
  glow(id){for(const e of document.querySelectorAll('.tutg'))e.classList.remove('tutg');if(!id)return;const e=$(id);e.classList.add('tutg');e.scrollIntoView({block:'center'});this.A.menu.aim(id==='mstart'?e:e.querySelector('button'))}
  // which controls on the map panel can be used just now
  ok(e){return this.stage!=='map'||this.A.G.mode!=='map'||!!this.okay&&!!e.closest('#'+this.okay)&&(!this.only||e.dataset.v===this.only)}
  // a checkpoint may only go where it is asked for, and lands exactly there
  cp(x,z,s){const p=this.mark;if(!p)return null;return Math.hypot(p[0]-x,p[1]-z)<Math.max(90,46/s)?p:null}
  // keys that work in each part
  allow(k){if(k==='Escape')return true;if(document.body.classList.contains('cine')||this.state)return false;if(k==='KeyM')return this.stage==='map';if(['KeyG','KeyF','KeyL','KeyK'].includes(k))return false;if(k==='KeyT'||k==='Backspace')return this.stage!=='bend';return true}
  // ---------------------------------------------------------------- every frame
  update(dt){const A=this.A,G=A.G;if(!this.on)return;if(G.mode==='pause'||G.mode==='title'){if(this.src){try{this.src.stop()}catch(e){}this.src=null}$('tut').classList.add('hide');return}$('tut').classList.remove('hide');$('tut').classList.toggle('onmap',G.mode==='map');
    this.t+=dt;if(this.askWas&&this.askD!==A.radio.keys())this.drawAsk();if(this.each&&!this.ch)this.each(dt);if(this.mark)G.M.redraw=true;if(this.live&&G.mode==='drive')this.notes();if(this.far){const d=this.far(),q=$('tutc').lastChild?.querySelector('small');if(q)q.textContent=d>12?Math.round(d/10)*10+' m':'now'}
    this.fade+=clamp(this.fadeTo-this.fade,-this.fadeV*dt,this.fadeV*dt);A.gfx.pm.uniforms.uFade.value=this.fade;
    const L=this.line;if(L){L.t+=dt;this.voice(L);if(L.t>=L.d+.25){L.over=true;if(this.plan)this.plan.ids=this.plan.ids.filter(q=>q!==L.id);if(this.src)this.src=null;this.line=null;$('tuts').classList.add('hide')}else if($('tutw').textContent!==HOST[L.id][2]){$('tutw').textContent=HOST[L.id][2];$('tuts').classList.remove('hide')}else $('tuts').classList.remove('hide')}
    if(this.car&&this.way)this.roll(dt);
    if(['open','drive','bend','after','map'].includes(this.stage)&&!this.state&&G.mode==='drive'){this.where();const m=A.me();this.sf+=m.v.length()*dt;this.sf+=(this.s-this.sf)*(1-Math.exp(-2.5*dt));this.yf=lerp(this.yf,m.pos.y,1-Math.exp(-3.5*dt));const sp=m.v.length();
      if(Math.abs(this.lat)<5)this.onClk=G.clk;
      if(!this.ch&&['free','assist'].includes(this.ctrl)){ // the same rule as in a race: wander off and you are put back
        const L=this.leash,o=L.tick(dt,this.off,this.i,i=>i*this.P.st,sp);/* stopped among the trees, too close in for the warning */this.jam=this.off>6&&sp<1.2&&this.crashed?(this.jam||0)+dt:0;if(o==='back'||this.jam>4){this.jam=0;this.leash.i=o==='back'?L.i:this.i;this.back()}else if(L.warn){this.pt(this.s,0,a);A.leaving(L.left,A.roadYaw(a.x,a.z));if(!this.told&&!this.line){this.told=true;this.say('o1')}}else{A.leaving(0);if(L.t===0)this.told=false}
        // stuck in the trees with no bang to show for it still counts as the crash
        const st=this.off>6&&sp<.8;this.out=st?(this.out||0)+dt:0;if(this.out>2.5&&!this.crashed&&this.onClk!=null){this.out=0;if(this.stage==='bend')this.own=this.onClk;else if(this.stage==='drive')this.oops(this.onClk)}}else A.leaving(0)}else if(this.stage!=='race')A.leaving(0);
    const w=this.waits;this.waits=[];for(const q of w){if(q.ch!==this.ch){this.waits.push(q);continue}q.t+=dt;if(q.t>=q.max||q.f())q.res();else this.waits.push(q)}}
  voice(L){const s=this.A.snd,c=s.ctx;if(!c||!s.cvol)return;if(!this.buf){if(!this.dec&&this.raw)this.dec=this.raw.then(r=>r&&c.decodeAudioData(r.slice(0))).then(q=>{this.buf=q}).catch(()=>{});return}s.duck=Math.max(s.duck||0,c.currentTime+.25);if(this.src&&this.src.id===L.id)return;
    if(L.t>L.d-.15)return;if(!this.vg){this.vg=c.createGain();this.vg.connect(c.destination)}this.vg.gain.value=s.cvol*1.5;const q=c.createBufferSource();q.buffer=this.buf;q.connect(this.vg);q.id=L.id;q.start(0,HOST[L.id][0]+L.t,L.d-L.t);this.src=q}
  // ---------------------------------------------------------------- every physics tick
  // the driver's own hands are kept apart from ours, so taking over never leaves a pedal down
  pre(){const c=this.A.me().ctl;if(this.u)Object.assign(c,this.u)}
  post(){const G=this.A.G,c=this.A.me().ctl;this.u={steer:c.steer,throttle:c.throttle,brake:c.brake,hand:c.hand};if(this.eat){if(!G.rew)this.eat=false;G.rew=false}if(this.state!=='rewind'&&this.stage!=='race'&&this.stage!=='after'&&this.stage!=='map'||document.body.classList.contains('cine'))G.rew=false}
  // true while the world should stand still
  hold(){if(this.stage==='meet'){const o=this.A.others;o.length=0;o.push(this.A.me(),...this.parked.map(q=>q.veh));return true}return this.state==='rewind'&&!this.A.G.rew}
  steer(v0){const P=this.P,m=this.A.me(),c=m.ctl,v=Math.max(2,m.v.length()),d=5+v*.55;this.where();this.pt(this.s+d,this.lane(this.s+d),a);const err=wrapPi(Math.atan2(a.x-m.pos.x,a.z-m.pos.z)-m.yaw),vd=v>5?wrapPi(Math.atan2(m.v.x,m.v.z)-m.yaw):0,need=2*v*Math.sin(err)/d;c.steer=clamp(err*1.0+(need-m.w.y)*.35+(err-vd)*.6,-1,1);if(this.s>P.L-60)v0=0;const o=v-Math.min(v0,this.pace(.8));c.throttle=o<-1.5?1:clamp(.42-o*.35,0,1);c.brake=o>2?clamp(o*.12,.25,.9):0;c.hand=0}
  // the speed this bit of road can be driven at, looking far enough ahead to brake for it
  pace(k){const P=this.P,i=Math.round(this.idx(this.s+2));return P.V[i]*k}
  drive(){const m=this.A.me(),c=m.ctl,u=this.u,k=this.ctrl;
    if(k==='assist'){if(Math.abs(u.steer)>.2||u.throttle>.2||u.brake>.2||u.hand>.5)this.ctrl='free';else return this.steer(this.lim&&this.plan?clamp(this.ahead(this.plan.s)/Math.max(1.5,this.talk+.6),9,29):25)}
    if(k==='auto')return this.steer(this.stage==='open'?25:this.fast||25);
    if(k==='lock'){c.throttle=0;c.steer=0;c.brake=0;c.hand=1;return}
    if(k==='skid'){this.kt+=DT;const sd=this.spot.sd,v=m.v.length(),far=(this.lat||0)*sd;this.where();c.throttle=0;c.brake=0;c.hand=1;c.steer=sd*(this.kt<.7?1:-.5);if(!this.hitT&&this.kt<4){const h=this.yaw+sd*(.2+Math.min(.6,this.kt*.62)),cur=Math.atan2(m.v.x,m.v.z),d=clamp(wrapPi(h-cur),-1.5*DT,1.5*DT),q=cur+d,s=far<16?Math.max(v,14):v;m.v.x=Math.sin(q)*s;m.v.z=Math.cos(q)*s;if(this.kt<1.1)m.w.y+=(sd*1.25-m.w.y)*5*DT}
      // wrapped round a tree is where it stays, not bounced back to the road
      if(this.hitT){this.hitT+=DT;const d=Math.exp(-3.2*DT);m.v.x*=d;m.v.z*=d;if(m.v.y>0)m.v.y*=d;m.w.multiplyScalar(Math.exp(-2*DT))}return}
    // hurry nobody, but do not let the hairpin arrive before the lesson about it is over
    const v=m.v.length();if(this.stage==='map'||this.stage==='race')return;let cap=60;if(this.lim&&this.plan)cap=clamp(this.ahead(this.plan.s)/Math.max(1.5,this.talk+.6),this.stage==='bend'?8:9,60);
    // a little help with the corners that come before anybody has said how to brake
    if(!this.crashed&&this.stage==='drive'&&this.ahead(this.hair.s)>95){const p=this.pace(1.12);if(v>p+1.5&&this.off<8){c.throttle=0;c.brake=Math.max(c.brake,clamp((v-p)*.12,.2,.8))}cap=Math.min(cap,p+1)}
    c.throttle*=clamp((cap-v)/3,0,1);if(v>cap+5&&this.lim)c.brake=Math.max(c.brake,.25)}
  bump(dv){if(this.ctrl==='skid'&&dv>3&&Math.abs(this.lat)>6&&!this.hitT)this.hitT=.001;this.hit(dv)}
  // ---------------------------------------------------------------- the cameras
  film(cam){if(!this.shot)return;const k=this.shot,t=this.t,m=this.A.me();this.gf=cam.fov;const P0=a.copy(cam.position).clone(),Q0=cam.quaternion.clone();
    const set=(p,l,roll,fov)=>{cam.position.copy(p);mx.lookAt(p,l,b.set(0,1,0));cam.quaternion.setFromRotationMatrix(mx);if(roll)cam.quaternion.multiply(qa.setFromAxisAngle(b.set(0,0,1),roll));cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld()};
    const over=(p,h)=>{const g=Math.max(groundHeight(p.x,p.z),WATER)+h;if(p.y<g)p.y=g;return p};
    if(k==='fpv'){const v=m.v.length(),at=(d,o)=>{const q=clamp(t+d,0,END),an=flow(q,1),r=flow(q,2),h=flow(q,3),e=this.pt(this.sf+v*d-Math.cos(an)*r,this.lane(this.sf)+Math.sin(an)*r,o);e.y=this.yf+h;return e},p=over(at(0,new V3),1),p1=at(-.14,new V3),p2=at(.14,new V3),l=this.pt(this.sf+1.2,this.lane(this.sf),new V3);l.y=this.yf+.35;
      // it leans into its own turns, like anything that flies on its propellers
      const ax=(p2.x+p1.x-2*p.x)/.0196,az=(p2.z+p1.z-2*p.z)/.0196,dx=l.x-p.x,dz=l.z-p.z,d=Math.hypot(dx,dz)||1,ro=clamp(Math.atan2(ax*-dz/d+az*dx/d,13),-.6,.6);const w=sstep(13,FPV-.05,t);this.ro=lerp(this.ro||0,ro,.1);set(p,l,-this.ro*(1-w),94);
      cam.position.lerp(P0,w);cam.quaternion.slerp(Q0,w);cam.fov=lerp(94,this.gf,w);cam.updateProjectionMatrix();return}
    const T=W.track,uv=(u,v,h,o=new V3)=>{const[x,z]=T.to(u,v);o.set(x,heightBase(x,z)+h,z);return o},l=c.copy(m.pos);l.y+=.1;
    if(k==='gate'){set(uv(3.6,135.5,.95),l,0,clamp(2*Math.atan(3.4/Math.max(4,l.distanceTo(uv(3.6,135.5,.95,n))))*57.3,20,58));return}
    const bu=T.uv(W.bays[3].x,W.bays[3].z),mid=uv(12,121,.7),p=uv(bu[0]+6.6,110.5,1.35);if(k==='bay'){l.lerp(mid,.12);set(p,l,0,46);return}
    if(k==='away'){ // one long pull-up: it climbs by the same factor every second, so it never seems to stall, until most of the map is in view
      const q=Math.min(1,t/TOP),y=1.35*Math.pow(HIGH/1.35,climb(q)),w=sstep(20,700,y),pp=uv(lerp(bu[0]+6.6,-18,sstep(3,90,y)),110.5-(y-1.35)*lerp(1.25,.62,w),0);pp.y=heightBase(...T.to(12,121))+y;
      c.copy(m.pos);c.y+=.1;c.lerp(mid,lerp(.12,1,sstep(2,26,y)));const far=uv(0,-60,0,n);far.y=20;c.lerp(far,w);set(pp,c,0,lerp(46,56,sstep(1.35,50,y)));U.uFogD.value=lerp(this.haze,this.haze*.16,sstep(40,900,y));U.uEdge.value=sstep(150,700,y);return}}
}
