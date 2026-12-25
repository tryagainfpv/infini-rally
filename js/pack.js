import * as THREE from 'three';
// scenery that is only looked at is kept small: colours as half floats, normals as bytes
export function pack(g){const h=THREE.DataUtils.toHalfFloat,C=g.attributes.color.array,M=g.attributes.normal.array,n=C.length/3,c=new Uint16Array(n*4),m=new Int8Array(n*4);let a=-1,b=-1,d=-1,A=0,B=0,D=0;
  for(let i=0;i<n;i++){const r=C[i*3],u=C[i*3+1],l=C[i*3+2];if(r!==a){a=r;A=h(r)}if(u!==b){b=u;B=h(u)}if(l!==d){d=l;D=h(l)}c[i*4]=A;c[i*4+1]=B;c[i*4+2]=D;for(let k=0;k<3;k++)m[i*4+k]=Math.round(M[i*3+k]*127)}
  const q=new THREE.Float16BufferAttribute(0,4);q.array=c;q.count=n;g.setAttribute('color',q);g.setAttribute('normal',new THREE.BufferAttribute(m,4,true));return g}
// the colours of a slice, as plain numbers again
export const unpack=(C,a,b)=>{const o=new Float32Array(b-a),f=THREE.DataUtils.fromHalfFloat;for(let i=a/3,j=0;j<o.length;i++)for(let k=0;k<3;k++)o[j++]=f(C.array[i*4+k]);return o};
// once it is on the graphics card nothing here reads it again, so the copy in memory goes
export const letGo=g=>{for(const k in g.attributes)g.attributes[k].onUpload(function(){this.array=new this.array.constructor(0)});return g};
