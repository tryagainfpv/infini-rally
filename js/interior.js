// The cabins: modelled in Blender from the interior sheets, one per rally car. The mesh comes from modeldata.js. This file makes it work:
// live needles, screens and warning lamps, a wheel, gear lever, handbrake and pedals that move, and a driver whose hands stay on the rim.
import * as THREE from 'three';
import {mat} from './gfx.js';
import {clamp,lerp} from './util.js';
import {NRM} from './cars.js';
import {part} from './models.js';
const V3=THREE.Vector3,K=1/4000,TAU=Math.PI*2;
// what the instruments know besides the car itself. main.js keeps it up to date
export const CAB={song:'',radio:false,time:0,racing:false,hour:10.2,best:0};
export const RATIO=12.5; // turns of the steering wheel for a turn of the front wheels, like a quick rally rack
const VS=`attribute vec4 color;varying vec3 vP,vV,vN;varying vec4 vC;void main(){vC=color;vN=mat3(modelMatrix)*normal;vP=(modelMatrix*vec4(position,1.)).xyz;vV=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
let inMat,faceMat;const mats=()=>{if(inMat)return;
  // red over 1 means: lit from inside, show it as it is. The fourth number is how glossy it is
  inMat=mat(VS,NRM+`varying vec3 vP,vV,vN;varying vec4 vC;void main(){vec3 n=sN(fN(vV),vN,0.);if(vC.r>1.01){gl_FragColor=vec4(fog(vC.rgb-1.,vP),1.);return;}float sh=shadowAt(vP,n);float g=dot(uAmb,vec3(.33));vec3 am=mix(uAmb,vec3(g)*vec3(.985,1.,1.025),.92);float d=dot(n,uSun),l=(smoothstep(.0,.05,d)*.6+smoothstep(.33,.4,d)*.4)*sh;vec3 c=vC.rgb*(am*(1.40+.42*n.y+.14*abs(n.z))+mix(uSunC,vec3(dot(uSunC,vec3(.33))),.4)*l*.40+uNight*vec3(.10,.11,.12));c*=mix(1.,.76,smoothstep(.35,.85,max(vC.r,max(vC.g,vC.b))));gl_FragColor=vec4(fog(shine(c,n,vP,sh,vC.a*(.35+.65*sh)),vP),1.);}`,{side:THREE.DoubleSide});
  faceMat=map=>mat(`varying vec3 vP,vN;varying vec2 vU;void main(){vU=uv;vN=mat3(modelMatrix)*normal;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   `uniform sampler2D map;uniform float uLit;varying vec3 vP,vN;varying vec2 vU;void main(){vec3 t=texture(map,vU).rgb;vec3 c=mix(cel(t,normalize(vN),shadowAt(vP,normalize(vN))),t*mix(1.,.92,uNight),max(uLit,max(.35,uNight)));gl_FragColor=vec4(fog(c,vP),1.);}`,{side:THREE.DoubleSide,casts:false,uniforms:{map:{value:map},uLit:{value:0}}})};
function geo(m,name,pal,c0){const d=part(m,name);if(!d)return null;const n=d.n,p=new Float32Array(n*3),q=new Float32Array(n*3),c=new Float32Array(n*4);for(let i=0;i<n;i++){const o=i*7,k=pal[d.v[o+6]]||[.5,.5,.5,.2];for(let j=0;j<3;j++){p[i*3+j]=d.v[o+j]*K-(c0?c0[j]:0);q[i*3+j]=d.v[o+3+j]/127}for(let j=0;j<4;j++)c[i*4+j]=k[j]??.25}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('color',new THREE.BufferAttribute(c,4));g.setIndex(new THREE.BufferAttribute(d.i.slice(),1));return g}

// ---- instruments. lo..hi is the scale, a0..a1 where it starts and ends (degrees, 0 is up, clockwise), num how often a number is printed
const BASE={a0:-135,a1:135};
const KIND={
 tach:s=>({lo:0,hi:Math.ceil((s.red+900)/1000),step:1,sub:4,red:s.red/1000,lab:'x1000 r/min',v:v=>v.rpm/1000}),
 speed:s=>({lo:0,hi:240,step:40,sub:4,lab:'km/h',v:v=>v.v.length()*3.6}),
 boost:s=>({lo:0,hi:3,step:1,sub:4,red:2.6,lab:'bar',v:v=>v.boost*2.4}),
 oilp:s=>({lo:0,hi:8,step:2,sub:2,lab:'oil bar',v:(v,c)=>v.rpm<300?0:clamp(1.4+v.rpm/s.red*5.2-c.heat*.8,0,8)}),
 oilt:s=>({lo:50,hi:150,step:50,sub:5,red:130,lab:'oil °C',v:(v,c)=>62+c.heat*52}),
 water:s=>({lo:40,hi:120,step:40,sub:4,red:108,lab:'water °C',v:(v,c)=>55+c.heat*38+(v.dmg?v.dmg.engine*22:0)}),
 fuel:s=>({lo:0,hi:1,step:.5,sub:2,red:-1,names:['E','½','F'],lab:'fuel',v:(v,c)=>.82-c.used}),
 volt:s=>({lo:8,hi:16,step:4,sub:4,lab:'volts',v:v=>v.rpm<300?12.1:13.9}),
 amp:s=>({lo:-60,hi:60,step:60,sub:3,lab:'amps',v:v=>v.rpm/s.red*22}),
 psi:s=>({lo:0,hi:60,step:20,sub:4,lab:'psi',v:(v,c,g)=>(g.r_?v.tune.pr:v.tune.pf)}),
 clock:s=>({lo:0,hi:12,step:3,sub:3,a0:0,a1:360,names:['12','3','6','9',''],lab:'',v:()=>CAB.hour%12,v2:()=>(CAB.hour%1)*12}),
 watch:s=>({lo:0,hi:60,step:15,sub:3,a0:0,a1:360,names:['60','15','30','45',''],lab:'',v:()=>CAB.time%60,v2:()=>(CAB.time/60)%60,snap:1}),
};
const INK={black:{f:'#121416',i:'#eceae2',n:'#ff6a2b'},white:{f:'#efeee8',i:'#1b1d20',n:'#e0351f'},yellow:{f:'#1a1a18',i:'#f2c230',n:'#ff4326'},amber:{f:'#17130e',i:'#f0a13a',n:'#ff5a26'},green:{f:'#101512',i:'#bfe8c4',n:'#ff5a2b'},cream:{f:'#ece2c6',i:'#2a2620',n:'#22201c'}};
const inst=(g,s)=>({...BASE,...KIND[g.k](s),...g.o,g});
const font=(c,w,px)=>{c.font=`${w} ${px}px "Saira Condensed","Arial Narrow",sans-serif`;c.textAlign='center';c.textBaseline='middle'};
function drawFace(c,x,y,S,q){const R=S/2,I=INK[q.g.face]||INK.black,red=q.redc||'#e8321f';c.save();c.translate(x+R,y+R);c.fillStyle=I.f;c.beginPath();c.arc(0,0,R,0,TAU);c.fill();
  const A=v=>(q.a0+(v-q.lo)/(q.hi-q.lo)*(q.a1-q.a0))*Math.PI/180-Math.PI/2,big=S>150;c.strokeStyle=I.i;c.fillStyle=I.i;
  if(q.red>q.lo&&q.red<q.hi){c.strokeStyle=red;c.lineWidth=R*.075;c.beginPath();c.arc(0,0,R*.885,A(q.red),A(q.hi));c.stroke()}
  const n=Math.round((q.hi-q.lo)/q.step),t=n*q.sub;for(let i=0;i<=t;i++){const a=A(q.lo+(q.hi-q.lo)*i/t),m=i%q.sub===0,v=q.lo+(q.hi-q.lo)*i/t;c.strokeStyle=q.red>q.lo&&v>=q.red-1e-6?red:I.i;c.lineWidth=R*(m?.034:.018);c.beginPath();const r0=R*(m?.76:.83);c.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);c.lineTo(Math.cos(a)*R*.92,Math.sin(a)*R*.92);c.stroke()}
  font(c,700,R*(big?.235:.29));for(let i=0;i<=n;i++){const v=q.lo+q.step*i,a=A(v),tx=q.names?q.names[i]??'':String(Math.round(v*100)/100);c.fillText(tx,Math.cos(a)*R*.565,Math.sin(a)*R*.565+R*.02)}
  if(q.lab){font(c,600,R*(big?.125:.18));c.globalAlpha=.85;c.fillText(q.lab,0,R*(q.a1-q.a0>300?.3:.62));c.globalAlpha=1}
  if(q.tri){font(c,700,R*.15);c.fillStyle='#0c0d0e';c.fillRect(-R*.3,R*.24,R*.6,R*.17);c.fillStyle='#e9e6da';c.fillText(q.tri,0,R*.335)}
  c.restore()}
function book(c,x,y,w,h){c.fillStyle='#f1eddf';c.fillRect(x,y,w,h);c.strokeStyle='#25272a';c.lineWidth=Math.max(1,w*.008);const n=4;for(let i=0;i<n;i++){const Y=y+h*i/n,H=h/n;c.strokeRect(x+w*.04,Y+H*.06,w*.92,H*.88);c.beginPath();c.moveTo(x+w*.30,Y+H*.06);c.lineTo(x+w*.30,Y+H*.94);c.moveTo(x+w*.62,Y+H*.06);c.lineTo(x+w*.62,Y+H*.94);c.stroke();c.fillStyle='#25272a';font(c,700,H*.34);c.fillText(['0.42','1.18','1.90','2.65'][i],x+w*.17,Y+H*.5);const cx=x+w*.46,cy=Y+H*.52;c.lineWidth=w*.018;c.beginPath();c.moveTo(cx,cy+H*.3);c.lineTo(cx,cy);c.lineTo(cx+[-1,1,-.6,.9][i]*w*.09,cy-H*.26);c.stroke();c.lineWidth=w*.008;for(let k=0;k<3;k++){c.beginPath();c.moveTo(x+w*.66,Y+H*(.28+k*.2));c.lineTo(x+w*(.88-.05*((k+i)%3)),Y+H*(.28+k*.2));c.stroke()}}}
const COLS={red:'#ff3b26',green:'#8dff7a',amber:'#ffb03a',white:'#f2f4f6',blue:'#7fd0ff',lcd:'#1d2614'};
const pad=(n,k,d=0)=>{const s=Math.max(0,n).toFixed(d);return s.padStart(k,' ')};
// one screen, drawn into its patch of the live texture
const SCREEN={
 lcd(c,w,h,v,s,o){const amber=o.c==='amber';c.fillStyle=amber?'#c98f34':'#a9bd6a';c.fillRect(0,0,w,h);c.fillStyle='#1b2110';const rr=clamp(v.rpm/s.red,0,1.02),n=26;for(let i=0;i<n;i++){const u=i/(n-1),x=w*(.07+.86*u),H=h*(.12+.22*u);c.globalAlpha=u<=rr?1:.13;c.fillRect(x,h*.42-H,w*.022,H)}c.globalAlpha=1;font(c,700,h*.44);c.fillText(v.gear<0?'R':v.gear||'N',w*.5,h*.70);font(c,700,h*.24);c.fillText(pad(v.v.length()*3.6,3),w*.22,h*.66);font(c,600,h*.11);c.fillText('km/h',w*.22,h*.85);font(c,700,h*.20);c.fillText(pad(v.rpm,4),w*.79,h*.62);font(c,700,h*.13);c.fillText(Math.round(55+o.cab.heat*38)+'°C',w*.79,h*.83)},
 tft(c,w,h,v,s,o){c.fillStyle='#0b0f14';c.fillRect(0,0,w,h);const rr=clamp(v.rpm/s.red,0,1.02),n=34;for(let i=0;i<n;i++){const u=i/(n-1),x=w*(.05+.88*u),y=h*(.50-.30*Math.sin(u*1.45)),H=h*(.10+.06*u);c.fillStyle=u<=rr?(u>.9?'#ff3a2a':u>.74?'#ffc23a':'#58c8ff'):'#26323d';c.fillRect(x,y-H*.5,w*.019,H)}
   c.fillStyle='#f4f7fa';font(c,700,h*.42);c.fillText(v.gear<0?'R':v.gear||'N',w*.5,h*.66);font(c,700,h*.21);c.fillText(pad(v.v.length()*3.6,3),w*.19,h*.70);c.fillText(pad(v.rpm,4),w*.81,h*.62);font(c,600,h*.09);c.fillStyle='#8fa3b3';c.fillText('km/h',w*.19,h*.86);c.fillText('r/min',w*.81,h*.76);c.fillStyle='#7be08a';c.fillText(Math.round(55+o.cab.heat*38)+'°  '+(v.boost*2.4).toFixed(1)+' bar',w*.80,h*.90);const t=CAB.time;if(t>0){c.fillStyle='#ffc23a';font(c,700,h*.12);c.fillText(Math.floor(t/60)+':'+(t%60).toFixed(1).padStart(4,'0'),w*.5,h*.93)}},
 trip(c,w,h,v,s,o){const k=o.c||'red';c.fillStyle=k==='lcd'?'#a9bd6a':'#130c0b';c.fillRect(0,0,w,h);c.fillStyle=COLS[k]||COLS.red;const two=(o.rows||2)>1;font(c,700,h*(two?.44:.72));c.fillText(pad(o.cab.dist/1000,6,2),w*.5,h*(two?.28:.54));if(two)c.fillText(pad(o.cab.leg/1000,6,2),w*.5,h*.75)},
 mech(c,w,h,v,s,o){c.fillStyle='#0e0f10';c.fillRect(0,0,w,h);const t=pad(o.cab.dist/10,5).replace(/ /g,'0').slice(-5);font(c,700,h*.62);for(let i=0;i<5;i++){c.fillStyle=i===4?'#c9402c':'#ece7d6';c.fillRect(w*(.06+i*.18),h*.12,w*.16,h*.76);c.fillStyle=i===4?'#fff':'#17181a';c.fillText(t[i],w*(.14+i*.18),h*.53)}},
 radio(c,w,h,v,s,o){const k=o.c||'amber';c.fillStyle=k==='lcd'?'#a9bd6a':'#15110a';c.fillRect(0,0,w,h);c.fillStyle=COLS[k];const t=CAB.radio&&CAB.song?CAB.song.toUpperCase():'STAGE 74.25';font(c,700,h*.62);c.save();c.beginPath();c.rect(w*.03,0,w*.94,h);c.clip();const W=c.measureText(t).width;if(W>w*.92){c.textAlign='left';const x=(o.cab.clk*w*.22)%(W+w*.3);c.fillText(t,w*.04-x,h*.54);c.fillText(t,w*.04-x+W+w*.3,h*.54)}else c.fillText(t,w*.5,h*.54);c.restore()},
 gps(c,w,h,v,s,o){c.fillStyle='#0e1a22';c.fillRect(0,0,w,h);const y=v.yaw,m=Math.min(w,h);c.save();c.translate(w*.5,h*.56);c.rotate(y);c.strokeStyle='#22404f';c.lineWidth=m*.012;const ox=(v.pos.x/12)%1,oz=(v.pos.z/12)%1;for(let i=-6;i<=6;i++){c.beginPath();c.moveTo((i+ox)*m*.16,-m);c.lineTo((i+ox)*m*.16,m);c.moveTo(-m,(i+oz)*m*.16);c.lineTo(m,(i+oz)*m*.16);c.stroke()}c.restore();c.fillStyle='#ffb03a';c.beginPath();c.moveTo(w*.5,h*.40);c.lineTo(w*.5+m*.09,h*.68);c.lineTo(w*.5,h*.62);c.lineTo(w*.5-m*.09,h*.68);c.fill();c.fillStyle='#e8f0f4';font(c,700,h*.17);c.fillText(String(Math.round((y*-57.3+720)%360)).padStart(3,'0')+'°',w*.5,h*.14);font(c,700,h*.13);c.fillText((o.cab.leg/1000).toFixed(2)+' km',w*.5,h*.90)}
};
export function forget(key){faces.get(key)?.t.dispose();faces.delete(key)} // for the workshop, when a cabin is swapped
const faces=new Map; // the printed dials are the same for every car of a kind
function atlas(key,G,s){let a=faces.get(key);if(a)return a;const W=1024,cv=document.createElement('canvas'),c=cv.getContext('2d');let x=2,y=2,H=0;const at=[];for(const q of G){const S=[clamp(Math.round((q.w||q.r*2)*2900),72,380),clamp(Math.round((q.h||q.r*2)*2900),72,380)];if(x+S[0]+2>W){x=2;y+=H+2;H=0}at.push([x,y,...S]);x+=S[0]+2;H=Math.max(H,S[1])}cv.width=W;cv.height=Math.max(64,Math.ceil((y+H+2)/64)*64);c.fillStyle='#121416';c.fillRect(0,0,cv.width,cv.height);
  G.forEach((q,i)=>{const[x,y,w,h]=at[i];if(q.k==='book')book(c,x,y,w,h);else drawFace(c,x,y,w,inst(q,s))});const t=new THREE.CanvasTexture(cv);t.anisotropy=4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;a={t,at,W,H:cv.height};faces.set(key,a);return a}
const basis=q=>{const n=new V3(...q.n).normalize(),u=new V3(...q.u);u.addScaledVector(n,-u.dot(n)).normalize();return{c:new V3(...q.c),n,u,r:new V3().crossVectors(u,n)}}; // r: to the right as you look at it
function plates(L){const p=[],q=[],uv=[],ix=[];for(const{b,w,h,uv:[u0,v0,u1,v1],round}of L){const o=p.length/3,N=round?28:4;const add=(x,y)=>{const k=b.c.clone().addScaledVector(b.r,x*w/2).addScaledVector(b.u,y*h/2);p.push(k.x,k.y,k.z);q.push(b.n.x,b.n.y,b.n.z);uv.push(lerp(u0,u1,x*.5+.5),lerp(v0,v1,y*.5+.5))};if(round){add(0,0);for(let i=0;i<N;i++)add(Math.sin(i/N*TAU),Math.cos(i/N*TAU));for(let i=0;i<N;i++)ix.push(o,o+1+(i+1)%N,o+1+i)}else{add(-1,-1);add(1,-1);add(1,1);add(-1,1);ix.push(o,o+1,o+2,o,o+2,o+3)}}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(q,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);return g}
const hex=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**1);
class Dyn{ // a small mesh whose points are moved every frame
  constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
  v(a,n,c){this.p.push(a.x,a.y,a.z);this.n.push(n.x,n.y,n.z);this.c.push(...c);return this.p.length/3-1}
  mesh(){const g=new THREE.BufferGeometry;for(const[k,a,z]of[['position',this.p,3],['normal',this.n,3],['color',this.c,4]])g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),z).setUsage(THREE.DynamicDrawUsage));g.setIndex(this.i);const m=new THREE.Mesh(g,inMat);m.frustumCulled=false;return m}}
const LAMP={on:()=>1,off:()=>0,oil:v=>v.rpm<500||(v.dmg&&v.dmg.engine>.5),batt:v=>v.rpm<500,hand:v=>v.ctl.hand>.5,shift:(v,s)=>v.rpm>s.red*.93,dmg:v=>v.dmg&&v.dmg.engine+v.dmg.body>.5,led:(v,s,q)=>v.rpm>s.red*q.th,turbo:v=>v.boost>.8,lights:()=>CAB.dark};
const a=new V3,b=new V3,d=new V3,e=new V3,h1=new V3,m1=new THREE.Quaternion,Z=new V3(0,0,1),X=new V3(1,0,0),up=new V3(0,1,0);

export class Cabin{
  constructor(model,s,liv){mats();const M=s.mesh,I=this.I=M.in,pal=I.pal.map(c=>c==='base'?[...liv.base,.45]:c==='a'?[...liv.a,.3]:c==='b'?[...liv.b,.3]:c);this.s=s;this.key=model.key;this.m=model;this.root=new THREE.Group;model.root.add(this.root);
    const add=(name,c0)=>{const g=geo(M.inm,name,pal,c0);if(!g)return null;const m=new THREE.Mesh(g,inMat);this.root.add(m);return m};
    this.big=add('IA');this.fine=new THREE.Group;this.root.add(this.fine);const f=add('IB');if(f)this.fine.add(f);this.detail=f;
    // things that move about a pivot
    const pivot=(name,q)=>{if(!q)return null;const m=add(name,q.p);if(m)m.position.set(...q.p);return m};this.wheel=pivot('SW',I.wheel);if(I.wheel)this.ax=new V3(...I.wheel.a).normalize();
    this.lever=pivot('SH',I.shift);this.hb=pivot('HB',I.hand);this.pd=(I.pedals||[]).map((q,i)=>pivot('P'+i,q));for(const m of[this.lever,this.hb,...this.pd])if(m)this.fine.add(m);
    // dials
    this.crew=new THREE.Group;const cm=add('CREW');if(cm){this.crew.add(cm);if(model.gfx){model.gfx.caster(cm);model.casts.push(cm)}}this.root.add(this.crew);
    const G=I.gauges||[],Sc=I.screens||[];this.q=[];if(G.length){const A=atlas(this.key,G,s),L=G.map((g,i)=>{const[x,y,w,h]=A.at[i];return{b:basis(g),w:g.w||g.r*2,h:g.h||g.r*2,round:!g.w,uv:[x/A.W,1-(y+h)/A.H,(x+w)/A.W,1-y/A.H]}});this.dials=new THREE.Mesh(plates(L),faceMat(A.t));this.fine.add(this.dials);
      const D=new Dyn;G.forEach((g,i)=>{if(g.k==='book')return;const q=inst(g,s),B=L[i].b,I2=INK[g.face]||INK.black,col=[...hex(q.needle||I2.n).map(v=>v+1),0],hub=[.05,.05,.055,.3];q.b=B;q.x=q.lo;q.at=[];const nd=(k,len,w,c,z)=>{const o=D.p.length/3;for(let j=0;j<4;j++)D.v(B.c,B.n,c);D.i.push(o,o+1,o+2,o,o+2,o+3);q.at.push([o,len*g.r,w*g.r,z,k])};nd('v',.80,.045,col,.0022);if(q.v2)nd('v2',.55,.06,[...hex(I2.i).map(v=>v+1),0],.0016);
          const o=D.p.length/3,z=B.c.clone().addScaledVector(B.n,.0032);D.v(z,B.n,hub);for(let j=0;j<9;j++)D.v(z.clone().addScaledVector(B.r,Math.sin(j/9*TAU)*g.r*.12).addScaledVector(B.u,Math.cos(j/9*TAU)*g.r*.12),B.n,hub);for(let j=0;j<9;j++)D.i.push(o,o+1+(j+1)%9,o+1+j);this.q.push(q)});if(D.p.length){this.nd=D.mesh();this.fine.add(this.nd)}}
    if(Sc.length){let W=512,x=0,y=0,H=0;const at=Sc.map(q=>{const w=Math.min(W,Math.round(clamp(q.w*2100,64,420))),h=Math.round(clamp(q.h*2100,28,300));if(x+w>W){x=0;y+=H+2;H=0}const r=[x,y,w,h];x+=w+2;H=Math.max(H,h);return r}),cv=document.createElement('canvas');cv.width=W;cv.height=Math.ceil((y+H)/32)*32;this.cx=cv.getContext('2d');this.tex=new THREE.CanvasTexture(cv);this.tex.generateMipmaps=false;this.tex.minFilter=THREE.LinearFilter;this.sc=Sc.map((q,i)=>({...q,at:at[i]}));
      const m=faceMat(this.tex);m.uniforms.uLit.value=.9;this.scm=new THREE.Mesh(plates(Sc.map((q,i)=>{const[x,y,w,h]=at[i];return{b:basis(q),w:q.w,h:q.h,uv:[x/W,1-(y+h)/cv.height,(x+w)/W,1-y/cv.height]}})),m);this.fine.add(this.scm)}
    const La=I.lamps||[];if(La.length){const D=new Dyn;this.la=La.map(q=>{const B=basis(q),o=D.p.length/3,c=hex(q.col||'#ff3b26'),off=[...c.map(v=>v*.16+.02),.5];D.v(B.c.clone().addScaledVector(B.n,q.r*.35),B.n,off);for(let j=0;j<8;j++)D.v(B.c.clone().addScaledVector(B.r,Math.sin(j/8*TAU)*q.r).addScaledVector(B.u,Math.cos(j/8*TAU)*q.r),B.n,off);for(let j=0;j<8;j++)D.i.push(o,o+1+(j+1)%8,o+1+j);return{...q,o,off,lit:[...c.map(v=>v+1),0],s:0}});this.lm=D.mesh();this.fine.add(this.lm)}
    if(I.arms&&this.wheel)this.arm(pal,liv);
    this.st=0;this.g=1;this.gx=0;this.gz=0;this.hd=0;this.heat=.25;this.used=0;this.dist=0;this.leg=0;this.clk=0;this.tk=9;this.fine.visible=false;this.lt=0}
  // arms: shoulder to elbow to a hand that follows the rim
  arm(pal,liv){const D=new Dyn,c=[...liv.a,.12],g=[.09,.09,.10,.1],N=7;this.bones=[];const tube=(k,r0,r1,col)=>{const o=D.p.length/3;for(let e=0;e<2;e++)for(let j=0;j<N;j++)D.v(a.set(0,0,0),up,col);for(let j=0;j<N;j++){const q=(j+1)%N;D.i.push(o+j,o+q,o+N+j,o+q,o+N+q,o+N+j)}this.bones.push({o,r0,r1,k})};for(const k of[0,1]){tube([k,0],.052,.044,c);tube([k,1],.045,.034,c);tube([k,2],.040,.034,g);tube([k,3],.036,.022,g)}this.N=N;this.am=D.mesh();this.crew.add(this.am);this.ha=99}
  reach(){const I=this.I,W=I.wheel,ang=clamp(this.st,-1.75,1.75);if(Math.abs(ang-this.ha)<.012)return;this.ha=ang;const C=a.set(...W.p),r=b.copy(up).addScaledVector(this.ax,-up.dot(this.ax)).normalize(),lf=d.crossVectors(this.ax,r).normalize(),P=this.am.geometry.attributes.position,Q=this.am.geometry.attributes.normal;let n=0; // r is up on the wheel face. lf points to the driver's left
    for(const k of[0,1]){const sg=k?-1:1,S=new V3(...I.arms[k]),t=ang+sg*1.38,H=C.clone().addScaledVector(r,Math.cos(t)*W.R).addScaledVector(lf,Math.sin(t)*W.R).addScaledVector(this.ax,.012),wr=H.clone().addScaledVector(this.ax,.055).add(h1.copy(S).sub(H).normalize().multiplyScalar(.03));let L=wr.distanceTo(S),l1=.30,l2=.27;if(L>l1+l2-.01){const q=L/(l1+l2-.01);l1*=q;l2*=q}const u=wr.clone().sub(S).normalize(),x=(L*L+l1*l1-l2*l2)/(2*L),y=Math.sqrt(Math.max(0,l1*l1-x*x)),w=new V3(sg*.55,-1,-.1);w.addScaledVector(u,-w.dot(u)).normalize();const E=S.clone().addScaledVector(u,x).addScaledVector(w,y),tan=new V3().crossVectors(this.ax,H.clone().sub(C)).normalize();
      for(const[A,B]of[[S,E],[E,wr],[wr,H],[H.clone().addScaledVector(tan,-.045),H.clone().addScaledVector(tan,.05)]]){const bo=this.bones[n++],dr=e.copy(B).sub(A).normalize(),s1=new V3().crossVectors(Math.abs(dr.y)>.9?X:up,dr).normalize(),s2=new V3().crossVectors(dr,s1);for(let q=0;q<2;q++)for(let j=0;j<this.N;j++){const t=j/this.N*TAU,i=bo.o+q*this.N+j,cx=Math.cos(t),sx=Math.sin(t),R=q?bo.r1:bo.r0,O=q?B:A;Q.setXYZ(i,s1.x*cx+s2.x*sx,s1.y*cx+s2.y*sx,s1.z*cx+s2.z*sx);P.setXYZ(i,O.x+Q.getX(i)*R,O.y+Q.getY(i)*R,O.z+Q.getZ(i)*R)}}}P.needsUpdate=Q.needsUpdate=true}
  // called with the car every frame. cam: where the picture is taken from, or null
  pose(v,cam,dt){const s=this.s,I=this.I;dt=clamp(dt,0,.1);let near=true;if(cam){const D=cam.position.distanceTo(this.m.root.position)*cam.fov/60;near=D<14;this.big.visible=D<120}this.fine.visible=near;
    // the wheel really turns: more than once round for a hairpin, as fast as a quick pair of hands
    const want=(v.st||0)*RATIO,lim=17*dt;this.st+=clamp((want-this.st)*(1-Math.exp(-22*dt)),-lim,lim);if(this.wheel)this.wheel.quaternion.setFromAxisAngle(this.ax,this.st);if(!near)return;
    if(this.am&&this.crew.visible)this.reach();this.clk+=dt;const sp=v.v.length();this.dist+=sp*dt;this.leg+=sp*dt;this.heat+=((v.rpm<300?0:.55+.45*(v.thr||0))-this.heat)*dt*.02;this.used=Math.min(.6,this.used+sp*dt*4e-6);
    if(this.lever){const S=I.shift;if(v.gear!==this.g){this.kick=v.gear>this.g?1:-1;this.kt=.22;this.g=v.gear}let x=0,z=0;if(S.seq){this.kt=Math.max(0,(this.kt||0)-dt);x=-(this.kick||0)*Math.sin(clamp(this.kt/.22,0,1)*Math.PI)*.20}else{const g=v.gear<0?6:v.gear;x=(g%2?.15:-.15);z=[-1,0,1][Math.floor((g-1)/2)]*.13}const k=1-Math.exp(-16*dt);this.gx+=(x-this.gx)*k;this.gz+=(z-this.gz)*k;this.lever.quaternion.setFromAxisAngle(X,this.gx).multiply(m1.setFromAxisAngle(Z,this.gz))}
    if(this.hb){this.hd+=((v.ctl.hand>.5?1:0)-this.hd)*(1-Math.exp(-14*dt));this.hb.quaternion.setFromAxisAngle(a.set(...I.hand.a).normalize(),this.hd*I.hand.t)}
    if(this.pd.length){const c=v.ctl,q=[this.kt>.06?1:0,v.brk??c.brake,v.thr??c.throttle],n=this.pd.length;this.pv=this.pv||[0,0,0];this.pd.forEach((m,i)=>{if(!m)return;const k=n===2?i+1:i;this.pv[k]+=(q[k]-this.pv[k])*(1-Math.exp(-20*dt));m.quaternion.setFromAxisAngle(X,this.pv[k]*(I.pedals[i].t??.28))})}
    if(this.nd){const P=this.nd.geometry.attributes.position;for(const q of this.q){const t=clamp(q.v(v,this,q.g),q.lo-(q.hi-q.lo)*.02,q.hi+(q.hi-q.lo)*.03);q.x=q.snap?t:q.x+(t-q.x)*(1-Math.exp(-(q.g.k==='tach'?26:12)*dt));for(const[o,len,w,z,k]of q.at){const val=k==='v'?q.x:q.v2(v,this),t=(q.a0+(val-q.lo)/(q.hi-q.lo)*(q.a1-q.a0))*Math.PI/180,B=q.b,S=Math.sin(t),C=Math.cos(t);const put=(i,l,x)=>{const u=l*C-x*S,r=l*S+x*C;P.setXYZ(o+i,B.c.x+B.u.x*u+B.r.x*r+B.n.x*z,B.c.y+B.u.y*u+B.r.y*r+B.n.y*z,B.c.z+B.u.z*u+B.r.z*r+B.n.z*z)};put(0,-len*.22,-w);put(1,-len*.22,w);put(2,len,w*.28);put(3,len,-w*.28)}}P.needsUpdate=true}
    if(this.la){const C=this.lm.geometry.attributes.color;let up=false;for(const q of this.la){const on=LAMP[q.k](v,s,q)?1:0;if(on!==q.s){q.s=on;up=true;for(let i=0;i<9;i++)C.array.set(on?q.lit:q.off,(q.o+i)*4)}}if(up)C.needsUpdate=true}
    // screens are redrawn fifteen times a second in your car, and now and then in the others
    if(this.sc){this.tk+=dt;if(this.tk>(v.human?.066:1.5)){this.tk=0;const c=this.cx;for(const q of this.sc){const[x,y,w,h]=q.at;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);SCREEN[q.k](c,w,h,v,s,{...q.o,cab:this});c.restore()}this.tex.needsUpdate=true}}}
  dispose(){this.dials?.material.dispose();this.scm?.material.dispose();this.tex?.dispose()}
}
