// Everyday cars for the highway: nine original designs on the same design-sheet format as the rally cars, baked into
// one mesh each so a whole road full of them stays cheap to draw.
import * as THREE from 'three';
import {Geo} from './gfx.js';
import {build,profile,decal} from './body.js';
import {HEAD,TAIL,cell} from './shapes.js';
import {clamp,lerp} from './util.js';
// painted panels: triangles with a place in the paint picture
class Panel{constructor(A){this.p=[];this.u=[];this.A=A}
  v(q,m,sd){this.p.push(q[0],q[1],q[2]);const A=this.A,c=m==='side'?A.side(sd,q[1],q[2]):m==='top'?A.top(q[0],q[2]):m==='front'?A.front(q[0],q[1]):A.rear(q[0],q[1]);this.u.push(c[0]/A.cw,1-c[1]/A.H)}
  tri(a,b,c,m,sd){const n=[(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])];const o=[a[0]+b[0]+c[0],a[1]+b[1]+c[1]-1.8,clamp((a[2]+b[2]+c[2])/3,-1.2,1.2)*-3+a[2]+b[2]+c[2]];if(n[0]*o[0]+n[1]*o[1]+n[2]*o[2]<0)[b,c]=[c,b];this.v(a,m,sd);this.v(b,m,sd);this.v(c,m,sd)}
  grid(P,m,sd){for(let i=0;i<P.length-1;i++)for(let j=0;j<P[i].length-1;j++){const a=P[i][j],b=P[i+1][j],c=P[i+1][j+1],d=P[i][j+1];this.tri(a,b,c,m,sd);this.tri(a,c,d,m,sd)}}
  geo(){const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('dmg',new THREE.Float32BufferAttribute(new Float32Array(this.p.length/3),1));// smooth across gentle curves, sharp across real edges
    const p=this.p,N=p.length/3,F=new Float32Array(p.length),O=new Float32Array(p.length),M=new Map,K=new Array(N);for(let i=0;i<N;i+=3){const a=i*3,ux=p[a+3]-p[a],uy=p[a+4]-p[a+1],uz=p[a+5]-p[a+2],vx=p[a+6]-p[a],vy=p[a+7]-p[a+1],vz=p[a+8]-p[a+2],n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];for(let k=0;k<3;k++){const j=i+k,q=K[j]=Math.round(p[j*3]*2e3)+'_'+Math.round(p[j*3+1]*2e3)+'_'+Math.round(p[j*3+2]*2e3);F.set(n,j*3);(M.get(q)||M.set(q,[]).get(q)).push(j)}}
    const L=j=>Math.hypot(F[j*3],F[j*3+1],F[j*3+2])||1e-12;for(let j=0;j<N;j++){let x=0,y=0,z=0;const l=L(j);for(const k of M.get(K[j])){const d=(F[j*3]*F[k*3]+F[j*3+1]*F[k*3+1]+F[j*3+2]*F[k*3+2])/(l*L(k));if(d>.86){x+=F[k*3];y+=F[k*3+1];z+=F[k*3+2]}}const q=Math.hypot(x,y,z)||1;O[j*3]=x/q;O[j*3+1]=y/q;O[j*3+2]=z/q}g.setAttribute('normal',new THREE.BufferAttribute(O,3));return g}}
const bar=(c,y,h,a,b,o=.012)=>['c',c,o,-a,y+h,a,y+h,b,y,-b,y];
// h/t: head and tail lamp style and housing, as in shapes.js. doors: shut lines along the side. clad: grey lower body. pil: 1 keeps window pillars body colour.
// w: share of the traffic. v: how fast its driver likes to go, m/s. n: lane habit, higher keeps right.
export const CIV={
 // a tall little town car, wheels at the corners
 dot:{w:1.1,v:[24,28],n:.95,mass:920,rim:0,zF:1.64,zR:-1.68,fa:1.13,ra:-1.13,W:.80,tr:.70,R:.285,tw:.175,arch:.335,flare:.028,fw:.10,lip:.008,sill:.24,roof:1.52,
  belt:[[-1.68,1.00],[-1.1,1.00],[-.2,.965],[.7,.95],[1.15,.92],[1.64,.80]],cowl:1.10,at:.36,ct:-1.22,gd:-1.58,rf:[[.36,1.46],[.05,1.51],[-.6,1.52],[-1.22,1.46]],gw:.71,gwR:.66,rw:.56,rwR:.53,drop:.05,win:[.12,.50,.525,.90],
  sw:.27,swR:.16,nose:[[.2,-.05],[.34,.02],[.52,.035],[.7,.0],[.82,-.06]],tail:[[.2,.02],[.42,.045],[.7,.03],[1.02,-.03]],hoodCr:.07,dome:0,sec:{tuck:.07,top:.07,cr:.66,sc:.012,rise:.02},
  front:[['c','k',.006,-.56,.46,.56,.46,.50,.33,-.50,.33],bar('g',.41,.012,.54,.53),bar('g',.365,.012,.52,.51),['c','c',.010,-.30,.655,.30,.655,.29,.64,-.29,.64]],rear:[['c','k',.006,-.60,.36,.60,.36,.52,.24,-.52,.24]],
  h:['soft',.44,.725,.50,.585,1.10,.600,1.22,.775],t:['tall',.74,.97,.74,.72,1.10,.72,1.12,.975],doors:[.66,-.42],by:.60},
 // the default family hatch
 linnet:{w:1.6,v:[26,32],n:.75,mass:1280,rim:1,zF:2.06,zR:-2.02,fa:1.30,ra:-1.28,W:.885,tr:.775,R:.315,tw:.205,arch:.372,flare:.030,fw:.11,lip:.009,sill:.225,roof:1.455,
  belt:[[-2.02,1.00],[-1.4,.995],[-.4,.945],[.95,.905],[1.55,.86],[2.06,.74]],cowl:1.10,at:.30,ct:-1.40,gd:-1.90,rf:[[.30,1.40],[-.1,1.445],[-.7,1.45],[-1.40,1.385]],gw:.785,gwR:.73,rw:.575,rwR:.545,drop:.05,win:[.09,.43,.45,.80,.82,.93],
  sw:.27,swR:.15,nose:[[.18,-.05],[.3,.02],[.48,.045],[.62,.015],[.76,-.05]],tail:[[.2,.02],[.42,.05],[.65,.035],[.85,.0],[1.02,-.03]],hoodCr:.055,dome:.010,sec:{tuck:.075,top:.05,cr:.74,sc:.022,rise:.04},
  front:[['c','k',.006,-.58,.46,.58,.46,.48,.28,-.48,.28],bar('g',.40,.013,.55,.54),bar('g',.345,.013,.52,.51),['c','k',.006,-.42,.665,.42,.665,.38,.600,-.38,.600],bar('c',.628,.008,.40,.395,.012),['m','k',.006,.70,.46,.90,.48,.87,.36,.72,.34],['m','w',.012,.75,.44,.83,.445,.82,.39,.755,.385]],rear:[['c','k',.006,-.70,.40,.70,.40,.60,.235,-.60,.235],['m','r',.012,.60,.44,.80,.45,.80,.425,.60,.415]],
  h:['twin',.44,.690,.50,.600,1.18,.612,1.33,.735],t:['hook',.46,.945,.52,.830,1.16,.820,1.28,.965],doors:[.80,-.30,-1.02],by:.66},
 // three-box saloon, long wheelbase, quiet
 marlow:{w:1.4,v:[28,34],n:.6,mass:1520,rim:1,zF:2.34,zR:-2.42,fa:1.44,ra:-1.40,W:.915,tr:.80,R:.33,tw:.225,arch:.385,flare:.026,fw:.11,lip:.009,sill:.22,roof:1.435,
  belt:[[-2.42,1.005],[-1.7,1.000],[-.5,.945],[1.0,.900],[1.75,.850],[2.34,.735]],cowl:1.20,at:.36,ct:-.98,gd:-1.78,rf:[[.36,1.385],[-.1,1.43],[-.5,1.43],[-.98,1.375]],gw:.80,gwR:.735,rw:.575,rwR:.54,drop:.05,win:[.08,.42,.44,.76,.78,.90],
  sw:.28,swR:.16,nose:[[.18,-.05],[.3,.02],[.5,.05],[.62,.02],[.75,-.05]],tail:[[.2,.02],[.42,.055],[.64,.04],[.84,.02],[1.02,-.03]],hoodCr:.05,dome:.016,sec:{tuck:.08,top:.05,cr:.78,sc:.020,rise:.035},
  front:[['c','k',.006,-.36,.690,.36,.690,.42,.585,.34,.455,-.34,.455,-.42,.585],bar('c',.640,.010,.38,.385,.014),bar('c',.590,.010,.40,.40,.014),bar('c',.540,.010,.385,.38,.014),['c','k',.006,-.60,.385,.60,.385,.54,.27,-.54,.27],['m','k',.006,.68,.44,.90,.46,.88,.33,.70,.31]],rear:[['c','k',.006,-.62,.36,.62,.36,.54,.24,-.54,.24],['c','c',.012,-.44,.845,.44,.845,.44,.825,-.44,.825]],
  h:['bars',.47,.690,.51,.590,1.20,.605,1.34,.725],t:['bar',.44,.930,.48,.820,1.18,.815,1.28,.945],doors:[.86,-.30,-1.08],by:.66},
 // long-roof load carrier with rails
 tarn:{w:1.1,v:[27,33],n:.65,mass:1560,rim:1,zF:2.30,zR:-2.40,fa:1.42,ra:-1.38,W:.905,tr:.79,R:.325,tw:.215,arch:.380,flare:.028,fw:.10,lip:.009,sill:.225,roof:1.47,
  belt:[[-2.40,.985],[-1.7,.975],[-.5,.935],[1.0,.900],[1.7,.850],[2.30,.735]],cowl:1.18,at:.36,ct:-1.92,gd:-2.24,rf:[[.36,1.405],[-.1,1.455],[-1.0,1.47],[-1.92,1.425]],gw:.795,gwR:.755,rw:.585,rwR:.575,drop:.05,win:[.07,.34,.355,.62,.635,.92],
  sw:.24,swR:.12,nose:[[.18,-.05],[.3,.02],[.5,.045],[.62,.015],[.75,-.04]],tail:[[.2,.02],[.42,.05],[.68,.035],[1.0,-.01]],hoodCr:.05,dome:.012,sec:{tuck:.075,top:.045,cr:.80,sc:.016,rise:.02},
  front:[['c','k',.006,-.44,.685,.44,.685,.38,.555,-.38,.555],bar('g',.625,.012,.42,.41),['c','b',.014,-.035,.67,.035,.67,.03,.57,-.03,.57],['c','k',.006,-.62,.46,.62,.46,.52,.28,-.52,.28],bar('g',.37,.014,.57,.56),['m','w',.012,.72,.42,.82,.425,.81,.37,.725,.365]],rear:[['c','k',.006,-.66,.38,.66,.38,.56,.235,-.56,.235]],
  h:['twin',.48,.690,.50,.575,1.17,.590,1.28,.720],t:['tall',.76,1.00,.70,.66,1.14,.66,1.10,1.00],doors:[.84,-.30,-1.05],by:.62,rails:1},
 // the crossover everyone's neighbour has
 fenwick:{w:1.6,v:[27,32],n:.7,mass:1620,rim:1,zF:2.18,zR:-2.20,fa:1.36,ra:-1.34,W:.925,tr:.80,R:.355,tw:.235,arch:.425,flare:.036,fw:.10,lip:.012,sill:.30,roof:1.665,
  belt:[[-2.20,1.135],[-1.5,1.130],[-.4,1.075],[.95,1.035],[1.6,.990],[2.18,.870]],cowl:1.10,at:.36,ct:-1.60,gd:-2.06,rf:[[.36,1.60],[-.1,1.655],[-.8,1.665],[-1.60,1.595]],gw:.82,gwR:.76,rw:.615,rwR:.575,drop:.05,win:[.09,.40,.42,.74,.76,.92],
  sw:.27,swR:.17,nose:[[.26,-.06],[.40,.02],[.58,.05],[.74,.015],[.88,-.05]],tail:[[.28,-.01],[.50,.05],[.76,.045],[1.0,.02],[1.16,-.04]],hoodCr:.06,dome:.018,sec:{tuck:.075,top:.065,cr:.72,sc:.024,rise:.04},
  front:[['c','k',.006,-.50,.800,.50,.800,.44,.600,.30,.545,-.30,.545,-.44,.600],bar('g',.735,.014,.47,.455),bar('g',.670,.014,.45,.435),['c','g',.012,-.70,.44,.70,.44,.58,.33,-.58,.33],['m','k',.006,.62,.60,.92,.63,.90,.50,.66,.47],['m','w',.014,.69,.585,.82,.60,.81,.53,.70,.52]],rear:[['c','g',.012,-.80,.53,.80,.53,.66,.33,-.66,.33],['c','k',.006,-.46,.985,.46,.985,.46,.965,-.46,.965]],
  h:['bars',.52,.845,.56,.745,1.18,.760,1.33,.880],t:['rows',.48,1.06,.52,.925,1.17,.915,1.28,1.075],doors:[.86,-.30,-1.00],by:.64,clad:1,rails:1},
 // people carrier: one sweep from bumper to roof
 harbour:{w:.8,v:[25,30],n:.85,mass:1680,rim:0,zF:2.24,zR:-2.34,fa:1.46,ra:-1.38,W:.925,tr:.80,R:.325,tw:.215,arch:.380,flare:.026,fw:.10,lip:.009,sill:.24,roof:1.735,
  belt:[[-2.34,1.06],[-1.6,1.055],[-.4,1.025],[1.0,1.000],[1.65,.945],[2.24,.790]],cowl:1.50,at:.46,ct:-1.96,gd:-2.24,rf:[[.46,1.645],[0,1.71],[-.9,1.735],[-1.96,1.68]],gw:.825,gwR:.80,rw:.63,rwR:.63,drop:.055,win:[.05,.15,.165,.42,.435,.68,.695,.94],
  sw:.28,swR:.11,nose:[[.18,-.06],[.32,.02],[.52,.04],[.68,.0],[.80,-.07]],tail:[[.2,.02],[.45,.05],[.75,.03],[1.08,-.01]],hoodCr:.07,dome:0,sec:{tuck:.07,top:.055,cr:.74,sc:.014,rise:.015},
  front:[['c','k',.006,-.52,.47,.52,.47,.46,.30,-.46,.30],bar('g',.41,.014,.50,.49),bar('g',.35,.014,.48,.47),['c','c',.012,-.40,.680,.40,.680,.38,.662,-.38,.662],['c','c',.012,-.36,.632,.36,.632,.34,.616,-.34,.616],['m','w',.012,.68,.43,.80,.435,.79,.375,.685,.37]],rear:[['c','k',.006,-.62,.37,.62,.37,.54,.24,-.54,.24]],
  h:['soft',.46,.740,.52,.605,1.16,.625,1.36,.810],t:['tall',.80,1.15,.76,.74,1.10,.74,1.08,1.15],doors:[1.02,-.14,-1.02],slide:1,by:.67},
 // working van, glazed at the front only
 carter:{w:1.0,v:[24,28],n:1,mass:2150,rim:0,zF:2.62,zR:-2.74,fa:1.72,ra:-1.52,W:.985,tr:.845,R:.345,tw:.215,arch:.405,flare:.026,fw:.07,lip:.010,sill:.30,roof:2.22,
  belt:[[-2.74,1.24],[-1.6,1.24],[.6,1.235],[1.5,1.215],[2.0,1.130],[2.62,.930]],cowl:1.78,at:.98,ct:-2.58,gd:-2.70,rf:[[.98,2.07],[.55,2.19],[-1.0,2.22],[-2.58,2.19]],gw:.90,gwR:.925,rw:.76,rwR:.86,drop:.06,win:[.05,.205],
  sw:.20,swR:.04,nose:[[.24,-.04],[.38,.02],[.6,.04],[.8,.0],[.95,-.06]],tail:[[.26,.02],[.5,.03],[1.26,.0]],hoodCr:.05,dome:0,sec:{tuck:.035,top:.03,cr:.74,sc:.010,rise:0},
  front:[['c','g',.010,-.96,.52,.96,.52,.90,.28,-.90,.28],['c','k',.006,-.56,.80,.56,.80,.50,.62,-.50,.62],bar('g',.745,.016,.54,.53),bar('g',.685,.016,.52,.51),['c','k',.014,-.50,.46,.50,.46,.46,.34,-.46,.34]],rear:[['c','g',.012,-.95,.50,.95,.50,.95,.32,-.95,.32],['c','k',.005,-.004,1.26,.004,1.26,.004,.50,-.004,.50]],
  h:['soft',.60,.900,.64,.690,1.10,.705,1.18,.935],t:['tall',.84,1.24,.84,.72,.985,.72,.985,1.24],doors:[1.44,.40,-.84],slide:1,by:.71,blankR:1,panel:1},
 // four-door pickup with a tonneau
 rook:{w:.9,v:[25,31],n:.8,mass:2050,rim:1,zF:2.62,zR:-2.70,fa:1.66,ra:-1.60,W:.955,tr:.815,R:.385,tw:.255,arch:.455,flare:.042,fw:.07,lip:.014,sill:.40,roof:1.80,
  belt:[[-2.70,1.165],[-1.4,1.165],[-.2,1.150],[1.1,1.130],[1.9,1.095],[2.62,1.010]],cowl:1.26,at:.52,ct:-.86,gd:-1.06,rf:[[.52,1.735],[.1,1.79],[-.4,1.80],[-.86,1.76]],gw:.835,gwR:.80,rw:.645,rwR:.645,drop:.045,win:[.09,.50,.525,.93],
  sw:.14,swR:.03,nose:[[.34,-.04],[.48,.02],[.66,.04],[.86,.02],[1.02,-.03]],tail:[[.42,.04],[.60,.05],[.70,.0],[1.18,.0]],hoodCr:.045,dome:.026,sec:{tuck:.045,top:.04,cr:.76,sc:.018,rise:0},
  front:[['c','k',.006,-.58,.955,.58,.955,.54,.690,-.54,.690],bar('b',.815,.028,.57,.56,.016),['c','c',.010,-.60,.970,.60,.970,.60,.955,-.60,.955],['c','g',.014,-.80,.60,.80,.60,.72,.42,-.72,.42],['m','w',.018,.60,.56,.72,.56,.71,.49,.61,.49]],rear:[['c','c',.030,-.90,.66,.90,.66,.90,.55,-.90,.55],['c','k',.006,-.16,1.06,.16,1.06,.16,.99,-.16,.99]],
  h:['bars',.62,.950,.62,.785,1.09,.790,1.15,.965],t:['tall',.84,1.12,.84,.76,.985,.76,.985,1.12],doors:[1.00,-.12,-.98],by:.88,bed:1,clad:1},
 // low two-door for the outside lane
 vesper:{w:.6,v:[31,38],n:.25,mass:1430,rim:1,zF:2.24,zR:-2.16,fa:1.34,ra:-1.30,W:.915,tr:.80,R:.335,tw:.245,arch:.392,flare:.044,fw:.14,lip:.008,sill:.20,roof:1.305,
  belt:[[-2.16,.965],[-1.5,.970],[-.6,.885],[.8,.835],[1.45,.810],[2.24,.640]],cowl:.86,at:.02,ct:-.86,gd:-1.68,rf:[[.02,1.255],[-.25,1.295],[-.5,1.30],[-.86,1.265]],gw:.755,gwR:.70,rw:.545,rwR:.52,drop:.045,win:[.09,.60,.63,.80],
  sw:.36,swR:.22,nose:[[.16,-.06],[.28,.02],[.42,.05],[.54,.0],[.66,-.09]],tail:[[.2,.02],[.4,.055],[.62,.045],[.82,.01],[.98,-.04]],hoodCr:.06,dome:.022,sec:{tuck:.09,top:.08,cr:.70,sc:.026,rise:.06},
  front:[['c','k',.006,-.52,.475,.52,.475,.44,.27,-.44,.27],bar('g',.385,.012,.49,.48),['m','k',.006,.66,.44,.92,.47,.88,.31,.70,.29]],rear:[['c','k',.006,-.66,.38,.66,.38,.54,.22,-.54,.22]],exh:[[-.52,.30,.045],[.52,.30,.045]],
  h:['hook',.50,.600,.56,.520,1.18,.530,1.36,.655],t:['bar',.10,.845,.14,.775,1.18,.770,1.30,.860],doors:[.66,-.72],by:.535}
};
export const CKEYS=Object.keys(CIV);
export const K={trim:0,paint:1,glass:2,head:3,tail:4,amber:5,rev:6};
const DUM={cw:1,H:1,side:()=>[0,0],top:()=>[0,0],front:()=>[0,0],rear:()=>[0,0]};
const COL={k:[.055,.057,.062],g:[.19,.20,.21],c:[.72,.74,.75],w:[.90,.92,.90],y:[.90,.86,.62],r:[.52,.06,.05],a:[.86,.44,.10],R:[.28,.04,.04],b:[1,1,1]},KIND={w:K.head,y:K.head,r:K.tail,R:K.trim,a:K.amber,b:K.paint};
// gathers pieces with a colour, a normal (zero where the shader should work it out) and what each piece is
class Bake{constructor(){this.p=[];this.n=[];this.c=[];this.k=[]}
  geo(g,kind,col){const p=g.attributes.position.array,n=g.attributes.normal?.array,c=g.attributes.color?.array;for(let i=0;i<p.length;i++){this.p.push(p[i]);this.n.push(n?n[i]:0);this.c.push(c?c[i]:col[i%3])}for(let i=0;i<p.length/3;i++)this.k.push(kind)}
  tris(t,kind,col){for(const q of t){this.p.push(...q);this.n.push(0,0,0);this.c.push(...col);this.k.push(kind)}}
  quad(a,b,c,d,kind,col){this.tris([a,b,c,a,c,d],kind,col)}
  trim(g){const p=g.p,c=g.c;for(let i=0;i<p.length;i++){this.p.push(p[i]);this.n.push(0);this.c.push(c[i])}for(let i=0;i<p.length/3;i++)this.k.push(K.trim)}
  build(){const g=new THREE.BufferGeometry,A=(n,a,k)=>g.setAttribute(n,new THREE.Float32BufferAttribute(a,k));A('position',this.p,3);A('normal',this.n,3);A('color',this.c,3);A('kd',this.k,1);return g}}
const clip1=(p,hi)=>{const o=[],n=p.length/2;for(let i=0;i<n;i++){const a=p[i*2],y=p[i*2+1],j=(i+1)%n,b=p[j*2],w=p[j*2+1],A=hi?a>=1:a<=1,B=hi?b>=1:b<=1;if(A)o.push(a,y);if(A!==B)o.push(1,y+(w-y)*(1-a)/(b-a))}return o};
export function civMesh(s){
  const B=new Panel(DUM),G=new Panel(DUM),X=new Panel(DUM),T=new Geo,O=new Bake,dk=[.12,.123,.13],bk=[.07,.072,.078];
  // the glasshouse arrives as single cells in a fixed order, which tells a pillar between two windows from a pillar at either end
  const nT=8,seg=[0,...s.win,1],isG=[];for(let i=0;i<seg.length-1;i++){const n=Math.max(1,Math.round((seg[i+1]-seg[i])*11));for(let k=0;k<n;k++)isG.push(i%2===1)}const f0=isG.indexOf(true),f1=isG.lastIndexOf(true);let q=0;
  const cellOf=()=>{const i=Math.floor(q/nT)%isG.length,j=q%nT;q++;return[i,j]},small=(P,m)=>m==='side'&&P.length===2&&P[0].length===2;
  const Bw={grid:(P,m,sd)=>{if(small(P,m)){const[i,j]=cellOf();if(!s.pil&&i>f0&&i<f1&&j>=1&&j<7){X.grid(P,m,sd);return}}B.grid(P,m,sd)}},Gw={grid:(P,m,sd)=>{if(small(P,m))cellOf();if(s.blankR&&m!=='side'&&P[0][0][2]<0){B.grid(P,m,sd);return}G.grid(P,m,sd)}};
  const P=build(s,Bw,Gw);O.geo(B.geo(),K.paint,COL.b);if(G.p.length)O.geo(G.geo(),K.glass,[.10,.14,.17]);if(X.p.length)O.geo(X.geo(),K.trim,[.06,.062,.068]);
  // wells and floor
  for(const sd of[1,-1])for(const a of[s.fa,s.ra]){let c0=null;for(let i=0;i<=12;i++){const z=a+Math.cos(i/12*Math.PI)*s.arch*.998,y=P.yb(z),x=P.sx(z,y),c=[[sd*(x-.004),y,z],[sd*(x-.05),y+.012,z],[sd*(x-.34),y+.03,z]];if(c0){T.quad(c0[0],c[0],c[1],c0[1],dk);T.quad(c0[1],c[1],c[2],c0[2],bk)}c0=c}}
  const fl=s.sill+.02;T.box(0,fl+.05,(s.zF+s.zR)/2,s.tr-s.tw/2-.06,.06,(s.zF-s.zR)/2-.30,bk);for(const z of[s.fa,s.ra]){const t=s.R+s.arch+.03;T.box(0,(fl+t)/2,z,s.tr-s.tw/2-.07,(t-fl)/2,s.arch*.99,bk)}
  // lamps and faces
  const lay=(d,f)=>{const[m,c,o]=d,p=d.slice(3),wr=p.some((v,i)=>!(i%2)&&v>1.0001);for(const sg of m==='c'?[1]:[1,-1]){const put=(r,fn)=>{if(r.length>=6)O.tris(decal(r,fn,.10),KIND[c]??K.trim,COL[c])};put(wr?clip1(p,0):p,(u,y)=>P.face(f,u*sg,y,o));if(wr)put(clip1(p,1),(u,y)=>P.side(sg,f>0?s.zF-(u-1):s.zR+(u-1),y,o))}};
  for(const d of s.front)lay(d,1);for(const d of s.rear)lay(d,-1);
  lay(['m','k',.005,...s.h.slice(1)],1);for(const d of HEAD[s.h[0]](cell(s.h.slice(1))))lay(d,1);lay(['m','k',.004,...s.t.slice(1)],-1);for(const d of TAIL[s.t[0]](cell(s.t.slice(1))))lay(d[1]==='w'?['m','g',...d.slice(2)]:d,-1);
  // plates and a badge
  const pl=(f,y)=>{const w=.26/s.W;lay(['c','k',.016,-w*1.06,y+.066,w*1.06,y+.066,w*1.06,y-.066,-w*1.06,y-.066],f);O.tris(decal([-w,y+.055,w,y+.055,w,y-.055,-w,y-.055],(u,Y)=>P.face(f,u,Y,.022),.2),K.trim,f>0?[.93,.92,.87]:[.93,.80,.34])};pl(1,s.nose[0][0]+.18);pl(-1,s.bed?.86:s.by??.66);
  const bd=(f,y)=>lay(['c','c',.018,...Array.from({length:8},(_,i)=>[Math.sin(i/8*6.283)*.036/s.W,y+Math.cos(i/8*6.283)*.026]).flat()],f);bd(1,s.nose.at(-1)[0]-.12);if(!s.bed)bd(-1,(s.by??.66)+.16);
  // shut lines, handles, cladding, sill
  const strip=(z,y0,y1,w=.0055,c=bk,o=.004)=>{for(const sd of[1,-1]){const n=7;for(let i=0;i<n;i++){const a=lerp(y0,y1,i/n),b=lerp(y0,y1,(i+1)/n);O.quad(P.side(sd,z-w,a,o),P.side(sd,z+w,a,o),P.side(sd,z+w,b,o),P.side(sd,z-w,b,o),K.trim,c)}}};
  const run=(z0,z1,y0,y1,c,o,k=K.trim)=>{const n=Math.max(2,Math.round((z1-z0)/.16));for(const sd of[1,-1])for(let i=0;i<n;i++){const a=lerp(z0,z1,i/n),b=lerp(z0,z1,(i+1)/n),Y=typeof y0==='function'?y0:()=>y0,Z=typeof y1==='function'?y1:()=>y1;O.quad(P.side(sd,a,Y(a),o),P.side(sd,b,Y(b),o),P.side(sd,b,Z(b),o),P.side(sd,a,Z(a),o),k,c)}};
  const D=s.doors,yB=z=>P.belt(z)-.012,yS=z=>Math.max(s.sill+.055,P.yb(z)+.03);for(const z of D)strip(z,yS(z),yB(z));run(D.at(-1),D[0],s.sill+.05,s.sill+.060,bk,.004);
  for(let i=0;i<D.length-1;i++){const z=D[i+1]+(s.slide&&i===1?(D[i]-D[i+1])-.17:.17);for(const sd of[1,-1]){const y=P.belt(z)-.10,p=P.side(sd,z,y,.012);T.box(p[0],y,z,.013,.014,.085,s.clad?[.12,.12,.125]:COL.c)}}
  if(s.slide)run(D.at(-1)-.55,D[1],z=>P.belt(z)-.055,z=>P.belt(z)-.043,bk,.004);
  if(s.clad){const c=[.17,.175,.185];run(s.ra+s.arch+.03,s.fa-s.arch-.03,s.sill,s.sill+.15,c,.010);for(const a of[s.fa,s.ra])for(const sd of[1,-1]){let u=null;for(let i=0;i<=14;i++){const t=i/14*Math.PI,r0=s.arch,r1=s.arch+.055,A=[a+Math.cos(t)*r0,s.R+.01+Math.sin(t)*r0],C=[a+Math.cos(t)*r1,s.R+.01+Math.sin(t)*r1],k=[P.side(sd,A[0],Math.max(A[1],P.yb(A[0])),.012),P.side(sd,C[0],C[1],.012)];if(u)O.quad(u[0],k[0],k[1],u[1],K.trim,c);u=k}}}
  // bonnet and boot lines
  const across=(z,w,U=.86)=>{const n=8;for(let i=0;i<n;i++){const a=lerp(-U,U,i/n),b=lerp(-U,U,(i+1)/n);O.quad(P.deck(a,z-w,.005),P.deck(b,z-w,.005),P.deck(b,z+w,.005),P.deck(a,z+w,.005),K.trim,bk)}},along=(u,z0,z1,w=.004)=>{const n=7;for(const x of[1,-1])for(let i=0;i<n;i++){const a=lerp(z0,z1,i/n),b=lerp(z0,z1,(i+1)/n);O.quad(P.deck(x*u-w/s.W,a,.005),P.deck(x*u+w/s.W,a,.005),P.deck(x*u+w/s.W,b,.005),P.deck(x*u-w/s.W,b,.005),K.trim,bk)}};
  across(s.zF-.10,.005);along(.86,s.cowl-.02,s.zF-.10);if(s.gd-s.zR>.35&&!s.bed){across(s.gd-.06,.005,.80);along(.80,s.zR+.02,s.gd-.06)}
  if(s.bed){const z0=s.zR+.07,z1=s.gd-.05,u=.90;for(let i=0;i<6;i++){const a=lerp(z0,z1,i/6),b=lerp(z0,z1,(i+1)/6);for(let j=0;j<4;j++){const l=lerp(-u,u,j/4),r=lerp(-u,u,(j+1)/4);O.quad(P.deck(l,a,.012),P.deck(r,a,.012),P.deck(r,b,.012),P.deck(l,b,.012),K.trim,i%2?[.13,.133,.14]:[.115,.118,.125])}}}
  // mirrors, wipers, aerial, rails, exhausts
  for(const x of[1,-1]){const z=lerp(s.cowl,s.at,.22)-.10,y=P.belt(z)+.105,h=s.panel?.13:.062,X0=x*(s.gw+(s.panel?.10:.115)),c=s.panel||s.clad?COL.g:null,m=(a,b,q,e=1)=>[X0+a*.085*e,y+b*h*e,z+q],Q=(a,b,c1,d)=>c?O.quad(a,b,c1,d,K.trim,c):O.quad(a,b,c1,d,K.paint,COL.b);Q(m(-1,-1,.07,.72),m(1,-1,.07,.72),m(1,1,.07,.72),m(-1,1,.07,.72));for(const[a,b]of[[[-1,-1],[1,-1]],[[1,-1],[1,1]],[[1,1],[-1,1]],[[-1,1],[-1,-1]]])Q(m(...a,.07,.72),m(...b,.07,.72),m(...b,-.035),m(...a,-.035));O.quad(m(-1,-1,-.036),m(1,-1,-.036),m(1,1,-.036),m(-1,1,-.036),K.trim,[.40,.47,.52]);T.cyl([x*(s.gw-.03),y-h-.01,z+.01],[x*(s.gw+.06),y-h*.5,z+.01],.018,.015,5,bk,false)}
  for(const[a,b]of[[-.46,.04],[.10,.56]]){const y=P.belt(s.cowl)+.045,z=s.cowl+.10;T.cyl([a,y-.01,z],[b,lerp(y,P.roof(s.at),.09),lerp(z,s.at,.11)],.008,.006,4,bk,false)}
  if(s.rails)for(const x of[1,-1]){const X=x*(s.rwR-.05),Y=t=>P.roof(lerp(s.at,s.ct,t))-s.drop*.42,q=.08,n=5;for(let i=0;i<n;i++){const a=lerp(q,1-q,i/n),b=lerp(q,1-q,(i+1)/n);T.cyl([X,Y(a)+.045,lerp(s.at,s.ct,a)],[X,Y(b)+.045,lerp(s.at,s.ct,b)],.015,.015,6,COL.g,false)}for(const t of[q,.5,1-q])T.box(X,Y(t)+.02,lerp(s.at,s.ct,t),.014,.03,.045,bk)}
  if(!s.panel&&!s.bed)T.box(0,P.roof(s.ct+.18)+.005,s.ct+.18,.02,.026,.055,bk,.4);
  for(const[x,y,r]of s.exh||[[-.48,s.sill+.02,.032]]){const z=P.face(-1,0,Math.max(y,s.tail[0][0]+.02))[2];T.cyl([x,y,z+.2],[x,y,z-.03],r,r,9,COL.c,false);T.cyl([x,y,z],[x,y,z-.025],r*.8,r*.8,9,bk,true)}
  O.trim(T);return O.build()}
// the same car from far away: a couple of hundred triangles, wheels included
export function civFar(s){const P=profile(s),O=new Bake,b=COL.b,gl=[.10,.14,.17],bk=[.07,.072,.078],Z=[s.zR,s.ra-s.arch*.8,s.ra+s.arch*.8,(s.ra+s.fa)/2,s.fa-s.arch*.8,s.fa+s.arch*.8,s.zF],Y=z=>[s.sill,lerp(s.sill,P.belt(z),.62),P.belt(z)];
  for(let i=0;i<Z.length-1;i++){const A=Y(Z[i]),C=Y(Z[i+1]);for(const sd of[1,-1])for(let j=0;j<2;j++)O.quad(P.side(sd,Z[i],A[j]),P.side(sd,Z[i+1],C[j]),P.side(sd,Z[i+1],C[j+1]),P.side(sd,Z[i],A[j+1]),K.paint,b);O.quad(P.deck(-1,Z[i]),P.deck(1,Z[i]),P.deck(1,Z[i+1]),P.deck(-1,Z[i+1]),s.bed&&i<2?K.trim:K.paint,s.bed&&i<2?bk:b)}
  for(const f of[1,-1]){const z=f>0?s.zF:s.zR,y=[(f>0?s.nose:s.tail)[0][0],P.belt(z)*.6,P.belt(z)];for(let j=0;j<2;j++)for(const[u,v]of[[-1,0],[0,1]])O.quad(P.face(f,u,y[j]),P.face(f,v,y[j]),P.face(f,v,y[j+1]),P.face(f,u,y[j+1]),K.paint,b);const h=f>0?s.h:s.t,ys=h.slice(1).filter((_,i)=>i%2),y0=Math.min(...ys),y1=Math.min(Math.max(...ys),P.belt(z)-.01),u0=h[1];for(const x of[1,-1])O.quad(P.face(f,x*u0,y0,.03),P.face(f,x*.97,y0,.03),P.face(f,x*.97,y1,.03),P.face(f,x*u0,y1,.03),f>0?K.head:K.tail,f>0?COL.w:COL.r);O.quad(P.face(f,-.5,s.sill+.02,.02),P.face(f,.5,s.sill+.02,.02),P.face(f,.5,s.sill+.2,.02),P.face(f,-.5,s.sill+.2,.02),K.trim,bk)}
  const A=x=>[x*s.gw,P.belt(s.cowl),s.cowl],C=x=>[x*s.rw,P.roof(s.at)-s.drop*.5,s.at],E=x=>[x*s.rwR,P.roof(s.ct)-s.drop*.5,s.ct],F=x=>[x*s.gwR,P.belt(s.gd),s.gd],mix=(p,q,t)=>p.map((v,i)=>lerp(v,q[i],t)),M=x=>[x*(s.rw+.01),s.roof-s.drop*.5,(s.at+s.ct)/2];
  O.quad(A(-1),A(1),C(1),C(-1),K.glass,gl);O.quad(F(1),F(-1),E(-1),E(1),s.blankR?K.paint:K.glass,s.blankR?b:gl);O.quad(C(-1),C(1),M(1),M(-1),K.paint,b);O.quad(M(-1),M(1),E(1),E(-1),K.paint,b);
  for(const x of[1,-1]){O.quad(F(x),A(x),C(x),E(x),K.paint,b);O.tris([C(x),M(x),E(x)],K.paint,b);const w0=s.win[0],w1=s.win.at(-1),q=(u,t)=>{const p=mix(mix(A(x),F(x),u),mix(C(x),E(x),u),t);p[0]+=x*.02;return p};O.quad(q(w1,.12),q(w0,.12),q(w0,.86),q(w1,.86),K.glass,gl);for(const z of[s.fa,s.ra]){const X=x*(P.sx(z,s.R+.1)+.006),n=8,r=s.R;for(let i=0;i<n;i++){const a=i/n*6.2832,e=(i+1)/n*6.2832;O.tris([[X,r,z],[X,r+Math.cos(a)*r,z+Math.sin(a)*r],[X,r+Math.cos(e)*r,z+Math.sin(e)*r]],K.trim,bk);O.tris([[X+x*.01,r,z],[X+x*.01,r+Math.cos(a)*r*.58,z+Math.sin(a)*r*.58],[X+x*.01,r+Math.cos(e)*r*.58,z+Math.sin(e)*r*.58]],K.trim,[.56,.57,.58])}}}
  return O.build()}
// one wheel, unit radius and unit width, outer face toward +x. 0 plain cover, 1 alloy
export function civWheel(kind){const g=new Geo,n=22,P=(x,r,i)=>{const a=i/n*6.2832;return[x,Math.cos(a)*r,Math.sin(a)*r]},bl=[.09,.09,.095],T=[.125,.125,.13],c=kind?[.72,.73,.75]:[.62,.63,.64],dk=[.10,.10,.11],ri=.64;
  for(let i=0;i<n;i++){g.quad(P(-.44,1,i),P(-.44,1,i+1),P(.44,1,i+1),P(.44,1,i),i%2?T:bl);for(const x of[1,-1]){g.quad(P(x*.44,1,i),P(x*.44,1,i+1),P(x*.5,.90,i+1),P(x*.5,.90,i),bl);g.quad(P(x*.5,.90,i),P(x*.5,.90,i+1),P(x*.47,ri,i+1),P(x*.47,ri,i),T)}g.quad(P(.47,ri,i),P(.47,ri,i+1),P(.40,ri*.93,i+1),P(.40,ri*.93,i),c);g.tri(P(-.4,ri,i),P(-.4,ri,i+1),[-.4,0,0],dk);if(kind){g.quad(P(.40,ri*.93,i),P(.40,ri*.93,i+1),P(.05,ri*.9,i+1),P(.05,ri*.9,i),dk);g.tri(P(.05,ri*.9,i),P(.05,ri*.9,i+1),[.05,0,0],dk)}else{g.quad(P(.40,ri*.93,i),P(.40,ri*.93,i+1),P(.44,ri*.70,i+1),P(.44,ri*.70,i),i%2?dk:c);g.quad(P(.44,ri*.70,i),P(.44,ri*.70,i+1),P(.48,ri*.30,i+1),P(.48,ri*.30,i),c);g.tri(P(.48,ri*.30,i),P(.48,ri*.30,i+1),[.49,0,0],c.map(v=>v*.85))}}
  if(kind)for(let i=0;i<5;i++){const a=i/5*6.2832,q=(x,r,o)=>[x,Math.cos(a+o)*r,Math.sin(a+o)*r];for(const o of[-.15,.15])g.quad(q(.34,ri*.18,o*2.2-.12),q(.34,ri*.18,o*2.2+.12),q(.42,ri*.94,o+.055),q(.42,ri*.94,o-.055),c)}if(kind)g.cyl([.26,0,0],[.38,0,0],.17,.14,9,c.map(v=>v*.9));
  const G=g.build(),k=new Float32Array(G.attributes.position.count);G.setAttribute('kd',new THREE.BufferAttribute(k,1));G.attributes.normal.array.fill(0);return G}
