import {W,generate,heightBase,halfW,roadDist,N,HALF,CELL} from '../js/world.js';import fs from 'fs';
const t0=Date.now();await generate(()=>{});console.log('gen',((Date.now()-t0)/1000).toFixed(1)+'s','edges',W.edges.length,'nodes',W.nodes.length,'km',W.km);
const E=W.edges.filter(e=>!e.site),hist={0:[],1:[],2:[]},surf={0:[],1:[],2:[]};let worst=[];
for(const e of E){const P=e.pts;for(let i=0;i<P.length-1;i++){const d=Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1])||1;hist[e.asph].push(Math.abs(P[i+1][2]-P[i][2])/d)}
 for(let i=0;i+4<P.length;i+=2){const a=P[i],b=P[i+4],d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,g=Math.abs(heightBase(b[0],b[1])-heightBase(a[0],a[1]))/d;surf[e.asph].push(g);worst.push([g,a[0]|0,a[1]|0,e.asph])}}
const pc=(a,q)=>{a.sort((x,y)=>x-y);return(a[Math.floor((a.length-1)*q)]*100).toFixed(1)+'%'};
for(const k of[0,1,2])console.log(['dirt','tarmac','ring'][k],'grade design p50/p90/p99/max',[.5,.9,.99,1].map(q=>pc(hist[k],q)).join(' '),'| surface',[.5,.9,.99,1].map(q=>pc(surf[k],q)).join(' '),'over 15%:',(surf[k].filter(g=>g>.15).length/surf[k].length*100).toFixed(1)+'%');
worst.sort((a,b)=>b[0]-a[0]);console.log('steepest',JSON.stringify(worst.slice(0,6).map(w=>[+(w[0]*100).toFixed(0),...w.slice(1)])));
// radius
const rad=[];for(const e of E){const P=e.pts;for(let i=3;i+3<P.length;i++){const[a,b,c]=[P[i-3],P[i],P[i+3]],A=Math.hypot(b[0]-a[0],b[1]-a[1]),B=Math.hypot(c[0]-b[0],c[1]-b[1]),C=Math.hypot(c[0]-a[0],c[1]-a[1]),s=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;rad.push([s?A*B*C/4/s:1e9,b[0]|0,b[1]|0,e.asph])}}rad.sort((a,b)=>a[0]-b[0]);
console.log('radius <8m',rad.filter(r=>r[0]<8).length,'<11m',rad.filter(r=>r[0]<11).length,'of',rad.length,JSON.stringify(rad.slice(0,4).map(r=>[+r[0].toFixed(1),...r.slice(1)])));
// junction angles
let sharp=[],deg={};W.nodes.forEach((n,ni)=>{const es=n.e.filter(i=>!W.edges[i].site);if(!es.length)return;deg[es.length]=(deg[es.length]||0)+1;if(es.length<3)return;const D=es.map(i=>{const e=W.edges[i],P=e.a===ni?e.pts:e.pts.slice().reverse(),q=P[Math.min(6,P.length-1)];return Math.atan2(q[0]-n.x,q[1]-n.z)});for(let i=0;i<D.length;i++)for(let j=i+1;j<D.length;j++){let a=Math.abs(D[i]-D[j]);if(a>Math.PI)a=2*Math.PI-a;if(a<.79)sharp.push([Math.round(a*57.3),n.x|0,n.z|0])}});
console.log('degrees',JSON.stringify(deg),'junction pairs under 45deg',sharp.length,'under 30',sharp.filter(s=>s[0]<30).length);
let close=0;const J=W.nodes.filter(n=>n.e.filter(i=>!W.edges[i].site).length>2);for(let i=0;i<J.length;i++)for(let j=i+1;j<J.length;j++)if(Math.hypot(J[i].x-J[j].x,J[i].z-J[j].z)<45)close++;console.log('junctions',J.length,'pairs closer than 45m',close,'edges shorter than 40m',E.filter(e=>e.len<40).length);
// roads running beside or across each other away from nodes
const grid=new Map();E.forEach((e,id)=>e.pts.forEach((p,i)=>{const k=Math.floor(p[0]/10)+','+Math.floor(p[1]/10);(grid.get(k)||grid.set(k,[]).get(k)).push([p[0],p[1],id,i,p[2]])}));let par=0,cross=[];E.forEach((e,id)=>e.pts.forEach((p,i)=>{const s=Math.min(i,e.pts.length-1-i)*3;if(s<24)return;let hit=null;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const q of grid.get((Math.floor(p[0]/10)+a)+','+(Math.floor(p[1]/10)+b))||[]){if(q[2]===id&&Math.abs(q[3]-i)<12)continue;const d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<11&&(!hit||d<hit[0]))hit=[d,p[0]|0,p[1]|0,+(q[4]-p[2]).toFixed(1)]}if(hit){par++;cross.push(hit)}}));
cross.sort((a,b)=>a[0]-b[0]);console.log('points within 11 m of another road, away from its ends',par,JSON.stringify(cross.slice(0,6)));
// detour ratio & wiggle
const wig=E.map(e=>[e.len/Math.max(1,Math.hypot(e.pts[0][0]-e.pts.at(-1)[0],e.pts[0][1]-e.pts.at(-1)[1])),e.len|0,e.pts[0][0]|0,e.pts[0][1]|0]).filter(w=>w[0]>2.2);console.log('looping edges',wig.length);
// cross-slope
const cs=[];for(const e of E)for(let i=2;i<e.pts.length-2;i+=2){const p=e.pts[i],q=e.pts[i+1],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz)||1,w=halfW(e.asph)*.9;cs.push(Math.abs(heightBase(p[0]-dz/l*w,p[1]+dx/l*w)-heightBase(p[0]+dz/l*w,p[1]-dx/l*w))/(2*w))}cs.sort((a,b)=>a-b);console.log('cross slope p90/p99/max',[.9,.99,1].map(q=>pc(cs,q)).join(' '));
// map image
const S=2,n=N/S|0,buf=Buffer.alloc(n*n*3);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=(j*S)*N+i*S,h=W.H[k],nx=W.norm[k*4]/127-1,nz=W.norm[k*4+1]/127-1,sh=Math.min(1.25,Math.max(.4,.85-nx*.7-nz*.5));let c=h<0?[90,140,170]:h<60?[150,175,120]:h<110?[175,170,125]:[190,185,175];const d=W.roadD[k]-halfW(W.roadA[k]);if(d<1)c=W.roadA[k]>1.5?[40,40,60]:W.roadA[k]>.5?[30,30,30]:[205,90,30];buf.set(c.map(v=>Math.min(255,v*(d<1?1:sh))),(j*n+i)*3)}
fs.mkdirSync(new URL('./out/',import.meta.url),{recursive:true});fs.writeFileSync(new URL('./out/map.ppm',import.meta.url),Buffer.concat([Buffer.from(`P6 ${n} ${n} 255\n`),buf]));
