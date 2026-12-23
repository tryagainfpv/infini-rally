import {P2P} from './p2p.js';
// Live sessions. In a Claude artifact these run on Claude's live rooms; anywhere else on direct browser connections (p2p.js).
// Each player publishes absolute state as presence; the race starter also publishes the AI cars.
const r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000;
export const MAX=6;
export class Net{
  constructor(){this.lobby=null;this.room=null;this.me=null;this.peers=new Map();this.status='wait';this.here=1;this.t0=Date.now();this.onChange=()=>{};this.buf={}}
  // this.lobby is everyone with the page open. It only carries the list of open lobbies.
  async start(){let R=null;try{R=window.claude?window.claude.use?await window.claude.use('room'):null:window.RTCPeerConnection?new P2P:null}catch(e){}this.lobby=R;this.status=R?'ready':'off';if(R)R.onPeers(c=>{const n=c.peers.filter(p=>p.kind==='viewer').length,k=JSON.stringify([this.list(),this.finding]);if(n!==this.here||k!==this.lk){this.here=n;this.lk=k;this.onChange()}},()=>{this.status='off';this.room=null;this.peers.clear();this.onChange()});this.onChange();}
  // direct connections only: join and leave the list of open lobbies
  wake(){if(this.lobby?.p2p)this.lobby.wake()}
  sleep(){if(this.lobby?.p2p&&!this.room&&this.status!=='wait')this.lobby.sleep()}
  get finding(){return this.lobby?.p2p?this.lobby.state:'on'}
  enter(c,mode){const n='s-'+c.toLowerCase();return this.lobby.p2p?this.lobby.join(n,mode):this.lobby.join(n)}
  // ---- lobbies. Each is a named room, 's-' plus a four character code. The earliest arrival is the host.
  static code(){const A='ABCDEFGHJKMNPQRSTUVWXYZ23456789';let c='';for(let i=0;i<4;i++)c+=A[Math.floor(Math.random()*A.length)];return c}
  static clean(c){return String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4)}
  others(rm){return rm.peers().filter(p=>p.kind==='viewer'&&!p.sameTab)}
  async host(pub){if(!this.lobby)return'off';const k=this.turn=(this.turn||0)+1;this.status='wait';this.onChange();try{for(let i=0;i<6;i++){const c=Net.code();let rm;try{rm=await this.enter(c,'new')}catch(e){if(e.code==='taken')continue;throw e}if(!this.lobby.p2p)await new Promise(r=>setTimeout(r,900));if(k!==this.turn){rm.leave();return'left'}if(this.others(rm).length){rm.leave();continue}this.pub=pub;this.wake();this.open(rm,c,Date.now());return'ok'}}catch(e){}if(k===this.turn){this.status='ready';this.onChange()}return'fail'}
  async joinCode(c){if(!this.lobby)return'off';c=Net.clean(c);if(c.length!==4)return'short';const k=this.turn=(this.turn||0)+1;this.status='wait';this.onChange();const bad=(rm,w)=>{rm?.leave();if(k===this.turn){this.status='ready';this.onChange()}return w};let rm;try{rm=await this.enter(c,'old')}catch(e){return bad(null,['none','full'].includes(e.code)?e.code:'fail')}
    let o=[];for(let i=0;i<14;i++){await new Promise(r=>setTimeout(r,200));if(k!==this.turn){rm.leave();return'left'}o=this.others(rm).filter(p=>+p.presence.t0);if(o.length&&i>3)break}if(!o.length)return bad(rm,'none');if(o.length>=MAX)return bad(rm,'full');this.pub=true;this.open(rm,c,Math.max(Date.now(),...o.map(p=>+p.presence.t0+1)));return'ok'}
  open(rm,c,t0){this.code=c;this.room=rm;this.t0=t0;this.status='live';this.peers.clear();this.off=rm.onPeers(q=>this.sync(q),()=>{this.status=this.lobby?.p2p?'ready':'off';this.room=null;this.peers.clear();this.onChange()});rm.presence({t0,...this.buf}).catch(()=>{});this.onChange()}
  get hostId(){let b=[this.t0,this.me||'~',null];for(const[id,o]of this.peers){const t=+o.d.t0||9e15;if(t<b[0]||t===b[0]&&id<b[1])b=[t,id,id]}return b[2]} // null when it is you
  get isHost(){return !this.room||this.hostId===null}
  // hosts advertise themselves to everyone with the page open
  advertise(name,racing){if(!this.lobby)return;const on=this.room&&this.isHost,L=on?{c:this.code,n:name,p:this.peers.size+1,r:racing?1:0,v:this.pub?1:0}:null,k=JSON.stringify(L);if(k!==this.ad){this.ad=k;this.lobby.presence({L}).catch(()=>{})}}
  list(){if(!this.lobby)return[];const o=[],seen=new Set;for(const p of this.lobby.peers()){const L=p.presence&&p.presence.L;if(p.sameTab||p.kind!=='viewer'||!L||typeof L!=='object'||L.v!==1)continue;const c=Net.clean(L.c);if(c.length!==4||seen.has(c))continue;seen.add(c);o.push({code:c,name:String(L.n||'Driver').slice(0,16),n:Math.max(1,Math.min(MAX,L.p|0)),racing:L.r===1})}return o}
  leave(){this.code='';this.ad='';this.lobby?.presence({L:null}).catch(()=>{});this.turn=(this.turn||0)+1;for(const k of['s','r','rc','rt','ai','ax','q','qa'])delete this.buf[k];const rm=this.room;this.room=null;this.peers.clear();if(rm){this.off?.();rm.presence({s:null,r:null,rc:null,rt:null,ai:null,ax:null,q:null,qa:null}).catch(()=>{});if(rm!==this.lobby)rm.leave()}this.status=this.lobby?'ready':this.status;this.onChange()}
  sync(c){const now=performance.now(),seen=new Set;for(const p of c.peers){if(p.kind!=='viewer')continue;if(p.sameTab){this.me=p.peer;continue}if(seen.size>=MAX-1)break;const d=p.presence||{};if(!Array.isArray(d.s)||d.s.length<14||!d.s.every(Number.isFinite))continue;seen.add(p.peer);let o=this.peers.get(p.peer);if(!o)this.peers.set(p.peer,o={id:p.peer,buf:[],off:1e18});o.d=d;const t=d.s[0];if(!o.buf.length||t!==o.buf[o.buf.length-1].t){if(o.buf.length&&t<o.buf[o.buf.length-1].t){o.buf=[];o.off=1e18}o.off=Math.min(o.off+.3,now-t);o.at=now;o.buf.push({t,s:d.s,ai:Array.isArray(d.ai)?d.ai:null});if(o.buf.length>24)o.buf.shift()}}
    let ch=c.joined.length||c.left.length;for(const k of this.peers.keys())if(!seen.has(k)){this.peers.delete(k);ch=1}if(ch)this.onChange()}
  put(patch){Object.assign(this.buf,patch);if(this.room)this.room.presence(patch).catch(()=>{})}
  static pack(v){return[r3(v.pos.x),r3(v.pos.y),r3(v.pos.z),r3(v.q.x),r3(v.q.y),r3(v.q.z),r3(v.q.w),r2(v.v.x),r2(v.v.y),r2(v.v.z),r2(v.st||0),r2(v.thr||0),v.ctl.hand>.5?1:0]}
  // interpolate a buffered stream about 120 ms behind the newest packet
  sample(o,get){const t=performance.now()-o.off-120,b=o.buf;if(!b.length)return null;let i=b.length-1;while(i>0&&b[i].t>t)i--;const A=get(b[i]),B=b[i+1]&&get(b[i+1]);if(!A)return null;if(B){const u=Math.max(0,Math.min(1,(t-b[i].t)/(b[i+1].t-b[i].t)));let dot=0;for(let k=3;k<7;k++)dot+=A[k]*B[k];return A.map((a,k)=>k===12?a:k>2&&k<7&&dot<0?a+(-B[k]-a)*u:a+(B[k]-a)*u)}
    const dt=Math.max(0,Math.min(.25,(t-b[i].t)/1000)),r=A.slice();r[0]+=A[7]*dt;r[1]+=A[8]*dt;r[2]+=A[9]*dt;return r}
}
