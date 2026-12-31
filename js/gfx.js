// Cel renderer: shared lighting, clipmap terrain, blade grass, forests, water, sky, shadows and ink post pass.
import * as THREE from 'three';
import {W,N,CELL,HALF,SIZE,DET,DETM,heightBase,slimNorm} from './world.js';
import {TT,TILE,WIN} from './tracks.js';
import {buildTowns,lampArt,updateTowns} from './townart.js';
import {pack,unpack,flatNormals,letGoTex,letGoOf} from './pack.js';
import {lampGlow} from './streetlife.js';
import {deckAt} from './deck.js';
import {Cull} from './cull.js';
import {rng,tileNoise,clamp,lerp,sstep} from './util.js';
const V3=THREE.Vector3,V2=THREE.Vector2;
export const TIMES={
  Morning:{el:.42,az:2.2,sun:[1.02,.93,.76],amb:[.52,.6,.74],fog:[.80,.86,.88],top:[.36,.60,.82],hor:[.93,.90,.80],den:.00062},
  Midday:{el:.95,az:.9,sun:[.98,.96,.88],amb:[.55,.62,.72],fog:[.74,.85,.92],top:[.24,.52,.83],hor:[.78,.89,.95],den:.00045},
  Night:{el:.72,az:2.6,sun:[.20,.25,.40],amb:[.15,.19,.31],fog:[.075,.105,.175],top:[.025,.045,.11],hor:[.11,.16,.26],den:.0008},
  Dusk:{el:.24,az:-1.9,sun:[1.1,.74,.48],amb:[.46,.45,.62],fog:[.90,.68,.56],top:[.30,.36,.62],hor:[1.0,.72,.50],den:.0007}
};
export const U={uSun:{value:new V3(0,1,0)},uSunC:{value:new V3(1,1,1)},uAmb:{value:new V3(.5,.5,.5)},uFogC:{value:new V3(.7,.8,.9)},uFogD:{value:.0005},uEdge:{value:0},uTop:{value:new V3},uHor:{value:new V3},uTime:{value:0},uEye:{value:new V3},uFoc:{value:new V2},
  uSh:{value:null},uShM:{value:new THREE.Matrix4},uH:{value:null},uRoad:{value:null},uNorm:{value:null},uDet:{value:null},uRel:{value:null},uTrk:{value:null},uShR:{value:60},uWet:{value:0},uNight:{value:0},uHk:{value:0},/* scenes only: a light from behind, its direction and strength */uRim:{value:new THREE.Vector4(0,1,0,0)},uRimC:{value:new V3(1,1,1)},uRm:{value:new THREE.Vector4(1e6,1e6,0,1)},uRy:{value:0},uGin:{value:0},uHn:{value:0},uHp:{value:Array.from({length:6},()=>new THREE.Vector4)},uHd:{value:Array.from({length:6},()=>new V3)}};
export const COMMON=`
precision highp float;precision highp sampler2D;
uniform vec3 uSun,uSunC,uAmb,uFogC,uEye,uTop,uHor;uniform float uEdge,uFogD,uTime,uShR,uWet,uNight,uHk,uRy;uniform vec4 uRm,uRim;uniform vec3 uRimC;uniform int uHn;uniform vec4 uHp[6];uniform vec3 uHd[6];uniform sampler2D uSh;uniform mat4 uShM;
// one room in the world has lamps of its own: Marl's Garage. gRm says that the spot being lit is inside it, gP where in the room it is,
// gO how much of the light from its open door falls on a spot outside. The lamps: across, height, along (minus is in from the street), reach; colour
uniform float uGin;float gRm=0.,gO=0.;vec3 gP=vec3(0.);
const int GN=11;const vec4 GL[GN]=vec4[GN](vec4(0.,4.35,-9.4,5.2),vec4(-2.9,3.0,-17.3,2.3),vec4(0.,3.0,-17.3,2.3),vec4(2.9,3.0,-17.3,2.3),vec4(-7.6,3.7,-7.9,3.7),vec4(7.4,3.7,-7.9,3.7),vec4(-8.9,2.2,-16.2,-3.),vec4(0.,3.75,-18.1,-1.9),vec4(8.6,3.4,-2.9,2.9),vec4(-8.8,3.4,-2.7,2.7),vec4(9.7,3.4,-15.,2.7));
const vec3 GC[GN]=vec3[GN](vec3(1.95,1.83,1.58),vec3(1.9,1.40,.80),vec3(1.9,1.40,.80),vec3(1.9,1.40,.80),vec3(2.1,1.52,.86),vec3(2.1,1.52,.86),vec3(2.3,1.55,.80),vec3(1.35,.26,.16),vec3(1.7,1.2,.66),vec3(1.6,1.15,.66),vec3(1.7,1.2,.66));
vec3 gN(vec3 n){return vec3(uRm.w*n.x-uRm.z*n.z,n.y,uRm.z*n.x+uRm.w*n.z);}
vec3 gLit(vec3 n,float sh){vec3 N=gN(n),L=vec3(.215,.20,.222)*(1.+.12*N.y)+vec3(.20,.17,.12)*max(-N.y,0.);
 for(int i=0;i<GN;i++){vec3 d=GL[i].xyz-gP;float r=length(d),w=abs(GL[i].w);d/=max(r,.05);float cone=GL[i].w<0.?1.:mix(.10,1.,smoothstep(.12,.62,d.y));L+=GC[i]*max(dot(N,d)*.82+.18,0.)*cone/(1.+r*r/(w*w)*1.5)*(i==0?mix(.16,1.,sh):mix(.62,1.,sh));}
 vec3 d=vec3(clamp(gP.x,-3.4,3.4),2.1,.2)-gP;float r=length(d);L+=(uAmb*1.5+uSunC*(1.-uNight)*.35)*max(dot(N,d/r)*.7+.3,0.)/(1.+r*r*.045);
 float m=max(L.r,max(L.g,L.b)),q=floor(m*7.+.5)/7.;return L*mix(1.,q/max(m,.001),.42);}
// what a shiny thing in there mirrors: the long tubes over the bay, the round lamps, and the warm walls
vec3 gEnv(vec3 r){vec3 R=gN(r);vec3 c=mix(vec3(.06,.055,.06),vec3(.36,.29,.20),smoothstep(-.25,.25,R.y)*(1.-smoothstep(.35,.8,R.y)));if(R.y>.04){float t=(4.32-gP.y)/R.y;vec2 h=gP.xz+R.xz*t;float a=(1.-smoothstep(.10,.16,abs(abs(h.x)-1.35)))*(1.-smoothstep(2.0,2.1,abs(h.y+9.4)));vec2 k=vec2(abs(h.x)-7.5,h.y+7.9);a=max(a,1.-smoothstep(.22,.30,length(k)));c+=vec3(1.05,1.0,.88)*a;}return c;}
float shadowAt(vec3 p,vec3 n){vec2 rq=p.xz-uRm.xy;if(abs(rq.x)+abs(rq.y)<34.){vec2 q=vec2(uRm.w*rq.x-uRm.z*rq.y,uRm.z*rq.x+uRm.w*rq.y);if(abs(q.x)<11.67&&q.y<-.02&&q.y>-18.67&&p.y<uRy+4.97&&p.y>uRy-.5){gRm=1.;gP=vec3(q.x,p.y-uRy,q.y);if(uGin<.5)return 1.;}
  else if(q.y>-.4&&uNight>.5){float w=3.3+q.y*.42,h=p.y-uRy;gO=(1.-smoothstep(w-.12,w+.12,abs(q.x)))*(1.-smoothstep(2.5,11.,q.y))*(1.-smoothstep(2.6,4.4,h));for(int i=0;i<2;i++){float y=4.32-h,x=abs(q.x-(i==0?6.4:-6.4));gO=max(gO,step(0.,y)*(1.-smoothstep(.8,1.05,x/(.30+y*.42)))*(1.-y*.12)*(1.-smoothstep(1.4,2.6,q.y))*2.1);}for(int i=0;i<3;i++){float x=abs(q.x-float(i-1)*2.6),y=7.0-h;gO=max(gO,step(0.,y)*(1.-smoothstep(.8,1.05,x/(.35+y*.55)))*(1.-smoothstep(.6,2.2,y))*(1.-smoothstep(.5,1.,q.y))*1.5);}gO=floor(gO*5.+.6)*.2;}}
 if(uGin>.5&&gRm<.5)return 1.;vec4 s=uShM*vec4(p+n*.06,1.);vec3 c=s.xyz*.5+.5;if(c.x<.01||c.y<.01||c.x>.99||c.y>.99||c.z>1.)return 1.;c.z-=.0009;vec2 t=1./vec2(textureSize(uSh,0));float r=0.;
 vec2 f=fract(c.xy/t-.5);vec2 b=(floor(c.xy/t-.5)+.5)*t;
 float a0=step(c.z,texture(uSh,b).r),a1=step(c.z,texture(uSh,b+vec2(t.x,0)).r),a2=step(c.z,texture(uSh,b+vec2(0,t.y)).r),a3=step(c.z,texture(uSh,b+t).r);
 r=mix(mix(a0,a1,f.x),mix(a2,a3,f.x),f.y);r=smoothstep(.3,.7,r);vec2 e=abs(c.xy-.5)*2.;return mix(r,1.,smoothstep(.85,.97,max(e.x,e.y)));}
vec3 cel(vec3 alb,vec3 n,float sh){if(gRm>.5)return alb*gLit(n,sh);float d=dot(n,uSun);float l=smoothstep(.0,.05,d)*.6+smoothstep(.33,.4,d)*.4;l*=sh;vec3 c=alb*(uAmb*(.86+.14*n.y)+uSunC*l*.62);if(gO>.01)c+=alb*vec3(.95,.68,.38)*gO*(.35+.65*max(n.y,uRm.z*-n.x-uRm.w*n.z));return c;}
// headlights: every surface colour passes through here, so the beams are applied here in soft cel steps
vec3 fog(vec3 c,vec3 p){if(uHn>0){float L=0.;for(int i=0;i<6;i++){if(i>=uHn)break;vec3 q=p-uHp[i].xyz;float d=length(q);if(d<uHp[i].w&&d>.05){float a=dot(q/d,uHd[i]);L+=(smoothstep(.60,.72,a)*.34+smoothstep(.90,.94,a)*.66)*(1.-smoothstep(.12,1.,d/uHp[i].w));}}if(gRm>.5)L*=.06;L=min(L,1.15);L=mix(L,floor(L*5.+.6)*.2,.55);c*=1.+L*uHk*vec3(1.3,1.08,.70)*(1.-smoothstep(.35,.8,max(c.r,max(c.g,c.b))));}
 vec3 v=p-uEye;float d=length(v);float f=1.-exp(-pow(d*uFogD,1.35));f=max(f,uEdge*smoothstep(${(HALF-420).toFixed(1)},${(HALF-20).toFixed(1)},max(abs(p.x),abs(p.z))));float s=pow(max(dot(v/d,uSun),0.),6.);return mix(c,mix(uFogC,uSunC,s*.3),clamp(f,0.,1.));}
vec3 rim(vec3 n,vec3 p){if(uRim.w<=0.)return vec3(0.);float f=1.-max(dot(normalize(uEye-p),n),0.);f=f*f*max(dot(n,uRim.xyz),0.);return uRimC*uRim.w*(smoothstep(.10,.16,f)*.45+smoothstep(.26,.34,f)*.55);}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`;
export const GROUND=`
uniform sampler2D uH,uRoad,uNorm,uDet,uRel,uTrk;uniform vec2 uFoc;
const float HALF_=${HALF.toFixed(1)},CELL_=${CELL.toFixed(2)};const int N_=${N};
float hBase(vec2 p){vec2 q=clamp((p+HALF_)/CELL_,vec2(0.),vec2(float(N_)-1.001));ivec2 i=ivec2(q);vec2 f=q-vec2(i);ivec2 m=ivec2(N_-1);
 return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,min(i+ivec2(1,0),m),0).r,f.x),mix(texelFetch(uH,min(i+ivec2(0,1),m),0).r,texelFetch(uH,min(i+ivec2(1,1),m),0).r,f.x),f.y);}
vec2 wuv(vec2 p){return ((p+HALF_)/CELL_+.5)/float(N_);}
vec4 trk(vec2 p){vec2 d=abs(p-uFoc);return textureLod(uTrk,p/${(TILE*WIN).toFixed(1)},0.)*(1.-smoothstep(50.,55.,max(d.x,d.y)));}
float rhw(float k){return k<=1.?mix(2.8,3.6,k):mix(3.6,6.8,min(k-1.,1.));}
float relief(vec2 p,vec4 r){float hw=rhw(r.b);r.b=min(r.b,1.);float on=1.-smoothstep(hw-.3,hw+.9,r.r),di=on*(1.-r.b);float amp=.16*(1.-on)+.085*di+.012*on*r.b;
 float h=(textureLod(uRel,p/${DETM.toFixed(1)}+${(.5/DET).toFixed(6)},0.).r-.5)*amp;h-=di*.045*exp(-pow((r.r-.85)/.3,2.));h-=.12*smoothstep(hw+.2,hw+1.1,r.r)*(1.-smoothstep(hw+1.3,hw+2.6,r.r));return h;}
vec3 grassCol(vec4 nm,vec2 p){float dry=smoothstep(.42,.74,nm.a);vec3 c=mix(vec3(.36,.53,.19),vec3(.68,.64,.31),dry);return mix(c,vec3(.27,.38,.15),smoothstep(.2,.7,nm.b));}
`;
const uni=(...k)=>{const o={};for(const n in U)o[n]=U[n];for(const q of k)Object.assign(o,q);return o};
export function mat(vs,fs,o={}){const {uniforms={},ground=false,casts=true,...rest}=o;
  const m=new THREE.ShaderMaterial({uniforms:uni(uniforms),vertexShader:COMMON+(ground?GROUND:'')+vs,fragmentShader:COMMON+(ground?GROUND:'')+fs,...rest});
  if(casts){m.depth=new THREE.ShaderMaterial({uniforms:m.uniforms,vertexShader:m.vertexShader,fragmentShader:'precision highp float;void main(){gl_FragColor=vec4(1.);}',side:rest.side??THREE.FrontSide,colorWrite:false/* only its depth is ever read */})}return m}

// ---- tiny geometry builder with vertex colours and flat normals
export class Geo{constructor(){this.p=[];this.c=[];this.x=null}
  tri(a,b,c,col){this.at(a,col);this.at(b,col);this.at(c,col)}
  at(q,c){const r=this.x?this.x(q):q;this.p.push(r[0],r[1],r[2]);this.c.push(c[0],c[1],c[2])}
  quad(a,b,c,d,col){this.tri(a,b,c,col);this.tri(a,c,d,col)}
  box(x,y,z,hx,hy,hz,col,top=1){const t=top,P=(i,j,k)=>[x+i*hx*(j>0?t:1),y+j*hy,z+k*hz*(j>0?t:1)];
    this.quad(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1),col);this.quad(P(1,-1,-1),P(-1,-1,-1),P(-1,1,-1),P(1,1,-1),col);this.quad(P(1,-1,1),P(1,-1,-1),P(1,1,-1),P(1,1,1),col);this.quad(P(-1,-1,-1),P(-1,-1,1),P(-1,1,1),P(-1,1,-1),col);this.quad(P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1),col);this.quad(P(-1,-1,-1),P(1,-1,-1),P(1,-1,1),P(-1,-1,1),col)}
  cyl(a,b,ra,rb,n,col,caps=true){ // cylinder/cone between two points
    const A=new V3(...a),B=new V3(...b),d=B.clone().sub(A).normalize(),u=Math.abs(d.y)>.9?new V3(1,0,0):new V3(0,1,0),s=new V3().crossVectors(d,u).normalize(),t=new V3().crossVectors(s,d);
    const P=(o,r,i)=>{const q=i/n*Math.PI*2;return[o.x+(s.x*Math.cos(q)+t.x*Math.sin(q))*r,o.y+(s.y*Math.cos(q)+t.y*Math.sin(q))*r,o.z+(s.z*Math.cos(q)+t.z*Math.sin(q))*r]};
    for(let i=0;i<n;i++){this.quad(P(A,ra,i+1),P(A,ra,i),P(B,rb,i),P(B,rb,i+1),col);if(caps){if(ra>.001)this.tri(a,P(A,ra,i),P(A,ra,i+1),col);if(rb>.001)this.tri(b,P(B,rb,i+1),P(B,rb,i),col)}}}
  build(G=THREE.BufferGeometry){const g=new G;g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));return flatNormals(g)}}

const HALFN=64;
export class Gfx{
  constructor(canvas,quality){
    this.r=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false,depth:false/* the canvas only ever gets the finished picture */});this.r.autoClear=false;this.r.info.autoReset=false;
    this.scene=new THREE.Scene;this.cam=new THREE.PerspectiveCamera(62,1,.15,5200);this.casters=[];this.q=quality;this.scale=1;
    this.scene.matrixWorldAutoUpdate=false; // once a frame, in render()
  }
  caster(o){this.casters.push(o);o.layers.enable(1);return o}
  uncast(o){const i=this.casters.indexOf(o);if(i>=0)this.casters.splice(i,1)}
  // to, u: part of the way from one time of day to another. Into the night the sun sets first, and the moon comes up on its own side
  setTime(name,to,u=0){let T=TIMES[name],B=to&&u>0?TIMES[to]:null;const w=this.wet||0,g=(a,k)=>{const m=(a[0]+a[1]+a[2])/3*k;return a.map(v=>lerp(v,m,w*.8))},HK={Night:3.8,Dusk:.75},mix=(a,b,q)=>typeof a==='number'?lerp(a,b,q):a.map((v,i)=>lerp(v,b[i],q));let hk=HK[name]||0,ni=name==='Night'?1:0;
    if(B){const o={};for(const k in T)o[k]=mix(T[k],B[k],u);if(to==='Night'||name==='Night'){const d=to==='Night'?u:1-u,S=to==='Night'?T:B,M=to==='Night'?B:T,q=Math.min(1,d/.6);o.az=d<.6?S.az:M.az;o.el=d<.6?lerp(S.el,.035,q):lerp(.3,M.el,(d-.6)/.4);o.sun=d<.6?S.sun.map((v,i)=>v*(1-q)*(i?1-q*.45*i/2:1)):M.sun.map(v=>v*(d-.6)/.4)}hk=lerp(hk,HK[to]||0,u);ni=lerp(ni,to==='Night'?1:0,u);/* lamps count for little while the sky is still light */if(to==='Night'||name==='Night'){const d=HK[to==='Night'?name:to]||0;hk=d+(3.8-d)*ni*ni}T=o;if(u>.5)name=to}
    const t={...T,sun:T.sun.map(v=>v*(1-.68*w)),amb:g(T.amb,1.12),fog:g(T.fog,.86),top:g(T.top,1.15),hor:g(T.hor,.84),den:T.den*(1+1.5*w)*(this.mist||1)},c=Math.cos(t.el);U.uWet.value=w;U.uNight.value=ni;U.uHk.value=Math.max(hk,w*.3);if(this.rainM){this.rainM.visible=w>.02;this.rainM.geometry.instanceCount=Math.round(2600*Math.min(1,w))}this.time=name;U.uSun.value.set(Math.sin(t.az)*c,Math.sin(t.el),Math.cos(t.az)*c);U.uSunC.value.fromArray(t.sun);U.uAmb.value.fromArray(t.amb);U.uFogC.value.fromArray(t.fog);U.uFogD.value=t.den;U.uTop.value.fromArray(t.top);U.uHor.value.fromArray(t.hor)}
  build(tracks){{const m=W.city.marl;if(m){U.uRm.value.set(m.x,m.z,Math.sin(m.yaw),Math.cos(m.yaw));U.uRy.value=m.y}}this.tracks=tracks;this.cull=new Cull;this.textures();this.terrain();this.grass();this.forest();this.statics();this.water();this.sky();this.rain();this.post();lampGlow(this,THREE,mat,U);this.setTime('Morning')}
  textures(){
    const dt=(d,w,h,f,t,o={})=>{const x=new THREE.DataTexture(d,w,h,f,t);x.magFilter=x.minFilter=THREE.LinearFilter;x.unpackAlignment=1;Object.assign(x,o);x.needsUpdate=true;return x};
    U.uH.value=dt(W.H,N,N,THREE.RedFormat,THREE.FloatType,{magFilter:THREE.NearestFilter,minFilter:THREE.NearestFilter});
    const hf=new Uint16Array(N*N*4),th=THREE.DataUtils.toHalfFloat;{const far=th(40),K=[0,15360,16384],tt=new Map;for(let i=0;i<N*N;i++){const d=W.roadD[i],q=i*4;if(d>=40){hf[q]=far;continue}hf[q]=th(d);hf[q+1]=th(W.roadS[i]/256);hf[q+2]=K[W.roadA[i]];let t=W.roadT[i];if(t){let v=tt.get(t);if(v===undefined)tt.set(t,v=th(t/4096));hf[q+3]=v}}}
    U.uRoad.value=dt(hf,N,N,THREE.RGBAFormat,THREE.HalfFloatType);U.uRoad.value.onUpdate=()=>{const t=U.uRoad.value;t.image={width:N,height:N,data:null};t.onUpdate=null};this.r.initTexture(U.uRoad.value);W.roadS=W.roadT=null; // the graphics card has it now
    U.uNorm.value=dt(W.norm,N,N,THREE.RGBAFormat,THREE.UnsignedByteType,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});U.uNorm.value.onUpdate=()=>{const t=U.uNorm.value;t.image={width:N,height:N,data:null};t.onUpdate=null;slimNorm()};
    const rel=new Uint8Array(DET*DET);for(let i=0;i<rel.length;i++)rel[i]=clamp(W.detail[i],0,1)*255;U.uRel.value=dt(rel,DET,DET,THREE.RedFormat,THREE.UnsignedByteType,{wrapS:1000,wrapT:1000});
    // painterly ground detail: R grass fibres, G gravel, B fractured rock, A soft noise
    const S=512,D=new Uint8Array(S*S*4),a=tileNoise(11,8),b=tileNoise(12,32),c=tileNoise(13,128),r=rng(5);
    const cells=n=>{const p=[];for(let i=0;i<n*n;i++)p.push([r(),r(),r()]);return(x,y)=>{const X=x*n,Y=y*n,xi=Math.floor(X),yi=Math.floor(Y);let d1=9,d2=9,id=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const k=((yi+j+n)%n)*n+(xi+i+n)%n,q=p[k],d=Math.hypot(xi+i+q[0]-X,yi+j+q[1]-Y);if(d<d1){d2=d1;d1=d;id=q[2]}else if(d<d2)d2=d}return[d1,d2,id]}};
    const g1=cells(46),g2=cells(18),rk=cells(9);
    for(let y=0;y<S;y++)for(let x=0;x<S;x++){const u=x/S,v=y/S,k=(y*S+x)*4,n1=a(u*8,v*8),n2=b(u*32,v*32),n3=c(u*128,v*128);
      D[k+3]=(n1*.5+n2*.35+n3*.15)*255;const s=g1(u,v),q=g2(u,v);
      let gr=.42+n3*.12;if(s[2]>.45)gr=lerp(gr,.5+s[2]*.45,sstep(.42,.3,s[0]))-(s[0]>.34&&s[0]<.48?.16:0);if(q[2]>.8)gr=lerp(gr,.62+q[2]*.3,sstep(.3,.22,q[0]));D[k+1]=clamp(gr,0,1)*255;
      const f=rk(u+n2*.05,v+n2*.05);D[k+2]=clamp(.35+f[2]*.42+n2*.18-(f[1]-f[0]<.07?.32:0),0,1)*255;D[k]=110}
    for(let q=0;q<9000;q++){let x=r()*S,y=r()*S;const an=-1.57+(r()-.5)*1.5,l=8+r()*16,t=60+r()*180;for(let i=0;i<l;i++){const k=(((y|0)+S)%S*S+((x|0)+S)%S)*4;D[k]=lerp(D[k],t,.8);x+=Math.cos(an);y+=Math.sin(an)}}
    U.uDet.value=dt(D,S,S,THREE.RGBAFormat,THREE.UnsignedByteType,{wrapS:1000,wrapT:1000,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,anisotropy:4});
    U.uTrk.value=dt(new Uint8Array((TT*WIN)**2*4),TT*WIN,TT*WIN,THREE.RGBAFormat,THREE.UnsignedByteType,{wrapS:1000,wrapT:1000});letGoTex(U.uTrk.value);
    this.tileSrc=dt(new Uint8Array(TT*TT*4),TT,TT,THREE.RGBAFormat,THREE.UnsignedByteType);this.zero=this.tileSrc.image.data;this.slots=new Array(WIN*WIN).fill(null);this.r.initTexture(U.uTrk.value);
  }
  syncTracks(x,z){const ci=Math.floor(x/TILE),cj=Math.floor(z/TILE),h=WIN/2,T=this.tracks,pos=new THREE.Vector2;
    const up=(i,j,d,q)=>{this.tileSrc.image.data=d;pos.set((i&(WIN-1))*TT,(j&(WIN-1))*TT);let b=null;if(q){b=this.tBox||(this.tBox=new THREE.Box2);b.min.set(q.x0,q.y0);b.max.set(q.x1+1,q.y1+1);pos.x+=q.x0;pos.y+=q.y0}this.r.copyTextureToTexture(this.tileSrc,U.uTrk.value,b,pos)};
    for(let j=cj-h;j<cj+h;j++)for(let i=ci-h;i<ci+h;i++){const s=(j&(WIN-1))*WIN+(i&(WIN-1)),k=T.key(i,j),o=this.slots[s];if(o&&o.k===k)continue;const t=T.map.get(k);if(t)up(i,j,t.d);else if(o&&o.full)up(i,j,this.zero);this.slots[s]={k,full:!!t}}
    for(const t of T.dirty){if(t.x1>=0&&t.i>=ci-h&&t.i<ci+h&&t.j>=cj-h&&t.j<cj+h){up(t.i,t.j,t.d,t);this.slots[(t.j&(WIN-1))*WIN+(t.i&(WIN-1))].full=true}t.x0=t.y0=TT;t.x1=t.y1=-1}T.dirty.clear()}
  terrain(){
    const n=HALFN*2+1,pos=new Float32Array(n*n*3);for(let j=0;j<n;j++)for(let i=0;i<n;i++){pos[(j*n+i)*3]=i-HALFN;pos[(j*n+i)*3+2]=j-HALFN}
    const pa=new THREE.BufferAttribute(pos,3),mk=(hole,ox,oz)=>{const{ix,cull}=this.cull.ringIndex(HALFN,hole,ox,oz),g=new THREE.BufferGeometry;g.setAttribute('position',pa);g.setIndex(ix);g.cull=cull;return g};
    this.tg={full:mk(false)};for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)this.tg[a+','+b]=mk(true,a,b);
    const vs=`uniform float uS;uniform vec2 uOrg;varying vec3 vP;varying float vD;
void main(){vec2 g=position.xz,p=uOrg+g*uS;float d=max(abs(p.x-uFoc.x),abs(p.y-uFoc.y))/(uS*64.);p-=fract(g*.5)*2.*uS*smoothstep(.7,.92,d);
 float h=hBase(p);if(uS<1.2){vec4 r=textureLod(uRoad,wuv(p),0.);float m=1.-smoothstep(45.,60.,length(p-uFoc));h+=relief(p,r)*m;vec4 t=trk(p);h+=(t.b*.1-t.r*.14)*m;}
 vP=vec3(p.x,h,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
    const fs=`varying vec3 vP;
float pz(float x){return floor(x*4.+.5)*.25;}
void main(){vec2 p=vP.xz,uv=wuv(p);float dist=length(vP-uEye);vec4 rd=texture(uRoad,uv),nm=texture(uNorm,uv);vec2 nxz=nm.rg*2.-1.;
 if(abs(p.x)>HALF_||abs(p.y)>HALF_){rd.r=20.;}
 vec4 d1=texture(uDet,p/3.4),d2=texture(uDet,p.yx/23.+.37),d3=texture(uDet,p/97.);
 float near=1.-smoothstep(25.,75.,dist);vec4 T=vec4(0.);
 if(dist<75.){T=trk(p);float e=.08;float a0=relief(p,rd),hx=relief(p+vec2(e,0.),rd)-a0,hz=relief(p+vec2(0.,e),rd)-a0;vec4 tx=trk(p+vec2(e,0.))-T,tz=trk(p+vec2(0.,e))-T;
  hx+=tx.b*.1-tx.r*.14;hz+=tz.b*.1-tz.r*.14;nxz-=vec2(hx,hz)/e*near*.8;}
 vec3 n=normalize(vec3(nxz.x,sqrt(max(.05,1.-dot(nm.rg*2.-1.,nm.rg*2.-1.))),nxz.y));
 float macro=d3.a*.6+d2.a*.4;
 vec3 gc=grassCol(nm,p);vec3 col=gc*(.8+.32*pz(mix(.5,d1.r,near*.8+.2))+.22*(pz(macro)-.5));
 float fo=smoothstep(.25,.7,nm.b);col=mix(col,vec3(.38,.31,.18)*(.75+.5*pz(d1.g)),fo*smoothstep(.45,.7,d2.a)*.7);
 col*=1.-.32*fo*smoothstep(60.,420.,dist);
 // past the last tree that is drawn, the woods become colour: dark crowns with the odd autumn one
 {float far=fo*smoothstep(1100.,2300.,dist);vec3 wd=mix(vec3(.17,.30,.12),vec3(.40,.31,.10),smoothstep(.60,.70,d2.a)*.55)*(.72+.6*d1.a);col=mix(col,wd,far*.85);}
 vec3 soil=vec3(.42,.30,.18)*(.72+.56*pz(d1.g));
 // scree and rock on steep ground
 vec3 rk=mix(vec3(.55,.53,.50),vec3(.66,.60,.50),pz(d2.a));vec3 rt=texture(uDet,vec2(p.x+p.y,vP.y*1.6)/11.).rgb;rk*=.62+.62*pz(mix(rt.b,d1.b,.4));
 float ny=sqrt(max(0.,1.-dot(nm.rg*2.-1.,nm.rg*2.-1.)));float rm=smoothstep(.80,.74,ny+(d1.a-.5)*.16);rm=max(rm,smoothstep(150.,190.,vP.y+(d2.a-.5)*50.)*.8);
 col=mix(col,soil,smoothstep(.86,.80,ny+(d1.a-.5)*.12)*.6);col=mix(col,rk,rm);
 // shore
 float sh=smoothstep(2.1,1.0,vP.y+(d2.a-.5)*1.4);col=mix(col,vec3(.74,.66,.47)*(.82+.3*pz(d1.g)),sh);col=mix(col,vec3(.40,.38,.30),smoothstep(.25,-.2,vP.y));
 // roads
 float hw=rhw(rd.b),hwy=smoothstep(1.35,1.65,rd.b);rd.b=min(rd.b,1.);float ej=mix(.9,.12,rd.b)*(d1.a*.5+d2.a*.5-.5)*1.6,dd=rd.r+ej,on=1.-smoothstep(hw-.08,hw+.1,dd);
 float verge=(1.-smoothstep(hw+.1,hw+1.5,rd.r+(d1.a-.5)*1.6));col=mix(col,soil*1.08,verge*.75);
 vec3 dc=mix(vec3(.66,.51,.34),vec3(.58,.47,.35),d3.a)*(.80+.32*pz(d1.g)+.16*(pz(d2.a)-.5));
 float lane=exp(-pow((rd.r-.85)/.42,2.));dc*=1.-.13*lane;float mid=smoothstep(.55,.25,rd.r+(d1.a-.5)*.9)*smoothstep(.42,.6,d3.a+.1);dc=mix(dc,gc*(.8+.4*pz(d1.r)),mid*.8);
 vec3 ac=vec3(.36,.37,.39)*(.88+.18*pz(d1.a)+.16*(d3.a-.5));ac=mix(ac,vec3(.27,.28,.30),smoothstep(.62,.66,d2.g)*.3);
 // (halfway between two spots of the texture the distance to the middle of the road reads up to 1.6 m, not 0: a tighter limit loses whole streets)
 float wear=smoothstep(.15,.3,d1.a);float ed=smoothstep(.06,.03,abs(rd.r-hw+mix(.34,.95,hwy))),ce=smoothstep(.075,.045,abs(rd.g))*step(rd.r,1.8)*smoothstep(.47,.5,rd.a)*(1.-hwy);
 float ld=smoothstep(.085,.05,abs(rd.r-2.95))*smoothstep(.56,.6,rd.a)*hwy;ac=mix(ac,vec3(.90,.89,.83),max(max(ed,ce),ld)*max(wear,hwy*.8)*(1.-smoothstep(mix(170.,120.,hwy),mix(320.,420.,hwy),dist)));
 ac=mix(ac,vec3(.86,.66,.20),smoothstep(.07,.04,abs(abs(rd.g)-.17))*step(rd.r,1.8)*hwy*(1.-smoothstep(120.,320.,dist)));
 vec3 rc=mix(dc,ac,smoothstep(.4,.6,rd.b));col=mix(col,rc,on);
 // what wheels have done
 float asph=on*smoothstep(.4,.6,rd.b),loose=1.-asph,gr=(1.-on)*(1.-rm)*(1.-sh);
 float rip=smoothstep(.2,.42,T.g+(d1.a-.5)*.35)*loose;col=mix(col,mix(soil*.9,dc*.80,on),rip*.92);
 col=mix(col,col*1.13+vec3(.03,.03,0.),T.a*gr*.55*(1.-rip));col*=1.-.34*smoothstep(.05,.6,T.r)*loose;col=mix(col,soil*1.25,smoothstep(.12,.4,T.b)*loose*.75);
 col=mix(col,vec3(.13,.13,.14),T.a*asph*.75);col=mix(col,vec3(.55,.44,.31),smoothstep(.1,.5,T.g)*asph*.4);
 float s=shadowAt(vP,n);float fsh=fo*smoothstep(uShR*.7,uShR*1.1,dist)*.55;s=min(s,1.-fsh*step(.42,d2.a));
 float pud=uWet*on*smoothstep(.47,.39,d2.a-lane*.06-T.r*.3);col*=1.-uWet*mix(.14,.32,on);
 vec3 c=cel(col,n,s);if(uWet>0.){float fr=pow(1.-max(normalize(uEye-vP).y,0.),3.);c=mix(c,mix(uFogC,uTop,.3),clamp(pud*(.3+.6*fr)+uWet*asph*fr*.4,0.,.85));}gl_FragColor=vec4(fog(c,vP),.0);}`;
    this.lv=[];for(let l=0;l<11;l++){const m=mat(vs,fs,{ground:true,casts:false,uniforms:{uS:{value:.125*2**l},uOrg:{value:new V2}}}),me=new THREE.Mesh(this.tg.full,m);me.frustumCulled=false;me.renderOrder=10+l;/* near ground first: it hides what is behind it */me.onBeforeRender=(a,b,c,g)=>g.setDrawRange(me.from,me.count);this.scene.add(me);this.lv.push(me)}
  }
  updateTerrain(x,z){U.uFoc.value.set(x,z);let px=0,pz=0;this.lv.forEach((m,l)=>{const s=.125*2**l,cx=Math.round(x/(2*s))*2*s,cz=Math.round(z/(2*s))*2*s;m.material.uniforms.uOrg.value.set(cx,cz);if(l)m.geometry=this.tg[Math.round((px-cx)/s)+','+Math.round((pz-cz)/s)]||this.tg.full;px=cx;pz=cz;this.cull.ring(m,s,cx,cz)})}
  grass(){
    const R=rng(8),g=new THREE.InstancedBufferGeometry,p=[],ix=[];for(let b=0;b<4;b++){const k=p.length/3;for(const[x,t]of[[-1,0],[1,0],[-.75,.5],[.75,.5],[0,1]])p.push(x,t,b);ix.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)}
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);const n=this.maxGrass=110000,o=new Float32Array(n*4);for(let i=0;i<n;i++){o[i*4]=R();o[i*4+1]=R();o[i*4+2]=R();o[i*4+3]=R()}this.go=o;this.gb=new THREE.InstancedInterleavedBuffer(new Float32Array(n*4),4);
    const vs=`attribute vec4 ofs;uniform float uTile;varying vec3 vP;varying vec3 vC;varying vec3 vN;varying float vT;
void main(){float t=position.y;vec2 c=ofs.xy*uTile;vec2 b=c+floor((uEye.xz-c)/uTile+.5)*uTile;float dist=length(b-uEye.xz);
 float a=ofs.z*6.283+position.z*1.7;vec2 dir=vec2(cos(a),sin(a));vec2 q=b+dir.yx*vec2(1.,-1.)*(.05+.13*fract(ofs.w*7.+position.z*.37));
 vec2 uv=wuv(q);vec4 rd=textureLod(uRoad,uv,0.),nm=textureLod(uNorm,uv,0.);vec2 nx=nm.rg*2.-1.;float ny=sqrt(max(0.,1.-dot(nx,nx)));
 float hw=rhw(rd.b);float r=fract(ofs.w*13.7);float cover=smoothstep(hw+.15,hw+1.8,rd.r+(r-.5)*1.4);float mid=(1.-min(rd.b,1.))*(1.-smoothstep(.15,.42,rd.r))*.45*step(.6,r);cover=max(cover,mid)*step(-.5,rd.a);
 cover*=smoothstep(.76,.84,ny);float h=hBase(q);cover*=smoothstep(1.0,2.2,h)*(1.-smoothstep(135.,175.,h));float fo=smoothstep(.25,.7,nm.b);cover*=mix(1.,step(.55,r),fo);
 float fade=1.-smoothstep(uTile*.36,uTile*.49,dist);vec4 T=trk(q);float clump=textureLod(uDet,q/23.,0.).a;
 float H=(.2+.34*ofs.w*smoothstep(.3,.7,clump)+.1*r)*mix(1.,.7,fo)*cover*fade*(1.+dist*.012);H*=1.-smoothstep(.12,.4,T.g);if(H<.035){gl_Position=vec4(2.,2.,2.,1.);return;}
 h+=relief(q,rd)-T.r*.14+T.b*.1;float bend=.32+.5*fract(r*5.)+T.a*2.6;float wnd=sin(uTime*1.7+q.x*.23+q.y*.17)*.5+sin(uTime*3.1+q.x*.9)*.2;
 vec2 lean=dir*bend*.5+vec2(.8,.45)*wnd*.22*(1.-T.a);float w=(.011+dist*.0007)*(1.+fo*.6);float up=1./(1.+T.a*4.);
 vec2 side=normalize(vec2(-(q-uEye.xz).y,(q-uEye.xz).x)+dir*.3);vec3 P=vec3(q.x,h-.03,q.y);P.xz+=side*position.x*w*(1.-t*.4)+lean*t*t*H;P.y+=t*H*up;
 vP=P;vT=t;vC=grassCol(nm,q);vC*=.92+.2*r;vC=mix(vC,vec3(.74,.68,.38),step(.93,fract(ofs.z*31.))*.6);vN=normalize(vec3(nx.x,ny,nx.y));gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
    const fs=`varying vec3 vP;varying vec3 vC;varying vec3 vN;varying float vT;void main(){float k=vT<.34?.74:vT<.7?.98:1.18;float back=pow(max(dot(normalize(vP-uEye),uSun),0.),3.)*.25*vT;vec3 c=cel(vC*k,vN,shadowAt(vP,vN));gl_FragColor=vec4(fog(c+vC*back*uSunC,vP),0.);}`;
    const m=mat(vs,fs,{ground:true,casts:false,side:THREE.DoubleSide,uniforms:{uTile:{value:70}}});this.gM=m;this.gp=this.cull.pool(g,m,this.scene,[['ofs',this.gb,4]],144,36,me=>me.renderOrder=21);
    this.setGrass()}
  setGrass(){const q=this.q;this.gp.start=this.cull.sortGrass(this.go,[10000,42000,110000][q],this.gb.array);this.gp.ver++;this.gb.needsUpdate=true;this.gM.uniforms.uTile.value=[38,56,76][q]}
  forest(){
    const R=rng(77),jag=(g,y0,y1,r,n,col,off)=>{const top=[0,y1,0];for(let i=0;i<n;i++){const A=i/n*6.283+off,B=(i+1)/n*6.283+off,ra=r*(i%2?.78:1.08),rb=r*(i%2?1.08:.78),a=[Math.cos(A)*ra,y0-(i%2?0:.25),Math.sin(A)*ra],b=[Math.cos(B)*rb,y0-(i%2?.25:0),Math.sin(B)*rb],c=col.map(v=>v*(i%3?1:.9));g.tri(b,a,top,c);g.tri(a,b,[0,y0+.45,0],col.map(v=>v*.55))}};
    const blob=(g,x,y,z,r,sub,col,sq=.85)=>{const s=new THREE.IcosahedronGeometry(1,sub).attributes.position,h=(a,b,c)=>{const q=Math.sin(a*12.9+b*78.2+c*37.7)*43758.5;return q-Math.floor(q)};for(let i=0;i<s.count;i+=3){const t=[0,1,2].map(k=>{const a=s.getX(i+k),b=s.getY(i+k),c=s.getZ(i+k),e=r*(.82+.34*h(Math.round(a*50),Math.round(b*50),Math.round(c*50)));return[x+a*e,y+b*e*sq,z+c*e]});const m=(t[0][1]+t[1][1]+t[2][1])/3,k=m>y?1.05:.86;g.tri(...t,col.map(v=>v*k))}};
    const leaves=(g,x,y,z,r,n,col,sq=.85)=>{for(let i=0;i<n;i++){const u=R()*2-1,a=R()*6.283,q=Math.sqrt(1-u*u),d=[q*Math.cos(a),u*sq,q*Math.sin(a)],k=r*(.93+R()*.2),c=[x+d[0]*k,y+d[1]*k,z+d[2]*k],s=.2+R()*.2,v=()=>[c[0]+(R()-.5)*s*2,c[1]+(R()-.5)*s*2,c[2]+(R()-.5)*s*2],m=(.82+R()*.36)*(d[1]>0?1.05:.88);g.tri(v(),v(),v(),col.map(t=>t*m))}};
    const bark=[.36,.26,.18],birch=[.84,.82,.76],pine=[.20,.40,.24],leaf=[.38,.54,.20];
    const con=l=>{const g=new Geo;if(l===0){g.cyl([0,0,0],[0,3,0],.24,.17,6,bark,false);for(let i=0;i<6;i++){const t=i/6;jag(g,1.7+t*7,4.4+t*7.1,2.15*(1-t*.78),10,pine.map(v=>v*(.86+t*.3)),i*.7)}}else if(l===1){g.cyl([0,0,0],[0,2.2,0],.22,.2,4,bark,false);for(let i=0;i<3;i++)jag(g,1.7+i*2.6,5.2+i*2.9,2.1-i*.55,6,pine.map(v=>v*(.88+i*.12)),i)}else{jag(g,1.2,10.8,1.9,5,pine,0)}return g};
    const brd=l=>{const g=new Geo;g.cyl([0,0,0],[.1,3.4,0],.27,.16,l?4:7,bark,false);if(l===0){g.cyl([.1,2.6,0],[1.1,4.2,.3],.1,.05,4,bark,false);blob(g,0,5.6,0,2.2,1,leaf);blob(g,1.25,4.7,.4,1.45,1,leaf.map(v=>v*.93));blob(g,-1.1,4.8,-.6,1.5,1,leaf.map(v=>v*.96));blob(g,-.1,6.7,.6,1.35,1,leaf.map(v=>v*1.07));leaves(g,0,5.6,0,2.2,130,leaf);leaves(g,1.25,4.7,.4,1.45,60,leaf);leaves(g,-1.1,4.8,-.6,1.5,60,leaf);leaves(g,-.1,6.7,.6,1.35,50,leaf)}else blob(g,0,5.4,0,2.5,l===1?1:0,leaf,1);return g};
    const bir=l=>{const g=new Geo;g.cyl([0,0,0],[.15,5.8,0],.15,.07,l?4:6,birch,false);const c=[.56,.60,.22];if(l===0){blob(g,.1,5.2,0,1.25,1,c,1.35);blob(g,.5,4,.3,.85,0,c.map(v=>v*.92),1.1);blob(g,-.4,4.5,-.3,.9,0,c,1.1);leaves(g,.1,5.2,0,1.25,80,c,1.35);leaves(g,.5,4,.3,.85,30,c);leaves(g,-.4,4.5,-.3,.9,30,c)}else blob(g,.1,4.9,0,1.35,0,c,1.6);return g};
    const vs=`attribute vec4 iP;attribute vec3 iM;attribute vec3 color;varying vec3 vP,vC,vN;varying float vF;
void main(){float c=cos(iM.x),s=sin(iM.x);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vec3 q=R*position*iP.w;float w=max(0.,position.y-1.5);q.x+=sin(uTime*1.1+iP.x*.3+position.y*.35)*.012*w*w*.35;q.z+=cos(uTime*.9+iP.z*.3)*.01*w*w*.25;
 vP=iP.xyz+q;vN=R*normal;float leafy=step(color.r+.02,color.g);vec3 tn=mix(vec3(.86,.92,.84),vec3(1.16,1.1,1.),iM.z);vC=color*tn;if(iM.y>.5&&leafy>.5)vC=mix(vC,vec3(.80,.55,.20)*(.8+.3*color.g),step(.84,iM.z));vF=leafy;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
    const fs=`varying vec3 vP,vC,vN;varying float vF;uniform float uNear;void main(){float nd=length(vP-uEye);if(nd<uNear*(.35+.65*h12(gl_FragCoord.xy)))discard;vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float s=shadowAt(vP,n*3.);float b=pow(max(dot(normalize(vP-uEye),uSun),0.),2.)*.3*vF*s;vec3 c=cel(vC,n,s)+vC*uSunC*b;gl_FragColor=vec4(fog(c,vP),.75);}`;
    const m=mat(vs,fs,{side:THREE.DoubleSide,uniforms:{uNear:{value:5.5}}});this.treeM=m;const cap=[[2600,2600,1600,1500],[16000,16000,9000,6000],[52000,40000,24000,1]];this.tl=[];
    const bus=l=>{const g=new Geo,c=[.30,.44,.19];if(l===2){g.tri([-.01,0,0],[.01,0,0],[0,.02,0],c);return g}for(const[x,y,z,r]of l?[[0,.45,0,.75]]:[[0,.5,0,.72],[.62,.36,.2,.5],[-.5,.38,-.3,.55],[.1,.34,.62,.46]])blob(g,x,y,z,r,l?0:1,c,.8);if(!l){leaves(g,0,.5,0,.72,46,c,.8);leaves(g,.62,.36,.2,.5,22,c,.8);leaves(g,-.5,.38,-.3,.55,24,c,.8)}return g};
    for(let l=0;l<3;l++)for(let t=0;t<4;t++){const g=[con,brd,bir,bus][t](l).build(THREE.InstancedBufferGeometry),n=cap[l][t],p=new THREE.InstancedInterleavedBuffer(new Float32Array(n*4),4),q=new THREE.InstancedInterleavedBuffer(new Float32Array(n*3),3);p.setUsage(THREE.DynamicDrawUsage);q.setUsage(THREE.DynamicDrawUsage);this.tl[l*4+t]={g,p,q,cap:n,B:this.cull.pool(g,m,this.scene,[['iP',p,4],['iM',q,3]],32,3,me=>{if(l<2)this.caster(me)})}}
    // boulders share the instancing layout
    const rg=new Geo;blob(rg,0,.1,0,1,1,[1,1,1],.72);const g=rg.build(THREE.InstancedBufferGeometry),n=6000,p=new THREE.InstancedInterleavedBuffer(new Float32Array(n*4),4),q=new THREE.InstancedInterleavedBuffer(new Float32Array(n*3),3);p.setUsage(THREE.DynamicDrawUsage);q.setUsage(THREE.DynamicDrawUsage);this.ri={g,p,q,cap:n};
    const rm=mat(`attribute vec4 iP;attribute vec3 iM;varying vec3 vP,vN,vL;varying float vT;void main(){float c=cos(iM.x),s=sin(iM.x);mat3 R=mat3(c,0.,-s,0.,1.,0.,s,0.,c);vec3 k=vec3(1.,.75+.5*iM.y,.8+.35*fract(iM.y*7.));vP=iP.xyz+R*(position*k)*iP.w;vN=R*normalize(normal/k);vL=position*iP.w;vT=iM.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      `uniform sampler2D uDet;varying vec3 vP,vN,vL;varying float vT;void main(){vec3 n=normalize(vN);float d=floor(texture(uDet,(vL.xy+vL.zz)/3.1).b*4.+.5)*.25;vec3 c=mix(vec3(.60,.57,.52),vec3(.50,.51,.53),vT)*(.72+.5*d);c=mix(c,vec3(.40,.46,.22),smoothstep(.62,.8,n.y+d*.2)*step(.35,vT)*.8);gl_FragColor=vec4(fog(cel(c,n,shadowAt(vP,n)),vP),.9);}`);
    this.ri.B=this.cull.pool(g,rm,this.scene,[['iP',p,4],['iM',q,3]],32,3,me=>this.caster(me));this.tb=[...this.tl.map(b=>b.B),this.ri.B];this.tp=null}
  // plant a few tiles ahead of time, nearest first, for a shot that is about to look at all of them
  grow(x,z,R,n){const T=W.trees,g=this.gq||(this.gq=(()=>{const o=[];for(let j=0;j<T.tn;j++)for(let i=0;i<T.tn;i++){const d=Math.hypot((i+.5)*T.TC-HALF-x,(j+.5)*T.TC-HALF-z);if(d<R)o.push([d,j*T.tn+i])}return o.sort((a,b)=>b[0]-a[0]).map(q=>q[1])})());while(n>0&&g.length){const k=g.pop();if(!T.grown(k)){T.tile(k);n--}}}
  updateTrees(x,z,up=0){const hi=up>420;if(hi!==this.thi){this.thi=hi;this.tp=null}if(this.tp&&!(this.late&&!((this.lk=(this.lk||0)+1)%6))&&Math.hypot(x-this.tp[0],z-this.tp[1])<9+Math.max(0,up-25)*.35&&this.tq===this.q)return;if(this.tp&&Math.hypot(x-this.tp[0],z-this.tp[1])>400)this.full=false;this.tp=[x,z];this.tq=this.q;
    const T=W.trees,R0=hi?0:[35,60,85][this.q]**2,R1=hi?0:[130,220,400][this.q]**2,R2=hi?up>2300?0:2600:[620,1000,1700][this.q],c=this.tl.map(()=>0);
    const i0=Math.max(0,Math.floor((x-R2+HALF)/T.TC)),i1=Math.min(T.tn-1,Math.floor((x+R2+HALF)/T.TC)),j0=Math.max(0,Math.floor((z-R2+HALF)/T.TC)),j1=Math.min(T.tn-1,Math.floor((z+R2+HALF)/T.TC)),RK=this.ri,R3=[260,420,700][this.q];let nr=0,room=this.full?90:1e9;this.late=false;const C=this.cull,S=this.sc||(this.sc=Array.from({length:32},()=>[]));for(const q of S)q.length=0;C.nt=0;
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*T.tn+i,cx=(i+.5)*T.TC-HALF-x,cz=(j+.5)*T.TC-HALF-z,far=Math.hypot(cx,cz);if(far>R2+45)continue;
      // far tiles are grown a few at a time, so a drive never stops to plant a forest
      if(!T.grown(k)&&far>150&&room--<=0){this.late=true;continue}T.tile(k);S[C.sector(cx,cz)].push(k,far)}
    // written slice by slice of the horizon, so that a frame can draw just the slices it sees
    for(let w=0;w<32;w++){this.tb.forEach((B,i)=>B.start[w]=i<12?c[i]:nr);for(let u=0;u<S[w].length;u+=2){const k=S[w][u],far=S[w][u+1];const t=T.tile(k),stepN=hi?(far>1500?3:2):far>950?2:1;
      let y0=1e9,y1=-1e9,sm=0,bits=0;if(!hi&&far<R3)for(const o of W.rockAt.get(k)||[]){if(nr>=RK.cap)break;bits|=4096;if(o.y<y0)y0=o.y;if(o.y>y1)y1=o.y;if(o.s>sm)sm=o.s;RK.p.array.set([o.x,o.y,o.z,o.s],nr*4);RK.q.array.set([o.r,o.c,0],nr*3);nr++}
      for(let q=0;q<t.n;q+=stepN){const dx=t.x[q]-x,dz=t.z[q]-z,d=dx*dx+dz*dz,y=t.t[q],l=y===3?(d<R0*.8?0:d<R1*.5?1:9):d<R0?0:d<R1?1:2;if(l>8)continue;const b=this.tl[l*4+y],n=c[l*4+y];if(n>=b.cap)continue;const P=b.p.array,M=b.q.array;P[n*4]=t.x[q];P[n*4+1]=t.y[q];P[n*4+2]=t.z[q];P[n*4+3]=t.s[q];M[n*3]=t.r[q];M[n*3+1]=t.t[q];M[n*3+2]=t.c[q];c[l*4+y]++;bits|=1<<l*4+y;if(t.y[q]<y0)y0=t.y[q];if(t.y[q]>y1)y1=t.y[q];if(t.s[q]>sm)sm=t.s[q]}
      if(bits){const o=C.tile(C.nt++),i=k%T.tn,j=(k-i)/T.tn,m=4.5*sm+1;o.x0=i*T.TC-HALF-m;o.x1=(i+1)*T.TC-HALF+m;o.z0=j*T.TC-HALF-m;o.z1=(j+1)*T.TC-HALF+m;o.y0=y0-1-1.5*sm;o.y1=y1+11.5*sm+1;o.w=w;o.b=bits}}}
    this.tb.forEach((B,i)=>{B.start[32]=i<12?c[i]:nr;B.ver++});
    this.full=true;for(const a of[RK.p,RK.q]){a.clearUpdateRanges();a.addUpdateRange(0,nr*a.stride);if(nr)a.needsUpdate=true}
    this.tl.forEach((b,i)=>{for(const a of[b.p,b.q]){a.clearUpdateRanges();a.addUpdateRange(0,c[i]*a.stride);if(c[i])a.needsUpdate=true}})}
  statics(){
    const sl=this.slices={pole:[],fence:[],post:[],prop:[]};this.lifted=new Map;const g=new Geo,CH=384,ch=new Map,at=(x,z)=>{const k=Math.floor(x/CH)+'_'+Math.floor(z/CH);let q=ch.get(k);if(!q)ch.set(k,q=Object.assign(new Geo,{cx:(Math.floor(x/CH)+.5)*CH,cz:(Math.floor(z/CH)+.5)*CH}));q.x=null;return q},WALL=[[.90,.85,.74],[.83,.72,.58],[.78,.42,.30],[.70,.74,.72],[.88,.76,.48],[.62,.30,.24]],ROOF=[[.62,.30,.22],[.40,.36,.36],[.52,.34,.26],[.34,.40,.42]],ST=[.55,.53,.50],WD=[.42,.30,.20],GL=[.26,.36,.42],TR=[.94,.92,.86];
    const gable=(w,d,y,rh,col,wall,ov=.35)=>{const W1=w+ov,D1=d+ov;g.quad([-W1,y-.15,D1],[W1,y-.15,D1],[W1,y+rh,0],[-W1,y+rh,0],col);g.quad([W1,y-.15,-D1],[-W1,y-.15,-D1],[-W1,y+rh,0],[W1,y+rh,0],col.map(v=>v*.93));g.quad([-W1,y-.15,D1],[-W1,y+rh,0],[W1,y+rh,0],[W1,y-.15,D1],col.map(v=>v*.5));g.quad([W1,y-.15,-D1],[W1,y+rh,0],[-W1,y+rh,0],[-W1,y-.15,-D1],col.map(v=>v*.5));for(const s of[1,-1]){const a=[s*w,y,d*s],b=[s*w,y,-d*s],c=[s*w,y+rh*.92,0];g.tri(a,b,c,wall)}};
    g.x=null;const wood=[.47,.36,.26];
    for(const p of W.poles){const g=at(p.x,p.z),a0=g.p.length;if(p.tall||p.lamp){p.tall?this.mast(g,p):lampArt(g,p);sl.pole.push([a0,g.p.length,g]);continue}g.cyl([p.x,p.y-.5,p.z],[p.x,p.y+7,p.z],.13,.09,5,wood,false);const c=Math.cos(p.yaw),s=Math.sin(p.yaw);g.cyl([p.x-c*.9,p.y+6.5,p.z+s*.9],[p.x+c*.9,p.y+6.5,p.z-s*.9],.06,.06,4,wood,false);sl.pole.push([a0,g.p.length,g])}
    for(const f of W.fences){const g=at(f.x,f.z),a0=g.p.length;g.cyl([f.x,f.y-.3,f.z],[f.x,f.y+1.15,f.z],.07,.06,4,wood);for(const h of[.45,.9])g.cyl([f.x,f.y+h,f.z],[f.nx,f.ny+h,f.nz],.045,.045,4,wood.map(v=>v*1.12),false);sl.fence.push([a0,g.p.length,g])}
    for(const p of W.posts){const g=at(p.x,p.z),a0=g.p.length;g.box(p.x,p.y+.35,p.z,.055,.5,.055,[.93,.92,.88]);g.box(p.x,p.y+.72,p.z,.06,.07,.06,[.86,.20,.14]);sl.post.push([a0,g.p.length,g])}
    for(const f of W.rails){if(f.t){const g=at(f.x,f.z),c=[.52,.42,.31];for(const h of[.40,.72])g.cyl([f.x,f.y+h,f.z],[f.nx,f.ny+h,f.nz],.095,.095,5,h>.5?c:c.map(v=>v*.88),false);g.cyl([f.x,f.y-.5,f.z],[f.x,f.y+.90,f.z],.12,.11,6,c.map(v=>v*.82));continue}const g=at(f.x,f.z),l=Math.hypot(f.nx-f.x,f.nz-f.z),c=(f.nz-f.z)/l,s=-(f.nx-f.x)/l,q=[.78,.80,.80],q2=[.60,.62,.63];for(const[a,b,k]of[[.42,.56,q2],[.56,.70,q],[.70,.80,q2]]){const o=k===q?.05:0;for(const d of[1,-1]){const A=[f.x+c*o*d,f.y+a,f.z+s*o*d],B=[f.nx+c*o*d,f.ny+a,f.nz+s*o*d],C=[f.nx+c*o*d,f.ny+b,f.nz+s*o*d],E=[f.x+c*o*d,f.y+b,f.z+s*o*d];d>0?g.quad(A,B,C,E,k):g.quad(B,A,E,C,k)}}g.box(f.x,f.y+.3,f.z,.05,.55,.05,[.5,.5,.5]);g.box((f.x+f.nx)/2,(f.y+f.ny)/2+.3,(f.z+f.nz)/2,.05,.55,.05,[.5,.5,.5])}
    this.pass(at);
    this.speedway(g,sl,at);
    this.stM=mat(`attribute vec3 color;varying vec3 vP,vC,vN;void main(){vP=position;vC=color;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      `uniform sampler2D uDet;varying vec3 vP,vC,vN;void main(){if(uNight>.5&&distance(vC,vec3(.26,.36,.42))<.03){gl_FragColor=vec4(fog(vec3(.98,.74,.38),vP),1.);return;}vec3 n=normalize(vN);float d=texture(uDet,vec2(vP.x+vP.z,vP.y*1.3)/4.).a;vec3 c=vC*(.9+.2*floor(d*4.+.5)*.25);gl_FragColor=vec4(fog(cel(c,n,shadowAt(vP,n)),vP),1.);}`);
    // one mesh per stretch of country, so only what is near gets drawn
    this.chunks=[];const mesh=new Map;for(const q of[g,...ch.values()]){if(!q.p.length)continue;const b=letGoOf(pack(q.build()),'normal');b.computeBoundingSphere();const me=new THREE.Mesh(b,this.stM);this.scene.add(me);this.caster(me);mesh.set(q,me);q.p=q.c=null;const c=b.boundingSphere;this.chunks.push({me,x:c.center.x,z:c.center.z,r:c.radius})}
    for(const k in sl)for(const e of sl[k])e[2]=mesh.get(e[2]);this.signs();buildTowns(this,mat,Geo)}
  // stonework, arrow boards and mirrors for the mountain roads
  pass(cell){let g;const R=rng(515);for(const w of W.walls){g=cell(w.x,w.z);const dx=w.nx-w.x,dz=w.nz-w.z,l=Math.hypot(dx,dz),n=Math.max(1,Math.round(l/1.5)),P=(t,y,o)=>[lerp(w.x,w.nx,t)+w.ox*o,lerp(w.y,w.ny,t)+y,lerp(w.z,w.nz,t)+w.oz*o];for(let i=0;i<n;i++){const a=i/n,b=(i+1)/n,ha=lerp(w.t,w.nt,a),hb=lerp(w.t,w.nt,b),m=Math.max(2,Math.round(Math.max(ha,hb)/.55));for(let k=0;k<m;k++){const c=.80+R()*.28,co=[.56*c,.55*c,.52*c],q=k%2?.5/n:0,A=clamp(a+q-(k%2?0:0),0,1),B=clamp(b+q,0,1),y0=-.4+(k?.4+ha*k/m-0:0),y1=ha*(k+1)/m,z0=-.4+(k?.4+hb*k/m:0),z1=hb*(k+1)/m;g.quad(P(B,z0,k*.03),P(A,y0,k*.03),P(A,y1,k*.03+.02),P(B,z1,k*.03+.02),co);g.quad(P(A,y0,k*.03),P(B,z0,k*.03),P(B,z1,k*.03+.02),P(A,y1,k*.03+.02),co)}g.quad(P(a,ha,-.04),P(b,hb,-.04),P(b,hb,.55),P(a,ha,.55),[.70,.69,.65]);g.quad(P(b,hb,-.04),P(a,ha,-.04),P(a,ha,.55),P(b,hb,.55),[.70,.69,.65]);g.quad(P(b,hb-.14,-.05),P(a,ha-.14,-.05),P(a,ha,-.05),P(b,hb,-.05),[.66,.65,.61]);g.quad(P(a,ha-.14,-.05),P(b,hb-.14,-.05),P(b,hb,-.05),P(a,ha,-.05),[.66,.65,.61])}}
    const at=o=>{g=cell(o.x,o.z);const c=Math.cos(o.yaw),s=Math.sin(o.yaw);g.x=p=>[o.x+c*p[0]+s*p[2],o.y+p[1],o.z-s*p[0]+c*p[2]]};for(const o of W.chev){at(o);g.box(0,.55,-.05,.04,.95,.04,[.62,.64,.64]);g.box(0,1.45,0,.46,.42,.025,[.93,.92,.88]);const q=o.d,z=.03,h=.34,V=(x,y)=>[x*q,1.45+y,z],T=(a,b,c,d)=>q>0?g.quad(a,b,c,d,[.80,.16,.12]):g.quad(b,a,d,c,[.80,.16,.12]);T(V(-.30,-h),V(-.02,-h),V(.32,0),V(.04,0));T(V(.04,0),V(.32,0),V(-.02,h),V(-.30,h))}
    for(const o of W.mirrors){at(o);g.cyl([0,-.4,0],[0,2.6,0],.05,.05,6,[.90,.48,.16],false);g.cyl([0,2.75,.02],[0,2.75,.10],.50,.50,16,[.90,.48,.16]);g.cyl([0,2.75,.10],[0,2.75,.13],.42,.36,16,[.72,.82,.88]);g.box(0,3.2,.12,.36,.03,.14,[.90,.48,.16])}for(const q of W.mirrors)cell(q.x,q.z)}
  mast(g,p){const R1=[.42,.27,.19],R2=[.50,.33,.22],L=13.5,x=p.x+p.lean*L,top=[x,p.y+L,p.z+p.lean*5];g.cyl([p.x,p.y-.5,p.z],top,.24,.13,7,R1,false);const c=Math.cos(p.yaw),s=-Math.sin(p.yaw);for(const h of[0,-1.1]){const y=top[1]+h;g.cyl([x-c*1.7,y,top[2]-s*1.7],[x+c*1.7,y,top[2]+s*1.7],.06,.06,5,R2,false);for(let i=-2;i<3;i++)if((i*7+h*10+p.x*3|0)%3)g.box(x+c*i*.75,y+.02,top[2]+s*i*.75,.24,.24,.16,(i+(h?1:0))%2?[.62,.62,.58]:[.30,.24,.20])}}
  speedway(g,sl,cell){const sg=g,t=W.track,R=rng(909),h0=t.h,X=(o,yw=0)=>{const c=Math.cos(t.yaw+yw),s=Math.sin(t.yaw+yw),[x,z]=t.to(o[0],o[1]);g.x=p=>[x+c*p[0]+s*p[2],h0+p[1],z-s*p[0]+c*p[2]]},rust=()=>{const k=R();return[.56+k*.18,.35+k*.12,.24+k*.07]},CON=[.62,.60,.56],WD=()=>{const k=R();return[.60+k*.14,.53+k*.12,.43+k*.1]};
    // grandstands: open frames, planks missing, one still holding up its roof. The seats face the track.
    for(const b of t.stands){X([b.u,b.v]);const D=.84,H=.42;for(let r=0;r<b.rows;r++){const y=.5+r*H,z=r*D;for(let q=-b.w;q<b.w-.1;q+=2.8){if(R()<.13)continue;const sag=R()<.12?-.12:0,c=R()<.55?WD():rust();g.box(q+1.4,y+sag,z,1.36,.03,.17,c);if(R()<.72)g.box(q+1.4,y-.24,z+.42,1.36,.025,.2,R()<.5?WD():rust())}}
      for(let q=-b.w;q<=b.w+.1;q+=2.8){const c=rust(),z1=(b.rows-1)*D+.3,y1=.5+(b.rows-1)*H;g.cyl([q,0,-.3],[q,y1,z1],.055,.055,4,c,false);g.cyl([q,-.3,z1],[q,y1+1.15,z1],.06,.06,5,rust(),false);for(let k=1;k<b.rows;k+=2)g.cyl([q,-.2,k*D],[q,.45+k*H,k*D],.04,.04,4,c,false);if(q<b.w-.2&&R()<.8)g.cyl([q,.2,z1],[q+2.8,y1-.2,z1],.025,.025,3,rust(),false)}
      {const z1=(b.rows-1)*D+.3,y1=.5+(b.rows-1)*H;for(const k of[.55,1.1])for(let q=-b.w;q<b.w-.1;q+=2.8)if(R()<.82)g.cyl([q,y1+k,z1],[q+2.8,y1+k-(R()<.12?.35:0),z1],.028,.028,4,rust(),false);
       if(b.roof){const yr=y1+3.4;for(let q=-b.w;q<=b.w+.1;q+=5.6){g.cyl([q,y1,z1],[q,yr+.5,z1],.08,.07,5,rust(),false);g.cyl([q,2.2,2.2],[q,yr+.05,1.2],.07,.06,5,rust(),false)}for(let q=-b.w-.6;q<b.w+.5;q+=1.4){if(R()<.16)continue;const c=rust(),d=R()<.12?-.7:0,lit=c.map(v=>v*1.18);g.quad([q,yr+.5,z1+.7],[q+1.36,yr+.5,z1+.7],[q+1.36,yr-.1+d,-.8],[q,yr-.1+d,-.8],lit);g.quad([q,yr-.13+d,-.8],[q+1.36,yr-.13+d,-.8],[q+1.36,yr+.47,z1+.7],[q,yr+.47,z1+.7],c.map(v=>v*.55))}}}}
    // race control, ticket booth, trackside wall
    X([t.tower.u,t.tower.v]);for(const a of[-1.5,1.5])for(const b of[-1.5,1.5])g.cyl([a,-.3,b],[a*.95,4.2,b*.95],.09,.08,5,rust(),false);g.box(0,4.3,0,1.9,.1,1.9,WD());const P1=[.70,.66,.54];g.box(0,4.9,0,1.75,.55,1.75,P1);g.box(0,6.6,0,1.75,.2,1.75,P1);for(const a of[-1.65,0,1.65])for(const b of[-1.65,1.65])g.box(a,5.95,b,.09,.5,.09,P1);g.box(0,5.9,1.68,1.75,.5,.05,P1.map(v=>v*.9));g.quad([-2.2,6.8,2.2],[2.2,6.8,2.2],[2.2,7.3,-2.3],[-2.2,7.3,-2.3],rust());g.quad([-2.2,6.76,-2.3],[2.2,7.26,-2.3],[2.2,6.76,2.2],[-2.2,6.76,2.2],[.2,.14,.1]);for(let i=0;i<9;i++)g.box(-2.3,.45*i+.2,2.1-i*.42,.4,.03,.16,rust());
    X([t.booth.u,t.booth.v]);g.box(0,1.25,0,1.3,1.25,1.3,[.66,.58,.44]);g.box(0,1.6,1.31,.8,.4,.03,[.14,.13,.12]);g.box(1.31,1.6,0,.03,.4,.7,[.14,.13,.12]);g.box(.1,2.62,0,1.75,.08,1.75,rust());g.box(0,.98,1.5,.95,.03,.2,WD());
    for(const[u,v]of t.wall){X([u+3.1,v],(R()-.5)*.05);const c=CON.map(q=>q*(.86+R()*.2));g.box(0,.42,0,3.1,.44,.2,c,1);g.box(0,.86,0,3.1,.05,.12,c.map(q=>q*.9));if(R()<.5)g.box((R()-.5)*3,.5,-.205,.9,.18,.012,R()<.5?[.60,.26,.20]:[.74,.70,.60])}
    // junk that moves when you hit it
    for(const p of W.props){const g=t.out(p.x,p.z)<60?sg:cell(p.x,p.z),a0=g.p.length,c=Math.cos(p.yaw),s=Math.sin(p.yaw);g.x=q=>[p.x+c*q[0]+s*q[2],p.y+q[1],p.z-s*q[0]+c*q[2]];
      if(p.kind==='drum'){const k=p.c<.3?[.24,.36,.44]:p.c<.5?[.62,.52,.22]:rust();if(p.tip){g.cyl([-.45,.3,0],[.45,.3,0],.3,.3,10,k);for(const x of[-.15,.15])g.cyl([x-.02,.3,0],[x+.02,.3,0],.315,.315,10,rust(),false)}else{g.cyl([0,0,0],[0,.9,0],.3,.3,10,k);for(const y of[.3,.6])g.cyl([0,y-.02,0],[0,y+.02,0],.315,.315,10,rust(),false)}}
      else if(p.kind==='tyre'||p.kind==='stack'){const n=p.kind==='tyre'?1:Math.max(1,Math.round(p.h/.25));for(let i=0;i<n;i++){const x=(i*37%7-3)*.02,y=i*.25;g.cyl([x,y,0],[x,y+.23,0],.37,.37,11,[.14,.14,.145],false);for(const f of[0,.23]){for(let q=0;q<11;q++){const a=q/11*6.2832,b=(q+1)/11*6.2832,P=(r,e)=>[x+Math.cos(e)*r,y+f,Math.sin(e)*r];g.quad(...(f?[P(.37,b),P(.37,a),P(.2,a),P(.2,b)]:[P(.37,a),P(.37,b),P(.2,b),P(.2,a)]),[.19,.19,.195])}}g.cyl([x,y+.02,0],[x,y+.21,0],.2,.2,8,[.07,.07,.07],false)}if(p.c<.35&&n>1)g.cyl([0,n*.25-.24,0],[0,n*.25-.01,0],.378,.378,11,p.c<.18?[.70,.68,.62]:[.58,.20,.16],false)}
      else if(p.kind==='crate'){for(let y=0;y<3;y++){g.box(0,.1+y*.2,.38,.4,.075,.02,WD());g.box(0,.1+y*.2,-.38,.4,.075,.02,WD());g.box(.38,.1+y*.2,0,.02,.075,.4,WD());g.box(-.38,.1+y*.2,0,.02,.075,.4,WD())}g.box(0,.04,0,.38,.02,.38,WD())}
      else if(p.kind==='bag'){const k=p.c<.5?[.13,.14,.15]:[.30,.36,.30];g.cyl([0,0,0],[.02,.22,0],.34,.3,7,k,false);g.cyl([.02,.22,0],[.05,.42,.02],.3,.06,7,k.map(v=>v*1.15),false);g.box(.05,.45,.02,.05,.05,.04,k)}
      else{const k=[.72,.34,.18];if(p.tip){g.cyl([0,.16,0],[.55,.05,0],.15,.03,7,k,false);g.box(-.02,.16,0,.02,.18,.18,k)}else{g.box(0,.02,0,.19,.02,.19,k);g.cyl([0,.04,0],[0,.58,0],.14,.03,7,k,false);g.cyl([0,.26,0],[0,.38,0],.098,.072,7,[.80,.78,.70],false)}}
      sl.prop.push([a0,g.p.length,g])}
    // flat litter: paper, cans, bottles, broken planks, oil and faded bay lines
    g.x=null;for(const[x,y,z,a,k,q]of t.litter){const c=Math.cos(a),s=Math.sin(a),P=(u,v,h)=>[x+c*u+s*v,y+h,z-s*u+c*v];if(k<.5){const w=.09+q*.13,l=.12+q*.15,h=.05,o=q*.07,cl=q<.4?[.86,.84,.76]:q<.6?[.70,.62,.48]:q<.8?[.72,.36,.28]:[.44,.54,.60];g.quad(P(-w,l,h+o),P(w,l,h),P(w,-l,h+o*.6),P(-w,-l,h),cl)}
      else if(k<.78)g.cyl(P(-.07,0,.07),P(.07,0,.07),.036,.036,6,q<.4?[.68,.70,.70]:q<.7?[.66,.24,.18]:[.28,.42,.24]);
      else if(k<.9)g.cyl(P(-.11,0,.075),P(.12,0,.075),.042,.018,6,q<.5?[.30,.42,.24]:[.46,.32,.16]);
      else{g.x=p=>{const w=P(p[0],p[2],p[1]);return w};g.box(0,.06,0,.5+q*.6,.022,.07,WD());g.x=null}}
    const L=(u0,v0,u1,v1,w)=>{const dx=u1-u0,dz=v1-v0,l=Math.hypot(dx,dz);for(let i=0;i<l;i+=.75){if(R()<.3)continue;const a=i/l,b=Math.min(1,(i+.7)/l),nx=-dz/l*w,nz=dx/l*w,P=(e,s)=>{const[x,z]=t.to(u0+dx*e+nx*s,v0+dz*e+nz*s);return[x,h0+.028,z]},k=.62+R()*.16;g.quad(P(a,1),P(b,1),P(b,-1),P(a,-1),[k,k,k*.94]);}};
    for(const v of[101,121,141])for(let u=-62;u<62;u+=2.75){L(u,v-2.6,u,v+2.6,.055)}
    // the hoarding on the back straight, its name still just readable
    const cv=document.createElement('canvas');cv.width=1024;cv.height=384;const c=cv.getContext('2d');c.fillStyle='#c9bfa3';c.fillRect(0,0,1024,384);c.fillStyle='#7d2f22';c.fillRect(0,250,1024,96);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#33271f';c.font='800 150px "Saira Condensed","Arial Narrow",sans-serif';c.fillText(t.name.split(' ')[0].toUpperCase(),512,130,940);c.fillStyle='#d8cfb4';c.font='800 88px "Saira Condensed","Arial Narrow",sans-serif';c.fillText('SPEEDWAY',512,302,900);for(let i=0;i<900;i++){c.fillStyle=R()<.6?`rgba(98,56,34,${R()*.5})`:`rgba(201,191,163,${R()*.7})`;const x=R()*1024,y=R()*384;c.fillRect(x,y,2+R()*26,2+R()*(R()<.2?90:14))}
    const tx=letGoTex(new THREE.CanvasTexture(cv),cv);tx.anisotropy=8;const gp=[],gu=[],Q=(u0,u1,y0,y1,v,face)=>{const P=(u,y)=>{const[x,z]=t.to(u,v);return[x,h0+y,z]},a=face>0?[[u0,y0,0,0],[u1,y0,1,0],[u1,y1,1,1],[u0,y1,0,1]]:[[u1,y0,0,0],[u0,y0,1,0],[u0,y1,1,1],[u1,y1,0,1]];for(const i of[0,1,2,0,2,3]){gp.push(...P(a[i][0],a[i][1]));gu.push(a[i][2],a[i][3])}};
    Q(t.board.u-9,t.board.u+9,2.2,8.4,t.board.v+.16,1);Q(t.gate[0]-6,t.gate[0]+6,5,8.2,t.gate[1]-.86,1);Q(t.gate[0]-6,t.gate[0]+6,5,8.2,t.gate[1]-1.14,-1);const bg=new THREE.BufferGeometry;bg.setAttribute('position',new THREE.Float32BufferAttribute(gp,3));bg.setAttribute('uv',new THREE.Float32BufferAttribute(gu,2));bg.computeVertexNormals();
    const bm=mat(`varying vec3 vP,vN;varying vec2 vU;void main(){vP=position;vN=normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,`uniform sampler2D map;varying vec3 vP,vN;varying vec2 vU;void main(){vec3 n=normalize(vN);gl_FragColor=vec4(fog(cel(texture(map,vU).rgb,n,shadowAt(vP,n)),vP),1.);}`,{uniforms:{map:{value:tx}},casts:false,side:THREE.DoubleSide});const bo=new THREE.Mesh(bg,bm);bo.frustumCulled=false;this.scene.add(bo);
    X([t.board.u,t.board.v]);g.box(0,5.3,0,9.1,3.2,.08,rust());for(let i=-8;i<=8;i+=4){g.cyl([i,-.4,-.15],[i,8.5,-.15],.13,.11,5,rust(),false);g.cyl([i,-.3,-3],[i,5.6,-.2],.07,.07,4,rust(),false)}
    X([t.gate[0],t.gate[1]-1]);for(const a of[-6.4,6.4])g.cyl([a,-.4,0],[a,8.4,0],.17,.15,6,rust(),false);g.box(0,6.6,0,6.1,1.65,.07,rust());g.cyl([-6.4,8.3,0],[6.4,8.3,0],.07,.07,5,rust(),false);
    g.x=null}
  signs(){const n=W.exits.length,cv=document.createElement('canvas');cv.width=2048;cv.height=256*Math.ceil(n/4);const c=cv.getContext('2d');W.exits.forEach((e,i)=>{const x=i%4*512,y=(i>>2)*256;c.fillStyle='#fbfbf7';c.fillRect(x,y,512,256);c.fillStyle='#1c5a45';c.fillRect(x+9,y+9,494,238);c.fillStyle='#fbfbf7';c.textAlign='left';c.textBaseline='middle';c.font='700 62px "Saira Condensed","Arial Narrow",sans-serif';c.fillText('Exit '+e.exit,x+34,y+66);c.font='800 100px "Saira Condensed","Arial Narrow",sans-serif';c.fillText(e.to,x+34,y+168,440);c.save();c.translate(x+440,y+66);c.rotate(.75);c.fillRect(-7,-24,14,58);c.beginPath();c.moveTo(0,-46);c.lineTo(26,-12);c.lineTo(-26,-12);c.fill();c.restore()});
    const t=letGoTex(new THREE.CanvasTexture(cv),cv);t.anisotropy=8;const p=[],u=[],rows=Math.ceil(n/4),ps=new Geo;for(const s of W.signs){const a=Math.cos(s.yaw),b=-Math.sin(s.yaw),i=s.n-1,u0=i%4*.25,u1=u0+.25,v1=1-(i>>2)/rows,v0=v1-1/rows,P=(x,y,o=0)=>[s.x+a*x+Math.sin(s.yaw)*o,s.y+y,s.z+b*x+Math.cos(s.yaw)*o],q=[[P(-1.7,1.7,.06),u0,v0],[P(1.7,1.7,.06),u1,v0],[P(1.7,3.4,.06),u1,v1],[P(-1.7,3.4,.06),u0,v1]];for(const k of[0,1,2,0,2,3]){p.push(...q[k][0]);u.push(q[k][1],q[k][2])}ps.quad(P(1.7,1.7),P(-1.7,1.7),P(-1.7,3.4),P(1.7,3.4),[.55,.57,.57]);for(const x of[1.15,-1.15])ps.cyl(P(x,-.5),P(x,3.3),.07,.07,5,[.6,.62,.62],false)}
    const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.computeVertexNormals();
    const m=mat(`varying vec3 vP,vN;varying vec2 vU;void main(){vP=position;vN=normal;vU=uv;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,`uniform sampler2D map;varying vec3 vP,vN;varying vec2 vU;void main(){vec3 n=normalize(vN);gl_FragColor=vec4(fog(cel(texture(map,vU).rgb*1.05,n,shadowAt(vP,n))*(1.+uNight*.8),vP),1.);}`,{uniforms:{map:{value:t}}});
    const me=new THREE.Mesh(g,m);me.frustumCulled=false;this.scene.add(me);
    const M2=mat(`attribute vec3 color;varying vec3 vP,vC,vN;void main(){vP=position;vC=color;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,`varying vec3 vP,vC,vN;void main(){vec3 n=normalize(vN);gl_FragColor=vec4(fog(cel(vC,n,shadowAt(vP,n)),vP),1.);}`,{side:THREE.DoubleSide}),b=new THREE.Mesh(pack(ps.build()),M2);b.frustumCulled=false;this.scene.add(b);this.caster(b)}
  water(){const g=new THREE.PlaneGeometry(SIZE*1.6,SIZE*1.6).rotateX(-Math.PI/2);
    const m=mat(`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
     `varying vec3 vP;void main(){vec2 p=vP.xz;float d=-hBase(p);if(abs(p.x)>HALF_||abs(p.y)>HALF_||d<-.6)discard;vec3 v=normalize(vP-uEye);
 float a=texture(uDet,p/19.+uTime*vec2(.008,.005)).a,b=texture(uDet,p.yx/11.-uTime*vec2(.006,.011)).a;vec3 n=normalize(vec3(a-.5,3.4,b-.5));float w=a+b;
 vec3 deep=vec3(.10,.30,.36),sh=vec3(.30,.55,.50);vec3 c=mix(sh,deep,smoothstep(.1,2.2,floor(d*2.5+w)*.4));float fr=pow(1.-max(dot(-v,n),0.),4.);c=mix(c,mix(uHor,uTop,.35),clamp(fr*.8,0.,.75));
 c*=.55+uSunC*.42;float sp=max(dot(reflect(v,n),uSun),0.);c+=uSunC*step(.988,sp)*.5;c+=vec3(.05)*step(1.16,w);
 float fo=smoothstep(.34,.3,d+sin(uTime*.9+w*5.)*.06)+step(abs(d-.5-.12*sin(uTime*.7+w*4.)),.035)*.6;c=mix(c,vec3(.93,.96,.94),clamp(fo,0.,1.)*.75);
 float al=smoothstep(-.02,.06,d)*mix(.62,.95,smoothstep(0.,1.6,d));gl_FragColor=vec4(fog(c,vP),al);}`,{ground:true,casts:false,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
    const me=new THREE.Mesh(g,m);me.renderOrder=40;this.scene.add(me)}
  rain(){const g=new THREE.InstancedBufferGeometry,n=2600,o=new Float32Array(n*3).map(Math.random);g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('ofs',new THREE.InstancedBufferAttribute(o,3));g.instanceCount=n;
    const m=mat(`attribute vec3 ofs;varying vec3 vP;void main(){vec3 B=vec3(26.,15.,26.),d=vec3(.10,-1.,.05),p=ofs*B+d*vec3(uTime*17.);p=mod(p-uEye,B)-B*.5+uEye;vec3 s=normalize(cross(d,p-uEye));p+=s*position.x*.0055-d*position.y*(.3+.25*ofs.x);vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
     `varying vec3 vP;void main(){float d=length(vP-uEye);gl_FragColor=vec4(fog(uAmb*1.25+uSunC*.2,vP),.34*smoothstep(.7,2.5,d)*(1.-smoothstep(9.,13.,d)));}`,{casts:false,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
    this.rainM=new THREE.Mesh(g,m);this.rainM.frustumCulled=false;this.rainM.renderOrder=70;this.rainM.visible=false;this.scene.add(this.rainM)}
  // each fence panel, pole and post owns a slice of the static mesh, so it can be lifted out when it breaks
  lift(kind,k,back){const key=kind+k,sl=this.slices[kind][k];if(!sl){/* not built just now: remembered for when it is */if(back)this.lifted.delete(key);else this.lifted.set(key,null);return null}
    const[a,b,me]=sl,P=me.geometry.attributes.position,C=me.geometry.attributes.color;let out=null;
    if(back){const s=this.lifted.get(key);if(!s){this.lifted.delete(key);return}P.array.set(s,a);this.lifted.delete(key)}else{if(this.lifted.has(key))return;const s=P.array.slice(a,b);this.lifted.set(key,s);out={p:s,c:unpack(C,a,b)};for(let i=a;i<b;i+=3){P.array[i]=s[0];P.array[i+1]=s[1];P.array[i+2]=s[2]}}
    P.addUpdateRange(a,b-a);P.needsUpdate=true;return out}
  sky(){const m=mat(`varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.);gl_Position=p.xyww;}`,
    `uniform sampler2D uDet;varying vec3 vD;void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uHor,uTop,smoothstep(0.,.55,pow(y,.75)));c=mix(uFogC,c,smoothstep(-.02,.16,d.y));float s=dot(d,uSun);c+=uSunC*(pow(max(s,0.),10.)*.16);c=mix(c,vec3(1.,.97,.88),smoothstep(.9993,.9995,s)*(1.-uWet));if(uNight>.5&&d.y>0.){vec2 sg=d.xz/(d.y+.35)*150.;float st=h12(floor(sg));vec2 sf=fract(sg)-.5;c+=step(.988,st)*smoothstep(.22,.08,length(sf))*smoothstep(.02,.25,d.y)*(.5+st*30.-29.6);}
 vec2 q=d.xz/(y+.16);float a=texture(uDet,q*.055+uTime*.0004).a*.62+texture(uDet,q*.17+.3).a*.38;float k=smoothstep(.53-.3*uWet,.545-.26*uWet,a),k2=smoothstep(.585,.6,a+dot(uSun.xz,vec2(.02)));vec3 cl=mix(mix(uTop,vec3(1.),.62),vec3(1.)*(.72+uSunC*.3),1.-k2*.55);cl*=mix(1.,.13,uNight)*(1.-.34*uWet);c=mix(c,cl,k*smoothstep(.04,.2,y)*.92);gl_FragColor=vec4(c,0.);}`,{casts:false,side:THREE.BackSide,depthWrite:false});
    const me=new THREE.Mesh(new THREE.IcosahedronGeometry(1,3),m);me.frustumCulled=false;me.renderOrder=30;this.scene.add(me)}
  post(){const s=this.shS=[1024,2048,2048][this.q];const mk=(w,h,o)=>{const r=new THREE.WebGLRenderTarget(w,h,{generateMipmaps:false,minFilter:THREE.LinearFilter,...o});r.depthTexture=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);return r};
    this.shRT=mk(s,s,{format:THREE.RedFormat});this.shRT.depthTexture.minFilter=this.shRT.depthTexture.magFilter=THREE.NearestFilter;U.uSh.value=this.shRT.depthTexture;this.shC=new THREE.OrthographicCamera(-60,60,60,-60,1,420);this.shC.layers.set(1);
    this.rt=mk(8,8,{samples:this.q?4:0});this.pc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);const g=new THREE.BufferGeometry;g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    this.pm=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{tC:{value:this.rt.texture},tD:{value:this.rt.depthTexture},px:{value:new V2},uFade:{value:1},uRw:{value:0},uW:{value:1},uNr:{value:.15}},vertexShader:'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:`precision highp float;varying vec2 u;uniform sampler2D tC;uniform highp sampler2D tD;uniform vec2 px;uniform float uFade,uRw,uW,uNr;
float iz(vec2 o){return 1.-texture2D(tD,u+o*px*uW).r;}
void main(){vec4 c=texture2D(tC,u);float z=iz(vec2(0.)),l=iz(vec2(-1.,0.)),r=iz(vec2(1.,0.)),t=iz(vec2(0.,1.)),b=iz(vec2(0.,-1.));
 float mx=max(z,max(max(l,r),max(t,b)));float e=max(abs(l+r-2.*z),abs(t+b-2.*z))/mx;float a=max(c.a,max(max(texture2D(tC,u+vec2(px.x,0.)*uW).a,texture2D(tC,u-vec2(px.x,0.)*uW).a),max(texture2D(tC,u+vec2(0.,px.y)*uW).a,texture2D(tC,u-vec2(0.,px.y)*uW).a)));
 float dist=uNr/max(mx,1e-7);float k=smoothstep(.035,.11,e)*a*(1.-smoothstep(90.,420.,dist));vec3 col=mix(c.rgb,c.rgb*vec3(.20,.17,.22),k*.88);
 col=mix(vec3(dot(col,vec3(.3,.6,.1))),col,1.08);col=(col-.5)*1.05+.5;vec2 q=u-.5;col*=1.-dot(q,q)*.38;
 if(uRw>0.){float ln=step(.5,fract(u.y*90.+uRw*3.));col=mix(col,vec3(dot(col,vec3(.33)))*vec3(.9,1.,1.05),.55)*(1.-ln*.06);}
 gl_FragColor=vec4(col*uFade,1.);}`});
    const me=new THREE.Mesh(g,this.pm);me.frustumCulled=false;this.ps=new THREE.Scene;this.ps.add(me);this.cin={on:0,fd:10,k:0,t:0}}
  // ---- scenes only. The picture goes through a lens: sharp at fd metres, softer in front of it and behind, with a glow round what is bright,
  // and then it is graded. In normal driving none of this runs
  film(on,o){const c=this.cin;c.on=on;if(o)Object.assign(c,o)}
  lab(){const w=this.cw,h=this.ch;if(!w||!h)return false;let L=this.lb;if(!L||L.w!==w||L.h!==h){if(L)for(const t of L.T)t.dispose();const t=(d)=>new THREE.WebGLRenderTarget(Math.max(2,Math.round(w/d)),Math.max(2,Math.round(h/d)),{generateMipmaps:false,minFilter:THREE.LinearFilter,depthBuffer:false}),T=[t(1),t(2),t(6),t(6)];
      const vs='varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',g=this.ps.children[0].geometry,mk=(fs,un)=>{const m=new THREE.Mesh(g,new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:un,vertexShader:vs,fragmentShader:'precision highp float;varying vec2 u;'+fs})),s=new THREE.Scene;m.frustumCulled=false;s.add(m);return{s,u:un}};
      const D={tD:{value:this.rt.depthTexture},uNr:{value:.15},uFd:{value:10},uK:{value:0},uS:{value:1}},Z='uniform highp sampler2D tD;uniform float uNr,uFd,uK,uS;float Z(vec2 p){return uNr/max(1.-texture2D(tD,p).r,1e-7);}float C(float z){return min(uK*abs(z-uFd)/z,15.)*uS;}';
      const P=L?L.P:{
        // a gather in a spiral. A sample counts where its own blur reaches this far, and what is behind may not spill over what is sharp in front of it
        dof:mk(Z+`uniform sampler2D tA;uniform vec2 px;void main(){float z=Z(u),c0=C(z);vec3 s=texture2D(tA,u).rgb;float n=1.,nr=0.,m=0.,a=6.2831*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),r=1.3;float R=15.*uS;
 for(int i=0;i<44;i++){if(r>R)break;a+=2.39996;vec2 p=u+vec2(cos(a),sin(a))*px*r;float q=Z(p),k=C(q);vec3 t=texture2D(tA,p).rgb;if(q>z*1.02)k=min(k,c0*1.6);float w=smoothstep(r-1.2*uS,r+.8*uS,k);float l=dot(t,vec3(.3,.6,.1));float b=w*(1.+3.5*smoothstep(.80,1.,l));s+=mix(s/n,t,1.)*b;n+=b;m+=1.;if(q<z*.96)nr+=w;r+=2.55*uS/ max(r/(5.*uS),.55);}
 gl_FragColor=vec4(s/n,max(smoothstep(.55*uS,1.9*uS,c0),min(1.,nr/m*3.2)));}`,{...D,tA:{value:null},px:{value:new V2}}),
        lit:mk(`uniform sampler2D tA;uniform vec2 px;uniform float uT;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec3 t=texture2D(tA,u+(vec2(float(i),float(j))-1.5)*px*1.5).rgb;float l=max(t.r,max(t.g,t.b));s+=t*smoothstep(uT,1.,l);}gl_FragColor=vec4(s/16.,1.);}`,{tA:{value:null},px:{value:new V2},uT:{value:.9}}),
        blur:mk(`uniform sampler2D tA;uniform vec2 d;void main(){vec3 s=texture2D(tA,u).rgb*.16;float w=.16;for(int i=1;i<10;i++){float k=exp(-float(i*i)/34.)*.16;s+=(texture2D(tA,u+d*float(i)).rgb+texture2D(tA,u-d*float(i)).rgb)*k;w+=2.*k;}gl_FragColor=vec4(s/w,1.);}`,{tA:{value:null},d:{value:new V2}}),
        out:mk(`uniform sampler2D tA,tB,tG;uniform float uT,uNi,uDu,uD,uG,uF;uniform vec2 px;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 void main(){vec3 c=texture2D(tA,u).rgb;if(uD>.5){vec4 b=texture2D(tB,u)*.28;for(int i=0;i<8;i++){float a=float(i)*.7854+.39;b+=texture2D(tB,u+vec2(cos(a),sin(a))*px*2.6)*.09;}c=mix(c,b.rgb,smoothstep(.0,.9,b.a));}vec3 g=texture2D(tG,u).rgb;c+=(1.-c)*g*uG;
 // the grade: a soft shoulder, cool in the dark parts and warm in the bright ones, and less of everything towards the corners
 float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,.93);c=mix(c,c*c*(3.-2.*c),.20);c=pow(c,vec3(.93-.13*uNi));l=dot(c,vec3(.3,.6,.1));vec3 lo=mix(vec3(-.010,.008,.022),vec3(-.012,.002,.034),uNi),hi=mix(vec3(.022,.008,-.022),vec3(.050,.010,-.040),uDu);c+=uF*(lo*(1.-smoothstep(0.,.55,l))+hi*smoothstep(.35,1.,l));
 vec2 q=(u-.5)*vec2(1.,.92);c*=1.-smoothstep(.12,.70,dot(q,q)*1.5)*.36;float n=h(gl_FragCoord.xy+floor(uT*24.)*vec2(37.,17.))-.5;c+=n*.030*uF*(1.-.55*l);gl_FragColor=vec4(c,1.);}`,{tA:{value:null},tB:{value:null},tG:{value:null},px:{value:new V2},uT:{value:0},uNi:{value:0},uDu:{value:0},uD:{value:1},uG:{value:.5},uF:{value:1}})};L=this.lb={w,h,T,P}}
    const[A,B,E,F]=L.T,{dof,lit,blur,out}=L.P,c=this.cin,r=this.r,go=(p,t)=>{r.setRenderTarget(t);r.render(p.s,this.pc)};r.setRenderTarget(A);r.render(this.ps,this.pc);const d=this.q>0&&c.k>.5;
    if(d){Object.assign(dof.u.tA,{value:A.texture});dof.u.tD.value=this.rt.depthTexture;dof.u.uNr.value=this.pm.uniforms.uNr.value;dof.u.uFd.value=c.fd;dof.u.uK.value=c.k;dof.u.uS.value=h/1080;dof.u.px.value.set(1/w,1/h);go(dof,B)}
    lit.u.tA.value=A.texture;lit.u.px.value.set(1/w,1/h);lit.u.uT.value=U.uNight.value>.5?.80:.93;go(lit,E);blur.u.tA.value=E.texture;blur.u.d.value.set(1.25/E.width,0);go(blur,F);blur.u.tA.value=F.texture;blur.u.d.value.set(0,1.25/E.height);go(blur,E);
    const o=out.u;o.tA.value=A.texture;o.tB.value=B.texture;o.tG.value=E.texture;o.uT.value=c.t;o.uNi.value=U.uNight.value;o.uDu.value=this.time==='Dusk'?1:this.time==='Morning'?.5:0;o.uD.value=d?1:0;o.px.value.set(1/w,1/h);o.uG.value=U.uNight.value>.5?.95:this.time==='Dusk'?.6:.30;o.uF.value=this.pm.uniforms.uFade.value;go(out,null);return true}
  resize(w,h,dpr){{const n=this.q?4:0,s=[1024,2048,2048][this.q];if(this.rt.samples!==n){this.rt.samples=n;this.rt.dispose()}if(this.shS!==s){this.shS=s;this.shRT.setSize(s,s)}}this.w=w;this.h=h;this.dpr=dpr;this.r.setPixelRatio(1);const k=dpr*this.scale,W1=Math.max(2,Math.round(w*k)),H1=Math.max(2,Math.round(h*k));this.r.setSize(W1,H1,false);this.rt.setSize(W1,H1);this.pm.uniforms.px.value.set(1/W1,1/H1);this.pm.uniforms.uW.value=Math.max(1,H1/1000);this.cw=W1;this.ch=H1;this.cam.aspect=w/h;this.cam.updateProjectionMatrix()}
  // how close to the eye the picture starts
  close(n){if(this.cam.near===n)return;this.cam.near=n;this.pm.uniforms.uNr.value=n;this.cam.updateProjectionMatrix()}
  render(fx,fz){
    const c=this.cam;this.r.info.reset();c.updateMatrixWorld();{const T=U.uTime.value;updateTowns(this,c.position.x,c.position.z,Math.min(.1,Math.max(0,T-(this.tw??T))));this.tw=T}{const far=[700,1100,1700][this.q]+Math.max(0,c.position.y-200);const k=[.55,.75,1][this.q],up=Math.max(0,c.position.y-200);for(const q of this.chunks)q.me.visible=Math.hypot(q.x-c.position.x,q.z-c.position.z)<(q.far?q.far*k+up:far)+q.r}U.uEye.value.copy(c.position);this.cull.look(c);const inG=this.gar?.look(c,this.garCar)||false;if(this.glow)this.glow.visible=U.uNight.value>.5&&W.city.out(c.position.x,c.position.z)<700;this.updateTerrain(lerp(fx,c.position.x,.35),lerp(fz,c.position.z,.35));this.updateTrees(c.position.x,c.position.z,c.position.y);this.syncTracks(U.uFoc.value.x,U.uFoc.value.y);
    if(this.idle)return; // the map covers everything: what follows would be drawn for nobody
    // sun shadow, snapped to texels
    const s=this.shC,R=U.uShR.value=inG?13.6:[38,55,68][this.q],Y=inG?W.city.marl.yaw:0,sun=inG?new V3(Math.cos(Y)*.34-Math.sin(Y)*-.30,1,-Math.sin(Y)*.34+Math.cos(Y)*.30).normalize():U.uSun.value,dir=c.getWorldDirection(new V3),gm=inG&&W.city.marl.to(0,-9.3),cx=gm?gm[0]:c.position.x+dir.x*R*.55,cz=gm?gm[1]:c.position.z+dir.z*R*.55,cy=deckAt(cx,cz,c.position.y)?.h??heightBase(cx,cz);s.left=s.bottom=-R;s.right=s.top=R;s.up.set(0,1,0);s.position.set(cx,cy,cz).addScaledVector(sun,200);s.lookAt(cx,cy,cz);s.layers.set(inG?4:1);s.updateMatrixWorld();s.updateProjectionMatrix();
    const tx=2*R/this.shS,o=new V3().applyMatrix4(s.matrixWorldInverse),dx=o.x%tx,dy=o.y%tx,rt=new V3().setFromMatrixColumn(s.matrixWorld,0),up=new V3().setFromMatrixColumn(s.matrixWorld,1);s.position.addScaledVector(rt,dx).addScaledVector(up,dy);s.updateMatrixWorld();U.uShM.value.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse);
    U.uSh.value=null;this.cull.look(s);this.cull.trees(this.tb,0x10ff);const list=this.casters;this.scene.updateMatrixWorld();for(const m of list){m._m=m.material;m.material=m.material.depth}this.r.setRenderTarget(this.shRT);this.r.clear();this.r.render(this.scene,s);for(const m of list)m.material=m._m;U.uSh.value=this.shRT.depthTexture;this.gar?.mirror(this.r,c);
    this.cull.look(c);this.cull.trees(this.tb,0x1fff);this.cull.grass(this.gp,this.gM.uniforms.uTile.value,c.position.x,c.position.z);this.r.setRenderTarget(this.rt);this.r.setClearColor(0,0);this.r.clear();this.r.render(this.scene,c);if(this.cin.on&&this.lab())return;this.r.setRenderTarget(null);this.r.render(this.ps,this.pc)}
}
