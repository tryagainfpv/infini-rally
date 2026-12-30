// Which building goes where. pickBuilding(district,lot,neighbours) and pickHouse(lot,neighbours) are worked out from the plot alone, so the
// same plan always gives the same city. neighbours is the list of picks already made (all of them is best; anything far away is ignored).
// A pick holds everything build() needs: {design, id, x, z, w, d, fl, seed, col, mir, rgb}.
import {rng} from './util.js';
import {ROWS,TOWERS,row,tower,wallTint,placed} from './citycat.js';
import {SPEC} from './cityspec.js';
import {TYPES,WID,DEEP,SCHEMES,house} from './cityhouse.js';
const H=Math.hypot,hash=(x,z,k=0)=>{let h=Math.imul(Math.round(x*10)+k*7919,73856093)^Math.imul(Math.round(z*10)+k*104729,19349663);h^=h>>>13;h=Math.imul(h,1274126177);return(h^h>>>16)>>>0};
// how often a district uses drawn-by-hand designs, party-wall rows and towers, and which eras of each
const DIST={tower:{t:{old:1,mid:1.2,late:1.6},own:.34},lake:{t:{mid:1.4,late:.7},r:{soft:1,late:1,mid:.7},own:.42,bal:.75},shop:{r:{old:1.2,soft:1.2,mid:1,late:1},own:.20},old:{r:{old:2,soft:1.4,mid:.4},own:.22},mill:{r:{mill:1},own:.34},ware:{r:{ware:1},own:.34}};
const ROWL=Object.entries(ROWS),TOWL=Object.entries(TOWERS),SPL=Object.entries(SPEC);
const cd=(a,b)=>H(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const near=(L,x,z,r)=>{const o=[];for(const q of L){const a=Math.abs(q.x-x),b=Math.abs(q.z-z);if(a<r&&b<r){const d=H(a,b);if(d<r&&d>.01)o.push([d,q])}}return o.sort((a,b)=>a[0]-b[0])};
export function pickBuilding(district,lot,neighbours=[]){const D=DIST[district]||DIST.shop,{x,z,w,d}=lot,fl=lot.fl||3,seed=hash(x,z)%99991,R=rng(seed+5),N=near(neighbours,x,z,125),used=new Map;for(const[e,q]of N)if(!used.has(q.design)||used.get(q.design)>e)used.set(q.design,e);
  const old=lot.wedge?1:0,C=[],push=(design,wt,o)=>{const e=used.get(design);C.push({design,wt:wt*(.35+R()),e:e??1e9,...o})};
  // hand-drawn designs
  if(old||R()<D.own||lot.special)for(const[k,S]of SPL){let u=S.use[district];if(k==='iron'&&!old&&!lot.corner)continue;if(S.curve&&!lot.corner&&!['diner','sail','iron'].includes(k))u*=.3;if(!u||w<S.w[0]||w>S.w[1]+.01||(fl<S.fl[0]||fl>S.fl[1])&&S.fl[1]<99||old&&!S.wedge||d<11&&!['petrol','diner'].includes(k))continue;let n=0,m=1e9;for(const q of neighbours)if(q.id===k){n++;m=Math.min(m,H(q.x-x,q.z-z))}if(n>=(S.max||1e9)||n&&m<Math.max(120,S.far||120))continue;push('own:'+k,u*(S.far>300?1.6:1),{id:k,kind:'own',f:k,r:k})}
  if(!C.length){const tl=D.t&&(!D.r||w>=17&&fl>=5&&R()<.75);if(tl)for(const[k,S]of TOWL){const u=D.t[S.use];if(!u||fl<8&&(S.m==='step3'||S.m==='notch2')||fl>15&&S.p==='dome'||fl<6&&S.m==='chams'||district==='lake'&&['fDark','deco'].includes(S.f))continue;push('t:'+k,u,{id:k,kind:'t',f:S.f,r:S.p,m:S.m})}else for(const[k,S]of ROWL){let u=0,era;for(const e of S.e)if((D.r[e]||0)>u){u=D.r[e];era=e}if(!u||w>20&&['twin','false','tur'].includes(S.r)||w>17&&['gabF','step','dutch'].includes(S.r)&&era!=='mill'&&era!=='ware'||fl>5&&['fClap','fTimb'].includes(S.f)||fl>4&&S.r==='false')continue;push('r:'+k,u,{id:k,kind:'r',f:S.f,r:S.r,era})}}
  // nothing alike within 120 m, no facade twice within 45 m or beside its own kind, no roofline twice within 28 m
  const pen=c=>{let p=0;for(const[e,q]of N){if(q.design===c.design)p+=e<120?60*(1.2-e/125):0;if(e<45&&q.f===c.f)p+=(e<22?14:5)*(1-e/60);if(e<30&&q.r===c.r)p+=(e<18?9:4)*(1-e/40);if(e<40&&c.m&&q.m===c.m)p+=4*(1-e/60)}return p};let best=null;for(const c of C){const s=c.wt*2.2-pen(c);if(!best||s>best.s)best={s,...c}}
  if(!best)return null;const p={design:best.design,id:best.id,kind:best.kind,f:best.f,r:best.r,m:best.m,era:best.era,x,z,w,d,fl:Math.max(1,fl),seed,district,mir:lot.corner?+(lot.corner==='l'):+(R()<.5)};
  if(p.kind==='t'&&district==='lake'&&R()<D.bal)p.bal={k:p.m==='cyl'||p.m==='bow'?'ring':R()<.6?'all':'alt',c:[[.88,.87,.83],[.66,.76,.78],[.84,.66,.36],[.74,.46,.38],[.60,.68,.52]][Math.floor(R()*5)]};
  // colour: as far as possible from the buildings beside and opposite
  const near4=N.filter(q=>q[0]<42).slice(0,8);let bc=null;for(let i=0;i<9;i++){const col=(seed+i*4)%9,rgb=tintOf(p,col);let s=R()*.05;for(const[e,q]of near4)s+=Math.min(.45,cd(rgb,q.rgb))*(e<20?3:1)-(cd(rgb,q.rgb)<.09?(e<20?2:.5):0);if(!bc||s>bc.s)bc={s,col,rgb}}p.col=bc.col;p.rgb=bc.rgb;return p}
// one particular landmark on one particular plot
export const ownPick=(id,{x,z,w,d,fl,corner},district)=>{const seed=hash(x,z)%99991,p={design:'own:'+id,id,kind:'own',f:id,r:id,x,z,w,d,fl:Math.max(1,fl),seed,district,mir:corner?+(corner==='l'):seed&1};p.col=seed%9;p.rgb=tintOf(p,p.col);return p};
export const fits=(id,{w,d,fl},use)=>{const S=SPEC[id];return S&&(!use||S.use[use])&&w>=S.w[0]&&w<=S.w[1]&&d>=11&&(S.fl[1]>=99||fl>=S.fl[0]&&fl<=S.fl[1])};
const OWNC={deco:'stone',office:'brick',bank:'stone',exch:'stone',hotel:'stucco',store:'stone',cinema:'stucco',fire:'brick',hall:'stone',police:'conc',library:'brick',church:'brick',school:'brick',market:'brick',depot:'brick',carpark:'conc',motel:'stucco',sawmill:'brick',silo:'conc',quon:'metal',hoist:'brick',busg:'conc',brew:'brick',lakeho:'stucco',stepf:'conc',stream:'stucco',gall:'brick',modern0:'conc',walkup:'brick'},FOR={brick:'fBrk',stone:'fChic',stucco:'fStuc',conc:'fGrid',metal:'iron'};
export const tintOf=(p,col)=>p.kind==='own'?wallTint(FOR[OWNC[p.id]]||'fStuc',col):wallTint(p.f,col);
// draws a pick into a builder. The builder's frame must already stand at the plot: front line on z = 0, facing +z
// a building with a corner of its own has it at the right-hand end, or at the left when mirrored (lot.corner 'r' or 'l')
export const build=(t,p)=>{const v=p.mir?placed(t,{mir:1}):t,r=p.kind==='own'?SPEC[p.id].f(v,p):p.kind==='t'?tower(v,TOWERS[p.id],p):row(v,ROWS[p.id],p);if(p.mir)r.solids=r.solids.map(([x,...q])=>[-x,...q]);return r};
export const LABEL=p=>p.kind==='own'?SPEC[p.id].label:p.id;
// ---------------------------------------------------------------- houses
const HT=Object.keys(TYPES);
export function pickHouse(lot,neighbours=[]){const{x,z,w,d}=lot,seed=hash(x,z,3)%99991,R=rng(seed+11),N=near(neighbours,x,z,150),fit=HT.filter(k=>w>=(TYPES[k].min||WID[k]+1.4)&&d>=DEEP[k]+3.2);let best=null;for(const k of fit){let s=R()*30*(k==='terrace'||k==='triple'||k==='town2'?.8:1);N.forEach(([e,q],i)=>{if(q.id===k)s-=i<12||e<105?400-e:Math.max(0,150-e)*.5});if(!best||s>best.s)best={s,k}}if(!best)best={k:'tiny'};
  let bc=null;for(let i=0;i<16;i++){const col=(seed+i*5)%16;let s=R()*.1;N.slice(0,6).forEach(([e,q])=>{const a=SCHEMES[col],b=SCHEMES[q.col];s+=Math.min(.4,cd(a[0],b[0]))*(e<32?3:1)-(q.col===col?(e<32?9:3):0)});if(!bc||s>bc.s)bc={s,col}}
  return{design:'h:'+best.k,id:best.k,kind:'h',x,z,w,d,seed,col:bc.col,mir:R()<.5?1:0}}
export const buildHouse=(t,p)=>house(t,p);
