// Terrain, road network, villages, forests and collision data. Pure data, no rendering.
import {clamp,lerp,sstep,rng,makeNoise,tileNoise} from './util.js';
import {ROADS} from './roads.js';
import {layTowns,country} from './towns.js';
export const N=2048,CELL=1.5,SIZE=N*CELL,HALF=SIZE/2,WATER=0;
// Road kinds: 0 dirt, 1 tarmac, 2 ring highway. roadA holds the kind and blends between them at junctions.
export const HW_DIRT=2.8,HW_ASPH=3.6,HW_RING=6.8;
export const halfW=k=>k<=1?HW_DIRT+(HW_ASPH-HW_DIRT)*k:HW_ASPH+(HW_RING-HW_ASPH)*Math.min(k-1,1);
const SEED=4127;
export const W={
  H:new Float32Array(N*N),          // final height
  roadD:new Float32Array(N*N).fill(20), roadS:new Float32Array(N*N), roadA:new Float32Array(N*N), roadT:new Float32Array(N*N),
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
export const roadAsph=(x,z)=>Math.min(1,bil(W.roadA,x,z));
export function forestAt(x,z){const i=clamp(Math.round((x+HALF)/CELL),0,N-1),j=clamp(Math.round((z+HALF)/CELL),0,N-1);return W.norm[ix(i,j)*4+2]/255}
export function normalAt(x,z,out){const e=.9;const a=heightBase(x-e,z)-heightBase(x+e,z),b=heightBase(x,z-e)-heightBase(x,z+e),l=1/Math.hypot(a,2*e,b);out.set(a*l,2*e*l,b*l);return out}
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
let tracks=null;export const setTracks=t=>tracks=t;
export function groundHeight(x,z){const d=roadDist(x,z),a=roadKind(x,z);let h=heightBase(x,z)+relief(x,z,d,a);if(tracks)h+=tracks.offset(x,z);return h}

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
  // --- village and point-of-interest sites
  const names=['Ostermoor','Vellin','Karsk','Tarnby','Hollow End','Brannoch'];
  const pick=(n,minD,lo,hi,maxS,avoid,lim)=>{const out=[];for(let t=0;t<9000&&out.length<n;t++){const x=(R()*2-1)*HALF*lim,z=(R()*2-1)*HALF*lim,h=ch(x,z);const md=minD*(1-t/14000);
    if(h<lo||h>hi||cslope(x,z)>maxS+t/30000)continue;if([...out,...avoid].some(o=>Math.hypot(o.x-x,o.z-z)<md))continue;out.push({x,z})}return out};
  W.villages=pick(6,820,7,75,.09,[],.72).map((v,i)=>({...v,name:names[i]}));for(const v of W.villages){const d=Math.hypot(v.x,v.z);if(d>1390){v.x*=1230/d;v.z*=1230/d}} // leave room for the ring road
  for(const v of W.villages){v.h=ch(v.x,v.z);for(let j=0;j<M;j++)for(let i=0;i<M;i++){const x=(i-1)*C-HALF,z=(j-1)*C-HALF,d=Math.hypot(x-v.x,z-v.z);if(d<210){const t=1-sstep(60,210,d);co[j*M+i]=lerp(co[j*M+i],v.h+(co[j*M+i]-v.h)*.22,t)}}}
  // --- the abandoned speedway: find the flattest open ground, then level it. Local axes: u along the straights, v toward the car park
  const T0=W.track={sl:75,rad:48,hw:8,lot:[-70,92,94,152],gate:[8,152]};{let best=null;for(let gz=-840;gz<=840;gz+=40)for(let gx=-840;gx<=840;gx+=40)for(let q=0;q<4;q++){const yaw=q*Math.PI/2,c=Math.cos(yaw),s=Math.sin(yaw);let lo=1e9,hi=-1e9,su=0,n=0;for(let u=-150;u<=150;u+=30)for(let v=-75;v<=165;v+=30){const h=ch(gx+c*u+s*v,gz-s*u+c*v);lo=Math.min(lo,h);hi=Math.max(hi,h);su+=h;n++}
      if(lo<7)continue;const cx=gx+s*45,cz=gz+c*45,vd=Math.min(...W.villages.map(v=>Math.hypot(v.x-cx,v.z-cz)));if(vd<330)continue;const cost=(hi-lo)+Math.hypot(cx,cz)*.012+Math.max(0,vd-520)*.01;if(!best||cost<best.cost)best={cost,x:gx,z:gz,yaw,h:su/n}}
    Object.assign(T0,best);T0.c=Math.cos(T0.yaw);T0.s=Math.sin(T0.yaw);T0.to=(u,v)=>[T0.x+T0.c*u+T0.s*v,T0.z-T0.s*u+T0.c*v];T0.uv=(x,z)=>{const a=x-T0.x,b=z-T0.z;return[T0.c*a-T0.s*b,T0.s*a+T0.c*b]};
    T0.out=(x,z)=>{const[u,v]=T0.uv(x,z);return Math.hypot(Math.max(0,Math.abs(u)-150),Math.max(0,-75-v,v-158))};
    for(let j=0;j<M;j++)for(let i=0;i<M;i++){const d=T0.out((i-1)*C-HALF,(j-1)*C-HALF);if(d<95){const t=1-sstep(6,95,d);co[j*M+i]=lerp(co[j*M+i],T0.h,t)}}}
  const inSite=(x,z,m=14)=>T0.out(x,z)<m,siteC=[{x:T0.to(0,45)[0],z:T0.to(0,45)[1]},{x:T0.to(0,-40)[0],z:T0.to(0,-40)[1]}];
  return{co,ch,cslope,M,C,n1,n2,n3,R,T0,inSite,siteC};
}
// Roads are planned offline (tools/plan.mjs) and stored as delta-coded points: x, z in 10 cm steps, height in 2 cm steps
export function unpackRoads(D){const b=atob(D.pts),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);const a=new Int16Array(u.buffer);let o=0;W.nodes=D.nodes.map(([x,z,h,f])=>({x,z,h,e:[],ring:!!(f&1),gate:!!(f&2),top:!!(f&4)}));W.edges=D.edges.map(([A,B,asph,f,rid,s0,n],id)=>{const pts=[],n0=W.nodes[A];let x=Math.round(n0.x*10),z=Math.round(n0.z*10),h=Math.round(n0.h*50),len=0;for(let i=0;i<n;i++){x+=a[o++];z+=a[o++];h+=a[o++];pts.push([x/10,z/10,h/50]);if(i)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1])}W.nodes[A].e.push(id);W.nodes[B].e.push(id);return{a:A,b:B,asph,pts,len,tg:f&1,st:f&2?1:0,rid,s0}})}

export async function generate(progress){
  const step=async(p,t)=>{progress(p,t);await new Promise(r=>setTimeout(r,0))};
  await step(.03,'Raising the hills');
  const{co,ch,cslope,M,C,n1,n2,n3,R,T0,inSite,siteC}=survey(),V=W.villages,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  await step(.2,'Surveying roads');
  unpackRoads(ROADS);W.villages.forEach((v,i)=>v.yaw=ROADS.vyaw[i]);
  // --- full resolution heights
  await step(.3,'Shaping terrain');
  const cub=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  const H=W.H;
  for(let j=0;j<N;j++){const J=(j>>2)+1,v=(j&3)/4,z=j*CELL-HALF;for(let i=0;i<N;i++){const I=(i>>2)+1,u=(i&3)/4,x=i*CELL-HALF,r=q=>{const k=clamp(q,0,M-1)*M;return cub(co[k+I-1],co[k+I],co[k+I+1],co[k+I+2],u)};
      const h=cub(r(J-1),r(J),r(J+1),r(J+2),v),rough=sstep(40,120,h);H[ix(i,j)]=h+n2(x/36,z/36)*(1.1+rough*2.2)+n3(x/13,z/13)*(.3+rough*.8)}
    if(j%512===511)await step(.3+.2*j/N,'Shaping terrain')}
  // --- carve roads
  await step(.52,'Cutting roads');
  // Every road segment pulls on the ground around it, so the legs of a hairpin blend into each other instead of leaving a cliff.
  // Banks are as wide as the cut or fill is deep. Where two roads meet their edges melt together into a proper corner radius.
  {const best=new Float32Array(N*N).fill(1e9),st=new Int32Array(N*N).fill(-1),g0=new Float32Array(N*N).fill(1e9),d0=new Float32Array(N*N),s0=new Float32Array(N*N),t0=new Float32Array(N*N),sw=new Float32Array(N*N),swh=new Float32Array(N*N),gp=new Float32Array(N*N).fill(1e9),sum=[],RD=[...new Set(W.edges.map(e=>e.rid))].map(r=>W.edges.filter(e=>e.rid===r));W.roadD.fill(40);
   RD.forEach((es,rid)=>{const tl=[],k0=es[0].asph,hw=halfW(k0),RQ=k0===2?58:es[0].tg?34:40;for(const e of es){let s=e.s0;for(let q=0;q<e.pts.length-1;q++){const[ax,az,ah]=e.pts[q],[bx,bz,bh]=e.pts[q+1],dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz,L=Math.sqrt(L2);
      const i0=clamp(Math.floor((Math.min(ax,bx)-RQ+HALF)/CELL),0,N-1),i1=clamp(Math.ceil((Math.max(ax,bx)+RQ+HALF)/CELL),0,N-1),j0=clamp(Math.floor((Math.min(az,bz)-RQ+HALF)/CELL),0,N-1),j1=clamp(Math.ceil((Math.max(az,bz)+RQ+HALF)/CELL),0,N-1);
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=i*CELL-HALF,z=j*CELL-HALF,t=clamp(((x-ax)*dx+(z-az)*dz)/L2,0,1),px=x-ax-dx*t,pz=z-az-dz*t,d2=px*px+pz*pz;if(d2>RQ*RQ)continue;const d=Math.sqrt(d2),k=j*N+i;
        if(!sw[k])sum.push(k);const e1=.35+Math.max(0,d-hw+.6),w=L/(e1*e1*e1*e1);sw[k]+=w;swh[k]+=w*(ah+(bh-ah)*t);
        if(st[k]!==rid){st[k]=rid;d0[k]=1e9;tl.push(k)}if(d<d0[k]){d0[k]=d;s0[k]=dx*pz-dz*px>0?1:-1;t0[k]=s+L*t}}s+=L}}
     for(const k of tl){const g=d0[k]-hw,o=g0[k],K=6.5,q=Math.max(0,K-Math.abs(g-o))/K,m=Math.min(g,o)-(o<1e8?q*q*K*.25:0);if(g<o){W.roadA[k]=k0;W.roadS[k]=d0[k]*s0[k];W.roadT[k]=Math.abs(((t0[k]/12)%1)*2-1);best[k]=RQ}if(Math.max(g,o)<1.4)W.roadT[k]=0;g0[k]=Math.min(g,o);gp[k]=Math.min(gp[k],m)}});
   for(const k of sum){const hw=halfW(W.roadA[k]);W.roadD[k]=Math.min(40,Math.max(0,gp[k]+hw));const r=swh[k]/sw[k],df=Math.abs(r-H[k]),d=g0[k];H[k]=lerp(r,H[k],sstep(1.3,Math.min(best[k]-hw-1,6+df*2.3),gp[k]))}}
  // --- speedway surface: banked oval, figure eight through the infield, lane in from the car park
  const RS=rng(SEED+77);{const{sl,rad,hw,lot}=T0,E8=[];for(let i=0;i<160;i++){const a=i/160*6.28319;E8.push([Math.cos(a)*(sl+rad-5),Math.sin(2*a)*26])}T0.e8=E8;const seg=(u,v,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((u-a[0])*dx+(v-a[1])*dz)/(dx*dx+dz*dz),0,1);return Math.hypot(u-a[0]-dx*t,v-a[1]-dz*t)};
    const ext=175;const cx=T0.to(0,42);for(let j=0;j<N;j++){const z=j*CELL-HALF;if(Math.abs(z-cx[1])>ext+20)continue;for(let i=0;i<N;i++){const x=i*CELL-HALF;if(Math.abs(x-cx[0])>ext+20)continue;const o=T0.out(x,z);if(o>24)continue;const k=ix(i,j),[u,v]=T0.uv(x,z);
      const q=clamp(u,-sl,sl),e=Math.hypot(u-q,v)-rad,tf=sstep(0,30,Math.abs(u)-sl+18);let h=T0.h;const top=1.9*tf;h+=e<-hw?0:e<hw?top*(e+hw)/(2*hw):top*(1-sstep(hw,hw+8,e));
      const rn=W.roadD[k]-halfW(W.roadA[k]);if(v<T0.gate[1]-2||rn>6)H[k]=lerp(h,H[k],sstep(8,24,o));
      let b=1.3+Math.max(0,Math.abs(e)-(hw-1.5)),kd=0;if(Math.abs(u)<sl+rad&&Math.abs(v)<34){let m=1e9;for(let a=0;a<160;a+=1){const d=seg(u,v,E8[a],E8[(a+1)%160]);if(d<m)m=d}b=Math.min(b,1.3+Math.max(0,m-3.6))}
      b=Math.min(b,1.3+Math.max(0,seg(u,v,[80,98],[70,50])-3.4));let gap=b-HW_DIRT;const dx=Math.max(lot[0]-u,u-lot[1]),dv=Math.max(lot[2]-v,v-lot[3]),sd=dx>0&&dv>0?Math.hypot(dx,dv):Math.max(dx,dv);if(sd<gap){gap=sd;const hole=n2(x/7,z/7)+n3(x/2.6,z/2.6)*.35>.6;kd=hole?0:1;b=hole?1.6:Math.max(1.9,HW_ASPH+sd)}
      // weeds have taken patches of the old racing surface
      if(!kd&&gap<-1&&n3(x/9,z/9)>.42)b=.1;
      if(gap<rn){W.roadD[k]=b;W.roadA[k]=kd;W.roadS[k]=6;W.roadT[k]=0}}}}
  await step(.58,'Building villages');
  layTowns();
  // --- bump detail shared by wheels and shader
  {const a=tileNoise(5,16),b=tileNoise(6,40),c=tileNoise(7,96);W.detail=new Float32Array(DET*DET);for(let j=0;j<DET;j++)for(let i=0;i<DET;i++)W.detail[j*DET+i]=a(i/16,j/16)*.5+b(i/6.4,j/6.4)*.32+c(i/DET*96,j/DET*96)*.18}
  // --- normals and biome
  await step(.62,'Planting forests');
  const vd=(x,z)=>{let m=1e9;for(const v of V){const d=Math.hypot(v.x-x,v.z-z);if(d<m)m=d}return m};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=ix(i,j),l=H[ix(Math.max(i-1,0),j)],r=H[ix(Math.min(i+1,N-1),j)],t=H[ix(i,Math.max(j-1,0))],b=H[ix(i,Math.min(j+1,N-1))],q=1/Math.hypot(l-r,2*CELL,t-b);
    const nx=(l-r)*q,nz=(t-b)*q,ny=2*CELL*q,x=i*CELL-HALF,z=j*CELL-HALF,h=H[k];
    let f=0;if(h>1.5&&ny>.74&&(i&1)===0&&(j&1)===0){f=sstep(-.06,.12,n1.fbm(x/330+9,z/330,3)+.05)*(1-sstep(125,165,h));f*=sstep(70,170,vd(x,z))}else if(h>1.5&&ny>.74)f=-1;
    if(f<0)f=W.norm[ix(i&~1,j&~1)*4+2]/255;else f*=1;
    W.norm[k*4]=(nx*.5+.5)*255;W.norm[k*4+1]=(nz*.5+.5)*255;W.norm[k*4+2]=clamp(f,0,1)*255;W.norm[k*4+3]=clamp(n2.fbm(x/210,z/210,3)+.5,0,1)*255;
    if(i===0&&j%512===511)await step(.62+.14*j/N,'Planting forests')}
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*CELL-HALF,z=j*CELL-HALF;if(Math.abs(x-T0.x)>330||Math.abs(z-T0.z)>330)continue;const o=T0.out(x,z);if(o<34){const k=ix(i,j)*4;W.norm[k+2]*=sstep(10,34,o);W.norm[k+3]=lerp(162,W.norm[k+3],sstep(0,34,o))}}
  // --- barns with hidden cars at the ends of side tracks
  const freeSpot=(x,z,r)=>W.boxes.every(b=>Math.hypot(b.x-x,b.z-z)>r+Math.max(b.hx,b.hz));
  const place=(kind,x,z,yaw,hx,hz,h,extra)=>{const c=Math.cos(yaw),s=Math.sin(yaw);let lo=1e9,hi=-1e9;for(const[a,b]of[[1,1],[1,-1],[-1,1],[-1,-1],[0,0]]){const y=heightBase(x+c*a*hx+s*b*hz,z-s*a*hx+c*b*hz);lo=Math.min(lo,y);hi=Math.max(hi,y)}
    const o={kind,x,z,yaw,hx,hz,h,y:lerp(lo,hi,.75),lo,...extra};W.houses.push(o);return o};
  // each barn stands a short track away from a quiet dirt road
  const barnAt=[],seek=(R,N)=>{for(let t=0;t<6000&&barnAt.length<N;t++){const e=W.edges[Math.floor(R()*W.edges.length)];if(e.asph||e.pts.length<50)continue;const i=20+Math.floor(R()*(e.pts.length-40)),p=e.pts[i],q=e.pts[i+1],md=520*(1-t/9000);if(barnAt.some(b=>Math.hypot(b.x-p[0],b.z-p[1])<md)||V.some(v=>Math.hypot(v.x-p[0],v.z-p[1])<300)||T0.out(p[0],p[1])<200)continue;const l=Math.hypot(q[0]-p[0],q[1]-p[1]),sd=R()<.5?1:-1,nx=(q[1]-p[1])/l*sd,nz=-(q[0]-p[0])/l*sd,h=o=>heightBase(p[0]+nx*o,p[1]+nz*o);if(Math.abs(h(18)-p[2])>2.2||Math.abs(h(28)-p[2])>3||h(20)<3||roadDist(p[0]+nx*22,p[1]+nz*22)<16)continue;barnAt.push({x:p[0],z:p[1],h:p[2],nx,nz})}};seek(R,5);seek(rng(90417),7);
  barnAt.forEach((nd,i)=>{let bx=nd.nx,bz=nd.nz,best=null;for(let a=0;a<12;a++)for(const r of[17,22,28]){const t=Math.atan2(bx,bz)+(a%2?1:-1)*Math.ceil(a/2)*.5,x=nd.x+Math.sin(t)*r,z=nd.z+Math.cos(t)*r;if(roadDist(x,z)<12)continue;const c=Math.abs(heightBase(x,z)-nd.h)+a*.4;if(!best||c<best.c)best={x,z,t,c}}
    if(!best)return;const yaw=Math.atan2(nd.x-best.x,nd.z-best.z);
    const y=heightBase(best.x,best.z);for(let j=-9;j<=9;j++)for(let q=-9;q<=9;q++){const I=Math.round((best.x+HALF)/CELL)+q,J=Math.round((best.z+HALF)/CELL)+j,k=ix(I,J),d=Math.hypot(q,j)*CELL;if(W.roadD[k]>4)H[k]=lerp(y,H[k],sstep(8,13,d))}
    {const cc=Math.cos(yaw),ss=Math.sin(yaw);for(let j=-11;j<=11;j++)for(let q=-11;q<=11;q++){const I=Math.round((best.x+HALF)/CELL)+q,J=Math.round((best.z+HALF)/CELL)+j,k=ix(I,J),dx=I*CELL-HALF-best.x,dz=J*CELL-HALF-best.z,lx=Math.abs(cc*dx-ss*dz),lz=ss*dx+cc*dz,e=Math.max(lx-(lz>5?1.6:3.4),-5-lz,lz-15)+2.6;if(e<W.roadD[k]){W.roadD[k]=Math.max(e,1.4);W.roadS[k]=W.roadD[k];W.roadA[k]=0}}}
    const b=place('barn',best.x,best.z,yaw,4.2,5.6,4.6,{});b.y=y;W.barns.push({x:best.x,z:best.z,y,yaw,car:'',id:i});
    // three walls, open front
    const c=Math.cos(yaw),s=Math.sin(yaw),wall=(lx,lz,hx,hz)=>W.boxes.push({x:best.x+c*lx+s*lz,z:best.z-s*lx+c*lz,yaw,hx,hz,y0:y-1,y1:y+4.6});wall(4.1,0,.2,5.6);wall(-4.1,0,.2,5.6);wall(0,-5.5,4.2,.2)});
  // who is in which: the further from the start, the stranger the car, and the one they said was crushed is furthest of all
  W.barns.slice().sort((p,q)=>Math.hypot(p.x-T0.x,p.z-T0.z)-Math.hypot(q.x-T0.x,q.z-T0.z)).forEach((b,i)=>b.car=['tuck','dozy','skarn','hearse','marrow','lumen','vesper'][i]);
  country();
  // ground already spoken for: no trees, rocks or bushes here
  const occ=new Uint8Array(N*N);{const mark=(x,z,q)=>{const i0=Math.floor((x-q+HALF)/CELL),i1=Math.ceil((x+q+HALF)/CELL),j0=Math.floor((z-q+HALF)/CELL),j1=Math.ceil((z+q+HALF)/CELL);for(let j=Math.max(0,j0);j<=Math.min(N-1,j1);j++)for(let i=Math.max(0,i0);i<=Math.min(N-1,i1);i++)if(Math.hypot(i*CELL-HALF-x,j*CELL-HALF-z)<q)occ[ix(i,j)]=1};for(const b of W.boxes)mark(b.x,b.z,Math.hypot(b.hx,b.hz)+2);for(const b of W.tprops)mark(b.x,b.z,1.8);for(const b of W.decor)mark(b.x,b.z,2.4);for(const b of W.tfences){mark((b.x+b.nx)/2,(b.z+b.nz)/2,1.6)}for(const L of W.lots){for(let u=-L.w/2;u<=L.w/2;u+=2)for(let w=0;w>=-L.d;w-=2)mark(...L.to(u,w),1.6)}for(const L of W.look)for(let u=-10;u<=10;u+=3)for(let w=-24;w<=0;w+=3)mark(...L.to(u,w),2.4)}
  // --- poles on the main roads
  for(const e of W.edges)if(e.asph&&!e.tg&&!e.st)for(let i=6;i<e.pts.length-6;i+=14){const p=e.pts[i],q=e.pts[i+1],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz),po=halfW(e.asph)+3,x=p[0]+dz/l*po,z=p[1]-dx/l*po;if(roadDist(x,z)<halfW(roadKind(x,z))+2||!freeSpot(x,z,1))continue;W.poles.push({x,z,y:heightBase(x,z),yaw:Math.atan2(dx,dz)})}
  // --- trees
  const T={x:[],y:[],z:[],s:[],r:[],t:[],c:[]};const GR=5.2,cells=Math.floor(SIZE/GR);
  for(let j=2;j<cells-2;j++){for(let i=2;i<cells-2;i++){const x=(i+.1+R()*.8)*GR-HALF,z=(j+.1+R()*.8)*GR-HALF,a=R(),b=R(),I=Math.round((x+HALF)/CELL),J=Math.round((z+HALF)/CELL),k=ix(I,J),f=W.norm[k*4+2]/255;
      if(a>f*.8+.012||inSite(x,z,3)||W.roadD[k]<halfW(W.roadA[k])+2.4)continue;const h=H[k];if(h<1.2||h>172)continue;const ny=W.norm[k*4+1],nx=W.norm[k*4];if(Math.hypot(nx-127,ny-127)>78)continue;
      if(occ[k]||W.barns.some(q=>Math.hypot(q.x-x,q.z-z)<13))continue;
      const con=n3(x/190,z/190)+(h-55)/90;let t=con+(b-.5)*.5>0?0:(b*7%1<.3?2:1);
      T.x.push(x);T.y.push(heightBase(x,z)-.15);T.z.push(z);T.s.push((.72+b*.6)*(t===0?1.05:1));T.r.push(R()*6.28);T.t.push(t);T.c.push(R())}
    if(j%150===0)await step(.78+.12*j/cells,'Planting forests')}
  for(const[x,z,sc,t]of W.lotTrees){T.x.push(x);T.y.push(heightBase(x,z)-.1);T.z.push(z);T.s.push(sc);T.r.push(R()*6.28);T.t.push(t);T.c.push(R())}
  // undergrowth: thick along the forest edge and the roads, thin inside
  for(let q=0;q<150000;q++){const x=(R()*2-1)*HALF*.93,z=(R()*2-1)*HALF*.93,I=Math.round((x+HALF)/CELL),J=Math.round((z+HALF)/CELL),k=ix(I,J),f=W.norm[k*4+2]/255,g=W.roadD[k]-halfW(W.roadA[k]);if(occ[k]||g<1.7||H[k]<1.6||H[k]>150||T0.out(x,z)<4)continue;const edge=f>.08&&f<.6?.5:f>=.6?.13:.012,rd=g<10&&f>.05?.55:0;if(R()>Math.max(edge,rd)*.55)continue;T.x.push(x);T.y.push(heightBase(x,z)-.08);T.z.push(z);T.s.push(.45+R()*.75);T.r.push(R()*6.28);T.t.push(3);T.c.push(R())}
  {const TC=64,tn=SIZE/TC,order=T.x.map((_,i)=>i),key=i=>Math.floor((T.z[i]+HALF)/TC)*tn+Math.floor((T.x[i]+HALF)/TC),ks=order.map(key);order.sort((a,b)=>ks[a]-ks[b]);const n=order.length,o={n,TC,tn,start:new Int32Array(tn*tn+1)};for(const k in T)o[k]=Float32Array.from(order,i=>T[k][i]);order.forEach(i=>o.start[ks[i]+1]++);for(let i=0;i<tn*tn;i++)o.start[i+1]+=o.start[i];W.trees=o}
  // --- boulders
  for(let q=0;q<5200;q++){const x=(R()*2-1)*HALF*.95,z=(R()*2-1)*HALF*.95,h=heightBase(x,z),d=roadDist(x,z),k=ix(Math.round((x+HALF)/CELL),Math.round((z+HALF)/CELL)),sl=Math.hypot(W.norm[k*4]-127,W.norm[k*4+1]-127)/127;
    if(occ[k]||inSite(x,z,3)||d<halfW(W.roadA[k])+2.2||h<-1.5||R()>.12+sl*1.6+(h<3?.5:0))continue;const s=.35+R()**3*2.2;if(d<halfW(W.roadA[k])+2.2+s)continue;W.rocks.push({x,z,y:h-.2*s,s,r:R()*6.28,c:R()})}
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
  // --- exit signs, 80 m before each junction in both directions
  {const ex=W.nodes.filter(n=>n.ring&&n.e.some(i=>W.edges[i].asph!==2)).sort((a,b)=>Math.atan2(a.x,-a.z)-Math.atan2(b.x,-b.z));ex.forEach((n,i)=>{n.exit=i+1;const v=V.reduce((a,b)=>dist(a,n)<dist(b,n)?a:b);n.to=v.name;for(const id of n.e){const e=W.edges[id];if(e.asph!==2||e.len<150)continue;const P=e.a===W.nodes.indexOf(n)?e.pts:e.pts.slice().reverse(),p=P[27],q=P[24],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz);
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
    {const L=W.edges.filter(e=>e.site).flatMap(e=>e.pts);W.props=W.props.filter(o=>!L.some(p=>Math.hypot(p[0]-o.x,p[1]-o.z)<o.r+2.1))}
    t.cps=[.06,.32,.56,.82].map(a=>t.to(...ov(a)));const vn0=V.reduce((a,b)=>dist(a,siteC[0])<dist(b,siteC[0])?a:b);t.name=vn0.name+' Speedway'}
  W.km=Math.round(W.edges.reduce((a,e)=>a+e.len,0)/1000);
  // --- collision hash
  await step(.93,'Placing obstacles');
  buildHash();
  W.spawn={...W.bays[0]};
  await step(.95,'Mixing paint');
}
// 12 m hash of round (trees, rocks, poles) and box obstacles
const HC=12,HN=Math.ceil(SIZE/HC);let hash;
const hk=(x,z)=>clamp(Math.floor((z+HALF)/HC),0,HN-1)*HN+clamp(Math.floor((x+HALF)/HC),0,HN-1);
function buildHash(){hash=new Map();const add=(x,z,o)=>{const k=hk(x,z);let a=hash.get(k);if(!a)hash.set(k,a=[]);a.push(o)};
  const T=W.trees; // brk is the closing speed that snaps an obstacle, loss is the speed it costs a 1.1 t car
  for(let i=0;i<T.n;i++){if(T.t[i]===3)continue;const r=(T.t[i]===2?.14:.24)*T.s[i],o={x:T.x[i],z:T.z[i],r,y0:T.y[i]-1,y1:T.y[i]+6,tree:1,kind:'tree',k:i};if(T.t[i]===2){o.brk=8;o.loss=1+r*9}else if(r<.22){o.brk=14;o.loss=4}add(o.x,o.z,o)}
  W.props.forEach((o,k)=>add(o.x,o.z,{x:o.x,z:o.z,r:o.r,y0:o.y-1,y1:o.y+o.h,brk:.9,loss:o.m,kind:'prop',k}));
  for(const o of W.rocks)if(o.s>.55)add(o.x,o.z,{x:o.x,z:o.z,r:o.s*.72,y0:o.y-1,y1:o.y+o.s*.75,rock:1});
  W.poles.forEach((o,k)=>o.tall?add(o.x,o.z,{x:o.x,z:o.z,r:.3,y0:o.y-1,y1:o.y+14}):add(o.x,o.z,{x:o.x,z:o.z,r:.14,y0:o.y-1,y1:o.y+7,brk:13,loss:3.2,kind:'pole',k}));
  W.posts.forEach((o,k)=>add(o.x,o.z,{x:o.x,z:o.z,r:.07,y0:o.y-1,y1:o.y+.85,brk:1.5,loss:.12,kind:'post',k}));
  W.tprops.forEach((o,k)=>add(o.x,o.z,{x:o.x,z:o.z,r:o.r,y0:o.y-1,y1:o.y+o.h,brk:.9,loss:o.m,kind:'tprop',k,t:o.k}));
  const TF={picket:[2.4,.35,1.05],plank:[3.2,.6,1.7],rail:[3,.5,1.15],hedge:[2,1.1,1.35],wall:[0,0,.8]},tf=W.tfences.map((f,k)=>{const[b,l,h]=TF[f.s],o={x:(f.x+f.nx)/2,z:(f.z+f.nz)/2,yaw:Math.atan2(f.nx-f.x,f.nz-f.z),hx:f.s==='hedge'?.3:f.s==='wall'?.16:.06,hz:Math.hypot(f.nx-f.x,f.nz-f.z)/2,y0:Math.min(f.y,f.ny)-1,y1:Math.max(f.y,f.ny)+h,kind:'tfence',k,t:f.s};if(b){o.brk=b;o.loss=l}else o.rail=1;return o});
  const fb=W.fences.map((f,k)=>({x:(f.x+f.nx)/2,z:(f.z+f.nz)/2,yaw:Math.atan2(f.nx-f.x,f.nz-f.z),hx:.07,hz:Math.hypot(f.nx-f.x,f.nz-f.z)/2,y0:Math.min(f.y,f.ny)-1,y1:Math.max(f.y,f.ny)+1.1,brk:3,loss:.5,kind:'fence',k}));
  W.signs.forEach(o=>{for(const s of[1,-1]){const x=o.x+Math.cos(o.yaw)*1.15*s,z=o.z-Math.sin(o.yaw)*1.15*s;add(x,z,{x,z,r:.09,y0:o.y-1,y1:o.y+3})}});
  const rb=[...W.rails,...W.walls.map(w=>({x:w.x+w.ox*.25,z:w.z+w.oz*.25,nx:w.nx+w.ox*.25,nz:w.nz+w.oz*.25,y:w.y,ny:w.ny,wall:1}))].map(f=>({x:(f.x+f.nx)/2,z:(f.z+f.nz)/2,yaw:Math.atan2(f.nx-f.x,f.nz-f.z),hx:.09,hz:Math.hypot(f.nx-f.x,f.nz-f.z)/2+.05,y0:Math.min(f.y,f.ny)-1,y1:Math.max(f.y,f.ny)+.95,rail:1}));
  for(const b of[...W.boxes,...fb,...tf,...rb]){const r=Math.hypot(b.hx,b.hz),s=new Set();b.box=1;for(let x=b.x-r;x<=b.x+r+HC;x+=HC)for(let z=b.z-r;z<=b.z+r+HC;z+=HC)s.add(hk(Math.min(x,b.x+r),Math.min(z,b.z+r)));for(const k of s){let a=hash.get(k);if(!a)hash.set(k,a=[]);a.push(b)}}}
const _s=new Set();
// how far along a line you get before a building or wall is in the way, 0 to 1
const _cl=[];export function clearTo(ax,ay,az,bx,by,bz,m=.3){let best=1;const dx=bx-ax,dz=bz-az;obstaclesNear((ax+bx)/2,(az+bz)/2,Math.hypot(dx,dz)/2+1,_cl);for(const o of _cl){if(!o.box||o.gone||o.brk)continue;const c=Math.cos(o.yaw),s=Math.sin(o.yaw),px=(ax-o.x)*c-(az-o.z)*s,pz=(ax-o.x)*s+(az-o.z)*c,vx=dx*c-dz*s,vz=dx*s+dz*c;let t0=-1e9,t1=1e9;for(const[p,v,h]of[[px,vx,o.hx+m],[pz,vz,o.hz+m]]){if(Math.abs(v)<1e-6){if(Math.abs(p)>h)t0=1e9;continue}const a=(-h-p)/v,b=(h-p)/v;t0=Math.max(t0,Math.min(a,b));t1=Math.min(t1,Math.max(a,b))}if(t0<=0||t0>=best||t0>t1)continue;const y=ay+(by-ay)*t0;if(y>o.y0&&y<o.y1+m)best=t0}return best}
export function obstaclesNear(x,z,r,out){out.length=0;_s.clear();for(let a=x-r;;a+=HC){a=Math.min(a,x+r);for(let b=z-r;;b+=HC){b=Math.min(b,z+r);const k=hk(a,b);if(!_s.has(k)){_s.add(k);const h=hash?.get(k);if(h)for(const o of h)if(!out.includes(o))out.push(o)}if(b>=z+r)break}if(a>=x+r)break}return out}

// ---------------------------------------------------------------- road queries and routing
export function nearestRoad(x,z){let b={d:1e9};for(let i=0;i<W.edges.length;i++){const p=W.edges[i].pts;for(let q=0;q<p.length;q++){const d=Math.hypot(p[q][0]-x,p[q][1]-z);if(d<b.d)b={d,e:i,i:q,x:p[q][0],z:p[q][1]}}}
  const p=W.edges[b.e].pts,a=p[Math.min(b.i,p.length-2)],c=p[Math.min(b.i+1,p.length-1)];b.yaw=Math.atan2(c[0]-a[0],c[1]-a[1]);return b}
function leg(A,B,avoidDir){ // A,B: {e,i}; returns points from A to B along the graph
  const E=W.edges;let best=null;
  if(A.e===B.e&&A.i!==B.i){const d=Math.sign(B.i-A.i);best={c:Math.abs(B.i-A.i)*3+(avoidDir&&d===-avoidDir?600:0),pts:null,d}}
  const D=W.nodes.map(()=>1e18),P=W.nodes.map(()=>null),h=new Heap();const ea=E[A.e],push=(n,c,p)=>{if(c<D[n]){D[n]=c;P[n]=p;h.push(c,n)}};
  push(ea.b,(ea.pts.length-1-A.i)*3+(avoidDir===-1?600:0),{start:1});push(ea.a,A.i*3+(avoidDir===1?600:0),{start:-1});
  while(h.size){const[c,n]=h.pop();if(c>D[n])continue;for(const id of W.nodes[n].e){const e=E[id];if(e.a===e.b)continue;push(e.a===n?e.b:e.a,c+e.len+(avoidDir&&P[n].start&&id===A.e?2500:0),{e:id,n})}}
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
  const S=cps.map(c=>nearestRoad(c[0],c[1]));if(loop)S.push(S[0]);let pts=[],idx=[0],dir=0;
  for(let i=0;i<S.length-1;i++){const l=leg(S[i],S[i+1],dir);if(!l||l.pts.length<2)return null;dir=l.dir;if(pts.length)l.pts.shift();for(const p of l.pts)pts.push([p[0],p[1]]);idx.push(pts.length-1)}
  return finishRoute(pts,idx,loop)}
// smooth a raw list of road points and work out distances, bends and corner notes
export function finishRoute(pts,idx,loop){
  // soften junction corners
  for(let q=0;q<5;q++){const o=pts.map(p=>p.slice());for(let i=1;i<pts.length-1;i++)for(const m of[0,1])pts[i][m]=o[i][m]*.5+(o[i-1][m]+o[i+1][m])*.25}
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
