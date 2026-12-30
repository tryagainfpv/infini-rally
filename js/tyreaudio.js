// Joins the tyre squeal (tyredsp.js) to the game. One for the car you are in or watching, one for the nearest other car. Runs beside
// the engine model in an AudioWorklet, or in a script node where the browser will not load one.
import {TyreCore} from './tyredsp.js';
import {clamp} from './util.js';
import {glide} from './engineaudio.js';
const LEVEL=.32,mods=new WeakMap();
const load=c=>{if(!mods.has(c))mods.set(c,(async()=>{try{if(!c.audioWorklet||window.NOWORKLET)return false;await c.audioWorklet.addModule(new URL('./tyredsp.js',import.meta.url).href);return true}catch(e){return false}})());return mods.get(c)};
export class TyreAudio{
  constructor(c,out){this.c=c;this.tone=c.createBiquadFilter();this.tone.type='lowpass';this.tone.frequency.value=12000;this.g=c.createGain();this.g.gain.value=0;this.pan=c.createStereoPanner?c.createStereoPanner():null;this.tone.connect(this.g);if(this.pan)this.g.connect(this.pan).connect(out);else this.g.connect(out);
    load(c).then(ok=>{if(ok)try{this.node=new AudioWorkletNode(c,'rally-tyre',{numberOfInputs:0,outputChannelCount:[1]});this.node.connect(this.tone);return}catch(e){}
      const e=this.core=new TyreCore(c.sampleRate),s=this.node=c.createScriptProcessor(1024,0,1);let still=0;s.onaudioprocess=ev=>{const o=ev.outputBuffer.getChannelData(0);still=e.p.w.some(w=>w.slip>0)?0:still+1;if(still>30){o.fill(0);return}for(let i=0;i<o.length;i+=128)e.process(o.subarray(i,i+128),Math.min(128,o.length-i))};s.connect(this.tone)})}
  // v: the car, or null for silence. o: level, tone (Hz), pan, pitch (doppler), wet
  set(v,o={}){const t=this.c.currentTime,to=(p,x)=>glide(p,x,.04,t);let any=false;
    const w=(v?v.wheels:[0,1,2,3]).map(w=>{const as=w&&w.on?w.surf.asph||0:0;if(!as)return{slip:0,load:1,lock:0};let s=w.slip;if(v.kin&&v.rs!=null&&!w.front)s=v.rs;s*=as;if(s>.4)any=true;const vx=Math.abs(w.vx||0);return{slip:s,load:clamp(w.Fz/w.F0||1,.2,2),lock:vx>3&&Math.abs(w.om*v.spec.R)<vx*.35?1:0}});
    if(any||this.any)this.send({w,wet:o.wet||0,rate:o.pitch||1});this.any=any;if(!v)return;to(this.g.gain,LEVEL*o.level);to(this.tone.frequency,o.tone||12000);if(this.pan)to(this.pan.pan,o.pan||0)}
  send(p){if(this.core)this.core.p=p;else if(this.node)this.node.port.postMessage(p)}
}
