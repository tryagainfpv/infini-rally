// The paint on the city's streets: centre lines, lane lines, stop lines and zebra crossings. Laid as strokes that end where a junction begins.
// Out in the country the terrain shader paints the lines, from textures with a spot every 2.25 m: too coarse for a stop line or a clean break.
import {W,halfW} from './world.js';
import {PLAN} from './cityplan.js';
import {landings,strips} from './deck.js';
import {zone} from './citybuild.js';
import {clamp} from './util.js';
const H=Math.hypot,[OX,OZ]=PLAN.origin,inTown=n=>Math.abs(n.x-OX)<1150&&Math.abs(n.z-OZ)<900;
// is this one of the roads that are painted here? Then the shader leaves it alone
export const painted=e=>e.asph>0&&!e.up&&!e.site&&(e.asph<2||!!e.av)&&e.len<700&&inTown(W.nodes[e.a])&&inTown(W.nodes[e.b]);
export const WHITE=0,YELLOW=1;
// strokes: [x0,z0,x1,z1,half width,colour,what]
export function layLines(){const out=[],stats=W.city.lineOf=new Map,arms=W.city.arms=[];
  // a road as something to walk along: where am I after s metres, and which way is left
  const way=P=>{const n=P.length,S=[0];for(let i=1;i<n;i++)S.push(S[i-1]+H(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const T=P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],l=H(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]});return{L:S[n-1],at(s,o=0){s=clamp(s,0,S[n-1]);let a=0,b=n-1;while(b-a>1){const m=(a+b)>>1;S[m]<=s?a=m:b=m}const t=(s-S[a])/(S[b]-S[a]||1),tx=T[a][0]+(T[b][0]-T[a][0])*t,tz=T[a][1]+(T[b][1]-T[a][1])*t,l=H(tx,tz)||1;return[P[a][0]+(P[b][0]-P[a][0])*t+tz/l*o,P[a][1]+(P[b][1]-P[a][1])*t-tx/l*o]}}};
  const line=(w,s0,s1,o,hw,c,k)=>{const n=Math.max(1,Math.ceil((s1-s0)/2.6));for(let i=0;i<n;i++){const a=w.at(s0+(s1-s0)*i/n,o),b=w.at(s0+(s1-s0)*(i+1)/n,o);out.push([a[0],a[1],b[0],b[1],hw,c,k])}};
  // broken lines begin and end with a dash
  const dashes=(w,s0,s1,o,hw,k,on=5)=>{const L=s1-s0;if(L<2)return 0;const n=Math.max(1,Math.round((L/on+1)/2)),d=Math.min(L,L/(2*n-1));for(let i=0;i<n;i++)line(w,s0+2*i*d,s0+(2*i+1)*d,o,hw,WHITE,k);return n*d};
  const E=W.edges.filter(painted),up=landings.map((A,i)=>({pts:A.map(q=>[q.x,q.z]),land:1,asph:1,hw:A[A.length-1].w-.5,len:H(A[0].x-A[A.length-1].x,A[0].z-A[A.length-1].z)})),near=new Map,key=(x,z)=>Math.round(x)+','+Math.round(z);
  // every road that comes to a junction, looking outwards
  const J=W.nodes.map(()=>[]);W.edges.forEach(e=>{if(e.up)return;const w=way(e.pts),r=way(e.pts.slice().reverse());e._w=w;J[e.a].push({e,w,hw:halfW(e.asph),end:0});J[e.b].push({e,w:r,hw:halfW(e.asph),end:1})});
  W.nodes.forEach((n,i)=>{if(!J[i].length)return;for(const u of up)if(H(u.pts[0][0]-n.x,u.pts[0][1]-n.z)<4){const w=way(u.pts);u._w=w;J[i].push({e:u,w,hw:halfW(1),end:0,land:1})}});
  const from=new Map,to=new Map;
  J.forEach((A,i)=>{const n=W.nodes[i];if(!A.some(a=>a.land||painted(a.e)))return;const cross=A.length>2,town=A.some(a=>{const p=a.w.at(14),z=zone(p[0]-OX,p[1]-OZ);return z&&!['house','ware','mill'].includes(z.use)});
    const pts=A.map(a=>{const o=[];for(let s=0;s<Math.min(46,a.w.L);s+=1)o.push(a.w.at(s));return o});
    A.forEach((a,q)=>{let c=0;
      // clear of the junction once both kerbs are clear of all the other roads
      if(cross){for(let s=1;s<Math.min(34,a.w.L*.45);s+=.5){const P=[a.w.at(s,a.hw),a.w.at(s,-a.hw),a.w.at(s)];if(A.some((b,m)=>m!==q&&pts[m].some(p=>P.some(r=>(p[0]-r[0])**2+(p[1]-r[1])**2<(b.hw+.9)**2))))c=s+.5}c+=1.2}
      const d=a.w.at(9),u=[(d[0]-n.x),(d[1]-n.z)],ul=H(...u)||1,opp=A.some(b=>{if(b===a)return false;const e=b.w.at(9),l=H(e[0]-n.x,e[1]-n.z)||1;return((e[0]-n.x)*u[0]+(e[1]-n.z)*u[1])/(l*ul)<-.8}),wt=a.e.av?2:1,minor=!opp||A.length>3&&!A.some(b=>(b.e.av?2:1)<wt),room=a.w.L*(a.land?1:.5)-c;let stop=c;
      if(cross&&(a.land||painted(a.e))&&a.e.asph){const edge=a.hw-.3;
        if(town&&!a.land&&room>9){for(let o=-edge+.35;o<=edge-.2;o+=1.0){const p=a.w.at(c,o),r=a.w.at(c+2.8,o);out.push([p[0],p[1],r[0],r[1],.26,WHITE,'zebra'])}stop=c+3.8}
        if((town||minor)&&room>5){const p=a.w.at(stop+.2,.12),r=a.w.at(stop+.2,edge);out.push([p[0],p[1],r[0],r[1],.2,WHITE,'stop']);stop+=.9}else stop+=.4}
      if(cross&&town&&!a.land&&painted(a.e)&&room>7){const p=a.w.at(stop+.6,a.hw+1.62);arms.push({n:i,x:p[0],z:p[1],tx:u[0]/ul,tz:u[1]/ul,av:!!a.e.av,minor,side:1})}
      (a.end?to:from).set(a.e,stop)})});
  for(const e of[...E,...up]){const w=e._w;if(!w)continue;const s0=from.get(e)??0,s1=(e.land?w.L-3:w.L)-(to.get(e)??0);let n=0;if(s1-s0<1.5){stats.set(e,[0,s1-s0]);continue}
    if(e.av){for(const o of[-.17,.17])line(w,s0,s1,o,.055,YELLOW,'yellow');for(const o of[-2.95,2.95])dashes(w,s0,s1,o,.075,'lane',6);n=s1-s0}else n=dashes(w,s0,s1,0,.08,'centre');stats.set(e,[n,s1-s0])}
  for(const e of W.edges)delete e._w;for(const u of up){delete u._w;stats.delete(u)}return W.city.lines=out}
