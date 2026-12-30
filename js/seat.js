// Where the driver's eyes are. The player moves them in three directions, and every car stops them before anything solid.
import * as THREE from 'three';
import {clamp} from './util.js';
const V3=THREE.Vector3;
// how far from the standard place, in metres: to the right, up, forward
export const LIM=[[-.45,.45],[-.25,.25],[-.35,.55]];
export const NEAR=.06; // where the picture starts, in front of the eye
const GAP=.125,HI=2,STEP=.01,DIP=8; // nothing may come closer than GAP. A picture is wider than it is high, so half of that will do above and below
const T=new THREE.Triangle,c=new V3,p=new V3,t=new V3;
// everything solid within reach of the eye, as it is now, dents and all
function gather(m){const E=m.eyeP,L=[],lo=[E.x-LIM[0][1]-.2,E.y+LIM[1][0]-.2,E.z+LIM[2][0]-.2],hi=[E.x-LIM[0][0]+.2,E.y+LIM[1][1]+.2,E.z+LIM[2][1]+.2];
  const add=(q,A)=>{const g=q.geometry,I=g.index?g.index.array:null,n=I?I.length:A.length/3,o=[q.position.x,q.position.y,q.position.z];for(let i=0;i<n;i+=3){const k=I?[I[i]*3,I[i+1]*3,I[i+2]*3]:[i*3,i*3+3,i*3+6];let out=false;for(let a=0;a<3&&!out;a++){const u=A[k[0]+a]+o[a],v=A[k[1]+a]+o[a],w=A[k[2]+a]+o[a];out=Math.max(u,v,w)<lo[a]||Math.min(u,v,w)>hi[a]}if(out)continue;const s=[];for(const j of k)for(let a=0;a<3;a++)s.push((A[j+a]+o[a])*(a===1?HI:1));const x=(s[0]+s[3]+s[6])/3,y=(s[1]+s[4]+s[7])/3,z=(s[2]+s[5]+s[8])/3;let r=0;for(let j=0;j<9;j+=3)r=Math.max(r,Math.hypot(s[j]-x,s[j+1]-y,s[j+2]-z));L.push(...s,x,y,z,r)}};
  for(const o of m.defo)if(o.m.visible)add(o.m,o.a.array);const w=m.cab&&m.cab.wheel;if(w)add(w,w.geometry.attributes.position.array);return new Float32Array(L)}
// distance from a point to the nearest thing, as far as max
function room(S,x,y,z,max){y*=HI;p.set(x,y,z);let d=max;for(let i=0;i<S.length;i+=13){const r=S[i+12]+d,a=S[i+9]-x,b=S[i+10]-y,e=S[i+11]-z;if(a*a+b*b+e*e>r*r)continue;T.a.fromArray(S,i);T.b.fromArray(S,i+3);T.c.fromArray(S,i+6);T.closestPointToPoint(p,t);const q=t.distanceTo(p);if(q<d)d=q}return d}
// the wanted place, or as near to it as this car has room for. Returns {at:[right,up,forward], sway: how far the head may still move}
export function seat(m,want){const now=performance.now(),n=m.dents.length;let q=m.seat_;if(!q||q.n!==n&&now-q.t>500){q=m.seat_={n,t:now,S:gather(m),memo:new Map,key:null};const E=m.eyeP;q.gap=Math.min(GAP,Math.max(.03,room(q.S,E.x,E.y,E.z,GAP)-.004))}
  const key=want.join();if(q.key===key)return q.out;q.key=key;const E=m.eyeP,W=want.map((v,i)=>Math.round(clamp(+v||0,...LIM[i])/STEP)),far=W.map(Math.abs),big=Math.max(1,...far);
  let at=[0,0,0];const free=a=>{const k=a[0]+','+a[1]+','+a[2];let f=q.memo.get(k);if(f===undefined){f=room(q.S,E.x-a[0]*STEP,E.y+a[1]*STEP,E.z+a[2]*STEP,q.gap)>=q.gap-1e-6;q.memo.set(k,f)}return f};
  // walk there in small steps, all three ways at once, sliding along whatever is in the way and ducking under a bar
  for(let s=1;s<=big;s++)for(let i=0;i<3;i++){const g=Math.sign(W[i])*Math.round(far[i]*s/big);while(at[i]!==g){const b=[...at];b[i]+=Math.sign(g-at[i]);if(!free(b)){if(i===1||at[1]<=W[1]-DIP||at[1]*STEP<=LIM[1][0])break;b[1]--;if(!free(b))break}at=b}}
  const d=room(q.S,E.x-at[0]*STEP,E.y+at[1]*STEP,E.z+at[2]*STEP,.32);return q.out={at:at.map(v=>+(v*STEP).toFixed(2)),sway:Math.max(.012,d-q.gap)}}

// ---- the control: a glass box seen from behind the driver, with a ball in it. The ball goes sideways and up, its shadow on the floor goes sideways and forward
const COL={ink:'#fbfbf7',dim:'#ffffff55',red:'#e0402f'};
export function seatPad(cv,get,set){const c=cv.getContext('2d');let w=0,h=0,hold=null,hot=null;
  const u=v=>[(v[0]-LIM[0][0])/(LIM[0][1]-LIM[0][0])*2-1,(v[1]-LIM[1][0])/(LIM[1][1]-LIM[1][0])*2-1,(v[2]-LIM[2][0])/(LIM[2][1]-LIM[2][0])],back=(i,q)=>i<2?LIM[i][0]+(q+1)/2*(LIM[i][1]-LIM[i][0]):LIM[i][0]+q*(LIM[i][1]-LIM[i][0]);
  const D=.85,CAM=2.1,sc=z=>1/(1+D*z),X=()=>w*.455,Y=()=>h*.90/((CAM+1)-(CAM-1)*sc(1)),hy=()=>h*.045-(CAM-1)*Y()*sc(1),P=(x,y,z)=>[w/2+x*X()*sc(z),hy()+(CAM-y)*Y()*sc(z)];
  const line=(a,col,lw,fill)=>{c.beginPath();a.forEach((q,i)=>c[i?'lineTo':'moveTo'](...P(...q)));if(fill){c.closePath();c.fillStyle=fill;c.fill()}if(col){c.strokeStyle=col;c.lineWidth=lw;c.stroke()}};
  const draw=()=>{const b=cv.clientWidth,k=Math.min(2,devicePixelRatio||1);if(!b)return;w=b;h=cv.clientHeight;if(cv.width!==Math.round(w*k)||cv.height!==Math.round(h*k)){cv.width=Math.round(w*k);cv.height=Math.round(h*k)}c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,w,h);c.lineJoin='round';const[x,y,z]=u(get()),o=u([0,0,0]);
    line([[-1,-1,0],[1,-1,0],[1,-1,1],[-1,-1,1]],null,0,'#ffffff1c');line([[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],null,0,'#7fb4d92e');for(let i=1;i<4;i++){line([[-1+i/2,-1,0],[-1+i/2,-1,1]],'#ffffff2e',1);line([[-1,-1,i/4],[1,-1,i/4]],'#ffffff2e',1)}
    line([[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,1]],COL.dim,1.5);for(const a of[-1,1])for(const e of[-1,1])line([[a,e,0],[a,e,1]],COL.dim,1.5);line([[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0],[-1,-1,0]],COL.dim,1.5);
    // the wheel, to show which way the car points
    {const[a,b]=P(o[0],-.62,.98),R=X()*sc(.98)*.24;c.strokeStyle='#ffffffa0';c.lineWidth=3;c.beginPath();c.ellipse(a,b,R,R*.9,0,0,7);c.stroke();c.lineWidth=2;c.beginPath();c.moveTo(a-R,b);c.lineTo(a+R,b);c.moveTo(a,b);c.lineTo(a,b+R*.9);c.stroke()}
    c.fillStyle='#ffffffc4';c.font='600 14px "Saira Condensed",sans-serif';c.textAlign='center';{const[a,b]=P(0,1,1);c.fillText('Windscreen',a,b+16)}
    // the standard place, and the way down to the floor
    {const[a,b]=P(o[0],-1,o[2]);c.strokeStyle='#ffffff90';c.lineWidth=1.5;c.beginPath();c.moveTo(a-6,b);c.lineTo(a+6,b);c.moveTo(a,b-4);c.lineTo(a,b+4);c.stroke()}
    line([[x,-1,z],[x,y,z]],'#ffffffb0',2);const[fx,fy]=P(x,-1,z),s=sc(z),hs=hold?hold.k:hot;c.beginPath();c.ellipse(fx,fy,21*s,9*s,0,0,7);c.fillStyle=hs==='floor'?COL.ink:'#ffffff70';c.fill();c.strokeStyle=COL.ink;c.lineWidth=2;c.stroke();
    const[bx,by]=P(x,y,z),r=17*s;c.beginPath();c.arc(bx,by,r,0,7);c.fillStyle=COL.red;c.fill();c.lineWidth=hs==='ball'?4:2.5;c.strokeStyle=COL.ink;c.stroke();c.beginPath();c.arc(bx-r*.3,by-r*.35,r*.24,0,7);c.fillStyle='#ffffffb0';c.fill()};
  const at=e=>{const b=VIEW.rect(cv),q=VIEW.pt(e);return[q[0]-b.left,q[1]-b.top]},which=([a,b])=>{const[x,y,z]=u(get()),B=P(x,y,z),F=P(x,-1,z),d=Math.hypot(a-B[0],b-B[1]),f=Math.hypot(a-F[0],(b-F[1])*1.6);return f<d&&f<34?'floor':'ball'};
  cv.addEventListener('pointerdown',e=>{const q=at(e),k=which(q),[x,y,z]=u(get()),B=k==='ball'?P(x,y,z):P(x,-1,z),near=Math.hypot(q[0]-B[0],q[1]-B[1])<34;hold={k,ox:near?B[0]-q[0]:0,oy:near?B[1]-q[1]:0};try{cv.setPointerCapture(e.pointerId)}catch{}move(q);e.preventDefault()});
  const move=q=>{const v=get(),z=u(v)[2],a=q[0]+hold.ox,b=q[1]+hold.oy;if(hold.k==='ball'){const s=sc(z);set([back(0,clamp((a-w/2)/(X()*s),-1,1)),back(1,clamp(CAM-(b-hy())/(Y()*s),-1,1)),v[2]],[1,1,0])}else{const s=clamp((b-hy())/((CAM+1)*Y()),sc(1),1),z2=(1/s-1)/D;set([back(0,clamp((a-w/2)/(X()*s),-1,1)),v[1],back(2,clamp(z2,0,1))],[1,0,1])}};
  cv.addEventListener('pointermove',e=>{const q=at(e);if(hold)return move(q);const k=which(q);if(k!==hot){hot=k;draw()}});for(const n of['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(n,()=>{if(hold){hold=null;draw()}});cv.addEventListener('pointerleave',()=>{hot=null;draw()});
  cv.addEventListener('wheel',e=>{const v=get();set([v[0],v[1],v[2]-Math.sign(e.deltaY)*.02],[0,0,1]);e.preventDefault()},{passive:false});return{draw}}
