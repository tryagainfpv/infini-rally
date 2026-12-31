// Ground sounds. One seamless loop per surface, built from many small events instead of one noise filter.
import {glide} from './engineaudio.js';
const SR=32000;
const rnd=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export function groundLoop(kind,sec=2.6){
  const n=Math.round(SR*sec),y=new Float32Array(n),R=rnd(kind.length*977+kind.charCodeAt(0));
  // a stone or twig: a struck resonance. a swish: a breath of filtered noise with soft edges
  const hit=(f,ms,g)=>{const o=(R()*n)|0,d=ms*SR/1000,w=6.2832*f/SR,L=(d*6)|0,p=R()*6.28;for(let i=0;i<L;i++)y[(o+i)%n]+=g*Math.exp(-i/d)*Math.sin(w*i+p)*(i<6?i/6:1)};
  const swish=(f,q,ms,g)=>{const o=(R()*n)|0,L=(ms*SR/1000)|0,w=6.2832*f/SR,al=Math.sin(w)/(2*q),c=Math.cos(w),a0=1+al;let z1=0,z2=0;for(let i=0;i<L;i++){const v=R()*2-1,u=al/a0*v+z1;z1=2*c/a0*u+z2;z2=-al/a0*v-(1-al)/a0*u;y[(o+i)%n]+=u*g*Math.sin(Math.PI*i/L)**2}};
  // crushed stone: a burst of noise with a dull centre and no pitch of its own
  const grit=(f,q,ms,g)=>{const o=(R()*n)|0,d=ms*SR/1000,L=(d*5)|0,w=6.2832*f/SR,al=Math.sin(w)/(2*q),c=Math.cos(w),a0=1+al;let z1=0,z2=0;for(let i=0;i<L;i++){const v=(R()*2-1)*Math.exp(-i/d)*Math.min(1,i/10),u=al/a0*v+z1;z1=2*c/a0*u+z2;z2=-al/a0*v-(1-al)/a0*u;y[(o+i)%n]+=u*g}};
  const bed=(lo,hi,g)=>{let a=0,a2=0,b=0;const ka=1-Math.exp(-6.2832*hi/SR),kb=1-Math.exp(-6.2832*lo/SR);const t=new Float32Array(n);for(let p=0;p<2;p++){const q=rnd(99);for(let i=0;i<n;i++){const v=q()*2-1;a+=(v-a)*ka;a2+=(a-a2)*ka;b+=(a2-b)*kb;t[i]=(a2-b)*g}}for(let i=0;i<n;i++)y[i]+=t[i]};
  const dull=f=>{const k=1-Math.exp(-6.2832*f/SR);let a=0,b=0;for(let p=0;p<2;p++)for(let i=0;i<n;i++){a+=(y[i]-a)*k;b+=(a-b)*k;if(p)y[i]=b}};
  if(kind==='dirt'){for(let i=0;i<5200;i++)grit(650+R()**1.5*1900,.55,1.5+R()*4,.25+(R()**3)*2.2);for(let i=0;i<520;i++)grit(280+R()*380,.6,7+R()*16,.8+R()**2*3);for(let i=0;i<30;i++)hit(55+R()*45,20+R()*16,.12+R()*.16);bed(45,190,5);bed(180,700,1.6);dull(1900)}
  else if(kind==='grass'){for(let i=0;i<130;i++)swish(1150+R()*1500,1.1,40+R()*95,2.4*R()**1.5+.4);for(let i=0;i<70;i++)swish(520+R()*420,1,70+R()*90,1.1);for(let i=0;i<60;i++)swish(2600+R()*1500,1.2,25+R()*50,.5);for(let i=0;i<46;i++)hit(65+R()*70,22+R()*18,.25+R()*.3)}
  else if(kind==='forest'){for(let i=0;i<110;i++)swish(900+R()*1500,1.1,35+R()*80,1.6*R()+.4);for(let i=0;i<120;i++)grit(1000+R()*1500,.8,2+R()*4,R()**2*4.5);for(let i=0;i<60;i++)hit(80+R()*90,20+R()*22,.35+R()*.45);bed(120,420,.5)}
  else if(kind==='sand'){bed(150,620,2.6);for(let i=0;i<70;i++)swish(520+R()*380,1.2,90+R()*160,.9)}
  else if(kind==='asphalt'){bed(60,260,3.2);bed(400,800,.3);for(let i=0;i<70;i++)swish(240+R()*160,2.5,120+R()*160,.7)}
  else{bed(170,620,2.4);for(let i=0;i<300;i++)swish(520+R()*900,.7,50+R()*110,.9);for(let i=0;i<160;i++)grit(700+R()*900,.6,3+R()*6,R()**2*1.0);dull(2100)} // wet: water thrown up by the tyres, a soft rush and no hiss
  let e=0;for(const v of y)e+=v*v;e=.15/Math.sqrt(e/n);for(let i=0;i<n;i++)y[i]=Math.tanh(y[i]*e*.9)/.9;return y}
export const KINDS=['dirt','grass','forest','sand','asphalt','wet'];
export class Ground{
  constructor(ctx,out){this.c=ctx;this.l={};let i=0;const go=()=>{const k=KINDS[i++];if(!k)return;const y=groundLoop(k),b=ctx.createBuffer(1,y.length,SR);b.copyToChannel(y,0);const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(g).connect(out);s.start(0,Math.random()*2);this.l[k]={s,g};setTimeout(go,8)};setTimeout(go,0)}
  // level 0 to 1 overall; cabin dulls nothing here, the caller scales it
  set(v,sp,level,wet){const w={dirt:0,grass:0,forest:0,sand:0,asphalt:0,wet:0},t=this.c.currentTime;let sl=0;for(const q of v.wheels)if(q.on){const k=q.surf.name==='rock'?'dirt':q.surf.name,road=k==='asphalt',a=Math.min(1,sp*(road?.022:.034)+(road?0:Math.min(q.slip,9)*.055));if(k in w)w[k]+=a/4;if(wet||q.water>.02)w.wet+=Math.min(1,sp*.03)*(q.water>.02?.9:road?.28:.14);sl+=q.slip/4}
    const gain={dirt:.62,grass:.62,forest:.66,sand:.6,asphalt:.42,wet:.30};for(const k in this.l){glide(this.l[k].g.gain,w[k]*gain[k]*level,.05,t);glide(this.l[k].s.playbackRate,k==='dirt'||k==='forest'?Math.min(1.16,.84+sp*.008+Math.min(sl,8)*.012):Math.min(1.5,.75+sp*.015+Math.min(sl,8)*.015),.08,t)}
    return w}
}
