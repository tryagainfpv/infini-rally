// The larger city: ground, houses, buildings and street life from cityplan.js. Pure data except cityArt at the end, which draws the viaduct.
import {W,heightBase,roadDist,roadKind,halfW,N,CELL,HALF,HW_ASPH,KEEP} from './world.js';
import {strips,landings,lift} from './deck.js';
import {layLines} from './citylines.js';
import {PLAN} from './cityplan.js';
import {pave,civ,frame,pavements,layHood,levelGround,fence,putDecor,putProp} from './towns.js';
import {pickBuilding,pickHouse,build,buildHouse,ownPick,fits} from './citypick.js';
import {placed} from './citycat.js';
import {STREET} from './cityart.js';
import {viaduct,prep,nearest} from './viaduct.js';
import {dress,lifeArt} from './streetlife.js';
import {clamp,lerp,rng,sstep} from './util.js';
const H=Math.hypot,[OX,OZ]=PLAN.origin,G=PLAN.level;
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
let LV=null,MK=null;const load=()=>{if(LV)return;const a=b64(G.b);LV=new Int16Array(a.buffer);MK=b64(G.m)};
const bil=(A,u,v)=>{const p=clamp((u-G.u0)/G.g,0,G.w-1.001),r=clamp((v-G.v0)/G.g,0,G.h-1.001),i=p|0,j=r|0,a=p-i,b=r-j,k=j*G.w+i;return lerp(lerp(A[k],A[k+1],a),lerp(A[k+G.w],A[k+G.w+1],a),b)};
const MARL_AT=[160,-157];
const inside=(P,u,v)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if(a[1]>v!==b[1]>v&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
// inside the neighbourhoods most of the wild wood has been cut to make room
export const tame=(x,z,c)=>{const u=x-OX,v=z-OZ;return c<.72&&Math.abs(u)<1300&&Math.abs(v)<1000&&zone(u,v)?.use==='house'};
export const zone=(u,v)=>PLAN.districts.find(d=>inside(d.p,u,v));
const cells=f=>{const i0=Math.ceil((OX+G.u0+HALF)/CELL),i1=Math.floor((OX+G.u0+(G.w-1)*G.g+HALF)/CELL),j0=Math.ceil((OZ+G.v0+HALF)/CELL),j1=Math.floor((OZ+G.v0+(G.h-1)*G.g+HALF)/CELL);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)f(j*N+i,i*CELL-HALF-OX,j*CELL-HALF-OZ)};
const world=P=>P.map(p=>[p[0]+OX,p[1]+OZ,p[2]]);
// the ground between the streets, before anything is built on it
export function cityGround(){load();cells((k,u,v)=>{const m=bil(MK,u,v)/255;if(m<=0)return;const g=W.roadD[k]-halfW(W.roadA[k]);W.H[k]=lerp(W.H[k],bil(LV,u,v)/50,m*sstep(KEEP[0],8,g))});
  // the ground under a slab keeps clear of it from its first metres on
  strips.forEach(({L,hw,ramp})=>{const m=ramp?-1.2:.4,E=L[L.length-1].s;for(const q of L){const s=ramp?q.s:Math.min(q.s,E-q.s);if(s>24)continue;const I=Math.round((q.x+HALF)/CELL),J=Math.round((q.z+HALF)/CELL);for(let b=-4;b<=4;b++)for(let a=-4;a<=4;a++){const k=(J+b)*N+I+a,x=(I+a)*CELL-HALF-q.x,z=(J+b)*CELL-HALF-q.z,d=Math.abs(x*q.nx+z*q.nz),f=x*q.tx+z*q.tz;if(Math.abs(f)>1.6||d>hw+m+2)continue;const at=s+(ramp||q.s<E/2?f:-f),top=q.h-.3*sstep(.8,6,at)*(1-sstep(hw+m,hw+m+2,d));if(at>.8&&W.H[k]>top)W.H[k]=top}}});
  // room for the viaduct where it leaves the hillside
  // (the ends of it are cut with the streets)
  const D=strips[0].L;for(const q of D){const r=16,I=Math.round((q.x+HALF)/CELL),J=Math.round((q.z+HALF)/CELL);for(let b=-9;b<=9;b++)for(let a=-9;a<=9;a++){const k=(J+b)*N+I+a,d=H((I+a)*CELL-HALF-q.x,(J+b)*CELL-HALF-q.z);if(d>r)continue;const top=q.h-.35*sstep(0,9,Math.min(q.s,D[D.length-1].s-q.s))+Math.max(0,d-7.5)*.8;if(W.H[k]>top&&W.roadD[k]>halfW(W.roadA[k])+KEEP[0])W.H[k]=top}}}
// a builder that draws nothing, for finding out what a building will need
const NUL={x:null,quad(){},tri(){},v(){},box(){},wall(){},gable(){},hip(){}};
// a house of the catalogue on a plot: chosen against its neighbours, stood on level ground, with drive, path, fences and garden
const BOX={shed:[1.3,1.0,2.2],green:[1.4,1.0,2],tramp:[1.4,1.4,.7],wood:[1.0,.4,1.1]};
function home(){const picks=W.homes=[];return(L,R)=>{const p=pickHouse({x:L.x,z:L.z,w:L.w,d:L.d},picks);picks.push(p);L.pick=p;const I=buildHouse(NUL,p);let u0=1e9,u1=-1e9,w0=1e9,w1=-1e9;for(const[x,z,hx,hz]of I.solids){u0=Math.min(u0,x-hx);u1=Math.max(u1,x+hx);w0=Math.min(w0,z-hz);w1=Math.max(w1,z+hz)}w1=Math.min(w1,-1.2);
    const y=heightBase(...L.to((u0+u1)/2,(w0+w1)/2));levelGround(L,u0-.4,u1+.4,w0-.4,w1+.6,y,5);L.hy=y;L.hw=w1+.3;
    for(const[x,z,hx,hz,h]of I.solids){const[X,Z]=L.to(x,z);W.boxes.push({x:X,z:Z,yaw:L.yaw,hx,hz,y0:y-2,y1:y+h})}for(const[a,b,z]of I.drives)pave(L,a+.12,b-.12,Math.max(z,-14),.9,0);for(const x of I.paths)pave(L,x-.4,x+.4,-I.sb+1,.9,0);
    const K=I.kit;for(const[a,b,x,z,s,q]of K.fences)fence(L,a,b,x,z,s,q);for(const q of K.trees)W.lotTrees.push([...L.to(q.x,q.z),q.s,q.t]);for(const q of K.decor)putDecor(q.k,L,q.x,q.z,q.yaw,q.c,BOX[q.k]?{box:BOX[q.k]}:{});for(const q of K.props)putProp(q.k,...L.to(q.x,q.z),L.yaw+Math.PI/2,q.c);for(const q of K.cars||[])civ(...L.to(q.x,q.z),L.yaw+(q.back?0:Math.PI),q.t,q.c)}}
export function cityThings(){load();const c=W.city,R=rng(60601);c.b2=[];W.sprops=[];c.slabs=[];c.quads=[];c.aprons=[];const Y=heightBase,ES=W.edges.filter(e=>e.st&&e.pts.some(p=>Math.abs(p[0]-OX)<760&&Math.abs(p[1]-OZ)<700||p[0]-OX>0&&p[0]-OX<1100&&Math.abs(p[1]-OZ)<820&&p[1]-OZ>-600));
  layLines();
  // pavements, lamps and houses first: they only need the streets
  const w0=W.walks.length;pavements(ES,R);c.walks=W.walks.splice(w0);
  const deck=prep(world(PLAN.deck.P)),ramps=PLAN.ramps.map(r=>prep(world(r.P))),clear=(x,z,m)=>nearest(deck,x,z)[0]>5.8+m&&ramps.every(L=>nearest(L,x,z)[0]>3.8+m);c.clear=clear;
  W.hoods=layHood(W.edges.filter(e=>e.asph&&e.pts.some(p=>zone(p[0]-OX,p[1]-OZ)?.use==='house')),100,rng(4242),(x,z)=>zone(x-OX,z-OZ)?.use==='house'&&clear(x,z,3),home());
  const landing=c.land=landings.map(A=>[A[0].x,A[0].z]);W.poles=W.poles.filter(p=>!p.lamp||clear(p.x,p.z,.6)&&landing.every(q=>H(q[0]-p.x,q[1]-p.z)>8));W.decor=W.decor.filter(p=>clear(p.x,p.z,1));W.tprops=W.tprops.filter(p=>clear(p.x,p.z,.5));
  // the inner blocks are tarmac from kerb to kerb, with yards and car parks behind the buildings
  const pk=c.park0=[-96,96,-76,76];const byDeck=new Set;for(const q of deck)for(let b=-9;b<=9;b++)for(let a=-9;a<=9;a++)if(a*a+b*b<100)byDeck.add((Math.round((q.z+HALF)/CELL)+b)*N+Math.round((q.x+HALF)/CELL)+a);
  cells((k,u,v)=>{const hw=halfW(W.roadA[k]),g=W.roadD[k]-hw;const nd=byDeck.has(k)?nearest(deck,OX+u,OZ+v)[0]-19:9,sd=Math.min(g-30,nd);if(sd>=3)return;const z=zone(u,v);if(!z||z.use==='house'||z.use==='park')return;
    if(g<=.05){W.roadD[k]=Math.min(W.roadD[k],hw-1.15);return} // kerbs instead of painted edge lines
    {W.roadD[k]=Math.max(1.9,HW_ASPH+sd);W.roadA[k]=1;W.roadS[k]=1536;W.roadT[k]=0}});
  // buildings
  let shop=0;const lt=(u,v,s,t=1)=>W.lotTrees.push([OX+u,OZ+v,s,t]);
  // each plot, then the landmarks nearest the park, then the rest, every one chosen against what already stands around it
  const near=new Map,NK=(a,b)=>Math.floor(a/20)*4096+Math.floor(b/20);for(const e of ES)if(!e.up)for(const p of e.pts){const k=NK(p[0]-OX+2000,p[1]-OZ+2000);(near.get(k)||near.set(k,[]).get(k)).push(p[0],p[1],halfW(e.asph))}
  const gap=(x,z)=>{let m=99;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const L=near.get(NK(x-OX+2000+a*20,z-OZ+2000+b*20));if(L)for(let i=0;i<L.length;i+=3)m=Math.min(m,H(L[i]-x,L[i+1]-z)-L[i+2])}return m};
  const plots=PLAN.plots.map(([u,v,w,d,yaw,use,fl])=>{const x=OX+u,z=OZ+v,C=Math.cos(yaw),S=Math.sin(yaw),side=s=>Math.min(...[2,5].map(b=>gap(x+C*s*(w/2+6)+S*(d/2-b),z-S*s*(w/2+6)+C*(d/2-b)))),l=side(-1),r=side(1);let lo=1e9,hi=-1e9;for(const[a,b]of[[1,1],[1,-1],[-1,1],[-1,-1],[0,1]]){const h=Y(x+C*a*w/2+S*b*d/2,z-S*a*w/2+C*b*d/2);lo=Math.min(lo,h);hi=Math.max(hi,h)}
    return{x,z,u,v,w,d,yaw,use,fl,lo,hi,front:Y(x+S*d/2,z+C*d/2),corner:Math.min(l,r)<1.8?(l<r?'l':'r'):0}});
  const picks=c.picks=[],put=(q,p)=>{q.done=1;p.X=q.x+Math.sin(q.yaw)*q.d/2;p.Z=q.z+Math.cos(q.yaw)*q.d/2;p.yaw=q.yaw;p.y=lerp(q.front,q.hi,.35)+.06;p.lo=q.lo-.8;const K=build(NUL,p),C=Math.cos(q.yaw),S=Math.sin(q.yaw);for(const[a,b,hx,hz,h]of K.solids)W.boxes.push({x:p.X+C*a+S*b,z:p.Z-S*a+C*b,yaw:q.yaw,hx,hz,y0:q.lo-2,y1:p.y+h});c.aprons.push([q.x,q.z,q.yaw,q.w/2,q.d/2,q.use]);picks.push(p)};
  const LM=[['hall',0],['deco',0,18],['bank',0],['exch',0],['office',0],['hotel',0],['store',0],['library',0],['cinema',0],['market',120],['police',90],['fire',120],['church',120],['deco',160,20],['bank',220],['school',260],['cinema',260],['iron',60],['diner',200],['depot',420],['lakeho',0],['stream',0],['stepf',0],['sail',0],['brew',0],['sawmill',0],['wtower',0],['silo',0],['busg',0],['cold',0],['carpark',120],['petrol',320],['motel',300],['walkup',60],['narrow',80]];
  c.marks=[];for(const[id,far,up]of LM){let b=null;for(const q of plots){if(q.done)continue;const lot=up?{...q,fl:up}:q;if(!fits(id,lot,q.use)||['hotel','store','iron','stream'].includes(id)&&!q.corner||up&&(q.use!=='tower'||q.w<20))continue;const D=H(q.u,q.v);if(D<far)continue;let m=1e9;for(const p of picks)if(p.kind==='own')m=Math.min(m,H(p.x-q.x,p.z-q.z)*(p.id===id?.25:1));if(m<34)continue;const sc=D-Math.min(60,m)*.6-Math.min(30,q.w)*1.5;if(!b||sc<b[0])b=[sc,q]}if(!b){c.marks.push([id,null]);continue}const q=b[1];put(q,ownPick(id,up?{...q,fl:up}:q,q.use));c.marks.push([id,Math.round(q.u),Math.round(q.v)])}
  // one plot on the avenue is Marl's Garage: level inside, with a way in from the street
  const MARL=plots.reduce((a,q)=>H(q.u-MARL_AT[0],q.v-MARL_AT[1])<H(a.u-MARL_AT[0],a.v-MARL_AT[1])?q:a);{const q=MARL,X=q.x+Math.sin(q.yaw)*q.d/2,Z=q.z+Math.cos(q.yaw)*q.d/2,y=Y(X,Z),L=frame(X,Z,q.yaw);levelGround(L,-q.w/2,q.w/2,-q.d,.5,y,3);c.marl={...L,y,w:q.w,d:q.d}}
  for(const q of plots)if(!q.done){const p=q===MARL?ownPick('marl',q,q.use):pickBuilding(q.use,q,picks)||pickBuilding('shop',q,picks);if(!p)continue;if(q===MARL)p.mir=0;put(q,p);if(q===MARL){p.y=c.marl.y;p.lo=p.y-.8}}
  // cars: at the kerb, in the yards, and a few on their way somewhere
  // parking bays let into the pavement, two to four cars long, well away from the corners. On an avenue there is room beside the lanes
  c.bays=[];for(const e of ES){if(e.up)continue;const P=e.pts,n=P.length,hw=halfW(e.asph),av=e.asph===2,o=av?hw-1.15:hw+1.2;for(const sd of[1,-1])for(let i=7;i<n-14;){const m=2+Math.floor(R()*3),j=i+m*2+1,u=P[i],w=P[j];i+=m*2+3+Math.floor(R()*R()*14);if(j>n-7)break;const z=zone(u[0]-OX,u[1]-OZ),q=zone(w[0]-OX,w[1]-OZ);if(!z||!q||z.use==='house'||q.use==='house'||R()<.35)continue;const l=H(w[0]-u[0],w[1]-u[1]);if(l<(j-i)*2.6&&l<m*5.6)continue;const tx=(w[0]-u[0])/l,tz=(w[1]-u[1])/l,mid=P[(j+(j-m*2-1))>>1];if(Math.abs((mid[0]-u[0])*tz-(mid[1]-u[1])*tx)>.35)continue;
      const at=k=>{const s=(k+.5)*l/m;return[u[0]+tx*s+tz*sd*o,u[1]+tz*s-tx*sd*o]},free=Array.from({length:m},(_,k)=>at(k)).every(([x,z])=>clear(x,z,1.5)&&!W.poles.some(p=>Math.abs(p.x-x)<4&&H(p.x-x,p.z-z)<2.9)&&!W.boxes.some(b=>Math.abs(b.x-x)<40&&H(b.x-x,b.z-z)<Math.min(b.hx,b.hz)+1.6)&&ES.every(f=>f===e||f.pts.every(p=>H(p[0]-x,p[1]-z)>halfW(f.asph)+5)));if(!free)continue;
      if(!av)c.bays.push([(u[0]+w[0])/2+tz*sd*(hw+1.1),(u[1]+w[1])/2-tx*sd*(hw+1.1),Math.atan2(tx,tz),1.15,l/2]);for(let k=0;k<m;k++)if(R()<.78){const[x,z]=at(k);civ(x,z,Math.atan2(tx,tz)+(sd>0?0:Math.PI)+(R()-.5)*.03,Math.floor(R()*6),R())}}}
  const yard=[];for(let q=0;q<5200;q++){const u=lerp(-600,420,R()),v=lerp(-440,520,R()),z=zone(u,v);if(!z||['house','park','square'].includes(z.use))continue;const x=OX+u,Z=OZ+v,g=Math.round((Z+HALF)/CELL)*N+Math.round((x+HALF)/CELL);if(W.roadD[g]>1.95||!clear(x,Z,3))continue;const by=Math.abs(nearest(deck,x,Z)[0]);if(W.boxes.some(b=>Math.abs(b.x-x)<60&&H(b.x-x,b.z-Z)<Math.max(b.hx,b.hz)+3.2)||by<3.4&&by>0&&0)continue;let ok=true;for(const e of ES){if(!ok)break;for(let i=0;i<e.pts.length;i+=3)if(H(e.pts[i][0]-x,e.pts[i][1]-Z)<halfW(e.asph)+7){ok=false;break}}if(!ok)continue;yard.push([x,Z]);civ(x,Z,(R()<.5?0:Math.PI/2)+(R()-.5)*.06,Math.floor(R()*6),R());if(yard.length>260)break}
  // parked under the viaduct, nose in, on the side away from the ramps
  for(let s=0;s<deck.length-1;s++){const q=deck[s];if(q.h-Y(q.x,q.z)<4.6||R()<.45)continue;for(const sd of[-1,1]){const x=q.x+q.nx*sd*4.7,z=q.z+q.nz*sd*4.7;if(R()<.35||!zone(x-OX,z-OZ)||roadDist(x,z)>1.95||ramps.some(L=>nearest(L,x,z)[0]<7)||W.boxes.some(b=>Math.abs(b.x-x)<30&&H(b.x-x,b.z-z)<(b.hz>4?Math.max(b.hx,b.hz)+2.5:2.6)))continue;const cl=W.walks.length,k=Math.round((z+HALF)/CELL)*N+Math.round((x+HALF)/CELL);if(ES.some(e=>e.pts.some(p=>H(p[0]-x,p[1]-z)<halfW(e.asph)+5)))continue;civ(x,z,Math.atan2(q.nx*sd,q.nz*sd)+Math.PI,Math.floor(R()*6),R())}}
  // the hearts of the biggest blocks are left green, with trees
  for(let q=0;q<9000;q++){const u=lerp(-600,420,R()),v=lerp(-440,520,R()),g=Math.round((OZ+v+HALF)/CELL)*N+Math.round((OX+u+HALF)/CELL);if(W.roadD[g]<33)continue;const z=zone(u,v);if(!z||['house','park','square'].includes(z.use)||!clear(OX+u,OZ+v,3.5)||W.boxes.some(b=>Math.abs(b.x-OX-u)<30&&H(b.x-OX-u,b.z-OZ-v)<Math.max(b.hx,b.hz)+3)||R()<.35)continue;lt(u,v,.55+R()*.5,R()<.75?1:2)}
  // trees along the lake front, on the squares and here and there on the pavement
  for(let u=-430;u<260;u+=11){const v=-462-R()*5;if(clear(OX+u,OZ+v,3))lt(u,v,.75+R()*.35,R()<.7?1:2)}for(let q=0;q<26;q++)lt(-240+R()*82,14+R()*50,.6+R()*.3,1);
  for(const w of c.walks)for(let i=5;i<w.length-3;i+=9){if(R()<.55)continue;const p=w[i],z=zone(p[0]-OX,p[2]-OZ);if(!z||z.use==='house'||z.use==='ware'||!clear(p[0],p[2],2.5)||W.decor.concat(W.tprops).some(q=>Math.abs(q.x-p[0])<4&&H(q.x-lerp(p[0],p[3],.8),q.z-lerp(p[2],p[5],.8))<2.4)||W.poles.some(q=>Math.abs(q.x-p[0])<4&&H(q.x-lerp(p[0],p[3],.8),q.z-lerp(p[2],p[5],.8))<2))continue;W.lotTrees.push([lerp(p[0],p[3],.8),lerp(p[2],p[5],.8),.42+R()*.2,2])}
  // life on the pavements: thickest round the park and along the shops, clear of trees, lamps and parked cars
  const KIT={hotdog:[1.0,1.9,1.1,1.6,1.4],kiosk:[2.0,2.6,2.2,6,9],newsboxes:[.9,1.1,.45,1.2,.35],bin:[.35,.95,.35,.9,.12],bench:[.95,.8,.4,1.4,.45],hydrant:[.25,.7,.25,1.6,.25],postbox:[.35,1.2,.35,1.6,.4],shelter:[2.1,2.4,.9,4,2.2],planter:[.8,.9,.5,3,1.4],bikes:[1.1,1.0,.9,1.6,.7],dumpster:[1.1,1.3,.8,5,4]},stand=(k,x,z,yaw)=>{const[r,h,,brk,m]=KIT[k];W.sprops.push({k,x,z,y:Y(x,z)+(k==='dumpster'?.02:.05),yaw,r:Math.min(r,1.1),h,brk,m,s:Math.floor(R()*50)})};
  // the lists sorted into 32 m squares, so that only what stands near is asked. A list that only grew is carried on with, a new one is begun again
  const sorted=(get,at)=>{let L=null,n=0,M=null;const k=(i,j)=>i*8192+j,f=v=>Math.floor(v/32);return(x,z,q,ok)=>{const A=get();if(A!==L||A.length<n){L=A;n=0;M=new Map}for(;n<A.length;n++){const o=A[n],[a,b]=at(o),K=k(f(a),f(b)),C=M.get(K);if(C)C.push(o);else M.set(K,[o])}for(let i=f(x-q);i<=f(x+q);i++)for(let j=f(z-q);j<=f(z+q);j++){const C=M.get(k(i,j));if(C&&C.some(ok))return true}return false}},xz=o=>[o.x,o.z],
   poleBy=sorted(()=>W.poles,xz),treeBy=sorted(()=>W.lotTrees,o=>o),propBy=sorted(()=>W.sprops,xz),bayBy=sorted(()=>c.bays,o=>o),boxBy=sorted(()=>W.boxes,xz);
  const crowd=(x,z,r)=>poleBy(x,z,r+.5,p=>Math.abs(p.x-x)<5&&H(p.x-x,p.z-z)<r+.5)||treeBy(x,z,r+.6,p=>Math.abs(p[0]-x)<5&&H(p[0]-x,p[1]-z)<r+.6)||propBy(x,z,r+8,p=>Math.abs(p.x-x)<7&&H(p.x-x,p.z-z)<r+(p.w||p.r)+1.2)||bayBy(x,z,16+r+.6,b=>Math.abs(b[0]-x)<16&&H(b[0]-x,b[1]-z)<b[4]+r+.6)||boxBy(x,z,60,b=>Math.abs(b.x-x)<30&&(q=>Math.abs(q[0])<b.hx+r*.5&&Math.abs(q[1])<b.hz+r*.5)([(b.x-x)*Math.cos(b.yaw)-(b.z-z)*Math.sin(b.yaw),(b.x-x)*Math.sin(b.yaw)+(b.z-z)*Math.cos(b.yaw)]));
  for(const w of c.walks)for(let i=3;i<w.length-3;i+=2){const p=w[i],u=p[0]-OX,v=p[2]-OZ,z=zone(u,v),pd=Math.max(Math.abs(u)-96,Math.abs(v)-76),byPark=pd<14;if(!z&&!byPark||z?.use==='house')continue;if(R()>(byPark?.62:({old:.30,shop:.30,tower:.26,lake:.22}[z?.use]||.05)))continue;const pool=byPark?['hotdog','kiosk','newsboxes','bin','bin','bench','bench','bench','planter','bikes','postbox','hydrant']:z.use==='ware'||z.use==='mill'?['bin','hydrant']:['bin','bin','newsboxes','bench','planter','hydrant','postbox','bikes','shelter','bench','hotdog'],k=pool[Math.floor(R()*pool.length)],r=KIT[k][0];if(k==='hotdog'&&W.sprops.some(q=>q.k==='hotdog'&&H(q.x-p[0],q.z-p[2])<(byPark?70:260))||k==='kiosk'&&W.sprops.some(q=>q.k==='kiosk'&&H(q.x-p[0],q.z-p[2])<95)||k==='shelter'&&W.sprops.some(q=>q.k==='shelter'&&H(q.x-p[0],q.z-p[2])<180))continue;
    const f=k==='kiosk'?.95:.62,x=lerp(p[0],p[3],f),Z=lerp(p[2],p[5],f);if(!clear(x,Z,1.5)||gap(x,Z)<.35||crowd(x,Z,r))continue;const dx=p[3]-p[0],dz=p[5]-p[2];stand(k,x,Z,Math.atan2(dx,dz)+(byPark&&k==='bench'||k==='shelter'?Math.PI:0))}
  // bins behind the shops
  for(const q of plots){if(!['old','shop','tower','lake'].includes(q.use)||R()<.62)continue;const C=Math.cos(q.yaw),S=Math.sin(q.yaw),a=(R()-.5)*(q.w-4),b=-q.d/2-1.4,x=q.x+C*a+S*b,z=q.z-S*a+C*b;if(gap(x,z)<2||crowd(x,z,1.2)||!clear(x,z,2))continue;stand('dumpster',x,z,q.yaw+Math.PI)}
  // the park, as it is today
  {c.park=pk;const lamp=(u,v,yaw)=>{const x=OX+u,z=OZ+v;W.poles.push({x,z,y:Y(x,z),yaw,lamp:1})};W.boxes.push({x:OX,z:OZ,yaw:0,hx:2.1,hz:2.1,y0:c.h-1,y1:c.h+19});for(let q=0;q<90;q++){const u=lerp(pk[0],pk[1],R()),v=lerp(pk[2],pk[3],R());if(Math.abs(u)<6||Math.abs(v)<6||H(u,v)<24||Math.abs(Math.abs(u)*.79-Math.abs(v))<5)continue;lt(u,v,.7+R()*.55,R()<.25?2:1)}for(let q=0;q<8;q++){const t=q/8*6.283+.39;W.decor.push({k:'bench',x:OX+Math.cos(t)*15,z:OZ+Math.sin(t)*15,y:c.h,yaw:-t-Math.PI/2,c:R()});lamp(Math.cos(t+.39)*19,Math.sin(t+.39)*19,-t)}}
  dress({crowd,gap,clear,stand,ES});
  // nothing stands between the street and the garage doors
  {const L=c.marl,on=(x,z,m=0)=>{const[u,v]=L.uv(x,z);return Math.abs(u)<4.6+m&&v>-1&&v<11+m};W.poles=W.poles.filter(p=>!on(p.x,p.z,.5));W.lotTrees=W.lotTrees.filter(p=>!on(p[0],p[1],1.5));for(const k of['decor','tprops','sprops'])W[k]=W[k].filter(p=>!on(p.x,p.z,.8));c.bays=c.bays.filter(p=>!on(p[0],p[1],3));const gone=W.civ.filter(p=>on(p.x,p.z,2.5));W.civ=W.civ.filter(p=>!gone.includes(p));W.boxes=W.boxes.filter(b=>!gone.some(p=>p.x===b.x&&p.z===b.z))}
}
// ---------------------------------------------------------------- drawing
// deck and ramps. Called once without drawing anything, to know where the piers stand, and once with the real thing
function span(pick,LY){const raw=s=>s.L.map(q=>[q.x,q.z,q.h]),deck=raw(strips[0]),rl=strips.slice(1).map(raw),DL=prep(deck),RL=rl.map(prep),str=(x,z)=>{let m=1e9;for(const e of W.edges){if(e.up)continue;const f=e.pts[e.pts.length>>1];if(H(f[0]-x,f[1]-z)>e.len/2+30)continue;for(const p of e.pts){const d=H(p[0]-x,p[1]-z)-halfW(e.asph);if(d<m)m=d}}return m},base={ground:heightBase,streets:str,pick,LY};
  const out=viaduct(deck,{...base,hw:PLAN.deck.hw,lift:d=>lift(strips[0],d),others:RL.map((L,i)=>({L,hw:PLAN.ramps[i].hw}))}).piers.map(p=>({...p,ramp:0}));rl.forEach((P,i)=>out.push(...viaduct(P,{...base,ramp:1,lift:d=>lift(strips[i+1],d),hw:PLAN.ramps[i].hw,others:[{L:DL,hw:PLAN.deck.hw}]}).piers.map(p=>({...p,ramp:1}))));return out}
export const cityPiers=()=>span(()=>({quad(){}}),{}).map(p=>({x:p.x,z:p.z,yaw:Math.atan2(p.tx,p.tz),hx:p.ramp?.8:1.4,hz:p.ramp?.5:.66,y0:heightBase(p.x,p.z)-1,y1:p.h-1}));
export function cityArt({TG,add,M,LY,ns,pack,slices,chunks}){const far=(me,d)=>{const b=me.geometry.boundingSphere;/* TG.build() worked it out */chunks.push({me,x:b.center.x+me.position.x,z:b.center.z+me.position.z,r:b.radius,far:d})};
  // the city is gathered in plain float buffers, not number lists: a third of the memory while loading
  class Buf{constructor(){this.a=new Float32Array(6144);this.length=0}push(x,y,z){const n=this.length;if(n+3>this.a.length){const b=new Float32Array(this.a.length*2);b.set(this.a);this.a=b}this.a[n]=x;this.a[n+1]=y;this.a[n+2]=z;this.length=n+3}}
  class Cell extends TG{constructor(){super();this.p=new Buf;this.c=new Buf;this.u=new Buf}build(){for(const k of['p','c','u'])this[k]=this[k].a.slice(0,this[k].length);const g=super.build();this.p=this.c=this.u=null;return g}}
  const cs=new Map,pick=(x,z,h='')=>{const k=h+Math.floor((x-OX)/120)+'_'+Math.floor((z-OZ)/120);let t=cs.get(k);if(!t)cs.set(k,t=Object.assign(new Cell,{ox:x,oz:z,x:null,low:h}));return t},P=(t,p)=>[p[0]-t.ox,p[1],p[2]-t.oz],c=W.city,Y=heightBase;
  // everything below is worked out in world metres; each cell keeps its own origin
  const wrap=(x,z,h)=>{const t=pick(x,z,h);if(!t.x)t.x=p=>[p[0]-t.ox,p[1],p[2]-t.oz];return t};
  for(const r of c.walks){let s=0;for(let i=0;i<r.length-1;i++){const a=r[i],b=r[i+1],t=wrap(a[0],a[2]),l=H(b[0]-a[0],b[2]-a[2]),h=.035,A=[a[0],a[1]+h,a[2]],B=[b[0],b[1]+h,b[2]],C=[b[3],b[4]+h,b[5]],E=[a[3],a[4]+h,a[5]];t.quad(A,B,C,E,[.78,.77,.73],LY.pave,s/2,0,(s+l)/2,.7);const k=p=>[p[0],p[1]-.16,p[2]];t.quad(k(A),k(B),B,A,[.86,.85,.80],LY.plain);s+=l}}
  // paving from the pavement up to the doors, following the ground
  for(const[x,z,yaw,w,d,use]of c.aprons){if(use==='ware')continue;const C=Math.cos(yaw),S=Math.sin(yaw),t=wrap(x,z),n=Math.max(1,Math.round(w/5)),e=use==='tower'?4.4:use==='lake'?4.0:use==='mill'?3.0:2.6,Q=(a,b)=>{const X=x+C*a+S*b,Z=z-S*a+C*b;return[X,Y(X,Z)+.06,Z]};for(let i=0;i<n;i++){const a=-w+i*2*w/n,b=a+2*w/n;t.quad(Q(a,d+e-1.1),Q(b,d+e-1.1),Q(b,d-.3),Q(a,d-.3),[.74,.73,.69],LY.pave,a/2,0,b/2,e/2)}}
  for(const[x,z,yaw,w,l]of c.bays){const C=Math.cos(yaw),S=Math.sin(yaw),t=wrap(x,z),n=Math.max(1,Math.round(l/3)),Q=(a,b,y)=>{const X=x+C*a+S*b,Z=z-S*a+C*b;return[X,Y(X,Z)+y,Z]};for(let i=0;i<n;i++){const b0=-l+i*2*l/n,b1=b0+2*l/n;t.quad(Q(-w,b1,.062),Q(w,b1,.062),Q(w,b0,.062),Q(-w,b0,.062),[.43,.44,.46],LY.tar,0,b0/4,w/2,b1/4)}for(let i=0;i<=Math.round(l/2.9);i++){const b=-l+i*2*l/Math.round(l/2.9);t.quad(Q(-w,b+.05,.075),Q(w,b+.05,.075),Q(w,b-.05,.075),Q(-w,b-.05,.075),[.9,.9,.86],LY.plain)}}
  // painted lines: a hand's breadth of white or yellow that follows the ground
  for(const[x0,z0,x1,z1,w,col]of c.lines){const l=H(x1-x0,z1-z0)||1,nx=(z1-z0)/l*w,nz=-(x1-x0)/l*w,Q=(x,z)=>[x,Y(x,z)+.028,z],K=col?[.86,.66,.20]:[.90,.89,.83],n=w<.19&&l<2.9?1:Math.ceil(l/2);for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,ax=lerp(x0,x1,a),az=lerp(z0,z1,a),bx=lerp(x0,x1,b),bz=lerp(z0,z1,b);wrap(ax,az).quad(Q(ax+nx,az+nz),Q(ax-nx,az-nz),Q(bx-nx,bz-nz),Q(bx+nx,bz+nz),K,LY.plain)}}c.lines=null;
  lifeArt((x,z)=>wrap(x,z,'L'));
  // promenade and square
  {const F=(u0,u1,v0,v1,col,l,s)=>{for(let u=u0;u<u1;u+=8)for(let v=v0;v<v1;v+=8){const Q=(a,b)=>{const X=OX+Math.min(a,u1),Z=OZ+Math.min(b,v1);return[X,Y(X,Z)+.055,Z]},t=wrap(OX+u,OZ+v);t.quad(Q(u,v+8),Q(u+8,v+8),Q(u+8,v),Q(u,v),col,l,u/s,v/s,(u+8)/s,(v+8)/s)}};F(-250,-150,10,72,[.80,.78,.72],LY.pave,4)}
  // the buildings, a block at a time
  for(const p of c.picks){const t=wrap(p.X,p.Z),v=placed(t,{x:p.X,y:p.y,z:p.Z,yaw:p.yaw}),g=p.lo-p.y;if(p.y-p.lo>.95)v.box(0,g/2+.02,-p.d/2,p.w/2-.06,-g/2,p.d/2-.06,[.64,.62,.57],LY.stone);build(v,p)}
  // houses and their drives, which follow the ground down to the street
  for(const h of W.hoods)for(const L of h.lots){const t=wrap(L.x,L.z,'h'),c0=Math.cos(L.yaw),s0=Math.sin(L.yaw),v=placed(t,{x:0,z:0}),Q=t.quad.bind(t),x0=t.x;t.x=q=>{const X=L.x+c0*q[0]+s0*q[2],Z=L.z-s0*q[0]+c0*q[2];return x0([X,q[1]+(q[2]>L.hw?Y(X,Z)+.03:L.hy),Z])};
    t.quad=(a,b,e,d,col,l=0,u0=0,v0=0,u1=1,v1=1)=>{if(Math.max(a[1],b[1],e[1],d[1])<.13&&Math.max(a[2],b[2],e[2],d[2])>L.hw){const A=Math.abs(a[2]-b[2]),B=Math.abs(a[2]-d[2]),n=Math.ceil(Math.max(A,B)/1.1),m=(p,q,k)=>[0,1,2].map(i=>lerp(p[i],q[i],k));if(n>1){for(let i=0;i<n;i++){const k=i/n,j=(i+1)/n;A>B?Q(m(a,b,k),m(a,b,j),m(d,e,j),m(d,e,k),col,l,lerp(u0,u1,k),v0,lerp(u0,u1,j),v1):Q(m(a,d,k),m(b,e,k),m(b,e,j),m(a,d,j),col,l,u0,lerp(v0,v1,k),u1,lerp(v0,v1,j))}return}}Q(a,b,e,d,col,l,u0,v0,u1,v1)};
    buildHouse(t,L.pick);delete t.quad;t.x=x0}
  // pavement life keeps its own meshes, because it can be knocked over
  {const sm=new Map,sl=slices.sprop=[];W.sprops.forEach((o,i)=>{const k=Math.floor(o.x/140)+'_'+Math.floor(o.z/140);let g=sm.get(k);if(!g)sm.set(k,g={t:Object.assign(new TG,{ox:o.x,oz:o.z,x:null}),at:[]});const t=g.t,a=t.p.length;STREET[o.k==='bikes'?'bikes':o.k](placed(t,{x:o.x,y:o.y,z:o.z,yaw:o.yaw}),{seed:o.s});g.at.push([i,a,t.p.length])});for(const g of sm.values()){const me=add(pack(g.t.build()),M,0,0,0,true,true);g.t.p=g.t.c=g.t.u=null;far(me,320);for(const[i,a,b]of g.at)sl[i]=[a,b,me]}}
  // the viaduct
  let tris=0;c.piers=span(wrap,LY);
  for(const t of cs.values())if(t.p.length){t.x=null;tris+=t.p.length/9;const me=add(pack(t.build()),M,t.ox,0,t.oz);far(me,t.low==='L'?560:t.low?1100:2600)}c.artTris=tris}
