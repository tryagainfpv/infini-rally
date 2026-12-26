// Walks every road and scores each 50 m for what stands beside it: trees, rocks, fences, posts, rails, walls, poles, buildings, props,
// parked cars and water. Reports the bare stretches and the drops with nothing to stop a car. Needs no browser.
//   node tools/audit-roadsides.mjs            the map as it is
//   node tools/audit-roadsides.mjs --off      the same with the roadside kit and the cabins left out
//   --json file   write the bare stretches    --map file.ppm   draw them    --city   count the ground kept free for the new city too
import fs from 'fs';
const arg=k=>{const i=process.argv.indexOf(k);return i<0?null:process.argv[i+1]||true};if(process.argv.includes('--off'))globalThis.NO_ROADSIDE=1;
const {W,generate,heightBase,halfW,N,HALF,CELL}=await import('../js/world.js');
const t0=Date.now();await generate(()=>{});const tg=Date.now()-t0,H=Math.hypot,CITY=[-2160,1620,1700],KIND=['dirt','tarmac','highway'],withCity=process.argv.includes('--city');
// everything that stands about, in one 20 m grid: x, z, weight, reach (how far away it still counts)
let PPL=0;const Q=20,G=new Map(),put=(x,z,w,r=60,tr=0)=>{if(!tr&&PPL)tr=3;const k=Math.floor(x/Q)*4096+Math.floor(z/Q);(G.get(k)||G.set(k,[]).get(k)).push([x,z,w,r,tr])},near=(x,z,r,f)=>{const a=Math.ceil(r/Q),i=Math.floor(x/Q),j=Math.floor(z/Q);for(let p=-a;p<=a;p++)for(let q=-a;q<=a;q++)for(const o of G.get((i+p)*4096+j+q)||[])f(o)};
const mid=(f,w,r,tr=0)=>put((f.x+f.nx)/2,(f.z+f.nz)/2,w*H(f.nx-f.x,f.nz-f.z)/9,r,tr);
for(const o of W.rocks)if(o.s>.5)put(o.x,o.z,.15+o.s*.25);PPL=1;for(const o of W.poles)put(o.x,o.z,.8,30);for(const o of W.posts)put(o.x,o.z,.2,15);for(const o of W.fences)mid(o,.6,40);for(const o of W.tfences)mid(o,o.s==='wire'?.55:.8,40);
for(const o of W.rails)mid(o,.5,15,2);for(const o of W.walls)mid(o,.7,15,2);for(const o of W.chev)put(o.x,o.z,.6,20);for(const o of W.signs)put(o.x,o.z,1,40);for(const o of W.vsigns)put(o.x,o.z,1,40);for(const o of W.tprops)put(o.x,o.z,o.k==='bale'?.9:.25);for(const o of W.props)put(o.x,o.z,.2);for(const o of W.decor)put(o.x,o.z,.8);for(const o of W.civ)put(o.x,o.z,1.5);for(const o of W.houses)put(o.x,o.z,5);for(const o of W.boxes)if(Math.min(o.hx,o.hz)>1)put(o.x,o.z,4);for(const o of W.jetty)put(o.x,o.z,1.5);
PPL=0;
// trees belong to tiles that grow on demand: grow the ones a road can see
const T=W.trees,seen=new Set,R=W.edges.filter(e=>!e.site);for(const e of R)for(let i=0;i<e.pts.length;i+=6){const[x,z]=e.pts[i];for(const a of[-64,0,64])for(const b of[-64,0,64]){const p=Math.floor((x+a+HALF)/64),q=Math.floor((z+b+HALF)/64);if(p>=0&&q>=0&&p<T.tn&&q<T.tn)seen.add(q*T.tn+p)}}
let nt=0;for(const k of seen){const t=T.tile(k);for(let i=0;i<t.n;i++){nt++;t.t[i]===3?put(t.x[i],t.z[i],.18*t.s[i],35):put(t.x[i],t.z[i],t.s[i],60,1)}}
// one side of one 50 m piece. A thing counts in full within 20 m and fades to a quarter at the end of its reach
const fall=(d,r)=>d>r?0:d<20?1:1-.75*(d-20)/Math.max(1,r-20);
// under 6 a side reads as empty from the driving seat: a few scattered trees and grass. Checked by eye at 13 places
const LOW=6,out=[],tot=[0,0,0],bare=[0,0,0],half=[0,0,0],wild=[0,0,0],view=[0,0,0],drop=[0,0,0],gap=[],runs=[];
for(const e of R){const P=e.pts,k=e.asph,hw=halfW(k);if(!P.length||e.st)continue;let run=null;const end=()=>{if(run)runs.push(run);run=null};
  for(let i=8;i<P.length;i+=17){const p=P[i],a=P[Math.max(0,i-2)],b=P[Math.min(P.length-1,i+2)],l=H(b[0]-a[0],b[1]-a[1])||1,tx=(b[0]-a[0])/l,tz=(b[1]-a[1])/l,len=Math.min(17,P.length-i+8)*3/1000;
    if(!withCity&&H(p[0]-CITY[0],p[1]-CITY[1])<CITY[2])continue;let ppl=0;const s=[0,0],wv=[0,0],vw=[0,0];
    near(p[0],p[1],62,o=>{const dx=o[0]-p[0],dz=o[1]-p[1],u=dx*tx+dz*tz,w=dx*tz-dz*tx;if(Math.abs(u)>27+Math.abs(w)*.4)return;const d=Math.max(0,Math.abs(w)-hw);if(o[4]===3&&o[3]>20&&d<45)ppl=1;s[w>0?0:1]+=o[2]*fall(d,o[3])*(Math.abs(u)>27?.5:1)});
    [1,-1].forEach((sd,q)=>{for(const d of[15,30,45,60])if(heightBase(p[0]+tz*sd*d,p[1]-tx*sd*d)<-.1)wv[q]=1;let f=0;for(const d of[120,200,300])if(p[2]-heightBase(p[0]+tz*sd*d,p[1]-tx*sd*d)>9+d*.02)f++;vw[q]=f>1?1:0;if(wv[q])s[q]+=1.5});
    const lo=s[0]<LOW,ro=s[1]<LOW,vv=vw[0]||vw[1]||wv[0]||wv[1],o={x:+p[0].toFixed(0),z:+p[1].toFixed(0),k,s:s.map(v=>+v.toFixed(1)),yaw:+Math.atan2(tx,tz).toFixed(2),view:vv?1:0,rid:e.rid};tot[k]+=len;if(!ppl)wild[k]+=len;out.push(o);
    if(lo&&ro){bare[k]+=len;if(vv)view[k]+=len;if(!run)run={k,len:0,p:[],view:0};run.len+=len;run.view+=vv?len:0;run.p.push([o.x,o.z,o.yaw,...o.s])}else{end();if(lo||ro)half[k]+=len}}
  end();
  // drops: every 12 m, both sides
  let gr=[null,null];for(let i=2;i<P.length-2;i+=4){const p=P[i],a=P[i-2],b=P[i+2],l=H(b[0]-a[0],b[1]-a[1])||1;if(!withCity&&H(p[0]-CITY[0],p[1]-CITY[1])<CITY[2])continue;for(const[q,sd]of[[0,1],[1,-1]]){const nx=(b[1]-a[1])/l*sd,nz=-(b[0]-a[0])/l*sd,at=d=>heightBase(p[0]+nx*(hw+d),p[1]+nz*(hw+d));const st=p[2]-at(10)>2.2||p[2]-at(16)>4.2?3:0;let wat=0;for(const d of[4,6,8,10])if(at(d)<-.3)wat=1;
      const cross=W.roadD[Math.round((p[1]+nz*(hw+6)+HALF)/CELL)*N+Math.round((p[0]+nx*(hw+6)+HALF)/CELL)]<halfW(k)+1;let safe=cross?1:0,tr=0;if((st>2||wat)&&!safe){near(p[0]+nx*(hw+4),p[1]+nz*(hw+4),14,o=>{const dx=o[0]-p[0],dz=o[1]-p[1],w=dx*nx+dz*nz-hw,u=Math.abs(dx*nz-dz*nx);if(o[4]===2&&w>-1&&w<5&&u<8)safe=1;if(o[4]===1&&w>0&&w<16&&u<8)tr++});if(tr>2)safe=1}
      if((st>2||wat)&&!safe){drop[k]+=.012;const g=gr[q];if(g&&g.i===i-4){g.i=i;g.len+=12;g.d=Math.max(g.d,p[2]-at(10))}else{gr[q]={i,len:12,k,x:p[0]|0,z:p[1]|0,w:wat,d:p[2]-at(10)};gap.push(gr[q])}}}}}
runs.sort((a,b)=>b.len-a.len);gap.sort((a,b)=>b.len*b.d-a.len*a.d);const f=v=>v.toFixed(1).padStart(6);
console.log('world',(tg/1000).toFixed(1)+' s,',nt,'trees and bushes near roads,',W.lots.length,'plots,',W.tfences.length,'fence panels,',W.rails.length,'rail lengths,',(W.cabins||[]).length,'cabins');
console.log('km               total   bare  (with a view)  one side bare   drops with no guard   nothing made by people');for(const k of[0,1,2])console.log(KIND[k].padEnd(12),f(tot[k]),f(bare[k]),'  ',f(view[k]),'       ',f(half[k]),'          ',f(drop[k]),'            ',f(wild[k]),'        ',(bare[k]/tot[k]*100).toFixed(0)+'% bare');
const all=out.map(o=>Math.min(...o.s)+Math.max(...o.s)).sort((a,b)=>a-b);console.log('score, both sides added: p10/p25/p50/p75/p90',[.1,.25,.5,.75,.9].map(q=>all[Math.floor(all.length*q)].toFixed(1)).join(' '));
console.log('longest bare stretches');for(const r of runs.slice(0,12))console.log(' ',KIND[r.k].padEnd(8),(r.len*1000).toFixed(0).padStart(5)+' m from',r.p[0].slice(0,2).join(','),'to',r.p.at(-1).slice(0,2).join(','),r.view>r.len*.5?'(open view)':'');
for(const L of[150,300,500])console.log('bare stretches of',L,'m or more:',[0,1,2].map(k=>KIND[k]+' '+runs.filter(r=>r.k===k&&r.len*1000>=L).length).join(', '));
console.log('worst unguarded drops');for(const g of gap.slice(0,14))console.log(' ',KIND[g.k].padEnd(8),String(g.len).padStart(4)+' m at',g.x+','+g.z,g.w?'water':(g.d.toFixed(1)+' m down'));
if(arg('--json'))fs.writeFileSync(arg('--json'),JSON.stringify({runs,gap:gap.slice(0,60),out}));
if(arg('--map')){const S=4,n=N/S|0,buf=Buffer.alloc(n*n*3);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=(j*S)*N+i*S,h=W.H[k],q=W.norm[k*4+2]/255,sh=Math.min(1.2,Math.max(.5,.9-(W.norm[k*4]/127-1)*.7));const c=h<0?[150,185,205]:[205-q*70,212-q*40,185-q*80];buf.set(c.map(v=>Math.min(255,v*sh)),(j*n+i)*3)}
  const dot=(x,z,r,c)=>{const i=Math.round((x+HALF)/CELL/S),j=Math.round((z+HALF)/CELL/S);for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++)if(a*a+b*b<=r*r&&i+a>=0&&j+b>=0&&i+a<n&&j+b<n)buf.set(c,((j+b)*n+i+a)*3)};
  for(const e of W.edges)for(let i=0;i<e.pts.length;i+=2)dot(e.pts[i][0],e.pts[i][1],e.asph===2?2:1,e.asph?[70,70,78]:[150,110,70]);
  for(const r of runs)for(const p of r.p)dot(p[0],p[1],3,r.view>r.len*.5?[240,150,20]:[220,30,30]);for(const g of gap)dot(g.x,g.z,1,[30,40,230]);for(const c of W.cabins||[]){dot(c.x,c.z,6,[20,20,20]);dot(c.x,c.z,4,[255,235,80])}
  fs.writeFileSync(arg('--map'),Buffer.concat([Buffer.from(`P6 ${n} ${n} 255\n`),buf]))}
