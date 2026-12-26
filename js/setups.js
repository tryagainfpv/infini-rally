// Ready-made setups. Each takes a car's spec and returns a full tune, so they suit every car.
// Everything drives with arcade handling except the Simulation setup, which has sim:1.
// psi is the ideal pressure for the ground you are on: about 22 on dirt, 31 on tarmac, between the two when mixed.
export const PRESETS=[
 {id:'all',name:'All-round',d:'Safe anywhere. The car as it leaves the workshop.',f:s=>({pf:24,pr:24,ride:0,spring:1,damp:1,arbF:1,arbR:1,bias:.62,lock:s.lock,gear:1,tc:.3})},
 {id:'grip',name:'More grip',d:'Calm and planted. The best first setup for a new driver.',f:(s,psi)=>({pf:psi-(s.fs===1?0:4),pr:psi,ride:-.01,spring:.95,damp:1.1,arbF:s.fs===1?1:1.35,arbR:.5,bias:.68,lock:s.lock,gear:.93,tc:.9})},
 {id:'drift',name:'Simulation',d:'Realistic grip instead of arcade. Looser on every surface, and the one to pick for drifting.',f:s=>({pf:24,pr:24,ride:0,spring:1,damp:1,arbF:1,arbR:1,bias:.62,lock:s.lock,gear:1,tc:.3,sim:1})},
 {id:'dirt',name:'Dirt',d:'Softer and higher, with pressures that bite into gravel.',f:s=>({pf:22,pr:22,ride:.02,spring:.9,damp:1.05,arbF:1,arbR:.6,bias:.62,lock:Math.min(1,s.lock+.05),gear:1,tc:.45})},
 {id:'tarmac',name:'Tarmac',d:'Low, stiff and pumped up for clean, fast road.',f:s=>({pf:31,pr:31,ride:-.03,spring:1.3,damp:1.25,arbF:1.25,arbR:1.1,bias:.66,lock:s.lock,gear:.97,tc:.4})},
 {id:'rain',name:'Rain',d:'Soft springs, tall gearing and plenty of traction control.',f:s=>({pf:24,pr:27,ride:.01,spring:.78,damp:.85,arbF:.9,arbR:.4,bias:.6,lock:s.lock,gear:.9,tc:.75})},
 {id:'mud',name:'Mud and grass',d:'Lifted, low pressure, diffs nearly locked. For leaving the road.',f:s=>({pf:17,pr:17,ride:.06,spring:.9,damp:1.1,arbF:.8,arbR:.4,bias:.6,lock:.95,gear:1,tc:.8})}
];
for(const p of PRESETS){const f=p.f;p.f=(s,psi)=>({sim:0,...f(s,psi)})}
export const idealPsi=asph=>asph==null?24:asph>.6?31:asph<.45?22:25;
export const preset=id=>PRESETS.find(p=>p.id===id);
// what suits these conditions. asph is the share of tarmac on the stage, or null when free driving
export const suited=(wet,asph)=>wet?'rain':asph==null?'all':asph>.6?'tarmac':asph<.45?'dirt':'all';
export const same=(a,b)=>Object.keys(b).every(k=>Math.abs(a[k]-b[k])<1e-3);
