// Particles, loose parts, wheel marks and the synthesised sound.
import * as THREE from 'three';
import {mat,U} from './gfx.js';
import {groundHeight,WATER,W} from './world.js';
import {wx} from './physics.js';
import {trimMat,fellMat} from './cars.js';
import {CLIPS} from './clips.js';
import {ENG,EngineBank,EngineVoice} from './engine.js';
import {Ground} from './ground.js';
import {clamp,lerp,sstep} from './util.js';
const N=1500;
export class Fx{
  constructor(g,tracks){this.g=g;this.tracks=tracks;this.i=0;this.falls=[];this.P=Array.from({length:N},()=>({l:0}));this.debris=[];
    const geo=new THREE.InstancedBufferGeometry;geo.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));geo.setIndex([0,1,2,0,2,3]);const at=(n,k)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(N*k),k);a.setUsage(THREE.DynamicDrawUsage);geo.setAttribute(n,a);return a};this.a=at('iP',4);this.b=at('iC',4);this.c=at('iK',3);geo.instanceCount=0;
    const m=mat(`attribute vec4 iP,iC;attribute vec3 iK;varying vec2 vU;varying vec4 vC;varying vec3 vP,vK;void main(){vU=position.xy;vC=iC;vK=iK;float c=cos(iK.y),s=sin(iK.y);vec2 q=mat2(c,s,-s,c)*position.xy*iP.w;if(iK.x>.5&&iK.x<1.5)q.x*=.45;vP=iP.xyz;vec4 v=viewMatrix*vec4(iP.xyz,1.);v.xy+=q;gl_Position=projectionMatrix*v;}`,
     `uniform sampler2D uDet;varying vec2 vU;varying vec4 vC;varying vec3 vP,vK;void main(){float sh=shadowAt(vP,vec3(0.,1.,0.));vec3 c=vC.rgb;float a=vC.a;if(vK.x<.5){float r=length(vU);float e=texture(uDet,vU*.11+vK.z).a*.75+texture(uDet,vU*.3+vK.z*3.).a*.25;float d=1.-r-(e-.35)*.95-(1.-a)*.35;if(d<0.)discard;vec3 n=normalize(vec3(vU.x,.8+vU.y*.5,.3));float lt=smoothstep(-.1,.1,dot(normalize(vU+vec2(.0001)),normalize((viewMatrix*vec4(uSun,0.)).xy+.0001))*r+.12);c*=uAmb*1.22+uSunC*sh*(.26+.26*lt);a=min(a*.8,.46)*smoothstep(0.,mix(.36,.10,smoothstep(.15,.5,vC.a)),d)*smoothstep(1.2,5.,length(vP-uEye));}else if(vK.x<2.5){c*=uAmb+uSunC*sh*.55;}
      gl_FragColor=vec4(fog(c,vP),a);}`,{casts:false,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor});
    this.m=new THREE.Mesh(geo,m);this.m.frustumCulled=false;this.m.renderOrder=60;g.scene.add(this.m)}
  // k: 0 puff, 1 chip (falls), 2 droplet, 3 spark
  add(k,x,y,z,vx,vy,vz,s,l,c,gr=0,a=1){const p=this.P[this.i=(this.i+1)%N];Object.assign(p,{k,x,y,z,vx,vy,vz,s,l,L:l,c,gr,a,r:Math.random()*6.28,o:Math.random()*9})}
  wheel(v,w,dt,near){ // near 0..1 scales the count
    if(!w.on||!near)return;const S=w.surf,as=S.asph,sl=w.slip,sp=Math.hypot(v.v.x,v.v.z),R=Math.random,x=w.c.x,y=w.gy+.05,z=w.c.z,f=Math.sin(v.yawC+w.st),h=Math.cos(v.yawC+w.st),sb=Math.max(0,w.om*v.spec.R-(w.vx||0));
    if(w.water>.02){if(sp>2)for(let i=0;i<Math.min(4,sp*.25)*near;i++)this.add(R()<.35?0:2,x+(R()-.5)*.4,WATER+.05,z+(R()-.5)*.4,v.v.x*.4+(R()-.5)*sp*.35,1+R()*sp*.16,v.v.z*.4+(R()-.5)*sp*.35,R()<.35?.35:.05,.7,[.85,.93,.95],9.8,.6);return}
    const loose=1-as,dusty=(S.name==='dirt'||S.name==='sand')&&wx.wet<.4;if(wx.wet>.4&&sp>7&&R()<sp*.02*near)this.add(0,x-f*.2,y+.05,z-h*.2,v.v.x*.45+(R()-.5),.7+R()*sp*.05,v.v.z*.45+(R()-.5),.16+R()*.14,.6+R()*.4,as>.5?[.80,.84,.88]:[.52,.44,.34],1.5,.45);
    // dig: how hard the wheel is churning the surface. Rolling along leaves a thin haze, a real slide or wheelspin builds a cloud
    const dig=sstep(2,7.5,sl),vl=v.v.x*f+v.v.z*h,lx=v.v.x-vl*f,lz=v.v.z-vl*h,dir=vl<-1?-1:1,back=Math.min(9,sb*.42+sp*.10)*dir;
    if(dusty&&sp+sl>3&&R()<(sp*.016+sl*.06)*(.7+dig)*near){const q=.4+R()*.6,c=S.name==='sand'?[.86,.80,.64]:[.80,.69,.53];this.add(0,x-f*.35*dir,y+.08,z-h*.35*dir,v.v.x*.16-f*back*.35+lx*.12+(R()-.5)*.9,.18+R()*.45+dig*.45,v.v.z*.16-h*back*.35+lz*.12+(R()-.5)*.9,.20+q*(.22+dig*.16),.8+R()*.7+dig*.8,c,-.06,lerp(.24,.72,dig)*(.8+R()*.4))}
    if(loose>.5&&sl>1.8&&R()<(.05+sl*.13)*near){const gr=S.name==='grass'||S.name==='forest';for(let i=0;i<1+sl*.13;i++){const c=gr&&R()<.6?[.33,.50,.16]:gr?[.36,.25,.15]:[.55,.43,.30],k=.5+R()*.8,q=.8+R()*.4;this.add(1,x-f*.25*dir+(R()-.5)*.2,y+.02,z-h*.25*dir+(R()-.5)*.2,v.v.x*.12-f*back*k+lx*.42*k+(R()-.5)*1.1,.35+R()*R()*(1.1+sl*.05),v.v.z*.12-h*back*k+lz*.42*k+(R()-.5)*1.1,(gr?.016:.012)+R()*.028,.9,[c[0]*q,c[1]*q,c[2]*q],9.8)}}
    if(as>.5&&sl>5&&R()<sl*.05*near)this.add(0,x,y+.05,z,v.v.x*.2+(R()-.5),.5+R()*.6,v.v.z*.2+(R()-.5),.3,1.3,[.86,.87,.88],-.3,.4)}
  marks(v,dt){for(const w of v.wheels){if(!w.on||w.water>.05){w.last=null;continue}const S=w.surf,as=S.asph,x=w.c.x,z=w.c.z,L=w.last;w.last=w.last||[0,0,0];const o=w.last;if(L){const d=Math.hypot(x-L[0],z-L[1]);if(d<.045&&w.slip<1.5)continue;
        const psi=w.flat?5:w.front?v.tune.pf:v.tune.pr,k=clamp((psi-14)/20,0,1),wd=v.spec.tw*lerp(1.22,.92,k),ld=clamp(w.Fz/w.F0,.2,2.2),s=w.rs=lerp(w.rs||0,clamp((w.slip-.6)/6,0,1),.12),off=S.name!=='dirt'&&S.name!=='asphalt',grassy=S.name==='grass'||S.name==='forest';
        w.carry=as<.5?Math.min(1,(w.carry||0)+d*.12):Math.max(0,(w.carry||0)-d*.03);
        this.tracks.stamp(L[0],L[1],x,z,as>.5?{w:wd,rut:0,rip:w.carry*.55,berm:0,flat:clamp((w.slip-2.4)/6,0,.95)*ld*.8,side:0}:{w:wd,rut:S[5]*(.20+.5*s)*ld*lerp(.78,1.2,k),rip:grassy?sstep(.04,.26,s)*.9:.3+.5*s,berm:S[5]*s*1.1*ld,flat:grassy?.95:0,side:clamp((w.vy||0)*.3,-1,1)*-1})}
      o[0]=x;o[1]=z}}
  scrape(p,v){this.tracks.stamp(p.x-v.v.x*.02,p.z-v.v.z*.02,p.x,p.z,{w:.35,rut:.5,rip:1,berm:.7,flat:.5,side:0})}
  impact(e,v){const R=Math.random,p=e.p,n=Math.min(26,4+e.dv*1.6);const c=e.type==='tree'?[.30,.45,.17]:e.type==='ground'?[.42,.31,.2]:e.type==='car'?[.2,.2,.22]:[.6,.58,.55];for(let i=0;i<n;i++)this.add(1,p.x,p.y,p.z,v.v.x*.4+(R()-.5)*6,1+R()*4,v.v.z*.4+(R()-.5)*6,.03+R()*.06,1.4,c.map(q=>q*(.7+R()*.6)),9.8);
    if(e.type==='rock'||e.type==='wall'||e.type==='car'||e.type==='pole')for(let i=0;i<n*.6;i++)this.add(3,p.x,p.y,p.z,(R()-.5)*8,R()*4,(R()-.5)*8,.02,.35,[1,.8,.4],9.8);for(let i=0;i<Math.min(5,e.dv*.4);i++)this.add(0,p.x,p.y,p.z,(R()-.5)*3,1,(R()-.5)*3,.5,1.4,[.74,.68,.58],0,.5);
    if(e.type==='tree')for(let i=0;i<Math.min(30,e.dv*3);i++)this.add(1,e.o.x+(R()-.5)*3.5,p.y+3+R()*3,e.o.z+(R()-.5)*3.5,(R()-.5),-R(),(R()-.5),.05+R()*.05,2.6,[.42+R()*.2,.52,.18],2.2)}
  // --- snapped scenery: panels and posts fly, poles and trees topple about their base
  crack(b){const o=b.o,g=this.g,R=Math.random;b.fall=null;const mk=(p,c,x,y,z)=>{const q=new Float32Array(p.length);for(let i=0;i<p.length;i+=3){q[i]=p[i]-x;q[i+1]=p[i+1]-y;q[i+2]=p[i+2]-z}const G=new THREE.BufferGeometry;G.setAttribute('position',new THREE.BufferAttribute(q,3));G.setAttribute('color',new THREE.BufferAttribute(c,3));return G};
    for(let i=0;i<8;i++)this.add(1,o.x,o.y0+1.4,o.z,b.nx*b.v*.4+(R()-.5)*4,1+R()*4,b.nz*b.v*.4+(R()-.5)*4,.03+R()*.05,1.3,o.t==='hedge'?[.28,.42,.18]:o.t==='picket'?[.88,.86,.80]:[.62,.47,.30],9.8);
    if(o.kind==='fence'||o.kind==='post'||o.kind==='prop'||o.kind==='tprop'||o.kind==='tfence'){const s=g.lift(o.kind,o.k);if(!s)return;const y=o.y0+1.45,m=new THREE.Mesh(mk(s.p,s.c,o.x,y,o.z),trimMat);m.position.set(o.x,y,o.z);g.scene.add(m);g.caster(m);this.debris.push({m,v:new THREE.Vector3(b.nx*b.v*.7,1.5+R()*2.5,b.nz*b.v*.7),w:new THREE.Vector3(R()-.5,R()-.5,R()-.5).multiplyScalar(9),t:20});if(this.debris.length>40)this.drop(this.debris.shift());return}
    const piv=new THREE.Group;let L=6,y=o.y0+1,geo;
    if(o.kind==='pole'){const s=g.lift('pole',o.k);if(!s)return;geo=mk(s.p,s.c,o.x,y,o.z)}
    else{const T=W.trees,i=o.k,t=T.t[i],src=g.tl[t].g.attributes,c=src.color.array.slice(),tint=T.c[i],mul=[.86+.3*tint,.92+.18*tint,.84+.16*tint];for(let k=0;k<c.length;k+=3){const leaf=c[k+1]>c[k]+.02;if(leaf&&t>.5&&tint>.84){const q=.8+.3*c[k+1];c[k]=.8*q;c[k+1]=.55*q;c[k+2]=.2*q}else for(let j=0;j<3;j++)c[k+j]*=mul[j]}
      b.s=T.s[i];geo=mk(src.position.array.slice(),c,0,0,0);T.s[i]=0;g.tp=null;L=(t===0?8:5)*b.s}
    const m=new THREE.Mesh(geo,o.kind==='tree'?fellMat:trimMat);if(o.kind==='tree'){m.scale.setScalar(b.s);m.rotation.y=W.trees.r[o.k]}piv.add(m);piv.position.set(o.x,y,o.z);g.scene.add(piv);g.caster(m);
    const e=groundHeight(o.x+b.nx*L,o.z+b.nz*L)-y,lim=Math.PI/2-Math.atan2(e,L)-(o.kind==='tree'?.14:.02);b.fall={b,piv,m,ax:new THREE.Vector3(b.nz,0,-b.nx).normalize(),a:.03,v:.35+b.v*.05,L,lim};this.falls.push(b.fall);if(this.falls.length>16)this.unfall(this.falls.shift())}
  unfall(f){f.piv.removeFromParent();this.g.uncast(f.m);f.m.geometry.dispose();f.b.fall=null}
  mend(b){const o=b.o;o.gone=false;if(b.fall){const i=this.falls.indexOf(b.fall);if(i>=0)this.falls.splice(i,1);this.unfall(b.fall)}if(o.kind==='tree'){if(b.s){W.trees.s[o.k]=b.s;this.g.tp=null}}else this.g.lift(o.kind,o.k,true)}
  loose(part,model,v){const m=part.m.clone();m.material=part.m.material;const c=new THREE.Vector3(...part.at),g=part.m.geometry.clone().translate(-c.x,-c.y,-c.z);m.geometry=g;m.visible=true;m.position.copy(c).applyMatrix4(model.root.matrixWorld);m.quaternion.copy(v.q);this.g.scene.add(m);this.g.caster(m);const R=Math.random;this.debris.push({m,v:v.v.clone().multiplyScalar(.75).add(new THREE.Vector3((R()-.5)*5,2+R()*3,(R()-.5)*5)),w:new THREE.Vector3(R()-.5,R()-.5,R()-.5).multiplyScalar(14),t:25});if(this.debris.length>30)this.drop(this.debris.shift())}
  drop(d){d.m.removeFromParent();this.g.uncast(d.m);d.m.geometry.dispose()}
  update(dt){const q=new THREE.Quaternion;for(const f of this.falls)if(!f.still){f.v+=1.9*Math.sin(f.a)*dt*(7/f.L);f.a+=f.v*dt;if(f.a>=f.lim){f.a=f.lim;if(f.v<.5)f.still=true;else{const o=f.b.o,R=Math.random;for(let i=0;i<(o.kind==='tree'?22:6)*Math.min(1,f.v);i++){const l=f.L*(.4+R()*.6);this.add(o.kind==='tree'&&R()<.8?1:0,o.x+f.b.nx*l+(R()-.5)*3,f.piv.position.y+.5,o.z+f.b.nz*l+(R()-.5)*3,(R()-.5)*3,1+R()*3,(R()-.5)*3,.05+R()*.05,1.4,[.42,.52,.20],6,.8)}f.v*=-.22}}f.piv.quaternion.setFromAxisAngle(f.ax,f.a)}
    for(const d of this.debris){d.t-=dt;if(d.sleep)continue;d.v.y-=9.8*dt;d.m.position.addScaledVector(d.v,dt);const l=d.w.length();if(l>.01)d.m.quaternion.premultiply(q.setFromAxisAngle(d.w.clone().normalize(),l*dt));const g=groundHeight(d.m.position.x,d.m.position.z)+.05;if(d.m.position.y<g){d.m.position.y=g;d.v.y*=-.35;d.v.x*=.7;d.v.z*=.7;d.w.multiplyScalar(.6);if(d.v.length()<.4)d.sleep=true}}
    while(this.debris.length&&this.debris[0].t<0)this.drop(this.debris.shift());
    let n=0;const A=this.a.array,B=this.b.array,C=this.c.array;for(const p of this.P){if(p.l<=0)continue;p.l-=dt;if(p.l<=0)continue;p.vy-=p.gr*dt;const dr=p.k===0?Math.exp(-1.6*dt):1;p.vx*=dr;p.vz*=dr;if(p.k===0)p.vy*=dr;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const t=1-p.l/p.L;let s=p.s;if(p.k===0)s*=1+t*4.2;else if(p.k===1){p.r+=dt*7;if(p.vy<0){const g=groundHeight(p.x,p.z);if(p.y<g+.02){p.y=g+.02;p.vx=p.vz=p.vy=0;p.gr=0}}}
      A[n*4]=p.x;A[n*4+1]=p.y;A[n*4+2]=p.z;A[n*4+3]=s;B[n*4]=p.c[0];B[n*4+1]=p.c[1];B[n*4+2]=p.c[2];B[n*4+3]=p.a*(p.k===0?(1-t)*Math.min(1,t*10+.3):Math.min(1,p.l*3));C[n*3]=p.k;C[n*3+1]=p.r;C[n*3+2]=p.o;n++}
    this.m.geometry.instanceCount=n;for(const a of[this.a,this.b,this.c]){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}}
}
export class Sound{
  constructor(){this.on=true;this.vol=.7;this.evol=.85;this.gvol=.5;this.cvol=1;this.duck=0}
  start(){if(this.ctx){this.ctx.resume?.();return}const A=window.AudioContext||window.webkitAudioContext;if(!A)return;try{const c=this.ctx=new A,out=this.out=c.createGain(),cp=c.createDynamicsCompressor();out.gain.value=.0;out.connect(cp).connect(c.destination);
    const nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=nb.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=b*.6+w*.4;d[i]=b}const noise=(type,f,q)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(fl).connect(g).connect(out);s.start(0,Math.random()*2);return{g,f:fl}};
    // a touch of forest slap on the engines
    const ir=c.createBuffer(2,c.sampleRate*.55,c.sampleRate);for(let ch=0;ch<2;ch++){const q=ir.getChannelData(ch);let l=0;for(let i=0;i<q.length;i++){const t=i/c.sampleRate;l=l*.55+(Math.random()*2-1)*.45;q[i]=l*Math.exp(-t*8.5)*(t<.018?.1:1)}}
    const bus=this.eb=c.createGain(),wet=this.ew=c.createGain(),cv=c.createConvolver();cv.buffer=ir;bus.gain.value=this.evol;wet.gain.value=.22;bus.connect(out);bus.connect(cv).connect(wet).connect(out);
    this.me=new EngineVoice(c,bus,true);this.ot=[new EngineVoice(c,bus),new EngineVoice(c,bus)];
    this.gd=new Ground(c,out);this.sk=noise('bandpass',1500,5);this.wi=noise('lowpass',500,.3);this.rn=noise('highpass',2600,.4);this.nb=nb;this.voice()}catch(e){this.ctx=null}}
  // the co-driver: short recorded clips, queued back to back
  voice(){return this.vp||(this.vp=(async()=>{try{if(!this.ctx)return false;const r=await fetch('./audio/codriver.mp3');if(!r.ok)throw 0;this.vb=await this.ctx.decodeAudioData(await r.arrayBuffer());return true}catch(e){this.vp=null;return false}})())}
  say(ids,now){if(!this.ctx||!this.cvol)return false;if(!this.vb){this.voice();return false}const c=this.ctx,t=c.currentTime;if(now&&this.vs){for(const s of this.vs)try{s.stop()}catch(e){}this.vq=0}this.vs=(this.vs||[]).filter(s=>s.end>t);let q=Math.max(t+.02,this.vq||0);if(q-t>2.2)return false;
    if(!this.vg){this.vg=c.createGain();this.vg.connect(c.destination)}this.vg.gain.value=this.cvol*1.25;for(const id of ids){const k=CLIPS[id];if(!k)continue;const s=c.createBufferSource();s.buffer=this.vb;s.connect(this.vg);s.start(q,k[0],k[1]);s.end=q+k[1];this.vs.push(s);q+=k[1]-.05}this.vq=q+.06;this.duck=q;return true}
  tick(k){if(!this.ctx||!this.vol)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type='triangle';o.frequency.setValueAtTime(k?520:300,t);o.frequency.exponentialRampToValueAtTime(k?240:210,t+.05);g.gain.setValueAtTime((k?.16:.05)*this.vol,t);g.gain.exponentialRampToValueAtTime(.001,t+.07);o.connect(g).connect(c.destination);o.start(t);o.stop(t+.08)}
  set(p,v,t=.04){p.setTargetAtTime(v,this.ctx.currentTime,t)}
  // short shaped noise: pops, valves, clunks, stones
  burst(o){const c=this.ctx,t=c.currentTime+(o.at||0),s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=this.nb;s.playbackRate.value=o.rate||1;f.type=o.type||'bandpass';f.frequency.setValueAtTime(o.f,t);if(o.f2)f.frequency.exponentialRampToValueAtTime(o.f2,t+o.d);f.Q.value=o.q||1;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(o.g,t+(o.a||.002));g.gain.exponentialRampToValueAtTime(.0002,t+o.d);s.connect(f).connect(g).connect(o.eng?this.eb:this.out);s.start(t,Math.random()*1.5,o.d+.05)}
  pop(k){this.burst({f:190+Math.random()*160,f2:70,q:.8,g:3.1*k,d:.11,type:'lowpass',eng:1});this.burst({f:1300+Math.random()*1400,q:.7,g:1.35*k,d:.055,eng:1});this.popped=.06}
  update(v,others,cam,active,o={}){if(!this.ctx)return;const c=this.ctx,s=v.spec,d=ENG[v.key],R=Math.random,dt=o.dt||.016,sp=v.v.length();this.set(this.out.gain,active*this.vol*(this.duck>c.currentTime?.55:1),.12);this.set(this.eb.gain,this.evol*1.6,.1);
    const rr=v.rpm/s.red,cut=v.shiftT>0,lim=rr>.985&&v.thr>.4&&Math.sin(c.currentTime*140)>.1,th=cut||lim?0:v.thr,inn=o.inside||0,dist=v.pos.distanceTo(cam);
    const side=(q,e)=>{const x=q.pos.x-cam.x,z=q.pos.z-cam.z,l=Math.hypot(x,z)||1;return clamp((x*e.x+z*e.z)/l*Math.min(1,l/8),-1,1)},rt=o.right||{x:1,z:0};
    // the car you are in
    this.me.use(EngineBank.get(c,v.key,s));const far=1/(1+Math.max(0,dist-7)*.085),tone=inn===2?1500+v.rpm*.16+th*1300:inn===1?4200+th*2500:clamp(12000/(1+Math.max(0,dist-8)*.03),1500,12000);
    this.me.set(v.rpm,th,far*(inn===2?.95:1),tone,dist>9?side(v,rt)*.8:0);this.set(this.ew.gain,inn===2?.07:.22,.2);
    const w=(s.fs===0?v.wheels[2].om+v.wheels[3].om:s.fs===1?v.wheels[0].om+v.wheels[1].om:(v.wheels[0].om+v.wheels[1].om+v.wheels[2].om+v.wheels[3].om)/2)/2,cab=inn===2?2.6:inn?1.5:1,gw=d.whine*cab*Math.min(1,Math.abs(w)/45)*(v.gear===-1?2.2:1);
    this.set(this.me.w1.o.frequency,60+Math.abs(w)*s.fin/6.283*17,.03);this.set(this.me.w1.g.gain,gw*(.009+.020*th),.05);this.set(this.me.w2.o.frequency,60+v.rpm/60*19,.02);this.set(this.me.w2.g.gain,gw*(.004+.010*th)*rr,.05);
    const b=v.boost*(s.lag||v.key==='kestrel'?1:0);this.set(this.me.t1.o.frequency,2300+b*5200,.08);this.set(this.me.t1.g.gain,d.turbo*b*b*.013*cab*.7,.06);this.set(this.me.t2.o.frequency,3500+b*7600,.08);this.set(this.me.t2.g.gain,d.turbo*b*b*.006,.06);
    // events: boost dumped on lift, overrun pops, gear engagement
    if((this.pt||0)>.6&&v.thr<.25&&b>.3&&d.turbo){if(d.flutter>.4){const n=5+Math.round(d.flutter*4);for(let i=0;i<n;i++)this.burst({at:i*.043+i*i*.0016,f:2300-i*130,q:1.6,g:.34*b*(1-i/(n+1))*cab*.7,d:.04,a:.006,eng:1})}else this.burst({f:4200,f2:1900,q:.8,g:.34*b,d:.26,a:.012,eng:1})}
    this.lift=v.thr<.12&&rr>.42?(this.lift||0)+dt:0;if(this.lift>.08&&R()<d.pops*dt*(this.lift<1.1?9:2.5)*rr)this.pop((.4+R()*.7)*far);if(v.gear!==this.pg){if(this.pg&&v.gear>0&&active){this.burst({f:150,f2:80,q:1.2,g:.55*cab*.6,d:.07,type:'lowpass'});this.burst({at:.012,f:1900,q:2.5,g:.10*cab,d:.03});if(v.gear>this.pg&&rr>.7&&R()<d.pops*.55)this.pop((.4+R()*.5)*far)}this.pg=v.gear}this.pt=v.thr;
    // the two nearest other cars, with distance, side and doppler
    const L=others.map(q=>[q.pos.distanceTo(cam),q]).filter(q=>q[0]<190).sort((a,b)=>a[0]-b[0]).slice(0,2);for(const e of this.ot)if(e.v&&!L.some(q=>q[1]===e.v))e.v=null;for(const[,q]of L)if(!this.ot.some(e=>e.v===q)){const e=this.ot.find(e=>!e.v);if(e){e.v=q;e.use(EngineBank.get(c,q.key,q.spec))}}
    for(const e of this.ot){const q=e.v;if(!q){if(e.live)e.set(1500,0,0,3000);continue}const D=q.pos.distanceTo(cam);let rpm=q.rpm;if(q.kin){const z=q.spec,ew=Math.abs(q.v.length())/z.R*z.fin*9.549;let g=0;while(g<z.gears.length-1&&ew*z.gears[g]>z.red*.88)g++;rpm=Math.max(1000,ew*z.gears[g])}
      const vr=((q.v.x-(o.free?0:v.v.x))*(q.pos.x-cam.x)+(q.v.z-(o.free?0:v.v.z))*(q.pos.z-cam.z))/Math.max(1,D);e.set(rpm,q.thr||0,1.15/(1+D*.10+D*D*.0009)*(inn===2?.55:1),clamp((inn===2?2600:11000)/(1+D*.025),700,11000),side(q,rt)*.85,clamp(343/(343+vr),.8,1.25))}
    let a=0,k=0;for(const w of v.wheels)if(w.on){const as=w.surf.asph||0;a+=(1-as)*(sp*.006+w.slip*.012);k+=as*clamp((w.slip-3)*.05,0,.3)}const gw_=this.gd.set(v,sp,this.gvol*1.25*far*(inn===2?.75:1),wx.wet);this.set(this.sk.g.gain,Math.min(k,.35)*far*(.4+this.gvol*1.2));this.set(this.wi.g.gain,Math.min(sp*sp*.0001,.2)*(inn===2?1.3:1)*far);this.set(this.rn.g.gain,wx.wet*(inn===2?.11:.07));
    if(gw_.dirt>.1&&sp>7&&R()<dt*Math.min(12,sp*.4))this.burst({f:300+R()*900,q:.7,g:(.06+R()**3*.5)*this.gvol*Math.min(1,a*2)*far,d:.025+R()*.045,a:.003})}
  thump(dv){if(!this.ctx||!this.on)return;const c=this.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),t=c.currentTime,k=clamp(dv*.07,.08,.9);s.buffer=this.nb;f.type='lowpass';f.frequency.setValueAtTime(900+dv*140,t);f.frequency.exponentialRampToValueAtTime(90,t+.3);g.gain.setValueAtTime(k*2.2,t);g.gain.exponentialRampToValueAtTime(.001,t+.35);s.connect(f).connect(g).connect(this.out);s.start(t,Math.random(),.4)}
  beep(f,l=.12){if(!this.ctx||!this.on)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.09,t);g.gain.exponentialRampToValueAtTime(.001,t+l);o.connect(g).connect(this.out);o.start(t);o.stop(t+l)}
}
