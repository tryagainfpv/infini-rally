// Rain, as it sounds from a car: a soft, low murmur of rain falling everywhere, a fine patter on the roof, and single drops that hit the
// windshield, more of them the faster you go. The murmur and the patter are loops made once; every drop is played by itself, so nothing repeats.
import {glide} from './engineaudio.js';
const SR=24000,PI2=Math.PI*2,DROPS=22;
const rnd=s=>()=>{s=(s*16807)%2147483647;return s/2147483647};
// far rain, one channel: noise with nothing sharp in it, swelling a little
export function murmur(sec,seed){const n=Math.round(SR*sec),x=Math.round(SR*.7),R=rnd(seed),y=new Float32Array(n+x),k=1-Math.exp(-PI2*520/SR),h=1-Math.exp(-PI2*95/SR);let a=0,b=0,c=0,p=0;for(let i=0;i<n+x;i++){const v=R()*2-1;p=p*.86+v*.14;a+=(p-a)*k;b+=(a-b)*k;c+=(b-c)*h;y[i]=b-c}
  const o=new Float32Array(n);let e=0;for(let i=0;i<n;i++){const u=i/x,t=i/n*PI2;o[i]=(i<x?y[i]*Math.sqrt(u)+y[n+i]*Math.sqrt(1-u):y[i])*(1+.16*Math.sin(t*2+seed)+.10*Math.sin(t*5+seed*2));e+=o[i]*o[i]}e=.1/Math.sqrt(e/n);for(let i=0;i<n;i++)o[i]*=e;return o}
// one drop on glass or tin. big: 0 to 1. A soft tap and the short dull ring of the panel under it
export function drop(big,seed){const R=rnd(seed),f=(980-560*big)*(.82+R()*.36),d=(.006+.016*big)*(.8+R()*.5),n=Math.round(SR*(d*7+.004)),y=new Float32Array(n),f2=f*(1.55+R()*.35),k=1-Math.exp(-PI2*(2600-1000*big)/SR);let a=0,b=0,ph=0,p2=R()*6;for(let i=0;i<n;i++){const t=i/SR,g=1+.22*Math.exp(-t/.004);ph+=PI2*f*g/SR;p2+=PI2*f2/SR;const tap=(R()*2-1)*Math.exp(-t/(.0011+.0012*big))*1.7;let v=Math.sin(ph)*Math.exp(-t/d)*.62+Math.sin(p2)*Math.exp(-t/(d*.45))*.26+tap;v*=Math.min(1,i/(SR*.0007));a+=(v-a)*k;b+=(a-b)*k;y[i]=b}return y}
// a roof full of small ones
export function patter(sec,seed){const n=Math.round(SR*sec),y=new Float32Array(n),R=rnd(seed),S=Array.from({length:14},(_,i)=>drop(R()*.35,seed*31+i*77+5));for(let q=0;q<sec*46;q++){const s=S[(R()*14)|0],o=(R()*n)|0,g=.12+R()**3*.75;for(let i=0;i<s.length;i++)y[(o+i)%n]+=s[i]*g}let e=0;for(const v of y)e+=v*v;e=.1/Math.sqrt(e/n);for(let i=0;i<n;i++)y[i]*=e;return y}
export class Rain{
  constructor(c,out){this.c=c;this.out=out;this.next=0}
  // made the first time it rains
  make(){const c=this.c,buf=(...ch)=>{const b=c.createBuffer(ch.length,ch[0].length,SR);ch.forEach((d,i)=>b.copyToChannel(d,i));return b},lp=this.lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2000;lp.Q.value=.3;lp.connect(this.out);this.dg=c.createGain();this.dg.connect(lp);
    const loop=b=>{const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.loop=true;g.gain.value=0;s.connect(g).connect(lp);s.start(0,Math.random()*3);return g};this.far=loop(buf(murmur(7.3,4711),murmur(7.3,90210)));this.roof=loop(buf(patter(5.9,1234),patter(5.9,777)));this.S=Array.from({length:DROPS},(_,i)=>buf(drop(i/(DROPS-1),101+i*37)))}
  // wet: how hard it rains, 0 to 1. sp: speed, m/s. inn: 2 in the cockpit, 1 on the bonnet, 0 outside. level: the volume slider
  set(wet,sp,inn,level,dt){const c=this.c,t=c.currentTime;if(!this.far){if(wet<.02||!level)return;this.make()}
    const w=wet*level;glide(this.far.gain,w*(inn===2?.085:.11),.3,t);glide(this.roof.gain,w*(inn===2?.06:.03),.3,t);glide(this.lp.frequency,inn===2?2000:2400,.2,t);
    if(w<.02||dt<=0)return;const rate=wet*(inn===2?8+Math.min(sp,45)*.42:inn?7+Math.min(sp,45)*.3:4+Math.min(sp,45)*.12);let n=Math.min(3,Math.floor(rate*Math.min(dt,.1)+Math.random()));
    while(n-->0){const big=Math.random()**1.9,s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner?c.createStereoPanner():null;s.buffer=this.S[Math.min(DROPS-1,(big*DROPS)|0)];s.playbackRate.value=.88+Math.random()*.26;g.gain.value=w*(.024+big*.10)*(.45+Math.random()*.75)*(1+Math.min(sp,45)*.007)*(inn===2?1:inn?.8:.4);s.connect(g);if(p){p.pan.value=(Math.random()*2-1)*.75;g.connect(p).connect(this.dg)}else g.connect(this.dg);s.start(t+Math.random()*Math.min(dt,.05))}}
}
