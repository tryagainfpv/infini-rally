// The larger city as data. Streets, districts, the viaduct and its ramps are written down here in the city's own axes (u to the left of
// the in-game map, v up; u = x - city.x, v = z - city.z). Running it works out junctions, ground levels, deck heights, building plots
// and an automatic check, and writes tools/out/city-plan.json. Nothing in js/ is touched.   node tools/city-plan.mjs [-q]
import fs from 'fs';import {survey,W,unpackRoads,HW_ASPH,HW_RING} from '../js/world.js';import {ROADS} from '../js/roads.js';import {clamp,lerp,sstep,rng} from '../js/util.js';
const H=Math.hypot,TAU=Math.PI*2,quiet=process.argv.includes('-q');
const SV=survey();unpackRoads(ROADS);const C=W.city,ground=(u,v)=>SV.ch(C.x+u,C.z+v),Y0=C.h;
// ---------------------------------------------------------------- the plan, by hand
export const HW={ave:HW_RING,street:HW_ASPH,lane:HW_ASPH,hill:HW_ASPH,track:2.8,main:HW_ASPH,dirt:2.8,deck:5.4,ramp:3.4};
const RULE={minJ:45,minAng:45,clear:5,soffit:1.4,grade:{ave:7,street:7,lane:8,hill:9.6,track:10.9,deck:7,ramp:7},rad:{ave:50,street:24,lane:22,hill:20,track:18,deck:150,ramp:60},kerb:{ave:12,street:8}};
// k: class, p: points the centre line runs through, s: straight pieces instead of a curve
const L=(n,k,p,o={})=>({n,k,p,...o}),st=(n,...p)=>L(n,'street',p,{s:1});
// the angled quarter: a runs along the boulevard, b away from it
const Q0=[-290,322],Qa=[-.7505,-.6609],Qb=[-.6609,.7505],q=(a,b)=>[Q0[0]+Qa[0]*a+Qb[0]*b,Q0[1]+Qa[1]*a+Qb[1]*b];
export const STREETS=[
  // --- the old grid round the park, as it is today where it can be
  st('North Park Street',[424,80],[-318,80]),st('South Park Street',[406,-80],[-319,-80]),
  st('Exchange Street',[429,160],[-300,160]),st('West Gate',[418,0],[100,0]),st('East Gate',[-100,0],[-533,0]),
  L('Third Avenue','street',[[300,-80],[300,160],[296,240],[280,342]],{s:1}),L('Second Avenue','street',[[200,-80],[200,160],[194,240],[172,350]],{s:1}),st('First Avenue',[100,-80],[100,160]),
  st('Clock Street North',[0,80],[0,354]),st('East Street North',[-100,-80],[-100,160]),
  L('Theatre Street North','street',[[-200,80],[-200,160],[-204,240],[-200,356]],{s:1}),
  // --- south of the park the streets fan out towards the lake
  st('Mill Street',[141,-160],[-564,-160]),st('Quay Street',[181,-240],[-602,-240]),
  L('Clock Street South','street',[[0,-80],[0,-160],[0,-240],[-8,-345],[-14,-441]]),L('East Street','street',[[-100,-80],[-100,-160],[-100,-240],[-114,-340],[-124,-438]]),
  L('Theatre Street','street',[[-200,-80],[-200,-160],[-200,-240],[-218,-335],[-232,-443]]),
  L('Depot Street','street',[[-300,314],[-300,230],[-301,160],[-318,80],[-326,0],[-319,-80],[-304,-160],[-303,-240],[-316,-345],[-330,-455]]),
  // --- the diagonal from the park to the lake road, and a quarter laid out square to it
  L('Causeway Avenue','ave',[[100,-80],[128,-135],[281,-436]],{s:1}),
  st('Saddler Street',[181,-240],[404,-127]),st('Chandler Street',[228.5,-333],[393,-250]),st('Cooper Street',[251,-80],[346,-270]),
  // --- the boulevard that goes all the way round: hill foot, lake front, works, viaduct side
  L('West Boulevard','ave',[[429,160],[427,100],[420,30],[409,-60],[400,-150],[393,-230],[386,-300],[368,-365],[331,-412],[281,-436],[200,-447],[100,-449],[0,-441],[-100,-437],[-200,-441],[-300,-452],[-400,-464],[-490,-466],[-566,-436],[-606,-370],[-613,-300],[-600,-225],[-570,-165],[-545,-95],[-532,-10],[-530,60],[-508,125],[-465,168],[-290,322],[-236,350],[-160,357],[-60,355],[60,353],[180,350],[270,344],[330,322],[362,272],[365,215],[365,160]]),
  // --- a curved street behind the lake front
  L('Crescent Street','street',[[228.5,-333],[165,-346],[90,-351],[0,-345],[-100,-335],[-200,-333],[-300,-345],[-400,-352],[-500,-345],[-612,-318]]),
  L('Works Street','street',[[-490,-160],[-491,-200],[-492,-260],[-505,-345],[-524,-456]]),
  // --- the angled quarter
  L('Foundry Row','street',[q(13,82),q(203,82)],{s:1}),L('Tannery Row','street',[q(13,166),q(203,166)],{s:1}),
  L('Anvil Street','street',[q(13,0),q(13,166)],{s:1}),L('Bellows Street','street',[q(108,0),q(108,166)],{s:1}),L('Hammer Street','street',[q(203,0),q(203,166)],{s:1}),
  // --- houses to the north
  L('Valley Road','lane',[[-120,356],[-118,420],[-108,490],[-132,556],[-200,594],[-290,590],[-370,566],[-440,580],[-505,582],[-560,554],[-586,508]]),
  L('Theatre Rise','lane',[[-200,356],[-203,420],[-224,500],[-240,593]]),
  L('Alder Way','lane',[q(13,166),[-335,452],[-270,436],[-203,440],[-116,432],[-60,412],[-18,390],[0,354]]),
  L('Birch Way','lane',[[-108,496],[-160,508],[-226,510],[-310,520],[-400,506],[-450,490],[-500,495],[-541,503]]),
  L('Rowan Close','lane',[q(13,166),[-420,470],[-418,503],[-432,540],[-440,580]]),
  L('Hazel Way','lane',[q(108,166),[-497,420],[-502,455],[-497,491]]),
  L('Fold Lane','lane',[q(203,166),[-592,342],[-625,385],[-641,440],[-640,503]]),
  // --- houses on the hill to the east, and the pass road that starts there
  L('Pass Road','hill',[[-530,70],[-572,36],[-626,-8],[-676,-14],[-712,16],[-722,55],[-714,88]]),
  // --- the big side: houses to the west, between the boulevard and the country road
  L('Orchard Road','lane',[[424,80],[500,86],[575,110],[650,100],[730,64],[820,48],[890,54],[941,66]]),
  L('Meadow Road','lane',[[429,160],[466,168],[508,183],[570,170],[640,190],[705,226],[787,262]]),
  L('Upper Meadow','lane',[[512,246],[585,236],[650,258],[700,294],[738,323]]),
  L('Dove Lane','lane',[[508,183],[518,246],[519,314]]),
  L('Finch Lane','lane',[[566,362],[592,300],[588,236],[596,172],[612,110],[628,44]]),
  L('Heron Lane','lane',[[650,258],[666,200],[684,140],[690,84],[704,6]]),
  L('Brook Road','lane',[[560,104],[578,60],[628,40],[704,6],[790,-8],[862,4],[928,-16]]),
  L('Linnet Lane','lane',[[717,232],[742,176],[756,112],[766,56],[772,-5]]),
  L('Swift Lane','lane',[[861,169],[841,126],[836,86],[840,48],[836,-2]]),
  L('Harvest Road','lane',[[787,262],[850,302],[920,308],[968,272],[984,201]]),
  L('Barley Lane','lane',[[836,206],[890,218],[940,240],[968,272]]),
  L('Hill View','lane',[[738,323],[794,346],[850,362],[905,350],[920,308]]),
  L('Quarry Road','hill',[[690,386],[742,412],[800,432],[838,464],[838,506]]),
  L('Stile Lane','lane',[[850,362],[846,400],[806,436]]),
  L('Elm Rise','lane',[[597,573],[650,592],[692,632],[744,656],[790,650],[808,634]]),
  L('Larch Way','lane',[[692,632],[676,690],[628,730],[580,736],[532,732]]),
  L('Maple Drive','lane',[[672,694],[704,744],[762,768],[822,744],[856,700],[864,659]]),
  L('Cherry Lane','lane',[[744,656],[738,712],[762,768]]),
  L('Sycamore Way','lane',[[968,272],[1022,296],[1046,346],[1018,398],[958,392],[905,350]]),
  // --- a few streets by the lake and above the works, so there are houses on every side
  L('Harbour Hill','lane',[[368,-365],[432,-388],[486,-428],[492,-478],[446,-518],[370,-524],[302,-514]]),
  L('Heron Quay','lane',[[331,-412],[372,-444],[384,-486],[372,-524]]),
  L('Beech Hill','lane',[[-604,-240],[-652,-228],[-688,-268],[-692,-340],[-682,-408],[-624,-470]]),
  L('Beech Row','lane',[[-613,-318],[-652,-322],[-692,-336]]),
  // --- the old hill road down from the pass junction, and the quarry track's new end
  L('Hill Road','hill',[[466,290.6],[463,249],[446,212],[429,160]]),
  L('','track',[[486,-79],[471,-38],[463,0],[474,34],[490,56],[504,86]]),
  // --- the lake road's way in at street level
  L('Shore Road','street',[[-590,-404],[-624,-470],[-642,-545],[-636,-590],[-611,-622]]),
];
// the viaduct: from the hill junction, over the city, down to the lake road. Runs along the old top street, round the corner, out over the lake front
const arc=(cx,cy,r,a0,a1,n)=>Array.from({length:n+1},(_,i)=>{const a=lerp(a0,a1,i/n);return[cx+Math.cos(a)*r,cy+Math.sin(a)*r]});
export const DECK={n:'Lake Viaduct',k:'deck',p:[[466,290.6],[430,268.5],[392,252.5],[348,243.5],[300,240],[200,240],[100,240],[0,240],[-100,240],[-220,240],...arc(-220,70,170,Math.PI/2+.15,Math.PI,10),[-390,0],[-390,-100],[-390,-200],[-396,-270],[-418,-345],[-458,-425],[-516,-515],[-566,-580],[-611,-622]],a:36.2,b:5.02};
// ramps leave the deck, run beside it and land on a street: where they land (near u,v), side (+1 is the driver's left going along DECK), dir along the deck from landing to deck
export const RAMPS=[{n:'Clock Street ramp W',at:[0,240],dir:-1},{n:'Clock Street ramp E',at:[0,240],dir:1},{n:'East Gate ramp N',at:[-390,0],dir:-1},{n:'East Gate ramp S',at:[-390,0],dir:1}].map(r=>({side:1,off:10,taper:66,...r}));
// what stands where. First match wins.
export const DISTRICTS=[
  {n:'Park',use:'park',p:[[-96,-76],[96,-76],[96,76],[-96,76]]},
  {n:'Tower Square',use:'square',p:[[-150,8],[-250,8],[-250,72],[-150,72]]},
  {n:'Old Town',use:'old',p:[[100,80],[-100,80],[-100,160],[100,160]]},{n:'Financial District',use:'tower',p:[[-100,80],[-320,80],[-300,160],[-100,160]]},
  {n:'Old Town',use:'old',p:[[100,-80],[300,-80],[300,160],[100,160]]},
  {n:'Financial District',use:'tower',p:[[100,-240],[182,-240],[132,-160],[132,-80],[-319,-80],[-303,-240]]},
  {n:'Financial District',use:'tower',p:[[-330,-80],[-100,-80],[-100,80],[-330,80]]},
  {n:'Causeway Quarter',use:'shop',p:[[100,-80],[430,-80],[430,-330],[340,-430],[281,-436]]},
  {n:'Lake Front',use:'lake',p:[[281,-436],[182,-240],[-392,-240],[-392,-458],[-300,-456],[0,-446],[200,-452]]},
  {n:'Works',use:'ware',p:[[-392,30],[-392,-480],[-480,-470],[-590,-440],[-640,-380],[-640,-250],[-590,-150],[-560,0],[-560,30]]},
  {n:'Foundry Quarter',use:'mill',p:[q(-10,-12),q(260,-12),q(260,206),q(-10,206)]},
  {n:'Northside',use:'shop',p:[[400,160],[-300,160],[-400,30],[-540,30],[-540,120],[-290,330],[-230,384],[330,384],[400,330]]},
  {n:'Market Quarter',use:'shop',p:[[300,-80],[520,-80],[520,40],[632,40],[632,280],[500,290],[460,240],[430,160],[300,160]]},
  {n:'Viaduct Side',use:'shop',p:[[-300,170],[-300,-240],[-392,-240],[-392,170]]},
  {n:'Lake houses',use:'house',p:[[375,-350],[520,-370],[540,-560],[300,-560],[296,-440],[340,-440]]},
  {n:'East slope houses',use:'house',p:[[-622,-190],[-760,-190],[-760,-480],[-628,-500],[-632,-400]]},
  {n:'North houses',use:'house',p:[[80,356],[-300,340],[-560,250],[-700,330],[-720,640],[-60,660]]},
  {n:'East hill houses',use:'house',p:[[-545,-60],[-545,130],[-740,130],[-740,-60]]},
  {n:'West houses',use:'house',p:[[430,-40],[1060,-60],[1060,540],[880,900],[480,860],[440,200]]}];
// country roads: cut at a point (nothing inside the city is left of them), kept whole, or gone because a street takes their place
export const KEEP=[311,365,720,315,317,367,704,848,706,830],
  CUT=[{e:308,at:[283,-470],keep:'b',to:[281,-436]},{e:344,at:[-611,-622],keep:'a'},{e:248,at:[-714,88],keep:'b'},{e:585,at:[-541,503],keep:'a'},{e:850,at:[486,-79],keep:'a'}],
  GONE0=[309,210,211,212,213,214,215,216,217,218,219,220,221,246,265,306,336,737,738,739,849];
// today's city streets go too: the ones that stay are drawn again above
export const GONE=[...GONE0,...W.edges.map((e,i)=>i).filter(i=>W.edges[i].st&&W.edges[i].pts.every(p=>Math.abs(p[0]-C.x)<380&&Math.abs(p[1]-C.z)<330))];
// ---------------------------------------------------------------- lines
const resample=(P,d=3)=>{const s=[0];for(let i=1;i<P.length;i++)s.push(s[i-1]+H(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const n=Math.max(1,Math.round(s.at(-1)/d)),o=[];for(let i=0,j=0;i<=n;i++){const t=s.at(-1)*i/n;while(j<s.length-2&&s[j+1]<t)j++;const f=clamp((t-s[j])/(s[j+1]-s[j]||1),0,1);o.push([lerp(P[j][0],P[j+1][0],f),lerp(P[j][1],P[j+1][1],f)])}return o};
const len=P=>{let l=0;for(let i=1;i<P.length;i++)l+=H(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]);return l};
// centripetal curve through the points: no loops, no overshoot
const curve=P=>{if(P.length<3)return resample(P);const o=[],e=(a,b)=>[2*a[0]-b[0],2*a[1]-b[1]],K=[e(P[0],P[1]),...P,e(P.at(-1),P.at(-2))];for(let i=1;i<K.length-2;i++){const[a,b,c,d]=K.slice(i-1,i+3),t1=H(b[0]-a[0],b[1]-a[1])**.5,t2=t1+H(c[0]-b[0],c[1]-b[1])**.5,t3=t2+H(d[0]-c[0],d[1]-c[1])**.5;for(let k=0;k<16;k++){const t=t1+(t2-t1)*k/16;o.push([0,1].map(m=>{const A1=(t1-t)/t1*a[m]+t/t1*b[m],A2=(t2-t)/(t2-t1)*b[m]+(t-t1)/(t2-t1)*c[m],A3=(t3-t)/(t3-t2)*c[m]+(t-t2)/(t3-t2)*d[m],B1=(t2-t)/t2*A1+t/t2*A2,B2=(t3-t)/(t3-t1)*A2+(t-t1)/(t3-t1)*A3;return(t2-t)/(t2-t1)*B1+(t-t1)/(t2-t1)*B2}))}}o.push(P.at(-1));let R=resample(o,3);for(let q=0;q<6;q++)R=R.map((p,i)=>i&&i<R.length-1?[0,1].map(m=>p[m]*.5+(R[i-1][m]+R[i+1][m])*.25):p);return R};
const line=s=>s.s?(s.p.length===2?resample(s.p):resample(s.p)):curve(s.p);
const uvE=e=>e.pts.map(p=>[p[0]-C.x,p[1]-C.z,p[2]]);
const lines=STREETS.map(s=>({n:s.n,k:s.k,P:line(s)}));
const near=(P,p)=>{let b=[1e9,0];P.forEach((q,i)=>{const d=H(q[0]-p[0],q[1]-p[1]);if(d<b[0])b=[d,i]});return b};
const gates=[];for(const id of KEEP){const e=W.edges[id],cut=CUT.find(c=>c.e===id);let P=uvE(e);if(cut)P=P.slice(0,near(P,cut.at)[1]+1);lines.push({n:'',k:e.asph?'main':'dirt',P,old:id,tg:e.tg})}
for(const c of CUT)if(!KEEP.includes(c.e)){const e=W.edges[c.e],P=uvE(e),i=near(P,c.at)[1];const K=c.keep==='a'?P.slice(0,i+1):P.slice(i);if(c.to){const E=resample([K[0],c.to]).slice(1);K.reverse();K.push(...E);K.new=E.length}lines.push({n:'',k:e.asph?'main':'dirt',P:K,old:c.e,tg:e.tg})}
// ends that stop just short of, or just past, another street are pulled on to it
for(const l of lines)if(!l.old)for(const end of[0,1]){const p=end?l.P.at(-1):l.P[0];let b=null;for(const m of lines){if(m===l)continue;for(let i=0;i<m.P.length-1;i++){const a=m.P[i],c=m.P[i+1],dx=c[0]-a[0],dz=c[1]-a[1],t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1),0,1),x=[a[0]+dx*t,a[1]+dz*t],d=H(p[0]-x[0],p[1]-x[1]);if(!b||d<b.d)b={d,x,m}}}if(b.d<16){const n=l.P.length;for(let k=0;k<Math.min(8,n-1);k++){const j=end?n-1-k:k,f=1-k/8;l.P[j]=[l.P[j][0]+(b.x[0]-p[0])*f,l.P[j][1]+(b.x[1]-p[1])*f]}}}
const D={n:DECK.n,k:'deck',P:curve(DECK.p)};D.s=[0];for(let i=1;i<D.P.length;i++)D.s.push(D.s[i-1]+H(D.P[i][0]-D.P[i-1][0],D.P[i][1]-D.P[i-1][1]));D.len=D.s.at(-1);
const stamp=(P,s,at)=>{let b=[1e9,0];P.forEach((q,i)=>{const d=H(q[0]-at[0],q[1]-at[1]);if(d<b[0])b=[d,i]});return b[1]};
const side=(P,i)=>{const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=H(b[0]-a[0],b[1]-a[1])||1;return[-(b[1]-a[1])/l,(b[0]-a[0])/l]}; // left of travel in (u,v)
// ---------------------------------------------------------------- junctions
const nodes=[],edges=[];const nodeAt=(x,y,r=7)=>{let b=-1,d=r;nodes.forEach((n,i)=>{const q=H(n.u-x,n.v-y);if(q<d){d=q;b=i}});if(b<0){nodes.push({u:x,v:y,e:[]});b=nodes.length-1}return b};
const cuts=lines.map(()=>[]),X=(a,b,c,d)=>{const r=[b[0]-a[0],b[1]-a[1]],s=[d[0]-c[0],d[1]-c[1]],k=r[0]*s[1]-r[1]*s[0];if(Math.abs(k)<1e-9)return null;const t=((c[0]-a[0])*s[1]-(c[1]-a[1])*s[0])/k,w=((c[0]-a[0])*r[1]-(c[1]-a[1])*r[0])/k;return t>=-.02&&t<=1.02&&w>=-.02&&w<=1.02?[t,w]:null};
const bb=lines.map(l=>[Math.min(...l.P.map(p=>p[0]))-9,Math.max(...l.P.map(p=>p[0]))+9,Math.min(...l.P.map(p=>p[1]))-9,Math.max(...l.P.map(p=>p[1]))+9]);
for(let a=0;a<lines.length;a++)for(let b=a+1;b<lines.length;b++){const A=bb[a],B=bb[b];if(A[0]>B[1]||B[0]>A[1]||A[2]>B[3]||B[2]>A[3])continue;const P=lines[a].P,Q=lines[b].P;for(let i=0;i<P.length-1;i++)for(let j=0;j<Q.length-1;j++){if(Math.abs(P[i][0]-Q[j][0])>12||Math.abs(P[i][1]-Q[j][1])>12)continue;const h=X(P[i],P[i+1],Q[j],Q[j+1]);if(h){const x=lerp(P[i][0],P[i+1][0],h[0]),y=lerp(P[i][1],P[i+1][1],h[0]),n=nodeAt(x,y);cuts[a].push([i+h[0],n]);cuts[b].push([j+h[1],n])}}
  // ends that touch without crossing
  for(const[L1,l1,L2,l2]of[[P,a,Q,b],[Q,b,P,a]])for(const e of[0,L1.length-1]){const[d,i]=near(L2,L1[e]);if(d<3.2){const n=nodeAt(...L1[e]);cuts[l1].push([e,n]);cuts[l2].push([i,n])}}}
// where the ramps land the street gets a junction
for(const w of RAMPS){const j=stamp(D.P,0,w.at),n=side(D.P,j),x=[D.P[j][0]+n[0]*w.off*w.side,D.P[j][1]+n[1]*w.off*w.side];let b=null;lines.forEach((l,li)=>{const[d,i]=near(l.P,x);if(l.old==null&&(!b||d<b[0]))b=[d,li,i]});const c=lines[b[1]].P[b[2]]=x;w.node=nodeAt(c[0],c[1],2);cuts[b[1]].push([b[2],w.node])}
const gone=[];lines.forEach((l,li)=>{const P=l.P,n=P.length-1,c=cuts[li];if(l.old!=null){const e=W.edges[l.old];if(!c.some(q=>q[0]<2))c.push([0,nodeAt(P[0][0],P[0][1])]);if(!c.some(q=>q[0]>n-2))c.push([n,nodeAt(P[n][0],P[n][1])])}
  c.sort((a,b)=>a[0]-b[0]);const o=c.filter((q,i)=>!i||q[1]!==c[i-1][1]);if(o.length<2){gone.push(l.n||'old '+l.old);return}
  const tail=[o[0][0]*3,(n-o.at(-1)[0])*3];if(Math.max(...tail)>16)gone.push((l.n||l.old)+' trimmed '+tail.map(v=>v|0));
  for(let i=0;i<o.length-1;i++){const[a,na]=o[i],[b,nb]=o[i+1];let S=[[nodes[na].u,nodes[na].v]];for(let k=Math.ceil(a+.4);k<=Math.floor(b-.4);k++)S.push(P[k].slice(0,2));S.push([nodes[nb].u,nodes[nb].v]);S=resample(S);edges.push({a:na,b:nb,k:l.k,n:l.n,old:l.old,tg:l.tg?1:0,li,pts:S,len:len(S)});const id=edges.length-1;nodes[na].e.push(id);nodes[nb].e.push(id)}});
// corners where two streets simply join get a radius
for(const[ni,n]of nodes.entries())if(n.e.length===2&&n.e.every(i=>edges[i].old==null)){const[A,B]=n.e.map(i=>edges[i]),R=(E,e)=>E.a===ni?e:e.slice().reverse(),pa=R(A,A.pts),pb=R(B,B.pts),k=Math.min(10,pa.length-2,pb.length-2),J=[...pa.slice(0,k+1).reverse(),...pb.slice(1,k+1)];for(let q=0;q<26;q++)for(let i=1,o=J.map(p=>p.slice());i<J.length-1;i++)J[i]=[0,1].map(m=>o[i][m]*.5+(o[i-1][m]+o[i+1][m])*.25);for(let i=0;i<=k;i++){pa[i]=J[k-i];pb[i]=J[k+i]}if(A.a!==ni)A.pts=pa.slice().reverse();else A.pts=pa;if(B.a!==ni)B.pts=pb.slice().reverse();else B.pts=pb;[n.u,n.v]=J[k];n.bend=1}
// where a kept road meets the rest of the map it already has its junction
const outer=new Set;for(const[i,n]of nodes.entries()){if(n.e.length>1)continue;const e=edges[n.e[0]];if(e?.old!=null){const w=W.nodes.findIndex(q=>H(q.x-C.x-n.u,q.z-C.z-n.v)<3);if(w>=0&&W.nodes[w].e.some(k=>!KEEP.includes(k)&&!GONE.includes(k)&&!CUT.some(c=>c.e===k))){outer.add(i);n.world=w}}}
// ---------------------------------------------------------------- ground: no street steeper than the rule, the old core as it is, country roads where they are
const G=8,U0=-840,V0=-700,GW=Math.round((1160-U0)/G)+1,GH=Math.round((900-V0)/G)+1,nat=new Float32Array(GW*GH);for(let j=0;j<GH;j++)for(let i=0;i<GW;i++)nat[j*GW+i]=ground(U0+i*G,V0+j*G);
const dS=new Float32Array(GW*GH).fill(1e9);for(const e of edges)for(const p of e.pts){const I=Math.round((p[0]-U0)/G),J=Math.round((p[1]-V0)/G);for(let b=-9;b<=9;b++)for(let a=-9;a<=9;a++){const i=I+a,j=J+b;if(i<0||j<0||i>=GW||j>=GH)continue;const d=H(U0+i*G-p[0],V0+j*G-p[1]),k=j*GW+i;if(d<dS[k]&&(e.old==null))dS[k]=d}}
// Street heights are worked out along the streets themselves: as near to the ground as the steepest allowed climb lets them be, with the
// old core and every country road held where they are.
const VX=[],vid=edges.map(e=>e.pts.map(()=>-1)),nv=nodes.map(n=>{VX.push({u:n.u,v:n.v,e:[]});return VX.length-1});
const PIN=[[-390,0],[-390,-160],[-390,-238],[300,240],[200,240],[0,240],[-200,240],[-300,225],[-482,-465,10],[-421,-352,14]]; // flat ground where the viaduct crosses
const core=(u,v)=>u>=-394&&u<=301&&v>=-241&&v<=161;
edges.forEach((e,id)=>{const n=e.pts.length-1;e.pts.forEach((p,i)=>{vid[id][i]=i===0?nv[e.a]:i===n?nv[e.b]:VX.push({u:p[0],v:p[1],e:[]})-1});const w=e.old!=null?uvE(W.edges[e.old]):null;for(let i=0;i<=n;i++){const x=VX[vid[id][i]];if(w){const[d,k]=near(w,e.pts[i]);if(d<3)x.fix=w[k][2]}else if(x.fix==null){const p=PIN.find(p=>H(p[0]-x.u,p[1]-x.v)<14);if(p||core(x.u,x.v))x.fix=p?.[2]??Y0}if(i){const y=VX[vid[id][i-1]],m=(RULE.grade[e.k]??(e.tg?9.6:e.k==='main'?8.5:11))/100*.93*H(x.u-y.u,x.v-y.v);x.e.push([y,m]);y.e.push([x,m])}}});
{const rx=(k,init,up)=>{for(const x of VX)x[k]=init(x);const Q=VX.slice(),on=new Set(Q);while(Q.length){const x=Q.pop();on.delete(x);for(const[y,m]of x.e)if(up?x[k]-m>y[k]+1e-4:x[k]+m<y[k]-1e-4){y[k]=up?x[k]-m:x[k]+m;if(!on.has(y)){on.add(y);Q.unshift(y)}}}},g=x=>Math.max(ground(x.u,x.v),8);
 rx('hi',g,1);rx('lo',g,0);rx('fa',x=>x.fix??-1e6,1);rx('fb',x=>x.fix??1e6,0);let c=0;for(const x of VX){if(x.fa>x.fb+.1){c=Math.max(c,x.fa-x.fb);x.clash=1}x.h=x.fa>x.fb?(x.fa+x.fb)/2:clamp((x.hi+x.lo)/2,x.fa,x.fb)}if(c>.3){const b=VX.filter(x=>x.clash).sort((a,b)=>b.fa-b.fb-a.fa+a.fb)[0];console.log('heights clash by',c.toFixed(1),'m near',b.u|0,b.v|0)}
 for(let r=0;r<40;r++)for(const x of VX){if(x.fix!=null||!x.e.length)continue;let s=0;for(const[y]of x.e)s+=y.h;const h=x.h*.4+s/x.e.length*.6;let lo=-1e9,hi=1e9;for(const[y,m]of x.e){lo=Math.max(lo,y.h-m*1.03);hi=Math.min(hi,y.h+m*1.03)}x.h=lo<=hi?clamp(h,lo,hi):(lo+hi)/2}
 for(const x of VX)if(x.fix!=null)x.h=x.fix}
edges.forEach((e,id)=>e.pts.forEach((p,i)=>p[2]=+VX[vid[id][i]].h.toFixed(2)));nodes.forEach((n,i)=>n.h=VX[nv[i]].h);
// the ground between streets takes its height from the streets round it and fades into the hills outside
const T=nat.slice(),tw=new Float32Array(GW*GH),th=new Float32Array(GW*GH),td=new Float32Array(GW*GH).fill(1e9);for(const x of VX){const I=Math.round((x.u-U0)/G),J2=Math.round((x.v-V0)/G);for(let b=-9;b<=9;b++)for(let a=-9;a<=9;a++){const i=I+a,j=J2+b;if(i<0||j<0||i>=GW||j>=GH)continue;const d=H(U0+i*G-x.u,V0+j*G-x.v),k=j*GW+i,w=1/(d+4)**3;tw[k]+=w;th[k]+=w*x.h;if(d<td[k])td[k]=d}}
const mk=new Uint8Array(GW*GH);for(let k=0;k<T.length;k++)if(td[k]<70){const h=th[k]/tw[k],df=Math.abs(h-nat[k]),f=sstep(38,Math.min(70,44+df*2),td[k]);T[k]=lerp(h,nat[k],f);mk[k]=(1-f)*255}
const bil=(A,u,v)=>{const p=clamp((u-U0)/G,0,GW-1.001),r=clamp((v-V0)/G,0,GH-1.001),i=p|0,j=r|0,a=p-i,b=r-j,k=j*GW+i;return lerp(lerp(A[k],A[k+1],a),lerp(A[k+GW],A[k+GW+1],a),b)};
export const level=(u,v)=>core(u,v)?Y0:bil(T,u,v);
// ---------------------------------------------------------------- the viaduct
const over=(P,hw)=>{const o=[];edges.forEach((e,id)=>{if(e.old!=null||e.up)return;for(let i=0;i<e.pts.length-1;i++)for(let j=0;j<P.length-1;j++){if(Math.abs(e.pts[i][0]-P[j][0])>9||Math.abs(e.pts[i][1]-P[j][1])>9)continue;const h=X(e.pts[i],e.pts[i+1],P[j],P[j+1]);if(h&&h[0]>=0&&h[0]<1&&h[1]>=0&&h[1]<1)o.push({e:id,i,j,g:e.pts[i][2],hw:HW[e.k]})}});return o};
D.x=over(D.P);{const n=D.P.length,need=new Float32Array(n).fill(-1e6),NEED=RULE.clear+RULE.soffit+.45;for(const x of D.x){if(x.j<8)continue;for(let k=-6;k<=6;k++)if(D.P[x.j+k])need[x.j+k]=Math.max(need[x.j+k],x.g+NEED)}
  // level across the middle, so it reads as one long line
  const i0=stamp(D.P,0,[290,240]),i1=stamp(D.P,0,[-390,-175]);for(let i=i0;i<=i1;i++)need[i]=Math.max(need[i],Y0+7);need[0]=DECK.a;need[n-1]=DECK.b;const g=.062*3;let h=need.slice();for(let i=1;i<n;i++)h[i]=Math.max(h[i],h[i-1]-g);for(let i=n-2;i>=0;i--)h[i]=Math.max(h[i],h[i+1]-g);
  for(let q=0;q<50;q++){const o=h.slice();for(let i=1;i<n-1;i++)h[i]=o[i]*.5+(o[i-1]+o[i+1])*.25;h[0]=DECK.a;h[n-1]=DECK.b;for(let i=0;i<n;i++)if(need[i]>-1e5&&h[i]<need[i]-.25)h[i]=need[i]-.25}for(let q=0;q<20;q++){for(let i=1;i<n;i++)h[i]=Math.min(h[i],h[i-1]+.2);for(let i=n-2;i>=0;i--)h[i]=Math.min(h[i],h[i+1]+.2);if(q<16){const o=h.slice();for(let i=1;i<n-1;i++)h[i]=o[i]*.5+(o[i-1]+o[i+1])*.25}h[0]=DECK.a;h[n-1]=DECK.b}D.P.forEach((p,i)=>p[2]=+h[i].toFixed(2))}
const deckAt=s=>{let j=0;while(j<D.s.length-2&&D.s[j+1]<s)j++;const f=(s-D.s[j])/(D.s[j+1]-D.s[j]),A=side(D.P,j),B=side(D.P,j+1);return{p:[0,1,2].map(m=>lerp(D.P[j][m],D.P[j+1][m],f)),n:[lerp(A[0],B[0],f),lerp(A[1],B[1],f)]}};
D.ramps=RAMPS.map(r=>{const j=stamp(D.P,0,r.at),s0=D.s[j],sg=r.side,o=[];let landing=deckAt(s0);const lu=landing.p[0]+landing.n[0]*r.off*sg,lv=landing.p[1]+landing.n[1]*r.off*sg,ni=r.node,gy=nodes[ni].h;
  // slope: level by the street, a dip curve, a steady climb, a crest curve, level beside the deck, then the taper into it
  const g=.064,vc=26,fl=8;let Lr=140,top,rise,run;for(let q=0;q<9;q++){top=deckAt(s0+r.dir*Lr).p[2];rise=top-gy;run=rise/g-vc;Lr=fl+vc+run+vc}const hh=t=>{t-=fl;if(t<=0)return 0;if(t<vc)return g*t*t/2/vc;t-=vc;const a=g*vc/2;if(t<run)return a+g*t;t-=run;const b=a+g*run;if(t<vc)return b+g*t-g*t*t/2/vc;return rise};
  const N=Math.round((Lr+r.taper)/3);for(let i=0;i<=N;i++){const t=(Lr+r.taper)*i/N,q=deckAt(s0+r.dir*t),f=1-sstep(Lr-2,Lr+r.taper,t);o.push([q.p[0]+q.n[0]*r.off*sg*f,q.p[1]+q.n[1]*r.off*sg*f,+(t>Lr?q.p[2]:gy+hh(t)).toFixed(2)])}
  return{n:r.n,k:'ramp',P:o,land:ni,from:s0+r.dir*(Lr+r.taper),off:r.off,dir:r.dir,len:len(o),rise:+rise.toFixed(1)}});
// ---------------------------------------------------------------- the check
const bad=[],note=[],fail=(w,...a)=>bad.push([w,...a.map(v=>typeof v==='number'?+v.toFixed(1):v)].join(' '));
// deck and ramps join the graph
{const cutS=D.ramps.map(r=>r.from).sort((a,b)=>a-b),ends=[nodeAt(D.P[0][0],D.P[0][1],10),nodeAt(D.P.at(-1)[0],D.P.at(-1)[1],10)];const ids=[ends[0]];for(const s of cutS){const p=deckAt(s).p;nodes.push({u:p[0],v:p[1],h:p[2],e:[],deck:1});ids.push(nodes.length-1)}ids.push(ends[1]);const S=[0,...cutS,D.len];
  for(let i=0;i<ids.length-1;i++){const P=D.P.filter((_,k)=>D.s[k]>S[i]+1&&D.s[k]<S[i+1]-1).map(p=>p.slice()),a=nodes[ids[i]],b=nodes[ids[i+1]];P.unshift([a.u,a.v,a.h??D.P[0][2]]);P.push([b.u,b.v,b.h??D.P.at(-1)[2]]);edges.push({a:ids[i],b:ids[i+1],k:'deck',n:D.n,pts:P,len:len(P),up:1});const id=edges.length-1;a.e.push(id);b.e.push(id)}
  for(const r of D.ramps){const m=ids[S.indexOf(r.from)],P=r.P.map(p=>p.slice()),a=nodes[r.land],b=nodes[m];P[0]=[a.u,a.v,a.h];P[P.length-1]=[b.u,b.v,b.h];edges.push({a:r.land,b:m,k:'ramp',n:r.n,pts:P,len:len(P),up:1});const id=edges.length-1;a.e.push(id);b.e.push(id)}}
// 0. every country road that came in still does
W.nodes.forEach((w,i)=>{const live=w.e.filter(k=>!GONE.includes(k)&&!CUT.some(c=>c.e===k&&H(w.x-C.x-c.at[0],w.z-C.z-c.at[1])<420&&!nodes.some(n=>n.world===i))),was=w.e.length;if(live.length&&live.length<was&&!nodes.some(n=>n.e.length&&H(n.u+C.x-w.x,n.v+C.z-w.z)<3))fail('country road left hanging at',w.x-C.x,w.z-C.z,'edge',live.join())});
// 1. dead ends  2. everything joined up
nodes.forEach((n,i)=>{if(n.e.length===1&&!outer.has(i)&&!n.gate)fail('dead end at',n.u,n.v,edges[n.e[0]].n||'old '+edges[n.e[0]].old)});
{const s=new Set([edges[0].a]),q=[edges[0].a];while(q.length)for(const i of nodes[q.pop()].e)for(const m of[edges[i].a,edges[i].b])if(!s.has(m)){s.add(m);q.push(m)}nodes.forEach((n,i)=>{if(n.e.length&&!s.has(i))fail('not reachable',n.u,n.v)})
 // bridges: an edge whose loss cuts the city in two is a dead end in disguise
 for(const[id,e]of edges.entries()){if(e.old!=null||outer.has(e.a)||outer.has(e.b))continue;const t=new Set([e.a]),r=[e.a];while(r.length)for(const i of nodes[r.pop()].e)if(i!==id)for(const m of[edges[i].a,edges[i].b])if(!t.has(m)){t.add(m);r.push(m)}if(!t.has(e.b)){const inside=[...nodes.keys()].filter(i=>nodes[i].e.length&&!t.has(i));if(!inside.some(i=>outer.has(i))||![...t].some(i=>outer.has(i)))fail('only one way in',e.n,nodes[e.b].u,nodes[e.b].v)}}}
// 3. streets that cross or run together without a junction
{const cell=new Map,key=(x,y)=>Math.floor(x/16)+','+Math.floor(y/16);edges.forEach((e,id)=>{if(!e.up)e.pts.forEach((p,i)=>{const k=key(...p);(cell.get(k)||cell.set(k,[]).get(k)).push([p[0],p[1],id,i])})});const seen=new Set;edges.forEach((e,id)=>{if(e.up)return;e.pts.forEach((p,i)=>{const s=Math.min(i,e.pts.length-1-i)*3;if(s<30)return;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const q of cell.get((Math.floor(p[0]/16)+a)+','+(Math.floor(p[1]/16)+b))||[]){if(q[2]===id&&Math.abs(q[3]-i)<14)continue;const f=edges[q[2]],w=HW[e.k]+HW[f.k]+4,d=H(q[0]-p[0],q[1]-p[1]);const k=Math.min(id,q[2])+'_'+Math.max(id,q[2]);if(d<w&&!seen.has(k)){seen.add(k);fail('too close or crossing without a junction',e.n||e.old,f.n||f.old,p[0],p[1],d)}}})})}
// 4. junction spacing  5. angles between arms, 6. corners
const dirOf=(e,ni,m=20)=>{const P=e.a===ni?e.pts:e.pts.slice().reverse();let j=0,l=0;while(j<P.length-1&&l<m){l+=H(P[j+1][0]-P[j][0],P[j+1][1]-P[j][1]);j++}return Math.atan2(P[j][1]-P[0][1],P[j][0]-P[0][0])};
let minA=180,minSp=1e9,minCorner=1e9;const J=nodes.map((n,i)=>i).filter(i=>nodes[i].e.length>2);
for(const e of edges)if(nodes[e.a].e.length>2&&nodes[e.b].e.length>2&&e.old==null){if(e.len<minSp)minSp=e.len;if(e.len<RULE.minJ)fail('junctions too close',e.n,nodes[e.a].u,nodes[e.a].v,e.len)}
for(let a=0;a<J.length;a++)for(let b=a+1;b<J.length;b++){const p=nodes[J[a]],r=nodes[J[b]],d=H(p.u-r.u,p.v-r.v);if(d<RULE.minJ-3&&!p.deck&&!r.deck)fail('junctions too close (no street between)',p.u,p.v,r.u,r.v,d)}
const TR={ave:12,main:8,street:8,lane:8,hill:8,dirt:6,track:6,ramp:9,deck:9};
for(const i of J){const n=nodes[i],m=n.e.map(id=>({id,a:dirOf(edges[id],i)})).sort((a,b)=>a.a-b.a);n.arms=m.length;for(let k=0;k<m.length;k++){const x=m[k],y=m[(k+1)%m.length];let d=(y.a-x.a+TAU)%TAU*57.2958;if(m.length===2&&d>180)d=360-d;const E=edges[x.id],F=edges[y.id];if(n.deck)continue;if(d<minA)minA=d;if(d<RULE.minAng-.5)fail('arms under 45 degrees at',n.u,n.v,E.n||E.old,F.n||F.old,d);
  if(d<176){const kr=Math.min(TR[E.k],TR[F.k]),h=d/2/57.2958,path=(kr+HW.street-1.3)/1+ (1/Math.sin(h)-1)*0;minCorner=Math.min(minCorner,kr);const t=kr/Math.tan(h)+(HW[E.k]+HW[F.k])/2/Math.sin(2*h>0?Math.min(2*h,Math.PI/2):1);if(t>Math.min(E.len,F.len)*.62)fail('corner does not fit',n.u,n.v,t)}}}
// curve radii and grades
const radius=(P,i,d)=>{const a=P[i-d],b=P[i],c=P[i+d],A=H(b[0]-a[0],b[1]-a[1]),B=H(c[0]-b[0],c[1]-b[1]),Cc=H(c[0]-a[0],c[1]-a[1]),s=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2;return s<1e-6?1e9:A*B*Cc/4/s};
const stat={};for(const e of edges){if(e.old!=null)continue;const q=stat[e.k]??={km:0,rad:1e9,grade:0};q.km+=e.len/1000;for(let i=3;i<e.pts.length-3;i++){const r=radius(e.pts,i,3);if(r<q.rad)q.rad=r;if(r<RULE.rad[e.k]&&!nodes[e.a].bend&&!nodes[e.b].bend)fail('bend too tight',e.n,e.pts[i][0],e.pts[i][1],r)}
  for(let i=0;i+2<e.pts.length;i++){const a=e.pts[i],b=e.pts[i+2],g=Math.abs(b[2]-a[2])/H(b[0]-a[0],b[1]-a[1])*100;if(g>q.grade)q.grade=g;if(g>RULE.grade[e.k]+.05){fail('too steep',e.n,a[0],a[1],g+' %');break}}}
// headroom under the deck and the ramps, wherever a street passes below (4 m either side of its kerbs too)
let minClear=1e9;const under=[];for(const[P,hw,who]of[[D.P,HW.deck,D.n],...D.ramps.map(r=>[r.P,HW.ramp,r.n])]){for(const x of over(P,hw)){if(who===D.n&&(x.j<8||x.j>P.length-9))continue;if(who!==D.n&&(H(P[x.j][0]-P[0][0],P[x.j][1]-P[0][1])<12))continue;const e=edges[x.e];let c=1e9;for(const p of e.pts)for(let j=Math.max(0,x.j-8);j<Math.min(P.length,x.j+9);j++)if(H(p[0]-P[j][0],p[1]-P[j][1])<4)c=Math.min(c,P[j][2]-RULE.soffit-p[2]);minClear=Math.min(minClear,c);under.push([who,e.n||'309',+P[x.j][0].toFixed(0),+P[x.j][1].toFixed(0),+c.toFixed(2)]);if(c<RULE.clear)fail('low bridge',who,e.n,P[x.j][0],P[x.j][1],c)}}
// ---------------------------------------------------------------- plots: walk both sides of every street
const R=rng(5150),B=2,BW=Math.round((1160-U0)/B),BH=Math.round((900-V0)/B),gap=new Float32Array(BW*BH).fill(99),dk=new Uint8Array(BW*BH);
const stampGap=(P,hw,r,f)=>{for(const p of P){const I=Math.round((p[0]-U0)/B),J2=Math.round((p[1]-V0)/B),m=Math.ceil(r/B);for(let b=-m;b<=m;b++)for(let a=-m;a<=m;a++){const i=I+a,j=J2+b;if(i<0||j<0||i>=BW||j>=BH)continue;f(j*BW+i,H(U0+i*B-p[0],V0+j*B-p[1])-hw)}}};
for(const e of edges)if(!e.up)stampGap(e.pts,HW[e.k],36,(k,d)=>{if(d<gap[k])gap[k]=d});stampGap(D.P,HW.deck,18,(k,d)=>{if(d<8)dk[k]=1});for(const r of D.ramps)stampGap(r.P,HW.ramp,14,(k,d)=>{if(d<7)dk[k]=1});
const at=(A,u,v)=>{const i=Math.round((u-U0)/B),j=Math.round((v-V0)/B);return i<0||j<0||i>=BW||j>=BH?0:A[j*BW+i]},inside=(P,u,v)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if(a[1]>v!==b[1]>v&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])c=!c}return c},zone=(u,v)=>DISTRICTS.find(d=>inside(d.p,u,v));
const plots=[],pc=new Map,pk=(x,y)=>Math.floor(x/50)+','+Math.floor(y/50),corner=(p,a,b)=>{const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return[p.u+c*a*p.w/2+s*b*p.d/2,p.v-s*a*p.w/2+c*b*p.d/2]};
const hit=(A,B2)=>{const ax=q=>{const c=Math.cos(q.yaw),s=Math.sin(q.yaw);return[[c,-s],[s,c]]},X1=ax(A),X2=ax(B2),dx=A.u-B2.u,dv=A.v-B2.v;for(const a of[...X1,...X2]){const p=(X3,O)=>Math.abs(X3[0][0]*a[0]+X3[0][1]*a[1])*O.w/2+Math.abs(X3[1][0]*a[0]+X3[1][1]*a[1])*O.d/2;if(p(X1,A)+p(X2,B2)-Math.abs(dx*a[0]+dv*a[1])<=.15)return false}return true};
const SIZE={tower:[[34,34],[28,30],[24,24],[18,18]],old:[[24,20],[20,18],[16,16],[12,13]],lake:[[34,28],[26,22],[20,18]],shop:[[24,19],[20,18],[16,15],[12,13]],mill:[[30,24],[22,20],[16,16]],ware:[[44,30],[34,24],[24,20],[16,14]],house:[[22,30],[19,27],[17,21]]};
const setB={tower:4.6,old:2.6,lake:4.2,shop:2.8,mill:3.2,ware:6,house:2.1};
const order=edges.map((e,i)=>i).filter(i=>!edges[i].up&&(edges[i].k!=='dirt')).sort((a,b)=>(edges[b].k==='ave')-(edges[a].k==='ave'));
for(const id of order){const e=edges[id],P=e.pts;for(const sg of[1,-1])for(let i=2;i<P.length-2;i++){const p=P[i],n=side(P,i),zu=p[0]+n[0]*sg*22,zv=p[1]+n[1]*sg*22,z=zone(zu,zv);if(!z||z.use==='park'||z.use==='square')continue;
  if(z.use==='house'&&e.k==='ave')continue;const S=SIZE[z.use],k0=z.use==='house'?0:Math.floor(R()*2);for(let q=k0;q<S.length;q++){const[w0,d]=S[q],w=w0*(z.use==='house'?.92+R()*.16:1),o=HW[e.k]+setB[z.use]+d/2,yaw=Math.atan2(-n[0]*sg,-n[1]*sg),t={u:p[0]+n[0]*sg*o,v:p[1]+n[1]*sg*o,w,d,yaw};let ok=true;
    for(let a=-1;a<=1&&ok;a+=.25)for(let b=-1;b<=1;b+=.25){const c=corner(t,a,b);if(at(gap,...c)<setB[z.use]-.9||at(dk,...c)){ok=false;break}const g=ground(...c);if(g<-2.5||z.use==='house'&&Math.abs(level(...c)-nat[Math.round((c[1]-V0)/G)*GW+Math.round((c[0]-U0)/G)])>13){ok=false;break}}if(!ok)continue;
    const I=Math.floor(t.u/50),J2=Math.floor(t.v/50);for(let a=-1;a<2&&ok;a++)for(let b=-1;b<2&&ok;b++)for(const o2 of pc.get((I+a)+','+(J2+b))||[])if(hit(t,o2)){ok=false;break}if(!ok)continue;
    t.use=z.use;t.z=z.n;t.h=+level(t.u,t.v).toFixed(2);t.r=+R().toFixed(3);t.q=+R().toFixed(3);t.fl=z.use==='tower'?Math.round(7+R()*R()*17):z.use==='lake'?4+Math.floor(R()*R()*9):z.use==='old'?3+Math.floor(R()*4):z.use==='shop'?2+Math.floor(R()*4):z.use==='mill'?2+Math.floor(R()*3):z.use==='ware'?2:1+(R()<.5);
    plots.push(t);const k=pk(t.u,t.v);(pc.get(k)||pc.set(k,[]).get(k)).push(t);break}}}
// ---------------------------------------------------------------- earthwork and areas
let cut=0,fill=0,maxCut=0,maxFill=0;const built=new Uint8Array(GW*GH);for(const p of plots)for(let a=-1;a<=1;a+=.2)for(let b=-1;b<=1;b+=.2){const c=corner(p,a,b),k=Math.round((c[1]-V0)/G)*GW+Math.round((c[0]-U0)/G);built[k]=1}
for(let k=0;k<T.length;k++){if(dS[k]<24||built[k]){built[k]=1;const u=U0+k%GW*G,v=V0+(k/GW|0)*G,d=level(u,v)-nat[k];if(d>0){fill+=d*G*G;maxFill=Math.max(maxFill,d)}else{cut-=d*G*G;maxCut=Math.max(maxCut,-d)}}}
{const m=built.slice();for(let r=0;r<3;r++){const o=m.slice();for(let k=GW;k<m.length-GW;k++)if(!o[k]&&(o[k-1]+o[k+1]+o[k-GW]+o[k+GW]>1))m[k]=1}for(let k=0;k<m.length;k++)built[k]=m[k]}
{const o=new Uint8Array(built.length),q=[0];o[0]=1;while(q.length){const k=q.pop(),i=k%GW,j=k/GW|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=i+a,y=j+b,m=y*GW+x;if(x>=0&&y>=0&&x<GW&&y<GH&&!o[m]&&!built[m]){o[m]=1;q.push(m)}}}for(let k=0;k<o.length;k++)if(!o[k])built[k]=1}
const area=(f)=>{let n=0;for(let k=0;k<built.length;k++)if(built[k]&&f(U0+k%GW*G,V0+(k/GW|0)*G))n++;return n*G*G/1e6},cnt={};for(const p of plots)cnt[p.use]=(cnt[p.use]||0)+1;
const sum={nodes:nodes.filter(n=>n.e.length).length,junctions:J.length,streets:STREETS.length,km:Object.fromEntries(Object.entries(stat).map(([k,v])=>[k,+v.km.toFixed(2)])),radius:Object.fromEntries(Object.entries(stat).map(([k,v])=>[k,Math.round(v.rad)])),grade:Object.fromEntries(Object.entries(stat).map(([k,v])=>[k,+v.grade.toFixed(1)])),minAngle:+minA.toFixed(1),minSpacing:+minSp.toFixed(1),kerbRadius:minCorner,minHeadroom:+minClear.toFixed(2),viaduct:Math.round(D.len),
  innerKm2:+area((u,v)=>zone(u,v)?.use!=='house').toFixed(3),housesKm2:+area((u,v)=>zone(u,v)?.use==='house').toFixed(3),westKm2:+area((u,v)=>zone(u,v)?.n==='West houses').toFixed(3),plots:cnt,west:plots.filter(p=>p.z==='West houses').length,earth:{cut:Math.round(cut/1000)+' k m3',fill:Math.round(fill/1000)+' k m3',maxCut:+maxCut.toFixed(1),maxFill:+maxFill.toFixed(1)}};
const f1=p=>p.map(v=>+v.toFixed(2));
export const PLAN={origin:[C.x,C.z],h:Y0,sum,nodes:nodes.map(n=>({u:+n.u.toFixed(2),v:+n.v.toFixed(2),h:+(n.h??0).toFixed(2),e:n.e,...(n.world!=null?{world:n.world}:{}),...(n.deck?{deck:1}:{})})),edges:edges.map(e=>({a:e.a,b:e.b,k:e.k,hw:HW[e.k],n:e.n,...(e.old!=null?{old:e.old}:{}),...(e.up?{up:1}:{}),len:+e.len.toFixed(1),pts:e.pts.map(f1)})),deck:{hw:HW.deck,P:D.P.map(f1),s:D.s.map(v=>+v.toFixed(1)),under},ramps:D.ramps.map(r=>({n:r.n,hw:HW.ramp,P:r.P.map(f1),land:r.land,from:+r.from.toFixed(1),dir:r.dir})),districts:DISTRICTS,plots:plots.map(p=>({...p,u:+p.u.toFixed(2),v:+p.v.toFixed(2),w:+p.w.toFixed(2),yaw:+p.yaw.toFixed(4)})),remove:GONE,cut:CUT,
  level:{g:G,u0:U0,v0:V0,w:GW,h:GH,m:Buffer.from(mk).toString('base64'),b:Buffer.from(Int16Array.from(T,(v,k)=>Math.round(level(U0+k%GW*G,V0+(k/GW|0)*G)*50)).buffer).toString('base64')}};
fs.mkdirSync(new URL('./out/',import.meta.url),{recursive:true});fs.writeFileSync(new URL('./out/city-plan.json',import.meta.url),JSON.stringify(PLAN));
if(!quiet){console.log(JSON.stringify(sum,null,1).replace(/\n\s{2,}/g,' '));console.log('trimmed:',gone.join(' | ')||'nothing');console.log('under the viaduct:',under.map(u=>u.join(' ')).join(' | '));console.log(bad.length?bad.length+' problems\n  '+bad.join('\n  '):'plan check passed')}
if(bad.length)process.exitCode=1;
if(process.env.V)for(const r of D.ramps)console.log(r.n,r.from|0,r.len|0,r.rise,r.P.filter((_,i)=>i%6===0).map(p=>p[2]).join(' '));
