// Levels the roads before they are cut into the land. The planner stores heights in 2 cm steps and lets every road keep its own slope right up
// to a junction, which is where the lumps came from. Here each road gets one smooth line, and all the arms of a junction share one flat plane.
import {W,halfW} from './world.js';
import {PLAN} from './cityplan.js';
import {clamp,sstep} from './util.js';
const H=Math.hypot;
// twice over, so that hills and crests keep their height and only what is shorter than they are goes
const blur=(h,n)=>{let a=h.slice(),m=a.length;const g=i=>i<0?2*a[0]-a[-i]:i>=m?2*a[m-1]-a[2*m-2-i]:a[i];for(let q=0;q<n;q++){const o=new Float64Array(m);for(let i=0;i<m;i++)o[i]=a[i]*.5+(g(i-1)+g(i+1))*.25;a=o}return a};
export const smooth=(h,n=8)=>{if(h.length<6)return h;const a=blur(h,n),b=blur(a,n);return a.map((v,i)=>i===0||i===h.length-1?h[i]:2*v-b[i])};
// how much a road has to say about the slope of a junction, and how far a junction may lean across the main road
const WT=e=>e.asph===2&&!e.av?9:e.av?4:e.up?4:e.st?2:e.asph?3:1,LEAN=e=>e.asph===2&&!e.av?.012:e.asph===2?.02:e.asph?.035:.05;
export function grade(){const E=W.edges;
  for(const e of E){const P=e.pts;let s=0;e.S=P.map((p,i)=>i?s+=H(p[0]-P[i-1][0],p[1]-P[i-1][1]):0);if(!e.up)smooth(Float64Array.from(P,p=>p[2])).forEach((h,i)=>P[i][2]=h)}
  // an arm, seen from its node: how high, how far and where
  const arms=ni=>W.nodes[ni].e.map(i=>E[i]).flatMap(e=>e.a===e.b?[[e,0],[e,1]]:[[e,e.a===ni?0:1]]).filter(([e])=>e.pts.length>3).map(([e,r])=>{const P=e.pts,n=P.length,L=e.S[n-1],at=k=>r?P[n-1-k]:P[k],sa=k=>r?L-e.S[n-1-k]:e.S[k];let k=1;while(k<n-1&&sa(k)<18)k++;let q=1;while(q<n-1&&sa(q)<9)q++;const o=at(0),p=at(q),d=H(p[0]-o[0],p[1]-o[1])||1;return{e,r,n,L,at,sa,w:WT(e),hw:halfW(e.asph),m:(at(k)[2]-o[2])/sa(k),x:(p[0]-o[0])/d,z:(p[1]-o[1])/d,fix:[]}});
  const all=W.nodes.map((n,ni)=>n.e.length&&n.e.some(i=>!E[i].up)?arms(ni):[]);
  all.forEach((A,ni)=>{if(A.length<2)return;const n=W.nodes[ni];
    // the road that goes straight on, and its slope; then how far the rest may pull the junction sideways
    let a=A[0],b=null,best=-1e9;for(let i=0;i<A.length;i++)for(let j=i+1;j<A.length;j++){const c=A[i].x*A[j].x+A[i].z*A[j].z,v=Math.min(A[i].w,A[j].w)*(-c+.2);if(v>best){best=v;a=A[i];b=A[j]}}
    let ax=a.x-b.x,az=a.z-b.z,l=H(ax,az)||1;ax/=l;az/=l;const ga=(a.m*a.w-b.m*b.w)/(a.w+b.w),px=-az,pz=ax;let u=0,v=0,W0=0;for(const q of A){const c=q.x*px+q.z*pz;u+=q.w*c*(q.m-ga*(q.x*ax+q.z*az));v+=q.w*c*c;W0+=q.w}
    // (two roads that meet end on have nothing to share but their slope)
    let r0=0;if(A.length>2||a.x*b.x+a.z*b.z>.3)for(const q of A)for(const o of A){if(o===q)continue;const c=q.x*o.x+q.z*o.z,s=Math.abs(q.x*o.z-q.z*o.x);if(c>-.94)r0=Math.max(r0,Math.min(22,(o.hw+q.hw*Math.max(0,c)+1.8)/Math.max(s,.2)))}
    const lean=Math.min(LEAN(a.e),LEAN(b.e)),gp=r0?clamp(u/(v+.1*W0),-lean,lean):0;n.g=[ga*ax+gp*px,ga*az+gp*pz];n.r=r0;a.m1=ga;b.m1=-ga});
  // each arm stays in the plane until it is clear of the others, then goes back to its own line gently enough not to be felt
  const off=(n,q,k)=>{const p=q.at(k);return n.h+(n.r?n.g[0]*(p[0]-n.x)+n.g[1]*(p[1]-n.z):q.m1*q.sa(k))-p[2]};
  all.forEach((A,ni)=>{const n=W.nodes[ni];if(n.g)for(const q of A){const r0=Math.max(2,Math.min(n.r,q.L*.4)),far=Math.max(2,W.nodes[q.r?q.e.a:q.e.b].r||0);let i=1;while(i<q.n-2&&q.sa(i)<r0)i++;
    // past the plane the slope comes back within Q metres, and the height that was gained or lost by then over a much longer stretch
    const s0=q.sa(i),o0=off(n,q,i),i1=Math.min(q.n-1,i+2),o1=(off(n,q,i1)-off(n,q,i-1))/(q.sa(i1)-q.sa(i-1)),room=Math.max(6,q.L-s0-Math.min(far,q.L*.4)),Q=Math.min(15,room*.6),D=s=>{const u=Math.min(s-s0,Q);return o0+o1*(u-u*u/(2*Q))},R=Math.min(Math.max(30,Math.abs(D(s0+Q))*110),room);
    for(let k=0;k<q.n;k++){const s=q.sa(k);if(s>s0+R)break;q.fix.push([q.at(k),k<=i?off(n,q,k):D(s)*(1-sstep(s0,s0+R,s))])}}});
  for(const A of all)for(const q of A)for(const[p,d]of q.fix)p[2]+=d;
  // inside the airfield, the drift park and the speedway the ground is level: roads have come to that height by the time they are at the gate
  for(const o of[W.air,W.drift,W.track])for(const e of E)for(const p of e.pts){if(Math.abs(p[0]-o.x)>o.far+45||Math.abs(p[1]-o.z)>o.far+45)continue;const d=o.out(p[0],p[1]);if(d<40)p[2]+=(o.h-p[2])*(1-sstep(1,40,d))}
  for(const n of W.nodes)for(const i of n.e){const e=E[i];n.h=(W.nodes[e.a]===n?e.pts[0]:e.pts[e.pts.length-1])[2]}
  // the overpass has its own line: where it comes down it follows the road that it joins
  const[ox,oz]=PLAN.origin;for(const L of[PLAN.deck.P,PLAN.deck.P.slice().reverse(),...PLAN.ramps.map(r=>r.P)]){let b=null;all.forEach(A=>A.forEach(q=>{if(!q.e.up)return;const p=q.at(0),r=q.at(Math.min(8,q.n-1)),o=L[8],d=H(p[0]-L[0][0]-ox,p[1]-L[0][1]-oz)+H(r[0]-o[0]-ox,r[1]-o[1]-oz);if(!b||d<b.d)b={d,q}}));if(!b||b.d>6)continue;const q=b.q;let s=0,k=0;for(let i=0;i<L.length;i++){if(i)s+=H(L[i][0]-L[i-1][0],L[i][1]-L[i-1][1]);if(s>60)break;while(k<q.n-2&&q.sa(k+1)<s)k++;const t=clamp((s-q.sa(k))/(q.sa(k+1)-q.sa(k)),0,1);const v=q.at(k)[2]*(1-t)+q.at(k+1)[2]*t;L[i][2]=v+(L[i][2]-v)*sstep(48,60,s)}}
  for(const e of E)delete e.S}
