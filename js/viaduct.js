// A concrete city viaduct of the 1970s: box girder, solid parapets with a steel rail, flared piers, ramps that come down on walls.
// line: [[x,z,h],...] every 3 m or so, h is the road surface. All of it goes through q(x,z), which hands back the TG to draw into,
// so the caller decides how the thing is cut up into meshes.
import {clamp,lerp} from './util.js';
const H=Math.hypot,CON=[.80,.78,.72],CON2=[.72,.70,.65],TAR=[.41,.42,.44],WHT=[.90,.89,.83],STEEL=[.60,.63,.63],DK=[.24,.25,.26],LIT=[.98,.95,.80];
export const prep=P=>{const n=P.length,o=P.map((p,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(n-1,i+1)],l=H(b[0]-a[0],b[1]-a[1])||1;return{x:p[0],z:p[1],h:p[2],tx:(b[0]-a[0])/l,tz:(b[1]-a[1])/l}});let s=0;o.forEach((q,i)=>{if(i)s+=H(q.x-o[i-1].x,q.z-o[i-1].z);q.s=s;q.nx=q.tz;q.nz=-q.tx});return o}; // n points left of travel
const at=(q,lat,y)=>[q.x+q.nx*lat,q.h+y,q.z+q.nz*lat];
export const nearest=(L,x,z)=>{let b=null,d=1e9;for(const q of L){const e=(q.x-x)**2+(q.z-z)**2;if(e<d){d=e;b=q}}return[Math.sqrt(d),b]};
const along=(L,s)=>{let i=0;while(i<L.length-2&&L[i+1].s<s)i++;const a=L[i],b=L[i+1],f=clamp((s-a.s)/(b.s-a.s||1),0,1),o={};for(const k in a)o[k]=lerp(a[k],b[k],f);return o};
// o: hw half width of the road, ground(x,z), streets(x,z) metres to the nearest street edge, others: lines this one runs into, pick(x,z) TG, LY layers, lamps
export function viaduct(line,o){const L=prep(line),{hw,ground,pick,LY}=o,W=hw+.45,ramp=o.ramp,dp=ramp?1.0:1.4,cw=ramp?1.5:2.5,ce=ramp?2.2:3.3,joint=[],n=L.length;
  // a side is open where another roadway joins at the same height
  const open=(q,sd)=>(o.others||[]).some(m=>{const e=sd*(hw+.35),x=q.x+q.nx*e,z=q.z+q.nz*e,[d,p]=nearest(m.L,x,z);return d<m.hw+.25&&Math.abs(p.h-q.h)<.35});
  const free=q=>q.h-ground(q.x,q.z);L.forEach(q=>{q.f=free(q);q.o=[open(q,1),open(q,-1)]});
  let last=-1e9;const S=(a,b,t,l0,y0,l1,y1,c,l,u0,u1,v0,v1)=>t.quad(at(a,l0,y0),at(b,l0,y0),at(b,l1,y1),at(a,l1,y1),c,l,u0,v0,u1,v1);
  for(let i=0;i<n-1;i++){const a=L[i],b=L[i+1],t=pick((a.x+b.x)/2,(a.z+b.z)/2),u0=a.s/4,u1=b.s/4,wall=Math.min(a.f,b.f)<(ramp?2.6:2.2);
    const ya=o.lift(a.s),yb=o.lift(b.s),flat=(l0,l1,y,c,l,u0,u1,v0,v1)=>t.quad(at(a,l0,ya+y),at(b,l0,yb+y),at(b,l1,yb+y),at(a,l1,ya+y),c,l,u0,v0,u1,v1);
    flat(-hw,hw,0,TAR,LY.tar,a.s/6,b.s/6,0,hw/3);
    for(const sd of[1,-1]){const j=sd>0?0:1,op=a.o[j]&&b.o[j];if(!op){flat(sd*(hw-.42),sd*(hw-.30),.02,WHT,LY.plain,0,1,0,1);
        // parapet: sloped inside, flat top, face that runs down over the edge of the slab
        S(a,b,t,sd*hw,0,sd*(hw+.14),.82,CON,LY.render,u0,u1,0,.2);S(a,b,t,sd*(hw+.14),.82,sd*W,.82,CON.map(v=>v*1.08),LY.plain,0,1,0,1);S(a,b,t,sd*W,.82,sd*W,-.52,CON,LY.render,u0,u1,0,.34);
        S(a,b,t,sd*(W+.04),-.10,sd*(W+.04),-.24,CON2,LY.plain,0,1,0,1);
        // steel rail
        for(const y of[1.08])for(const[p,r,c]of[[-.04,.04,1],[.04,-.04,.8]])S(a,b,t,sd*(hw+.30+p),y-.035,sd*(hw+.30+p),y+.035,STEEL.map(v=>v*c),LY.plain,0,1,0,1);S(a,b,t,sd*(hw+.26),1.115,sd*(hw+.34),1.115,STEEL.map(v=>v*1.1),LY.plain,0,1,0,1);
        if(i%1===0){const q=a;for(const y of[.95]){const c=at(q,sd*(hw+.30),y),k=.035;t.quad([c[0]-q.tx*k,c[1]-.14,c[2]-q.tz*k],[c[0]+q.tx*k,c[1]-.14,c[2]+q.tz*k],[c[0]+q.tx*k,c[1]+.12,c[2]+q.tz*k],[c[0]-q.tx*k,c[1]+.12,c[2]-q.tz*k],STEEL,LY.plain);t.quad([c[0]-q.nx*k,c[1]-.14,c[2]-q.nz*k],[c[0]+q.nx*k,c[1]-.14,c[2]+q.nz*k],[c[0]+q.nx*k,c[1]+.12,c[2]+q.nz*k],[c[0]-q.nx*k,c[1]+.12,c[2]-q.nz*k],STEEL,LY.plain)}}}
      else S(a,b,t,sd*hw,0,sd*W,-.5,CON2,LY.plain,0,1,0,1);
      if(!op&&(a.o[j]||!i)){const F=(l,y)=>at(a,sd*l,y);t.quad(F(hw,0),F(W,0),F(W,.82),F(hw+.14,.82),CON2,LY.plain)}
      if(!op&&!ramp&&i===n-2){const F=(l,y)=>at(b,sd*l,y);t.quad(F(W,0),F(hw,0),F(hw+.14,.82),F(W,.82),CON2,LY.plain)}
      if(wall){const g=q=>Math.min(0,ground(q.x+q.nx*sd*W,q.z+q.nz*sd*W)-q.h-1.2);if(!op)t.quad(at(a,sd*W,g(a)),at(b,sd*W,g(b)),at(b,sd*W,-.5),at(a,sd*W,-.5),CON2,LY.stone,u0,0,u1,1)}
      else{S(a,b,t,sd*W,-.52,sd*ce,-.66,CON2.map(v=>v*.86),LY.render,u0,u1,0,.6);S(a,b,t,sd*ce,-.66,sd*cw,-dp,CON2.map(v=>v*.92),LY.render,u0,u1,0,.3)}}
    if(!wall)S(a,b,t,-cw,-dp,cw,-dp,CON2.map(v=>v*.80),LY.render,u0,u1,0,1.2);
    // where the walls end and the girder begins there is a cross wall
    const w2=i+2<n&&Math.min(b.f,L[i+2].f)<(ramp?2.6:2.2);if(wall!==w2&&i+2<n){const g=ground(b.x,b.z)-b.h-1;t.quad(at(b,-W,g),at(b,W,g),at(b,W,-.5),at(b,-W,-.5),CON2,LY.stone,0,0,W/2,1.4)}
    // centre line
    if(!ramp&&i%4<2)flat(-.08,.08,.02,WHT,LY.plain,0,1,0,1);if(ramp&&i%3<1)flat(-.06,.06,.02,WHT,LY.plain,0,1,0,1)}
  // piers, spaced evenly and nudged clear of the streets below
  const piers=[],gap=ramp?20:25;for(let s=gap*.6;s<L[n-1].s-6;s+=gap){let b=null;for(let k=0;k<=12;k++)for(const sg of[1,-1]){const q=along(L,clamp(s+sg*k,1,L[n-1].s-1));if(b||q.f<(ramp?2.9:2.8))continue;let ok=true;for(const lat of[-1.6,0,1.6])if(o.streets(q.x+q.nx*lat,q.z+q.nz*lat)<1.5)ok=false;if(ramp&&q.o)ok=ok&&true;if(ok)b=q}if(!b||piers.some(p=>Math.abs(p.s-b.s)<12))continue;if(ramp&&(o.others||[]).some(m=>nearest(m.L,b.x,b.z)[0]<m.hw+hw-.6))continue;piers.push(b);
    const t=pick(b.x,b.z),g=ground(b.x,b.z)-b.h-1.2,B=(l,y,e)=>{const p=at(b,l,y);return[p[0]+b.tx*e,p[1],p[2]+b.tz*e]},w0=ramp?.75:1.35,w1=ramp?1.35:2.35,T=ramp?.45:.62,y1=-dp-(ramp?1.3:2.1);
    const pr=[[-w1,-dp],[-w0,y1],[-w0,g],[w0,g],[w0,y1],[w1,-dp]];for(const e of[1,-1]){t.quad(B(-w0,g,T*e),B(w0,g,T*e),B(w0,y1,T*e),B(-w0,y1,T*e),CON,LY.render,0,0,w0/2,(y1-g)/4);t.quad(B(-w0,y1,T*e),B(w0,y1,T*e),B(w1,-dp,T*e),B(-w1,-dp,T*e),CON,LY.render,0,.9,w0/2,1.4)}
    for(let k=0;k<5;k++){if(k===2)continue;const[a,c]=[pr[k],pr[k+1]];t.quad(B(a[0],a[1],-T),B(a[0],a[1],T),B(c[0],c[1],T),B(c[0],c[1],-T),CON.map(v=>v*.93),LY.render,0,a[1]/4,.3,c[1]/4)}
    // kerbed foot, painted band against knocks, and a lamp each side under the slab
    const gy=ground(b.x,b.z)-b.h;for(const[y0,y2,m,c]of[[gy-.6,gy+.22,.38,CON2],[gy+.55,gy+.95,.015,[.86,.72,.24]]])for(const[p,r]of[[[-w0-m,-T-m],[w0+m,-T-m]],[[w0+m,-T-m],[w0+m,T+m]],[[w0+m,T+m],[-w0-m,T+m]],[[-w0-m,T+m],[-w0-m,-T-m]]]){t.quad(B(p[0],y0,p[1]),B(r[0],y0,r[1]),B(r[0],y2,r[1]),B(p[0],y2,p[1]),c,LY.plain);if(m>.1)t.quad(B(0,y2,0),B(p[0],y2,p[1]),B(r[0],y2,r[1]),B(0,y2,0),c.map(v=>v*1.08),LY.plain)}
    if(!ramp)for(const l of[-2.0,2.0]){const y=-dp-.10;t.quad(B(l-.16,y,-1.35),B(l+.16,y,-1.35),B(l+.16,y,-.72),B(l-.16,y,-.72),LIT,LY.plain);for(const e of[-1.35,-.72])t.quad(B(l-.16,y,e),B(l+.16,y,e),B(l+.16,-dp,e),B(l-.16,-dp,e),DK,LY.plain)}
    // the joint over each pier shows as a dark line on the parapets and across the road
    const j={...b};for(const sd of[1,-1]){if(b.o&&along(L,b.s)&&open(b,sd))continue;const P=(l,y,e)=>{const p=at(j,l,y);return[p[0]+j.tx*e,p[1],p[2]+j.tz*e]};t.quad(P(sd*(W+.012),-.52,-.05),P(sd*(W+.012),-.52,.05),P(sd*(W+.012),.82,.05),P(sd*(W+.012),.82,-.05),DK.map(v=>v*1.4),LY.plain);t.quad(P(sd*(W+.02),-.52,.3),P(sd*(W+.02),-.52,.42),P(sd*(W+.02),-1.0+.5,.42),P(sd*(W+.02),.05,.3),[.62,.58,.50],LY.plain)}
    {const P=(l,e)=>{const p=at(j,l,.055);return[p[0]+j.tx*e,p[1],p[2]+j.tz*e]};t.quad(P(-hw,-.10),P(hw,-.10),P(hw,.10),P(-hw,.10),DK,LY.plain)}}
  // lamp columns on the parapet, one side then the other
  if(!ramp){let k=0;for(let s=14;s<L[n-1].s-8;s+=33,k++){let sd=k%2?1:-1;const q=along(L,s);if(open(q,sd))sd=-sd;if(open(q,sd))continue;const t=pick(q.x,q.z),l=sd*(W-.08),m=[.40,.43,.43],B=(a,y,e)=>{const p=at(q,a,y);return[p[0]+q.tx*e,p[1],p[2]+q.tz*e]},bar=(a,c,r0,r1,ax)=>{for(const[u,v]of[[1,0],[0,1],[-1,0],[0,-1]]){const u2=v*-1,v2=u;const A=(p,r,x,y)=>ax==='y'?B(p[0]+x*r,p[1],y*r):B(p[0],p[1]+y*r,x*r);t.quad(A(a,r0,u-u2,v-v2),A(a,r0,u+u2,v+v2),A(c,r1,u+u2,v+v2),A(c,r1,u-u2,v-v2),m,LY.plain)}};bar([l,.8],[l,8.2],.10,.065,'y');bar([l,8.15],[l-sd*2.0,8.75],.05,.045,'x');const e=l-sd*2.35;for(const[y,c]of[[8.70,LIT],[8.86,m]])t.quad(B(e-.42,y,-.15),B(e+.42,y,-.15),B(e+.42,y,.15),B(e-.42,y,.15),c,LY.plain);for(const x of[-.15,.15])t.quad(B(e-.42,8.70,x),B(e+.42,8.70,x),B(e+.42,8.86,x),B(e-.42,8.86,x),m,LY.plain)}}
  return{L,piers}}
