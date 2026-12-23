// Lobbies without a game server, for GitHub Pages and anywhere else outside Claude. Browsers connect straight to each other
// with PeerJS (WebRTC). In every room one browser is the hub: it takes a peer name worked out from the room's name, everyone
// else connects to that name, and the hub passes messages on. When the hub leaves, the next browser in line takes the next
// of three names and the others follow it. The list of open lobbies is one more room, joined only while it is needed.
//
// Rooms have the same shape as Claude's live rooms, so net.js works with either: peers, onPeers, presence, leave.

// PeerJS's free public service introduces browsers to each other. To use your own (npm i -g peer, then peerjs --port 9000),
// put its address here, for example {host:'peer.example.com',port:443,secure:true,path:'/'}.
const BROKER={};
const NAME='infini-rally-1',SLOTS=3,now=()=>performance.now(),wait=ms=>new Promise(r=>setTimeout(r,ms)),oops=code=>Object.assign(new Error('room: '+code),{code});
const slotId=(room,s)=>`${NAME}-${room}-${s}`,obj=o=>o&&typeof o==='object'&&!Array.isArray(o);
let Peer=null,me=null;
const load=()=>Peer||(Peer=new Promise((ok,no)=>{const s=document.createElement('script');s.src=new URL('../vendor/peerjs.min.js',import.meta.url).href;s.onload=()=>ok(window.peerjs.Peer);s.onerror=()=>{Peer=null;no(oops('fail'))};document.head.append(s)}));
const make=async id=>{const P=await load(),o={debug:0,...BROKER,...(window.PEER_OPTS||{})};return id?new P(id,o):new P(o)};
// stay reachable: the introduction service may drop an idle line while the game connections carry on
const keep=p=>{let n=0;p.on('open',()=>n=0);p.on('disconnected',()=>{if(!p.destroyed)setTimeout(()=>{if(!p.destroyed&&p.disconnected)try{p.reconnect()}catch(e){}},Math.min(20000,800*2**n++))})};
const opened=(p,ms=9000)=>new Promise((ok,no)=>{const t=setTimeout(()=>{p.destroy();no(oops('fail'))},ms);p.on('open',()=>{clearTimeout(t);ok(p)});p.on('error',e=>{if(p.open)return;clearTimeout(t);p.destroy();no(oops(e.type==='unavailable-id'?'taken':'fail'))})});
// this browser's own connection point, shared by every room it is in
function self(){if(me&&!me.dead)return me.up;const m=me={dead:false,gone:new Map};m.up=(async()=>{const p=await make();m.p=p;p.on('close',()=>{m.dead=true});p.on('error',e=>{const k=/peer (\S+)$/.exec(e.message||'');if(e.type==='peer-unavailable'&&k)m.gone.get(k[1])?.()});await opened(p);keep(p);return p})().catch(e=>{m.dead=true;throw e});return m.up}
// open a line to whichever of the given names answers first
async function reach(ids,ms=8000){const p=await self(),m=me;return new Promise((ok,no)=>{let left=ids.length,done=false;const cs=[],end=(c,e)=>{if(done)return;done=true;clearTimeout(t);for(const i of ids)m.gone.delete(i);for(const q of cs)if(q!==c)q.close();c?ok(c):no(e)},t=setTimeout(()=>end(null,oops('none')),ms);
  for(const id of ids){let c;const miss=()=>{if(c&&!c.missed){c.missed=1;if(!--left)end(null,oops('none'))}};c=p.connect(id,{serialization:'json'});if(!c){left=0;return end(null,oops('fail'))}cs.push(c);m.gone.set(id,miss);c.on('open',()=>done?c.close():end(c));c.on('error',miss)}})}

class Room{
  constructor(name,cap){this.tag='~'+Math.random().toString(36).slice(2,8);this.name=name;this.cap=cap;this.P=new Map;this.fs=[];this.mine={};this.n=0;this.e=0;this.me=null;this.hub=null;this.up=null;this.slot=0;this.kids=new Map;this.order=[];this.left=new Map;this.on=true;this.beat=setInterval(()=>this.pulse(),1000);this.bye=()=>this.leave();addEventListener('pagehide',this.bye)}
  // ---- what the game sees
  peers(){return[...this.P.values()].map(o=>({peer:o.id,kind:'viewer',sameTab:o.id===this.me,isMe:o.id===this.me,presence:o.p}))}
  onPeers(f,err){const h={f,err};this.fs.push(h);setTimeout(()=>f({peers:this.peers(),joined:[1],left:[],updated:[]}),0);return()=>{this.fs=this.fs.filter(q=>q!==h)}}
  fire(joined=[],left=[]){const c={peers:this.peers(),joined,left,updated:[]};for(const h of this.fs)h.f(c)}
  async presence(patch){const n=++this.n;for(const k in patch)patch[k]===null?delete this.mine[k]:this.mine[k]=patch[k];const o=this.P.get(this.me);if(o)o.p={...this.mine};const m={t:'p',n,p:patch};if(this.hub)this.cast({...m,i:this.me});else if(this.up)this.send(this.up,m)}
  leave(){if(!this.on)return;this.on=false;clearInterval(this.beat);removeEventListener('pagehide',this.bye);const h=this.hub,u=this.up;this.hub=this.up=null;if(h){for(const k of this.kids.values())this.send(k.c,{t:'x'});setTimeout(()=>h.destroy(),250)}if(u){this.send(u,{t:'x'});setTimeout(()=>u.close(),250)}this.kids.clear();this.fs=[]}
  // ---- getting in. new: must not exist yet. old: must exist. any: whichever
  async enter(mode){try{if(mode==='new')await this.claim(0);else if(mode==='old')await this.follow([0,1,2]);else for(let i=0;;i++){try{await this.claim(0);break}catch(e){if(e.code!=='taken')throw e}try{await this.follow([0,1,2]);break}catch(e){if(i>2)throw e}}return this}catch(e){this.leave();throw e}}
  async claim(s){const own=await self(),h=await make(slotId(this.name,s));await opened(h);if(!this.on){h.destroy();throw oops('left')}keep(h);this.become(own.id+this.tag);this.hub=h;this.slot=s;h.on('connection',c=>this.guest(c));h.on('error',()=>{});this.fire([1]);setTimeout(()=>this.heal(),300)}
  become(id){const was=this.me;this.me=id;if(was&&was!==id)this.P.delete(was);this.P.set(id,{id,p:{...this.mine},k:{}})}
  async follow(slots,ms){const c=await reach(slots.map(s=>slotId(this.name,s)),ms);if(!this.on){c.close();throw oops('left')}
    await new Promise((ok,no)=>{const early=[],t=setTimeout(()=>{c.close();no(oops('fail'))},7000);c.on('data',m=>{if(!obj(m))return;if(m.t==='w'&&this.up!==c){clearTimeout(t);this.up=c;this.heard=now();this.slot=+m.s||0;this.become(String(m.you));this.order=Array.isArray(m.o)?m.o.map(String):[];this.left.clear();this.prune(this.order);for(const q of early.splice(0))this.fromHub(q);this.fire([1]);ok()}else if(m.t==='f'){clearTimeout(t);c.close();no(oops('full'))}else if(this.up===c)this.fromHub(m);else if(this.on&&early.length<200)early.push(m)});
      c.on('close',()=>{clearTimeout(t);no(oops('fail'));if(this.up===c)this.lost(false)});this.send(c,{t:'h',g:this.tag,n:this.n,p:this.mine})})}
  // ---- as the hub
  guest(c){let k=null;const t=setTimeout(()=>k||c.close(),9000),out=()=>{clearTimeout(t);if(k&&this.kids.get(k.id)===k){this.kids.delete(k.id);this.drop(k.id);this.cast({t:'l',i:k.id})}};
    c.on('close',out);c.on('error',out);c.on('data',m=>{if(!this.hub||!obj(m))return;if(k)k.at=now();
      if(m.t==='h'&&!k&&obj(m.p)){if(this.kids.size+1>=this.cap){this.send(c,{t:'f'});setTimeout(()=>c.close(),400);return}const id=c.peer+(/^~[a-z0-9]{1,6}$/.test(m.g)?m.g:'');if(id===this.me)return c.close();k={id,c,at:now()};this.kids.get(id)?.c.close();this.kids.set(id,k);this.send(c,{t:'w',you:id,s:this.slot,o:[this.me,...this.kids.keys()]});for(const o of this.P.values())if(o.id!==id)this.send(c,{t:'j',e:this.e,i:o.id,n:o.n||(o.id===this.me?this.n:0),p:o.id===this.me?this.mine:o.p});this.full(id,m);this.cast({t:'j',i:id,n:+m.n||0,p:this.P.get(id).p,o:[this.me,...this.kids.keys()]},id)}
      else if(k&&m.t==='p'&&obj(m.p)){if(this.patch(k.id,m))this.cast({t:'p',i:k.id,n:m.n,p:m.p},k.id)}
      else if(k&&m.t==='x')out(),c.close();
      else if(m.t==='mv'&&!k){const s=m.s|0;if(this.slot>s)this.yield(s);else if(this.slot<s)this.send(c,{t:'mv',s:this.slot})}})}
  cast(m,but){if(m.t==='j'||m.t==='l')m.e=++this.e;const skip=m.t==='p'&&'s'in m.p;for(const k of this.kids.values())if(k.id!==but&&!(skip&&k.c.dataChannel?.bufferedAmount>60000))this.send(k.c,m)}
  send(c,m){try{if(c.open)c.send(m)}catch(e){}}
  // one room can split in two after a bad connection. Hubs look for each other now and then; the lower name wins and the other hands its people over
  async heal(){if(!this.on||!this.hub)return;this.healed=now();for(let s=0;s<SLOTS;s++)if(s!==this.slot)reach([slotId(this.name,s)],7000).then(c=>{c.on('data',m=>{if(obj(m)&&m.t==='mv'&&this.hub&&(m.s|0)<this.slot)this.yield(m.s|0)});this.send(c,{t:'mv',s:this.slot});setTimeout(()=>c.close(),1500)}).catch(()=>{})}
  // only after checking the other hub is really there: the message may be an old one from somebody who has since left
  async yield(s){if(this.moving||!this.hub)return;this.moving=true;try{const c=await reach([slotId(this.name,s)],6000);try{await new Promise((ok,no)=>{setTimeout(no,2000);c.on('data',m=>obj(m)&&m.t==='mv'&&ok());this.send(c,{t:'mv',s:this.slot})})}finally{c.close()}}catch(e){return}finally{this.moving=false}const h=this.hub;if(!h||!this.on)return;this.hub=null;for(const k of this.kids.values())this.send(k.c,{t:'mv',s});this.kids.clear();this.prune([]);setTimeout(()=>h.destroy(),300);this.again([s])}
  // ---- messages about other people. Lines may deliver out of order, so every value keeps the number of its last change
  patch(id,m){const o=this.P.get(id),n=+m.n;if(!o||id===this.me||!(n>0))return false;for(const k of Object.keys(m.p))if(/^[A-Za-z][A-Za-z0-9]{0,2}$/.test(k)&&!(o.k[k]>=n)){o.k[k]=n;if(m.p[k]===null)delete o.p[k];else o.p[k]=m.p[k]}o.p={...o.p};o.n=Math.max(o.n||0,n);if(JSON.stringify(o.p).length>9000){this.kids.get(id)?.c.close();return false}this.fire();return true}
  full(id,m){if(id===this.me||!this.hub&&this.left.get(id)>(+m.e||0))return;const isNew=!this.P.has(id);if(isNew)this.P.set(id,{id,p:{},k:{}});this.P.get(id).old=0;const o=this.P.get(id),n=(+m.n||0)+.5;for(const k of Object.keys(o.p))if(!(k in m.p)&&!(o.k[k]>n))delete o.p[k];this.patch(id,{n,p:m.p});if(isNew)this.fire([1])}
  drop(id){if(this.P.delete(id)){this.fire([],[1])}}
  prune(ids){for(const o of this.P.values())if(o.id!==this.me&&!ids.includes(o.id))o.old=o.old||now()}
  fromHub(m){this.heard=now();if(m.t==='p'&&obj(m.p))this.patch(String(m.i),m);else if(m.t==='j'&&obj(m.p)){if(Array.isArray(m.o))this.order=m.o.map(String);this.full(String(m.i),m)}else if(m.t==='l'){this.order=this.order.filter(i=>i!==m.i);this.left.set(String(m.i),+m.e||0);this.drop(String(m.i))}else if(m.t==='x')this.lost(true);else if(m.t==='mv'){const c=this.up;this.up=null;setTimeout(()=>c.close(),300);this.again([m.s|0])}}
  pulse(){const t=now(),gap=t-(this.last||t);this.last=t;
    // this browser froze for a moment (loading, a hidden tab). Nobody else went quiet, so do not count that time against them
    if(gap>1600){this.heard=(this.heard||t)+gap;for(const k of this.kids.values())k.at+=gap}if(this.hub){if(t-this.healed>20000)this.heal();this.cast({t:'b'});for(const k of this.kids.values())if(t-k.at>6000)k.c.close(),this.kids.delete(k.id),this.drop(k.id),this.cast({t:'l',i:k.id})}else if(this.up){this.send(this.up,{t:'b'});if(t-this.heard>4500)this.lost(false)}for(const o of[...this.P.values()])if(o.old&&t-o.old>7000)this.drop(o.id)}
  // ---- the hub has gone
  async lost(sure){const c=this.up;if(!c||!this.on)return;this.up=null;setTimeout(()=>c.close(),50);const old=this.order[0];if(!sure)try{return await this.follow([this.slot],2200)}catch(e){if(!this.on)return}
    if(old)this.drop(old);const line=this.order.filter(i=>i!==old),rank=Math.max(0,line.indexOf(this.me)),s=(this.slot+1)%SLOTS;
    // the first in line takes over. The rest call the new name right away: the service holds a call for a few seconds until it is answered
    for(let i=0;i<4&&this.on;i++){if(i)await wait(rank*500);if(rank===0||i>0)try{await this.claim(s);this.prune([]);return}catch(e){}try{await this.follow([s],6000);return}catch(e){}}
    this.fail()}
  async again(slots){for(let i=0;i<4&&this.on;i++){await wait(400);try{return await this.follow(i<2?slots:[0,1,2])}catch(e){}if(i)try{return await this.claim(0)}catch(e){}}this.fail()}
  fail(){if(!this.on)return;const h=this.fs;this.leave();for(const q of h)q.err?.()}
}
// The list of open lobbies. It connects when a multiplayer menu opens and lets go again afterwards.
export class P2P{
  constructor(){this.p2p=true;this.mine={};this.room=null;this.fs=[];this.state='idle'}
  tell(c){for(const f of this.fs)f(c||{peers:this.peers(),joined:[1],left:[]})}
  async wake(){if(this.want)return;this.want=true;this.state='wait';this.tell();const r=this.room=new Room('list',80);r.mine={...this.mine};r.onPeers(c=>this.tell(c),()=>{if(this.room===r){this.room=null;this.want=false;this.state='fail';this.tell()}});try{await r.enter('any');this.state='on'}catch(e){if(this.room===r){this.room=null;this.want=false;this.state='fail'}}this.tell()}
  sleep(){this.want=false;const r=this.room;this.room=null;this.state='idle';r?.leave()}
  peers(){return this.room?this.room.peers():[]}
  onPeers(f){this.fs.push(f)}
  async presence(p){for(const k in p)p[k]===null?delete this.mine[k]:this.mine[k]=p[k];if(this.room)await this.room.presence(p)}
  async join(name,mode){return new Room(name,8).enter(mode)}
}
