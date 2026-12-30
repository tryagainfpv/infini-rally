// Joins the engine model (enginedsp.js) to the game: one of these per car you can hear. The model runs in an AudioWorklet, off the
// main thread, or in a script node where the browser will not load one.
import {CARS,EngineCore} from './enginedsp.js';
import {clamp} from './util.js';
const LEVEL=.68,mods=new WeakMap();
const load=c=>{if(!mods.has(c))mods.set(c,(async()=>{try{if(!c.audioWorklet||window.NOWORKLET)return false;await c.audioWorklet.addModule(new URL('./enginedsp.js',import.meta.url).href);return true}catch(e){return false}})());return mods.get(c)};
export const glide=(p,v,t,now)=>{if(p._v===v&&p._t===t)return;p._v=v;p._t=t;p.setTargetAtTime(v,now,t)};
export class EngineAudio{
  constructor(c,out,near){this.c=c;this.near=near;this.load=0;this.lim=0;this.off=1;this.onpop=null;
    this.tone=c.createBiquadFilter();this.tone.type='lowpass';this.tone.frequency.value=9000;this.g=c.createGain();this.g.gain.value=0;this.pan=c.createStereoPanner?c.createStereoPanner():null;this.tone.connect(this.g);if(this.pan)this.g.connect(this.pan).connect(out);else this.g.connect(out);
    load(c).then(ok=>{const key=this.key||'kestrel';if(ok)try{this.node=new AudioWorkletNode(c,'rally-engine',{numberOfInputs:0,outputChannelCount:[1],processorOptions:{key}});this.node.port.onmessage=()=>this.onpop&&this.onpop();this.node.connect(this.tone);return}catch(e){}
      const e=this.core=new EngineCore(c.sampleRate,key),s=this.node=c.createScriptProcessor(1024,0,1);s.onaudioprocess=ev=>{const o=ev.outputBuffer.getChannelData(0);if(e.p.off){o.fill(0);return}e.process(o,null,o.length);if(e.banged){e.banged=0;this.onpop&&this.onpop()}};s.connect(this.tone)})}
  tell(d){if(this.core){if(d.key)this.core.car(d.key);if(d.p)Object.assign(this.core.p,d.p)}else if(this.node)this.node.port.postMessage(d)}
  use(key){if(this.key===key)return;this.key=key;this.e=CARS[key]||CARS.kestrel;this.load=0;this.lim=0;this.tell({key})}
  to(p,v,t=.04){glide(p,v,t,this.c.currentTime)}
  sleep(){if(this.e){this.off=1;this.tell({p:{off:1}})}}
  // s: rpm, red, throttle 0..1, boost 0..1, shaft (driven wheel speed x final drive, rad/s), shifting, reverse,
  //    level, tone (Hz), pan, pitch (doppler), cabin (gears get louder inside)
  set(s,dt=.016){if(!this.e)return;this.to(this.g.gain,LEVEL*s.level);if(!s.level){this.quiet=(this.quiet||0)+dt;if(this.quiet>.4&&!this.off){this.off=1;this.tell({p:{off:1}})}return}this.quiet=0;this.off=0;
    const th=s.throttle,rr=s.rpm/s.red;this.load+=(th-this.load)*(1-Math.exp(-dt/(th>this.load?.035:.025)));this.lim=th>.4&&!s.shifting&&(rr>.985||this.lim&&rr>.955)?1:0;
    const w=Math.abs(s.shaft||0);this.tell({p:{off:0,rpm:s.rpm*(s.pitch||1),load:this.load,boost:this.load<.2?0:s.boost||0,cut:s.shifting?1:0,limit:this.lim,gear:w>4?Math.min(2400,450+w*2.75):0,push:Math.max(this.load,th<.1?.75:.3)*(s.cabin||1)*(s.reverse?2:1)}});
    this.to(this.tone.frequency,s.tone||9000,.05);if(this.pan)this.to(this.pan.pan,s.pan||0,.05)}
}
