// Terrain, road network, villages, forests and collision data. Pure data, no rendering.
import {clamp,lerp,sstep,rng,makeNoise,tileNoise,hyp3} from './util.js';
import {ROADS} from './roads-city.js';
import {buildDeck,deckAt,deckRails,nearDeck,landings} from './deck.js';
import {grade} from './grade.js';
import {painted} from './citylines.js';
import {cityPiers,tame} from './citybuild.js';
import {layTowns,country} from './towns.js';
import {layCountryside,layGuardRails} from './roadside.js';
import {layYard,yardWreck} from './yard.js';
import {layBarns} from './barns.js';
import {layScrap,layFarm,layJump,layTree} from './crane.js';
import {placeGround,placeThings,placeLines} from './places.js';
export const N=4096,CELL=2.25,SIZE=N*CELL,HALF=SIZE/2,WATER=0;
// Road kinds: 0 dirt, 1 tarmac, 2 ring highway. roadA holds the kind and blends between them at junctions.
export const HW_DIRT=2.8,HW_ASPH=3.6,HW_RING=6.8;
export const halfW=k=>k<=1?HW_DIRT+(HW_ASPH-HW_DIRT)*k:HW_ASPH+(HW_RING-HW_ASPH)*Math.min(k-1,1);
// how far past the edge of a road the ground belongs to the road, so that the grid under the wheels is level right up to the edge; and where others may start on it
export const KEEP=[2.3,4.6];
const SEED=4127;
export const W={
  H:new Float32Array(N*N),          // final height
  roadD:new Float32Array(N*N).fill(20), roadA:new Uint8Array(N*N),
  roadS:new Int16Array(N*N), roadT:new Int16Array(N*N), // signed distance x256 and paint x4096, for the shader only: dropped once uploaded
  norm:new Uint8Array(N*N*4),       // nx, nz, forest density, dryness
  nodes:[],edges:[],villages:[],barns:[],spawn:null,
  trees:null,rocks:[],houses:[],poles:[],fences:[],posts:[],rails:[],signs:[],ring:null,boxes:[],track:null,props:[],wrecks:[],bays:[],walls:[],chev:[],mirrors:[],
  detail:null
};
export const DET=256,DETM=32; // detail bump tile: 256 texels across 32 m
const ix=(i,j)=>j*N+i;

export function heightBase(x,z){
  const p=clamp((x+HALF)/CELL,0,N-1.001),q=clamp((z+HALF)/CELL,0,N-1.001),i=p|0,j=q|0,u=p-i,v=q-j,k=j*N+i,H=W.H;
  return (H[k]*(1-u)+H[k+1]*u)*(1-v)+(H[k+N]*(1-u)+H[k+N+1]*u)*v;
}
const bil=(A,x,z)=>{const p=clamp((x+HALF)/CELL,0,N-1.001),q=clamp((z+HALF)/CELL,0,N-1.001),i=p|0,j=q|0,u=p-i,v=q-j,k=j*N+i;
  return (A[k]*(1-u)+A[k+1]*u)*(1-v)+(A[k+N]*(1-u)+A[k+N+1]*u)*v};
export const roadDist=(x,z)=>bil(W.roadD,x,z);
export const roadKind=(x,z)=>bil(W.roadA,x,z);
// both at once. The last place is kept, because the ground and the grip are asked for at the same spot
const ra={d:0,k:0};let rx=NaN,rz=NaN;export function roadAt(x,z){if(x===rx&&z===rz)return ra;const p=clamp((x+HALF)/CELL,0,N-1.001),q=clamp((z+HALF)/CELL,0,N-1.001),i=p|0,j=q|0,u=p-i,v=q-j,k=j*N+i,D=W.roadD,A=W.roadA;
  ra.d=(D[k]*(1-u)+D[k+1]*u)*(1-v)+(D[k+N]*(1-u)+D[k+N+1]*u)*v;ra.k=(A[k]*(1-u)+A[k+1]*u)*(1-v)+(A[k+N]*(1-u)+A[k+N+1]*u)*v;rx=x;rz=z;return ra}
export const roadAsph=(x,z)=>Math.min(1,bil(W.roadA,x,z));
// Once the picture of the land is on the graphics card, all that is asked of W.norm here is how thick the wood is and whether a spot is too steep for a tree
let wood=null,steep=null;const STEEP=(dx,dz)=>Math.hypot(dx-127,dz-127)>78,woodAt=q=>wood?wood[q]:W.norm[q*4+2],steepAt=q=>wood?steep[q>>3]>>(q&7)&1:STEEP(W.norm[q*4],W.norm[q*4+1]);
export function slimNorm(){const n=W.norm,w=new Uint8Array(N*N),s=new Uint8Array(N*N/8),T=new Uint8Array(65536);for(let i=0;i<65536;i++)T[i]=STEEP(i&255,i>>8)?1:0;for(let q=0,o=0;q<N*N;q++,o+=4){w[q]=n[o+2];if(T[n[o]|n[o+1]<<8])s[q>>3]|=1<<(q&7)}wood=w;steep=s;W.norm=null}
export function forestAt(x,z){const i=clamp(Math.round((x+HALF)/CELL),0,N-1),j=clamp(Math.round((z+HALF)/CELL),0,N-1);return woodAt(ix(i,j))/255}
export function normalAt(x,z,out,y){const u=deckAt(x,z,y);if(u)return out.set(u.nx,u.ny,u.nz);const e=.9;const a=heightBase(x-e,z)-heightBase(x+e,z),b=heightBase(x,z-e)-heightBase(x,z+e),l=1/hyp3(a,2*e,b);out.set(a*l,2*e*l,b*l);return out}
function detailAt(x,z){const p=x/DETM*DET,q=z/DETM*DET,i=Math.floor(p),j=Math.floor(q),u=p-i,v=q-j,m=DET-1,a=i&m,b=(i+1)&m,c=(j&m)*DET,d=((j+1)&m)*DET,D=W.detail;
  return (D[a+c]*(1-u)+D[b+c]*u)*(1-v)+(D[a+d]*(1-u)+D[b+d]*u)*v}
// Small scale relief. Mirrors relief() in the terrain vertex shader.
export function relief(x,z,d,a){
  const hw=halfW(a);a=Math.min(a,1);const on=1-sstep(hw-.3,hw+.9,d),dirt=on*(1-a);
  const amp=.16*(1-on)+.085*dirt+.012*on*a;
  let h=(detailAt(x,z)-.5)*amp;
  h-=dirt*.045*Math.exp(-(((d-.85)/.3)**2));
  h-=.12*sstep(hw+.2,hw+1.1,d)*(1-sstep(hw+1.3,hw+2.6,d));
  return h;
}
let tracks=null;export const setTracks=t=>{rx=NaN;tracks=t};
// y: how high up whoever asks is. On the viaduct that gives the deck; without it, or from below, always the land
export function groundHeight(x,z,y){const u=deckAt(x,z,y);if(u)return u.h;const g=W.city?.marl;if(g&&Math.abs(x-g.x)+Math.abs(z-g.z)<34){const[a,b]=g.uv(x,z);if(Math.abs(a)<11.7&&b<.6&&b>-18.7)return lerp(g.y+.06,heightBase(x,z),Math.max(0,b/.6))} // the floor of the garage is level
  const{d,k:a}=roadAt(x,z);let h=heightBase(x,z)+relief(x,z,d,a);if(tracks)h+=tracks.offset(x,z);return h}

// ---------------------------------------------------------------- generation
class Heap{constructor(){this.a=[]}push(k,v){const a=this.a;a.push([k,v]);let i=a.length-1;while(i){const p=(i-1)>>1;if(a[p][0]<=a[i][0])break;[a[p],a[i]]=[a[i],a[p]];i=p}}
  pop(){const a=this.a,t=a[0],e=a.pop();if(a.length){a[0]=e;let i=0;for(;;){let l=2*i+1,m=i;if(l<a.length&&a[l][0]<a[m][0])m=l;l++;if(l<a.length&&a[l][0]<a[m][0])m=l;if(m===i)break;[a[m],a[i]]=[a[i],a[m]];i=m}}return t}get size(){return this.a.length}}

// The lie of the land before any road is cut: coarse heights, village sites and the speedway. Shared with the offline road planner.
export function survey(){
  const n1=makeNoise(SEED),n2=makeNoise(SEED+1),n3=makeNoise(SEED+2),R=rng(SEED+9);
  // --- coarse terrain at 6 m
  const M=N/4+4,C=CELL*4,co=new Float32Array(M*M);
  const macro=(x,z)=>{
    const wx=x+120*n2(x/420,z/420),wz=z+120*n2(x/420+40,z/420-13);
    const c=n1.fbm(wx/1250+3.1,wz/1250+1.7,3);
    const r=1-Math.abs(n3.fbm(wx/820,wz/820,4))*2.1,ridge=Math.max(0,r)**2.4;
    const m=sstep(-.05,.35,c);
    let h=26+c*95+ridge*m*105+n1.fbm(x/260,z/260,3)*22;
    if(h<9)h=9-(9-h)*.75;
    const e=(Math.abs(x/HALF)**6+Math.abs(z/HALF)**6)**(1/6);
    h+=sstep(.89,1.03,e)*(85+50*n2(x/300,z/300));
    return h;
  };
  for(let j=0;j<M;j++)for(let i=0;i<M;i++)co[j*M+i]=macro((i-1)*C-HALF,(j-1)*C-HALF);
  const ch=(x,z)=>{const p=clamp((x+HALF)/C+1,0,M-1.01),q=clamp((z+HALF)/C+1,0,M-1.01),i=p|0,j=q|0,u=p-i,v=q-j,k=j*M+i;return lerp(lerp(co[k],co[k+1],u),lerp(co[k+M],co[k+M+1],u),v)};
  const cslope=(x,z)=>Math.hypot(ch(x+15,z)-ch(x-15,z),ch(x,z+15)-ch(x,z-15))/30;
  // --- the big flat places first: level a rectangle in its own axes, u along, v across
  const flat=(o,m)=>{for(let j=0;j<M;j++){const z=(j-1)*C-HALF;if(Math.abs(z-o.z)>o.far+m)continue;for(let i=0;i<M;i++){const x=(i-1)*C-HALF;if(Math.abs(x-o.x)>o.far+m)continue;const d=o.out(x,z);if(d<m)co[j*M+i]=lerp(co[j*M+i],o.h,1-sstep(6,m,d))}}};
  const site=(o,b)=>{o.c=Math.cos(o.yaw);o.s=Math.sin(o.yaw);o.b=b;o.far=Math.hypot(Math.max(-b[0],b[1]),Math.max(-b[2],b[3]));o.to=(u,v)=>[o.x+o.c*u+o.s*v,o.z-o.s*u+o.c*v];o.uv=(x,z)=>{const a=x-o.x,q=z-o.z;return[o.c*a-o.s*q,o.s*a+o.c*q]};
    o.out=(x,z)=>{const[u,v]=o.uv(x,z);return Math.hypot(Math.max(0,b[0]-u,u-b[1]),Math.max(0,b[2]-v,v-b[3]))};
    if(o.h==null){let su=0,n=0;for(let u=b[0];u<=b[1];u+=30)for(let v=b[2];v<=b[3];v+=30){su+=ch(...o.to(u,v));n++}o.h=su/n}return o};
  // the abandoned speedway has always been here, and so have the first six villages
  const T0=W.track=site({x:40,z:160,yaw:Math.PI},[-150,150,-75,158]);Object.assign(T0,{sl:75,rad:48,hw:8,lot:[-70,92,94,152],gate:[8,152]});flat(T0,95);
  const names=['Ostermoor','Vellin','Karsk','Tarnby','Hollow End','Brannoch','Skarholt','Merrowby','Dunlaw','Averne Cross','Pellin','Low Cairn','Ruskal','Staverly'],old=[[-176,541],[762,-193],[-316,-369],[796,-1104],[-846,-892],[593,1029]];
  const sites=[T0],seek=(b,r0,r1,md,want)=>{let best=null;for(let gz=-3600;gz<=3600;gz+=90)for(let gx=-3600;gx<=3600;gx+=90){const d=Math.hypot(gx,gz);if(d<r0||d>r1||sites.some(o=>Math.hypot(o.x-gx,o.z-gz)<md)||old.some(o=>Math.hypot(o[0]-gx,o[1]-gz)<md*.6))continue;for(let q=0;q<4;q++){const o=site({x:gx,z:gz,yaw:q*Math.PI/4*(b[1]-b[0]>900?1:2)},b);if([[b[0],b[2]],[b[1],b[2]],[b[0],b[3]],[b[1],b[3]]].some(p=>o.to(...p).some(v=>Math.abs(v)>3700)))continue;let lo=1e9,hi=-1e9,v=0,n=0;for(let u=b[0]-60;u<=b[1]+60;u+=60)for(let w=b[2]-60;w<=b[3]+60;w+=60){const h=ch(...o.to(u,w));lo=Math.min(lo,h);hi=Math.max(hi,h);v+=Math.abs(h-o.h);n++}if(lo<6||o.h>80)continue;const cost=(hi-lo)*.5+v/n*3+(want?want(gx,gz):0);if(!best||cost<best.cost)best={...o,cost}}}
    const o=site({x:best.x,z:best.z,yaw:best.yaw,h:best.h},b);o.cost=best.cost;sites.push(o);return o};
  W.city=seek([-330,330,-270,270],1700,2700,900);W.city.name='Infina City';flat(W.city,170);
  W.air=seek([-620,620,-90,190],2300,3500,1700);W.air.name='Infina Airfield';flat(W.air,150);
  W.drift=seek([-190,190,-140,150],1700,3300,1500);W.drift.name='Cinder Park';flat(W.drift,110);
  const pick=(n,minD,lo,hi,maxS,lim)=>{const out=old.map(o=>({x:o[0],z:o[1]}));for(let t=0;t<30000&&out.length<n;t++){const x=(R()*2-1)*HALF*lim,z=(R()*2-1)*HALF*lim,h=ch(x,z);const md=minD*(1-t/50000);
    if(h<lo||h>hi||cslope(x,z)>maxS+t/100000||sites.some(o=>o.out(x,z)<650))continue;if(out.some(o=>Math.hypot(o.x-x,o.z-z)<md))continue;out.push({x,z})}return out};
  W.villages=pick(14,1750,8,70,.08,.80).map((v,i)=>({...v,name:names[i]}));
  for(const v of W.villages){v.h=ch(v.x,v.z);for(let j=0;j<M;j++){const z=(j-1)*C-HALF;if(Math.abs(z-v.z)>210)continue;for(let i=0;i<M;i++){const x=(i-1)*C-HALF,d=Math.hypot(x-v.x,z-v.z);if(d<210){const t=1-sstep(60,210,d);co[j*M+i]=lerp(co[j*M+i],v.h+(co[j*M+i]-v.h)*.22,t)}}}}
  W.villages.push({x:W.city.x,z:W.city.z,h:W.city.h,name:W.city.name,city:1});W.sites=sites;
  const inSite=(x,z,m=14)=>sites.some(o=>o.out(x,z)<m);
  return{co,ch,cslope,M,C,n1,n2,n3,R,T0,inSite,sites};
}
// Roads are planned offline (tools/plan.mjs) and stored as delta-coded points: x, z in 10 cm steps, height in 2 cm steps
export function unpackRoads(D){const b=atob(D.pts),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);const a=new Int16Array(u.buffer);let o=0;W.nodes=D.nodes.map(([x,z,h,f])=>({x,z,h,e:[],ring:!!(f&1),gate:!!(f&2),top:!!(f&4),sg:f&8?'air':f&16?'drift':''}));W.edges=D.edges.map(([A,B,asph,f,rid,s0,n],id)=>{const pts=[],n0=W.nodes[A];let x=Math.round(n0.x*10),z=Math.round(n0.z*10),h=Math.round(n0.h*50),len=0;for(let i=0;i<n;i++){x+=a[o++];z+=a[o++];h+=a[o++];pts.push([x/10,z/10,h/50]);if(i)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])}W.nodes[A].e.push(id);W.nodes[B].e.push(id);return{a:A,b:B,asph:f&8?2:asph,av:f&8?1:0,pts,len,tg:f&1,st:f&2?1:0,up:f&4?1:0,rid,s0}})}
// the upper level (viaduct and ramps) is kept aside while the land is shaped and dressed, and joins the road graph when that is done
function shelve(){grade();buildDeck(W.edges);W.upper=W.edges.filter(e=>e.up);if(!W.upper.length)return;const old=W.edges;W.edges=old.filter(e=>!e.up);const m=new Map(W.edges.map((e,i)=>[e,i]));for(const n of W.nodes)n.e=n.e.filter(i=>!old[i].up).map(i=>m.get(old[i]))}

// the two inner loops of the road cutting, on their own so that the engine can compile them tightly. One segment's pull on the cells around it...
function carveSeg(ax,az,ah,bx,bz,bh,L,s,u,v,wa,wb,np,RQ,B,BH,rid,wk,nt){const{st,d0,s0,t0,h0,sw,swh,tl,sum}=wk,u0=u[0],u1=u[1],u2=u[2],v0=v[0],v1=v[1],v2=v[2],dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz,R2=RQ*RQ;let ns=wk.ns;
  const i0=clamp(Math.floor((Math.min(ax,bx)-RQ+HALF)/CELL),0,N-1),i1=clamp(Math.ceil((Math.max(ax,bx)+RQ+HALF)/CELL),0,N-1),j0=clamp(Math.floor((Math.min(az,bz)-RQ+HALF)/CELL),B,B+BH-1),j1=clamp(Math.ceil((Math.max(az,bz)+RQ+HALF)/CELL),B,B+BH-1);
  for(let j=j0;j<=j1;j++){const z=j*CELL-HALF,za=z-az,zd=za*dz,row=(j-B)*N;for(let i=i0;i<=i1;i++){const x=i*CELL-HALF,xa=x-ax;let t=(xa*dx+zd)/L2;t=t<0?0:t>1?1:t;const px=xa-dx*t,pz=za-dz*t,d2=px*px+pz*pz;if(d2>R2)continue;const r=Math.sqrt(d2),g=r-wa-(wb-wa)*t,k=row+i;
    if(!sw[k])sum[ns++]=k;const e1=.35+Math.max(0,g+.6),w=L/(e1*e1*e1*e1);sw[k]+=w;swh[k]+=w*(ah+(bh-ah)*t);
    if(st[k]!==rid){st[k]=rid;d0[k]=1e9;tl[nt++]=k}if(g<d0[k]){d0[k]=g;const da=xa*u0+za*u1,db=(bx-x)*v0+(bz-z)*v1,q=da<=0?0:db<=0?1:da/(da+db),p=1-q;
      h0[k]=ah*p*p*(1+2*q)+bh*q*q*(3-2*q)+L*q*p*(u2*p-v2*q);s0[k]=np?6:r*(dx*pz-dz*px>0?1:-1);t0[k]=np?-1:s+L*q}}}wk.ns=ns;return nt}
// ...and one road laid over the roads before it
function carveJoin(k0,RQ,O,wk,nt){const{best,g0,d0,s0,t0,h0,nw,nh,gp,tl}=wk,A=W.roadA,S=W.roadS,T=W.roadT;for(let c=0;c<nt;c++){const k=tl[c],g=d0[k],o=g0[k],K=6.5,q=Math.max(0,K-Math.abs(g-o))/K,m=Math.min(g,o)-(o<1e8?q*q*K*.25:0),kk=O+k;if(g<o){A[kk]=k0;S[kk]=s0[k]*256;T[kk]=t0[k]<0?0:Math.abs(((t0[k]/12)%1)*2-1)*4096;best[k]=RQ}if(Math.max(g,o)<1.4)T[kk]=0;g0[k]=Math.min(g,o);gp[k]=Math.min(gp[k],m);const e=.35+Math.max(0,g+.6),w=1/(e*e*e*e);nw[k]+=w;nh[k]+=w*h0[k]}}

export async function generate(progress){
  const step=async(p,t)=>{progress(p,t);await new Promise(r=>setTimeout(r,0))};
  await step(.03,'Raising the hills');
  const{co,ch,cslope,M,C,n1,n2,n3,R,T0,inSite}=survey(),V=W.villages,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  await step(.08,'Surveying roads');
  unpackRoads(ROADS);shelve();W.villages.forEach((v,i)=>v.yaw=ROADS.vyaw[i]);
  // --- full resolution heights
  await step(.1,'Shaping terrain');
  const cub=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  const H=W.H;
  {const up=J=>{const k=clamp(J,0,M-1)*M,o=new Float32Array(N);for(let i=0;i<N;i++){const I=(i>>2)+1;o[i]=cub(co[k+I-1],co[k+I],co[k+I+1],co[k+I+2],(i&3)/4)}return o};let J0=1,q=[up(0),up(1),up(2),up(3)];
   for(let j=0;j<N;j++){const J=(j>>2)+1,v=(j&3)/4,z=j*CELL-HALF;while(J0<J){J0++;q.shift();q.push(up(J0+2))}const[a,b,c,d]=q;for(let i=0;i<N;i++){const x=i*CELL-HALF,h=cub(a[i],b[i],c[i],d[i],v),rough=sstep(40,120,h);H[j*N+i]=h+n2(x/36,z/36)*(1.1+rough*2.2)+n3(x/13,z/13)*(.3+rough*.8)}
    if(j%256===255)await step(.1+.25*j/N,'Shaping terrain')}}
  // --- carve roads
  await step(.36,'Cutting roads');
  // Every road segment pulls on the ground around it, so the legs of a hairpin blend into each other instead of leaving a cliff.
  // Banks are as wide as the cut or fill is deep. Where two roads meet their edges melt together into a proper corner radius.
  // Done one strip of the map at a time, so the working arrays stay small.
  // The height under the wheels is that of the nearest point of the road's own line, read off a curve: a mean of whatever segments lie near makes ripples
  {const mk=(sg,k0,RQ)=>{let z0=1e9,z1=-1e9;for(const s of sg){z0=Math.min(z0,s.a[1],s.b[1]);z1=Math.max(z1,s.a[1],s.b[1])}return{k0,RQ,sg,z0:z0-RQ,z1:z1+RQ}},
     // one stretch as segments: each knows the way the road runs and climbs at both of its ends, so heights and distances flow on from one to the next
     cut=(P,L0,wd,sg,np)=>{const n=P.length,q=i=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l,(b[2]-a[2])/l]};let u=q(0);for(let i=0;i<n-1;i++){const v=q(i+1),L=Math.hypot(P[i+1][0]-P[i][0],P[i+1][1]-P[i][1]);if(L>1e-6)sg.push({a:P[i],b:P[i+1],L,s:L0,u,v,wa:wd(i),wb:wd(i+1),np});L0+=L;u=v}},
     RD=[...new Set(W.edges.map(e=>e.rid))].map(r=>W.edges.filter(e=>e.rid===r)).map(es=>{const k0=es[0].asph,sg=[],hw=halfW(k0);for(const e of es)cut(e.pts,e.s0,()=>hw,sg,painted(e));return mk(sg,k0,k0===2?58:es[0].tg?34:40)});
   for(const A of landings){const sg=[];cut(A.map(q=>[q.x,q.z,q.h]),0,i=>A[i].w,sg,true);RD.push(mk(sg,1,A.ramp?14:40))}
   const BH=256,S=N*BH,best=new Float32Array(S),st=new Int32Array(S),g0=new Float32Array(S),d0=new Float32Array(S),s0=new Float32Array(S),t0=new Float32Array(S),h0=new Float32Array(S),sw=new Float32Array(S),swh=new Float32Array(S),nw=new Float32Array(S),nh=new Float32Array(S),gp=new Float32Array(S),tl=new Int32Array(S),sum=new Int32Array(S),wk={best,st,g0,d0,s0,t0,h0,sw,swh,nw,nh,gp,tl,sum,ns:0};W.roadD.fill(40);
   for(let B=0;B<N;B+=BH){const za=B*CELL-HALF,zb=(B+BH-1)*CELL-HALF,O=B*N;wk.ns=0;best.fill(1e9);st.fill(-1);g0.fill(1e9);sw.fill(0);swh.fill(0);nw.fill(0);nh.fill(0);gp.fill(1e9);
    RD.forEach((rd,rid)=>{if(rd.z0>zb||rd.z1<za)return;const{k0,RQ}=rd;let nt=0;for(const s of rd.sg){const a=s.a,b=s.b;if(Math.min(a[1],b[1])-RQ>zb||Math.max(a[1],b[1])+RQ<za)continue;nt=carveSeg(a[0],a[1],a[2],b[0],b[1],b[2],s.L,s.s,s.u,s.v,s.wa,s.wb,s.np,RQ,B,BH,rid,wk,nt);}
     carveJoin(k0,RQ,O,wk,nt)});
    // the middle of a junction is one plane, whoever crosses it
    for(const n of W.nodes){if(!n.r)continue;const r1=n.r+9;if(n.z-r1>zb||n.z+r1<za)continue;for(let j=Math.max(B,Math.ceil((n.z-r1+HALF)/CELL));j<=Math.min(B+BH-1,Math.floor((n.z+r1+HALF)/CELL));j++)for(let i=Math.ceil((n.x-r1+HALF)/CELL);i<=Math.floor((n.x+r1+HALF)/CELL);i++){const k=(j-B)*N+i;if(!nw[k])continue;const x=i*CELL-HALF-n.x,z=j*CELL-HALF-n.z,d=Math.hypot(x,z);if(d<r1){nh[k]=lerp(n.h+n.g[0]*x+n.g[1]*z,nh[k]/nw[k],sstep(n.r,r1,d));nw[k]=1}}}
    for(let q=0;q<wk.ns;q++){const k=sum[q],kk=O+k,hw=halfW(W.roadA[kk]);W.roadD[kk]=Math.min(40,Math.max(0,gp[k]+hw));const r=lerp(nh[k]/nw[k],swh[k]/sw[k],sstep(1.5,9,gp[k])),df=Math.abs(r-H[kk]);H[kk]=lerp(r,H[kk],sstep(KEEP[0],Math.min(best[k]-hw-1,7+df*2.3),gp[k]))}
    await step(.36+.2*B/N,'Cutting roads')}}
  // --- speedway surface: banked oval, figure eight through the infield, lane in from the car park
  const RS=rng(SEED+77);{const{sl,rad,hw,lot}=T0,E8=[];for(let i=0;i<160;i++){const a=i/160*6.28319;E8.push([Math.cos(a)*(sl+rad-5),Math.sin(2*a)*26])}T0.e8=E8;const seg=(u,v,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((u-a[0])*dx+(v-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(u-a[0]-dx*t,v-a[1]-dz*t)};
    const ext=175;const cx=T0.to(0,42);for(let j=0;j<N;j++){const z=j*CELL-HALF;if(Math.abs(z-cx[1])>ext+20)continue;for(let i=0;i<N;i++){const x=i*CELL-HALF;if(Math.abs(x-cx[0])>ext+20)continue;const o=T0.out(x,z);if(o>24)continue;const k=ix(i,j),[u,v]=T0.uv(x,z);
      const q=clamp(u,-sl,sl),e=Math.hypot(u-q,v)-rad,tf=sstep(0,30,Math.abs(u)-sl+18);let h=T0.h;const top=1.9*tf;h+=e<-hw?0:e<hw?top*(e+hw)/(2*hw):top*(1-sstep(hw,hw+8,e));
      const rn=W.roadD[k]-halfW(W.roadA[k]);if(v<T0.gate[1]-2||rn>6)H[k]=lerp(h,H[k],sstep(8,24,o));
      let b=1.3+Math.max(0,Math.abs(e)-(hw-1.5)),kd=0;if(Math.abs(u)<sl+rad&&Math.abs(v)<34){let m=1e9;for(let a=0;a<160;a+=1){const d=seg(u,v,E8[a],E8[(a+1)%160]);if(d<m)m=d}b=Math.min(b,1.3+Math.max(0,m-3.6))}
      b=Math.min(b,1.3+Math.max(0,seg(u,v,[80,98],[70,50])-3.4));let gap=b-HW_DIRT;const dx=Math.max(lot[0]-u,u-lot[1]),dv=Math.max(lot[2]-v,v-lot[3]),sd=dx>0&&dv>0?Math.hypot(dx,dv):Math.max(dx,dv);if(sd<gap){gap=sd;const hole=n2(x/7,z/7)+n3(x/2.6,z/2.6)*.35>.6;kd=hole?0:1;b=hole?1.6:Math.max(1.9,HW_ASPH+sd)}
      // weeds have taken patches of the old racing surface
      if(!kd&&gap<-1&&n3(x/9,z/9)>.42)b=.1;
      if(gap<rn){W.roadD[k]=b;W.roadA[k]=kd;W.roadS[k]=1536;W.roadT[k]=0}}}}
  placeGround();
  // from here on a road's own heights are those of the ground it lies on
  for(const e of W.edges)for(const p of e.pts)p[2]=heightBase(p[0],p[1]);for(const n of W.nodes)if(n.e.length)n.h=heightBase(n.x,n.z);
  await step(.58,'Building towns');
  layTowns();placeThings();
  // --- bump detail shared by wheels and shader
  {const a=tileNoise(5,16),b=tileNoise(6,40),c=tileNoise(7,96);W.detail=new Float32Array(DET*DET);for(let j=0;j<DET;j++)for(let i=0;i<DET;i++)W.detail[j*DET+i]=a(i/16,j/16)*.5+b(i/6.4,j/6.4)*.32+c(i/DET*96,j/DET*96)*.18}
  // --- normals and biome
  await step(.62,'Planting forests');
  // forest and dryness change slowly, so they are worked out every 9 m and blended in between
  {const Q=4,m=N/Q+1,F=new Float32Array(m*m),D=new Float32Array(m*m),vd=(x,z)=>{let b=1e9;for(const v of V){if(v.city||Math.abs(v.x-x)>170||Math.abs(v.z-z)>170/* further than that makes no difference */)continue;const d=Math.hypot(v.x-x,v.z-z);if(d<b)b=d}return b};
   for(let j=0;j<m;j++){for(let i=0;i<m;i++){const x=i*Q*CELL-HALF,z=j*Q*CELL-HALF,k=j*m+i;let f=sstep(-.06,.12,n1.fbm(x/330+9,z/330,3)+.05)*sstep(70,170,vd(x,z)),d=clamp(n2.fbm(x/210,z/210,3)+.5,0,1);for(const o of W.sites){if(Math.abs(o.x-x)>o.far+61||Math.abs(o.z-z)>o.far+61)continue;const q=o.out(x,z);if(q<60){f*=sstep(14,o===W.city?60:40,q);d=lerp(o===T0?.635:.45,d,sstep(0,40,q))}}F[k]=f;D[k]=d}if(j%256===255)await step(.62+.06*j/m,'Planting forests')}
   for(let j=0;j<N;j++){const J=(j/Q)|0,v=(j%Q)/Q;for(let i=0;i<N;i++){const k=j*N+i,l=H[i?k-1:k],r=H[i<N-1?k+1:k],t=H[j?k-N:k],b=H[j<N-1?k+N:k],q=1/Math.sqrt((l-r)*(l-r)+4*CELL*CELL+(t-b)*(t-b)),ny=2*CELL*q,h=H[k],a=J*m+((i/Q)|0),u=(i%Q)/Q,o=k*4;
     W.norm[o]=((l-r)*q*.5+.5)*255;W.norm[o+1]=((t-b)*q*.5+.5)*255;W.norm[o+3]=((D[a]*(1-u)+D[a+1]*u)*(1-v)+(D[a+m]*(1-u)+D[a+m+1]*u)*v)*255;
     W.norm[o+2]=h>1.5&&ny>.74?((F[a]*(1-u)+F[a+1]*u)*(1-v)+(F[a+m]*(1-u)+F[a+m+1]*u)*v)*(1-sstep(125,165,h))*255:0}
    if(j%512===511)await step(.68+.1*j/N,'Planting forests')}}
  // --- barns with hidden cars at the ends of side tracks
  const freeSpot=(x,z,r)=>W.boxes.every(b=>{const m=r+Math.max(b.hx,b.hz);return Math.abs(b.x-x)>m||Math.abs(b.z-z)>m||Math.hypot(b.x-x,b.z-z)>m});
  const place=(kind,x,z,yaw,hx,hz,h,extra)=>{const c=Math.cos(yaw),s=Math.sin(yaw);let lo=1e9,hi=-1e9;for(const[a,b]of[[1,1],[1,-1],[-1,1],[-1,-1],[0,0]]){const y=heightBase(x+c*a*hx+s*b*hz,z-s*a*hx+c*b*hz);lo=Math.min(lo,y);hi=Math.max(hi,y)}
    const o={kind,x,z,yaw,hx,hz,h,y:lerp(lo,hi,.75),lo,...extra};W.houses.push(o);return o};
  // each barn stands a short track away from a quiet dirt road
  // (found once by looking along the dirt roads, and kept: they are secrets people have already gone out and found)
  const barnAt=[[1571,1423.2,.64350111,'trophy'],[-2771.2585910347398,-1046.0309155292318,.36744847,'kuroha'],[2909.158204169286,-369.2008219835705,1.87171656,'baron'],[-.6084367766420031,-2299.4843677664303,-3.0419240,'valkyrie'],[450.4611585357959,-629.3886081660816,-2.26124278,'vortex'],[-527.0525728683793,1226.3442952686114,-1.77481431,'sylph'],[886.979184719829,3023.1791847198283,.78539816,'hakone'],[3063.7,2197.6,-2.2865,'titan']];
  barnAt.forEach(([bx,bz,yaw,car],i)=>{const best={x:bx,z:bz};
    const y=heightBase(best.x,best.z);for(let j=-9;j<=9;j++)for(let q=-9;q<=9;q++){const I=Math.round((best.x+HALF)/CELL)+q,J=Math.round((best.z+HALF)/CELL)+j,k=ix(I,J),d=Math.hypot(q,j)*CELL;const g=W.roadD[k]-halfW(W.roadA[k]);if(g>KEEP[0])H[k]=lerp(H[k],y,(1-sstep(8,13,d))*sstep(...KEEP,g))}
    {const cc=Math.cos(yaw),ss=Math.sin(yaw);for(let j=-11;j<=11;j++)for(let q=-11;q<=11;q++){const I=Math.round((best.x+HALF)/CELL)+q,J=Math.round((best.z+HALF)/CELL)+j,k=ix(I,J),dx=I*CELL-HALF-best.x,dz=J*CELL-HALF-best.z,lx=Math.abs(cc*dx-ss*dz),lz=ss*dx+cc*dz,e=Math.max(lx-(lz>5?1.6:3.4),-5-lz,lz-15)+2.6;if(e<W.roadD[k]){W.roadD[k]=Math.max(e,1.4);W.roadS[k]=W.roadD[k]*256;W.roadA[k]=0}}}
    const b=place('barn',best.x,best.z,yaw,4.2,5.6,4.6,{});b.y=y;W.barns.push({x:best.x,z:best.z,y,yaw,car,id:i});
    // three walls; the front and its doors are in barns.js
    const c=Math.cos(yaw),s=Math.sin(yaw),wall=(lx,lz,hx,hz)=>W.boxes.push({x:best.x+c*lx+s*lz,z:best.z-s*lx+c*lz,yaw,hx,hz,y0:y-1,y1:y+4.6});wall(4.1,0,.2,5.6);wall(-4.1,0,.2,5.6);wall(0,-5.5,4.2,.2)});
  country();layCountryside();layYard();layScrap();layFarm();layJump();layTree();layBarns();
  // ground already spoken for: no trees, rocks or bushes here
  const occ=new Uint8Array(N*N/8),isOcc=k=>occ[k>>3]>>(k&7)&1;{const mark=(x,z,q)=>{const i0=Math.floor((x-q+HALF)/CELL),i1=Math.ceil((x+q+HALF)/CELL),j0=Math.floor((z-q+HALF)/CELL),j1=Math.ceil((z+q+HALF)/CELL);for(let j=Math.max(0,j0);j<=Math.min(N-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(N-1,i1);i++)if(Math.hypot(i*CELL-HALF-x,j*CELL-HALF-z)<q){const k=ix(i,j);occ[k>>3]|=1<<(k&7)}};for(const b of W.boxes)mark(b.x,b.z,Math.hypot(b.hx,b.hz)+2);for(const b of W.tprops)mark(b.x,b.z,1.8);for(const b of W.decor)mark(b.x,b.z,2.4);for(const b of W.tfences){mark((b.x+b.nx)/2,(b.z+b.nz)/2,1.6)}for(const L of W.lots){for(let u=-L.w/2;u<=L.w/2;u+=2)for(let w=0;w>=-L.d;w-=2)mark(...L.to(u,w),1.6)}for(const[F,a,b,c,d]of W.plots)for(let u=a;u<=b;u+=2)for(let w=c;w<=d;w+=2)mark(...F.to(u,w),1.8);for(const L of W.look)for(let u=-10;u<=10;u+=3)for(let w=-24;w<=0;w+=3)mark(...L.to(u,w),2.4)}
  // --- poles on the main roads
  for(const e of W.edges)if(e.asph&&!e.tg&&!e.st)for(let i=6;i<e.pts.length-6;i+=14){const p=e.pts[i],q=e.pts[i+1],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz),po=halfW(e.asph)+3,x=p[0]+dz/l*po,z=p[1]-dx/l*po;if(roadDist(x,z)<halfW(roadKind(x,z))+2||!freeSpot(x,z,1))continue;W.poles.push({x,z,y:heightBase(x,z),yaw:Math.atan2(dx,dz)})}
  // --- trees. The whole country holds over a million, so each 64 m tile grows its own the first time anything looks at it. The seed is
  // the tile's place on the map: everybody gets the same forest, whichever way they drive in
  // six trees by the highway that would stand in the way of the drone in the opening shot
  {const BARE=[[-3880.7,1542.9],[-3873,1516.9],[-3864.4,1500.9],[-3822.1,1451.5],[-3812.6,1430.9],[-3799.6,1404.5]];const TC=64,tn=SIZE/TC,GR=TC/12,tiles=new Array(tn*tn),none=new Float32Array(0),lot=new Map();
   // a tree planted for one road or garden can land on another road: those are pulled up. Car parks count as road here too, so the roads themselves are measured
   {const near=W.lotTrees.filter(t=>roadDist(t[0],t[1])<4.6),out=new Set;for(const e of W.edges){if(e.up)continue;const w=halfW(e.asph)+.6;for(const q of e.pts)for(const t of near)if(Math.abs(q[0]-t[0])<w&&Math.abs(q[1]-t[1])<w&&Math.hypot(q[0]-t[0],q[1]-t[1])<w)out.add(t)}W.pulled=out.size;W.lotTrees=W.lotTrees.filter(t=>!out.has(t))}
   for(const t of W.lotTrees){const k=Math.floor((t[1]+HALF)/TC)*tn+Math.floor((t[0]+HALF)/TC);(lot.get(k)||lot.set(k,[]).get(k)).push(t)}
   const barnNear=(x,z)=>W.barns.some(q=>Math.hypot(q.x-x,q.z-z)<13),grow=k=>{const tx=k%tn,tz=(k-tx)/tn,R=rng(SEED+31+k*7919),a=[],X0=tx*TC-HALF,Z0=tz*TC-HALF,bn=W.barns.some(q=>Math.hypot(q.x-X0-32,q.z-Z0-32)<64),put=(x,y,z,s,r,t,c)=>{if(nearDeck(x,z,3.2)||t<3&&tame(x,z,c)||t<3&&BARE.some(q=>Math.abs(q[0]-x)<.6&&Math.abs(q[1]-z)<.6))return;a.push(x,y,z,s,r,t,c)};
     if(tx>0&&tz>0&&tx<tn-1&&tz<tn-1){for(let j=0;j<12;j++)for(let i=0;i<12;i++){const x=X0+(i+.1+R()*.8)*GR,z=Z0+(j+.1+R()*.8)*GR,p=R(),b=R(),q=ix(Math.round((x+HALF)/CELL),Math.round((z+HALF)/CELL)),f=woodAt(q)/255;
        if(p>f*.8+.012||W.roadD[q]<halfW(W.roadA[q])+2.4||inSite(x,z,3))continue;const h=H[q];if(h<1.2||h>172||steepAt(q)||isOcc(q)||bn&&barnNear(x,z))continue;
        const con=n3(x/190,z/190)+(h-55)/90,t=con+(b-.5)*.5>0?0:(b*7%1<.3?2:1);put(x,heightBase(x,z)-.15,z,(.72+b*.6)*(t===0?1.05:1),R()*6.28,t,R())}
      // undergrowth: thick along the forest edge and the roads, thin inside
      for(let n=0;n<65;n++){const x=X0+R()*TC,z=Z0+R()*TC,p=R(),q=ix(Math.round((x+HALF)/CELL),Math.round((z+HALF)/CELL)),f=woodAt(q)/255,g=W.roadD[q]-halfW(W.roadA[q]);if(isOcc(q)||g<1.7||H[q]<1.6||H[q]>150||inSite(x,z,4))continue;const edge=f>.08&&f<.6?.5:f>=.6?.13:.012,rd=g<10&&f>.05?.55:0;if(p>Math.max(edge,rd)*.55)continue;put(x,heightBase(x,z)-.08,z,.45+R()*.75,R()*6.28,3,R())}}
     for(const[x,z,s,t]of lot.get(k)||[])put(x,heightBase(x,z)-.1,z,s,R()*6.28,t,R());
     const n=a.length/7,o={n};['x','y','z','s','r','t','c'].forEach((f,q)=>{const A=o[f]=n?new Float32Array(n):none;for(let i=0;i<n;i++)A[i]=a[i*7+q]});return o};
   W.trees={TC,tn,tile:k=>tiles[k]||(tiles[k]=grow(k)),grown:k=>!!tiles[k]}}
  // --- boulders
  for(let q=0;q<46000;q++){const x=(R()*2-1)*HALF*.95,z=(R()*2-1)*HALF*.95,h=heightBase(x,z),d=roadDist(x,z),k=ix(Math.round((x+HALF)/CELL),Math.round((z+HALF)/CELL)),sl=Math.hypot(W.norm[k*4]-127,W.norm[k*4+1]-127)/127;
    if(isOcc(k)||nearDeck(x,z,3.5)||inSite(x,z,3)||d<halfW(W.roadA[k])+2.2||h<-1.5||R()>.12+sl*1.6+(h<3?.5:0))continue;const s=.35+R()**3*2.2;if(d<halfW(W.roadA[k])+2.2+s)continue;W.rocks.push({x,z,y:h-.2*s,s,r:R()*6.28,c:R()})}
  {const T=W.trees,key=o=>Math.floor((o.z+HALF)/T.TC)*T.tn+Math.floor((o.x+HALF)/T.TC);W.rockAt=new Map;W.rocks.forEach(o=>{const k=key(o);(W.rockAt.get(k)||W.rockAt.set(k,[]).get(k)).push(o)})}
  // --- reflector posts on the outside of corners
  for(const e of W.edges)for(let i=5;i<e.pts.length-5;i+=e.asph?10:5){const a=e.pts[i-3],b=e.pts[i],c=e.pts[i+3],k=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);if(!e.asph&&Math.abs(k)<14)continue;const dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz),o=(halfW(e.asph)+1)*Math.sign(k||1),x=b[0]+dz/l*o,z=b[1]-dx/l*o;if(e.asph===2||e.tg||e.st||roadDist(x,z)<halfW(roadKind(x,z))+.4)continue;W.posts.push({x,z,y:heightBase(x,z)})}
  // --- highway rails: unbroken on the outside, and inside wherever the ground falls away
  for(const e of W.edges)if(e.asph&&!e.st)for(const sd of[1,-1]){const P=e.pts;for(let i=0;i<P.length-1;i+=3){const a=P[i],b=P[Math.min(i+3,P.length-1)],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<1)continue;const nx=dz/l*sd,nz=-dx/l*sd,out=e.asph===2&&a[0]*nx+a[1]*nz>0,o=halfW(e.asph)+.9;if(!out){const g=Math.min(...(e.asph===2?[20]:[9,13]).map(q=>heightBase(a[0]+nx*q,a[1]+nz*q)));if(a[2]-g<(e.asph===2?2.6:e.tg?1.3:2))continue}
      const n0=P[Math.max(0,i-3)],n1=P[Math.min(P.length-1,i+6)],s0=Math.hypot(b[0]-n0[0],b[1]-n0[1])||1,s1=Math.hypot(n1[0]-a[0],n1[1]-a[1])||1,x0=a[0]+(b[1]-n0[1])/s0*o*sd,z0=a[1]-(b[0]-n0[0])/s0*o*sd,x1=b[0]+(n1[1]-a[1])/s1*o*sd,z1=b[1]-(n1[0]-a[0])/s1*o*sd;
      if([[x0,z0],[(x0+x1)/2,(z0+z1)/2],[x1,z1]].some(q=>roadDist(q[0],q[1])<halfW(Math.round(roadKind(q[0],q[1])))+.35))continue;W.rails.push({x:x0,z:z0,y:heightBase(x0,z0),nx:x1,nz:z1,ny:heightBase(x1,z1)})}}
  // --- mountain passes: stone walls where the road is cut into the hill, arrow boards and mirrors on the tight corners
  for(const e of W.edges)if(e.asph===1&&!e.st){const P=e.pts,hw=HW_ASPH;
    if(e.tg)for(const sd of[1,-1]){let run=null;for(let i=2;i<P.length-2;i+=2){const p=P[i],a=P[i-2],b=P[i+2],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l*sd,nz=-(b[0]-a[0])/l*sd,o=hw+1.25,x=p[0]+nx*o,z=p[1]+nz*o,up=heightBase(p[0]+nx*(hw+6.5),p[1]+nz*(hw+6.5))-p[2],ok=up>1.9&&roadDist(x,z)>hw+.7,q={x,z,y:p[2],t:clamp(up*.55,.7,2.3)};if(ok&&run){const d=Math.hypot(x-run.x,z-run.z);if(d>1&&d<14)W.walls.push({x:run.x,z:run.z,y:run.y,t:run.t,nx:x,nz:z,ny:q.y,nt:q.t,ox:nx,oz:nz})}run=ok?q:null}}
    for(let i=6,next=0;i<P.length-6;i++){const a=P[i-4],p=P[i],b=P[i+4],u=Math.atan2(p[0]-a[0],p[1]-a[1]),v=Math.atan2(b[0]-p[0],b[1]-p[1]);let k=v-u;if(k>Math.PI)k-=2*Math.PI;if(k<-Math.PI)k+=2*Math.PI;const rad=12/Math.max(Math.abs(k),1e-4);if(rad>(e.tg?30:34)||i<next)continue;next=i+3;const l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,sg=k>0?-1:1,nx=(b[1]-a[1])/l*sg,nz=-(b[0]-a[0])/l*sg,o=hw+(rad<18?2.2:1.8),x=p[0]+nx*o,z=p[1]+nz*o;if(roadDist(x,z)<hw+1.2)continue;W.chev.push({x,z,y:Math.max(heightBase(x,z),p[2]-.6),yaw:Math.atan2(-nx,-nz),d:k>0?-1:1});
      if(rad<17&&e.tg&&!W.mirrors.some(m=>Math.hypot(m.x-x,m.z-z)<45)){const X=p[0]+nx*(hw+3),Z=p[1]+nz*(hw+3);W.mirrors.push({x:X,z:Z,y:Math.max(heightBase(X,Z),p[2]-.6),yaw:Math.atan2(-nx,-nz)})}}}
  layGuardRails();
  // --- exit signs, 80 m before each junction in both directions
  {const ex=W.nodes.filter(n=>n.ring&&n.e.some(i=>W.edges[i].asph!==2)).sort((a,b)=>Math.atan2(a.x,-a.z)-Math.atan2(b.x,-b.z));ex.forEach((n,i)=>{n.exit=i+1;const v=V.filter(v=>Math.hypot(v.x-n.x,v.z-n.z)<Math.hypot(v.x,v.z)+4000).reduce((a,b)=>dist(a,n)<dist(b,n)?a:b);n.to=v.name;for(const id of n.e){const e=W.edges[id];if(e.asph!==2||e.len<150)continue;const P=e.a===W.nodes.indexOf(n)?e.pts:e.pts.slice().reverse(),p=P[27],q=P[24],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz);
      // on the driver's right, facing them
      const x=p[0]-dz/l*(HW_RING+3),z=p[1]+dx/l*(HW_RING+3);if(roadDist(x,z)<HW_RING+1)continue;W.signs.push({x,z,y:heightBase(x,z),yaw:Math.atan2(-dx,-dz),n:i+1,to:v.name})}});W.exits=ex}
  // --- speedway buildings, junk and driving lines
  {const t=T0,Y=(x,z)=>heightBase(x,z),box=(u,v,hu,hv,h,o={})=>{const[x,z]=t.to(u,v);W.boxes.push({x,z,yaw:t.yaw+(o.yaw||0),hx:hu,hz:hv,y0:t.h-1,y1:t.h+h,...o.x})};
    t.stands=[{u:-44,v:71,w:14,rows:8},{u:-10,v:71,w:17,rows:10,roof:1},{u:26,v:71,w:14,rows:8}];for(const b of t.stands)box(b.u,b.v+b.rows*.4,b.w,b.rows*.42,b.rows*.42+.8);
    t.wall=[];for(let u=-72;u<58;u+=6.5){if(RS()<.13)continue;t.wall.push([u,59]);box(u+3.1,59,3.1,.2,.95,{x:{rail:0}})}
    t.tower={u:47,v:69};box(47,69,1.9,1.9,7);t.booth={u:t.gate[0]-13,v:t.gate[1]-4};box(t.booth.u,t.booth.v,1.4,1.4,2.7);t.board={u:-10,v:-68};box(-10,-68,9,.25,8);
    t.lights=[[-105,-52],[-105,52],[105,-52],[105,58],[-62,86],[62,87]].map(([u,v])=>{const[x,z]=t.to(u,v);W.poles.push({x,z,y:Y(x,z),yaw:t.yaw,tall:1,lean:(RS()-.5)*.16});return[u,v]});
    // where cars park: a row of bays facing the grandstand
    for(let i=0;i<6;i++){const[x,z]=t.to(-6+i*5.4,121);W.bays.push({x,z,yaw:t.yaw+Math.PI})}
    for(const[key,u,v,a]of[['halvard',-52,103,.35],['pip',-30,140,2.1],['bastion',58,141,-.5],['merle',-28,-6,.9],['halvard',86,-66,1.3]]){const[x,z]=t.to(u,v);W.wrecks.push({key,x,z,y:Y(x,z),yaw:t.yaw+a});box(u,v,.85,1.95,1.2,{yaw:a})}
    yardWreck();
    const free=(u,v)=>!W.wrecks.some(w=>{const p=t.uv(w.x,w.z);return Math.hypot(p[0]-u,p[1]-v)<3.4})&&!W.bays.some(b=>{const p=t.uv(b.x,b.z);return Math.hypot(p[0]-u,p[1]-v)<5})&&!(u>62&&v>56&&v<98)&&!(Math.abs(u-t.gate[0])<7&&v>130);
    const prop=(kind,u,v,r,h,m)=>{if(!free(u,v))return;const[x,z]=t.to(u,v);W.props.push({kind,x,z,y:Y(x,z),r,h,m,yaw:RS()*6.28,c:RS(),tip:RS()<.4})};
    const heap=(u,v,n,sp)=>{for(let i=0;i<n;i++){const k=RS(),a=u+(RS()-.5)*sp,b=v+(RS()-.5)*sp;k<.3?prop('drum',a,b,.32,.9,.45):k<.55?prop('tyre',a,b,.36,.25,.15):k<.75?prop('crate',a,b,.4,.6,.25):k<.92?prop('bag',a,b,.34,.4,.08):prop('cone',a,b,.2,.6,.05)}};
    heap(-62,110,9,9);heap(38,102,7,8);heap(-14,146,6,9);heap(84,128,8,9);heap(-60,82,10,10);heap(14,84,8,10);heap(8,14,5,9);heap(-46,-22,6,10);heap(52,19,6,9);heap(-120,-68,7,10);heap(118,64,6,8);
    for(const sg of[1,-1])for(let a=-1.1;a<=1.1;a+=.13){const u=sg*(t.sl+Math.cos(a)*(t.rad+t.hw+3.6)),v=Math.sin(a)*(t.rad+t.hw+3.6);if(RS()<.24||u>60&&v>38)continue;for(let q=0;q<(RS()<.5?2:1);q++)prop('stack',u+(RS()-.5)*.8,v+(RS()-.5)*.8,.38,.25*(2+Math.floor(RS()*3)),.55)}
    for(let i=0;i<26;i++)prop('cone',-60+RS()*140,98+RS()*50,.2,.6,.05);
    t.litter=[];for(let i=0;i<520;i++){const k=RS(),u=k<.6?-68+RS()*155:-70+RS()*140,v=k<.6?96+RS()*54:k<.85?64+RS()*26:-30+RS()*60,[x,z]=t.to(u,v);t.litter.push([x,Y(x,z),z,RS()*6.28,RS(),RS()])}
    // sagging perimeter fence
    const P=[[-150,-75],[150,-75],[150,158],[26,158]],Q=[[-150,-75],[-150,158],[-10,158]];for(const L of[P,Q])for(let i=0;i<L.length-1;i++){const[a,b]=[L[i],L[i+1]],n=Math.floor(Math.hypot(b[0]-a[0],b[1]-a[1])/3);for(let q=0;q<n;q++){if(RS()<.2)continue;const p=t.to(lerp(a[0],b[0],q/n),lerp(a[1],b[1],q/n)),w=t.to(lerp(a[0],b[0],(q+1)/n),lerp(a[1],b[1],(q+1)/n));if(Math.min(roadDist(...p),roadDist(...w))<halfW(1)+1)continue;W.fences.push({x:p[0],z:p[1],y:Y(...p),nx:w[0],nz:w[1],ny:Y(...w)})}}
    // the racing lines join the road graph, so stages and AI drivers can use them
    const line=(pts,a,b)=>{const L=[];let len=0;for(let i=0;i<pts.length-1;i++){const p=pts[i],q=pts[i+1],d=Math.hypot(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.round(d/3));for(let k=0;k<n;k++){const w=t.to(lerp(p[0],q[0],k/n),lerp(p[1],q[1],k/n));L.push([w[0],w[1],Y(...w)])}len+=d}const e=t.to(...pts.at(-1));L.push([e[0],e[1],Y(...e)]);const id=W.edges.length;W.edges.push({a,b,asph:0,pts:L,len,site:1});W.nodes[a].e.push(id);W.nodes[b].e.push(id)},node=(u,v)=>{const p=t.to(u,v);W.nodes.push({x:p[0],z:p[1],h:Y(...p),e:[]});return W.nodes.length-1};
    const ov=a=>{const L=4*t.sl+2*Math.PI*t.rad;let d=((a%1)+1)%1*L;if(d<2*t.sl)return[t.sl-d,t.rad];d-=2*t.sl;const w=Math.PI*t.rad;if(d<w){const q=d/t.rad;return[-t.sl-Math.sin(q)*t.rad,Math.cos(q)*t.rad]}d-=w;if(d<2*t.sl)return[-t.sl+d,-t.rad];d-=2*t.sl;const q=d/t.rad;return[t.sl+Math.sin(q)*t.rad,-Math.cos(q)*t.rad]};
    const LL=4*t.sl+2*Math.PI*t.rad,f=[.012,(2*t.sl+Math.PI*t.rad/2)/LL,(4*t.sl+1.5*Math.PI*t.rad)/LL],nd=f.map(a=>node(...ov(a))),arc=(a,b)=>{const o=[];for(let i=0;i<=40;i++)o.push(ov(lerp(a,b,i/40)));return o};
    line(arc(f[0],f[1]),nd[0],nd[1]);line(arc(f[1],f[2]),nd[1],nd[2]);line(arc(f[2],1+f[0]),nd[2],nd[0]);
    const C8=node(0,0),e8=(a,b)=>{const o=[];for(let i=0;i<=24;i++){const q=lerp(a,b,i/24);o.push([Math.cos(q)*(t.sl+t.rad),Math.sin(2*q)*26])}return o},P2=Math.PI/2;line(e8(0,P2),nd[2],C8);line(e8(P2,2*P2),C8,nd[1]);line(e8(2*P2,3*P2),nd[1],C8);line(e8(3*P2,4*P2),C8,nd[2]);
    const g=W.nodes.findIndex(n=>n.gate);if(g>=0)line([[...t.gate],[t.gate[0]+2,134],[44,128],[76,112],[79,96],ov(f[0])],g,nd[0]);
    placeLines();
    {const L=W.edges.filter(e=>e.site).flatMap(e=>e.pts);W.props=W.props.filter(o=>!L.some(p=>Math.hypot(p[0]-o.x,p[1]-o.z)<o.r+2.1))}
    t.cps=[.06,.32,.56,.82].map(a=>t.to(...ov(a)));t.name='Ostermoor Speedway'}
  for(const e of W.upper){const id=W.edges.length;W.edges.push(e);W.nodes[e.a].e.push(id);W.nodes[e.b].e.push(id)}RG=null;
  W.km=Math.round(W.edges.reduce((a,e)=>a+e.len,0)/1000);
  // --- collision hash
  await step(.93,'Placing obstacles');
  buildHash();
  W.spawn={...W.bays[0]};
  await step(.95,'Mixing paint');
}
// 12 m hash of round (trees, rocks, poles) and box obstacles
const HC=12,HN=Math.ceil(SIZE/HC);let hash,wake=()=>{};
const hk=(x,z)=>clamp(Math.floor((z+HALF)/HC),0,HN-1)*HN+clamp(Math.floor((x+HALF)/HC),0,HN-1);
function buildHash(){hash=new Map();const add=(x,z,o)=>{const k=hk(x,z);let a=hash.get(k);if(!a)hash.set(k,a=[]);a.push(o)};
  // brk is the closing speed that snaps an obstacle, loss is the speed it costs a 1.1 t car
  const T=W.trees,done=new Uint8Array(T.tn*T.tn);wake=(x,z)=>{const g=v=>clamp(Math.floor((v+HALF)/T.TC),0,T.tn-1);for(let b=g(z-HC);b<=g(z+HC);b++)for(let a=g(x-HC);a<=g(x+HC);a++){const q=b*T.tn+a;if(done[q])continue;done[q]=1;const t=T.tile(q);
    for(let i=0;i<t.n;i++){if(t.t[i]===3)continue;const r=(t.t[i]===2?.14:.24)*t.s[i],o={x:t.x[i],z:t.z[i],r,y0:t.y[i]-1,y1:t.y[i]+6,tree:1,kind:'tree',k:q*4096+i};if(t.t[i]===2){o.brk=8;o.loss=1+r*9}else if(r<.22){o.brk=14;o.loss=4}add(o.x,o.z,o)}}};
  W.props.forEach((o,k)=>add(o.x,o.z,{x:o.x,z:o.z,r:o.r,y0:o.y-1,y1:o.y+o.h,brk:.9,loss:o.m,kind:'prop',k}));
  for(const o of W.rocks)if(o.s>.55)add(o.x,o.z,{x:o.x,z:o.z,r:o.s*.72,y0:o.y-1,y1:o.y+o.s*.75,rock:1});
  W.poles.forEach((o,k)=>o.tall?add(o.x,o.z,{x:o.x,z:o.z,r:.3,y0:o.y-1,y1:o.y+14}):add(o.x,o.z,{x:o.x,z:o.z,r:.14,y0:o.y-1,y1:o.y+7,brk:13,loss:3.2,kind:'pole',k}));
  W.posts.forEach((o,k)=>add(o.x,o.z,{x:o.x,z:o.z,r:.07,y0:o.y-1,y1:o.y+.85,brk:1.5,loss:.12,kind:'post',k}));
  W.tprops.forEach((o,k)=>add(o.x,o.z,{x:o.x,z:o.z,r:o.r,y0:o.y-1,y1:o.y+o.h,brk:.9,loss:o.m,kind:'tprop',k,t:o.k}));
  // things on the city pavements: knocked flying, like the bins in the villages
  (W.sprops||[]).forEach((o,k)=>add(o.x,o.z,{x:o.x,z:o.z,r:o.r,y0:o.y-1,y1:o.y+o.h,brk:o.brk,loss:o.m,kind:'sprop',k,t:o.k}));
  const TF={picket:[2.4,.35,1.05],plank:[3.2,.6,1.7],rail:[3,.5,1.15],hedge:[2,1.1,1.35],wall:[0,0,.8],wire:[2,.25,1.1]},tf=W.tfences.map((f,k)=>{const[b,l,h]=TF[f.s],o={x:(f.x+f.nx)/2,z:(f.z+f.nz)/2,yaw:Math.atan2(f.nx-f.x,f.nz-f.z),hx:f.s==='hedge'?.3:f.s==='wall'?.16:.06,hz:Math.hypot(f.nx-f.x,f.nz-f.z)/2,y0:Math.min(f.y,f.ny)-1,y1:Math.max(f.y,f.ny)+h,kind:'tfence',k,t:f.s};if(b){o.brk=b;o.loss=l}else o.rail=1;return o});
  const fb=W.fences.map((f,k)=>({x:(f.x+f.nx)/2,z:(f.z+f.nz)/2,yaw:Math.atan2(f.nx-f.x,f.nz-f.z),hx:.07,hz:Math.hypot(f.nx-f.x,f.nz-f.z)/2,y0:Math.min(f.y,f.ny)-1,y1:Math.max(f.y,f.ny)+1.1,brk:3,loss:.5,kind:'fence',k}));
  W.signs.forEach(o=>{for(const s of[1,-1]){const x=o.x+Math.cos(o.yaw)*1.15*s,z=o.z-Math.sin(o.yaw)*1.15*s;add(x,z,{x,z,r:.09,y0:o.y-1,y1:o.y+3})}});
  const rb=[...W.rails,...W.walls.map(w=>({x:w.x+w.ox*.25,z:w.z+w.oz*.25,nx:w.nx+w.ox*.25,nz:w.nz+w.oz*.25,y:w.y,ny:w.ny,wall:1}))].map(f=>({x:(f.x+f.nx)/2,z:(f.z+f.nz)/2,yaw:Math.atan2(f.nx-f.x,f.nz-f.z),hx:.09,hz:Math.hypot(f.nx-f.x,f.nz-f.z)/2+.05,y0:Math.min(f.y,f.ny)-1,y1:Math.max(f.y,f.ny)+.95,rail:1}));
  for(const b of[...W.boxes,...fb,...tf,...rb,...deckRails(heightBase),...cityPiers()]){const r=Math.hypot(b.hx,b.hz),s=new Set();b.box=1;for(let x=b.x-r;x<=b.x+r+HC;x+=HC)for(let z=b.z-r;z<=b.z+r+HC;z+=HC)s.add(hk(Math.min(x,b.x+r),Math.min(z,b.z+r)));for(const k of s){let a=hash.get(k);if(!a)hash.set(k,a=[]);a.push(b)}}}
const _s=new Set();
// how far along a line you get before a building or wall is in the way, 0 to 1
const _cl=[];export function clearTo(ax,ay,az,bx,by,bz,m=.3){let best=1;const dx=bx-ax,dz=bz-az;obstaclesNear((ax+bx)/2,(az+bz)/2,Math.hypot(dx,dz)/2+1,_cl);for(const o of _cl){if(!o.box||o.gone||o.brk)continue;const c=Math.cos(o.yaw),s=Math.sin(o.yaw),px=(ax-o.x)*c-(az-o.z)*s,pz=(ax-o.x)*s+(az-o.z)*c,vx=dx*c-dz*s,vz=dx*s+dz*c;let t0=-1e9,t1=1e9;for(const[p,v,h]of[[px,vx,o.hx+m],[pz,vz,o.hz+m]]){if(Math.abs(v)<1e-6){if(Math.abs(p)>h)t0=1e9;continue}const a=(-h-p)/v,b=(h-p)/v;t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))}if(t0<=0||t0>=best||t0>t1)continue;const y=ay+(by-ay)*t0;if(y>o.y0&&y<o.y1+m)best=t0}return best}
export function obstaclesNear(x,z,r,out){out.length=0;_s.clear();for(let a=x-r;;a+=HC){a=Math.min(a,x+r);for(let b=z-r;;b+=HC){b=Math.min(b,z+r);const k=hk(a,b);if(!_s.has(k)){_s.add(k);wake(a,b);const h=hash?.get(k);if(h)for(const o of h)if(!out.includes(o))out.push(o)}if(b>=z+r)break}if(a>=x+r)break}return out}

// ---------------------------------------------------------------- road queries and routing
let RG=null;const RC=64,RN=Math.ceil(SIZE/RC);
export function nearestRoad(x,z,y){if(!RG){RG=new Map;W.edges.forEach((e,id)=>e.pts.forEach((p,i)=>{const k=Math.floor((p[1]+HALF)/RC)*RN+Math.floor((p[0]+HALF)/RC);(RG.get(k)||RG.set(k,[]).get(k)).push(id,i)}))}
  // from the deck the road up there, from the street the street; and when nobody says how high, the street by preference
  const on=!!deckAt(x,z,y);let b={d:1e9};const X=clamp(Math.floor((x+HALF)/RC),0,RN-1),Z=clamp(Math.floor((z+HALF)/RC),0,RN-1);
  for(let r=0;r<RN;r++){if(b.d<(r-1)*RC)break;for(let j=Z-r;j<=Z+r;j++){if(j<0||j>=RN)continue;const st=Math.abs(j-Z)===r?1:2*r||1;for(let i=X-r;i<=X+r;i+=st){if(i<0||i>=RN)continue;const c=RG.get(j*RN+i);if(c)for(let q=0;q<c.length;q+=2){const E=W.edges[c[q]],p=E.pts[c[q+1]],d=Math.hypot(p[0]-x,p[1]-z)+(E.up?y===undefined?7:Math.abs(p[2]-y)>3.5?60:0:on?60:0);if(d<b.d)b={d,e:c[q],i:c[q+1],x:p[0],z:p[1],h:p[2]}}}}}
  const p=W.edges[b.e].pts,a=p[Math.min(b.i,p.length-2)],c=p[Math.min(b.i+1,p.length-1)];b.yaw=Math.atan2(c[0]-a[0],c[1]-a[1]);return b}
function leg(A,B,avoidDir){ // A,B: {e,i}; returns points from A to B along the graph
  const E=W.edges;let best=null;
  if(A.e===B.e&&A.i!==B.i){const d=Math.sign(B.i-A.i);best={c:Math.abs(B.i-A.i)*3+(avoidDir&&d===-avoidDir?600:0),pts:null,d}}
  const D=W.nodes.map(()=>1e18),P=W.nodes.map(()=>null),h=new Heap();const ea=E[A.e],za=E[B.e].a,zb=E[B.e].b;let gotA=false,gotB=false;const push=(n,c,p)=>{if(c<D[n]){D[n]=c;P[n]=p;h.push(c,n)}};
  push(ea.b,(ea.pts.length-1-A.i)*3+(avoidDir===-1?600:0),{start:1});push(ea.a,A.i*3+(avoidDir===1?600:0),{start:-1});
  while(h.size){const[c,n]=h.pop();if(c>D[n])continue;if(n===za)gotA=true;if(n===zb)gotB=true;if(gotA&&gotB)break;for(const id of W.nodes[n].e){const e=E[id];if(e.a===e.b)continue;push(e.a===n?e.b:e.a,c+e.len+(avoidDir&&P[n].start&&id===A.e?2500:0),{e:id,n})}}
  const eb=E[B.e];let end=null;for(const[n,c]of[[eb.a,B.i*3],[eb.b,(eb.pts.length-1-B.i)*3]])if(D[n]+c<(end?end.c:1e17))end={n,c:D[n]+c};
  const out=[];
  if(best&&(!end||best.c<=end.c)){for(let i=A.i;i!==B.i+best.d;i+=best.d)out.push(ea.pts[i]);return{pts:out,dir:best.d}}
  if(!end)return null;const seq=[];let n=end.n;while(P[n].e!==undefined){seq.push([P[n].e,n]);n=P[n].n}seq.reverse();
  if(P[n].start>0)for(let i=A.i;i<ea.pts.length;i++)out.push(ea.pts[i]);else for(let i=A.i;i>=0;i--)out.push(ea.pts[i]);
  for(const[id,to]of seq){const e=E[id],p=e.b===to?e.pts:e.pts.slice().reverse();for(let i=1;i<p.length;i++)out.push(p[i])}
  let dir;if(eb.a===end.n){for(let i=1;i<=B.i;i++)out.push(eb.pts[i]);dir=1}else{for(let i=eb.pts.length-2;i>=B.i;i--)out.push(eb.pts[i]);dir=-1}
  return{pts:out,dir};
}
export function buildRoute(cps,loop){ // cps: [[x,z],...]
  const S=cps.map(c=>nearestRoad(c[0],c[1],c.length>2?c[2]+.5:undefined));if(loop)S.push(S[0]);let pts=[],idx=[0],dir=0;
  for(let i=0;i<S.length-1;i++){const l=leg(S[i],S[i+1],dir);if(!l||l.pts.length<2)return null;dir=l.dir;if(pts.length)l.pts.shift();for(const p of l.pts)pts.push([p[0],p[1],p[2]]);idx.push(pts.length-1)}
  return finishRoute(pts,idx,loop)}
// the way from a car [x,z,height,yaw] to a place, for finding your way: the road points, how far along each is, and every junction where you leave the straight
export function navRoute(from,to){const A=nearestRoad(from[0],from[1],from[2]),B=nearestRoad(to[0],to[1]);const l=leg(A,B,Math.cos(A.yaw-from[3])<0?-1:1);if(!l||l.pts.length<2)return null;const P=l.pts,s=[0];for(let i=1;i<P.length;i++)s.push(s[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  const key=p=>Math.round(p[0]*4)+','+Math.round(p[1]*4);if(!navRoute.J){const J=navRoute.J=new Map;for(const e of W.edges)for(const p of[e.pts[0],e.pts.at(-1)])J.set(key(p),(J.get(key(p))||0)+1)}
  const look=(i,d)=>{let k=i;while(k>0&&k<P.length-1&&Math.abs(s[k]-s[i])<Math.abs(d))k+=Math.sign(d);return P[k]},turns=[];
  for(let i=3;i<P.length-3;i++){if(!(navRoute.J.get(key(P[i]))>2))continue;const a=look(i,-16),b=look(i,16),u=Math.atan2(P[i][0]-a[0],P[i][1]-a[1]),v=Math.atan2(b[0]-P[i][0],b[1]-P[i][1]);let t=((v-u)*180/Math.PI+540)%360-180;if(Math.abs(t)<28)continue;const w=turns.at(-1);if(w&&s[i]-w.s<14)continue;turns.push({s:s[i],a:t,x:P[i][0],z:P[i][1]})}
  return{pts:P,s,len:s.at(-1),turns}}
// smooth a raw list of road points and work out distances, bends and corner notes
export function finishRoute(pts,idx,loop){
  // soften junction corners
  for(let q=0;q<5;q++){const o=pts.map(p=>p.slice());for(let i=1;i<pts.length-1;i++)for(let m=0;m<o[i].length;m++)pts[i][m]=o[i][m]*.5+(o[i-1][m]+o[i+1][m])*.25}
  const n=pts.length,s=[0],k=new Float32Array(n);for(let i=1;i<n;i++)s.push(s[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  for(let i=3;i<n-3;i++){const a=Math.atan2(pts[i][0]-pts[i-3][0],pts[i][1]-pts[i-3][1]),b=Math.atan2(pts[i+3][0]-pts[i][0],pts[i+3][1]-pts[i][1]);let d=b-a;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;k[i]=d/((s[i+3]-s[i-3])/2)}
  // corner notes
  const notes=[];for(let i=0;i<n;i++){if(Math.abs(k[i])<1/130)continue;const sg=Math.sign(k[i]);let j=i,m=0,ang=0;while(j<n&&k[j]*sg>1/170){m=Math.max(m,Math.abs(k[j]));ang+=Math.abs(k[j])*3;j++}
    if(ang>.22){const r=1/m,g=r<13?0:r<22?1:r<34?2:r<50?3:r<75?4:r<110?5:6;notes.push({s:s[i],e:s[Math.min(j,n-1)],left:sg>0,g,long:ang>1.5&&g>1})}i=j}
  for(let i=notes.length-1;i>0;i--){const a=notes[i-1],b=notes[i];if(a.left===b.left&&b.s-a.e<14){a.e=b.e;a.g=Math.min(a.g,b.g);a.long=true;notes.splice(i,1)}}
  for(let i=notes.length-1;i>=0;i--)if(notes[i].e-notes[i].s<5)notes.splice(i,1);
  const turns=[];for(let i=5;i<n-5;i++){const a=Math.atan2(pts[i][0]-pts[i-5][0],pts[i][1]-pts[i-5][1]),b=Math.atan2(pts[i+5][0]-pts[i][0],pts[i+5][1]-pts[i][1]);let d=Math.abs(b-a);if(d>Math.PI)d=2*Math.PI-d;if(d>2.55&&!(turns.length&&i-turns.at(-1)<12))turns.push(i)}
  // a loop has to cross the start line the same way round every lap
  if(loop&&n>14){const a=Math.atan2(pts[6][0]-pts[0][0],pts[6][1]-pts[0][1]),b=Math.atan2(pts[n-1][0]-pts[n-7][0],pts[n-1][1]-pts[n-7][1]);let d=Math.abs(a-b);if(d>Math.PI)d=2*Math.PI-d;if(d>1.1)turns.push(n-1)}
  return{turns,pts,s,k,cp:idx,len:s[n-1],notes,loop};
}
