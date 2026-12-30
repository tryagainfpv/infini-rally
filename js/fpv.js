// Flies an FPV drone behind a recorded car. Nothing here reacts: the drive is known from end to end, so the line is planned first and
// then smoothed forwards and backwards in time, which is what gives it the look of a pilot who knows what is coming.
//
// The rule it flies by: a drone does not brake. Whenever the car slows for a corner the drone closes in, slips past on the outside,
// crosses in front, comes back down the other side and falls in behind as the car pulls away. Every time.
import {groundHeight,WATER,obstaclesNear} from './world.js';
import {clamp,lerp,sstep,wrapPi} from './util.js';
import {slabOver} from './deck.js';
const H=1/30,oc=[],TAU=Math.PI*2;
// a running average three times over: close to a bell curve, and the same looking forward as back. s is in seconds
function smooth(a,s,n=a.length){const w=Math.max(1,Math.round(s/H));let x=a;for(let k=0;k<3;k++){let q=0,c=0;const o=new Float64Array(n);for(let i=0;i<Math.min(n,w);i++){q+=x[i];c++}for(let i=0;i<n;i++){if(i+w<n){q+=x[i+w];c++}if(i-w-1>=0){q-=x[i-w-1];c--}
    // near the ends keep the slope: mirror what is missing through the end point
    if(c<2*w+1){const m=Math.min(i,n-1-i);let z=0;for(let j=i-m;j<=i+m;j++)z+=x[j];o[i]=z/(2*m+1)}else o[i]=q/c}x=o}return x}
const unwrap=a=>{for(let i=1;i<a.length;i++)a[i]=a[i-1]+wrapPi(a[i]-a[i-1]);return a};
const grid=n=>new Float64Array(n);
export function fly(rec,k,N){
  const T=rec.T,D=rec.C[k],m=T.length,t0=T[0],n=Math.max(4,Math.floor((T[m-1]-t0)/H)+1),out={};for(const q of['x','y','z','yaw','pitch','roll','an'])out[q]=grid(n);const loops=[];
  // the drive on an even clock. A car put back on the road starts a new flight
  const cx=grid(n),cy=grid(n),cz=grid(n),cw=grid(n),cut=[0];{let i=0;for(let q=0;q<n;q++){const t=t0+q*H;while(i<m-2&&T[i+1]<=t)i++;const A=i*N,B=A+N,jump=Math.abs(D[A]-D[B])+Math.abs(D[A+2]-D[B+2])>6,u=jump?0:clamp((t-T[i])/Math.max(1e-6,T[i+1]-T[i]),0,1);cx[q]=lerp(D[A],D[B],u);cy[q]=lerp(D[A+1],D[B+1],u);cz[q]=lerp(D[A+2],D[B+2],u);const x=D[A+3],y=D[A+4],z=D[A+5],w=D[A+6];cw[q]=Math.atan2(2*(x*z+w*y),1-2*(x*x+y*y));if(q&&Math.abs(cx[q]-cx[q-1])+Math.abs(cz[q]-cz[q-1])>5)cut.push(q)}}cut.push(n);
  for(let c=0;c<cut.length-1;c++)leg(cut[c],cut[c+1]);
  function leg(a,e){const M=e-a,X=smooth(cx.slice(a,e),.10),Y=smooth(cy.slice(a,e),.22),Z=smooth(cz.slice(a,e),.10),S=grid(M);for(let i=1;i<M;i++)S[i]=S[i-1]+Math.hypot(X[i]-X[i-1],Z[i]-Z[i-1]);
    const v=grid(M);for(let i=0;i<M;i++){const p=Math.max(0,i-1),q=Math.min(M-1,i+1);v[i]=(S[q]-S[p])/Math.max(H,(q-p)*H)}const V=smooth(v,.16);
    // a point on the road the car drives, by distance, before or after where it is now
    const yaw0=cw[a],yaw1=cw[e-1];let hint=0;const on=(s,o)=>{if(s<=0){o[0]=X[0]+Math.sin(yaw0)*s;o[1]=Y[0];o[2]=Z[0]+Math.cos(yaw0)*s;return o}if(s>=S[M-1]){const d=s-S[M-1];o[0]=X[M-1]+Math.sin(yaw1)*d;o[1]=Y[M-1];o[2]=Z[M-1]+Math.cos(yaw1)*d;return o}let lo=hint;if(S[lo]>s||S[Math.min(M-1,lo+60)]<s){lo=0;let hi=M-1;while(hi-lo>1){const q=(lo+hi)>>1;S[q]<=s?lo=q:hi=q}}else while(lo<M-2&&S[lo+1]<=s)lo++;hint=lo;const u=clamp((s-S[lo])/Math.max(1e-6,S[lo+1]-S[lo]),0,1);o[0]=lerp(X[lo],X[lo+1],u);o[1]=lerp(Y[lo],Y[lo+1],u);o[2]=lerp(Z[lo],Z[lo+1],u);return o};
    const p=[0,0,0],q=[0,0,0],dir=s=>{on(s+1.6,q);const x=q[0],z=q[2];on(s-1.6,q);return Math.atan2(x-q[0],z-q[2])};
    // following: its speed is the car's, but with the sharp edges taken off, so it closes up when the car lifts and stretches out when it goes
    const back=grid(M);for(let i=0;i<M;i++)back[i]=S[i]-5.0;const F=smooth(back,.55);for(let i=0;i<M;i++)F[i]=Math.min(F[i],S[i]-3.6);
    // every slowdown: from each high point in speed to the low point after it
    const slow=[];for(let i=1;i<M-2;){while(i<M-2&&V[i+1]>=V[i])i++;const pk=i;let lo=i,j=i;while(j<M-1&&V[j]<V[lo]+.9){if(V[j]<V[lo])lo=j;j++}if(V[pk]>6.5&&V[pk]-V[lo]>Math.max(1.8,V[pk]*.11)){let b=pk;while(b<lo&&V[b]>V[pk]-.45)b++;slow.push({b,lo,pk:V[pk],drop:V[pk]-V[lo]})}i=Math.max(j,i+1)}
    const ph=grid(M),side=grid(M).fill(1),wide=grid(M);let free=Math.min(M,Math.round(1.2/H));
    for(const w of slow){let i0=Math.max(w.b-Math.round(.25/H),free);if(i0>w.lo+Math.round(1.1/H)||i0>M-Math.round(2/H))continue;
      // out past the outside of the bend, which is where its speed would carry it anyway
      const ahead=Math.min(M-1,w.lo+Math.round(.9/H)),turn=wrapPi(dir(S[ahead])-dir(S[i0]));let g=Math.abs(turn)>.12?-Math.sign(turn):(loops.length%2?1:-1);
      // how much room is there beside the line? Three and a half metres is always there; take more where it is open
      let R=[0,0];for(const[h,sd]of[[0,1],[1,-1]]){let r=5.6;for(let d=0;d<=5;d++){const sq=S[Math.min(M-1,i0+Math.round((.5+d*.7)/H))]+d*.8-1,y=dir(sq);on(sq,p);for(let l=2.6;l<=5.6;l+=.6){const x=p[0]+Math.cos(y)*l*sd,z=p[2]-Math.sin(y)*l*sd;obstaclesNear(x,z,4,oc);if(oc.some(o=>!o.gone&&(o.tree?Math.hypot(o.x-x,o.z-z)<2.3:(o.box||o.rock||o.kind==='pole')&&Math.hypot(o.x-x,o.z-z)<(o.box?Math.hypot(o.hx,o.hz)+.4:1)))||groundHeight(x,z,p[1])>p[1]+1.6){r=Math.min(r,l-.5);break}}}R[h]=clamp(r,3.5,5.0)}
      let an=0,rate=.35,S1=V[i0],i=i0;for(;i<M&&an<TAU;i++){ph[i]=an;side[i]=g;wide[i]=Math.sin(an)*g>0?R[0]:R[1];
        // the speed it came in with, wearing off. Whatever the car no longer uses goes into the loop
        S1+=(Math.max(V[i]+1.2,5)-S1)*H/2.4;const gap=an<Math.PI/2?S[i]-F[i]:5.6,over=Math.max(0,S1-V[i]),tangent=Math.max(1,Math.hypot(gap*Math.sin(an),wide[i]*Math.cos(an)));let want=an<Math.PI?clamp((over+1.6)/tangent,1.0,1.5):1.15;want*=an>5.0?lerp(1,.6,(an-5.0)/1.28):1;rate+=(want-rate)*H*2.6;an+=rate*H}
      loops.push([a+i0,a+i]);free=i+Math.round(.35/H)}
    // the line itself
    const PX=grid(M),PY=grid(M),PZ=grid(M),up=grid(M);for(let i=0;i<M;i++){const an=ph[i],gap=S[i]-F[i],co=Math.cos(an),si=Math.sin(an),al=an?(co>0?-gap*co:-5.6*co):-gap,lat=an?si*side[i]*wide[i]:.35*Math.sin((a+i)*H*.27+1),s=S[i]+al,y=dir(s);on(s,p);PX[i]=p[0]+Math.cos(y)*lat;PZ[i]=p[2]-Math.sin(y)*lat;PY[i]=lerp(p[1],Y[i],.5)+(an?lerp(1.45,1.0,Math.abs(si)):1.45);
      // over the top of anyone in the way
      for(let o=0;o<rec.C.length;o++)if(o!==k){const E=rec.C[o],r=Math.min(m-1,Math.max(0,Math.round((t0+(a+i)*H-t0)/((T[m-1]-t0)/(m-1)))))*N;if(E[r+19]===0)continue;const d=Math.hypot(E[r]-PX[i],E[r+2]-PZ[i]);if(d<4.2&&Math.abs(E[r+1]-Y[i])<4)up[i]=Math.max(up[i],E[r+1]+1.75-PY[i])}}
    // lift early for them, not at the last moment
    const U=grid(M);for(let i=0;i<M;i++){let x=0;for(let j=Math.max(0,i-14);j<=Math.min(M-1,i+14);j++)if(up[j]>x)x=up[j];U[i]=x}const W=smooth(U,.3);for(let i=0;i<M;i++)PY[i]+=W[i];
    const x=smooth(PX,.33),z=smooth(PZ,.33);for(let k=0;k<2;k++){for(let i=0;i<M;i++){const dx=x[i]-X[i],dz=z[i]-Z[i],d=Math.hypot(dx,dz)||1;if(d<3){x[i]=X[i]+dx/d*3;z[i]=Z[i]+dz/d*3}}x.set(smooth(x,.10));z.set(smooth(z,.10))}let y=smooth(PY,.36);for(let i=0;i<M;i++){y[i]=Math.max(y[i],Math.max(groundHeight(x[i],z[i],Y[i]),WATER)+.65);const s=slabOver(x[i],z[i],Y[i]);if(s!==null)y[i]=Math.min(y[i],s-.6)}y=smooth(y,.16);
    // the camera: on the car, a touch ahead of it, with slow hands
    const yw=grid(M),pt=grid(M),rl=grid(M);for(let i=0;i<M;i++){const h=dir(S[i]),lead=ph[i]?0:Math.min(1.6,V[i]*.07),dx=X[i]+Math.sin(h)*lead-x[i],dz=Z[i]+Math.cos(h)*lead-z[i];yw[i]=Math.atan2(dx,dz);pt[i]=Math.atan2(Y[i]+.12-y[i],Math.max(2,Math.hypot(dx,dz)))}unwrap(yw);const yy=smooth(yw,.33),pp=smooth(pt,.40);
    // it leans the way it is pushing: into its own turns, and against the air when it flies sideways
    for(let i=0;i<M;i++){const b=Math.max(0,i-2),f=Math.min(M-1,i+2),d=Math.max(1,(f-b)/2)*H,ax=(x[f]-2*x[i]+x[b])/(d*d),az=(z[f]-2*z[i]+z[b])/(d*d),vx=(x[f]-x[b])/(2*d),vz=(z[f]-z[b])/(2*d),rx=Math.cos(yy[i]),rz=-Math.sin(yy[i]);rl[i]=clamp(Math.atan2((ax+vx*.16)*rx+(az+vz*.16)*rz,14),-.62,.62)}const rr=smooth(rl,.45);
    for(let i=0;i<M;i++){out.x[a+i]=x[i];out.y[a+i]=y[i];out.z[a+i]=z[i];out.yaw[a+i]=yy[i];out.pitch[a+i]=pp[i];out.roll[a+i]=rr[i];out.an[a+i]=ph[i]}out.slow=(out.slow||0)+slow.length}
  const hop=new Set(cut),o={};
  return{n,loops,slows:out.slow,out,at(t){const f=clamp((t-t0)/H,0,n-1.001),i=Math.floor(f),u=f-i,j=hop.has(i+1)?i:i+1,h=i&&!hop.has(i)?i-1:i,l=j<n-1&&!hop.has(j+1)?j+1:j;
    // a curve through the samples, so slow motion is as smooth as the rest
    const g=q=>{const A=out[q],a=A[h],b=A[i],c=A[j],d=A[l];return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(3*(b-c)+d-a)))};for(const q of['x','y','z','yaw','pitch','roll'])o[q]=g(q);o.vx=(out.x[j]-out.x[i])/H;o.vy=(out.y[j]-out.y[i])/H;o.vz=(out.z[j]-out.z[i])/H;o.an=out.an[i];o.loop=o.an>0;return o}}}
