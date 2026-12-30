// The rally cars: modelled in Blender from design sheets, packed by tools/pack-cars.py into modeldata.js.
// Every car is a set of numbers (its size, where its axles are, its number plate, its stripes) and a few meshes: painted skin, glass, trim,
// one wheel, and the parts that can be knocked off.
import * as THREE from 'three';
import {spline} from './body.js';
// The file is read as text, not imported: 14 MB of it need not go through the script parser or stay in memory, and the land can be made while it comes.
// `ready` is done when MODELS is filled; specs.js and liveries.js hang their own part on it, and main.js waits for it before the first car is built
export const MODELS={};
let bytes,B0;
const unzip=async()=>{const r=await(globalThis.carFile||fetch(new URL('./modeldata.js',import.meta.url)));globalThis.carFile=null;if(!r.ok)throw new Error('the car models did not arrive');
 const raw=(t=>{const bin=atob(t.slice(t.indexOf('"')+1,t.lastIndexOf('"'))),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u})(await r.text());
 return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};
export const ready=unzip().then(buf=>{const hl=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl)));B0=4+hl;bytes=new Uint8Array(buf);
for(const m of head.cars){const s=m.s;s.mesh=m;if(m.gi)m.inm={g:m.gi};s.fw=.1;s.sw=.2;s.drop=.05;s.win=[.1,.9];s.nose=[[s.sill,0]];s.tail=[[s.sill,0]];MODELS[m.key]=s}});
// one mesh out of the file: seven whole numbers a point (place, facing, colour), then the triangles, each column kept as steps from one to the next
const steps=(at,n,out,o,k)=>{let v=0;for(let i=0;i<n;i++){const z=bytes[at+i]|bytes[at+n+i]<<8;v+=(z>>>1)^-(z&1);out[o+i*k]=v}};
export function part(m,name){const q=m.g[name];if(!q)return null;const[vo,vn,io,n]=q,b=m.buf;if(b)return{v:new Int16Array(b,vo,vn*7),n:vn,i:new Uint16Array(b,io,n)};const v=new Int16Array(vn*7),i=new Uint16Array(n);for(let c=0;c<7;c++)steps(B0+vo+c*vn*2,vn,v,c,7);steps(B0+io,n,i,0,1);return{v,n:vn,i}}
// the workshop swaps in a freshly modelled cabin without reloading the game (tools/cabin-bench.mjs)
export function swapCabin(key,I,g,b){const m=MODELS[key].mesh;m.in=I;m.inm={g,buf:b}}
const K=1/4000;
export function trimGeo(d,pal){const n=d.n,p=new Float32Array(n*3),q=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++){const o=i*7,k=pal[d.v[o+6]]||[.5,.5,.5];for(let j=0;j<3;j++){p[i*3+j]=d.v[o+j]*K;q[i*3+j]=d.v[o+3+j]/127;c[i*3+j]=k[j]}}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('dmg',new THREE.BufferAttribute(new Float32Array(n),1));g.setIndex(new THREE.BufferAttribute(d.i.slice(),1));return g}
// the painted skin. It remembers where every point was before any dents (rp, rn): the paint is picked from that, pixel by pixel
export function skinGeo(d){const n=d.n,p=new Float32Array(n*3),q=new Float32Array(n*3);for(let i=0;i<n;i++)for(let j=0;j<3;j++){p[i*3+j]=d.v[i*7+j]*K;q[i*3+j]=d.v[i*7+3+j]/127}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('rp',new THREE.BufferAttribute(p.slice(),3));g.setAttribute('rn',new THREE.BufferAttribute(q.slice(),3));g.setAttribute('dmg',new THREE.BufferAttribute(new Float32Array(n),1));g.setIndex(new THREE.BufferAttribute(d.i.slice(),1));return g}
// where a point's paint is in the atlas: from the top, front, back or side, whichever the skin faces there. Same sums as atlas() in liveries.js
export const SKIN=A=>{const f=x=>{const t=x.toPrecision(9);return"("+(/[.e]/.test(t)?t:t+".")+")"};return`
varying vec3 vRP,vRN;vec3 skin(sampler2D m){vec3 n=normalize(vRN),p=vRP;vec2 I=vec2(${f(1/A.cw)},${f(-1/A.H)}),O=vec2(0.,1.);
 vec2 l=vec2((${f(A.z1)}-p.z)*${f(A.ppm)},(${f(A.y0)}-p.y)*${f(A.vs)})*I+O,r=vec2((p.z-${f(A.z0)})*${f(A.ppm)},${f(640*A.k)}+(${f(A.y0)}-p.y)*${f(A.vs)})*I+O,t=vec2((p.z-${f(A.z0)})*${f(A.ppm)},${f(1720*A.k)}-p.x*${f(A.ts)})*I+O,a=vec2((p.x+1.1)*${f(A.fu)},${f(2160*A.k)}+(${f(A.FH+.1)}-p.y)*${f(A.fv)})*I+O,b=vec2(${f(A.cw/2)}+(1.1-p.x)*${f(A.fu)},${f(2160*A.k)}+(${f(A.FH+.1)}-p.y)*${f(A.fv)})*I+O;
 vec2 lx=dFdx(l),ly=dFdy(l),rx=dFdx(r),ry=dFdy(r),tx=dFdx(t),ty=dFdy(t),ax=dFdx(a),ay=dFdy(a),bx=dFdx(b),by=dFdy(b);float z=abs(n.z);
 if(n.y>.66)return textureGrad(m,t,tx,ty).rgb;if(z>.72&&z>abs(n.x))return n.z>0.?textureGrad(m,a,ax,ay).rgb:textureGrad(m,b,bx,by).rgb;return p.x>0.?textureGrad(m,l,lx,ly).rgb:textureGrad(m,r,rx,ry).rgb;}
`};
export function glassGeo(d){const n=d.n,p=new Float32Array(n*3),q=new Float32Array(n*3);for(let i=0;i<n;i++)for(let j=0;j<3;j++){p[i*3+j]=d.v[i*7+j]*K;q[i*3+j]=d.v[i*7+3+j]/127}const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));g.setAttribute('dmg',new THREE.BufferAttribute(new Float32Array(n),1));g.setIndex(new THREE.BufferAttribute(d.i.slice(),1));return g}
// the few heights and widths the cabin, the paint and the cameras ask a car for
export function outline(s){const belt=z=>spline(s.belt,z),roof=z=>spline(s.rf,z),w=()=>s.W;return{belt,roof,w,sx:()=>s.W-.02,yb:()=>s.sill,zm:z=>z}}
