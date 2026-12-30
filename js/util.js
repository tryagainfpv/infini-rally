// Small maths helpers and seeded noise shared by every module.
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
// Math.hypot to the last bit (as V8 has it) for two and three numbers. The built-in takes any number of them, and makes garbage at every call
export const hyp2=(x,y)=>{x=Math.abs(x);y=Math.abs(y);const m=x>y?x:y;if(m===0)return 0;const a=x/m,b=y/m;return Math.sqrt(a*a+b*b)*m};
export const hyp3=(x,y,z)=>{x=Math.abs(x);y=Math.abs(y);z=Math.abs(z);const m=x>y?(x>z?x:z):y>z?y:z;if(m===0)return 0;const a=x/m,b=y/m,c=z/m,s=a*a,t=b*b,p=s+t,e=(p-s)-t;return Math.sqrt(p+(c*c-e))*m};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const wrapPi=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a};
export function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function makeNoise(seed){
  const r=rng(seed),p=new Uint8Array(512),gx=new Float32Array(256),gy=new Float32Array(256);
  for(let i=0;i<256;i++){p[i]=i;const a=r()*Math.PI*2;gx[i]=Math.cos(a);gy[i]=Math.sin(a)}
  for(let i=255;i>0;i--){const j=(r()*(i+1))|0,t=p[i];p[i]=p[j];p[j]=t}
  for(let i=0;i<256;i++)p[i+256]=p[i];
  const n=(x,y)=>{
    const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,X=xi&255,Y=yi&255;
    const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
    const a=p[X+p[Y]],b=p[X+1+p[Y]&511],c=p[X+p[Y+1]],d=p[X+1+p[Y+1]&511];
    const g=(h,dx,dy)=>gx[h]*dx+gy[h]*dy;
    const A=g(a,fx,fy),B=g(b,fx-1,fy),C=g(c,fx,fy-1),D=g(d,fx-1,fy-1);
    return (A+(B-A)*u+((C+(D-C)*u)-(A+(B-A)*u))*v)*1.5;
  };
  n.fbm=(x,y,o)=>{let s=0,a=.5,f=1;for(let i=0;i<o;i++){s+=a*n(x*f+i*17.3,y*f-i*9.1);a*=.5;f*=2.03}return s};
  return n;
}
// periodic value noise for tiling textures
export function tileNoise(seed,period){
  const r=rng(seed),g=new Float32Array(period*period).map(()=>r());
  return(x,y)=>{const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const m=i=>((i%period)+period)%period,x0=m(xi),x1=m(xi+1),y0=m(yi)*period,y1=m(yi+1)*period;
    return lerp(lerp(g[x0+y0],g[x1+y0],u),lerp(g[x0+y1],g[x1+y1],u),v)};
}
