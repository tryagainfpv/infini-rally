// Engine sound. For each car a set of loops is computed once: every cylinder's blowdown pulse goes through its own
// primary length, then the exhaust's standing waves and silencer body, plus intake and valve-train noise.
// Playback crossfades neighbouring rpm loops and blends on-throttle with overrun, the way sampled engines work.
export const SR=32000;
const I4=[0,.25,.5,.75],I5=[0,.2,.4,.6,.8],V8=[0,.125,.25,.375,.5,.625,.75,.875];
// fire: firing points in one 720 degree cycle. run: primary lengths (m). tail: tailpipe (m). body: silencer peaks [Hz, Q, gain].
// rasp: high end let through. intake: induction level. rough: cylinder to cylinder spread. bass, drive: tone.
export const ENG={
 kestrel:{fire:I4,run:[.62,.6,.61,.63],tail:2.3,refl:.42,body:[[135,2.2,1.1],[390,2.5,1.0],[1150,2.2,.75],[2500,2.5,.5]],rasp:4200,intake:.35,rough:.07,bass:1,drive:2.1,turbo:.9,whine:.8,pops:1,flutter:.2},
 halvard:{fire:I4,run:[.78,.84,.86,.77],tail:2.9,refl:.55,body:[[105,2.4,1.25],[265,2.2,1.15],[620,2.4,.9],[1700,2.2,.5]],rasp:3600,intake:1.15,rough:.10,bass:1.15,drive:1.7,turbo:0,whine:.35,pops:.35,flutter:0},
 corvo:{fire:I5,run:[.55,.72,.6,.75,.57],tail:1.7,refl:.5,body:[[150,2,1.2],[330,2.4,1.25],[760,2.2,1.15],[2100,2,.75]],rasp:5200,intake:.4,rough:.15,bass:1.1,drive:2.6,turbo:1.1,whine:.7,pops:1.3,flutter:1},
 sorano:{fire:I4,run:[.52,1.28,1.32,.50],tail:2.5,refl:.45,body:[[92,2.4,1.5],[215,2.2,1.3],[540,2.4,.85],[1500,2.2,.5]],rasp:3300,intake:.35,rough:.13,bass:1.35,drive:2,turbo:.8,whine:.7,pops:.9,flutter:.5},
 merle:{fire:I4,run:[.6,.66,.62,.7],tail:1.1,refl:.6,body:[[170,2.2,1.1],[430,2.4,1.25],[1020,2.2,1],[2400,2.2,.6]],rasp:4600,intake:1.0,rough:.11,bass:.95,drive:2,turbo:0,whine:.4,pops:.5,flutter:0},
 pip:{fire:I4,run:[.4,.42,.42,.4],tail:2.0,refl:.5,body:[[190,2.2,1.0],[520,2.6,1.25],[1300,2.2,.85],[2900,2.4,.4]],rasp:4200,intake:.85,rough:.12,bass:.8,drive:1.7,turbo:0,whine:.75,pops:.4,flutter:0},
 orrin:{fire:I4,run:[.6,.72,.74,.58],tail:2.4,refl:.42,body:[[112,2.3,1.35],[270,2.2,1.2],[680,2.4,.95],[1900,2.2,.55]],rasp:3900,intake:.35,rough:.09,bass:1.2,drive:2.1,turbo:.9,whine:.8,pops:1,flutter:.3},
 juno:{fire:[0,.3333,.6667],run:[.5,.55,.52],tail:2.0,refl:.5,body:[[125,2.2,1.25],[300,2.4,1.25],[820,2.2,1],[2300,2.2,.6]],rasp:4700,intake:.45,rough:.13,bass:1.1,drive:2.4,turbo:1,whine:.75,pops:1.2,flutter:.6},
 zest:{fire:I4,run:[.42,.45,.44,.41],tail:1.8,refl:.5,body:[[165,2.2,1.05],[460,2.5,1.2],[1200,2.2,.8],[2700,2.4,.4]],rasp:3900,intake:.5,rough:.11,bass:.9,drive:1.9,turbo:.8,whine:.5,pops:.8,flutter:.3},
 calder:{fire:V8,run:[.55,.62,.58,.66,.64,.56,.6,.63],tail:2.8,refl:.4,body:[[84,2.2,1.55],[190,2.2,1.3],[520,2.2,.95],[1500,2.2,.5]],rasp:3300,intake:.4,rough:.10,bass:1.4,drive:2.1,turbo:.7,whine:.35,pops:.8,flutter:0},
 solenne:{fire:[0,.1667,.3333,.5,.6667,.8333],run:[.6,.63,.66,.66,.63,.6],tail:2.7,refl:.5,body:[[118,2.4,1.2],[290,2.6,1.3],[900,2.4,1],[2000,2.4,.7]],rasp:4600,intake:.5,rough:.06,bass:1.1,drive:2,turbo:1.1,whine:.4,pops:.8,flutter:.9},
 bastion:{fire:V8,run:[.5,.95,.55,1.0,.98,.52,1.02,.54],tail:3.1,refl:.42,body:[[72,2.2,1.7],[165,2.2,1.35],[410,2.2,.85],[1100,2.2,.45]],rasp:2600,intake:.45,rough:.12,bass:1.5,drive:1.9,turbo:0,whine:.25,pops:.4,flutter:0}
};
const rnd=seed=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
export function points(idle,red){const p=[idle];let r=idle*1.55;while(r<red*.88){p.push(r);r=Math.min(r*1.38,r+1500)}p.push(red);return p.map(r=>SR*120/Math.round(SR*120/r))} // whole samples per cycle, so loops stay in step
export function renderLoop(d,rpm,on,seed=1){
  const cyc=Math.round(SR*120/rpm),K=Math.max(8,Math.ceil(.75*SR/cyc)),n=cyc*K,R=rnd(seed*7919+rpm),x=new Float32Array(n),inn=new Float32Array(n),nc=d.fire.length;
  const amp=d.fire.map(()=>1+(R()-.5)*2*d.rough),ns=new Float32Array(4096).map(()=>R()*2-1),load=on?1:.34,hi=rpm/7000;
  // blowdown gets sharper with revs and load
  for(let c=0;c<K;c++)for(let i=0;i<nc;i++){const a=amp[i]*(1+(R()-.5)*(on?.10:.34))*load,t0=(c+d.fire[i]+(R()-.5)*.0016)*cyc+d.run[i]/520*SR,rise=SR*(on?.00022:.0004),dec=Math.min(cyc*.055/nc*4,SR*(on?.0021:.003)),L=Math.min(cyc,Math.round(dec*7)),k0=(R()*4096)|0;
      for(let j=0;j<L;j++){const u=j-(t0%1),e=(1-Math.exp(-Math.max(0,u)/rise))*Math.exp(-Math.max(0,u)/dec),q=(Math.floor(t0)+j)%n;x[q]+=a*(e-.42*Math.exp(-(((u-dec*2.6)/(dec*1.1))**2)))+a*e*ns[(k0+j)&4095]*(on?.20:.12)*(.6+hi)}
      // induction gulp, half a revolution later
      const t1=((c+d.fire[i]+.45)*cyc)|0,w=cyc*.16;for(let j=0;j<w;j++){const s=Math.sin(Math.PI*j/w);inn[(t1+j)%n]+=(on?1:.12)*s*(s+ns[(k0+j*3)&4095]*.5)*amp[(i+1)%nc]}
      // valve seat tick
      for(let j=0;j<40;j++)inn[((t0+cyc*.27)|0)+j<n?((t0+cyc*.27)|0)+j:j]+=ns[(j*7+i*51)&4095]*.10*(1-j/40)*hi}
  // everything after this is linear or memoryless, run twice round the loop so the ends meet exactly
  const y=new Float32Array(n),D=Math.max(8,Math.round(2*d.tail/480*SR)),buf=new Float32Array(D);let bi=0,lp=0,o1=0,o2=0;
  const bq=(f,q,g,type)=>{const w=2*Math.PI*Math.min(f,SR*.45)/SR,al=Math.sin(w)/(2*q),c=Math.cos(w);let b0,b1,b2,a0=1+al,a1=-2*c,a2=1-al;if(type==='bp'){b0=al*g;b1=0;b2=-al*g}else if(type==='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0}else{b0=(1-c)/2;b1=1-c;b2=b0}return{b0:b0/a0,b1:b1/a0,b2:b2/a0,a1:a1/a0,a2:a2/a0,z1:0,z2:0}};
  const run=(f,v)=>{const o=f.b0*v+f.z1;f.z1=f.b1*v-f.a1*o+f.z2;f.z2=f.b2*v-f.a2*o;return o};
  const B=d.body.map(b=>bq(b[0],b[1],b[2]*2.2,'bp')),low=bq(on?d.rasp*(.55+.55*hi):d.rasp*.42,.75,1,'lp'),hp=bq(38,.7,1,'hp'),ih=bq(210+rpm*.05,2.4,2.2,'bp'),ih2=bq(900+rpm*.12,1.6,1.1,'bp'),bs=bq(95,.8,1,'lp');
  const dr=d.drive*(on?1:.75);for(let p=0;p<2;p++)for(let i=0;i<n;i++){const r=buf[bi];lp+=(r-lp)*.55;const v=x[i]-lp*d.refl;buf[bi]=v;if(++bi===D)bi=0;let s=v*.35;for(const b of B)s+=run(b,v);s+=run(bs,v)*.8*d.bass;s=Math.tanh(s*dr*.55)/(.55*dr)*1.25;s=run(low,s);const k=inn[i];s+=(run(ih,k)+run(ih2,k)*.6)*d.intake*(on?.75:.3);s=run(hp,s);if(p)y[i]=s}
  let e=0;for(let i=0;i<n;i++)e+=y[i]*y[i];e=Math.sqrt(e/n)||1;const lvl=(on?.17:.085)*(.62+.38*Math.min(1,hi*1.25))/e;let pk=0;for(let i=0;i<n;i++){y[i]=Math.tanh(y[i]*lvl*1.15)/1.15}
  return{y,cyc,K}
}
const cache=new Map;
export class EngineBank{ // the loops for one kind of car, computed a few at a time so nothing stalls
  static get(ctx,key,spec){let b=cache.get(key);if(!b)cache.set(key,b=new EngineBank(ctx,key,spec));return b}
  constructor(ctx,key,spec){this.d=ENG[key];this.pts=points(key==='bastion'?700:key==='kestrel'||key==='sorano'?950:900,spec.red);this.on=[];this.off=[];this.ready=false;const job=[];const mid=this.pts.length>>1;const order=this.pts.map((_,i)=>i).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid));for(const i of order){job.push([i,1],[i,0])}
    const go=()=>{const j=job.shift();if(!j){this.ready=true;return}const[i,on]=j,{y}=renderLoop(this.d,this.pts[i],!!on,i+1),b=ctx.createBuffer(1,y.length,SR);b.copyToChannel(y,0);(on?this.on:this.off)[i]=b;setTimeout(go,4)};setTimeout(go,0)}
}
export class EngineVoice{ // one audible engine
  constructor(ctx,out,rich){this.c=ctx;this.rich=rich;this.g=ctx.createGain();this.g.gain.value=0;this.lp=ctx.createBiquadFilter();this.lp.type='lowpass';this.lp.frequency.value=9000;this.pan=ctx.createStereoPanner?ctx.createStereoPanner():null;this.lp.connect(this.g);if(this.pan){this.g.connect(this.pan);this.pan.connect(out)}else this.g.connect(out);this.src=[];this.load=0;
    if(rich){const osc=(t)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type=t;g.gain.value=0;o.connect(g).connect(this.g);o.start();return{o,g}};this.w1=osc('triangle');this.w2=osc('sine');this.t1=osc('sine');this.t2=osc('sine')}}
  use(bank){if(this.bank===bank)return;this.stop();this.bank=bank}
  stop(){for(const s of this.src){try{s.s.stop()}catch(e){}s.s.disconnect();s.g.disconnect()}this.src=[];this.live=false}
  begin(){const c=this.c,b=this.bank,at=c.currentTime+.03; // same start and same glide for every loop keeps their firing pulses lined up
    b.pts.forEach((r,i)=>{for(const k of['on','off']){const s=c.createBufferSource(),g=c.createGain();s.buffer=b[k][i];s.loop=true;g.gain.value=0;s.playbackRate.value=1000/r;s.connect(g).connect(this.lp);s.start(at);this.src.push({s,g,i,on:k==='on'})}});this.live=true}
  // rpm, throttle 0 to 1, level, tone Hz, pan -1 to 1, pitch (doppler)
  set(rpm,thr,level,tone,pan=0,pitch=1){const c=this.c,t=c.currentTime,b=this.bank;if(!b)return;if(!b.ready){this.g.gain.setTargetAtTime(0,t,.05);return}if(!this.live){if(level<.01)return;this.begin()}
    this.load+=(thr-this.load)*.35;const P=b.pts,r=Math.max(P[0]*.8,rpm);let k=0;while(k<P.length-2&&P[k+1]<r)k++;const u=Math.max(0,Math.min(1,(r-P[k])/(P[k+1]-P[k]))),A=Math.cos(u*Math.PI/2),B=Math.sin(u*Math.PI/2),L=Math.sqrt(this.load),O=Math.sqrt(1-this.load*.96);
    for(const s of this.src){const w=s.i===k?A:s.i===k+1?B:0;s.g.gain.setTargetAtTime(w*(s.on?L:O),t,.018);s.s.playbackRate.setTargetAtTime(r/P[s.i]*pitch,t,.014)}
    this.g.gain.setTargetAtTime(level,t,.05);this.lp.frequency.setTargetAtTime(tone,t,.08);if(this.pan)this.pan.pan.setTargetAtTime(pan,t,.05)}
}
