// Leaves out of a frame what the camera cannot see in the big instanced meshes (trees, rocks, grass) and in the rings of ground.
// Three.js culls whole meshes only, and these are always partly in view. The picture is the same: every box here is on the generous side.
import * as THREE from 'three';
import {W,N,CELL,HALF} from './world.js';
const NW=32,BK=32,G=12,TAU=Math.PI*2;let BN=0;
export class Cull{
  constructor(){BN=N/BK;const lo=this.lo=new Float32Array(BN*BN).fill(1e9),hi=this.hi=new Float32Array(BN*BN).fill(-1e9),H=W.H;this.L=1e9;this.T=-1e9; // lowest and highest ground in blocks of 72 m, with the shared edges
    for(let b=0;b<BN;b++)for(let a=0;a<BN;a++){let l=1e9,h=-1e9;const j1=Math.min(N-1,b*BK+BK),i1=Math.min(N-1,a*BK+BK);for(let j=b*BK;j<=j1;j++)for(let i=a*BK,k=j*N+i;i<=i1;i++,k++){const v=H[k];if(v<l)l=v;if(v>h)h=v}lo[b*BN+a]=l;hi[b*BN+a]=h;if(l<this.L)this.L=l;if(h>this.T)this.T=h}
    this.f=new THREE.Frustum;this.m=new THREE.Matrix4;this.p=new Float64Array(24);this.r=[0,0];this.vis=new Int32Array(NW);this.tiles=[];this.nt=0}
  look(c){this.f.setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));this.f.planes.forEach((q,i)=>{this.p[i*4]=q.normal.x;this.p[i*4+1]=q.normal.y;this.p[i*4+2]=q.normal.z;this.p[i*4+3]=q.constant})}
  box(x0,y0,z0,x1,y1,z1){const p=this.p;for(let i=0;i<24;i+=4){const a=p[i],b=p[i+1],c=p[i+2];if((a>0?a*x1:a*x0)+(b>0?b*y1:b*y0)+(c>0?c*z1:c*z0)+p[i+3]<-.05)return false}return true}
  ground(x0,z0,x1,z1){const q=v=>Math.max(0,Math.min(BN-1,Math.floor((v+HALF)/(BK*CELL)))),a0=q(x0),a1=q(x1),b0=q(z0),b1=q(z1),r=this.r;if((a1-a0)*(b1-b0)>64){r[0]=this.L;r[1]=this.T;return r}let l=1e9,h=-1e9;for(let b=b0;b<=b1;b++)for(let a=a0;a<=a1;a++){const k=b*BN+a;if(this.lo[k]<l)l=this.lo[k];if(this.hi[k]>h)h=this.hi[k]}r[0]=l;r[1]=h;return r}
  // ---- instanced meshes that share one buffer. Instances lie in the buffer by sector, so what is in view is one stretch of it, or two
  // B: {g the shape, bufs [[name,buffer,size]], n sectors, start[]}. A sector has a geometry of its own that starts there
  pool(g,mat,scene,bufs,n,size,each){const B={g,bufs,start:new Int32Array(n+1),geo:new Array(n),ver:0,me:[]};for(let i=0;i<size;i++){const me=new THREE.Mesh(g,mat);me.frustumCulled=false;scene.add(me);each?.(me);B.me.push(me)}return B}
  at(B,k){let g=B.geo[k];if(!g){g=B.geo[k]=new THREE.InstancedBufferGeometry;for(const n in B.g.attributes)g.setAttribute(n,B.g.attributes[n]);g.setIndex(B.g.index);g.v=-1}if(g.v!==B.ver){g.v=B.ver;for(const[n,b,s]of B.bufs)g.setAttribute(n,new THREE.InterleavedBufferAttribute(b,s,B.start[k]*s))}return g}
  put(B,i,a,b){const me=B.me[i],n=B.start[b+1]-B.start[a];me.visible=n>0;if(n>0){me.geometry=this.at(B,a);me.geometry.instanceCount=n}}
  runs(B,on,from,to,i,last){const s=B.start;for(let a=from;a<to;a++){if(!on(a)||s[a]===s[a+1])continue;let e=a;for(let b=a+1;b<to;b++){if(s[b]===s[b+1])continue;if(on(b))e=b;else if(i<last)break}this.put(B,i++,a,e);a=e}return i}
  // ---- trees and rocks: sectors are slices of the horizon round the place where they were last sorted
  sector(dx,dz){return Math.min(NW-1,Math.floor((Math.atan2(dx,dz)/TAU+.5)*NW))}
  tile(i){return this.tiles[i]||(this.tiles[i]={x0:0,y0:0,z0:0,x1:0,y1:0,z1:0,w:0,b:0})}
  trees(L,mask){const v=this.vis.fill(0);for(let i=0;i<this.nt;i++){const t=this.tiles[i],b=t.b&mask;if((v[t.w]&b)!==b&&this.box(t.x0,t.y0,t.z0,t.x1,t.y1,t.z1))v[t.w]|=b}
    L.forEach((B,q)=>{if(!(mask>>q&1))return;const k=1<<q;let i=this.runs(B,a=>v[a]&k,0,NW,0,B.me.length-1);for(;i<B.me.length;i++)B.me[i].visible=false})}
  // ---- grass: a square of blades that repeats over the ground and follows the eye. Cells of that square, a run per row
  sortGrass(src,n,out){const c=new Int32Array(G*G+1),key=i=>Math.min(G-1,src[i*4+1]*G|0)*G+Math.min(G-1,src[i*4]*G|0);for(let i=0;i<n;i++)c[key(i)+1]++;for(let i=0;i<G*G;i++)c[i+1]+=c[i];const at=c.slice();for(let i=0;i<n;i++){const k=at[key(i)]++*4;out[k]=src[i*4];out[k+1]=src[i*4+1];out[k+2]=src[i*4+2];out[k+3]=src[i*4+3]}return c}
  grass(B,T,ex,ez){const w=T/G,h=T/2,R=(T*.49+.5)**2,M=2.5,wr=(c,e)=>{const d=c-e;return d+Math.floor(-d/T+.5)*T},one=(x0,z0,x1,z1)=>{const dx=Math.max(0,x0,-x1),dz=Math.max(0,z0,-z1);if(dx*dx+dz*dz>R)return false;const q=this.ground(ex+x0-1,ez+z0-1,ex+x1+1,ez+z1+1);return this.box(ex+x0-M,q[0]-1,ez+z0-M,ex+x1+M,q[1]+1.6,ez+z1+M)};
    const on=k=>{const x=wr((k%G)*w,ex),z=wr((k/G|0)*w,ez),X=x+w>h?[[x,h],[-h,x+w-T]]:[[x,x+w]],Z=z+w>h?[[z,h],[-h,z+w-T]]:[[z,z+w]];for(const a of X)for(const b of Z)if(one(a[0],b[0],a[1],b[1]))return true;return false};
    let i=0;for(let r=0;r<G;r++)i=this.runs(B,on,r*G,r*G+G,i,i+2);for(;i<B.me.length;i++)B.me[i].visible=false}
  // ---- a ring of ground: twelve blocks in a circle, written twice, so that any stretch of the circle is one range. The full square: rows, then columns
  ringIndex(h,hole,ox,oz){const n=h*2+1,q=h/2,B=Array.from({length:16},()=>[]);for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){let a=i-h,b=j-h;if(hole){if(a-ox>=-q&&a-ox<q&&b-oz>=-q&&b-oz<q)continue;if(a>=-q&&a<q&&b>=-q&&b<q){if(a===-q)a--;else if(a===q-1)a++;else if(b===-q)b--;else b++}}const k=j*n+i,c=B[Math.floor((b+h)/q)*4+Math.floor((a+h)/q)];if((i+j)&1)c.push(k,k+n,k+1,k+1,k+n,k+n+1);else c.push(k,k+n,k+n+1,k,k+n+1,k+1)}
    const o=hole?[0,1,2,3,7,11,15,14,13,12,8,4]:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],O=hole?[...o,...o]:[...o,0,4,8,12,1,5,9,13,2,6,10,14,3,7,11,15],ix=[],st=[0];for(const b of O){for(const v of B[b])ix.push(v);st.push(ix.length)}return{ix,cull:{hole,o:O,st}}}
  ring(me,s,cx,cz){const C=me.geometry.cull,q=32*s,e=2*s,v=k=>{const b=C.o[k],x=cx+(b%4-2)*q,z=cz+((b>>2)-2)*q,g=this.ground(x-e,z-e,x+q+e,z+q+e);return this.box(x-e,g[0]-1.5,z-e,x+q+e,g[1]+1.5,z+q+e)};let a=0,n=0;
    if(C.hole){const on=[];for(let k=0;k<12;k++)on.push(v(k));let gap=0,end=0;/* the longest stretch out of view */for(let k=0,r=0;k<24;k++){r=on[k%12]?0:r+1;if(r>gap){gap=r;end=k}}gap=Math.min(gap,12);a=(end+1)%12;n=12-gap}
    else{let best=99;for(const o of[0,16]){let f=-1,l=-1;for(let k=0;k<16;k++)if(v(o+k)){if(f<0)f=k;l=k}const c=f<0?0:l-f+1;if(c<best){best=c;a=o+Math.max(0,f);n=c}}}
    me.visible=n>0;me.from=C.st[a];me.count=C.st[a+n]-C.st[a]}
}
