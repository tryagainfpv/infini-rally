// Turns a design sheet into surfaces. All panels share the same edge curves and sample points, so shut lines stay
// watertight and stay that way when the car is crumpled.
import * as THREE from 'three';
import {clamp,lerp,sstep} from './util.js';
export const spline=(b,z)=>{const n=b.length;if(z<=b[0][0])return b[0][1];if(z>=b[n-1][0])return b[n-1][1];let i=0;while(b[i+1][0]<z)i++;const h=b[i+1][0]-b[i][0],t=(z-b[i][0])/h,sl=k=>k<=0||k>=n-1?(k<=0?(b[1][1]-b[0][1])/(b[1][0]-b[0][0]):(b[n-1][1]-b[n-2][1])/(b[n-1][0]-b[n-2][0])):(b[k+1][1]-b[k-1][1])/(b[k+1][0]-b[k-1][0]),m0=sl(i)*h,m1=sl(i+1)*h,t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*b[i][1]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[i+1][1]+(t3-t2)*m1};
export function profile(s){
  const belt=z=>spline(s.belt,z),rfA=s.rf.slice().sort((a,b)=>a[0]-b[0]),roof=z=>spline(rfA,z),ZF=s.fa+s.arch+.02,ZR=s.ra-s.arch-.02,S=s.sec;
  const w=z=>{const f=clamp((z-s.fa*.6)/(s.zF-s.fa*.6),0,1),r=clamp((s.ra*.6-z)/(s.ra*.6-s.zR),0,1);return s.W*(1-(.045+s.sw*.10)*f**2.2-(.03+s.swR*.10)*r**2.2)};
  const arch=z=>{for(const a of[s.fa,s.ra]){const d=Math.abs(z-a);if(d<=s.arch)return s.R+.005+Math.sqrt(Math.max(0,s.arch*s.arch-d*d))*(s.fw<.06?Math.min(1.07,1+.11*(d/s.arch)**2):1)}return 0};
  const low=z=>z>s.fa+s.arch?lerp(s.sill,s.nose[0][0],sstep(s.fa+s.arch,s.zF,z)):z<s.ra-s.arch?lerp(s.sill,s.tail[0][0],sstep(s.ra-s.arch,s.zR,z)):s.sill;
  const yb=z=>Math.min(Math.max(low(z),arch(z)),belt(z)-.05);
  const crease=z=>S.cr+(S.rise||0)*clamp(-z/2,-1,1);
  const sx=(z,y)=>{const b=belt(z),t=clamp((y-s.sill)/(b-s.sill),0,1),c=crease(z);let k=1-S.tuck*(1-t)**1.7-(t>c?S.top*((t-c)/(1-c))**1.25:0);
    const mid=sstep(s.ra+s.arch-.05,s.ra+s.arch+.4,z)*(1-sstep(s.fa-s.arch-.4,s.fa-s.arch+.05,z));let x=w(z)*k-S.sc*Math.exp(-(((t-.40)/.17)**2))*mid-.013*Math.exp(-(((t-c+.075)/.05)**2))*(S.sc?1:.4);
    let fl=0;for(const a of[s.fa,s.ra]){const d=Math.hypot(z-a,y-s.R)-s.arch;if(y>s.R-.16){const q=s.fw<.06?1-sstep(s.fw*1.6,s.fw*1.6+.035,d):(1-sstep(0,s.fw,d))**1.15;fl=Math.max(fl,q*s.flare*(a<0?1.08:1)+s.lip*(1-sstep(.022,.05,d)))}}return x+fl};
  const ni=y=>spline(s.nose,y),ti=y=>spline(s.tail,y);
  // overhang remap: stations past the wheel are squeezed so the side meets the wrapped nose and tail exactly
  const zm=(z,y,a=1)=>{const p=Math.abs(a)**2.6;if(z>ZF)return ZF+(z-ZF)*((s.zF+ni(y)-s.sw*p)-ZF)/(s.zF-ZF);if(z<ZR)return ZR+(z-ZR)*((s.zR-ti(y)+s.swR*p)-ZR)/(s.zR-ZR);return z};
  const cr=(u,z)=>s.hoodCr*(1-Math.abs(u)**2.5)*(z>0?lerp(1,.62,sstep(s.fa,s.zF,z)):.55)+(z>s.cowl-.1?(s.dome||0)*sstep(.46,.38,Math.abs(u))*sstep(s.zF-.1,s.zF-.45,z):0);
  const side=(sd,z,y,o=0)=>[sd*(sx(z,y)+o),y,zm(z,y)];
  const deck=(u,z,o=0)=>{const y=belt(z);return[u*sx(z,y),y+cr(u,z)+o,zm(z,y,u)]};
  const face=(f,u,y,o=0)=>{const z=f>0?s.zF:s.zR,yt=belt(z),yy=Math.min(y,yt);const zz=f>0?s.zF+ni(yy)-s.sw*Math.abs(u)**2.6+o:s.zR-ti(yy)+s.swR*Math.abs(u)**2.6-o,sl=f>0?s.sw:s.swR;return[u*sx(z,yy)+Math.sign(u)*o*Math.min(1,sl*2.6*Math.abs(u)**1.6),y,zz]};
  return{belt,roof,w,arch,yb,sx,crease,zm,cr,side,deck,face,ZF,ZR}}
export function build(s,B,GL){ // B: painted panels, GL: glass. Both have grid(points, map, side)
  const P=profile(s);
  let zs=[];const st=.085;for(let z=s.zR;z<s.zF;z+=st)zs.push(z);zs.push(s.zF,P.ZF,P.ZR);for(const a of[s.fa,s.ra]){zs=zs.filter(z=>Math.abs(z-a)>s.arch+.018);for(let i=0;i<=20;i++)zs.push(a+Math.cos(i/20*Math.PI)*s.arch);zs.push(a+s.arch+.003,a-s.arch-.003);for(const o of[.035,.08])zs.push(a+s.arch+o,a-s.arch-o)}zs=[...new Set(zs.map(z=>Math.round(clamp(z,s.zR,s.zF)*1e4)/1e4))].sort((a,b)=>a-b).filter((z,i,A)=>!i||z-A[i-1]>.0015);
  for(const sd of[1,-1])B.grid(zs.map(z=>{const y0=P.yb(z),y1=P.belt(z),c=P.crease(z),at=t=>lerp(s.sill,y1,t),lo=[0,.09,.2,.32,.44,.56,.68,.8,.91],hi=[at(c-.085),at(c-.03),at(c),at(c+(1-c)*.35),at(c+(1-c)*.7),y1],r=[],y6=Math.max(hi[0],y0+.012);const ar=P.arch(z)>s.sill&&y0>s.sill+.01,fx=[0,.026,.054,.085,.125];lo.forEach((t,i)=>{const a=lerp(y0,y6,t),q=y0+(fx[i]??0);r.push(ar&&i<5&&q<lerp(y0,y6,.66)?q:ar&&i>4?lerp(Math.min(y0+.125,lerp(y0,y6,.55)),y6,(i-4)/5):a)});for(let i=1;i<r.length;i++)r[i]=Math.max(r[i],r[i-1]+.0005);let p=y6;hi.forEach((y,i)=>{y=i===5?y1:Math.min(y1-.004*(5-i),Math.max(y,p));r.push(y);p=y+.003});return r.map(y=>P.side(sd,z,y))}),'side',sd);
  const U=[-1,-.93,-.8,-.62,-.46,-.38,-.2,0,.2,.38,.46,.62,.8,.93,1],dk=(z0,z1,n)=>B.grid(Array.from({length:n+1},(_,i)=>{const z=lerp(z0,z1,i/n);return U.map(u=>P.deck(u,z))}),'top');
  const zc=s.cowl-.12;{const Z=[zc];for(let z=zc+.12;z<s.zF-.05;z+=.12)Z.push(z);Z.push(s.zF);for(let i=0;i<Z.length-1;i++)dk(Z[i],Z[i+1],1)}
  if(s.gd-s.zR>.1&&!s.bed)dk(s.zR,s.gd+.12,Math.max(2,Math.round((s.gd-s.zR)/.11)));
  // shoulders between the side and the glass
  const uS=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n)),gx=z=>lerp(s.gwR,s.gw,clamp((z-s.gd)/(s.cowl-s.gd),0,1));
  for(const sd of[1,-1])B.grid(uS(18,t=>{const z=lerp(s.gd+.04,s.cowl-.02,t),y=P.belt(z),a=P.side(sd,z,y),g=Math.min(gx(z),Math.abs(a[0])-.015);return[a,[sd*lerp(Math.abs(a[0]),g,.5),y+.012,z],[sd*g,y+.014,z]]}),'top');
  // nose and tail
  for(const f of[1,-1]){const z=f>0?s.zF:s.zR,y0=f>0?s.nose[0][0]:s.tail[0][0],yt=P.belt(z);B.grid(uS(11,t=>U.map(u=>{const y=lerp(y0,yt,t);const p=P.face(f,u,y);if(t===1){const d=P.deck(u,z);return d}return p})),f>0?'front':'rear')}
  // ---- glasshouse
  const D=s.drop,bow=(t,a)=>Math.sin(Math.PI*t)*a,q=(a,b,t)=>[0,1,2].map(i=>lerp(a[i],b[i],t));
  const A0=[s.gw,P.belt(s.cowl)+.014,s.cowl],C0=[s.gwR,P.belt(s.gd)+.014,s.gd],A1=[s.rw,P.roof(s.at)-D,s.at],C1=[s.rwR,P.roof(s.ct)-D,s.ct];
  const Bo=u=>{const z=lerp(s.cowl,s.gd,u);return[gx(z),P.belt(z)+.014,z]},To=u=>{const z=lerp(s.at,s.ct,u);return[lerp(s.rw,s.rwR,u)+bow(u,.022),P.roof(z)-D,z]},Fr=t=>{const p=q(A0,A1,t);p[0]+=bow(t,.018);p[2]+=bow(t,s.fw<.06?.008:.035);p[1]+=bow(t,.012);return p},Re=t=>{const p=q(C0,C1,t);p[0]+=bow(t,.014);p[2]-=bow(t,s.fw<.06?.006:.03);p[1]+=bow(t,s.fw<.06?0:.018);return p};
  const Sd=(u,t)=>{const b=Bo(u),o=To(u),f=Fr(t),r=Re(t);return[0,1,2].map(i=>(1-t)*b[i]+t*o[i]+(1-u)*f[i]+u*r[i]-((1-u)*(1-t)*A0[i]+(1-u)*t*A1[i]+u*(1-t)*C0[i]+u*t*C1[i]))};
  const TT=[0,.055,.2,.36,.52,.68,.82,.915,1],isT=j=>j>=1&&j<7;let us=[0];const win=s.win;for(let i=0;i<win.length;i++)us.push(win[i]);us.push(1);const UU=[],GG=[];for(let i=0;i<us.length-1;i++){const n=Math.max(1,Math.round((us[i+1]-us[i])*11));for(let k=0;k<n;k++){UU.push(lerp(us[i],us[i+1],k/n));GG.push(i%2===1)}}UU.push(1);
  for(const sd of[1,-1]){const m=p=>[p[0]*sd,p[1],p[2]];for(let i=0;i<UU.length-1;i++)for(let j=0;j<TT.length-1;j++)(GG[i]&&isT(j)?GL:B).grid([[m(Sd(UU[i],TT[j])),m(Sd(UU[i],TT[j+1]))],[m(Sd(UU[i+1],TT[j])),m(Sd(UU[i+1],TT[j+1]))]],'side',sd)}
  const AA=[-1,-.93,-.72,-.48,-.24,0,.24,.48,.72,.93,1];
  // roof skin, then screens that borrow its front and rear edges
  const top=(a,u)=>{const o=To(u),z=o[2]+(1-a*a)*(.085*(1-u)**7-.06*u**7);return[a*o[0],o[1]+(P.roof(lerp(s.at,s.ct,u))-o[1])*(1-Math.abs(a)**3),z]};B.grid(UU.map(u=>AA.map(a=>top(a,u))),'top');
  const pane=(E,ed,base,mp,g0,g1)=>{for(let i=0;i<AA.length-1;i++)for(let j=0;j<TT.length-1;j++){const f=(a,t)=>{const l=E(t),hi=top(a,ed),lo=base(a),s0=[a*l[0],l[1],l[2]],e0=[a*E(0)[0],E(0)[1],E(0)[2]],e1=[a*E(1)[0],E(1)[1],E(1)[2]];return[0,1,2].map(k=>s0[k]+(lo[k]-e0[k])*(1-t)+(hi[k]-e1[k])*t+(k===2?(1-a*a)*bow(t,ed?-.012:.02):0))};(i>0&&i<AA.length-2&&j>=g0&&j<g1?GL:B).grid([[f(AA[i],TT[j]),f(AA[i],TT[j+1])],[f(AA[i+1],TT[j]),f(AA[i+1],TT[j+1])]],mp)}};
  pane(Fr,0,a=>{const z=s.cowl+.13*(1-a*a);return[a*s.gw,Math.max(P.belt(s.cowl)+.014,P.belt(z)+P.cr(a*.9,z)+.004),z]},'top',1,7);
  const hb=s.gd-s.zR<.3;pane(Re,1,a=>{const z=s.gd-(hb?.05:.07)*(1-a*a);return[a*s.gwR,P.belt(s.gd)+.014+(hb?.0:P.cr(a*.9,s.gd)*.6+.004)*(1-a*a),z]},hb?'rear':'top',hb?2:1,7);
  return P}
// a shape laid on a surface: triangulated, then split until it follows the curve
export function decal(pts,fn,max=.09){const v=[];for(let i=0;i<pts.length;i+=2)v.push(new THREE.Vector2(pts[i],pts[i+1]));if(THREE.ShapeUtils.area(v)<0)v.reverse();const out=[];const go=(a,b,c,n)=>{const l=[[a,b],[b,c],[c,a]].map(([p,q])=>Math.hypot(p.x-q.x,p.y-q.y)),m=Math.max(...l);if(n>6||m<max){out.push(fn(a.x,a.y),fn(b.x,b.y),fn(c.x,c.y));return}const i=l.indexOf(m),[p,q,r]=[[a,b,c],[b,c,a],[c,a,b]][i],h=p.clone().add(q).multiplyScalar(.5);go(p,h,r,n+1);go(h,q,r,n+1)};for(const[a,b,c]of THREE.ShapeUtils.triangulateShape(v,[]))go(v[a],v[b],v[c],0);return out}
