// A driver's first ten minutes: drone shots along the highway that dive into the driving seat, a voice on the radio, the calls, the
// brakes, a crash that is taken back, a first race set up on the map, and a parking space at the car meet.
// The script reads top to bottom in run(). It waits on game time, never on the clock, so pausing pauses all of it.
import * as THREE from 'three';
import {W,WATER,groundHeight,heightBase,normalAt,nearestRoad,forestAt,obstaclesNear} from './world.js';
import {CARS,ORDER} from './specs.js';
import {CarModel} from './cars.js';
import {Vehicle,kinematic,DT} from './physics.js';
import {prepRoute} from './race.js';
import {HOST} from './hostlines.js';
import {clamp,lerp,sstep,wrapPi} from './util.js';
const $=id=>document.getElementById(id),V3=THREE.Vector3,TAU=Math.PI*2,LAT=-4.4,RUN=3200,AIR=9,FPV=13,KEEP=66;
const a=new V3,b=new V3,c=new V3,n=new V3,qa=new THREE.Quaternion,qb=new THREE.Quaternion,mx=new THREE.Matrix4;
// the drone's line round the car: time, angle from straight behind, distance, height. Out wide, down one side, across the bows, up the other side, over, and in
const LINE=[[0,.06,40,20],[2.6,.45,15.5,7.4],[4.3,1.45,7.4,2.5],[5.9,2.9,8.6,2.3],[7.5,4.35,7.2,3.6],[9.1,5.55,11,8.6],[10.6,6.18,14.5,11.2],[12.1,TAU,8.6,4.8],[13,TAU,5.6,1.7],[15,TAU,5.5,1.55]];
const curve=(t,k)=>{const L=LINE;let i=0;while(i<L.length-2&&L[i+1][0]<=t)i++;const p=L[Math.max(0,i-1)],q=L[i],r=L[i+1],s=L[Math.min(L.length-1,i+2)],h=r[0]-q[0],u=clamp((t-q[0])/h,0,1),m0=(r[k]-p[k])/Math.max(.1,r[0]-p[0])*h,m1=(s[k]-q[k])/Math.max(.1,s[0]-q[0])*h,u2=u*u,u3=u2*u;return(2*u3-3*u2+1)*q[k]+(u3-2*u2+u)*m0+(3*u2-2*u3)*r[k]+(u3-u2)*m1};
const flow=(t,k)=>{let s=0,w=0;for(let i=-4;i<=4;i++){const g=1-Math.abs(i)/5;s+=curve(clamp(t+i*.11,0,15),k)*g;w+=g}return s/w};
export class Tutorial{
  constructor(A){this.A=A;this.on=false;this.raw=null}
  // the recording is fetched as soon as somebody picks a new driver, long before the first word
  preload(){if(!this.raw)this.raw=fetch('./audio/host.mp3').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).catch(()=>{this.raw=null;return null});return this.raw}
  // ---------------------------------------------------------------- the highway as a line
  idx(s){const P=this.P;return((s/P.st)%P.N+P.N)%P.N}
  pt(s,lat,o){const P=this.P,f=this.idx(s),i=Math.floor(f),j=(i+1)%P.N,u=f-i,y=P.Y[i]+wrapPi(P.Y[j]-P.Y[i])*u;o.set(lerp(P.X[i],P.X[j],u)+Math.cos(y)*lat,0,lerp(P.Z[i],P.Z[j],u)-Math.sin(y)*lat);o.yaw=y;return o}
  where(first){const P=this.P,p=this.A.me().pos;let bd=1e9,bi=0;const at=first?0:Math.floor(this.idx(this.s)),m=first?P.N:60;for(let q=first?0:-m;q<m;q++){const i=((at+q)%P.N+P.N)%P.N,d=(P.X[i]-p.x)**2+(P.Z[i]-p.z)**2;if(d<bd){bd=d;bi=i}}if(!first&&bd>60*60)return this.where(true);
    let s=bi*P.st;const y=P.Y[bi],dx=p.x-P.X[bi],dz=p.z-P.Z[bi];s+=dx*Math.sin(y)+dz*Math.cos(y);this.lat=dx*Math.cos(y)-dz*Math.sin(y);this.yaw=y;let d=s-this.s;d-=Math.round(d/P.L)*P.L;this.s=first?s:this.s+d}
  // places where a car can leave the road into trees with no rail in the way. The best is a left-hander on the far side of the ring
  spots(){const P=this.P,o=[];for(let i=0;i<P.N;i+=8)for(const sd of[-1,1]){const rl=sd>0?P.rl:P.rr;let bad=0,trees=0;for(let q=-6;q<=20;q++)bad+=rl[(i+q+P.N)%P.N];if(bad)continue;const y=P.Y[i];for(let d=6;d<40;d+=8)for(let l=13;l<32;l+=6){const x=P.X[i]+Math.cos(y)*l*sd+Math.sin(y)*d,z=P.Z[i]-Math.sin(y)*l*sd+Math.cos(y)*d;trees+=forestAt(x,z)>.35?1:0}
      if(trees<7||heightBase(P.X[i]+Math.cos(y)*22*sd,P.Z[i]-Math.sin(y)*22*sd)<WATER+1.5)continue;o.push({s:i*P.st,sd,v:trees+(P.K[i]*sd<-.003?30:0)+(sd<0?6:0)})}return o}
  ahead(s){const L=this.P.L;return((s-this.s)%L+L)%L}
  // ---------------------------------------------------------------- in
  start(){const A=this.A,G=A.G;A.stopDemo();A.endRace(true);this.on=true;G.tut=this;this.dead=false;this.P=A.traf.path;this.waits=[];this.ch=0;this.line=null;this.src=null;this.t=0;this.shot='';this.stage='open';this.ctrl='auto';this.done=false;this.car=false;this.own=null;this.onClk=null;this.way=null;this.each=null;this.gf=0;this.ro=0;this.hitT=0;this.fast=0;this.askWas=null;this.traffic=false;this.crashed=false;this.state='';this.eat=false;this.u=null;this.mark=null;this.okay='';this.lim=0;this.out=0;this.fade=0;this.fadeTo=1;this.fadeV=1/1.6;this.parked=[];
    this.car0=A.me().key;this.preload();A.snd.start();A.setWorld('Morning',0,1);A.setCar('kestrel',0,0,0);const m=A.me();m.assist.auto=true;G.cam=0;A.radio.met=true;
    this.good=this.spots();const best=this.good.slice().sort((x,y)=>y.v-x.v)[0];this.bend=best||null;this.s=(best?best.s:0)-RUN;this.pt(this.s,LAT,a);m.reset(a.x,a.z,a.yaw);this.go(25);this.where(true);this.sf=this.s;this.yf=m.pos.y;
    A.traf.set(false);this.traffic=true;A.traf.set(true);A.traf.cars=A.traf.cars.filter(q=>q.dir<0);for(const q of A.traf.cars)if(Math.hypot(q.pos.x-m.pos.x,q.pos.z-m.pos.z)<1000)q.gone=1;A.traf.cars=A.traf.cars.filter(q=>!q.gone);
    A.hist().length=0;A.setMode('drive');this.cine(true);this.run().catch(e=>{if(e!==0){console.error(e);if(this.on)this.finish()}})}
  go(v){const m=this.A.me(),y=m.yaw;m.v.set(Math.sin(y)*v,0,Math.cos(y)*v);for(const w of m.wheels)w.om=v/m.spec.R;m.pp=m.pq=null;this.A.cams.snap=true}
  // ---------------------------------------------------------------- the script
  async run(){const A=this.A,G=A.G,D=()=>A.radio.keys(),sp=()=>A.me().v.length();
    this.shot='air';this.t=0;await this.sleep(AIR);this.shot='fpv';this.t=0;await this.sleep(FPV);
    // the drone is now exactly where the driving camera is
    this.shot='';this.cine(false);this.stage='drive';this.ctrl='assist';this.lim=1;this.clock=0;
    await this.sleep(.5);await this.say('w1');this.ask({key:['W','A','D'],pad:['RT','Left stick'],touch:[]},{key:'Drive and steer',pad:'Drive and steer',touch:'Gas and steering are under your thumbs'});await this.say('w2');this.ask();
    this.cards([[1,4],[0,2]]);await this.say('c1');this.cards([[1,6]]);await this.say('c2');this.cards([[0,3]]);await this.say('c3');this.cards([[1,1],[0,0]]);await this.say('c4');this.cards();
    this.ask({key:['S'],pad:['LT'],touch:[]},{key:'Hold to brake',pad:'Hold to brake',touch:'Hold the brake pedal'});this.lim=0;const bl=this.say('b1');await this.until(()=>sp()<11&&this.line?.t>2.6||!this.line&&sp()<11,16);await bl;this.lim=1;if(sp()<14)await this.say('b2');
    this.ask({key:['Space'],pad:['A'],touch:[]},{key:'Turn, then a quick pull on the handbrake',pad:'Turn, then a quick pull on the handbrake',touch:'Turn, then tap the handbrake lever'});let held=0;this.each=dt=>{if(this.u?.hand>.5&&sp()>5)held+=dt};const hl=this.say('h1');await this.until(()=>held>.16&&(!this.line||this.line.t>5),17);if(held<=.16)await hl;await this.sleep(.7);this.each=null;this.ask();await this.say(held>.16?'h2':'h3');
    if(!this.crashed)await this.spill();
    this.stage='after';await this.sleep(3);await this.pickRace()}
  // off the road and into the trees, whatever the driver does about it
  async spill(){const A=this.A,m=A.me();const near=this.good.filter(q=>{const d=this.ahead(q.s);return d>190&&d<900}).sort((x,y)=>(y.v-this.ahead(y.s)/60)-(x.v-this.ahead(x.s)/60))[0]||this.bend;
    if(!near)return;this.spot=near;this.lim=0;this.out=0;this.stage='bend';this.own=null;this.say('s1');await this.until(()=>{if(this.own!=null)return true;const v=m.v.length(),d=this.ahead(near.s);return d>this.P.L/2||d<Math.abs(27*27-v*v)/9+45});
    if(this.own==null){this.ctrl='auto';this.fast=27;this.held=0}await this.until(()=>{if(this.own!=null)return true;const d=this.ahead(near.s);return d<3||d>this.P.L/2},14);this.crashed=true;if(this.own!=null){this.trig=this.own;this.hush();this.ctrl='lock';await this.sleep(1.4);return this.takeBack()}this.trig=A.G.clk;this.ctrl='skid';this.kt=0;this.hitT=0;this.say('s2');
    await this.until(()=>this.hitT>.1&&this.kt>.8&&m.v.length()<2.5||this.kt>5.5);this.ctrl='lock';await this.sleep(.8);await this.takeBack()}
  async takeBack(){const A=this.A;await this.say('r0');this.state='rewind';this.ask({key:['R'],pad:['LB'],touch:['Hold here']},{key:'Hold to rewind',pad:'Hold to rewind',touch:'to rewind'},'rw');this.say('r1');
    await this.until(()=>A.G.clk<=this.trig-1.4||A.hist().length<4);this.state='';this.eat=true;this.ask();this.ctrl='assist';this.where(true);await this.say('r2');if(A.radio.keys()==='touch')A.toast('Later on, rewind is in the pause menu.',5)}
  // the player got there first: a real crash is a better lesson than ours
  hit(dv){if(this.stage==='bend'&&!this.crashed&&dv>=7&&this.own==null){this.own=this.A.G.clk;return}if(this.crashed||this.ch||!['drive'].includes(this.stage)||dv<7)return;this.oops(this.A.G.clk)}
  async oops(clk){this.crashed=true;const L=this.line;this.hush();this.ch=1;this.trig=clk;const ask=this.askWas;this.ask();const was=this.ctrl;this.ctrl='lock';await this.sleep(1.5);await this.takeBack();this.ch=0;this.ctrl=was==='auto'?'auto':'assist';if(L){L.t=0;L.over=false;this.line=L}if(ask)this.ask(...ask)}
  async stray(){this.ch=1;const L=this.line,ask=this.askWas;this.hush();this.ask();this.ctrl='lock';this.fadeTo=0;this.fadeV=2;await this.sleep(.7);const m=this.A.me();this.pt(this.s,LAT,a);m.repair();this.A.repair();m.reset(a.x,a.z,a.yaw);this.go(18);this.A.hist().length=0;this.where(true);this.fadeTo=1;this.ctrl='assist';this.out=0;await this.say('o1');this.ch=0;if(L){L.t=0;L.over=false;this.line=L}if(ask)this.ask(...ask)}
  async pickRace(){const A=this.A,G=A.G,M=G.M;await this.say('p1');this.say('p2');this.stage='map';await this.until(()=>!this.line||this.line.t>4.6||G.mode==='map');this.ask({key:['M'],pad:['View'],touch:['Tap here']},{key:'Open the map',pad:'Open the map',touch:'to open the map'},'KeyM');
    const T=W.track,f=nearestRoad(...T.to(12,133)),fin=[f.x,f.z];await this.until(()=>G.mode==='map');
    // from right here if the roads allow it, otherwise from the nearest place that joins up without turning round
    let st=null;for(let q=0;q<40&&!st;q++){const d=Math.ceil(q/2)*60*(q%2?1:-1);if(q){this.pt(this.s+d,0,a)}else a.copy(A.me().pos);const r=nearestRoad(a.x,a.z),z=prepRoute([[r.x,r.z],fin],false);if(z&&!z.turns.length&&z.len>700)st=[r.x,r.z]}if(!st)st=[W.villages[0].x,W.villages[0].z];
    M.cps=[];M.loop=0;M.laps=1;M.fill=1;A.menu.sync();A.fit([st,fin]);A.reroute();
    const put={key:['Click'],pad:['Right stick','X'],touch:['Tap']},step=async(line,p,what,k)=>{this.say(line);this.mark=p;this.ask(put,{key:what,pad:'Move the cross there, then drop it',touch:what});await this.until(()=>M.cps.length>=k);this.mark=null};
    await step('m1',st,'the ring around your car',1);await step('m2',fin,'the ring at the racetrack',2);
    const pick=async(line,id,t)=>{this.say(line);this.okay=id;this.glow(id);let hit=false;const f=e=>{if(e.target.closest('#'+id))hit=true};document.addEventListener('click',f);this.ask({key:[],pad:['A'],touch:[]},{key:t,pad:t,touch:t});await this.until(()=>hit);document.removeEventListener('click',f)};
    await pick('m3','oskill','Choose their pace');await pick('m4','mtime','Choose a time of day');this.say('m5');this.okay='mstart';this.glow('mstart');this.ask({key:[],pad:['A'],touch:[]},{key:'Start the race',pad:'Start the race',touch:'Start the race'});
    await this.until(()=>G.race&&!G.demo);this.stage='race';this.okay='';this.glow();this.ask();this.traffic=false;this.ctrl='free';await this.until(()=>this.done);await this.meet()}
  // ---------------------------------------------------------------- the car meet
  async meet(){const A=this.A,G=A.G,T=W.track,m=A.me();this.fadeTo=0;this.fadeV=1.7;await this.sleep(.7);this.hush();const ks=G.ais.map(q=>[q.veh.key,q.m.liv]);A.endRace(true);this.stage='meet';this.ctrl='lock';this.cine(true);
    while(ks.length<5)ks.push([ORDER[ks.length+2],1]);const more=ORDER.filter(k=>k!==m.key&&!ks.some(q=>q[0]===k)).slice(0,4),mine=3;let j=0;
    const add=(k,l,x,z,y)=>{const v=new Vehicle(CARS[k],k),o=new CarModel(k,CARS[k],l%6||0,A.gfx,1024);v.repair();v.reset(x,z,y);v.ctl.hand=1;for(let i=0;i<50;i++)v.step();v.events.length=0;v.yawC=v.yaw;A.gfx.scene.add(o.root);o.pose(v);this.parked.push({veh:v,m:o})};
    W.bays.forEach((q,i)=>{if(i!==mine&&ks[j]){add(...ks[j],q.x,q.z,q.yaw);j++}});more.forEach((k,i)=>{const[x,z]=T.to(33+i*5.2,121+(i%2)*.8);add(k,i+2,x,z,T.yaw+Math.PI+(i-1.5)*.12)});
    // the way in: the last of the road, the gate, and a gentle line to the empty space
    const B=W.bays[mine];m.repair();m.reset(B.x,B.z,B.yaw);m.ctl.hand=1;m.ctl.throttle=0;for(let i=0;i<50;i++)m.step();m.events.length=0;this.rest=m.pos.y-groundHeight(m.pos.x,m.pos.z);
    const gn=W.nodes.findIndex(q=>q.gate),e=W.edges.find(q=>!q.site&&(q.a===gn||q.b===gn));let L=[];if(e){const p=e.a===gn?e.pts.slice(0,11).reverse():e.pts.slice(-11);L=p.map(q=>[q[0],q[1]])}const bu=T.uv(B.x,B.z);L.push(T.to(8.4,146),T.to(lerp(8.6,bu[0],.35),139),T.to(lerp(8.6,bu[0],.85),131),T.to(bu[0],126),[B.x,B.z]);for(let q=0;q<4;q++){const o=[L[0]];for(let i=0;i<L.length-1;i++){const p=L[i],r=L[i+1];o.push([lerp(p[0],r[0],.25),lerp(p[1],r[1],.25)],[lerp(p[0],r[0],.75),lerp(p[1],r[1],.75)])}o.push(L.at(-1));L=o}
    const S=[0];for(let i=1;i<L.length;i++)S.push(S[i-1]+Math.hypot(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]));this.way={L,S,d:0,v:10.5,len:S.at(-1)};m.kin=true;m.pp=null;A.hist().length=0;this.roll(0);this.car=true;
    this.shot='gate';this.t=0;this.fadeTo=1;this.fadeV=1.8;this.say('e1');await this.until(()=>T.uv(m.pos.x,m.pos.z)[1]<140,12);this.shot='bay';this.t=0;await this.until(()=>this.way.v<=0,12);await this.sleep(.9);
    this.shot='away';this.t=0;await this.sleep(2.6);$('tlogo').classList.add('on');await this.sleep(.5);this.say('e2');await this.sleep(7);this.fadeTo=0;this.fadeV=.8;$('tlogo').classList.remove('on');await this.sleep(1.5);this.finish()}
  // the parking itself: along the line, easing off to stop on the mark
  roll(dt){const w=this.way,m=this.A.me();if(!w)return;const left=w.len-w.d,v0=w.v;w.v=left<.05?0:Math.min(10.5,Math.max(.35,Math.sqrt(2*2.5*left)-.12));w.d=Math.min(w.len,w.d+w.v*dt);const at=(d,o)=>{d=clamp(d,0,w.len);let i=0;while(i<w.S.length-2&&w.S[i+1]<d)i++;const u=clamp((d-w.S[i])/Math.max(1e-6,w.S[i+1]-w.S[i]),0,1);return o.set(lerp(w.L[i][0],w.L[i+1][0],u),0,lerp(w.L[i][1],w.L[i+1][1],u))};
    at(w.d,a);at(w.d+1.4,b);at(w.d-1.4,c);const B=W.bays[3],y=w.d+1.4>w.len?lerp(0,1,clamp((w.d-w.len+1.4)/1.4,0,1)):0,yaw=Math.atan2(b.x-c.x,b.z-c.z),ya=yaw+wrapPi(B.yaw-yaw)*y;at(w.d+2.6,b);m.st=clamp(wrapPi(Math.atan2(b.x-a.x,b.z-a.z)-ya)*1.6,-.5,.5)*(w.v>0?1:0);
    m.pos.set(a.x,groundHeight(a.x,a.z)+this.rest,a.z);normalAt(a.x,a.z,n);const br=dt?clamp((v0-w.v)/dt,0,4):0;qa.setFromUnitVectors(b.set(0,1,0),n);m.q.setFromAxisAngle(b.set(0,1,0),ya).premultiply(qa).multiply(qb.setFromAxisAngle(b.set(1,0,0),br*.006));m.v.set(Math.sin(ya)*w.v,0,Math.cos(ya)*w.v);m.thr=w.v>9?.25:0;m.ctl.hand=w.v?0:1;m.brk=br>.5?.5:0;m.gear=1;m.rpm=lerp(m.rpm||1000,900+w.v*330,.15);kinematic(m,dt);m.yawC=m.yaw}
  // ---------------------------------------------------------------- out
  finish(){if(!this.on)return;const A=this.A,G=A.G;this.on=false;this.dead=true;this.hush();this.ask();this.cards();this.glow();for(const q of this.parked)q.m.dispose();this.parked=[];A.others.length=0;const m=A.me();m.kin=false;G.tut=null;this.cine(false);document.body.classList.remove('tutor');$('tlogo').classList.remove('on');A.gfx.pm.uniforms.uFade.value=1;A.traf.set(false);if(G.race)A.endRace(true);A.setCar(this.car0,W.bays[0].x,W.bays[0].z,W.bays[0].yaw);A.done();A.toTitle('home')}
  // ---------------------------------------------------------------- waiting, talking, showing
  until(f,max=1e9){return new Promise(res=>this.waits.push({f,max,t:0,ch:this.ch,res}))}
  sleep(s){return this.until(()=>false,s)}
  say(id){this.hush();const L=this.line={id,t:0,d:HOST[id][1],ch:this.ch};$('tutw').textContent=HOST[id][2];$('tuts').classList.remove('hide');return this.until(()=>L.over,60)}
  hush(){if(this.src){try{this.src.stop()}catch(e){}this.src=null}if(this.line)this.line.over=true;this.line=null;$('tuts').classList.add('hide')}
  cine(on){document.body.classList.toggle('cine',on);document.body.classList.add('tutor')}
  ask(k,t,act){const e=$('tutp');this.askWas=k?[k,t,act]:null;if(!k){e.classList.add('hide');this.A.touch.rw=0;return}this.drawAsk()}
  drawAsk(){if(!this.askWas)return;const[k,t,act]=this.askWas,d=this.A.radio.keys(),e=$('tutp');this.askD=d;e.textContent='';for(const q of k[d]||[]){const z=document.createElement('kbd');z.textContent=q;e.append(z)}e.append(document.createTextNode(t[d]));e.classList.toggle('tap',d==='touch'&&!!act);e.onpointerdown=d==='touch'&&act?ev=>{ev.preventDefault();if(act==='rw'){try{e.setPointerCapture(ev.pointerId)}catch(q){}this.A.touch.rw=1}else this.A.act(act)}:null;e.onpointerup=e.onpointercancel=()=>{this.A.touch.rw=0};e.classList.remove('hide')}
  cards(l){const e=$('tutc');e.textContent='';e.classList.toggle('hide',!l);for(const[left,g]of l||[]){const d=document.createElement('div');d.className='card';d.innerHTML=this.A.noteSvg({left:!!left,g});d.append(document.createTextNode(g?(left?'Left ':'Right ')+g:'Hairpin'));e.append(d)}}
  glow(id){for(const e of document.querySelectorAll('.tutg'))e.classList.remove('tutg');if(!id)return;const e=$(id);e.classList.add('tutg');e.scrollIntoView({block:'center'});this.A.menu.aim(id==='mstart'?e:e.querySelector('button'))}
  // which controls on the map panel can be used just now
  ok(e){return this.stage!=='map'||this.A.G.mode!=='map'||!!this.okay&&!!e.closest('#'+this.okay)}
  // a checkpoint may only go where it is asked for, and lands exactly there
  cp(x,z,s){const p=this.mark;if(!p)return null;return Math.hypot(p[0]-x,p[1]-z)<Math.max(90,46/s)?p:null}
  // keys that work in each part
  allow(k){if(k==='Escape')return true;if(document.body.classList.contains('cine')||this.state)return false;if(k==='KeyM')return this.stage==='map';if(['KeyG','KeyF','KeyL','KeyK'].includes(k))return false;if(k==='KeyT'||k==='Backspace')return this.stage!=='bend';return true}
  // ---------------------------------------------------------------- every frame
  update(dt){const A=this.A,G=A.G;if(!this.on)return;if(G.mode==='pause'||G.mode==='title'){if(this.src){try{this.src.stop()}catch(e){}this.src=null}$('tut').classList.add('hide');return}$('tut').classList.remove('hide');$('tut').classList.toggle('onmap',G.mode==='map');
    this.t+=dt;if(this.stage==='drive'&&!this.ch)this.clock+=dt;if(this.askWas&&this.askD!==A.radio.keys())this.drawAsk();if(this.each&&!this.ch)this.each(dt);if(this.mark)G.M.redraw=true;
    this.fade+=clamp(this.fadeTo-this.fade,-this.fadeV*dt,this.fadeV*dt);A.gfx.pm.uniforms.uFade.value=this.fade;
    const L=this.line;if(L){L.t+=dt;this.voice(L);if(L.t>=L.d+.25){L.over=true;if(this.src)this.src=null;this.line=null;$('tuts').classList.add('hide')}else if($('tutw').textContent!==HOST[L.id][2]){$('tutw').textContent=HOST[L.id][2];$('tuts').classList.remove('hide')}else $('tuts').classList.remove('hide')}
    if(this.car&&this.way)this.roll(dt);
    if(['open','drive','bend','after'].includes(this.stage)&&!this.state){this.where();const m=A.me();this.sf+=m.v.length()*dt;let e=this.s-this.sf;e-=Math.round(e/this.P.L)*this.P.L;this.sf+=e*(1-Math.exp(-2.5*dt));this.yf=lerp(this.yf,m.pos.y,1-Math.exp(-3.5*dt));
      if(this.stage==='drive'&&!this.ch){const off=Math.abs(this.lat)>42,back=Math.cos(m.yaw-this.yaw)<-.2&&m.v.length()>2,stuck=Math.abs(this.lat)>9&&m.v.length()<.7;this.out=off||back||stuck?this.out+dt:0;if(stuck&&this.out>3&&!this.crashed){this.out=0;this.oops(this.onClk??G.clk)}else if(this.out>(off?1.5:6))this.stray();if(Math.abs(this.lat)<6.5)this.onClk=G.clk}
      // already in the trees before our own skid came? Then that was the crash
      if(this.stage==='bend'&&!this.crashed){if(Math.abs(this.lat)<6.5){this.onClk=G.clk;this.out=0}else if(Math.abs(this.lat)>16||m.v.length()<1.5){this.out+=dt;if(this.out>.8&&this.own==null)this.own=this.onClk??G.clk}else if(m.v.length()>1.5)this.out=Math.max(0,this.out-dt)}}
    const w=this.waits;this.waits=[];for(const q of w){if(q.ch!==this.ch){this.waits.push(q);continue}q.t+=dt;if(q.t>=q.max||q.f())q.res();else this.waits.push(q)}}
  voice(L){const s=this.A.snd,c=s.ctx;if(!c||!s.cvol)return;if(!this.buf){if(!this.dec&&this.raw)this.dec=this.raw.then(r=>r&&c.decodeAudioData(r.slice(0))).then(q=>{this.buf=q}).catch(()=>{});return}s.duck=Math.max(s.duck||0,c.currentTime+.25);if(this.src&&this.src.id===L.id)return;
    if(L.t>L.d-.15)return;if(!this.vg){this.vg=c.createGain();this.vg.connect(c.destination)}this.vg.gain.value=s.cvol*1.5;const q=c.createBufferSource();q.buffer=this.buf;q.connect(this.vg);q.id=L.id;q.start(0,HOST[L.id][0]+L.t,L.d-L.t);this.src=q}
  // ---------------------------------------------------------------- every physics tick
  // the driver's own hands are kept apart from ours, so taking over never leaves a pedal down
  pre(){const c=this.A.me().ctl;if(this.u)Object.assign(c,this.u)}
  post(){const G=this.A.G,c=this.A.me().ctl;this.u={steer:c.steer,throttle:c.throttle,brake:c.brake,hand:c.hand};if(this.eat){if(!G.rew)this.eat=false;G.rew=false}if(this.state!=='rewind'&&this.stage!=='race'&&this.stage!=='after'&&this.stage!=='map'||document.body.classList.contains('cine'))G.rew=false}
  // true while the world should stand still
  hold(){if(this.stage==='meet'){const o=this.A.others;o.length=0;o.push(this.A.me(),...this.parked.map(q=>q.veh));return true}return this.state==='rewind'&&!this.A.G.rew}
  steer(v0){const m=this.A.me(),c=m.ctl,v=Math.max(2,m.v.length()),d=8+v*.5;this.where();this.pt(this.s+d,LAT,a);const err=wrapPi(Math.atan2(a.x-m.pos.x,a.z-m.pos.z)-m.yaw),vd=v>5?wrapPi(Math.atan2(m.v.x,m.v.z)-m.yaw):0,need=2*v*Math.sin(err)/d;c.steer=clamp(err*1.0+(need-m.w.y)*.35+(err-vd)*.6,-1,1);const o=v-v0;c.throttle=o<-1.5?1:clamp(.42-o*.35,0,1);c.brake=o>2.5?clamp(o*.09,.3,.9):0;c.hand=0}
  drive(){const m=this.A.me(),c=m.ctl,u=this.u,k=this.ctrl;
    if(k==='assist'){if(Math.abs(u.steer)>.2||u.throttle>.2||u.brake>.2||u.hand>.5)this.ctrl='free';else return this.steer(25)}
    if(k==='auto')return this.steer(this.stage==='open'?25:this.fast||25);
    if(k==='lock'){c.throttle=0;c.steer=0;c.brake=0;c.hand=1;return}
    if(k==='skid'){this.kt+=DT;const sd=this.spot.sd,v=m.v.length(),far=(this.lat||0)*sd;this.where();c.throttle=0;c.brake=0;c.hand=1;c.steer=sd*(this.kt<.7?1:-.5);if(!this.hitT&&this.kt<4){const h=this.yaw+sd*(.2+Math.min(.6,this.kt*.62)),cur=Math.atan2(m.v.x,m.v.z),d=clamp(wrapPi(h-cur),-1.5*DT,1.5*DT),q=cur+d,s=far<16?Math.max(v,16):v;m.v.x=Math.sin(q)*s;m.v.z=Math.cos(q)*s;if(this.kt<1.1)m.w.y+=(sd*1.25-m.w.y)*5*DT}
      // wrapped round a tree is where it stays, not bounced back to the road
      if(this.hitT){this.hitT+=DT;const d=Math.exp(-3.2*DT);m.v.x*=d;m.v.z*=d;if(m.v.y>0)m.v.y*=d;m.w.multiplyScalar(Math.exp(-2*DT))}return}
    // hurry nobody, but do not let the trees arrive before the lesson is over
    if(this.stage==='bend')c.throttle*=clamp((38-m.v.length())/3,0,1);
    if(this.lim&&this.stage==='drive'&&this.bend){const d=this.ahead(this.bend.s),cap=d<this.P.L/2?clamp((d-150)/Math.max(6,KEEP-this.clock),17,46):46;c.throttle*=clamp((cap-m.v.length())/3,0,1)}}
  bump(dv){if(this.ctrl==='skid'&&dv>3&&Math.abs(this.lat)>12&&!this.hitT)this.hitT=.001;this.hit(dv)}
  // ---------------------------------------------------------------- the cameras
  film(cam){if(!this.shot)return;const k=this.shot,t=this.t,m=this.A.me();this.gf=cam.fov;const P0=a.copy(cam.position).clone(),Q0=cam.quaternion.clone();
    const set=(p,l,roll,fov)=>{cam.position.copy(p);mx.lookAt(p,l,b.set(0,1,0));cam.quaternion.setFromRotationMatrix(mx);if(roll)cam.quaternion.multiply(qa.setFromAxisAngle(b.set(0,0,1),roll));cam.fov=fov;cam.updateProjectionMatrix();cam.updateMatrixWorld()};
    const over=(p,h)=>{const g=Math.max(groundHeight(p.x,p.z),WATER)+h;if(p.y<g)p.y=g;return p};
    if(k==='air'){const u=t/AIR,p=this.pt(this.sf+lerp(66,-14,u),lerp(40,27,sstep(0,1,u)),new V3);p.y=this.yf+lerp(43,30,sstep(0,1,u));over(p,17);const l=this.pt(this.sf+3,LAT,new V3);l.y=this.yf;set(p,l,0,lerp(30,37,u));return}
    if(k==='fpv'){const v=m.v.length(),at=(d,o)=>{const q=clamp(t+d,0,15),an=flow(q,1),r=flow(q,2),h=flow(q,3),e=this.pt(this.sf+v*d-Math.cos(an)*r,LAT+Math.sin(an)*r,o);e.y=this.yf+h;return e},p=over(at(0,new V3),1),p1=at(-.14,new V3),p2=at(.14,new V3),l=this.pt(this.sf+1.2,LAT,new V3);l.y=this.yf+.35;
      // it leans into its own turns, like anything that flies on its propellers
      const ax=(p2.x+p1.x-2*p.x)/.0196,az=(p2.z+p1.z-2*p.z)/.0196,dx=l.x-p.x,dz=l.z-p.z,d=Math.hypot(dx,dz)||1,ro=clamp(Math.atan2(ax*-dz/d+az*dx/d,13),-.6,.6);const w=sstep(10.7,FPV-.05,t);this.ro=lerp(this.ro||0,ro,.1);set(p,l,-this.ro*(1-w),94);
      cam.position.lerp(P0,w);cam.quaternion.slerp(Q0,w);cam.fov=lerp(94,this.gf,w);cam.updateProjectionMatrix();return}
    const T=W.track,uv=(u,v,h,o=new V3)=>{const[x,z]=T.to(u,v);o.set(x,heightBase(x,z)+h,z);return o},l=c.copy(m.pos);l.y+=.1;
    if(k==='gate'){set(uv(3.6,135.5,.95),l,0,clamp(2*Math.atan(3.4/Math.max(4,l.distanceTo(uv(3.6,135.5,.95,n))))*57.3,20,58));return}
    const bu=T.uv(W.bays[3].x,W.bays[3].z),mid=uv(12,121,.7),p=uv(bu[0]+6.6,110.5,1.35);if(k==='bay'){l.lerp(mid,.12);set(p,l,0,46);return}
    if(k==='away'){const e=Math.max(0,t-.1),d=e*e/(e+2.6)*11.5,q=clamp(d/95,0,1.3),pp=uv(lerp(bu[0]+6.6,-18,Math.min(1,q)),110.5-d,0);pp.y=heightBase(...T.to(12,121))+1.35+d*.80;c.copy(m.pos);c.y+=.1;c.lerp(mid,lerp(.12,1,sstep(0,.3,q)));set(pp,c,0,lerp(46,56,sstep(0,.5,q)));return}}
}
