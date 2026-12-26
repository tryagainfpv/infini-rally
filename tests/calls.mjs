// The co-driver in a race: every corner is called, once, and early enough to do something about it
import {b,srv,boot} from './common.mjs';let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
const p=await boot(900,520);p.on('pageerror',e=>{bad++;console.log('ERR',e.message)});
const r=await p.evaluate(()=>{G.save.traf=0;G.save.npc=0;document.getElementById('h1').click();document.getElementById('s2').click();G.auto=true;const A=G.tutorial.A,S=A.snd,L=[],T=[];let busy=0,now=0;
 // a stand-in voice that takes as long as the real one, and refuses when it is too far behind, as the real one does
 S.say=ids=>{const q=Math.max(now,busy);if(q-now>2.2)return false;busy=q+ids.length*.85;L.push([now,q,ids.slice()]);return true};
 const g=G.gfx.render;G.gfx.render=()=>G.gfx.cam.updateMatrixWorld();let t=performance.now();const seen=[];for(let i=0;i<30*150;i++){t+=33.3;now+=1/30;G.step(1/30,t);const e=G.race?.entries.find(q=>q.me);if(!e||e.fin!=null)break;seen.push([now,e.prog])}G.gfx.render=g;
 const N=G.race?.route.notes||[],calls=L.flatMap(([a,b,ids])=>{let k=0;return ids.map((d,i)=>[a+0,b+i*.85,d]).filter(x=>/^[lr]\d$/.test(x[2]))}),end=seen.at(-1)[1],due=N.filter(n=>n.s>60&&n.s<end-30);
 const at=s=>seen.find(q=>q[1]>=s)?.[0];let i=N.findIndex(n=>calls.length&&(n.left?'l':'r')+Math.min(6,n.g)===calls[0][2]),out=[],miss=0;for(const c of calls){let j=i;while(j<N.length&&(N[j].left?'l':'r')+Math.min(6,N[j].g)!==c[2])j++;if(j>=N.length)break;miss+=j-i;const w=at(N[j].s);if(w)out.push(+(w-c[1]).toFixed(1));i=j+1}
 return{end:end|0,due:due.length,calls:calls.length,miss,out:out.sort((a,b)=>a-b)}});
ok('every corner is called, once',r.calls>8&&r.miss<=Math.ceil(r.due*.06)&&r.calls>=r.due*.92,r);ok('usually four seconds or more before it',r.out[r.out.length>>1]>=4&&r.out[r.out.length*.1|0]>=1.8);
console.log(bad?bad+' failed':'all passed');await b.close();srv.close();process.exit(bad?1:0);
