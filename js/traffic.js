// Highway traffic: civilian cars that lap the ring road in both directions. They follow, brake, overtake and return to the
// outside lane like ordinary drivers, and turn into loose bodies when somebody hits them.
import * as THREE from 'three';
import {W,heightBase,HW_RING} from './world.js';
import {mat,U} from './gfx.js';
import {NRM} from './cars.js';
import {Vehicle,carVsCar,DT,wx} from './physics.js';
import {CIV,CKEYS,civMesh,civFar,civWheel} from './civcars.js';
import {clamp,lerp,wrapPi} from './util.js';
const V3=THREE.Vector3,IN=1.55,OUT=4.40,LANE=[IN,OUT],NEAR=95,FAR=1500,CAP=16,R=Math.random;
const PAINT=[[.90,.90,.88,5],[.75,.77,.78,4],[.46,.48,.50,4],[.13,.14,.155,4],[.16,.24,.38,2.5],[.56,.12,.11,2],[.24,.44,.66,1.5],[.20,.31,.26,1],[.74,.68,.55,1],[.80,.42,.14,.5],[.62,.70,.70,1],[.86,.74,.30,.4]];
const pick=(L,w)=>{let t=0;for(const q of L)t+=w(q);let r=R()*t;for(const q of L)if((r-=w(q))<=0)return q;return L[0]};
// ---------------------------------------------------------------- look
const VSH=wheel=>`attribute vec3 color;attribute float kd;attribute vec4 iC,iL;${wheel?'':'attribute vec4 iD,iE;'}varying vec3 vP,vV,vN,vC,vI;varying float vK;varying vec4 vL;
vec3 push(vec3 p,vec4 d){if(d.w<=0.)return p;vec3 e=p-d.xyz;float r=.55+d.w*1.6,k=max(0.,1.-dot(e,e)/(r*r));k*=k;float a=p.x*21.+p.y*17.+p.z*13.;vec3 n=normalize(vec3(-d.x,.0,-d.z*.45)+vec3(sin(a)*.35,sin(a*1.7)*.2-.1,cos(a*1.3)*.3));return p+n*d.w*k;}
void main(){vec3 p=position;${wheel?'':'p=push(push(p,iD),iE);'}vec4 m=modelMatrix*instanceMatrix*vec4(p,1.);vP=m.xyz;vN=mat3(modelMatrix)*mat3(instanceMatrix)*normal;vC=color;vK=kd;vI=iC.rgb;vL=iL;vec4 v=viewMatrix*m;vV=v.xyz;gl_Position=projectionMatrix*v;}`;
const FSH=NRM+`varying vec3 vP,vV,vN,vC,vI;varying float vK;varying vec4 vL;void main(){vec3 n=sN(fN(vV),vN,0.);float sh=shadowAt(vP,n);vec3 c=vC,o;
 if(vK>2.5){float on=0.;vec3 e=c;if(vK<3.5){on=vL.x;e=vec3(1.,.97,.86);}else if(vK<4.5){on=max(vL.x*.45,vL.y);e=mix(vec3(.80,.08,.06),vec3(1.,.20,.14),vL.y);}else{on=vL.z*step(0.,sin(uTime*9.));e=vec3(1.,.62,.16);}
  o=mix(shine(cel(c,n,sh),n,vP,sh,.8),e,on);gl_FragColor=vec4(fog(o,vP),1.);return;}
 if(vK>1.5){vec3 v=normalize(uEye-vP),r=reflect(-v,n);o=c*(uAmb+uSunC*sh*.4);float st=smoothstep(0.,.02,sin((vP.x+vP.y*1.6+vP.z*.6)*3.2+uEye.x*.6)-.86);o=mix(o,mix(uHor,uTop,smoothstep(0.,.5,r.y)),.20+.45*pow(1.-max(dot(v,n),0.),2.))+st*.07*(1.-uNight);gl_FragColor=vec4(fog(o,vP),1.);return;}
 float p=step(.5,vK);c*=mix(vec3(1.),vI,p);o=shine(cel(c,n,sh),n,vP,sh,mix(.5,.95,p));gl_FragColor=vec4(fog(o,vP),1.);}`;
export const civMat=()=>mat(VSH(false),FSH,{side:THREE.DoubleSide});
const wheelMat=()=>mat(VSH(true),FSH,{side:THREE.DoubleSide});
const inst=(g,m,n,at)=>{const G=new THREE.InstancedBufferGeometry;for(const k in g.attributes)G.setAttribute(k,g.attributes[k]);const me=new THREE.InstancedMesh(G,m,n);me.frustumCulled=false;me.instanceMatrix.setUsage(THREE.DynamicDrawUsage);me.A={};for(const k of at){const a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);a.setUsage(THREE.DynamicDrawUsage);G.setAttribute(k,a);me.A[k]=a}G.instanceCount=n;me.count=0;return me};
// ---------------------------------------------------------------- the ring as one closed line
function ringPath(){const E=W.edges.map((e,i)=>({e,i})).filter(q=>(q.e.asph|0)===2&&!q.e.av);if(!E.length)return null;const used=new Set,pts=[];let c=E[0],n=c.e.b;pts.push(...c.e.pts.map(p=>[p[0],p[1]]));used.add(c.i);
  for(;;){c=E.find(q=>!used.has(q.i)&&(q.e.a===n||q.e.b===n));if(!c)break;used.add(c.i);const P=c.e.a===n?c.e.pts:c.e.pts.slice().reverse();for(let i=1;i<P.length;i++)pts.push([P[i][0],P[i][1]]);n=c.e.a===n?c.e.b:c.e.a}
  if(Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.5)pts.pop();else if(n!==E[0].e.a)return null;
  return loopPath(pts)}
// any closed line as something to drive along
export function loopPath(pts){pts=pts.map(p=>[p[0],p[1]]);if(Math.hypot(pts[0][0]-pts.at(-1)[0],pts[0][1]-pts.at(-1)[1])<.5)pts.pop();
  let m=pts.length;for(let q=0;q<4;q++){const o=pts.map(p=>p.slice());for(let i=0;i<m;i++)for(const k of[0,1])pts[i][k]=o[i][k]*.5+(o[(i+m-1)%m][k]+o[(i+1)%m][k])*.25}
  const s=[0];for(let i=1;i<=m;i++)s.push(s[i-1]+Math.hypot(pts[i%m][0]-pts[i-1][0],pts[i%m][1]-pts[i-1][1]));const L=s[m],N=Math.round(L/2.5),X=new Float32Array(N),Z=new Float32Array(N),Y=new Float32Array(N),K=new Float32Array(N),st=L/N;
  for(let i=0,j=0;i<N;i++){const t=i*st;while(s[j+1]<t)j++;const u=(t-s[j])/(s[j+1]-s[j]),a=pts[j],b=pts[(j+1)%m];X[i]=lerp(a[0],b[0],u);Z[i]=lerp(a[1],b[1],u)}
  for(let i=0;i<N;i++){const a=(i+N-1)%N,b=(i+1)%N;Y[i]=Math.atan2(X[b]-X[a],Z[b]-Z[a])}for(let i=0;i<N;i++)K[i]=wrapPi(Y[(i+4)%N]-Y[(i+N-4)%N])/(8*st);
  // which side has a guard rail to stop a sliding car
  const rl=new Uint8Array(N),rr=new Uint8Array(N),cellK=(x,z)=>Math.floor(x/12)+','+Math.floor(z/12),H=new Map;for(const r of W.rails)for(const[x,z]of[[r.x,r.z],[(r.x+r.nx)/2,(r.z+r.nz)/2]]){const k=cellK(x,z);(H.get(k)||H.set(k,[]).get(k)).push([x,z])}
  for(let i=0;i<N;i++)for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const[x,z]of H.get(cellK(X[i]+a*12,Z[i]+b*12))||[]){const dx=x-X[i],dz=z-Z[i];if(dx*dx+dz*dz<130){const l=dx*Math.cos(Y[i])-dz*Math.sin(Y[i]);if(l>4)rl[i]=1;if(l<-4)rr[i]=1}}
  return{N,L,st,X,Z,Y,K,rl,rr}}
// ---------------------------------------------------------------- one car
class Car{constructor(){this.pos=new V3;this.q=new THREE.Quaternion;this.v=new V3;this.w=new V3;this.events=[];this.dents=[[0,0,0,0],[0,0,0,0]]}
  dress(){const k=pick(CKEYS,k=>CIV[k].w),s=CIV[k],c=k==='carter'&&R()<.6?PAINT[0]:pick(PAINT,p=>p[3]);this.k=k;this.s=s;this.col=c;this.len=(s.zF-s.zR)/2;this.zc=(s.zF+s.zR)/2*.35;const l=this.len*2,w=s.W*2,h=s.roof*.7,m=s.mass;this.spec={mass:m,W:s.W,hcg:s.roof*.36,zF:s.zF,zR:s.zR,R:s.R};this.I={x:m*(l*l+h*h)/12,y:m*(l*l+w*w)/12*.95,z:m*(w*w+h*h)/12};this.hz=this.len-.04;this.hc=(s.zF+s.zR)/2-this.zc;
    this.v0=lerp(s.v[0],s.v[1],R());this.T=1.1+R()*.9;this.acc=1.1+R()*.9;this.wheel=R()*6;this.tilt=0;this.heal()}
  heal(){this.loose=this.dead=false;this.rest=0;this.hurt=0;this.di=0;for(const d of this.dents)d[3]=0;this.yo=0;this.a=0;this.vl=0;this.cool=R()*2;this.honk=0;this.wait=0;this.events.length=0}
  get speed(){return this.vv}
  get yaw(){return this.yw}
  obb(){return{x:this.pos.x+Math.sin(this.yw)*this.hc,z:this.pos.z+Math.cos(this.yw)*this.hc,yaw:this.yw,hx:this.spec.W,hz:this.hz}}}
Car.prototype.impulse=Vehicle.prototype.impulse;Car.prototype.kick=Vehicle.prototype.kick;Car.prototype.hit=function(p,nn,dv,type){if(dv<1.2)return;const q=this.q.clone().invert();this.events.push({type,p:p.clone(),lp:p.clone().sub(this.pos).applyQuaternion(q),ln:nn.clone().applyQuaternion(q),dv})};

const f=new V3,l=new V3,u=new V3,M=new THREE.Matrix4,M2=new THREE.Matrix4,M3=new THREE.Matrix4,q1=new THREE.Quaternion,p1=new V3,one=new V3(1,1,1),sc=new V3,ob=[];
const SPAN=7600;
export class Traffic{
  constructor(gfx,snd){this.gfx=gfx;this.snd=snd;this.path=this.ring=ringPath();this.town=false;this.cars=[];this.near=[];this.k=0;this.b=0;this.on=false;this.mv=0;this.rush=null}
  // rush hour, for the race through traffic: everything packed into a shorter stretch round the player, slower, and most of it going the
  // player's way. r: {dir} or nothing for an ordinary day
  crowd(r){if(!r&&!this.rush)return;this.set(false);this.rush=r||null}
  // town: a loop of ordinary streets instead of the highway, one lane each way and no hurry. Nothing: back to the highway
  streets(p){if(!p&&!this.town)return;const was=this.on;this.set(false);this.rush=null;this.path=p||this.ring;this.town=!!p;this.cars=[];if(was&&p)this.set(true)}
  get span(){return this.rush?1700:SPAN}
  // meshes are built the first time traffic is wanted
  make(){const g=this.gfx;this.full={};this.far={};const m=civMat();for(const k of CKEYS){const a=this.full[k]=inst(civMesh(CIV[k]),m,CAP,['iC','iL','iD','iE']),b=this.far[k]=inst(civFar(CIV[k]),m,80,['iC','iL','iD','iE']);g.scene.add(a,b);g.caster(a)}
    const wm=wheelMat();this.wh=[0,1].map(i=>{const w=inst(civWheel(i),wm,CAP*8*4,['iC','iL']);g.scene.add(w);g.caster(w);return w});
    // lamps that still show from across the valley after dark
    const G=new THREE.BufferGeometry;this.gp=new THREE.BufferAttribute(new Float32Array(400*3),3);this.gc=new THREE.BufferAttribute(new Float32Array(400*4),4);for(const a of[this.gp,this.gc])a.setUsage(THREE.DynamicDrawUsage);G.setAttribute('position',this.gp);G.setAttribute('gc',this.gc);
    const gm=mat(`attribute vec4 gc;varying vec4 vC;varying vec3 vP;void main(){vC=gc;vP=position;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(gc.a*projectionMatrix[1][1]*420./max(1.,-v.z),2.2,60.);}`,`varying vec4 vC;varying vec3 vP;void main(){float r=length(gl_PointCoord*2.-1.);float a=exp(-r*r*5.)*smoothstep(1.,.7,r)+step(r,.22)*.6;gl_FragColor=vec4(vC.rgb*exp(-distance(vP,uEye)*uFogD*.5),a);}`,{casts:false,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
    this.glow=new THREE.Points(G,gm);this.glow.frustumCulled=false;this.glow.renderOrder=58;g.scene.add(this.glow)}
  set(on){on=!!(on&&this.path);if(on===this.on)return;this.on=on;if(on){if(!this.full)this.make();this.fill()}else{this.near.length=0;this.show(false)}}
  show(on){if(!this.full)return;for(const k of CKEYS){this.full[k].visible=on;this.far[k].visible=on}for(const w of this.wh)w.visible=on;this.glow.visible=on}
  fill(){this.show(true);const U=this.rush,n=this.town?Math.round(this.path.L/[62,50,44][this.gfx.q]??50):U?[92,110,124][this.gfx.q]??96:[60,104,132][this.gfx.q]??90,P=this.path,s0=this.abeam(),W=Math.min(P.L,this.span),own=U?Math.round(n*.68):0;this.cars=[];for(let i=0;i<n;i++){const c=new Car;do c.dress();while(this.town&&c.s.zF-c.s.zR>5.2);c.dir=U?(i<own?U.dir:-U.dir):i%2?1:-1;if(U)this.slow(c);const h=U?(i<own?own:n-own):n>>1,j=U?(i<own?i:i-own):i>>1;{const s=s0+(((j+.15+R()*.7)/h)-.5)*W;c.d=(((c.dir>0?s:P.L-s)%P.L)+P.L)%P.L}this.start(c);this.cars.push(c)}this.think(1/20,[])}
  // the highway is far longer than the traffic: it keeps to a stretch round the player, and what falls off one end joins at the other
  // in the crowd nobody gets anywhere fast. The inside lane moves a little quicker than the outside one, so that every wall of cars opens up
  // again in a moment, and both lanes keep to their edges: a narrow car can just get through between them
  slow(c){c.big=c.s.zF-c.s.zR>5.2;c.T=.9+R()*.6;this.pace(c)}
  pace(c){c.v0=c.lane?18.5+R()*2:24.5+R()*2.5;c.bias=c.lane?.76+R()*.16:-.48-R()*.14}
  // (a scene can fill a stretch of its own: anchor)
  abeam(){const e=this.anchor||this.eye||this.gfx.cam.position,P=this.path;let b=1e12,k=0;for(let i=0;i<P.N;i+=6){const d=(P.X[i]-e.x)**2+(P.Z[i]-e.z)**2;if(d<b){b=d;k=i}}return k*P.st}
  shift(){const P=this.path,L=P.L,s0=this.abeam(),SPAN=this.span;if(L<=SPAN)return;for(const c of this.cars){if(c.loose||c.dead)continue;const s=c.dir>0?c.d:L-c.d;let q=((s-s0)%L+L)%L;if(q>L/2)q-=L;if(Math.abs(q)<=SPAN/2+40)continue;q=((q+SPAN/2)%SPAN+SPAN)%SPAN-SPAN/2;const n=s0+q,d=(((c.dir>0?n:L-n)%L)+L)%L;if(this.cars.some(o=>o!==c&&o.dir===c.dir&&Math.abs(o.d-d)<(this.rush?13:22)&&(!this.rush||o.lane===c.lane)))continue;c.d=d;this.place(c,0)}}
  // cars left standing about: [x,z,yaw]
  lay(L){this.set(false);this.set(true);const A=[];for(const[x,z,y]of L){const c=new Car;do c.dress();while(c.s.zF-c.s.zR>5.2);c.dir=1;c.heal();c.vv=0;c.yw=y;c.loose=true;c._t=0;c._r=99;c.shut=R()<.8;this.stand(c,x,z);c.v.set(0,0,0);A.push(c)}this.cars=A;this.near.length=0}
  start(c){const U=this.rush;if(this.town){c.lane=0;c.bias=.22+(R()-.5)*.16;c.v0=8.6+R()*3;c.lat=LANE[0]+c.bias;c.vv=c.v0*.9;c.heal();this.place(c,0);return}c.lane=U?(c.big||R()<.5?1:0):R()<c.s.n*.9?1:0;c.bias=(R()-.5)*.35;if(U)this.pace(c);c.lat=LANE[c.lane]+(U?c.bias:(R()-.5)*.25);c.vv=c.v0*.95;c.heal();this.place(c,0)}
  // where the centre line is, a distance d along a car's own direction of travel
  at(c,d){const P=this.path;let s=c.dir>0?d:P.L-d;s=((s%P.L)+P.L)%P.L;const t=s/P.st,i=Math.floor(t)%P.N,j=(i+1)%P.N,k=t-Math.floor(t);ob[0]=lerp(P.X[i],P.X[j],k);ob[1]=lerp(P.Z[i],P.Z[j],k);ob[2]=P.Y[i]+wrapPi(P.Y[j]-P.Y[i])*k+(c.dir>0?0:Math.PI);ob[3]=P.K[i]*c.dir;return ob}
  place(c,dt){const p=this.at(c,c.d+c.vv*dt),y=p[2],lat=c.lat+c.vl*dt;c.yw=wrapPi(y-Math.atan2(c.vl,Math.max(4,c.vv))+c.yo);this.stand(c,p[0]-Math.cos(y)*lat,p[1]+Math.sin(y)*lat);c.v.copy(c.f).multiplyScalar(c.vv);c.v.x-=Math.cos(y)*c.vl;c.v.z+=Math.sin(y)*c.vl;c.w.set(0,-0+p[3]*c.vv,0)}
  // sit a car on the ground at x,z facing c.yw
  stand(c,x,z){const s=c.s,sy=Math.sin(c.yw),cy=Math.cos(c.yw),a=heightBase(x+sy*s.fa,z+cy*s.fa),b=heightBase(x+sy*s.ra,z+cy*s.ra),e=heightBase(x+cy*s.tr,z-sy*s.tr),g=heightBase(x-cy*s.tr,z+sy*s.tr),wb=s.fa-s.ra;f.set(sy,(a-b)/wb,cy).normalize();l.set(cy,(e-g)/(2*s.tr),-sy);u.crossVectors(f,l).normalize();l.crossVectors(u,f).normalize();M.makeBasis(l,u,f);c.q.setFromRotationMatrix(M);(c.f||(c.f=new V3)).copy(f);const y=(a*-s.ra+b*s.fa)/wb;c.pos.set(x,y,z).addScaledVector(u,s.roof*.36).addScaledVector(f,c.zc)}
  // ------------------------------------------------------------ driving, 20 times a second
  think(dt,ext){const P=this.path,L=P.L;if((this.sh=(this.sh||0)+dt)>1.5){this.sh=0;this.shift()}ext=ext.filter(v=>{let b=1e9,k=0;for(let i=0;i<P.N;i+=4){const d=(P.X[i]-v.pos.x)**2+(P.Z[i]-v.pos.z)**2;if(d<b){b=d;k=i}}if(b>400)return false;for(let i=k-4;i<=k+4;i++){const j=(i+P.N)%P.N,d=(P.X[j]-v.pos.x)**2+(P.Z[j]-v.pos.z)**2;if(d<b){b=d;k=j}}const y=P.Y[k],dx=v.pos.x-P.X[k],dz=v.pos.z-P.Z[k];v._s=k*P.st+dx*Math.sin(y)+dz*Math.cos(y);v._r=-(dx*Math.cos(y)-dz*Math.sin(y));v._v=v.v.x*Math.sin(y)+v.v.z*Math.cos(y);return Math.abs(v._r)<8.5});
    for(const dir of[1,-1]){const A=[];for(const c of this.cars){if(c.loose){const y=c._r===undefined;if(y)this.track(c);A.push({c:null,o:c,d:dir>0?c._s:L-c._s,lat:dir*c._r,v:0,h:c.len,w:c.s.W+Math.abs(Math.sin(c.yw-c._y))*1.2,st:1});if(Math.abs(A.at(-1).lat)>8)A.pop()}else if(c.dir===dir)A.push({c,o:c,d:c.d,lat:c.lat,v:c.vv,h:c.len,w:c.s.W})}
      for(const v of ext)A.push({c:null,o:v,d:dir>0?v._s:L-v._s,lat:dir*v._r,v:dir*v._v,h:2.2,w:.95,ex:1,st:Math.abs(v._v)<1.2});for(const a of A)a.d=((a.d%L)+L)%L;A.sort((a,b)=>a.d-b.d);const n=A.length;
      // rush hour: whoever sees a racer come up behind keeps well over to the edge
      if(this.rush)for(const v of A)if(v.ex)for(const b of A)if(b.c){let g=b.d-v.d;if(g<-L/2)g+=L;if(g>-3&&g<14+v.v*.8)b.c.hug=1.2}
      // nearest thing ahead (or behind) that overlaps a lateral position
      const look=(i,lat,s,mx=190)=>{const a=A[i];for(let k=1;k<n;k++){const b=A[(i+s*k+n*2)%n];let g=(b.d-a.d)*s;if(g<0)g+=L;if(g>mx)return null;if(Math.abs(b.lat-lat)<b.w+a.w+.30)return{b,g:g-b.h-a.h}}return null};
      const idm=(c,v,g,vb,s0)=>{const dv=v-vb,s=s0+Math.max(0,v*c.T+v*dv/(2*Math.sqrt(c.acc*2.6)));return-c.acc*(s/Math.max(.4,g))**2};
      for(let i=0;i<n;i++){const c=A[i].c;if(!c)continue;const k=Math.abs(this.at(c,c.d+c.vv*1.4+6)[3]);let vt=Math.min(c.v0*(1-.13*wx.wet),Math.sqrt(3.1/Math.max(k,1e-4)));const free=c.acc*(1-Math.min(4,(c.vv/vt)**4)),lt=LANE[c.lane]+c.bias,F=look(i,c.lat,1),F2=Math.abs(lt-c.lat)>.5?look(i,lt,1):null,s0=q=>q.b.st?6.5:2.6;
        let a=free;if(F){const cr=F2===null&&Math.abs(lt-c.lat)>.5||F2&&F2.g>F.g+12; // already moving out of the way of something: creep round it
          a=Math.min(a,cr&&F.b.st&&c.vv<4.5&&F.g>1.2?(c.vv<3?.9:-.5):free+idm(c,c.vv,F.g,F.b.v,s0(F)))}if(F2)a=Math.min(a,free+idm(c,c.vv,F2.g,F2.b.v,s0(F2)));
        // change lane when the other one is quicker and nobody there would have to brake for it
        c.cool-=dt;if(!this.town&&c.cool<0&&Math.abs(lt-c.lat)<.4){const t=1-c.lane,N=look(i,LANE[t],1),B=look(i,LANE[t],-1,120),an=N?free+idm(c,c.vv,N.g,N.b.v,s0(N)):free,go=this.rush?!c.big&&R()<.05&&(!N||N.g>24)&&(!B||B.g>22):t===0?an>a+.45:an>a-.12&&an>-.3&&c.s.n>R()*.9;
          if(go&&(!N||N.g>2)&&(!B||B.g>2.5&&(!B.b.c&&B.b.v-c.vv<1?B.g>6:idm(B.b.c||c,Math.max(B.b.v,0),B.g,c.vv,2.6)>-2))){c.lane=t;c.cool=t===0?3.5:2+R()*3;if(this.rush)this.pace(c)}else c.cool=.35+R()*.3}
        // someone in the way, slow or coming the wrong way: horn
        c.honk-=dt;if(F&&F.b.ex){if(F.b.v<-4&&F.g<110||a<-4.5&&F.g<30)this.horn(c,F.b.v<-4?1:.5);else if(c.vv<1){c.wait+=dt;if(c.wait>5){c.wait=1;this.horn(c,.35)}}else c.wait=0}
        c.a=clamp(a,-8.2,c.acc);c.brk=c.a<-.9||c.vv<.4&&c.a<=.05}}
    // clear wrecks once nobody is around to see them go
    const me=this.eye;for(const c of this.cars)if(c.dead&&me&&c.pos.distanceToSquared(me)>330*330){for(let q=0;q<12;q++){const U=this.rush,a=U?this.abeam()+(R()<.7?1:-1)*U.dir*(560+R()*260):0,d=U?((c.dir>0?a:L-a)%L+L)%L:R()*L,p=this.at(c,d);if(Math.hypot(p[0]-me.x,p[1]-me.z)<600||this.cars.some(o=>o!==c&&o.dir===c.dir&&Math.abs(o.d-d)<(U?16:45)))continue;c._r=undefined;c.dress();if(U)this.slow(c);c.d=d;this.start(c);break}}}
  horn(c,s){if(c.honk>0)return;c.honk=s>.8?1.6:3.5;this.snd?.horn(c.pos,this.gfx.cam.position,s,c.s.mass)}
  track(c){const P=this.path;let b=1e9,k=0;for(let i=0;i<P.N;i+=2){const d=(P.X[i]-c.pos.x)**2+(P.Z[i]-c.pos.z)**2;if(d<b){b=d;k=i}}const y=P.Y[k],dx=c.pos.x-P.X[k],dz=c.pos.z-P.Z[k];c._i=k;c._y=y;c._s=k*P.st+dx*Math.sin(y)+dz*Math.cos(y);c._r=-(dx*Math.cos(y)-dz*Math.sin(y))}
  // ------------------------------------------------------------ every physics tick. phys: cars running full physics
  tick(phys,fx){if(!this.on)return;this.mv=1;const N=6;this.k=(this.k+1)%N;const me=phys[0].pos;this.eye=me;
    if(!this.k){const h=DT*N;if((this.b=(this.b+1)%3)===0){this.think(h*3,phys)}
      this.near.length=0;for(const c of this.cars){if(!c.loose){const go=Math.max(0,c.vv+c.a*h);c.d=(c.d+(c.vv+go)/2*h)%this.path.L;c.vv=go;if(c.hug>0)c.hug-=h;const e=LANE[c.lane]+c.bias*(c.hug>0?1.5:1)-c.lat,mx=Math.min(1.25,c.vv*.52),vt=clamp(e*1.1,-mx,mx);c.vl+=clamp(vt-c.vl,-2.4*h,2.4*h);if(Math.abs(c.vl)>mx)c.vl=Math.sign(c.vl)*mx;c.lat+=c.vl*h;if(c.yo)c.yo*=Math.exp(-c.vv*h/4);c.tilt+=(clamp(c.a*.0055,-.035,.018)-c.tilt)*(1-Math.exp(-6*h));this.place(c,0);c.wheel+=c.vv*h/c.s.R}
        let d=1e9;for(const p of phys)d=Math.min(d,c.pos.distanceToSquared(p.pos));c.nr=d;if(d<130*130)this.near.push(c)}}
    for(const c of this.cars)if(c.loose)this.slide(c,DT);
    for(const c of this.near){if(c.nr>900)continue;for(const p of phys){const dx=c.pos.x-p.pos.x,dz=c.pos.z-p.pos.z;if(dx*dx+dz*dz>60)continue;if(!c.loose)this.place(c,this.k*DT);const vx=c.v.x,vz=c.v.z,wy=c.w.y,X=c.pos.x,Z=c.pos.z,dv=carVsCar(p,c,false);if(dv===undefined)continue;if(dv>.6)this.onHit?.(p,c,dv);c.v.y=0;const ch=Math.hypot(c.v.x-vx,c.v.z-vz);if(c.loose||ch>.35||dv>.8)this.free(c,dv);else{c.v.x=vx;c.v.z=vz;c.w.y=wy;c.pos.x=X;c.pos.z=Z}this.mark(c,fx)}}
    // shunts between civilians, once somebody is loose
    if(!this.k)for(const a of this.cars)if(a.loose&&(a.v.lengthSq()>1||a.rest<1))for(const c of this.near)if(c!==a&&a.pos.distanceToSquared(c.pos)<49){const dv=carVsCar(a,c,false);if(dv===undefined)continue;a.v.y=c.v.y=0;if(dv>.5||c.loose){this.free(c,dv);this.free(a,dv)}this.mark(a,fx);this.mark(c,fx)}}
  free(c,dv){if(!c.loose){c.loose=true;c._t=0}c.rest=0;c.hurt=Math.max(c.hurt,dv||0);c.vl=0;this.track(c)}
  mark(c,fx){for(const e of c.events)if(e.type==='car'){if(e.dv>1.3)fx.impact(e,c);if(e.dv>2){const d=c.dents[c.di++%2];d[0]=e.lp.x;d[1]=clamp(e.lp.y+c.spec.hcg,.4,1);d[2]=e.lp.z+c.zc;d[3]=Math.min(.34,Math.max(d[3],(e.dv-1.5)*.03))}}c.events.length=0}
  // a car nobody is driving any more: tyres scrub it to a halt, rails stop it leaving
  slide(c,dt){c._t+=dt;const s=Math.sin(c.yw),k=Math.cos(c.yw),mu=(1-.25*wx.wet);let a=c.v.x*s+c.v.z*k,b=c.v.x*k-c.v.z*s;const br=(c._t>.35?6.2:1.5)*mu*dt,sl=8.2*mu*dt;a-=clamp(a,-br,br);b-=clamp(b,-sl,sl);c.v.set(a*s+b*k,0,a*k-b*s);c.w.y-=clamp(c.w.y,-dt*1.4,dt*1.4);c.w.y*=Math.exp(-1.3*dt);c.w.x=c.w.z=0;c.yw=wrapPi(c.yw+c.w.y*dt);c.vv=a;c.wheel+=c._t<.35?a*dt/c.s.R:0;c.tilt=clamp(-a*.002,-.03,.03)*(c._t>.35?1:0);
    const v=c.v.lengthSq();if(v>.0004||Math.abs(c.w.y)>.002){const x=c.pos.x-c.f.x*c.zc+c.v.x*dt,z=c.pos.z-c.f.z*c.zc+c.v.z*dt;this.stand(c,x,z);if((c._n=(c._n||0)+1)%12===0||Math.abs(c._r)>5){this.track(c);const i=c._i,right=c._r>0,rail=right?this.path.rr[i]:this.path.rl[i],lim=this.town?4.4:rail?HW_RING-.35-c.s.W*.8:12;if(Math.abs(c._r)>lim){const y=c._y,nx=Math.cos(y)*(right?1:-1),nz=-Math.sin(y)*(right?1:-1),vn=c.v.x*nx+c.v.z*nz,ov=Math.abs(c._r)-lim;this.stand(c,x+nx*ov,z+nz*ov);if(vn<0){c.v.x-=nx*vn*1.25;c.v.z-=nz*vn*1.25;c.v.multiplyScalar(.93);c.w.y*=.6;c.hurt=Math.max(c.hurt,-vn*.7)}}}}
    if(v<.05&&Math.abs(c.w.y)<.05){c.rest+=dt;if(c.rest>2.2&&!c.dead){this.track(c);const lat=c.dir*c._r,ye=wrapPi(c.yw-(c._y+(c.dir>0?0:Math.PI)));if(c.hurt<7&&Math.abs(ye)<1.1&&lat>.4&&lat<5.6){c.loose=false;c.d=c.dir>0?c._s:this.path.L-c._s;c.lat=lat;c.yo=ye;c.vv=0;c.vl=0;c.lane=lat>3&&!this.town?1:0;c.a=0;c.cool=2}else c.dead=true}}else c.rest=0}
  // ------------------------------------------------------------ drawing. t: seconds since the last physics tick
  draw(t){if(!this.on||this.held&&this.blank)return;if(!this.mv)t=DT;const g=this.gfx,cam=g.cam,e=cam.position,D=cam.getWorldDirection(p1.set(0,0,0)),dx=D.x,dz=D.z,dy=D.y,night=g.time==='Night'||g.time==='Dusk'||wx.wet>0?1:0,cos=Math.cos(Math.min(1.45,cam.fov*.0087266*Math.max(1.35,cam.aspect*1.15)+.12)),cn={};let wn=[0,0],gn=0;for(const k of CKEYS)cn[k]=[0,0];
    const off=this.held?0:(this.k-1)*DT+t,gl=g.time==='Night'||g.time==='Dusk';for(const c of this.cars){const x=c.pos.x-e.x,y=c.pos.y-e.y,z=c.pos.z-e.z,r=Math.hypot(x,y,z);if(r>FAR)continue;const vis=x*dx+y*dy+z*dz>r*cos;if(!vis&&r>45)continue;if(!c.loose)this.place(c,off);
      const full=r<NEAR&&cn[c.k][0]<CAP,me=full?this.full[c.k]:this.far[c.k],i=cn[c.k][full?0:1];if(i>=me.instanceMatrix.count)continue;cn[c.k][full?0:1]++;
      u.set(0,1,0).applyQuaternion(c.q);p1.copy(c.pos).addScaledVector(c.f,-c.zc).addScaledVector(u,-c.spec.hcg);M.compose(p1,c.q,one);M2.copy(M);if(full&&c.tilt){M3.makeRotationX(-c.tilt);M2.multiply(M3)}me.setMatrixAt(i,M2);
      const A=me.A,haz=c.dead||c.loose&&c._t>1?1:0;A.iC.setXYZW(i,c.col[0],c.col[1],c.col[2],1);A.iL.setXYZW(i,c.shut?0:night,c.shut?0:c.brk&&!c.loose||c.loose&&!c.dead?1:0,haz,0);A.iD.setXYZW(i,...c.dents[0]);A.iE.setXYZW(i,...c.dents[1]);
      if(full){const w=this.wh[c.s.rim],s=c.s,st=clamp(-c.vl*.035,-.06,.06);for(let q=0;q<4;q++){const j=wn[c.s.rim]++;if(j>=w.instanceMatrix.count)break;const sd=q%2?-1:1;p1.set(sd*s.tr,s.R,q<2?s.fa:s.ra);q1.setFromAxisAngle(l.set(0,1,0),q<2?st:0);M3.compose(p1,q1,one);M2.multiplyMatrices(M,M3);M3.makeRotationX((c.wheel+(c.loose?0:c.vv*off/s.R))%6.2832);M2.multiply(M3);M3.makeScale(sd*s.tw,s.R,s.R);M2.multiply(M3);w.setMatrixAt(j,M2);w.A.iC.setXYZW(j,1,1,1,1);w.A.iL.setXYZW(j,0,0,0,0)}}
      if(gl&&r>14&&gn<392&&!c.shut){const hd=c.f.x*x+c.f.y*y+c.f.z*z<0,s=c.s,k=clamp((r-14)/30,0,1),h=hd?s.belt.at(-1)[1]-.10:Math.min(s.belt[0][1]-.12,.95);for(const sd of r>420?[0]:[1,-1]){p1.set(sd*s.W*.76,h-c.spec.hcg,(hd?s.zF-.06:s.zR+.02)-c.zc).applyQuaternion(c.q).add(c.pos);this.gp.setXYZ(gn,p1.x,p1.y,p1.z);const b=(g.time==='Night'?1:.55)*k;hd?this.gc.setXYZW(gn,b,b*.94,b*.76,1.0):this.gc.setXYZW(gn,b*(c.brk?1:.62),b*.07,b*.05,c.brk?.6:.42);gn++}}}
    for(const k of CKEYS)for(const[m,j]of[[this.full[k],0],[this.far[k],1]])this.flush(m,cn[k][j]);this.wh.forEach((w,i)=>this.flush(w,Math.min(wn[i],w.instanceMatrix.count)));this.glow.geometry.setDrawRange(0,gn);this.glow.visible=gn>0;this.gp.needsUpdate=this.gc.needsUpdate=true}
  flush(m,n){m.count=n;m.visible=n>0;if(!n)return;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,n*16);m.instanceMatrix.needsUpdate=true;for(const k in m.A){const a=m.A[k];a.clearUpdateRanges();a.addUpdateRange(0,n*4);a.needsUpdate=true}}
  // ------------------------------------------------------------ rewind and replay
  // somewhere between two saved moments
  replay(A,B,k,dt){this.blank=!A||A.length!==this.cars.length*16;if(!A||!this.on||A.length!==this.cars.length*16){this.near.length=0;this.show(false);return}if(!B||B.length!==A.length)B=A;const X=this.rb?.length===A.length?this.rb:this.rb=new Float32Array(A.length),L=this.path.L;for(let i=0;i<A.length;i+=16){let dd=B[i]-A[i];if(dd<-L/2)dd+=L;const loose=A[i+5]>0,jump=loose!==B[i+5]>0||(loose?Math.hypot(B[i+6]-A[i+6],B[i+7]-A[i+7])>8:Math.abs(dd)>8),u=jump?0:k;for(let j=0;j<16;j++)X[i+j]=lerp(A[i+j],B[i+j],u);X[i]=A[i]+dd*u;X[i+4]=A[i+4];X[i+5]=A[i+5];X[i+8]=A[i+8]+wrapPi(B[i+8]-A[i+8])*u}this.load(X);
    const e=this.gfx.cam.position;this.near.length=0;for(const c of this.cars){c.wheel+=c.vv*dt/c.s.R;c.nr=c.pos.distanceToSquared(e);if(c.nr<130*130)this.near.push(c)}}
  save(){if(!this.on)return null;const n=this.cars.length,a=new Float32Array(n*16);let o=0;for(const c of this.cars){a[o++]=c.d;a[o++]=c.lat;a[o++]=c.vv;a[o++]=c.vl;a[o++]=c.lane;a[o++]=c.loose?(c.dead?2:1):0;a[o++]=c.pos.x-c.f.x*c.zc;a[o++]=c.pos.z-c.f.z*c.zc;a[o++]=c.yw;a[o++]=c.v.x;a[o++]=c.v.z;a[o++]=c.w.y;a[o++]=c.yo;a[o++]=c.hurt;a[o++]=c.dents[0][3];a[o++]=c.dents[1][3]}return a}
  load(a){if(!a||!this.on||a.length!==this.cars.length*16)return;this.cars.forEach((c,i)=>{const o=i*16;c.d=a[o];c.lat=a[o+1];c.vv=a[o+2];c.vl=a[o+3];c.lane=a[o+4];c.loose=a[o+5]>0;c.dead=a[o+5]>1;c.yo=a[o+12];c.hurt=a[o+13];c.dents[0][3]=a[o+14];c.dents[1][3]=a[o+15];if(c.loose){c.yw=a[o+8];this.stand(c,a[o+6],a[o+7]);c.v.set(a[o+9],0,a[o+10]);c.w.set(0,a[o+11],0);c._t=1;c.rest=0;this.track(c)}else this.place(c,0)})}
}
