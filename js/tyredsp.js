// Tyre squeal on tarmac, one voice per wheel. Matched by measurement to a recording of a real car: a squeal is not a note but
// many small patches of tread sticking and slipping at once, each near a kilohertz and at twice that, all wandering and beating
// against one another, with grit and hiss on top and next to nothing underneath.
// Layers: scuff (rubber dragging, before it sings), song (the patches), chatter (the rough edge as it lets go), hiss and grit.
const PI2=Math.PI*2,cl=(x,a,b)=>x<a?a:x>b?b:x;
class BP{constructor(){this.a=this.b=0}set(sr,f,q){const g=Math.tan(Math.PI*Math.min(f,sr*.45)/sr),k=1/q;this.k=k;this.g=g;this.d=1/(1+g*(g+k))}run(x){const v=this.d*(this.a+this.g*(x-this.b)),w=this.b+this.g*v;this.a=2*v-this.a;this.b=2*w-this.b;return v*this.k}}
const PATCH=5;
export class TyreCore{
  constructor(sr){this.sr=sr;this.sd=48271;this.p={w:[0,1,2,3].map(()=>({slip:0,load:1,lock:0})),wet:0,rate:1};
    this.t=[0,1,2,3].map(i=>({slip:0,load:1,lock:0,on:0,ch:0,base:[1.0,1.045,.955,.985][i],sc:new BP,m1:new BP,m2:new BP,m3:new BP,hs:new BP,n1:0,gr:0,k:0,
      o:Array.from({length:PATCH},(_,j)=>({ph:this.R(),sp:[-.035,-.004,.055,.125,.50][j],w:0,j:0,a:.6,at:.6,c:0,h:[.95,1,.85,.75,.50][j]}))}));this.hp=0;this.hx=0}
  R(){this.sd=(this.sd*16807)%2147483647;return this.sd/2147483647}
  process(L,n){const sr=this.sr,p=this.p,k1=1-Math.exp(-1/(sr*.018)),wet=p.wet;L.fill(0);if(!this.gx||this.gx.length<n)this.gx=new Float32Array(n);this.gx.fill(0);const lp=1-Math.exp(-PI2*2500*Math.max(.5,p.rate)/sr);
    for(let q=0;q<4;q++){const t=this.t[q],w=p.w[q];if(w.slip<.4&&t.on<.0004&&t.slip<.5){t.slip=w.slip;continue}
      // control rate: how hard it is singing, and at what pitch
      const s=t.slip,want=cl((w.slip-2.6)/7,0,1)*(1-wet*.88)*(.45+.55*cl(w.load,0,1.6));if(want>t.on+.12&&t.ch<.2)t.ch=1;const f0=940*t.base*(1+.05*cl((s-5)/12,-.4,1)-.05*(cl(w.load,.4,1.8)-1)-.13*w.lock)*(1+.10*t.ch)*p.rate,rough=.35+.35*cl((s-8)/14,0,1)+.35*w.lock;
      t.sc.set(sr,430*p.rate,.9);t.m1.set(sr,f0*1.02,4.5);t.m2.set(sr,f0*1.53,4);t.m3.set(sr,f0*2.02,5);t.hs.set(sr,3300*p.rate,.7);const kf=n/sr;t.ch*=Math.exp(-kf/.07);
      for(const o of t.o){o.w+=(-o.w/.16)*kf+(this.R()+this.R()-1)*Math.sqrt(kf)*.19;o.w=cl(o.w,-.09,.09)}
      for(let i=0;i<n;i++){t.slip+=(w.slip-t.slip)*k1;t.on+=(want-t.on)*(want>t.on?1/(sr*.028):1/(sr*.075));const r=this.R()*2-1;t.n1+=(r-t.n1)*.5;const g=t.on;let y=0,d=0;
        if(g>.0003){let z=0;for(const o of t.o){
            // a patch lets go, grips and lets go again: its strength jumps about every few hundredths, its pitch shivers
            if(--o.c<=0){o.c=sr*(.003+this.R()*this.R()*(.035-.022*rough));o.at=this.R()<.22*rough?.05:.25+this.R()*1.05}o.a+=(o.at-o.a)*(.012+.02*rough);o.j+=(r*(o.h>.8?1:-1)-o.j)*.010;
            o.ph+=f0*(1+o.sp+o.w+o.j*(.32+.45*rough))/sr;if(o.ph>1)o.ph-=1;const a=PI2*o.ph;z+=o.a*o.h*(Math.sin(a)+1.0*Math.sin(2*a+1.1+o.j*3)+.10*Math.sin(3*a+.4))}
          y+=z*.23*g;
          // the noise between the lines, shaped by the same patches
          y+=(t.m1.run(r)*.95+t.m2.run(r)*1.35+t.m3.run(r)*1.15)*g*(.75+.4*rough);
          // grit: stones and torn rubber under the edge
          if(this.R()<(5+22*rough)*g/sr)t.gr=1;t.gr*=.9985;y+=t.hs.run(r)*g*(.012+.03*rough);d+=t.hs.a*g*t.gr*.55}
        // rubber dragging, heard before and under the song
        y+=t.sc.run(t.n1)*(.05*cl(s-.8,0,2.2)*(1-g*.75))*(1+wet*.5);L[i]+=y*.46;this.gx[i]+=d*.42}}
    for(let i=0;i<n;i++){const x=L[i];this.hp+=(x-this.hp)*.045;let y=x-this.hp;this.l1=(this.l1||0)+(y-(this.l1||0))*lp;this.l2=(this.l2||0)+(this.l1-(this.l2||0))*lp;L[i]=Math.tanh((this.l2*1.55+this.gx[i])*.85)}}
}
if(typeof registerProcessor==='function')registerProcessor('rally-tyre',class extends AudioWorkletProcessor{constructor(){super();this.e=new TyreCore(sampleRate);this.port.onmessage=m=>{this.e.p=m.data}}process(i,o){this.e.process(o[0][0],o[0][0].length);return true}});
