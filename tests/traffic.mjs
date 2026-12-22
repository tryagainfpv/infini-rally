// Highway traffic: does it flow, keep its distance, overtake, cope with a parked car and a crash, and what does it cost?
import {boot,b,srv} from './common.mjs';
const p=await boot(1100,620);
await p.evaluate(()=>{G.save.npc=0;document.getElementById('h1').click();document.getElementById('s1').click();run(2);const T=G.traf,P=T.path;
window.put=(s,lat,v)=>{const i=Math.round(s/P.st)%P.N,y=P.Y[i];G.me.repair();G.me.reset(P.X[i]-Math.cos(y)*lat,P.Z[i]+Math.sin(y)*lat,y);G.me.v.set(Math.sin(y)*v,0,Math.cos(y)*v);for(const w of G.me.wheels)w.om=v/G.me.spec.R;G.cams.snap=true;run(1)};
window.stat=()=>{let gap=1e9,ov=0;const L=P.L;for(const d of[1,-1]){const C=T.cars.filter(c=>c.dir===d&&!c.loose).sort((a,b)=>a.d-b.d);C.forEach((c,i)=>{for(let k=1;k<4;k++){const o=C[(i+k)%C.length];if(o!==c&&Math.abs(o.lat-c.lat)<1.7){const g=((o.d-c.d+L)%L)-c.len-o.len;gap=Math.min(gap,g);if(g<0)ov++}}})}const v=T.cars.map(c=>c.vv);return{n:T.cars.length,kmh:[Math.min(...v),v.reduce((a,b)=>a+b)/v.length,Math.max(...v)].map(x=>Math.round(x*3.6)),minGap:+gap.toFixed(1),overlaps:ov,loose:T.cars.filter(c=>c.loose).length,dead:T.cars.filter(c=>c.dead).length}}});
console.log('ring',await p.evaluate(()=>{const P=G.traf.path;let up=0;for(const v of P.K)up=Math.max(up,Math.abs(v));return{len:Math.round(P.L),n:P.N,tightest:Math.round(1/up),rails:[P.rl,P.rr].map(a=>a.reduce((x,y)=>x+y)/P.N)}}));
console.log('cost ms/frame off,on',await p.evaluate(()=>{const f=()=>{const t=performance.now();run(240);return+((performance.now()-t)/240).toFixed(2)};G.save.traf=0;run(1);const a=f();G.save.traf=1;run(1);return[a,f()]}));
for(let i=0;i<4;i++)console.log('flow',await p.evaluate(()=>{let ch=0;const L=G.traf.cars.map(c=>c.lane);run(900);G.traf.cars.forEach((c,i)=>{if(c.lane!==L[i])ch++});return{...stat(),changedLane:ch}}));
console.log('parked in the outside lane',await p.evaluate(()=>{put(3000,4.4,0);const o=[];for(let i=0;i<5;i++){run(480);const T=G.traf,near=T.cars.filter(c=>c.nr<150*150&&c.dir===1);o.push([near.length,Math.round(Math.min(99,...near.map(c=>c.vv*3.6))),+G.me.v.length().toFixed(1)])}return{o,...stat()}}));
console.log('wrong way',await p.evaluate(()=>{put(5000,-1.55,25);let hit=0;for(let i=0;i<8;i++){run(60,'g');hit=Math.max(hit,G.traf.cars.filter(c=>c.loose).length)}return{hit,...stat()}}));
console.log('rear-ended at speed',await p.evaluate(()=>{const T=G.traf,c=T.cars.find(c=>c.dir===1&&c.lane===1&&!c.loose);put(c.d-14,c.lat,45);const o=[];for(let i=0;i<8;i++){run(30,i<2?'g':'b');o.push([+G.me.v.length().toFixed(1),c.loose,+c.v.length().toFixed(1),+c.hurt.toFixed(1),+(Math.hypot(c.pos.x-G.me.pos.x,c.pos.z-G.me.pos.z)).toFixed(1)])}run(1800);return{o,...stat()}}));
await p.S('traffic-crash',()=>1);
await p.S('traffic-drive',()=>{put(1200,4.4,26);run(200,'g');return stat()});
await p.S('traffic-night',()=>{G.setWorld('Night',0);put(6200,1.5,26);run(120,'g');return G.traf.near.length});
await b.close();srv.close();
