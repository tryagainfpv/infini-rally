// Persistent ground marks. 8 m tiles at 1/16 m per texel, stored sparsely for the whole world.
// R rut depth, G ripped grass / bare soil, B pushed-up dirt, A flattened grass or tyre rubber on tarmac.
// Math.hypot of two numbers to the last bit (as V8 has it), without the garbage the built-in makes at every call
const hyp2=(x,y)=>{x=Math.abs(x);y=Math.abs(y);const m=x>y?x:y;if(m===0)return 0;const a=x/m,b=y/m;return Math.sqrt(a*a+b*b)*m};
export const TILE=8,TT=128,RES=TT/TILE,WIN=16; // the GPU window is WIN x WIN tiles
export class Tracks{
  constructor(){this.map=new Map();this.dirty=new Set();this.max=1500}
  key(i,j){return (i+4096)*8192+j+4096}
  tile(i,j,make){const k=this.key(i,j);let t=this.map.get(k);if(!t&&make){t={i,j,d:new Uint8Array(TT*TT*4),x0:TT,y0:TT,x1:-1,y1:-1};this.map.set(k,t);if(this.map.size>this.max){const f=this.map.keys().next().value;this.map.delete(f)}}return t}
  offset(x,z){ // metres added to the ground by ruts and berms
    const p=x*RES,q=z*RES,a=Math.floor(p),b=Math.floor(q),t=this.map.get(this.key(a>>7,b>>7));if(!t)return 0;const k=((b&127)*TT+(a&127))*4;return -t.d[k]*.00055+t.d[k+2]*.0004}
  // capsule stamp from a to b. o: {w width, rut, rip, berm, flat, side} strengths 0..1
  stamp(ax,az,bx,bz,o){
    const w=o.w/2,ext=o.berm*255>4?w+.16:w,dx=bx-ax,dz=bz-az,L2=dx*dx+dz*dz+1e-6,L=Math.sqrt(L2);if(L>4)return;
    const x0=Math.floor((Math.min(ax,bx)-ext)*RES),x1=Math.ceil((Math.max(ax,bx)+ext)*RES),z0=Math.floor((Math.min(az,bz)-ext)*RES),z1=Math.ceil((Math.max(az,bz)+ext)*RES);
    const rut=o.rut*255,rip=o.rip*255,berm=o.berm*255,flat=o.flat*255,far=ext*ext*(1+1e-9),none=!rut&&!rip&&!flat&&berm<=4;let lt=null,li=1e9,lj=1e9;
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const px=(i+.5)/RES-ax,pz=(j+.5)/RES-az,q=(px*dx+pz*dz)/L2,t=q<0?0:q>1?1:q,ex=px-dx*t,ez=pz-dz*t;if(ex*ex+ez*ez>far)continue;const d=hyp2(ex,ez);if(d>ext)continue;
      const ti=i>>7,tj=j>>7;if(ti!==li||tj!==lj){lt=this.tile(ti,tj,!none);li=ti;lj=tj;if(!none)this.dirty.add(lt)}
      if(none){if(lt&&d<w){const k=((j&127)*TT+(i&127))*4+2;if(lt.d[k]){lt.d[k]*=.6;this.dirty.add(lt);const X=i&127,Y=j&127;if(X<lt.x0)lt.x0=X;if(X>lt.x1)lt.x1=X;if(Y<lt.y0)lt.y0=Y;if(Y>lt.y1)lt.y1=Y}}continue}
      const X=i&127,Y=j&127;if(X<lt.x0)lt.x0=X;if(X>lt.x1)lt.x1=X;if(Y<lt.y0)lt.y0=Y;if(Y>lt.y1)lt.y1=Y; // what the graphics card has not seen yet
      const k=((j&127)*TT+(i&127))*4,D=lt.d,r=(((i*73856093)^(j*19349663))>>>0)%97/97;
      if(d<w){const e=Math.min(1,(w-d)*RES*.8+.25);
        const R=rut*e*(.8+.4*r);if(D[k]<R)D[k]=Math.min(255,D[k]+Math.max(3,(R-D[k])*.6));else if(rut>30)D[k]=Math.min(255,D[k]+.8);
        const G=rip*e*(.6+.7*r);if(D[k+1]<G)D[k+1]=Math.min(255,G);
        const A=flat*e;if(D[k+3]<A)D[k+3]=Math.min(255,D[k+3]+(A-D[k+3])*.8);
        D[k+2]*=.6;
      }else if(berm>4){const s=(ex*dz-ez*dx)/L*o.side,B=berm*(1-(d-w)/.16)*(.35+1.1*r)*(s>0?1.5:.55);if(D[k+2]<B)D[k+2]=Math.min(255,D[k+2]+(B-D[k+2])*.5+1);const G=rip*.5*r;if(D[k+1]<G)D[k+1]=G}
    }
  }
}
