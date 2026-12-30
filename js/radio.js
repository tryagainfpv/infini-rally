// The car radio. Up on the D-pad turns it on or off, right skips, left goes back to the start of the song (or to the one before,
// if the song has only just started).
import {SONGS} from './songs.js';
const $=id=>document.getElementById(id);
export class Radio{
  constructor(snd,save,store){this.snd=snd;this.save=save;this.store=store;this.on=false;this.i=0;this.raw=new Map;this.turn=0;this.told=false;this.cardT=0;this.bad=0;
    this.deal(SONGS.findIndex(s=>s[0]===save.song))}
  // ---- always on shuffle: every song once in a random order, then a new order. Never the same song twice running, not even after a reload
  deal(last){const o=SONGS.map((_,i)=>i),n=o.length;for(let i=n-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]]}if(n>1&&o[0]===last){const j=1+Math.floor(Math.random()*(n-1));[o[0],o[j]]=[o[j],o[0]]}this.o=o;this.k=0;this.i=o[0]}
  step(d){const n=SONGS.length;if(this.k+d<0)return this.i;if(this.k+d>=n){this.deal(this.i);return this.i}this.k+=d;return this.o[this.k]}
  tune(){if(this.on)this.toggle();this.deal(SONGS.findIndex(s=>s[0]===this.save.song));this.pos=0}
  get title(){return SONGS[this.i][1]}
  get artist(){return SONGS[this.i][3]||''}
  get full(){return(this.artist?this.artist+' – ':'')+this.title}
  // ---- sound path: one gain per song, then the radio's own volume
  graph(){const c=this.snd.ctx;if(!c)return false;if(this.c===c)return true;this.c=c;const g=v=>{const n=c.createGain();n.gain.value=v;return n};
    this.inp=g(1);this.out=g(0);this.inp.connect(this.out).connect(c.destination);
    return true}
  // ---- songs. Files are fetched once; only the song that is playing is held unpacked
  file(i){const n=SONGS[i][0];let p=this.raw.get(n);if(!p){p=fetch('./audio/radio/'+n).then(r=>{if(!r.ok)throw new Error(n);return r.arrayBuffer()});p.catch(()=>this.raw.delete(n));this.raw.set(n,p);if(this.raw.size>4)this.raw.delete(this.raw.keys().next().value)}return p}
  cut(){const s=this.src;this.src=null;if(s){s.onended=null;const t=this.c.currentTime;s.g.gain.setTargetAtTime(0,t,.012);try{s.stop(t+.08)}catch(e){}}}
  async play(i,at=0){const n=SONGS.length;this.i=i;const k=++this.turn,I=this.i;this.cut();this.pos=at;this.save.song=SONGS[I][0];this.store();this.wait=true;this.card();let b;if(this.buf&&this.buf.i!==I)this.buf=null;/* an unpacked song is up to 75 MB: let go of the last one before unpacking the next */
    try{b=this.buf?.i===I?this.buf.b:await this.c.decodeAudioData((await this.file(I)).slice(0))}catch(e){if(k!==this.turn)return;this.wait=false;if(++this.bad>=Math.min(3,n)){this.on=false;this.level();return this.card('The radio could not load its songs.')}return this.play(this.step(1))}
    if(k!==this.turn||!this.on)return;this.bad=0;this.wait=false;this.buf={i:I,b};this.begin(at);if(this.k+1<n)this.file(this.o[this.k+1]).catch(()=>{})}
  begin(at){const c=this.c,s=c.createBufferSource(),g=c.createGain();s.buffer=this.buf.b;g.gain.value=SONGS[this.i][2];s.connect(g).connect(this.inp);s.g=g;s.t0=c.currentTime-at;this.src=s;s.onended=()=>{if(this.src===s){this.src=null;this.play(this.step(1))}};s.start(0,at)}
  get at(){return this.src?this.c.currentTime-this.src.t0:this.pos||0}
  // ---- the buttons
  toggle(){this.snd.start();if(!this.graph())return;this.on=!this.on;if(this.on){this.play(this.i,this.pos||0);if(!this.told){this.told=true;this.tip(2)}}else{this.pos=this.at;this.turn++;this.wait=false;this.cut();this.card('Radio off')}this.level()}
  next(){if(!this.on)return;this.play(this.step(1))}
  back(){if(!this.on)return;const p=this.wait||this.at<2.5;this.play(p?this.step(-1):this.i)}
  // music steps back a little while the co-driver is talking, and in the menus
  level(mode=this.mode){this.mode=mode;if(!this.c)return;const v=this.on&&mode!=='load'?this.snd.vol*(+this.save.rvol)*2*(this.snd.duck>this.c.currentTime?.5:1)*(mode==='drive'||mode==='res'||mode==='replay'?1:.6):0;if(v!==this.lv){this.lv=v;this.out.gain.setTargetAtTime(v,this.c.currentTime,.09)}}
  // ---- what is on screen, lower left
  keys(){let g=null;try{g=[...(navigator.getGamepads?.()||[])].find(q=>q&&q.connected&&q.mapping==='standard')}catch(e){}return g?'pad':VIEW.mob?'touch':'key'}
  show(id,html,s){const e=$(id);if(html){e.innerHTML=html;e.classList.remove('hide')}e['t']=s}
  card(note){if(note){this.show('rnow','<b></b>',2.4);$('rnow').firstChild.textContent=note;return}this.show('rnow','<i></i><b></b><span></span>',5);$('rnow').firstChild.textContent=this.wait?'Tuning in':'Now playing';$('rnow').children[1].textContent=this.title;$('rnow').lastChild.textContent=this.artist}
  // 1: there is a radio, 2: how to skip, 3: it has just come on by itself, and this is how to switch it off
  tip(n){const k=this.keys(),d=a=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2h6v7h7v6h-7v7H9v-7H2V9h7z" fill="#5d6569"/>${a.map(q=>`<path d="${{u:'M9 2h6v7H9z',d:'M9 15h6v7H9z',l:'M2 9h7v6H2z',r:'M15 9h7v6h-7z'}[q]}" fill="#cf2f24"/>`).join('')}</svg>`,K=t=>`<kbd>${t}</kbd>`;
    if(k==='touch')return this.show('rtip',n===3?'<span>Pause to turn the radio on or off</span>':n===1?'<span>Pause for the radio</span>':'<span>Skip songs from the pause menu</span>',7);
    const L=n===3?[k==='pad'?[d(['u']),'Press up to turn the radio on and off']:[K('P'),'Press P to turn the radio on and off']]:k==='pad'?(n===1?[[d(['u']),'Press up for music']]:[[d(['l','r']),'Skip with left or right']]):(n===1?[[K('P'),'Press P for music']]:[[K('[')+K(']'),'Skip back or forward']]);
    this.show('rtip',L.map(q=>`<div>${q[0]}<span>${q[1]}</span></div>`).join(''),n===3?12:n===1?9:8)}
  hello(){if(this.met)return;this.met=true;if(!this.on)this.tip(1)}
  tick(dt,mode){if(mode==='title'){this.met=false;this.show('rtip',null,0)}if(this.on||this.lv)this.level(mode);else this.mode=mode;if(mode==='drive')this.hello();
    if(this.on&&!this.wait&&this.was){this.card()}this.was=this.wait;
    for(const id of['rtip','rnow']){const e=$(id);if(!e.classList.contains('hide')&&(mode==='drive'||mode==='title')&&(e['t']=(e['t']||0)-dt)<=0)e.classList.add('hide')}}
}
