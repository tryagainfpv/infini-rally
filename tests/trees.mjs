// Small trees break when hit: they fall, and a rewind stands them up again. Village details are built nearby, dropped far away,
// and a broken fence stays broken when they are built again
import {b,srv,boot} from './common.mjs';let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log(c?'ok  ':'FAIL',n,x===undefined?'':JSON.stringify(x))};
const p=await boot(900,520);p.on('pageerror',e=>{bad++;console.log('ERR',e.message)});
const r=await p.evaluate(async()=>{const w=await import('./js/world.js'),W=G.W;document.getElementById('h1').click();document.getElementById('s1').click();run(1);const out=[];
  for(const [cx,cz] of[[0,0],[-3000,-3000],[3000,2500],[-3000,300]]){let o=null;for(let a=0;a<900&&!o;a+=6){const x=cx+Math.cos(a)*a,z=cz+Math.sin(a)*a;o=w.obstaclesNear(x,z,20,[]).find(k=>k.tree&&k.brk&&!k.gone&&Math.abs(w.groundHeight(k.x,k.z-12)-w.groundHeight(k.x,k.z))<1.5&&Math.abs(w.groundHeight(k.x,k.z-6)-w.groundHeight(k.x,k.z))<1&&w.obstaclesNear(k.x,k.z-10,8,[]).every(q=>q===k||q.z>k.z-1&&Math.abs(q.x-k.x)-(q.hw||q.r||0)>3))}if(!o){out.push(null);continue}
    const T=W.trees.tile(o.k>>12),i=o.k&4095,s=T.s[i],same=Math.abs(T.x[i]-o.x)+Math.abs(T.z[i]-o.z)<.01;G.me.reset(o.x,o.z-12,0);G.me.v.set(0,0,22);run(80);const gone=!!o.gone,flat=T.s[i];run(170,'rw');run(10);out.push([same,gone,flat,!o.gone,Math.abs(T.s[i]-s)<1e-5])}return out});
ok('trees near and far fall when hit, and stand again after a rewind',r.length===4&&r.every(q=>q&&q[0]&&q[1]&&q[2]===0&&q[3]&&q[4]),r);const f=await p.evaluate(async()=>{const W=G.W,g=G.gfx,v=W.villages[1],go=(x,z)=>{g.cam.position.set(x,60,z);G.tw(g,x,z,0)};const {updateTowns}=await import('./js/townart.js');G.tw=updateTowns;const D=g.det.reduce((m,d)=>Math.hypot(d.x-v.x,d.z-v.z)<Math.hypot(m.x-v.x,m.z-v.z)?d:m);
  const st=()=>[D.n,D.it.length,D.me.length,D.q?1:0],o=[];go(v.x+4000*(v.x>0?-1:1),v.z);o.push(st());go(v.x,v.z);o.push(st());const k=D.idx.find(q=>q[0]===0)[1],pos=()=>{const[a,b,m]=g.slices.tfence[k],P=m.geometry.attributes.position.array;let r=0;for(let i=a+3;i<b;i++)r=Math.max(r,Math.abs(P[i]-P[a+(i-a)%3]));return r};
  const w0=pos(),l=g.lift('tfence',k);const colour=l.c.every(c=>c>=0&&c<2)&&l.c.some(c=>c>.1);const w1=pos();go(v.x+4000*(v.x>0?-1:1),v.z);const gone=!g.slices.tfence[k];go(v.x,v.z);const w2=pos();g.lift('tfence',k,true);const w3=pos();
  // and driving up to it: a little each frame, finished before it can be seen
  const R=[230,400,620][g.q];go(v.x+4000*(v.x>0?-1:1),v.z);let n=0,big=0,early=null;for(let x=R+D.r+260;x>0&&early===null;x-=.9){const t=performance.now();updateTowns(g,D.x+x,D.z,0);big=Math.max(big,performance.now()-t);n++;if(x<R+Math.min(D.r,200)*.6)early=D.n>=D.it.length&&!D.q}
  return{o,w0,w1,gone,w2,w3,colour,n,big:Math.round(big),early,cast:g.casters.filter(m=>!m.parent).length}});
ok('a village is built when somebody comes and dropped when they leave',f.o[0][2]===0&&f.o[0][0]===0&&f.o[1][0]===f.o[1][1]&&f.o[1][2]>0&&!f.o[1][3]&&f.gone&&!f.cast,f);
ok('a broken fence stays broken, and can be mended',f.w0>1&&f.w1===0&&f.w2===0&&Math.abs(f.w3-f.w0)<.01&&f.colour);
ok('driving there, it is ready before it comes into view',f.early===true);
console.log(bad?bad+' failed':'all passed');await b.close();srv.close();process.exit(bad?1:0);
