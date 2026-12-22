// Race invites. The host's race goes out as an offer first; everyone else gets a card, can open it to see the stage, and
// joins or declines without having to stop. The race starts when everyone has answered or the clock runs out.
const $=id=>document.getElementById(id),el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
export const WAIT=45;
export function initInvite(A){
  const {G,net,snd}=A,done=new Set,I={cur:null,open:false,hold:false};let paint=0;
  const now=()=>performance.now(),name=id=>id===null?(A.save.name||'You'):G.rem.get(id)?.name||'Driver';
  const answerOf=(id,q)=>{const a=net.peers.get(id)?.d.qa;return Array.isArray(a)&&a[0]===q?(a[1]===1?1:0):undefined};
  const hint=()=>{let g=null;try{g=[...(navigator.getGamepads?.()||[])].find(q=>q&&q.connected)}catch(e){}return g?['LB','A','B']:VIEW.mob?['Tap','','']:['J','Enter','Bksp']};
  const show=on=>{$('inv').classList.toggle('hide',!on);if(!on)I.open=false};
  I.toggle=()=>{const c=I.cur;if(!c)return;I.open=!I.open;c.off=false;if(I.open)A.thumb($('invm'),c.rt,c.d);snd.start();snd.tick(1);draw()};
  // primary and secondary button: join and decline, or start now and call it off for the host
  I.yes=()=>{const c=I.cur;if(!c)return;if(c.host)return launch();c.ans=1;net.put({qa:[c.id,1]});I.open=false;snd.chime();draw()};
  I.no=()=>{const c=I.cur;if(!c)return;if(c.host){net.put({q:null});I.cur=null;show(false);A.toast('Race called off.');return}c.ans=0;c.off=true;net.put({qa:[c.id,0]});I.open=false;snd.tick(1);A.toast('You are sitting this one out. Carry on driving.');draw()};
  // host: offer a race to the lobby
  I.send=(o,d)=>{const id=Math.floor(Math.random()*1e9);d={...d,id,ai:o.fill?1:0,grid:[]};const rt=A.route(d);if(!rt)return A.toast('Those points do not join up into a stage.');if(G.race)A.endRace(true);
    I.cur={host:true,id,o,d,rt,end:now()+WAIT*1000,n:-1};I.open=false;net.put({r:null,ai:null,ax:null,q:{...d,end:Math.round(I.cur.end)}});A.drive();show(true);draw();snd.chime()};
  function launch(){const c=I.cur;if(!c||!c.host)return;const ids=[...G.rem.keys()].filter(id=>answerOf(id,c.id)===1);I.cur=null;show(false);if(!ids.length)A.toast('Nobody joined, so you are racing '+(c.o.fill?'the AI drivers.':'the clock.'));A.start(c.o,ids,c.id)}
  I.tick=()=>{if(!net.room){if(I.cur){I.cur=null;show(false)}return}
    const t=now(),c=I.cur;
    if(c&&c.host){if(!net.isHost){I.cur=null;return show(false)}const P=[...G.rem.keys()],A1=P.map(id=>answerOf(id,c.id));if(t>c.end)return launch();if(!P.length||A1.every(a=>a!==undefined)){c.rdy=c.rdy||t;if(t-c.rdy>1200)return launch()}else c.rdy=0}
    else{const h=net.hostId,o=h&&net.peers.get(h),q=o&&o.d.q;
      if(q&&Number.isFinite(q.id)&&(!c||c.id!==q.id)&&!done.has(q.id)){const d=A.clean(q),rt=d&&A.route(d);done.add(q.id);if(rt){I.cur={id:q.id,from:h,d,rt,who:name(h),end:Math.min(t+WAIT*1000,(+q.end||0)+o.off)};I.open=false;show(true);draw();snd.chime();return}}
      if(c&&(!o||c.from!==h||!q||q.id!==c.id)){const r=o&&o.d.r;I.cur=null;show(false);if(r&&r.id===c.id){if(!(Array.isArray(r.grid)&&r.grid.includes(net.me))&&c.ans!==0)A.toast(c.ans?'The race started before your answer arrived.':'The race started without you.')}else if(!q){A.toast(c.who+' called off the race.');snd.chime(false)}return}}
    if(I.cur){const k=Math.max(0,(I.cur.end-t)/(WAIT*1000));$('invt').style.transform=`scaleX(${k.toFixed(4)})`;$('inv').classList.toggle('lft',G.mode==='gar'||G.mode==='map');if(t-paint>200)draw()}};
  function draw(){const c=I.cur;if(!c)return;paint=now();const s=Math.max(0,Math.ceil((c.end-paint)/1000)),k=hint(),P=[...G.rem.keys()],st=P.map(id=>id===c.from?'host':answerOf(id,c.id)),inn=st.filter(a=>a===1).length;
    const box=$('inv');box.classList.toggle('in',!c.host&&c.ans===1);box.classList.toggle('min',!!c.off&&!I.open);$('invb').classList.toggle('hide',!I.open);$('invh').setAttribute('aria-expanded',I.open);
    $('invn').textContent=c.host?'Race invites sent':c.ans===1?'You are in':c.ans===0?'Race declined':c.who+' set up a race';$('invs').textContent=c.host?`${inn} of ${P.length} in, starts in ${s} s`:c.ans===1?`Starts in ${s} s at the latest`:c.ans===0?`Still time to join, ${s} s`:`${A.title(c.d)}, ${s} s to answer`;$('invk').textContent=I.open?'Close':k[0]==='Tap'?'Details':k[0]+' for details';
    if(!I.open)return;const d=c.d,r=c.rt,L=r.len*(d.loop?d.laps:1)/1000;$('invq').textContent=A.title(d);const F=$('invf');F.textContent='';for(const[a,b]of[['Distance',L.toFixed(1)+' km'+(d.loop?`, ${d.laps} lap${d.laps>1?'s':''}`:'')],['Surface',Math.round((1-r.asph)*100)+'% dirt'],['Corners',r.notes.length*(d.loop?d.laps:1)],['Handling',d.arc?'Arcade':'Sim'],['Conditions',d.tm+(d.wx?', rain':', dry')],['Empty seats',d.ai?'AI drivers':'Left empty']]){const q=el('div');q.append(el('dt',a),el('dd',b));F.append(q)}
    const W=$('invp');W.textContent='';const row=(n,a)=>{const l=el('li',null,a==='host'||a===1?'y':a===0?'n':'');l.append(el('span',n),el('span',a==='host'?'Host':a===1?'In':a===0?'Out':'Deciding'));W.append(l)};row((A.save.name||'Driver')+' (you)',c.host?'host':c.ans);P.forEach((id,i)=>row(name(id),st[i]));
    const y=$('invy'),n=$('invx'),lab=(b,t,h)=>{b.textContent=t;if(h)b.append(el('kbd',h))};lab(y,c.host?'Start':'Join',k[1]);lab(n,c.host?'Cancel':'Decline',k[2]);y.disabled=!c.host&&c.ans===1;n.disabled=!c.host&&c.ans===0}
  // keyboard. Returns true when the press was for the invite
  I.key=code=>{if(!I.cur)return false;if(code==='KeyJ'){I.toggle();return true}if(!I.open)return false;if(code==='Enter'||code==='NumpadEnter'){I.yes();return true}if(code==='Backspace'){I.no();return true}if(code==='Escape'){I.toggle();return true}return false};
  $('invh').onclick=()=>I.toggle();$('invy').onclick=()=>I.yes();$('invx').onclick=()=>I.no();
  return I}
