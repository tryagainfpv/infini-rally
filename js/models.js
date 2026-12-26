// The rally cars: modelled in Blender from design sheets, packed by tools/pack-cars.py into cars/models.bin.
// Every car is a set of numbers (its size, where its axles are, its number plate, its stripes) and a few meshes: painted skin, glass, trim,
// one wheel, and the parts that can be knocked off.
import * as THREE from 'three';
import {spline} from './body.js';
const read=async()=>{const r=await fetch(new URL('../cars/models.bin',import.meta.url));if(!r.ok)throw Error('cars '+r.status);let b=await r.arrayBuffer();if(new Uint8Array(b,0,2)[0]===31)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();return b};
const buf=await read().catch(()=>new Promise(r=>setTimeout(r,900)).then(read)),hl=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,hl))),B0=4+hl;
export const MODELS={};
for(const m of head.cars){const s=m.s;s.mesh=m;s.fw=.1;s.sw=.2;s.drop=.05;s.exh=[];s.win=[.1,.9];s.nose=[[s.sill,0]];s.tail=[[s.sill,0]];MODELS[m.key]=s}
// one mesh out of the file: seven whole numbers a point (place, facing, colour), then the triangles
export function part(m,name){const q=m.g[name];if(!q)return null;const[vo,vn,io,n]=q;return{v:new Int16Array(buf,B0+vo,vn*7),n:vn,i:new Uint16Array(buf,B0+io,n)}}
const K=1/4000;
export function trimGeo(d,pal){const n=d.n,p=new Float32Array(n*3),q=new Float32Array(n*3),c=new Float32Array(n*3);for(let i=0;i<n;i++){const o=i*7,k=pal[d.v[o+6]]||[.5,.5,.5];for(let j=0;j<3;j++){p[i*3+j]=d.v[o+j]*K;q[i*3+j]=d.v[o+3+j]/127;c[i*3+j]=k[j]}}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setAttribute('dmg',new THREE.BufferAttribute(new Float32Array(n),1));g.setIndex(new THREE.BufferAttribute(d.i.slice(),1));return g}
// the painted skin: each triangle takes its paint from the side, the top, the front or the back, whichever it faces
export function skinGeo(d,A){const n=d.i.length,p=new Float32Array(n*3),q=new Float32Array(n*3),u=new Float32Array(n*2);
  for(let t=0;t<n;t+=3){let nx=0,ny=0,nz=0,x=0;for(let k=0;k<3;k++){const o=d.i[t+k]*7;nx+=d.v[o+3];ny+=d.v[o+4];nz+=d.v[o+5];x+=d.v[o]}const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    const f=ny>.66?A.top:Math.abs(nz)>.72&&Math.abs(nz)>Math.abs(nx)?nz>0?A.front:A.rear:0,sd=x>0?1:-1;
    for(let k=0;k<3;k++){const o=d.i[t+k]*7,j=t+k,X=d.v[o]*K,Y=d.v[o+1]*K,Z=d.v[o+2]*K;p[j*3]=X;p[j*3+1]=Y;p[j*3+2]=Z;for(let w=0;w<3;w++)q[j*3+w]=d.v[o+3+w]/127;const c=f===A.top?A.top(X,Z):f?f(X,Y):A.side(sd,Y,Z);u[j*2]=c[0]/A.cw;u[j*2+1]=1-c[1]/A.H}}
  const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));g.setAttribute('dmg',new THREE.BufferAttribute(new Float32Array(n),1));return g}
export function glassGeo(d){const n=d.n,p=new Float32Array(n*3),q=new Float32Array(n*3);for(let i=0;i<n;i++)for(let j=0;j<3;j++){p[i*3+j]=d.v[i*7+j]*K;q[i*3+j]=d.v[i*7+3+j]/127}const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(q,3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*2),2));g.setAttribute('dmg',new THREE.BufferAttribute(new Float32Array(n),1));g.setIndex(new THREE.BufferAttribute(d.i.slice(),1));return g}
// the few heights and widths the cabin, the paint and the cameras ask a car for
export function outline(s){const belt=z=>spline(s.belt,z),roof=z=>spline(s.rf,z),w=()=>s.W;return{belt,roof,w,sx:()=>s.W-.02,yb:()=>s.sill,zm:z=>z}}
