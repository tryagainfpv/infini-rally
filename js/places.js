// The city, the airfield and the drift park: where every street block, runway, hangar and kerb goes. Pure data. placeart.js draws it.
import {W,heightBase,roadDist,roadKind,halfW,N,CELL,HALF,HW_ASPH} from './world.js';
import {pave,civ,frame} from './towns.js';
import {clamp,lerp,rng,sstep} from './util.js';
const H=Math.hypot;
export const CU=[-300,-200,-100,0,100,200,300],CV=[-240,-160,-80,0,80,160,240];
// a site as a frame that pave() and the others understand
const fr=o=>({x:o.x,z:o.z,yaw:o.yaw,to:o.to,uv:o.uv});
const cells=(o,m,f)=>{const r=o.far+m,i0=Math.max(0,Math.floor((o.x-r+HALF)/CELL)),i1=Math.min(N-1,Math.ceil((o.x+r+HALF)/CELL)),j0=Math.max(0,Math.floor((o.z-r+HALF)/CELL)),j1=Math.min(N-1,Math.ceil((o.z+r+HALF)/CELL));for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=i*CELL-HALF,z=j*CELL-HALF;if(o.out(x,z)<=m){const[u,v]=o.uv(x,z);f(j*N+i,u,v,x,z)}}};
const box=(o,u,v,hx,hz,h,q={})=>{const[x,z]=o.to(u,v),b={x,z,yaw:o.yaw+(q.yaw||0),hx,hz,y0:o.h-1,y1:o.h+h};W.boxes.push(b);return b};
// distance to a line of points, for tracks and taxiways
const seg=(u,v,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((u-a[0])*dx+(v-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return H(u-a[0]-dx*t,v-a[1]-dz*t)};
const pathDist=(P,u,v)=>{let m=1e9;for(let i=0;i<P.length-1;i++){const d=seg(u,v,P[i],P[i+1]);if(d<m)m=d}return m};
const rect=(u,v,a,b,c,d)=>{const x=Math.max(a-u,u-b),y=Math.max(c-v,v-d);return x>0&&y>0?H(x,y):Math.max(x,y)};
// tarmac wherever sd is below zero, joined to whatever road is already there
const lay=(o,sdf,m=20)=>cells(o,m,(k,u,v)=>{const s=sdf(u,v);if(s>3)return;const g=W.roadD[k]-halfW(W.roadA[k]);if(s<g){W.roadD[k]=Math.max(1.9,HW_ASPH+s);W.roadA[k]=1;W.roadS[k]=1536;W.roadT[k]=0}});
const level=(o,edge)=>cells(o,edge,(k,u,v,x,z)=>{const g=W.roadD[k]-halfW(W.roadA[k]),d=o.out(x,z);W.H[k]=lerp(o.h,W.H[k],Math.max(sstep(0,edge,d),d>0?1-sstep(.5,7,g):0))});
export const spline=(P,n=9)=>{const o=[],m=P.length;for(let i=0;i<m;i++){const a=P[(i+m-1)%m],b=P[i],c=P[(i+1)%m],d=P[(i+2)%m];for(let q=0;q<n;q++){const t=q/n;o.push([0,1].map(k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])))))}}o.push(o[0].slice());return o};
// ---------------------------------------------------------------- ground, before the towns are laid out
export function placeGround(){
  const c=W.city,a=W.air,d=W.drift;level(c,60);level(a,40);level(d,30);
  // city blocks run right up to the kerb, so the road's own edge line falls on the join
  const F=fr(c);for(let i=0;i<6;i++)for(let j=0;j<6;j++){if(i===0&&j===0||i===5&&j===5||(i===2||i===3)&&(j===2||j===3))continue;pave(F,CU[i]+HW_ASPH,CU[i+1]-HW_ASPH,CV[j]+HW_ASPH,CV[j+1]-HW_ASPH,1)}
  // airfield: runway, taxiway, four links, apron, and the road in from both gates
  a.rw={u0:-560,u1:560,v:-30,w:15};const links=[-545,-180,180,545];a.links=links;
  lay(a,(u,v)=>Math.min(rect(u,v,-560,560,-45,-15),rect(u,v,-552.5,552.5,42.5,57.5),...links.map(q=>rect(u,v,q-7.5,q+7.5,-20,50)),rect(u,v,-270,270,54,126),rect(u,v,-333.6,-326.4,50,194),rect(u,v,426.4,433.6,50,194),rect(u,v,-330,430,166.4,173.6),rect(u,v,-60,120,150,170)));
  // drift park
  d.line=spline([[-118,84],[-30,80],[58,84],[128,74],[158,28],[118,-14],[66,-6],[30,-34],[8,-78],[-48,-104],[-112,-96],[-154,-54],[-120,-8],[-72,18],[-104,46],[-150,56],[-156,78]]);d.hw=6.5;d.pad={u:118,v:-92,r:31};
  d.lanes=[[[-120,152],[-120,122],[-96,108],[-70,84]],[[192,60],[176,60],[150,50]],[[118,-92],[104,-40],[96,-12]]];
  lay(d,(u,v)=>Math.min(pathDist(d.line,u,v)-d.hw,H(u-d.pad.u,v-d.pad.v)-d.pad.r,rect(u,v,-100,110,100,134),...d.lanes.map(L=>pathDist(L,u,v)-4.2)));
}
// ---------------------------------------------------------------- buildings and everything solid
export function placeThings(){
  const R=rng(60601),c=W.city,a=W.air,d=W.drift;c.blocks=[];c.b2=[];c.slabs=[];c.quads=[];const Y=heightBase;
  const lamp=(o,u,v,yaw)=>{const[x,z]=o.to(u,v);W.poles.push({x,z,y:Y(x,z),yaw:o.yaw+yaw,lamp:1})},tree=(o,u,v,s,t=1)=>W.lotTrees.push([...o.to(u,v),s,t]);
  // one building: u, v is its middle, f which way it faces (0 is +v)
  const put=(u,v,hx,hz,fl,kind,f,o={})=>{const h=fl*3.2+(kind==='tower'?1.6:.9),turn=f===Math.PI/2||f===-Math.PI/2;box(c,u,v,turn?hz:hx,turn?hx:hz,h);c.b2.push({u,v,hx,hz,fl,h,kind,f,r:R(),q:R(),s:R(),...o})};
  let shopN=0;
  for(let i=0;i<6;i++)for(let j=0;j<6;j++){if(i===0&&j===0||i===5&&j===5)continue;const u0=CU[i]+HW_ASPH,u1=CU[i+1]-HW_ASPH,v0=CV[j]+HW_ASPH,v1=CV[j+1]-HW_ASPH,um=(u0+u1)/2,vm=(v0+v1)/2,far=H(um/300,vm/240),park=(i===2||i===3)&&(j===2||j===3);if(park)continue;
    c.slabs.push([u0+.42,u1-.42,v0+.42,v1-.42]);const r=R(),core=(i>=1&&i<=4)&&(j>=1&&j<=4);
    // lamps, trees and bins along the kerb
    for(let q=0;q<4;q++){const u=lerp(u0+12,u1-12,q/3);lamp(c,u,v0+1.2,Math.PI);lamp(c,u,v1-1.2,0)}for(const v of[v0+20,v1-20]){lamp(c,u0+1.2,v,-Math.PI/2);lamp(c,u1-1.2,v,Math.PI/2)}
    if(core)for(let q=0;q<4;q++)for(const[v]of[[v0+1.7],[v1-1.7]])if(R()<.6)tree(c,lerp(u0+18,u1-18,q/3)+4,v,.5+R()*.2,2);
    if(i===4&&j===4||i===1&&j===0){ // open car park, a good place to practise
      c.quads.push(['lot',u0+4,u1-4,v0+4,v1-4]);for(const v of[v0+9,vm-3,vm+3,v1-9])for(let u=u0+8;u<u1-8;u+=2.75)if(R()<.4)civ(...c.to(u+1.37,v),c.yaw+(R()<.5?0:Math.PI)+(R()-.5)*.05,Math.floor(R()*6),R());continue}
    if(i===5&&j<3||j===5&&i<2||i===0&&j===5){ // sheds and workshops on the edge
      put(u0+22,vm,24,16,2+(R()<.4),'ware',Math.PI/2);put(u1-20,vm-15,13,14,2,'ware',-Math.PI/2);put(u1-20,vm+15,13,14,2,'ware',-Math.PI/2);for(let q=0;q<3;q++)civ(...c.to(um+(R()-.5)*3,v0+14+q*18),c.yaw,3+Math.floor(R()*3),R());continue}
    if(core&&(far<.62||r<.35)){ // towers, set back on a forecourt
      const n=R()<.5?2:3,w=(u1-u0-10)/n;for(let q=0;q<n;q++)for(const s of[-1,1]){if(R()<.14){c.quads.push(['court',u0+5+w*q+2,u0+5+w*(q+1)-2,s<0?v0+4:vm+3,s<0?vm-3:v1-4]);for(let k=0;k<3;k++)tree(c,u0+5+w*(q+.25+k*.25),s<0?v0+18:v1-18,.7,1);continue}const fl=6+Math.floor(R()*R()*16),hx=w/2-2.2,hz=11+R()*2.4;put(u0+5+w*(q+.5),s<0?v0+4.6+hz:v1-4.6-hz,hx,hz,fl,'tower',s<0?Math.PI:0)}continue}
    // flats over shops, shoulder to shoulder, with a yard behind
    const n=4,w=(u1-u0-8)/n;for(let q=0;q<n;q++)for(const s of[-1,1]){const fl=2+Math.floor(R()*(core?4:3)),hz=8.5+R()*1.5;put(u0+4+w*(q+.5),s<0?v0+3.2+hz:v1-3.2-hz,w/2-.02,hz,fl,'flat',s<0?Math.PI:0,{shop:core||R()<.4?shopN++%8:-1})}
    for(let q=0;q<4;q++)if(R()<.7)civ(...c.to(u0+12+q*21,vm+(R()-.5)*4),c.yaw+Math.PI/2,Math.floor(R()*6),R())}
  // cars at the kerb
  for(let i=0;i<6;i++)for(let j=1;j<6;j++)for(const s of[1,-1])for(let u=CU[i]+16;u<CU[i+1]-16;u+=6.4){if((i===2||i===3)&&j===3||R()>.24)continue;civ(...c.to(u,CV[j]+s*4.75),c.yaw+s*Math.PI/2+(R()-.5)*.05,[0,1,2,0,1,5,3][Math.floor(R()*7)],R())}
  // the park: paths, trees, a pond of paving with a clock tower, benches
  {const Pk=[-96,96,-76,76];c.park=Pk;box(c,0,0,2.1,2.1,19);for(let q=0;q<90;q++){const u=lerp(Pk[0],Pk[1],R()),v=lerp(Pk[2],Pk[3],R());if(Math.abs(u)<6||Math.abs(v)<6||H(u,v)<24||Math.abs(Math.abs(u)*.79-Math.abs(v))<5)continue;tree(c,u,v,.7+R()*.55,R()<.25?2:1)}for(let q=0;q<8;q++){const t=q/8*6.283+.39;W.decor.push({k:'bench',x:c.to(Math.cos(t)*15,Math.sin(t)*15)[0],z:c.to(Math.cos(t)*15,Math.sin(t)*15)[1],y:c.h,yaw:c.yaw-t-Math.PI/2,c:R()});lamp(c,Math.cos(t+.39)*19,Math.sin(t+.39)*19,-t)}}
  // ---- airfield
  a.b=[];const bd=(k,u,v,hx,hz,h,o={})=>{a.b.push({k,u,v,hx,hz,h,r:R(),...o})};
  // hangars you can drive into: three walls and a roof
  for(const[u,hx]of[[-205,24],[-140,17]]){bd('hangar',u,142,hx,16,hx*.36+5);box(a,u-hx,142,.35,16,11);box(a,u+hx,142,.35,16,11);box(a,u,158,hx,.35,11)}
  bd('terminal',22,139,42,9,8.4);box(a,22,139,42,9,8.4);bd('tower',84,138,4.2,4.2,24);box(a,84,138,4.2,4.2,24);bd('fire',150,140,15,10,6.4);box(a,150,140,15,10,6.4);bd('office',-70,143,14,7,4);box(a,-70,143,14,7,4);
  for(let q=0;q<3;q++){bd('tank',206+q*13,142,4.6,4.6,7.5);box(a,206+q*13,142,4,4,7.5)}bd('radar',300,140,1.4,1.4,11);box(a,300,140,1.4,1.4,11);bd('sock',-300,-62,.2,.2,6);bd('sock',330,-62,.2,.2,6);
  a.planes=[];const plane=(k,u,v,y,c0)=>{a.planes.push({k,u,v,yaw:y,c:c0});const z=k==='twin'?[1.5,8.5,4]:[.75,3.6,2.4];box(a,u,v,z[0],z[1],z[2],{yaw:y});box(a,u,v,k==='twin'?10.5:4.9,.8,k==='twin'?3.6:2.4,{yaw:y})};
  for(let q=0;q<5;q++)plane('light',-92+q*15,96+((q*7)%3),Math.PI+(R()-.5)*.2,q);plane('light',-205,143,Math.PI,5);plane('twin',40,92,Math.PI/2+.02,1);plane('twin',150,88,Math.PI*.75,3);
  for(let q=0;q<14;q++)if(R()<.7)civ(...a.to(-54+q*12.4+R(),157.5),a.yaw+(R()<.5?0:Math.PI),Math.floor(R()*6),R());for(const u of[-250,-110,10,130,250])lamp(a,u,127.5,Math.PI);
  for(let u=-320;u<=420;u+=74)lamp(a,u,176,Math.PI);
  // wire fence round the field, open at the gates
  {const b=[-612,612,-82,184],P=[[b[0],b[2]],[b[1],b[2]],[b[1],b[3]],[b[0],b[3]],[b[0],b[2]]];for(let i=0;i<4;i++){const p=P[i],q=P[i+1],n=Math.round(H(q[0]-p[0],q[1]-p[1])/4);for(let k=0;k<n;k++){const A=a.to(lerp(p[0],q[0],k/n),lerp(p[1],q[1],k/n)),B=a.to(lerp(p[0],q[0],(k+1)/n),lerp(p[1],q[1],(k+1)/n));if(Math.min(roadDist(...A),roadDist(...B))<halfW(1)+2.4)continue;W.fences.push({x:A[0],z:A[1],y:Y(...A),nx:B[0],nz:B[1],ny:Y(...B)})}}}
  // ---- drift park
  const prop=(kind,u,v,r,h,m,tip)=>{const[x,z]=d.to(u,v);W.props.push({kind,x,z,y:Y(x,z),r,h,m,yaw:R()*6.28,c:R(),tip:!!tip})};d.kerbs=[];
  {const P=d.line,n=P.length-1;let last=[0,-99];for(let i=0;i<n;i++){const a0=P[(i+n-3)%n],b0=P[i],c0=P[(i+3)%n],u=Math.atan2(b0[0]-a0[0],b0[1]-a0[1]),v=Math.atan2(c0[0]-b0[0],c0[1]-b0[1]);let k=v-u;if(k>Math.PI)k-=6.2832;if(k<-Math.PI)k+=6.2832;const l=H(c0[0]-a0[0],c0[1]-a0[1])||1,nx=(c0[1]-a0[1])/l,nz=-(c0[0]-a0[0])/l,sg=k>0?1:-1,q=P[(i+1)%n],rad=H(b0[0]-a0[0],b0[1]-a0[1])/Math.max(1e-3,Math.abs(k));
      if(rad<62){for(const s of[sg,-sg])d.kerbs.push([b0,q,s*nx,s*nz]);
        // clipping points on the inside, tyres on the outside
        if(rad<40&&i-last[0]>7){last=[i];for(let e=0;e<3;e++)prop('cone',b0[0]+nx*sg*(d.hw-.6-e*.1)+(c0[0]-b0[0])/l*e*1.6*2,b0[1]+nz*sg*(d.hw-.6)+(c0[1]-b0[1])/l*e*3.2,.2,.6,.05)}
        for(const o of[0,.5]){const x=lerp(b0[0],q[0],o)-nx*sg*(d.hw+5.4),z=lerp(b0[1],q[1],o)-nz*sg*(d.hw+5.4);if(pathDist(P,x,z)>d.hw+4&&!d.lanes.some(L=>pathDist(L,x,z)<7)&&H(x-d.pad.u,z-d.pad.v)>d.pad.r+3)prop('stack',x,z,.38,.75,.55)}}}}
  for(let q=0;q<10;q++){const t=q/10*6.283;prop('cone',d.pad.u+Math.cos(t)*9,d.pad.v+Math.sin(t)*9,.2,.6,.05)}prop('drum',d.pad.u,d.pad.v,.32,.9,.45);
  d.b=[];const db=(k,u,v,hx,hz,h,o={})=>{d.b.push({k,u,v,hx,hz,h,r:R(),...o});box(d,u,v,hx,hz,h)};db('pits',5,140,34,4.5,4.2);db('stand',-35,64,17,3.2,2.6,{f:0});db('stand',12,64,17,3.2,2.6,{f:0});for(const[u,v,q]of[[74,141,0],[88,141,1],[-66,141,2],[-82,140,3],[178,-60,4],[-178,20,5]])db('box',u,v,6.1,1.25,q%2?5.2:2.6,{c:q});
  d.lights=[[-60,96],[40,96],[150,90],[165,-40],[70,-50],[-20,-70],[-80,-60],[-165,-10]].map(([u,v])=>{const[x,z]=d.to(u,v);W.poles.push({x,z,y:Y(x,z),yaw:d.yaw,tall:1,lean:0});return[u,v]});
  for(let q=0;q<9;q++)civ(...d.to(-76+q*9+(R()-.5),126),d.yaw+Math.PI*(R()<.5),[0,1,2,3,5][Math.floor(R()*5)],R());
}
// ---------------------------------------------------------------- lines that races, AI drivers and the map can use
export function placeLines(){
  const Y=heightBase,mk=t=>({node:(u,v)=>{const p=t.to(u,v);W.nodes.push({x:p[0],z:p[1],h:Y(...p),e:[]});return W.nodes.length-1},line:(P,a,b)=>{const L=[];let len=0;for(let i=0;i<P.length-1;i++){const p=P[i],q=P[i+1],d=H(q[0]-p[0],q[1]-p[1]),n=Math.max(1,Math.round(d/3));for(let k=0;k<n;k++){const w=t.to(lerp(p[0],q[0],k/n),lerp(p[1],q[1],k/n));L.push([w[0],w[1],Y(...w)])}len+=d}const e=t.to(...P.at(-1));L.push([e[0],e[1],Y(...e)]);const id=W.edges.length;W.edges.push({a,b,asph:1,pts:L,len,site:1});W.nodes[a].e.push(id);W.nodes[b].e.push(id)}});
  const gate=(o,kind,u,v)=>{const[x,z]=o.to(u,v);let b=null;W.nodes.forEach((n,i)=>{if(n.sg!==kind)return;const d=H(n.x-x,n.z-z);if(!b||d<b[0])b=[d,i]});return b&&b[0]<25?b[1]:-1};
  {const a=W.air,{node,line}=mk(a),A=node(-545,-30),B=node(545,-30),C=node(-545,50),D=node(545,50),E=node(-180,-30),F=node(180,-30),I=node(-180,50),J=node(180,50),K=node(-330,50),L=node(430,50),S=node(-330,170),T=node(430,170);
    line([[-545,-30],[-180,-30]],A,E);line([[-180,-30],[180,-30]],E,F);line([[180,-30],[545,-30]],F,B);line([[-545,50],[-330,50]],C,K);line([[-330,50],[-180,50]],K,I);line([[-180,50],[180,50]],I,J);line([[180,50],[430,50]],J,L);line([[430,50],[545,50]],L,D);
    line([[-545,-30],[-545,50]],A,C);line([[545,-30],[545,50]],B,D);line([[-180,-30],[-180,50]],E,I);line([[180,-30],[180,50]],F,J);line([[-330,50],[-330,170]],K,S);line([[430,50],[430,170]],L,T);line([[-330,170],[430,170]],S,T);
    for(const[u,n]of[[-330,S],[430,T]]){const g=gate(a,'air',u,190);if(g>=0)line([[u,190],[u,170]],g,n)}a.cps=[a.to(-300,-30),a.to(300,-30),a.to(300,50),a.to(-300,50)]}
  {const d=W.drift,{node,line}=mk(d),P=d.line,n=P.length-1,near=(u,v)=>P.slice(0,n).reduce((b,p,i)=>H(p[0]-u,p[1]-v)<H(P[b][0]-u,P[b][1]-v)?i:b,0),i0=near(-70,84),i1=near(150,50),i2=Math.floor((i1+n+i0)/2)%n,arc=(a,b)=>{const o=[];for(let i=a;;i=(i+1)%n){o.push(P[i]);if(i===b)break}return o};
    const A=node(...P[i0]),B=node(...P[i1]),C=node(...P[i2]);line(arc(i0,i1),A,B);line(arc(i1,i2),B,C);line(arc(i2,i0),C,A);for(const[u,v,L,q]of[[-120,150,d.lanes[0],[A,P[i0]]],[190,60,d.lanes[1],[B,P[i1]]]]){const g=gate(d,'drift',u,v);if(g>=0)line([[u,v],...L.slice(1,-1),q[1]],g,q[0])}
    d.cps=[P[i0],P[i1],P[i2]].map(p=>d.to(...p))}
}
