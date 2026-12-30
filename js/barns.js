// The barns with a car in them. From outside each is a shut barn at the end of a track. Inside is somebody's workshop that was left one day and
// never opened again: hay, a bench, parts, rafters full of things, no two alike. The doors, the dust and the inside are here; the scene in which one
// is opened is in find.js, and the cloth over the car in cloth.js.
import * as THREE from 'three';
import {W,heightBase} from './world.js';
import {Kit,T,O,mul} from './garagekit.js';
import {mat,U} from './gfx.js';
import {rng,lerp,clamp} from './util.js';
const PI=Math.PI,H=Math.hypot,HW=4.2,HD=5.6,GAP=2.86,TALL=3.98; // half width and depth of a barn, half the doorway and its height
// out: the paint outside
export const PAST={ // what each one used to be. wall: the boards inside, cloth: the tarp
  trophy:{out:[.66,.28,.20],of:'a farm that raced trucks',cloth:[.20,.33,.50],wood:[.50,.36,.27]},kuroha:{out:[.50,.42,.34],of:'a tuner who moved to the city',cloth:[.34,.38,.32],wood:[.44,.36,.30]},
  baron:{out:[.62,.24,.18],of:'a tidy old mechanic',cloth:[.52,.47,.36],wood:[.54,.42,.31]},valkyrie:{out:[.44,.24,.20],of:'a man with too many engines',cloth:[.50,.24,.16],wood:[.40,.31,.26]},
  vortex:{out:[.66,.60,.48],of:'somebody who built it all himself',cloth:[.30,.42,.40],wood:[.62,.54,.42]},sylph:{out:[.36,.46,.46],of:'a family that went to the lake',cloth:[.62,.55,.34],wood:[.40,.44,.42]},
  hakone:{out:[.68,.34,.22],of:'a body shop on the side',cloth:[.40,.42,.46],wood:[.48,.37,.29]},titan:{out:[.42,.38,.30],of:'a sawmill',cloth:[.28,.36,.24],wood:[.48,.38,.28]}};
const near=(o,b,r)=>H(o.x-b.x,o.z-b.z)<r;
export const spot=(b,u,v)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw);return[b.x+c*u+s*v,b.z-s*u+c*v]};
export const inBarn=(b,x,z)=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),a=x-b.x,d=z-b.z;return[c*a-s*d,s*a+c*d]};
// what is solid about them, worked out after everything else on the map so that nothing else had to move
export function layBarns(){for(const b of W.barns){const box=(u,v,hx,hz,h=4.6)=>{const[x,z]=spot(b,u,v),o={x,z,yaw:b.yaw,hx,hz,y0:b.y-1,y1:b.y+h};W.boxes.push(o);return o};for(const s of[1,-1]){box(s*(GAP+HW)/2,HD-.1,(HW-GAP)/2,.16);box(s*3.55,-.4,.55,4.7,1.4)}box(0,-5.0,2.9,.45,1.4);b.shut=box(0,HD+.02,GAP,.12);
    // nothing left standing right in front of the doors
    const [fx,fz]=spot(b,0,HD+4.5),f={x:fx,z:fz};for(const k of['tprops','decor'])W[k]=W[k].filter(o=>!near(o,f,5));W.lotTrees=W.lotTrees.filter(t=>H(t[0]-fx,t[1]-fz)>5.5)}}
// ---------------------------------------------------------------- the inside
const wd=[.46,.35,.24],w2=[.36,.28,.20],hay=[.74,.61,.31],rst=[.42,.25,.15],stl=[.46,.46,.45],dk=[.14,.14,.145],grn=[.22,.34,.24],red=[.52,.15,.11],blu=[.18,.29,.42],yel=[.70,.54,.18],crm=[.72,.68,.56],card=[.58,.46,.31];
const P={ // props with their backs to a wall, front to +z, about 1.6 m wide
  bench(t,R,o={}){for(const x of[-.85,.85])for(const z of[-.24,.24])t.box(x,.42,z,.05,.42,.05,w2);t.box(0,.87,0,.98,.035,.34,wd,0,.006);t.box(0,.26,0,.9,.02,.28,w2);O.vise(t,-.7,.905,.12,0,o.vise||[.30,.26,.22]);if(o.open!==0)O.toolbox(t,.45,.905,.02,o.c||red,.2,1);else O.battery(t,.5,.905,0,.3);O.tin(t,.02,.905,-.18,.04,.12,null,rst);O.tin(t,.13,.905,-.2,.05,.09,null,grn);O.jar(t,-.2,.905,-.2,[.40,.30,.20]);O.rag(t,-.12,.905,.15,[.44,.20,.14],1.2,.6);t.at(-.32,.93,.02,()=>T.hammer(t,.30),.4,-PI/2);t.at(.12,.92,.14,()=>T.spanner(t,.24,stl),1.1,-PI/2);O.carton(t,-.45,.285,0,.18,.12,.16,null,.1,0,card);O.jerry(t,.4,.285,0,o.can||red,.3)},
  board(t,R){t.box(0,1.75,-.32,.95,.55,.02,[.34,.26,.18]);const L=[['spanner',.26],['spanner',.22],['spanner',.18],['hammer',.30],['pliers',.2,red],['driver',.22,yel],['adj',.24],['clamp',.24],['bar',.34],['snips']];let x=-.82;for(const[k,...a]of L){if(R()<.16){x+=.18;continue}t.at(x,2.14-R()*.05,-.285,()=>T[k](t,...(k==='spanner'?[a[0],stl]:a)),0,0,(R()-.5)*(R()<.2?1.2:.12));x+=.18}t.at(-.5,1.55,-.285,()=>T.hacksaw(t));t.at(.35,1.60,-.285,()=>T.saw(t))},
  shelf(t,R){for(const x of[-.8,.8])for(const z of[-.2,.2])t.box(x,1.0,z,.03,1.0,.03,w2);for(let j=0;j<4;j++){const y=.12+j*.56;t.at(0,y,0,()=>t.box(0,0,0,.86,.018,.24,wd),0,0,(j===2?.03:0));let x=-.7;while(x<.68){const q=R(),z=(R()-.5)*.12;if(q<.28){O.tin(t,x,y+.02,z,.045,.12,null,[rst,grn,blu,crm][R()*4|0]);x+=.13}else if(q<.42){O.jar(t,x,y+.02,z,[.42,.32,.20]);x+=.12}else if(q<.55){O.bottle(t,x,y+.02,z,[dk,grn,red][R()*3|0],null,R());x+=.15}else if(q<.68){O.carton(t,x+.08,y+.02,z,.10,.08,.12,null,R()*.5,0,card);x+=.28}else if(q<.76){O.disc(t,x+.08,y+.04,z,.12);x+=.28}else if(q<.84){O.piston(t,x+.03,y+.02,z,1.3);x+=.13}else if(q<.92){O.filter(t,x+.03,y+.02,z,[.50,.30,.14]);x+=.12}else x+=.16}}},
  engine(t,R,o={}){O.stand(t,0,0,.2);t.at(0,.32,-.02,()=>O.engine(t,o.c||[.30,.29,.27],o.lid||rst),.2)},
  crateEngine(t,R){O.crate(t,0,0,0,.42,.16,.42,.1,w2);t.at(0,.26,0,()=>O.engine(t,[.32,.31,.30],[.36,.34,.32]),.4,0,.06)},
  hoist(t){O.hoist(t,0,.1,0)},
  tyres(t,R){for(let i=0;i<4;i++)O.tyre(t,-.42+R()*.05,.10+i*.2,-.05+R()*.05,.33,.2,i%2?rst:null);for(let i=0;i<2;i++)O.tyre(t,.35+R()*.05,.10+i*.2,0,.33,.2,i?stl:null);O.tyre(t,.02,.31,.38,.32,.19,rst,PI/2-.22,.3)},
  bigtyres(t,R){O.tyre(t,-.25,.62,-.02,.62,.36,rst,PI/2-.16,.05);O.tyre(t,.5,.17,.1,.5,.34,rst);O.tyre(t,.52,.5,.1,.5,.32,null)},
  drums(t,R){O.drum(t,-.45,0,0,blu,null,.4);O.drum(t,.18,0,-.05,rst,null,2);t.at(.62,.29,.42,()=>O.drum(t,0,0,-.4,[.40,.36,.22]),1.2,PI/2);O.jerry(t,-.1,0,.42,grn,.5)},
  hay(t,R,o={}){const n=o.n||6;for(let i=0;i<n;i++){const r=i<3?0:i<5?1:2;t.at(-.62+(i<3?i:i<5?i-2.5:.6)*.64,.2+r*.39,-.05+(R()-.5)*.1,()=>bale(t,R),(R()-.5)*.25)}loose(t,R,0,.45,.6,26)},
  sofa(t){O.sofa(t,0,0,0,[.34,.18,.13]);O.carton(t,.4,.44,0,.2,.13,.16,null,.3,0,card)},
  fridge(t,R){O.fridge(t,-.3,0,0,[0,0,.001,.001]);O.gas(t,.45,-.05,.1,[0,0,.001,.001])},
  seats(t,R){for(const[x,a,c]of[[-.45,.25,dk],[.3,-.3,red]])t.at(x,0,0,()=>seat(t,c),a);O.steer(t,.72,.17,.38,.17,.2,-1.2)},
  doors(t,R,o={}){const C=o.cols||[red,crm,blu];C.forEach((c,i)=>t.at(-.45+i*.42,0,-.10+i*.09,()=>cardoor(t,c),(R()-.5)*.1,-.13))},
  hoods(t,R,o={}){const C=o.cols||[grn,[.62,.62,.58]];C.forEach((c,i)=>t.at(-.2+i*.35,.02,-.05+i*.12,()=>t.cut([[-.66,0],[.66,0],[.60,1.05],[.5,1.12],[-.5,1.12],[-.60,1.05]],.03,c,1),0,-.15))},
  axle(t,R){O.axle(t,-.55,0,0,.3,rst);O.axle(t,.55,0,0,.3,rst);t.cyl([-.75,.33,0],[.75,.33,0],.045,.045,10,rst);t.ball(.05,.33,0,.13,rst,0,10,.9);O.disc(t,-.8,.33,0,.14,0,0);t.cyl([.74,.33,0],[.80,.33,0],.14,.14,18,rst)},
  crates(t,R){O.crate(t,-.4,0,0,.32,.17,.26,.1,w2);O.crate(t,.32,0,0,.32,.17,.26,-.15,wd);O.crate(t,-.05,.36,0,.32,.17,.26,.25,w2);for(let i=0;i<5;i++)O.piston(t,-.55+i*.09,.12,.02+(i%2)*.1,1.3);O.gear(t,.3,.24,0,.09,16,-1.2);O.spring(t,.45,.1,0,.05,.26,rst);O.shock(t,.15,.12,.1,yel,.2,0,1.2)},
  chest(t,R,o={}){O.cab(t,0,0,.36,5,o.c||red,0,0,.8,.24);O.toolbox(t,0,.95,0,blu,.15,0)},
  compressor(t){O.compressor(t,0,.05,PI/2,[0,0,.001,.001])},
  radiators(t,R){for(let i=0;i<3;i++)t.at(-.35+i*.32,0,-.08+i*.08,()=>{t.box(0,.30,0,.30,.26,.03,[.20,.20,.19]);t.box(0,.58,0,.31,.035,.04,[.52,.40,.22],2);t.box(0,.03,0,.31,.03,.04,[.52,.40,.22],2);for(let j=0;j<9;j++)t.box(-.26+j*.065,.30,.031,.004,.25,.004,stl)},.1*i,-.2);O.bucket(t,.6,.25,[.40,.42,.42])},
  logs(t,R){for(let r=0;r<4;r++)for(let i=0;i<5-r;i++)t.cyl([-.75+(R()-.5)*.1,.14+r*.23,-.35+(i+r*.5)*.24],[.75+(R()-.5)*.1,.14+r*.23,-.35+(i+r*.5)*.24],.125,.115,9,[.36,.27,.18])},
  lumber(t,R){for(let r=0;r<7;r++)for(let i=0;i<4;i++)t.at(-.0+(R()-.5)*.12,.05+r*.075,-.3+i*.2,()=>t.box(0,0,0,.95,.03,.09,[.60-.05*R(),.48,.32]));t.at(.2,.62,.0,()=>saw_(t),.3)},
  bike(t){t.at(0,.0,.05,()=>bike(t,[.24,.40,.44]),PI/2+.1,0,.12)},
  churns(t,R){for(const[x,z,s]of[[-.5,0,1],[-.1,-.1,1.05],[.3,.05,.95]])t.lathe(x,0,z,[[.001,0],[.17,0],[.175,.03],[.175,.42*s],[.10,.55*s],[.10,.64*s],[.135,.66*s],[.13,.70*s],[.001,.71*s]],16,stl,2);O.bucket(t,.7,.2,stl)},
  stove(t){t.box(0,.36,0,.30,.24,.24,dk,1,.02);for(const x of[-.22,.22])for(const z of[-.16,.16])t.box(x,.06,z,.03,.07,.03,dk);t.box(0,.36,.245,.16,.13,.01,[.20,.20,.20]);t.cyl([0,.6,-.05],[0,3.6,-.05],.075,.075,12,[.22,.21,.20]);O.mug(t,.15,.6,.1,crm);t.lathe(-.12,.6,.06,[[.001,0],[.09,0],[.10,.10],[.06,.15],[.001,.17]],14,blu,1)},
  boat(t){t.at(0,.55,.0,()=>canoe(t,[.50,.20,.14],1.15),PI/2);for(const x of[-.9,.9]){t.box(x,.27,0,.03,.27,.3,wd);t.box(x,.54,0,.03,.03,.36,wd)}},
  fishing(t,R){for(let i=0;i<4;i++)t.cyl([-.4+i*.16,0,.05],[-.5+i*.2,2.2,-.25],.010,.004,5,[.40,.28,.16]);O.crate(t,.45,0,0,.28,.14,.2,.1,wd);t.ball(.35,.37,.02,.11,red,1);t.ball(.55,.36,.05,.10,crm,1);t.box(-.35,.14,.25,.2,.14,.13,grn,1,.02)},
  spool(t){t.cyl([0,.03,0],[0,.09,0],.5,.5,22,wd);t.cyl([0,.09,0],[0,.62,0],.22,.22,16,w2);t.cyl([0,.62,0],[0,.68,0],.5,.5,22,wd);O.radio(t,.05,.68,-.1,[0,0,.001,.001],.3);O.mug(t,-.2,.68,.15,crm,.4);O.tin(t,.25,.68,.18,.05,.13,null,rst)},
  gym(t,R){O.stool(t,-.4,.1,red,.55);O.broom(t,.1,-.2,.2);O.creeper(t,.55,.1,.4)}};
// smaller shapes nobody else needs
function bale(t,R,c=hay){const k=.88+R()*.2;t.box(0,0,0,.31,.19,.22,mul(c,k),9,.015);for(const x of[-.15,.15])for(const[y,z,a,b]of[[.193,0,.004,.22],[0,.223,.19,.004]])t.box(x,y,z,.008,a,b,[.40,.30,.16])}
function loose(t,R,x0,z0,r,n,y=.008){for(let i=0;i<n;i++){const a=R()*6.28,d=Math.sqrt(R())*r,x=x0+Math.cos(a)*d,z=z0+Math.sin(a)*d*.7,l=.05+R()*.10,b=R()*3.14,w=.006;t.quad([x-Math.cos(b)*l-Math.sin(b)*w,y+R()*.012,z-Math.sin(b)*l+Math.cos(b)*w],[x+Math.cos(b)*l-Math.sin(b)*w,y+R()*.02,z+Math.sin(b)*l+Math.cos(b)*w],[x+Math.cos(b)*l+Math.sin(b)*w,y+R()*.012,z+Math.sin(b)*l-Math.cos(b)*w],[x-Math.cos(b)*l+Math.sin(b)*w,y+R()*.02,z-Math.sin(b)*l-Math.cos(b)*w],mul(hay,.8+R()*.4),0,[0,1,0])}}
function seat(t,c){t.box(0,.16,.02,.24,.07,.24,c,0,.03);t.at(0,.2,-.2,()=>{t.box(0,.34,0,.23,.34,.05,c,0,.04);for(const s of[1,-1])t.box(s*.23,.26,.05,.03,.24,.07,c,0,.02);t.box(0,.50,.052,.10,.02,.006,dk)},0,-.2)}
function cardoor(t,c){t.cut([[-.52,0],[.48,0],[.52,.16],[.52,.62],[.30,1.02],[-.34,1.02],[-.52,.64]],.05,c,1,[[[-.42,.66],[.42,.66],[.25,.95],[-.30,.95]]]);t.box(-.36,.52,.03,.05,.012,.012,[.6,.6,.58],2);t.cut([[-.40,.12],[.40,.12],[.40,.46],[-.40,.46]],.056,mul(c,.6))}
function canoe(t,c,L=2){const n=14,m=7,W0=.36,p=(i,j)=>{const z=(i/n*2-1),k=Math.pow(1-z*z,.55),a=(j/m-.5)*PI;return[Math.sin(a)*W0*k,.30-.30*Math.cos(a)*(.55+.45*k)+.14*z*z*z*z,z*L]};for(let i=0;i<n;i++)for(let j=0;j<m;j++)t.quad(p(i+1,j),p(i+1,j+1),p(i,j+1),p(i,j),mul(c,.9+.08*(j%2)),1);for(const z of[-.45,.45])t.box(0,.27,z*L,.30,.012,.06,wd)}
function bike(t,c){for(const z of[-.52,.52]){t.at(0,.33,z,()=>{t.ring(0,0,0,.31,.018,dk,7,22,5);for(let i=0;i<8;i++){const a=i/8*PI;t.cyl([Math.cos(a)*.3,Math.sin(a)*.3,0],[-Math.cos(a)*.3,-Math.sin(a)*.3,0],.0025,.0025,3,stl,2,0)}},PI/2)}const b=(p,q,r=.014)=>t.cyl(p,q,r,r,7,c,1);b([0,.33,-.52],[0,.28,-.05]);b([0,.28,-.05],[0,.72,.34]);b([0,.70,-.16],[0,.74,.33]);b([0,.28,-.05],[0,.80,-.20]);b([0,.33,-.52],[0,.70,-.16]);b([0,.33,.52],[0,.92,.30]);t.box(0,.83,-.21,.06,.022,.13,dk,0,.01);t.cyl([-.24,.94,.29],[.24,.94,.29],.012,.012,7,stl,2)}
function saw_(t){t.cyl([-.02,.0,0],[.02,.0,0],.26,.26,24,stl,2)}
const RAFT={ // things put up out of the way, lying on beams that run across. x: along the beam
  bales(t,R){for(let i=0;i<3;i++)t.at(-.6+i*.62,.2,0,()=>bale(t,R),(R()-.5)*.3)},tyre(t,R){O.tyre(t,0,.10,0,.33,.2,rst);O.tyre(t,.12,.30,.05,.33,.2,null)},canoe(t){t.at(0,.08,0,()=>canoe(t,[.24,.38,.34],2.1),PI/2+.06)},
  bumpers(t){for(const[z,c]of[[-.2,stl],[.0,[.58,.58,.56]],[.2,rst]])t.hose([[-.85,.05,z-.10],[-.6,.06,z+.05],[0,.07,z+.08],[.6,.06,z+.05],[.85,.05,z-.10]],.045,c,2,7,3)},pipes(t){for(let i=0;i<5;i++)t.cyl([-1.3+i*.1,.04+(i>2?.08:0),-.2+(i%3)*.12],[1.2+i*.05,.04+(i>2?.08:0),-.16+(i%3)*.12],.032,.032,8,rst,2);t.cyl([-.3,.09,.3],[.5,.09,.3],.09,.09,12,rst)},
  door(t){t.at(0,.06,0,()=>cardoor(t,[.62,.60,.52]),.2,-PI/2)},crate(t,R){O.crate(t,-.3,0,0,.32,.17,.26,.1,wd);O.carton(t,.42,0,0,.24,.18,.2,null,.3,0,card)},skis(t){for(const z of[-.06,.06])t.box(0,.03,z,1.05,.01,.04,red,1);for(const z of[.16,.22])t.cyl([-.7,.03,z],[.6,.03,z],.009,.007,6,stl,2)},
  ladder(t){for(const z of[-.2,.2])t.box(0,.04,z,1.5,.035,.02,wd);for(let i=0;i<9;i++)t.cyl([-1.3+i*.32,.04,-.2],[-1.3+i*.32,.04,.2],.015,.015,7,w2)},wing(t){t.cut([[-.75,0],[.75,0],[.70,.26],[-.70,.26]],.03,dk,1);t.box(-.76,.10,.02,.012,.12,.14,dk,1);t.box(.76,.10,.02,.012,.12,.14,dk,1)},sled(t){for(const z of[-.18,.18])t.hose([[-.6,.03,z],[.4,.03,z],[.6,.12,z],[.62,.22,z]],.015,rst,0,6,4);for(let i=0;i<4;i++)t.box(-.05,.13,-.18+i*.12,.5,.012,.05,wd)},
  planks(t,R){for(let i=0;i<5;i++)t.at(0,.03+(i>2?.05:0),-.22+(i%3)*.2,()=>t.box(0,0,0,1.4,.022,.09,[.52,.42,.29]),(R()-.5)*.06)},seat(t){t.at(0,.02,0,()=>seat(t,[.42,.34,.24]),.5)}};
const HANG={rope(t){for(let i=0;i<4;i++)t.ring(0,-.32,i*.03,.2+i*.008,.016,[.52,.42,.27],0,18,5);t.cyl([0,.03,0],[0,-.1,0],.008,.008,5,dk)},chain(t){for(let i=0;i<12;i++)t.at(0,-.05-i*.085,0,()=>t.ring(0,0,0,.032,.009,rst,2,9,4),i%2?PI/2:0);t.hose([[0,-1.05,0],[.03,-1.16,0],[.09,-1.13,0],[.10,-1.04,0]],.014,rst,2,6,4)},lamp(t){O.pendant(t,0,-.55,0,.05,[.30,.36,.30],.24)},pots(t){for(let i=0;i<3;i++)t.lathe(-.2+i*.2,-.42-i*.07,0,[[.001,0],[.07,0],[.09,.13],[.085,.13]],12,rst);for(let i=0;i<3;i++)t.cyl([-.2+i*.2,.02,0],[-.2+i*.2,-.29-i*.07,0],.004,.004,4,dk)},hubs(t){for(const[x,y]of[[-.22,-.2],[.2,-.26],[0,-.62]])t.at(x,y,0,()=>t.lathe(0,0,0,[[.001,.05],[.07,.045],[.10,.02],[.16,.015],[.17,0]],18,stl,2),0,PI/2)},wheels(t){O.steer(t,-.2,-.25,0,.18);O.steer(t,.22,-.32,0,.17,0,0,[.34,.20,.12])}};
// left wall, right wall and back wall, from the door inwards; over the beams, from the door inwards; hanging on the walls
const FILL={ // small things for the gaps, about half a metre wide
  broom(t){O.broom(t,0,-.12,.2);O.bucket(t,.2,.1,stl)},cans(t,R){O.jerry(t,-.14,0,0,red,.2);O.tin(t,.12,0,-.05,.08,.20,null,rst);O.tin(t,.2,0,.12,.05,.12,null,grn)},planks(t,R){for(let i=0;i<4;i++)t.at(-.22+i*.15,0,.10+R()*.05,()=>t.box(0,1.1+R()*.0,0,.06,1.1,.013,mul(wd,.7+R()*.4)),0,-.10-R()*.03,(R()-.5)*.05)},
  exhaust(t){t.at(0,0,.1,()=>{t.hose([[-.2,.02,.1],[-.16,.6,0],[.02,1.1,-.05],[.0,1.75,-.12]],.026,rst,2,8,5);t.cyl([-.155,.45,.02],[-.05,.95,-.03],.085,.085,12,rst,2)})},wheel(t){O.tyre(t,0,.33,.02,.32,.2,rst,PI/2-.2,0)},springs(t){O.spring(t,-.14,0,0,.06,.34,rst);O.spring(t,.04,0,.08,.06,.30,yel);O.shock(t,.22,.03,0,red,.22,.2,-.2)},
  crate(t,R){O.crate(t,0,0,0,.24,.15,.2,.2,wd);for(let i=0;i<4;i++)O.bottle(t,-.12+(i%2)*.18,.06,-.06+(i>>1)*.14,[grn,dk,[.42,.24,.10]][i%3])},hoses(t){for(let i=0;i<4;i++)t.ring(0,.03+i*.035,0,.2-i*.012,.018,dk,7,20,5,1);O.tin(t,.02,0,0,.06,.16,null,rst)},battery(t){O.battery(t,-.1,0,0,.2);O.battery(t,.14,0,.08,-.3)},shovel(t){t.at(0,0,.12,()=>{t.cyl([0,.35,0],[0,1.45,0],.014,.014,7,wd);t.cut([[-.11,0],[.11,0],[.12,.30],[-.12,.30]],.008,rst,2);t.box(0,1.47,0,.06,.014,.014,wd)},.1,-.12);t.at(.22,0,.12,()=>{t.cyl([0,.2,0],[0,1.5,0],.013,.013,7,wd);for(let i=0;i<4;i++)t.cyl([-.07+i*.047,.0,0],[-.07+i*.047,.24,0],.005,.005,5,rst,2);t.box(0,.24,0,.085,.012,.01,rst,2)},-.1,-.12)}};
const PLAN={trophy:[['bigtyres','drums','bench'],['hay','engine','churns'],['crates','jerries'],['planks','tyre','bales','door','bumpers'],['chain','rope','hubs']],
  kuroha:[['chest','bench','seats'],['tyres','compressor','shelf'],['hoods','fridge'],['wing','crate','bumpers','pipes','seat'],['wheels','lamp','hubs']],
  baron:[['bench','shelf','stove'],['crates','sofa','radiators'],['chest','bike'],['ladder','skis','crate','bales','sled'],['lamp','pots','wheels']],
  valkyrie:[['engine','crateEngine','bench'],['drums','hoist','engine'],['crateEngine','radiators'],['pipes','tyre','door','crate','bumpers'],['chain','lamp','chain']],
  vortex:[['bench','seats','axle'],['shelf','hay','bike'],['stove','crates'],['canoe','wing','planks','bales','seat'],['rope','wheels','pots']],
  sylph:[['boat','fishing','bench'],['hay','tyres','spool'],['churns','gym'],['skis','canoe','sled','crate','ladder'],['rope','pots','lamp']],
  hakone:[['doors','hoods','bench'],['doors','compressor','chest'],['shelf','gym'],['door','bumpers','wing','door','crate'],['hubs','wheels','lamp']],
  titan:[['logs','lumber','bench'],['hay','bigtyres','axle'],['lumber','drums'],['planks','ladder','bales','planks','tyre'],['chain','rope','chain']]};
P.jerries=(t,R)=>{for(let i=0;i<5;i++)O.jerry(t,-.6+i*.28,0,(R()-.5)*.1,[grn,red,grn,[.44,.40,.26],blu][i],(R()-.5)*.4);O.bucket(t,.75,.1,stl)};
export function inside(b){const R=rng(7100+b.id*37),t=new Kit,L=PLAN[b.car],o=PAST[b.car].wood,wl=mul(o,.62);
  // frame: posts, the beams things are kept on, braces, and a bit of loft
  const Z=[4.6,2.5,.4,-1.7,-3.8];for(const z of Z){for(const s of[1,-1]){t.box(s*3.93,2.05,z,.07,2.05,.08,w2);t.at(s*3.50,3.70,z,()=>t.box(0,0,0,.035,.52,.05,w2),0,0,s*-.80)}t.box(0,4.09,z,4.0,.085,.075,w2);t.cyl([0,4.1,z],[0,6.5,z],.05,.05,6,w2);for(const s of[1,-1]){const a=Math.atan2(2.6,4.3);t.at(s*2.05,5.42,z,()=>t.box(0,0,0,2.45,.06,.05,w2),0,0,-s*a)}}
  // boards over the beams on both sides, with a bay left out here and there, and on them everything nobody could throw away
  const stock=[...L[3]].sort(()=>R()-.5),more=['bales','crate','tyre','door','bumpers','pipes','planks','seat','wing','bales'].sort(()=>R()-.5),two=[...stock,...more];let q=0;
  for(const s of[1,-1]){const gap=1+(R()*3|0);for(let k=0;k<4;k++){const z=(Z[k]+Z[k+1])/2;if(k===gap){for(let i=0;i<3;i++)t.at(s*(2.0+i*.75),4.19,z,()=>t.box(0,0,0,.09,.016,1.06,mul(wd,.7+R()*.3)),(R()-.5)*.12);continue}for(let i=0;i<5;i++)t.at(s*(1.95+i*.43),4.195,z+(R()-.5)*.12,()=>t.box(0,0,0,.088,.016,1.06,mul(wd,.72+R()*.34)),(R()-.5)*.05);
      loose(t,R,s*2.7,z,1.0,14,4.215);const n=two[q++%two.length];t.at(s*2.65,4.215,z+.35,()=>RAFT[n](t,R),PI/2+(R()-.5)*.35);if(R()<.75){const e=two[q++%two.length];if(!/canoe|ladder|pipes/.test(e))t.at(s*2.35,4.215,z-.55,()=>RAFT[e](t,R),(R()-.5)*.6,0,0,.82)}}
    // and hay, stuffed in under the roof
    for(const k of[0,1,2,3])if(k!==gap&&R()<.8)t.at(s*(3.15+R()*.3),4.41,(Z[k]+Z[k+1])/2-.1+(R()-.5)*.5,()=>bale(t,R),PI/2+(R()-.5)*.2);
    // some of it hanging over the edge and hanging over it
    for(let i=0;i<9;i++){const z=-4+R()*8,x=s*(1.86-R()*.06);for(let j=0;j<7;j++){const l=.12+R()*.28;t.at(x+(R()-.5)*.05,4.21,z+(R()-.5)*.35,()=>t.box(0,-l/2,0,.004,l/2,.006,mul(hay,.75+R()*.4)),R()*3,(R()-.5)*.6)}}}
  // long things across the middle, lying on two beams
  const long=['canoe','ladder','pipes','planks','skis','bumpers'].sort(()=>R()-.5);for(let k=0;k<4;k++)if(k!==1||R()<.5){t.at((R()-.5)*1.7,4.185,(Z[k]+Z[k+1])/2,()=>RAFT[long[k]](t,R),PI/2+(R()-.5)*.16);if(R()<.6)t.at((R()<.5?1:-1)*(1.1+R()*.3),4.185,(Z[k]+Z[k+1])/2,()=>RAFT[R()<.5?'planks':'pipes'](t,R),PI/2+(R()-.5)*.1)}
  // along the walls. Everything stands a little crooked
  const slot=(k,x,z,ry)=>t.at(x,0,z,()=>P[k](t,R),ry+(R()-.5)*.10);L[0].forEach((k,i)=>slot(k,-3.58,3.35-i*2.7,PI/2));L[1].forEach((k,i)=>slot(k,3.58,3.35-i*2.7,-PI/2));L[2].forEach((k,i)=>slot(k,-1.25+i*2.4,-5.0,0));
  t.at(-3.72,0,3.35-L[0].indexOf('bench')*2.7,()=>{if(L[0].includes('bench'))P.board(t,R)},PI/2);
  // between them, whatever was put down last
  const small=Object.keys(FILL).sort(()=>R()-.5);let f=0;for(const s of[1,-1])for(const z of[2.0,-.7,4.75,-3.35])t.at(s*3.72,0,z,()=>FILL[small[f++%small.length]](t,R),-s*PI/2+(R()-.5)*.3);
  // a board on brackets up the wall, never quite level
  for(const[s,z]of[[1,3.3],[-1,-2.1],[1,-2.0]])t.at(s*3.76,2.15,z,()=>{t.at(0,0,0,()=>{t.box(0,0,0,1.0,.018,.15,wd);for(const x of[-.7,.7]){t.box(x,-.09,-.13,.015,.09,.012,rst);t.box(x,-.03,-.02,.012,.014,.12,rst)}let x=-.88;while(x<.86){const k=R();if(k<.34){O.tin(t,x,.018,(R()-.5)*.08,.05,.13,null,[rst,grn,blu,crm,yel][R()*5|0]);x+=.13}else if(k<.5){O.jar(t,x,.018,0,[.42,.32,.20]);x+=.12}else if(k<.62){O.carton(t,x+.08,.018,0,.11,.09,.11,null,R()*.5,0,card);x+=.29}else if(k<.72){O.lampunit?O.disc(t,x+.09,.03,0,.12):0;x+=.28}else if(k<.8){O.gear(t,x+.05,.10,0,.09,14,-.2);x+=.23}else x+=.12}},0,0,(R()-.5)*.06)},-s*PI/2);
  L[4].forEach((k,i)=>{if(k==='lamp'||k==='chain')t.at((R()-.5)*1.6,4.02,Z[1+i],()=>HANG[k](t));else t.at((i%2?1:-1)*3.96,2.75,[3.4,.2,-2.6][i],()=>HANG[k](t),(i%2?-1:1)*PI/2)});
  // the floor: straw, oil, a few things dropped and never picked up
  loose(t,R,0,.5,3.4,420);loose(t,R,0,4.4,2.4,120);for(let i=0;i<5;i++){const x=(R()-.5)*3.2,z=(R()-.5)*7,r=.16+R()*.3,n=14;for(let j=0;j<n;j++){const a=j/n*6.283,c=(j+1)/n*6.283,q=w=>r*(1+.22*Math.sin(w*3+i));t.tri([x,.006,z],[x+Math.cos(c)*q(c),.006,z+Math.sin(c)*q(c)],[x+Math.cos(a)*q(a),.006,z+Math.sin(a)*q(a)],[.13,.11,.09],1,[0,1,0])}}
  t.at(-1.9,.012,2.5,()=>T.spanner(t,.26,stl),.7,-PI/2);t.at(2.0,.012,-1.0,()=>T.hammer(t,.3),2.1,-PI/2);t.at(1.75,.0,2.9,()=>O.toolbox(t,0,0,0,[red,blu,grn][b.id%3],0,1),-.7);O.jack(t,-1.95,-.4,1.2,rst);O.rag(t,1.8,.01,.6,[.40,.22,.16],1.6,1);O.tin(t,2.1,0,1.4,.05,.12,null,rst);if(b.id%2)O.creeper(t,-2.0,1.2,.5);else t.at(-1.9,.11,1.4,()=>O.tyre(t,0,0,0,.31,.2,rst),0);
  // cobwebs where wall and beam meet: 10 is drawn as threads
  for(const z of[4.6,.4,-3.8])for(const s of[1,-1])if(R()<.8){const a=.7+R()*.6,q=[s*3.86,4.0,z-.08],e=[s*(3.86-a),4.0,z-.08],f=[s*3.86,4.0-a,z-.08];t.v(q,[0,0,1],[.6,.6,.57],10,0,0);t.v(s>0?f:e,[0,0,1],[.6,.6,.57],10,s>0?0:1,s>0?1:0);t.v(s>0?e:f,[0,0,1],[.6,.6,.57],10,s>0?1:0,s>0?0:1)}
  return t.build()}
const VS=`attribute vec4 color;varying vec3 vP,vN;varying vec4 vC;varying vec2 vU;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vC=color;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
// years of dust: thick on whatever faces up, streaky on the rest
const FS=`uniform sampler2D uDet;varying vec3 vP,vN;varying vec4 vC;varying vec2 vU;void main(){float k=floor(vC.a+.5);vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 c=vC.rgb;
 if(k==10.){float r=length(vU),a=atan(vU.y,vU.x)*7.;float w=min(abs(fract(a)-.5)*r*1.4,abs(fract(r*9.+.12*sin(a*6.28))-.5)*.35);if(w>.012+.006*fwidth(r)*60.||r>.93)discard;gl_FragColor=vec4(fog(c*(uAmb*.9+.12),vP),1.);return;}
 float sh=shadowAt(vP,n),d=texture(uDet,vP.xz*.9+vP.y*.37).a,e=texture(uDet,vec2(vP.x+vP.z,vP.y)*1.9).b;if(k==9.)c*=.78+.44*texture(uDet,vP.xy*2.7+vP.z*1.7).a;
 float up=smoothstep(.15,.85,n.y);float du=clamp(up*(.52+.5*(d-.35))+(1.-up)*(.12+.42*smoothstep(.45,.75,e*.6+d*.5)),0.,.86);c=mix(c*(k==2.?.86+.3*e:1.),vec3(.47,.42,.33),k==9.?du*.25:du);
 // what the daylight and the straw throw back
 gl_FragColor=vec4(fog(cel(c,n,sh)*mix(1.45,1.7,uNight),vP),1.);}`;
let M=null,SM=null,DM=null;
const AD={transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,side:THREE.DoubleSide,casts:false};
// daylight that falls in: a wedge through the doorway as wide as the doors stand open, and blades between the boards
function light(b){const p=[],q=[],R=rng(b.id+90),V=(x,y,z,a,e)=>{p.push(x,y,z);q.push(a,e)},Q=(A,B,C,D)=>{for(const v of[A,B,C,A,C,D])V(...v)};for(let i=0;i<9;i++){const s=i%2?1:-1,z=4.2-i*1.02+(R()-.5)*.5,y=2.2+R()*1.7,w=.07+R()*.10,l=2.3+R()*1.6,sl=(R()-.5)*.8;Q([s*3.95,y,z-w,1,0],[s*3.95,y,z+w,1,1],[s*(3.95-l),.05,z+w*4+sl,0,1],[s*(3.95-l),.05,z-w*4+sl,0,0])}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('q',new THREE.Float32BufferAttribute(q,2));SM||(SM=mat(`attribute vec2 q;varying vec3 vP;varying vec2 vQ;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vQ=q;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,`uniform sampler2D uDet;varying vec3 vP;varying vec2 vQ;void main(){float d=texture(uDet,vP.xy*.22+vec2(uTime*.010,uTime*-.006)).a;gl_FragColor=vec4(mix(vec3(1.,.78,.50),vec3(.45,.58,.80),uNight)*.10*pow(vQ.x,1.3)*(.45+.9*d)*4.*vQ.y*(1.-vQ.y)*smoothstep(.2,1.2,length(uEye-vP)),0.);}`,AD));return new THREE.Mesh(g,SM)}
function motes(b,n){const a=new Float32Array(n*3),R=rng(b.id+11);for(let i=0;i<n;i++){a[i*3]=(R()-.5)*7.4;a[i*3+1]=.2+R()*4.4;a[i*3+2]=-5+R()*11}const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(a,3));DM||(DM=mat(`uniform float uStir;varying float vA;void main(){vec3 p=position;float s=position.x*7.1+position.z*3.3;p+=vec3(sin(uTime*.13+s),sin(uTime*.09+s*1.7)*.6,cos(uTime*.11+s*.7))*(.45+uStir*.9);p.y+=uStir*.5*sin(s*3.+uTime);vec4 m=viewMatrix*modelMatrix*vec4(p,1.);vA=(.5+.5*sin(uTime*.6+s))*smoothstep(.4,1.4,-m.z)*(1.+uStir*2.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(projectionMatrix[1][1]*(7.+uStir*6.)/max(.4,-m.z),1.,9.);}`,`varying float vA;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(vec3(1.,.86,.62)*vA*.30*smoothstep(1.,.2,r),0.);}`,{...AD,uniforms:{uStir:{value:0}}}));return new THREE.Points(g,DM)}
// ---------------------------------------------------------------- all eight, doors and all
export class Barns{
  constructor(gfx){this.gfx=gfx;this.list=[]}
  // from townart.js, with its textured boards: two leaves for every barn, hung at the sides of the doorway
  hang({TG,add,M:BM,LY,pack}){for(const b of W.barns){const c=PAST[b.car].out,wt=[.80,.77,.68],R=rng(b.id+400),doors=[];for(const s of[1,-1]){const t=new TG,w=GAP/2-.012,x=-s*w;t.box(x,TALL/2+.03,0,w,TALL/2-.03,.045,c.map(v=>v*1.02),LY.plank,2);for(const y of[.32,TALL/2,TALL-.28])t.box(x,y,.062,w,.10,.02,wt,LY.board,1);for(const e of[-1,1])t.box(x+e*(w-.09),TALL/2+.03,.062,.09,TALL/2-.03,.02,wt,LY.board,1);
        // the brace, corner to corner in each half
        for(const[y0,y1]of[[.42,TALL/2-.1],[TALL/2+.1,TALL-.38]]){const a=[x-s*-(w-.18),y0],e=[x-s*(w-.18),y1],l=H(e[0]-a[0],e[1]-a[1]),nx=-(e[1]-a[1])/l*.085,ny=(e[0]-a[0])/l*.085,q=[[a[0]-nx,a[1]-ny,.083],[a[0]+nx,a[1]+ny,.083],[e[0]+nx,e[1]+ny,.083],[e[0]-nx,e[1]-ny,.083]];t.quad(...(s>0?[q[0],q[1],q[2],q[3]]:[q[3],q[2],q[1],q[0]]),wt,LY.board,0,0,1,.2)}
        for(const y of[.32,TALL-.28])t.box(-s*.30,y,.09,.30,.03,.012,[.16,.15,.14]);if(s>0)t.box(-GAP+.16,TALL/2,.12,.10,.05,.05,[.20,.19,.18]);
        const[px,pz]=spot(b,s*GAP,HD+.06),m=add(pack(t.build()),BM,px,b.y,pz);m.rotation.order='YXZ';m.rotation.y=b.yaw;m.rotation.z=s*(.004+R()*.006);doors.push({m,s,at:b.yaw})}this.list.push(b.door={b,doors,k:-1,want:0,in_:null})}}
  // how far a barn's doors are open, 0 to 1. The second leaf follows the first
  set(b,k){const d=b.door;if(!d||d.k===k)return;d.k=k;for(const q of d.doors){const u=clamp(q.s>0?k*1.12:k*1.12-.12,0,1);q.m.rotation.y=q.at+q.s*u*1.95}b.shut.gone=k>.6;this.gfx.tp=null}
  // the inside is put together the first time somebody is about to see it, and taken down again a long way off
  fit(b,on){const d=b.door,g=this.gfx;if(!!d.in_===on)return;if(!on){d.in_.traverse(o=>{o.geometry?.dispose();g.uncast(o)});d.in_.removeFromParent();d.in_=null;return}M||(M=mat(VS,FS,{side:THREE.DoubleSide}));const G=d.in_=new THREE.Group;G.position.set(b.x,b.y+.02,b.z);G.rotation.y=b.yaw;const m=new THREE.Mesh(inside(b),M);G.add(m);g.caster(m);const l=light(b);l.renderOrder=60;G.add(l);d.rays=l;const u=motes(b,g.q?260:120);u.renderOrder=61;G.add(u);g.scene.add(G);G.updateMatrixWorld(true);g.tp=null}
  stir(v){if(DM)DM.uniforms.uStir.value=v}
}
