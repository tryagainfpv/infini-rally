// The city's upper level: the viaduct and its ramps, as something to drive on. Whoever asks for the ground says how high up they are,
// so a car on the deck and a car in the street below it each get their own.
import {PLAN} from './cityplan.js';
import {prep,nearest} from './viaduct.js';
const C=16,key=(x,z)=>Math.floor(x/C)*8192+Math.floor(z/C),H=Math.hypot;let cells=null;export const strips=[];
export const SOFFIT=1.4,LIFT=.03; // depth of the slab under the road, and how far the drawn road stands above the planned line
export function buildDeck(){
  const w=P=>prep(P.map(p=>[p[0]+PLAN.origin[0],p[1]+PLAN.origin[1],p[2]]));strips.length=0;cells=new Map;
  strips.push({L:w(PLAN.deck.P),hw:PLAN.deck.hw,ramp:0});for(const r of PLAN.ramps)strips.push({L:w(r.P),hw:r.hw,ramp:1});
  strips.forEach((s,k)=>{for(let i=0;i<s.L.length-1;i++){const a=s.L[i],b=s.L[i+1],m=s.hw+5,x0=Math.min(a.x,b.x)-m,x1=Math.max(a.x,b.x)+m,z0=Math.min(a.z,b.z)-m,z1=Math.max(a.z,b.z)+m;for(let x=Math.floor(x0/C)*C;x<=x1;x+=C)for(let z=Math.floor(z0/C)*C;z<=z1;z+=C){const q=key(x,z);(cells.get(q)||cells.set(q,[]).get(q)).push(k,i)}}})}
// the road surface up here, or null: no deck, or the one who asks is underneath it
const R={h:0,nx:0,ny:1,nz:0,lat:0,hw:0,k:0,i:0};
export function deckAt(x,z,y,under){if(!cells||y===undefined)return null;const c=cells.get(key(x,z));if(!c)return null;let on=false;
  for(let q=0;q<c.length;q+=2){const s=strips[c[q]],i=c[q+1],a=s.L[i],b=s.L[i+1],dx=b.x-a.x,dz=b.z-a.z,l2=dx*dx+dz*dz;let t=((x-a.x)*dx+(z-a.z)*dz)/l2;if(t<-.02||t>1.02)continue;t=t<0?0:t>1?1:t;
    const l=Math.sqrt(l2),lat=((x-a.x)*dz-(z-a.z)*dx)/l;if(Math.abs(lat)>s.hw+.45)continue;const h=a.h+(b.h-a.h)*t+LIFT;
    if(under?y>=h-1:y<h-1)continue;if(on&&(under?h>=R.h:h<=R.h))continue;on=true;const g=(b.h-a.h)/l,n=1/Math.sqrt(1+g*g);R.h=h;R.nx=-g*dx/l*n;R.ny=n;R.nz=-g*dz/l*n;R.lat=lat;R.hw=s.hw;R.k=c[q];R.i=i}
  return on?R:null}
// the height of the underside of the slab above a point, or null
export const slabOver=(x,z,y)=>{const d=deckAt(x,z,y,true);return d?d.h-LIFT-SOFFIT:null};
// is this spot within m metres of the edge of an upper road, whatever the height
export function nearDeck(x,z,m){const c=cells?.get(key(x,z));if(!c)return false;for(let q=0;q<c.length;q+=2){const s=strips[c[q]],p=s.L[c[q+1]];if(H(p.x-x,p.z-z)<s.hw+m+1)return true}return false}
// parapets and ramp walls as rails to slide along, two steps of the line at a time. Open where a ramp leaves the deck
export function deckRails(ground){const out=[],others=k=>strips.filter((_,i)=>k?i===0:i>0);
  strips.forEach((s,k)=>{const O=others(k),hw=s.hw,open=(q,sd)=>O.some(m=>{const e=sd*(hw+.35),[d,p]=nearest(m.L,q.x+q.nx*e,q.z+q.nz*e);return d<m.hw+.25&&Math.abs(p.h-q.h)<.35}),land=s.ramp?11.5:0;
    for(const sd of[1,-1]){const o=s.L.map(q=>q.s<land||open(q,sd));for(let i=0;i<s.L.length-1;i+=2){const j=Math.min(i+2,s.L.length-1),a=s.L[i],b=s.L[j];let op=true;for(let q=i;q<j;q++)if(!(o[q]&&o[q+1]))op=false;if(op)continue;const e=sd*(hw+.22),ax=a.x+a.nx*e,az=a.z+a.nz*e,bx=b.x+b.nx*e,bz=b.z+b.nz*e,lo=Math.min(a.h,b.h),g=Math.min(ground(ax,az),ground(bx,bz));
      out.push({x:(ax+bx)/2,z:(az+bz)/2,yaw:Math.atan2(bx-ax,bz-az),hx:.22,hz:H(bx-ax,bz-az)/2+.05,y0:lo-g<2.6?g-1:lo-.6,y1:Math.max(a.h,b.h)+1.1,rail:1})}}});return out}
