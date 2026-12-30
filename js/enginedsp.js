// Physical-style engine. Each cylinder fires its own pressure pulse, a little different every time, into its own header pipe. The headers
// meet in a collector, the collector feeds a long tailpipe, and echoes run up and down all of them. Induction, valve gear, turbo,
// gears and unburnt fuel going off in the hot pipe are separate sources. Runs in an AudioWorklet, or anywhere as a plain class.
const PI2=Math.PI*2,cl=(x,a,b)=>x<a?a:x>b?b:x,mx=(a,b,t)=>a+(b-a)*t;
const I4=[0,.25,.5,.75],I5=[0,.2,.4,.6,.8],I6=[0,1/6,2/6,.5,4/6,5/6],V8=[0,.125,.25,.375,.5,.625,.75,.875],XP=[0,1,0,0,1,0,1,1];
// fire: when each cylinder fires in a 720 degree cycle. run: header lengths (m), uneven lengths make the burble. bank: which pipe. tail: tailpipe (m).
// body: silencer resonances [Hz, Q, gain]
export const CARS={
 kestrel:{name:'Kestrel RS4',note:'Turbo four',red:7400,idle:1000,fire:I4,run:[.55,.62,.58,.66],tail:2.4,body:[[105,2.2,1.0],[330,2.2,1.1],[980,1.8,.9]],turbo:1,pops:1,whine:1},
 sorano:{name:'Sorano GT-X',note:'Turbo flat four, uneven headers',red:7000,idle:950,fire:I4,run:[.45,1.35,1.42,.50],tail:2.6,body:[[82,2.2,1.4],[230,2.2,1.3],[700,1.8,.9]],turbo:.9,pops:1,whine:.9},
 orrin:{name:'Sorano S-Four',note:'Turbo flat four',red:7000,idle:950,fire:I4,run:[.55,.95,1.0,.58],tail:2.5,body:[[95,2.2,1.3],[270,2.2,1.2],[820,1.8,.9]],turbo:1,pops:1,whine:1},
 juno:{name:'Juno R3',note:'Turbo three',red:7200,idle:1000,fire:[0,1/3,2/3],run:[.5,.58,.53],tail:2.1,body:[[110,2,1.2],[300,2.2,1.2],[900,1.8,1]],turbo:1,pops:1.2,whine:1},
 corvo:{name:'Corvo Gruppo',note:'Group B turbo five',red:8200,idle:1050,fire:I5,run:[.50,.74,.60,.80,.55],tail:1.8,body:[[125,2,1.1],[360,2.2,1.3],[1150,1.7,1.2]],turbo:1.2,pops:1.5,whine:1.1},
 solenne:{name:'Solenne GT',note:'Turbo straight six',red:7200,idle:850,fire:I6,run:[.6,.64,.68,.68,.64,.6],tail:2.8,body:[[110,2.2,1.1],[290,2.4,1.3],[1000,2,1]],turbo:1,pops:.9,whine:.5},
 calder:{name:'Calder Ridge S',note:'Turbo V8',red:6800,idle:750,fire:V8,bank:XP,run:[.55,.62,.58,.66,.64,.56,.6,.63],tail:2.9,body:[[72,2,1.5],[190,2.2,1.3],[620,1.8,.9]],turbo:.6,pops:1,whine:.4},
 zest:{name:'Zest 1.4T',note:'Small turbo four',red:6600,idle:950,fire:I4,run:[.42,.46,.44,.41],tail:1.9,body:[[140,2,1],[420,2.2,1.2],[1300,1.8,.8]],turbo:.8,pops:.9,whine:.6},
 pip:{name:'Pip 1100',note:'Sixties four, no turbo',red:8000,idle:1000,fire:I4,run:[.40,.45,.43,.38],tail:1.7,body:[[165,2,1],[480,2.2,1.3],[1400,1.8,1]],turbo:0,pops:.8,whine:1,intake:1.7},
 halvard:{name:'Halvard 240',note:'Big old four, no turbo',red:7600,idle:900,fire:I4,run:[.75,.86,.88,.78],tail:2.9,body:[[92,2.2,1.3],[250,2.2,1.2],[760,1.8,1]],turbo:0,pops:.7,whine:.4,intake:1.8},
 merle:{name:'Merle A11',note:'Rear-engined four, no turbo',red:7800,idle:950,fire:I4,run:[.55,.68,.60,.72],tail:1.1,body:[[140,2,1.1],[400,2.2,1.3],[1150,1.8,1.1]],turbo:0,pops:.9,whine:.5,intake:1.6},
 bastion:{name:'Bastion Trail',note:'Burbling V8, no turbo',red:5600,idle:700,fire:V8,bank:XP,run:[.5,.95,.55,1.0,.98,.52,1.02,.54],tail:3.2,body:[[62,2,1.7],[160,2.2,1.4],[480,1.8,.9]],turbo:0,pops:.7,whine:.25,intake:1.2},
 cuneo:{name:'Veloce Cuneo 74',red:7800,idle:950,fire:I6,run:[.42,.60,.48,.66,.44,.58],tail:1.5,body:[[118,2,1.2],[340,2.2,1.3],[1250,1.7,1.2]],turbo:1.6,pops:1.7,whine:1.2},
 aurelia:{name:'Aurelia Delta-X',red:7000,idle:850,fire:I4,run:[.6,.7,.64,.75],tail:2.3,body:[[98,2.2,1.3],[290,2.2,1.2],[880,1.8,.9]],turbo:1.3,pops:1.1,whine:.8},
 zuffen:{name:'Zuffen 953 Raid',red:7600,idle:950,fire:I4,run:[.40,.92,.96,.44],tail:.8,body:[[130,2.2,1.4],[370,2.2,1.3],[1050,1.7,1]],turbo:0,pops:1.4,whine:.8,intake:1.5},
 titan:{name:'Titan Raid-T4',red:3800,idle:520,fire:V8,run:[.30,.42,.34,.47,.32,.45,.37,.49],tail:3.6,body:[[58,2.2,1.9],[150,2.2,1.5],[430,1.7,1]],turbo:0,pops:1.5,whine:.9,intake:1.9},
 // barn finds
 kuroha:{name:'Kuroha X-08',note:'Turbo four, hard and short of breath',red:7600,idle:1050,fire:I4,run:[.50,.60,.54,.66],tail:2.0,body:[[112,2.2,1.1],[345,2.2,1.3],[1060,1.8,1]],turbo:1.35,pops:1.6,whine:.9},
 vortex:{name:'Vortex CR-90',note:'Screaming four, no turbo',red:9200,idle:1150,fire:I4,run:[.36,.38,.37,.39],tail:.9,body:[[185,2,1],[540,2.2,1.3],[1700,1.7,1.3]],turbo:0,pops:1.2,whine:.8,intake:2.3},
 sylph:{name:'Sylph S-15R',note:'Turbo four with a big open pipe',red:7400,idle:950,fire:I4,run:[.58,.66,.62,.72],tail:2.7,body:[[92,2.3,1.4],[265,2.2,1.2],[820,1.8,.9]],turbo:1.2,pops:1.3,whine:.6},
 hakone:{name:'Hakone R-34X',note:'Twin-turbo straight six',red:8000,idle:950,fire:I6,run:[.52,.56,.60,.60,.56,.52],tail:2.6,body:[[104,2.3,1.2],[300,2.4,1.4],[1100,1.9,1.1]],turbo:1.4,pops:1.3,whine:.7},
 baron:{name:'Baron 30-Evo',note:'Four throttles, no turbo',red:8400,idle:1050,fire:I4,run:[.62,.68,.70,.64],tail:2.4,body:[[120,2.1,1.2],[340,2.2,1.3],[1000,1.8,1.1]],turbo:0,pops:1,whine:.7,intake:2.2},
 valkyrie:{name:'Valkyrie V8-R',note:'Race V8 out through the sills',red:8000,idle:900,fire:V8,bank:XP,run:[.46,.50,.48,.52,.50,.47,.49,.51],tail:1.1,body:[[96,2.1,1.5],[255,2.2,1.4],[860,1.8,1.2]],turbo:0,pops:1.5,whine:.9,intake:1.6},
 trophy:{name:'Apex-R Trophy',note:'Big blown V8',red:6400,idle:620,fire:V8,bank:XP,run:[.55,1.02,.60,1.05,1.0,.56,1.08,.58],tail:3.0,body:[[56,2.1,1.9],[142,2.2,1.5],[430,1.8,1]],turbo:.8,pops:1.1,whine:.2,intake:1.4},
 dunmore:{name:'Dunmore Ten',note:'Slow old straight six with a tick',red:4600,idle:560,fire:I6,run:[.86,.92,.98,.98,.92,.86],tail:3.2,body:[[62,2.0,1.6],[165,2.2,1.4],[520,1.8,.9]],turbo:0,pops:.5,whine:.25,intake:1.1}
};
// cars that share a voice
for(const[k,v]of Object.entries({lierre:'kestrel',borealis:'corvo',solstice:'aurelia',vanguard:'kestrel'}))CARS[k]={...CARS[v]};
// the balance of the layers, 1 is neutral. growl: low uneven throb. bark: how hard the pipe tears. rasp: bright edge. rough: how
// different each firing is. The rest speak for themselves
export const FEEL={growl:1.1,bark:1.9,rasp:1.7,rough:1.5,intake:1.3,turbo:1.2,whine:1.2,pops:1.8,mech:1.4};
class BP{constructor(sr,f,q){this.sr=sr;this.a=this.b=0;this.set(f,q)}set(f,q){const w=PI2*Math.min(f,this.sr*.45)/this.sr,s=Math.sin(w)/(2*q),n=1+s;this.b0=s/n;this.a1=-2*Math.cos(w)/n;this.a2=(1-s)/n}run(x){const y=this.b0*x+this.a;this.a=-this.a1*y+this.b;this.b=-this.b0*x-this.a2*y;return y}}
class Pipe{constructor(sr,len,refl,damp){this.n=Math.max(4,Math.round(2*len/520*sr));this.b=new Float32Array(this.n);this.i=0;this.r=refl;this.d=damp;this.l=0}run(x){const e=this.b[this.i];this.l+=(e-this.l)*this.d;const v=x-this.l*this.r;this.b[this.i]=v;if(++this.i>=this.n)this.i=0;return v}}
export class EngineCore{
  constructor(sr,key='kestrel',feel={}){this.sr=sr;this.seed=12345;this.F={...FEEL,...feel};this.p={rpm:900,load:0,boost:0,gear:0,push:0,cut:0,limit:0,off:0};this.banged=0;this.rpm=900;this.load=0;this.boost=0;this.car(key)}
  R(){let s=this.seed;s^=s<<13;s^=s>>>17;s^=s<<5;this.seed=s;return(s>>>0)/4294967296}
  car(key){const c=this.c=CARS[key]||CARS.kestrel,sr=this.sr,n=c.fire.length;this.N=n;this.ph=0;this.old=new Float32Array(n).fill(9);this.amp=new Float32Array(n).fill(.2);this.dec=new Float32Array(n).fill(.002);this.at=new Float32Array(n).fill(1);this.jit=new Float32Array(n);
    this.bias=c.fire.map((_,i)=>[.10,-.13,.05,-.07,.12,-.04,.08,-.11][i%8]);this.runs=c.run.map(l=>new Pipe(sr,l,.52,.62));const banks=c.bank?2:1;this.tails=[];for(let b=0;b<banks;b++)this.tails.push(new Pipe(sr,c.tail*(b?1.09:1),.46,.34));
    this.body=c.body.map(([f,q,g])=>({f:new BP(sr,f,q),g}));this.pres=new BP(sr,2300,.9);this.low=new BP(sr,c.body[0][0]*.75,.8);this.in1=new BP(sr,250,2.2);this.in2=new BP(sr,640,1.8);this.m1=new BP(sr,1500,2);this.m2=new BP(sr,3300,1.6);this.tb=new BP(sr,3000,6);this.fb=new BP(sr,1900,1.4);this.pb=new BP(sr,1300,.8);
    this.dc=0;this.ns=0;this.n2=0;this.n3=0;this.lp1=0;this.lp2=0;this.clk=0;this.tw=0;this.tq=0;this.wob=0;this.wt=0;this.gp=0;this.lg=0;this.pop=[];this.fl=null;this.afl=0;this.hot=0;this.was=0;this.wcut=0;this.sl=0}
  bang(k,at=0){this.banged++;if(this.pop.length<10)this.pop.push({t:-at,k,d:.0035+this.R()*.009,f:70+this.R()*90,n:.5+this.R()*.7})}
  // once per block: what the driver is doing
  events(dt){const p=this.p,F=this.F,c=this.c,rr=this.rpm/c.red;if(p.load>.55)this.hot=1;else this.hot*=Math.exp(-dt/1.3);
    const lift=this.was>.5&&p.load<.2;if(lift){if(this.boost>.42&&c.turbo)this.fl={t:0,k:this.boost,f:24+this.R()*4,ph:0};if(this.rpm>3600)for(let i=0,t=.03,n=1+this.R()*4;i<n;i++){this.bang(.55+this.R()*.7,t);t+=.03+this.R()*.09}}
    this.was=p.load>this.was?p.load:this.was+(p.load-this.was)*Math.min(1,dt/.12);if(lift)this.was=0;
    if(p.load<.15&&this.rpm>3200&&this.hot>.12&&this.R()<dt*11*c.pops*F.pops*this.hot*rr)this.bang(.25+this.R()**2*.95);
    if(this.wcut&&!p.cut&&this.rpm>3500)this.bang(.7+this.R()*.6);this.wcut=p.cut}
  // no pistons: the motor sings at its pole frequency and overtones, the inverter hisses above it, and the reduction gear sits underneath
  hum(L,Rr,n){const sr=this.sr,p=this.p,k=1-Math.exp(-1/(sr*.012)),kl=1-Math.exp(-1/(sr*.03));for(let i=0;i<n;i++){this.rpm+=(p.rpm-this.rpm)*k;this.load+=(p.load-this.load)*kl;const w=this.R()*2-1,rr=cl(this.rpm/this.c.red,0,1.1),f=Math.max(18,this.rpm/60*3),L0=this.load,q=.18+.82*Math.max(L0,rr*.35);this.ns+=(w-this.ns)*.45;this.n2+=(w-this.n2)*.06;
      this.ph=(this.ph+f/sr)%4;this.tq=(this.tq+f*2.667/sr)%4;this.gp=(this.gp+(1900+f*2.2+this.n2*160)/sr)%4;const s=x=>Math.sin(PI2*x),a=Math.min(1,rr*9);
      let y=(s(this.ph)*.34+s(this.ph*2+.13*s(this.ph))*.26*(.4+rr)+s(this.ph*3)*.10+s(this.ph*.5)*.22*L0)*q*a;y+=(s(this.tq)*.13+s(this.tq*2)*.05)*q*a*(.5+rr);y+=s(this.gp+.25*s(this.ph))*.030*L0*a;y+=(this.ns-this.n2)*(.02+.10*L0*rr)*a+this.n2*.05*rr;y+=s(this.ph*.25)*.02*(1-a);
      const o=Math.tanh(y*1.15);L[i]=o;if(Rr)Rr[i]=o}}
  process(L,Rr,n){if(this.c.ev)return this.hum(L,Rr,n);const sr=this.sr,p=this.p,F=this.F,c=this.c,N=this.N,R=()=>this.R(),dt=1/sr;this.events(n/sr);const kr=1-Math.exp(-1/(sr*.012)),kl=1-Math.exp(-1/(sr*.018)),two=this.tails.length>1;
    for(let i=0;i<n;i++){
      this.rpm+=(p.rpm-this.rpm)*kr;this.load+=(p.load-this.load)*kl;const tgt=c.turbo?p.boost:0;this.boost+=(tgt-this.boost)*(tgt<this.boost?dt/.07:dt/.05);
      const L0=this.load,rr=cl(this.rpm/c.red,0,1.1),w=R()*2-1;this.ns+=(w-this.ns)*.45;this.n2+=(w-this.n2)*.06;
      // slow, never-repeating drift in speed and strength
      if((this.wt-=dt)<0){this.wt=.02+R()*.05;this.tw2=(R()*2-1)}this.wob+=((this.tw2||0)-this.wob)*.0009;
      const rough=F.rough,rate=this.rpm/120*(1+this.wob*(.030*(1-Math.min(1,rr*1.8))+.005)*rough);this.ph+=rate*dt;if(this.ph>=1)this.ph-=1;
      // rev limiter chops the spark, not the volume
      this.lg+=16*dt;if(this.lg>=1)this.lg-=1;const spark=p.cut||p.limit&&this.lg<.5?0:1;
      let s0=0,s1=0,gulp=0,tick=0;
      for(let k=0;k<N;k++){let u=this.ph-c.fire[k]-this.jit[k];if(u<0)u+=1;if(u>=1)u-=1;
        if(u<this.old[k]-.5){ // this cylinder has just fired
          const spread=(.045+.13*(1-L0)*(1-rr*.6))*rough,over=L0<.12&&this.rpm>2200;let a=(.36+.64*L0)*(1.9-.9*Math.min(1,rr*1.6))*(1+this.bias[k]*F.growl)*(1+(R()+R()-1)*spread*1.6);if(over)a=.32*(.4+R()*1.2);if(!spark){a=.05*R();if(R()<.30*F.pops*c.pops/Math.sqrt(N/4)&&p.limit)this.bang(.45+R()*.6)}
          this.amp[k]=a;this.dec[k]=(.0017+.0011*R()*rough)*(1.25-.35*rr);this.at[k]=.00010+.00022*(1-L0)+.00006*R();this.jit[k]=(R()-.5)*.006*rough*(1.2-rr*.8);tick=1}
        this.old[k]=u;const ts=u/rate;let q=0;if(u<.36){const b=(1-Math.exp(-ts/this.at[k]))*Math.exp(-ts/this.dec[k]),d=Math.sin(u/.36*Math.PI);q=this.amp[k]*(b*1.25+d*.34)*(1+(this.ns-this.n2)*(.30+.30*L0)*F.rasp)-this.amp[k]*.55*Math.exp(-(((ts-this.dec[k]*2.7)/(this.dec[k]*1.15))**2))}
        const v=this.runs[k].run(q);two&&c.bank[k]?s1+=v:s0+=v;
        let g=u-.52;if(g<0)g+=1;if(g<.27)gulp+=Math.sin(g/.27*Math.PI)*(1+.12*this.bias[k]*8)}
      // fuel going off in the pipe
      let pp=0,pt=0;for(let k=this.pop.length-1;k>=0;k--){const o=this.pop[k];o.t+=dt;if(o.t<0)continue;const e=Math.exp(-o.t/o.d);if(e<.002){this.pop.splice(k,1);continue}pp+=o.k*e*(w*1.5*o.n+(o.t<.0006?2.6:0));pt+=o.k*Math.exp(-o.t/.022)*Math.sin(PI2*o.f*o.t*(1-o.t*4))}
      pp*=F.pops*c.pops;pt*=F.pops*c.pops;
      const nn=Math.sqrt(4/N);s0=this.tails[0].run((s0*nn+pp*1.1)*.8);if(two)s1=this.tails[1].run((s1*nn)*.8);let x=two?(s0+s1)*.95:s0;
      this.dc+=(x-this.dc)*.0045;x-=this.dc;
      let y=x*.62;for(const b of this.body)y+=b.f.run(x)*b.g*1.15;y+=this.low.run(x)*1.3*F.growl;
      // the harder it works, the more the pipe tears the sound up
      y*=.30;const g=(.80+1.5*L0*(.6+.4*rr))*(.5+.6*F.bark);y=Math.tanh(y*g+.22*L0)-Math.tanh(.22*L0);const hard=y*y*y*.55;y+=(hard-y*.12)*L0*F.bark*.7;y*=(.78+.10*L0)/(.72+.28*F.bark);
      const cut=mx(1500,mx(3800,8200,cl(F.rasp*.5,0,1)),cl(L0*.8+rr*.2,0,1)),kc=1-Math.exp(-PI2*cut/sr);this.lp1+=(y-this.lp1)*kc;this.lp2+=(this.lp1-this.lp2)*Math.min(1,kc*1.4);y=this.lp2;y+=this.pres.run(y)*(.2+.9*L0)*F.rasp;y+=pt*.55+this.pb.run(pp)*.30;
      // induction
      const ig=(gulp-.8)*L0*(.30+.45*rr)+(this.ns-this.n2)*gulp*L0*(.22+.30*rr);let z=(this.in1.run(ig)*1.5+this.in2.run(ig)*1.1)*.42*F.intake*(c.intake||.8);
      // valve gear and block: a tick for every firing, a rattle that thickens with revs
      if(tick)this.clk=.6+.6*R();this.clk*=.9955;const mc=w*this.clk*(.25+.75*rr);z+=(this.m1.run(mc)*.30+this.m2.run(mc)*.22)*F.mech*(.4+.6*rr);
      // turbo: air through the wheel, a wavering whistle, and surge when the throttle shuts
      if(c.turbo){const B=this.boost;if(!(i&31))this.tb.set(1900+4200*B+this.wob*160,7);this.tq+=(2600+5200*B+this.wob*260)*dt;if(this.tq>=1)this.tq-=Math.floor(this.tq);z+=(this.tb.run(w)*.42+Math.sin(PI2*this.tq)*.016)*B*B*c.turbo*F.turbo;
        if(this.fl){const f=this.fl;f.t+=dt;f.f=Math.max(11,f.f-28*dt);f.ph+=f.f*dt;const u=f.ph%1,e=Math.exp(-u*5.5)*Math.min(1,u*22)*Math.exp(-f.t/.20);if(!(i&31))this.fb.set(2700*Math.exp(-f.t*2.2)+500,1.6);z+=this.fb.run(w*e)*f.k*1.55*c.turbo*F.turbo;if(f.t>.75)this.fl=null}}
      // straight-cut gears
      this.gp+=p.gear*dt;if(this.gp>=1e3)this.gp-=1e3;const gm=p.gear>40?p.push*c.whine*F.whine*.030*cl(p.gear/900,0,1):0;z+=(Math.sin(PI2*this.gp)+.45*Math.sin(PI2*this.gp*2.01)+.25*Math.sin(PI2*this.gp*.5))*gm*(1+this.n2*2);
      const o=Math.tanh((y*.80+z*.62)*.92);L[i]=o;if(Rr)Rr[i]=o}
  }
}
if(typeof registerProcessor==='function'){
  registerProcessor('rally-engine',class extends AudioWorkletProcessor{constructor(o){super();const q=o.processorOptions||{};this.e=new EngineCore(sampleRate,q.key);this.port.onmessage=m=>{const d=m.data;if(d.key)this.e.car(d.key);if(d.p)Object.assign(this.e.p,d.p)}}
    process(i,o){const e=this.e;if(e.p.off)return true;e.process(o[0][0],null,o[0][0].length);if(e.banged){e.banged=0;this.port.postMessage(1)}return true}});
}
