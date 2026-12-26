import './filefetch.mjs';
// Handling tests on a flat test pad: same manoeuvres that tyre and car magazines use
import * as THREE from 'three';
import {W} from '../js/world.js';import {CARS,ORDER,defaultTune} from '../js/specs.js';
const N=2048;W.H.fill(20);W.roadD.fill(0);W.roadA.fill(1);W.norm.fill(127);for(let i=0;i<N*N;i++){W.norm[i*4+2]=0}W.detail=new Float32Array(256*256).fill(.5);
const P=await import('../js/physics.js');const{Vehicle,wx,DT}=P;const {default:_}={};
import('../js/world.js').then(m=>m.initHash?.());
export const pad=(kind)=>{ // tarmac, dirt, grass
  const d=kind==='grass'?30:0,a=kind==='tarmac'?1:0;W.roadD.fill(d);W.roadA.fill(a)};
export const car=(k,o={})=>{const v=new Vehicle(CARS[k],k);v.tune=defaultTune(CARS[k]);Object.assign(v.tune,o.tune||{});v.human=true;v.repair();v.reset(0,0,0);for(let i=0;i<40;i++)v.step();return v};
export const setV=(v,kmh)=>{v.v.set(0,0,kmh/3.6);for(const w of v.wheels)w.om=kmh/3.6/v.spec.R;const s=v.spec,gr=kmh/3.6/s.R*s.fin;let g=1;while(g<s.gears.length&&gr*s.gears[g-1]>s.red/9.549*.8)g++;v.gear=g;v.eng=Math.max(100,gr*s.gears[g-1])};
const lat=v=>{const y=v.yaw;return v.v.x*Math.cos(y)-v.v.z*Math.sin(y)};
export const beta=v=>v.v.length()>2?Math.atan2(lat(v),v.speed)*57.3:0;
export function brake(k,from,o){const v=car(k,o);setV(v,from);let d=0,t=0;v.ctl.brake=1;while(v.v.length()>.6&&t<20){v.step();d+=v.v.length()*DT;t+=DT}return d}
export function accel(k,to,o){const v=car(k,o);v.ctl.throttle=1;let t=0;while(v.speed*3.6<to&&t<30){v.step();t+=DT}return t}
export function skid(k,R,o){ // steady circle of radius R: highest speed that holds it
  const v=car(k,o);setV(v,30);v.pos.set(R,v.pos.y,0);let best=0,hold=0,tg=30,bs=0,st=0;for(let t=0;t<60;t+=DT){const r=Math.hypot(v.pos.x,v.pos.z),er=r-R,hd=Math.atan2(v.v.x,v.v.z),want=Math.atan2(-v.pos.z,v.pos.x)*1;const tx=-v.pos.z/r,tz=v.pos.x/r;const wantH=Math.atan2(tx,tz);let e=wantH-hd;while(e>Math.PI)e-=2*Math.PI;while(e<-Math.PI)e+=2*Math.PI;const inw=er*.06;const cmd=Math.max(-1,Math.min(1,(e*2.2+inw*-1*Math.sign(1))+ (st*0)));v.ctl.steer=Math.max(-1,Math.min(1,e*2.4-er*.10*1));const sp=v.v.length()*3.6;v.ctl.throttle=sp<tg?Math.min(1,.25+(tg-sp)*.3):0;v.step();tg+=DT*2.2;if(Math.abs(er)<2.5&&sp>best){best=sp;bs=beta(v);hold=v.ctl.steer}if(Math.abs(er)>9)break}return{g:(best/3.6)**2/R/9.81,kmh:best,beta:bs}}
export function step(k,kmh,st,o){ // sudden steering input: how fast it answers, whether it settles
  const v=car(k,o);setV(v,kmh);v.ctl.throttle=.25;let pk=0,tp=0,b=0,t90=0;const Y=[];for(let t=0;t<2.6;t+=DT){v.ctl.steer=st;v.step();Y.push(v.w.y);b=Math.max(b,Math.abs(beta(v)))}const fin=Y.slice(-20).reduce((a,c)=>a+c,0)/20;Y.forEach((y,i)=>{if(Math.abs(y)>pk){pk=Math.abs(y);tp=i*DT}if(!t90&&Math.abs(y)>.9*Math.abs(fin))t90=i*DT});return{t90,over:pk/Math.abs(fin),fin,beta:b}}
export function flick(k,kmh,o){ // lift, throw it in, power out: does it slide and can it be caught
  const v=car(k,o);setV(v,kmh);let b=0,spun=false;for(let t=0;t<5;t+=DT){if(t<.35){v.ctl.steer=.9;v.ctl.throttle=0;v.ctl.brake=.25}else{const q=beta(v),y=v.w.y;v.ctl.brake=0;v.ctl.steer=Math.max(-1,Math.min(1,q*.045*(o?.catch??1)-y*.25));v.ctl.throttle=.7}v.step();b=Math.max(b,Math.abs(beta(v)));if(Math.abs(beta(v))>100)spun=true}return{beta:b,spun,end:Math.abs(beta(v)),v:v.v.length()*3.6}}
export function hbt(k,kmh,o){ // handbrake turn: time and room to point the other way
  const v=car(k,o);setV(v,kmh);const y0=0;let yaw=0,t=0,x0=v.pos.clone();while(Math.abs(yaw)<Math.PI*.95&&t<6){v.ctl.steer=1;v.ctl.hand=t<1?1:0;v.ctl.throttle=t<.7?0:1;v.step();yaw+=v.w.y*DT;t+=DT}return{t,room:Math.hypot(v.pos.x-x0.x,v.pos.z-x0.z)}}
export function liftoff(k,kmh,R0,o){const v=car(k,o);setV(v,kmh);let b=0,y0=0;for(let t=0;t<4;t+=DT){v.ctl.steer=R0;v.ctl.throttle=t<2?.45:0;v.step();if(t>=1.9&&t<2)y0=v.w.y;if(t>2)b=Math.max(b,Math.abs(beta(v)))}return{beta:b,dy:v.w.y-y0}}
export {CARS,ORDER,wx,DT};
export function trail(k,kmh,o){ // brake into the corner, let it rotate, then drive out: how far round does it come and is it caught
  const v=car(k,o);setV(v,kmh);let b=0,spun=0,yaw=0,vmin=1e9;for(let t=0;t<4.5;t+=DT){const q=beta(v),y=v.w.y;if(t<.75){v.ctl.steer=1;v.ctl.brake=.55;v.ctl.throttle=0}else{v.ctl.brake=0;v.ctl.throttle=.85;v.ctl.steer=Math.max(-1,Math.min(1,.45+(q+14)*.05-Math.max(0,y-.9)*.5))}v.step();yaw+=v.w.y*DT*57.3;b=Math.max(b,Math.abs(q));if(Math.abs(q)>95)spun=1;vmin=Math.min(vmin,v.v.length()*3.6)}return{b,spun,yaw,vmin}}
