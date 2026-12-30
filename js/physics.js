// Vehicle dynamics: 6-DOF body, sprung/unsprung corners, combined-slip tyres, clutch, gearbox and diffs at 300 Hz.
import * as THREE from 'three';
import {clamp,lerp,sstep,hyp2} from './util.js';
import {groundHeight,heightBase,normalAt,roadAt,forestAt,obstaclesNear,halfW} from './world.js';
import {deckAt,slabOver,noDeck} from './deck.js';
import {defaultTune} from './specs.js';
const V=THREE.Vector3,G=9.81,SUB=5;export const DT=1/60;const h=DT/SUB;
const t1=new V,t2=new V,t3=new V,n=new V,f=new V,l=new V,r=new V,vc=new V,F=new V,TQ=new V,up=new V,cp=new V,ql=new THREE.Quaternion,dq=new THREE.Quaternion;
const REAR=[2,3],FRONT=[0,1],ALL=[0,1,2,3],dT=[.5,.5,.5,.5]; // which wheels are driven, and the torque on each
const visc=(ws,a,b,cp,kv)=>{const q=clamp((ws[a].om-ws[b].om)*kv,-cp,cp);dT[a]-=q;dT[b]+=q};
// grip, slip-ratio peak, slip-angle peak, grip kept when sliding, rolling drag, softness, ideal psi
export const SURF={asphalt:[1.08,.12,.145,.86,.012,0,31],dirt:[.80,.22,.25,.95,.024,.45,22],grass:[.70,.25,.29,.94,.036,.65,18],forest:[.71,.25,.29,.94,.034,.75,19],sand:[.64,.30,.33,.96,.065,1,15],rock:[.78,.18,.21,.88,.03,.05,20]};
export function surfaceAt(x,z,y,out){const up=out.deck=!!deckAt(x,z,y);if(up){for(let i=0;i<7;i++)out[i]=SURF.asphalt[i];if(wx.wet){out[0]*=1-wx.wet*.24;out[1]*=1+.2*wx.wet;out[2]*=1+.15*wx.wet;out[5]=Math.min(1,out[5])}out.name='asphalt';out.on=1;out.asph=1;return out}const{d,k:kd}=roadAt(x,z),a=Math.min(kd,1),hw=halfW(kd),on=1-sstep(hw-.2,hw+.8,d);
  let off=SURF.grass,name='grass';if(y<1.1){off=SURF.sand;name='sand'}else if(out.ny<.78){off=SURF.rock;name='rock'}else if(forestAt(x,z)>.45){off=SURF.forest;name='forest'}
  for(let i=0;i<7;i++)out[i]=lerp(off[i],lerp(SURF.dirt[i],SURF.asphalt[i],a),on);if(wx.wet){const w=wx.wet;out[0]*=1-w*lerp(.15,.24,on*a);out[1]*=1+.2*w;out[2]*=1+.15*w;out[5]=Math.min(1,out[5]+.22*w*(1-on*a))}out.name=on>.5?(a>.5?'asphalt':'dirt'):name;out.on=on;out.asph=on*a;return out}
// session rules. wet: rain, 0 to 1. arc: 1 arcade handling, which is what everyone drives. The Simulation setup (tune.sim) opts one car out of it.
export const wx={wet:0,arc:1};
export const broken=[];       // obstacles snapped so far, oldest first
export function snap(o,nx,nz,v){o.gone=true;broken.push({o,nx,nz,v})}
// Pacejka's Magic Formula, scaled so the peak sits at slip 1. k is what is left of the peak in a full slide; it sets the shape factor C,
// and E follows from where the peak has to be.
const slipCurve=(s,k)=>{const C=2-Math.asin(k)*.63662,B=1.95/C,z=Math.tan(1.5708/C),E=(B-z)/(B-Math.atan(B)),x=B*s;return Math.sin(C*Math.atan(x-E*(x-Math.atan(x))))};
export const TUN={};const BRK=[.24,.30],PLOW=.30;
export const pressureGrip=(psi,opt)=>1-.13*Math.min(2.2,((psi-opt)/11)**2);

export class Vehicle{
  get arc(){return wx.arc&&!this.tune.sim?1:0}
  constructor(spec,key){this.key=key;this.spec=spec;this.pos=new V;this.q=new THREE.Quaternion;this.v=new V;this.w=new V;this.tune=defaultTune(spec);
    this.ctl={throttle:0,brake:0,steer:0,hand:0};this.assist={abs:true,align:.85,auto:true};this.events=[];this.obs=[];
    const s=spec,wd=s.wd??.52;this.zc=s.ra+(s.fa-s.ra)*wd; // centre of mass along z
    this.wheels=[0,1,2,3].map(i=>({i,front:i<2,lx:(i%2?-1:1)*s.tr,lz:(i<2?s.fa:s.ra)-this.zc,u:0,du:0,om:0,rot:0,sx:0,sy:0,Fz:0,st:0,slip:0,on:false,surf:new Array(7).fill(0),c:new V,toe:0,flat:false,sl:0,F0:s.mass*G/2*(i<2?wd:1-wd)}));
    const m=s.mass,L=s.zF-s.zR,B=s.W*2;this.I=new V(m*(L*L+1.2)/12*.92,m*(L*L+B*B)/12*1.0,m*(B*B+1.3)/12*1.12);
    const y0=s.sill-s.hcg,y1=s.roof-s.hcg,ym=.72*s.roof-s.hcg,F1=Math.max(s.zF,(s.ext?.[0]??0)-.04)-this.zc,R1=Math.min(s.zR,(s.ext?.[1]??0)+.04)-this.zc; // out to the bumper bars, if it has any
    this.hull=[];for(const sx of[1,-1]){this.hull.push([sx*s.W*.85,y0,F1*.96],[sx*s.W*.85,y0,R1*.96],[sx*s.W*.95,y0,0],[sx*s.rw,y1,s.at-this.zc],[sx*s.rw,y1,s.ct-this.zc],[sx*s.W*.9,ym,F1*.93],[sx*s.W*.9,ym,R1*.93])}
    this.hull=new Float64Array(this.hull.flat());this.hz=(F1-R1)/2;this.hc=(F1+R1)/2;this.reset(0,0,0)}
  reset(x,z,yaw,y){this.pos.set(x,groundHeight(x,z,y)+this.spec.hcg+.06,z);normalAt(x,z,n,y);ql.setFromUnitVectors(t1.set(0,1,0),n);this.q.setFromAxisAngle(t1.set(0,1,0),yaw).premultiply(ql);this.v.set(0,0,0);this.w.set(0,0,0);this.eng=100;this.gear=1;this.shiftT=0;this.boost=0;this.dry=0;this.rpm=1000;this.thr=0;this.wet=0;this.air=0;
    for(const w of this.wheels){w.u=w.du=w.om=w.sx=w.sy=0;w.last=null}}
  repair(){this.dmg={engine:0,body:0};for(const w of this.wheels){w.toe=0;w.flat=false}}
  get yaw(){t1.set(0,0,1).applyQuaternion(this.q);return Math.atan2(t1.x,t1.z)}
  get speed(){return t1.set(0,0,1).applyQuaternion(this.q).dot(this.v)}
  step(){
    const s=this.spec,c=this.ctl,T=this.tune;this.dmg||this.repair();
    obstaclesNear(this.pos.x,this.pos.z,4.5,this.obs);
    f.set(0,0,1).applyQuaternion(this.q);l.set(1,0,0).applyQuaternion(this.q);
    const vf=f.dot(this.v),spd=this.v.length(),yr=this.w.y;
    // steering: caster pulls the wheels toward the direction of travel, the driver adds slip on top
    const beta=vf>3?Math.atan2(l.dot(this.v)+yr*(s.fa-this.zc),Math.max(vf,1)):0,al=(this.arc&&this.human&&!this.led?0:this.assist.align)*sstep(3,12,vf); // arcade never steers for the player
    const lim=this.arc&&this.human&&!this.led?lerp(.6,.2,sstep(5,34,spd)):lerp(.62,.3,sstep(5,30,spd)),tgt=clamp(beta*al+c.steer*lim,-.68,.68);
    this.st=(this.st||0)+clamp(tgt-(this.st||0),-4.5*DT,4.5*DT);
    // reverse and gears
    let th=c.throttle,br=c.brake;if(this.hold){this.gear=1;br=1;c.hand=1;this.v.x*=.8;this.v.z*=.8}
    else if(this.assist.auto){if(this.gear===-1){if(th>.1&&vf>-1){this.gear=1}const a=th;th=br;br=a}else if(br>.1&&vf<.6&&th<.1){this.gear=-1;th=br;br=0}}
    // traction control trims the throttle once the driven tyres pass their peak
    const dr=s.fs===0?REAR:s.fs===1?FRONT:ALL,W4=this.wheels;let sl=-Infinity;for(let i=0;i<dr.length;i++){const w=W4[dr[i]];sl=Math.max(sl,w.on?w.sl:0)}const cutTo=c.hand>.5||vf<2?1:1-T.tc*clamp((sl-1.2)*1.3,0,.9);this.tcv=lerp(this.tcv??1,cutTo,cutTo<(this.tcv??1)?.6:.12);th*=this.gear>0?this.tcv:1;
    this.thr=th;this.brk=br;const gr=(this.gear===-1?-3.3:s.gears[this.gear-1])*s.fin*T.gear;
    this.shiftT=Math.max(0,this.shiftT-DT);
    const red=s.red/9.549;
    if(this.assist.auto&&this.gear>0&&!this.shiftT){const vw=Math.abs(vf)/s.R,ew=vw*gr,on=W4[0].on||W4[1].on||W4[2].on||W4[3].on;let om=-Infinity;for(let i=0;i<dr.length;i++)om=Math.max(om,W4[dr[i]].om);const slipping=om*gr;
      this.held=Math.max(0,(this.held||0)-DT);if((ew>red*.93||slipping>red*.97&&ew>red*.55)&&this.gear<s.gears.length&&on){this.shift(1);this.held=1.4;this.heldV=vf}else if(this.gear>1&&(!this.held||vf<this.heldV*.8)){const e2=ew*s.gears[this.gear-2]/s.gears[this.gear-1];if(e2<red*(.52+.3*th))this.shift(-1)}}
    if(this.boost<th)this.boost+=DT*(s.lag?.9/s.lag*.9:4)*clamp(this.eng/red*1.6-.3,this.gear===1?.8:.05,1);else this.boost=Math.max(th*.5,this.boost-DT*2.5);this.boost=clamp(this.boost,0,1);
    for(let i=0;i<SUB;i++)this.sub(th,br,gr,red,dr);
    this.rpm=this.eng*9.549;const q=this.q;q.normalize();if(!isFinite(this.pos.x+this.v.x+q.w)){this.reset(0,0,0)}
    this.air=W4[0].on||W4[1].on||W4[2].on||W4[3].on?0:this.air+DT;
  }
  shift(d){if(this.shiftT)return;
    // by hand: first down to reverse once nearly stopped, and one up from reverse is first
    if(this.gear===-1){if(d>0){this.gear=1;this.shiftT=.16}return}if(d<0&&this.gear===1&&!this.assist.auto&&!this.hold){if(this.speed<1.5){this.gear=-1;this.shiftT=.16}return}
    const g=this.gear+d;if(g<1||g>this.spec.gears.length||this.shiftT)return;this.gear=g;this.shiftT=this.quick?.10:.16}
  sub(th,br,gr,red,dr){
    const s=this.spec,T=this.tune,ws=this.wheels,m=s.mass;
    F.set(0,-m*G,0);TQ.set(0,0,0);up.set(0,1,0).applyQuaternion(this.q);f.set(0,0,1).applyQuaternion(this.q);
    const v=this.v.length();
    // aero
    F.addScaledVector(this.v,-.6*s.Cd*v);const dn=.6*s.Cl*2*v*v;F.addScaledVector(up,-dn);
    // engine and clutch
    const pw=1-.55*this.dmg.engine,rr=clamp(this.eng/red,0,1.1),turbo=s.lag?lerp(.38,1,this.boost):1,cut=this.eng>red*.995||this.shiftT>0?0:1;
    let Te=th*cut*s.T*pw*turbo*(this.pow??1)*(s.ev?1-.55*clamp((rr-.35)/.65,0,1.2):1-.55*((rr-.62)/.62)**2);if(this.dead)Te=0;Te-=(1-th*cut)*(14+s.T*.13*rr);if(this.eng<95)Te+=(95-this.eng)*8;
    const Ie=.16;this.eng+=Te/Ie*h;
    let wd=0;const fs=s.fs;const af=(ws[0].om+ws[1].om)/2,ar=(ws[2].om+ws[3].om)/2;wd=fs*af+(1-fs)*ar;
    const Iw=s.mass<800?.85:1.25,Ng=wd*gr,nd=dr.length;let cap=s.T*1.9*(this.shiftT>0?0:1)*(s.lag&&th>.5&&gr>0&&this.gear===1&&Ng<.44*red?clamp((this.eng-.36*red)/(.12*red),0,1):clamp((this.eng-(th>.05?88:104))/90,0,1)); // off the line the clutch slips and holds the engine up in its power band
    if(this.ctl.hand>.5&&s.fs<1)cap*=.12;
    let Tc=(this.eng-Ng)/((1/Ie+gr*gr/(Iw*nd))*h)*.6;Tc=clamp(Tc,-cap,cap);this.eng=Math.max(this.eng-Tc/Ie*h,60);
    const Td=Tc*gr*.92,hand=this.ctl.hand,lk=T.lock;
    dT[0]=dT[1]=Td*fs/2;dT[2]=dT[3]=Td*(1-fs)/2;
    const kv=70*Math.min(1,Iw);
    if(fs>0)visc(ws,0,1,lk*900,kv);if(fs<1)visc(ws,2,3,lk*1300,kv);
    if(fs>0&&fs<1&&hand<.5){const open=1-.75*clamp(br*2.5,0,1)*(th<.1?1:.3),q=clamp((af-ar)*kv*open,-lk*1400*open,lk*1400*open); // the centre diff opens under braking so the car can turn in
      dT[0]-=q/2;dT[1]-=q/2;dT[2]+=q/2;dT[3]+=q/2}
    for(const w of ws){
      const psi=w.flat?4:(w.front?T.pf:T.pr),a=w.front?0:1,R=s.R-(w.flat?.07:0);
      // hub position
      t1.set(w.lx,s.R-s.hcg+w.u,w.lz).applyQuaternion(this.q);cp.copy(this.pos).add(t1);w.c.copy(cp);
      const st=(w.front?this.st:0)+w.toe;w.st=st;t2.set(Math.sin(st),0,Math.cos(st)).applyQuaternion(this.q);
      normalAt(cp.x,cp.z,n,cp.y);
      // the tyre envelopes bumps: take the highest of three samples along the tread
      // (the middle one last: the grip is looked up at the same spot)
      const e=.16,dy=R-Math.sqrt(R*R-e*e),g1=groundHeight(cp.x+t2.x*e,cp.z+t2.z*e,cp.y)-dy,g2=groundHeight(cp.x-t2.x*e,cp.z-t2.z*e,cp.y)-dy,gy=Math.max(groundHeight(cp.x,cp.z,cp.y),g1,g2);
      const pen=(gy-cp.y)*n.y+R;let Fz=0;
      r.copy(t1).addScaledVector(n,-(R-clamp(pen,0,.1)));vc.crossVectors(this.w,r).add(this.v);
      if(pen>0&&up.y>-.2){const kt=1e5+psi*4600,rate=-(vc.dot(n)+w.du*up.dot(n));Fz=kt*Math.min(pen,.09)+(pen>.09?(pen-.09)*7e5:0)+1300*rate;Fz=clamp(Fz,0,w.F0*7);
        if(pen>.1&&rate>5&&!w.flat&&psi<16&&this.assist.hurt!==false&&Math.random()<.02){w.flat=true;this.events.push({type:'puncture',w:w.i})}}
      // spring, damper, bump stop, anti-roll bar
      const o=ws[w.i^1],K=s.k[a]*T.spring,tr=s.trav[a];let Fs=w.F0+K*(w.u+T.ride)+(w.du>0?.75:1.15)*s.c[a]*T.damp*w.du+s.arb[a]*(a?T.arbR:T.arbF)*(w.u-o.u);
      const hi=tr*.62;if(w.u>hi)Fs+=(w.u-hi)*2.4e5+Math.max(0,w.du)*2500;Fs=clamp(Fs,0,w.F0*8);
      const mu=s.mass<800?24:36;w.du+=(Fz-Fs)/mu*h;w.u+=w.du*h;if(w.u<-tr){w.u=-tr;if(w.du<0)w.du=0}if(w.u>tr){w.u=tr;if(w.du>0)w.du=0}
      if(Fz>0||w.u>-tr){F.addScaledVector(up,Fs);t3.copy(t1);TQ.add(cross(t3,up,Fs))}
      w.Fz=Fz;w.on=Fz>0;let Fx=0,Fy=0;
      if(w.on){
        w.surf.ny=n.y;const S=surfaceAt(cp.x,cp.z,gy,w.surf);
        if(!w.front&&!this.arc)S[0]*=1-(s.fs?.07:.025)*(1-S.asph);
        if(this.arc){const o=S.on;S[0]=lerp(Math.max(S[0]*1.45,1.06*(1-.14*wx.wet)),S[0]*lerp(1.48,1.24,S.asph),o)*(w.front?1:lerp(1.05,1.10,S.asph));S[2]*=lerp(1,.88,S.asph);S[3]=lerp(S[3],1,.8);S[4]*=lerp(.4,.8,o)}
        t2.addScaledVector(n,-t2.dot(n)).normalize();l.crossVectors(n,t2);
        const vx=vc.dot(t2),vy=vc.dot(l),soft=1+(28-psi)*.018,sig=.28*soft;
        w.sx=clamp((w.sx+h*(w.om*R-vx)/sig)/(1+h*Math.abs(vx)/sig),-3,3);w.sy=clamp((w.sy-h*vy/sig)/(1+h*Math.abs(vx)/sig),-2,2);
        const kx=w.sx/(S[1]*soft**.5),ky=w.sy/(S[2]*soft),sl=hyp2(kx,ky)+1e-6;
        const load=1-.12*(Fz/w.F0-1),grip=S[0]*pressureGrip(psi,S[6])*clamp(load,.6,1.12)*(w.flat?.55:1)*(gy<-.05?.8:1),Fm=grip*Fz*slipCurve(sl,S[3]);
        Fx=Fm*kx/sl;Fy=Fm*ky/sl;if(br>.05&&Fx*vx<0)Fx*=1+br*(BRK[this.arc?1:0]+S[5]*.16);
        // on loose ground a sliding tyre ploughs up a bank and leans on it, so a big angle still slows and holds the car
        {const vs=hyp2(w.om*R-vx,vy),pl=S[5]*PLOW*Fz*sstep(1.1,3.5,sl)*Math.min(1,Math.abs(vy)/5);if(pl>1&&vs>.1)Fy-=pl*vy/vs;w.sl=sl;w.slip=vs}w.vx=vx;w.vy=vy;
        const low=1-sstep(.3,2.5,Math.abs(vx)+Math.abs(vy));Fy-=low*clamp(vy*4000,-Fz*.4,Fz*.4);if(low>0&&th<.05&&Math.abs(w.om*R)<1)Fx-=low*clamp(vx*2500,-Fz*.12,Fz*.12);
        const drag=S[4]*(1+(24-Math.min(psi,24))*.02*(S.asph>.5?1:-.4))*Fz*(w.flat?3:1)*clamp(vx,-1,1);
        F.addScaledVector(t2,Fx-drag);F.addScaledVector(l,Fy);
        // horizontal load enters a little above the contact patch (roll centre)
        t3.copy(r).addScaledVector(up,.1);TQ.add(cross(t3,t2,Fx-drag));t3.addScaledVector(up,this.arc?.2:.06);TQ.add(cross(t3,l,Fy));
        const dep=-gy;if(dep>0){const k=Math.min(dep,.9)*m*.022;F.addScaledVector(vc,-k*(1+vc.length()*.35));w.water=dep}else w.water=0;
        w.gy=gy;
      }else{w.sx*=.98;w.sy*=.98;w.sl=0;w.slip=0;w.water=0}
      // wheel spin
      w.om+=(dT[w.i]-Fx*R)/Iw*h;
      const abs=this.assist.abs;let Tb=br*(w.front?T.bias:1-T.bias)*m*G*s.R*(abs?4.2:2.3)/2;if(abs&&w.on&&Math.abs(w.vx)>2.5){const over=-w.sx*Math.sign(w.vx)/w.surf[1];Tb*=clamp(1-(over-.8)*2.6,.04,1)} // holds each tyre right at its peak
      if(!w.front)Tb+=hand*m*G*s.R*.55;const dw=Tb/Iw*h;w.om=Math.abs(w.om)<dw?0:w.om-Math.sign(w.om)*dw;
      w.rot+=w.om*h;
    }
    // integrate
    this.v.addScaledVector(F,h/m);ql.copy(this.q).invert();TQ.applyQuaternion(ql);TQ.x*=h/this.I.x;TQ.y*=h/this.I.y;TQ.z*=h/this.I.z;this.w.add(TQ.applyQuaternion(this.q));this.w.multiplyScalar(1-.05*h);
    const wl=this.w.length();if(wl>12)this.w.multiplyScalar(12/wl);
    this.pos.addScaledVector(this.v,h);if(wl>1e-6){dq.setFromAxisAngle(t1.copy(this.w).normalize(),this.w.length()*h);this.q.premultiply(dq)}
    this.contacts();
  }
  impulse(p,nn,e,mu,other,share){ // p world point, nn world normal pointing toward this body. Returns closing speed.
    r.copy(p).sub(this.pos);vc.crossVectors(this.w,r).add(this.v);let ro;if(other){ro=t2.copy(p).sub(other.pos).clone();vc.sub(t3.crossVectors(other.w,ro)).sub(other.v)}
    const vn=vc.dot(nn);if(vn>=0)return 0;
    const inv=(B,rr,d)=>{const c=t3.crossVectors(rr,d).applyQuaternion(ql.copy(B.q).invert());return 1/B.spec.mass+c.x*c.x/B.I.x+c.y*c.y/B.I.y+c.z*c.z/B.I.z};
    const R0=r.clone();let k=inv(this,R0,nn);if(other)k+=inv(other,ro,nn);const j=-(1+e)*vn/k;
    this.kick(R0,nn,j);if(other)other.kick(ro,nn,-j);
    const tan=vc.clone().addScaledVector(nn,-vn),tl=tan.length();if(tl>.01){tan.multiplyScalar(-1/tl);let kt=inv(this,R0,tan);if(other)kt+=inv(other,ro,tan);const jt=Math.min(mu*j,tl/kt);this.kick(R0,tan,jt);if(other)other.kick(ro,tan,-jt)}
    return -vn;
  }
  kick(rr,d,j){this.v.addScaledVector(d,j/this.spec.mass);const t=new V().crossVectors(rr,d).multiplyScalar(j).applyQuaternion(ql.copy(this.q).invert());t.x/=this.I.x;t.y/=this.I.y;t.z/=this.I.z;this.w.add(t.applyQuaternion(this.q))}
  smash(o,p,nn){const a=p.clone().sub(this.pos),vn=-new V().crossVectors(this.w,a).add(this.v).dot(nn);if(vn<o.brk)return false;snap(o,-nn.x,-nn.z,vn);this.kick(a,nn,1100*o.loss*(this.arc?.6:1));this.hit(p,nn,o.loss*1.7,o.kind==='tree'?'tree':'pole',o);return true}
  hit(p,nn,dv,type,o){if(dv<1.2)return;const lp=p.clone().sub(this.pos).applyQuaternion(ql.copy(this.q).invert()),ln=nn.clone().applyQuaternion(ql);this.events.push({type,p:p.clone(),lp,ln,dv,o});
    if(dv>5&&this.assist.hurt!==false){this.dmg.body=Math.min(1,this.dmg.body+dv*.008);if(lp.z>this.spec.fa-this.zc)this.dmg.engine=Math.min(1,this.dmg.engine+(dv-5)*.012);
      if(dv>8)for(const w of this.wheels)if(Math.hypot(w.lx-lp.x,w.lz-lp.z)<.9)w.toe=clamp(w.toe+(Math.random()-.5)*dv*.0028,-.06,.06)}}
  contacts(){
    // body against ground
    const O=this.hull,P=this.pos,Q=this.q,a=Q.x,b=Q.y,c4=Q.z,d=Q.w;for(let i=0;i<42;i+=3){const x=O[i],y=O[i+1],z=O[i+2],u=2*(b*z-c4*y),v=2*(c4*x-a*z),w=2*(a*y-b*x),X=x+d*u+b*w-c4*v+P.x,Y=y+d*v+c4*u-a*w+P.y,Z=z+d*w+a*v-b*u+P.z;
      if(noDeck(X,Z)&&Y>=heightBase(X,Z))continue;t1.set(X,Y,Z);const dk=deckAt(X,Z,Y),g=dk?dk.h:heightBase(X,Z);
      // the underside of the viaduct, for whoever comes flying at it from below
      if(!dk){const s=slabOver(t1.x,t1.z,t1.y);if(s!==null&&t1.y>s){const p=t1.clone(),nn=new V(0,-1,0),dv=this.impulse(p,nn,.1,.3);this.pos.y-=Math.min(p.y-s,.3);if(dv>1.2)this.hit(p,nn,dv,'wall');continue}}
      if(t1.y<g){normalAt(t1.x,t1.z,n,t1.y);const p=t1.clone(),nn=n.clone(),dv=this.impulse(p,nn,.08,.42);this.pos.addScaledVector(nn,Math.min((g-p.y)*.25,.04));if(dv>1.2)this.hit(p,nn,dv*.7,'ground')}}
    if(!this.obs.length)return;
    f.set(0,0,1).applyQuaternion(this.q);const yaw=Math.atan2(f.x,f.z),c=Math.cos(yaw),s=Math.sin(yaw),sp=this.spec,y0=this.pos.y-sp.hcg+.2,y1=y0+sp.roof-.3;
    for(const o of this.obs){if(o.y0>y1||o.y1<y0||o.gone)continue;
      if(o.box){const D0=o.x-this.pos.x,D1=o.z-this.pos.z,far=sp.W+this.hz+Math.abs(this.hc)+o.hx+o.hz+.1;if(D0*D0+D1*D1>far*far)continue;const A={x:this.pos.x+s*this.hc,z:this.pos.z+c*this.hc,yaw,hx:sp.W,hz:this.hz},q=sat(A,o);if(q&&o.rail){const ax=Math.cos(o.yaw),az=-Math.sin(o.yaw),D=(A.x-o.x)*ax+(A.z-o.z)*az,cs=Math.abs(Math.cos(yaw-o.yaw)),sn=Math.abs(Math.sin(yaw-o.yaw));q.d=Math.min(.5,cs*sp.W+sn*this.hz+o.hx-Math.abs(D));if(q.d<=0)continue;const g=D<0?-1:1;q.nx=ax*g;q.nz=az*g} // slide along rails, never snag on a joint
        if(q){const p=new V(q.px,this.pos.y-.05,q.pz),nn=new V(q.nx,0,q.nz);if(o.brk&&this.smash(o,p,nn))continue;this.pos.addScaledVector(nn,q.d*.6);this.hit(p,nn,this.impulse(p,nn,.12,o.rail?.12:.4)*(o.rail?.6:1),'wall',o)}}
      else{const dx=o.x-this.pos.x,dz=o.z-this.pos.z,lx=c*dx-s*dz,lz=s*dx+c*dz-this.hc,qx=clamp(lx,-sp.W,sp.W),qz=clamp(lz,-this.hz,this.hz);let ex=qx-lx,ez=qz-lz,d=Math.hypot(ex,ez),pen;
        if(d>=o.r)continue;if(d<1e-4){const a=sp.W-Math.abs(lx),b=this.hz-Math.abs(lz);if(a<b){ex=-Math.sign(lx);ez=0;pen=a+o.r}else{ex=0;ez=-Math.sign(lz);pen=b+o.r}}else{ex/=d;ez/=d;pen=o.r-d}
        const nn=new V(c*ex+s*ez,0,-s*ex+c*ez),wx=qx,wz=qz+this.hc,p=new V(this.pos.x+c*wx+s*wz,this.pos.y-.08,this.pos.z-s*wx+c*wz);
        if(o.brk&&this.smash(o,p,nn))continue;this.pos.addScaledVector(nn,pen*.6);this.hit(p,nn,this.impulse(p,nn,.1,.3),o.rock?'rock':o.tree?'tree':'pole',o)}}
  }
  obb(){const y=this.yaw;return{x:this.pos.x+Math.sin(y)*this.hc,z:this.pos.z+Math.cos(y)*this.hc,yaw:y,hx:this.spec.W,hz:this.hz}}
  save(){const s=this;return{p:s.pos.toArray(),q:s.q.toArray(),v:s.v.toArray(),w:s.w.toArray(),e:s.eng,g:s.gear,st:s.st,b:s.boost,wh:s.wheels.map(w=>[w.u,w.du,w.om,w.rot,w.sx,w.sy,w.toe,w.flat]),d:{...s.dmg}}}
  load(o){this.pos.fromArray(o.p);this.q.fromArray(o.q);this.v.fromArray(o.v);this.w.fromArray(o.w);this.eng=o.e;this.gear=o.g;this.st=o.st;this.boost=o.b;this.dmg={...o.d};this.rpm=o.e*9.549;o.wh.forEach((a,i)=>{const w=this.wheels[i];[w.u,w.du,w.om,w.rot,w.sx,w.sy,w.toe,w.flat]=a;w.last=null})}
}
const _c=new V;function cross(a,d,m){return _c.crossVectors(a,d).multiplyScalar(m)}
// wheel poses for a car whose body is driven by the network
export function kinematic(v,dt){const s=v.spec,q=v.q;for(const w of v.wheels){t1.set(w.lx,s.R-s.hcg,w.lz).applyQuaternion(q).add(v.pos);const g=groundHeight(t1.x,t1.z,t1.y),a=w.front?0:1;normalAt(t1.x,t1.z,n,t1.y);w.u=clamp(g+s.R-t1.y,-s.trav[a],s.trav[a]);w.on=t1.y-s.R+w.u-g<.05;w.c.copy(t1);w.c.y+=w.u;w.st=w.front?v.st:0;w.gy=g;w.surf.ny=n.y;surfaceAt(t1.x,t1.z,t1.y,w.surf);w.Fz=w.F0;
    t2.set(0,0,1).applyQuaternion(q);const f=t2.dot(v.v);t2.set(1,0,0).applyQuaternion(q);w.vy=t2.dot(v.v);w.vx=f;w.om=lerp(w.om,(w.front?f:f*(1+.35*v.thr*Math.exp(-Math.abs(f)/12))+v.thr*2)/s.R,.3);if(!w.front&&v.ctl.hand>.5)w.om=0;w.rot+=w.om*dt;w.slip=Math.hypot(w.om*s.R-f,w.vy);w.sl=w.slip/3;w.water=Math.max(0,-g)}}
// two yawed rectangles; normal points from B toward A. Most pairs do not touch, so nothing is made until it is known that they do
let ix=0,iz=0,ik=0;const ins=(P,c,s,Q,d,e)=>{for(let q=0;q<4;q++){const u=q<2?1:-1,v=q&1?-1:1,x=P.x+c*u*P.hx+s*v*P.hz,z=P.z+-s*u*P.hx+c*v*P.hz,ex=x-Q.x,ez=z-Q.z;if(Math.abs(ex*d+ez*-e)<=Q.hx+.02&&Math.abs(ex*e+ez*d)<=Q.hz+.02){ix+=x;iz+=z;ik++}}};
export function sat(A,B){const c=Math.cos(A.yaw),s=Math.sin(A.yaw),d=Math.cos(B.yaw),e=Math.sin(B.yaw),dx=A.x-B.x,dz=A.z-B.z;let bd=1e9,nx,nz;
  for(let i=0;i<4;i++){const a0=i===0?c:i===1?s:i===2?d:e,a1=i===0?-s:i===1?c:i===2?-e:d,D=dx*a0+dz*a1,o=Math.abs(c*a0+-s*a1)*A.hx+Math.abs(s*a0+c*a1)*A.hz+(Math.abs(d*a0+-e*a1)*B.hx+Math.abs(e*a0+d*a1)*B.hz)-Math.abs(D);if(o<=0)return null;if(o<bd){const g=D<0?-1:1;bd=o;nx=a0*g;nz=a1*g}}
  ix=iz=ik=0;ins(A,c,s,B,d,e);ins(B,d,e,A,c,s);if(!ik){ix=(A.x+B.x)/2;iz=(A.z+B.z)/2;ik=1}return{d:bd,nx,nz,px:ix/ik,pz:iz/ik}}
export function carVsCar(a,b,bKinematic){{const x=a.pos.x-b.pos.x,z=a.pos.z-b.pos.z,far=5.5+Math.abs(a.hc)+Math.abs(b.hc);if(x*x+z*z>far*far||Math.abs(a.pos.y-b.pos.y)>1.3)return}const A=a.obb(),B=b.obb();if((A.x-B.x)**2+(A.z-B.z)**2>30||Math.abs(a.pos.y-b.pos.y)>1.3)return;const q=sat(A,B);if(!q)return;
  const p=new V(q.px,(a.pos.y+b.pos.y)/2,q.pz),nn=new V(q.nx,0,q.nz);a.pos.addScaledVector(nn,q.d*(bKinematic?.8:.45));if(!bKinematic)b.pos.addScaledVector(nn,-q.d*.45);
  // somebody being driven who is touched behind his middle by one of the others keeps most of his line: a push, not a spin
  const h=!bKinematic&&(a.human&&b.bot?a:b.human&&a.bot?b:null),o=h===a?b:a,y=h?h.w.y:0;let sx=0,sz=0;if(h){sx=h.v.x;sz=h.v.z}
  const dv=a.impulse(p,nn,.15,.3,b);if(h){const s=Math.sin(h.yaw),c=Math.cos(h.yaw);if((p.x-h.pos.x)*s+(p.z-h.pos.z)*c<-.3&&(o.pos.x-h.pos.x)*s+(o.pos.z-h.pos.z)*c<-.9){h.w.y=y+(h.w.y-y)*.22;const l=(h.v.x-sx)*c-(h.v.z-sz)*s;h.v.x-=c*l*.5;h.v.z+=s*l*.5}}a.hit(p,nn,dv*.6,'car');if(!bKinematic)b.hit(p,nn.clone().negate(),dv*.6,'car');return dv}
