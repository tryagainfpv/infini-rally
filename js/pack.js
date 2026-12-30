import * as THREE from 'three';
// scenery that is only looked at is kept small: colours as half floats, normals as bytes
export function pack(g){const h=THREE.DataUtils.toHalfFloat,C=g.attributes.color.array,M=g.attributes.normal.array,n=C.length/3,c=new Uint16Array(n*4),m=new Int8Array(n*4);let a=-1,b=-1,d=-1,A=0,B=0,D=0;
  for(let i=0;i<n;i++){const r=C[i*3],u=C[i*3+1],l=C[i*3+2];if(r!==a){a=r;A=h(r)}if(u!==b){b=u;B=h(u)}if(l!==d){d=l;D=h(l)}c[i*4]=A;c[i*4+1]=B;c[i*4+2]=D;for(let k=0;k<3;k++)m[i*4+k]=Math.round(M[i*3+k]*127)}
  const q=new THREE.Float16BufferAttribute(0,4);q.array=c;q.count=n;g.setAttribute('color',q);g.setAttribute('normal',new THREE.BufferAttribute(m,4,true));return g}
// the colours of a slice, as plain numbers again
export const unpack=(C,a,b)=>{const o=new Float32Array(b-a),f=THREE.DataUtils.fromHalfFloat;for(let i=a/3,j=0;j<o.length;i++)for(let k=0;k<3;k++)o[j++]=f(C.array[i*4+k]);return o};
// the same for a picture: its size stays known, its dots go
export const letGoTex=(t,cv)=>{t.onUpdate=()=>{const{width,height,depth}=t.image;t.image={width,height,depth,data:null};if(cv)cv.width=cv.height=1;t.onUpdate=null};return t};
// only the columns named
export const letGoOf=(g,...names)=>{for(const k of names)g.attributes[k].onUpload(function(){this.array=new this.array.constructor(0)});return g};
// once it is on the graphics card nothing here reads it again, so the copy in memory goes
export const letGo=g=>{for(const k in g.attributes)g.attributes[k].onUpload(function(){this.array=new this.array.constructor(0)});if(g.index)g.index.onUpload(function(){this.array=new this.array.constructor(0)});return g};

// Two triangles made as a,b,c and a,c,d whose shared corners are the same in every column: the second pair is left out and pointed at instead.
// Same triangles in the same order with the same numbers, so the same picture
export function weld(g){if(g.index)return g;const A=Object.values(g.attributes),n=A[0].count,B=A.map(a=>new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.byteLength>>2)),W=B.map(b=>b.length/n);if(A.some(a=>a.array.byteLength%4)||W.some(w=>w%1))return g;
  const same=(i,j)=>{for(let k=0;k<B.length;k++){const b=B[k],w=W[k];for(let q=0;q<w;q++)if(b[i*w+q]!==b[j*w+q])return false}return true},from=new Uint32Array(n),ix=new Uint32Array(n);let m=0;
  for(let i=0;i<n;)if(i+5<n&&same(i,i+3)&&same(i+2,i+4)){from[m]=i;from[m+1]=i+1;from[m+2]=i+2;from[m+3]=i+5;ix[i]=ix[i+3]=m;ix[i+1]=m+1;ix[i+2]=ix[i+4]=m+2;ix[i+5]=m+3;m+=4;i+=6}else{for(let k=0;k<3;k++,i++){from[m]=i;ix[i]=m++}}
  if(m>n*.9)return g;A.forEach((a,k)=>{const b=B[k],w=W[k],o=new Uint32Array(m*w);for(let i=0;i<m;i++){const f=from[i]*w,t=i*w;for(let q=0;q<w;q++)o[t+q]=b[f+q]}a.array=new a.array.constructor(o.buffer);a.count=m});
  g.setIndex(new THREE.BufferAttribute(m<65536?new Uint16Array(ix):ix,1));return g}

// flat normals for a list of loose triangles: what computeVertexNormals() gives, number for number, worked out once a triangle and not three times
export function flatNormals(g){const P=g.attributes.position.array,n=P.length,M=new Float32Array(n),f=Math.fround;for(let i=0;i+8<n;i+=9){const bx=P[i+3],by=P[i+4],bz=P[i+5],cx=P[i+6]-bx,cy=P[i+7]-by,cz=P[i+8]-bz,ax=P[i]-bx,ay=P[i+1]-by,az=P[i+2]-bz,x=f(cy*az-cz*ay),y=f(cz*ax-cx*az),z=f(cx*ay-cy*ax),k=1/(Math.sqrt(x*x+y*y+z*z)||1);
  M[i]=M[i+3]=M[i+6]=x*k;M[i+1]=M[i+4]=M[i+7]=y*k;M[i+2]=M[i+5]=M[i+8]=z*k}g.setAttribute('normal',new THREE.BufferAttribute(M,3));return g}
