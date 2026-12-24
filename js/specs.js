import {SHAPES} from './shapes.js';
// Invented rally cars. Dimensions in metres (origin on the ground between the axles, +z forward), mass kg, torque Nm.
export const CARS={
 kestrel:{name:'Kestrel RS4',year:2017,z100:4,blurb:'Modern hatch, all-wheel drive. Forgiving and quick everywhere.',cls:'Modern AWD',
  zF:2.08,zR:-1.86,fa:1.28,ra:-1.25,W:.915,tr:.79,R:.325,tw:.225,mass:1230,hcg:.46,T:425,red:7400,gears:[3.1,2.12,1.58,1.23,.98,.8],fin:4.3,fs:.5,lock:.75,k:[34e3,31e3],c:[3100,2900],arb:[14e3,11e3],trav:[.14,.15],Cl:.55,Cd:.72,
  belt:[[-1.86,.9],[-1.2,.97],[.8,.9],[1.4,.83],[2.08,.68]],cowl:.98,at:.18,ct:-1.42,gd:-1.8,roof:1.41,rw:.56,gw:.8,sill:.24,flare:.055,arch:.4,boxy:.3,wing:'hatch',scoop:0,lamps:'slant',rim:'five',vents:1},
 halvard:{name:'Halvard 240',year:1978,z100:6.9,blurb:'Rear-drive saloon. Long, honest slides and very little help.',cls:'Classic RWD',
  zF:2.2,zR:-2.28,fa:1.3,ra:-1.34,W:.84,tr:.72,R:.315,tw:.185,mass:1080,hcg:.5,T:255,red:7600,gears:[2.9,1.95,1.42,1.14,1],fin:4.9,fs:0,lock:.7,k:[26e3,24e3],c:[2500,2300],arb:[12e3,3e3],trav:[.14,.16],Cl:.05,Cd:.85,
  belt:[[-2.28,.87],[-1.3,.91],[.8,.91],[1.5,.895],[2.2,.85]],cowl:.86,at:.36,ct:-.86,gd:-1.34,roof:1.4,rw:.58,gw:.76,sill:.27,flare:.045,arch:.38,boxy:.85,wing:'duck',scoop:0,lamps:'round',rim:'dish',bump:1,pod:1},
 corvo:{name:'Corvo Gruppo',year:1986,z100:3.7,blurb:'Mid-engined, boosted and short. Nothing happens, then everything does.',cls:'80s prototype',
  zF:1.98,zR:-1.78,fa:1.22,ra:-1.2,W:.935,tr:.8,R:.32,tw:.25,mass:990,hcg:.45,T:520,red:8200,gears:[2.9,2.05,1.55,1.22,1],fin:4.7,fs:.36,lock:.8,lag:1,k:[32e3,33e3],c:[2900,3000],arb:[11e3,12e3],trav:[.15,.16],Cl:.8,Cd:.9,
  belt:[[-1.78,.95],[-.9,.95],[.6,.86],[1.3,.78],[1.98,.68]],cowl:.86,at:.2,ct:-.82,gd:-1.55,roof:1.33,rw:.57,gw:.76,sill:.23,flare:.1,arch:.4,boxy:.9,wing:'big',scoop:1,lamps:'quad',rim:'dish',vents:1,pod:1},
 sorano:{name:'Sorano GT-X',year:1999,z100:4.2,blurb:'Turbo saloon, all-wheel drive. Planted, with a wing to match.',cls:'90s AWD',
  zF:2.14,zR:-2.22,fa:1.27,ra:-1.26,W:.885,tr:.76,R:.325,tw:.22,mass:1250,hcg:.47,T:470,red:7000,gears:[2.95,2.05,1.5,1.16,.92,.76],fin:4.4,fs:.45,lock:.75,lag:.5,k:[33e3,31e3],c:[3100,2900],arb:[14e3,13e3],trav:[.14,.15],Cl:.6,Cd:.78,
  belt:[[-2.22,.94],[-1.4,.96],[.8,.91],[1.5,.84],[2.14,.68]],cowl:.9,at:.28,ct:-.86,gd:-1.45,roof:1.41,rw:.56,gw:.78,sill:.24,flare:.05,arch:.4,boxy:.4,wing:'big',scoop:1,lamps:'slant',rim:'multi',vents:1},
 merle:{name:'Merle A11',year:1972,z100:5.7,blurb:'Rear-engined coupe. Lift mid-corner and it will turn. A lot.',cls:'Classic RWD',
  zF:1.96,zR:-1.92,fa:1.06,ra:-1.1,W:.79,tr:.67,R:.305,tw:.195,mass:790,hcg:.42,T:205,red:7800,gears:[3.1,2.1,1.56,1.24,1.03],fin:4.9,fs:0,lock:.6,k:[17e3,24e3],c:[1700,2400],arb:[9e3,2e3],trav:[.13,.14],wd:.42,Cl:.05,Cd:.55,
  belt:[[-1.92,.72],[-1.1,.84],[.5,.79],[1.1,.74],[1.96,.6]],cowl:.62,at:.02,ct:-.62,gd:-1.6,roof:1.14,rw:.5,gw:.68,sill:.21,flare:.05,arch:.37,boxy:.25,wing:'duck',scoop:0,lamps:'quad',rim:'four',pod:0},
 pip:{name:'Pip 1100',year:1965,z100:7.2,blurb:'Tiny front-driver. Keep your foot in and aim early.',cls:'60s FWD',
  zF:1.52,zR:-1.5,fa:1.0,ra:-1.0,W:.72,tr:.61,R:.255,tw:.165,mass:640,hcg:.43,T:125,red:8000,gears:[3.2,2.1,1.45,1.1],fin:4.9,fs:1,lock:.55,k:[17e3,14e3],c:[1600,1350],arb:[3e3,7e3],trav:[.1,.11],wd:.6,Cl:0,Cd:.62,
  belt:[[-1.5,.8],[-.9,.83],[.6,.82],[1.1,.81],[1.52,.76]],cowl:.72,at:.42,ct:-1.12,gd:-1.42,roof:1.3,rw:.54,gw:.66,sill:.23,flare:.05,arch:.32,boxy:.2,wing:'none',scoop:0,lamps:'round',rim:'four',bump:1,pod:1},
 bastion:{name:'Bastion Trail',year:1994,z100:5.6,blurb:'Long-travel 4x4. Slowest on tarmac, happiest where the road stops.',cls:'4x4',
  zF:2.0,zR:-2.0,fa:1.26,ra:-1.24,W:.91,tr:.77,R:.39,tw:.25,mass:1680,hcg:.66,T:520,red:5600,gears:[3.4,2.2,1.55,1.15,.9],fin:4.4,fs:.5,lock:.95,k:[34e3,34e3],c:[4200,4200],arb:[16e3,11e3],trav:[.22,.24],Cl:0,Cd:1.1,
  belt:[[-2,1.14],[-1.2,1.15],[.8,1.13],[1.5,1.1],[2,1.02]],cowl:.86,at:.56,ct:-1.8,gd:-1.95,roof:1.82,rw:.68,gw:.82,sill:.46,flare:.08,arch:.49,boxy:.95,wing:'none',scoop:0,lamps:'round',rim:'five',bump:1,pod:1,rack:1},
 orrin:{z100:4.2,name:'Sorano S-Four',year:2015,blurb:'The GT-X grown up. Wider, calmer, devastating on a fast road.',cls:'Modern AWD',mass:1290,hcg:.47,T:455,red:7000,gears:[3.05,2.1,1.55,1.2,.96,.79],fin:4.3,fs:.47,lock:.78,lag:.35,k:[35e3,33e3],c:[3200,3000],arb:[15e3,13e3],trav:[.14,.15],Cl:.6,Cd:.76,wd:.54},
 juno:{z100:4.3,name:'Juno R3',year:2020,blurb:'Three cylinders and a bad attitude. Short, stiff and always turning.',cls:'Modern AWD',mass:1160,hcg:.46,T:395,red:7200,gears:[3.2,2.2,1.62,1.25,1.0,.82],fin:4.4,fs:.42,lock:.8,lag:.3,k:[33e3,32e3],c:[3000,2900],arb:[14e3,14e3],trav:[.14,.14],Cl:.45,Cd:.72,wd:.55},
 zest:{z100:7.5,name:'Zest 1.4T',year:2012,blurb:'City car with a cage in it. Tall, light, front-driven and cheeky.',cls:'City FWD',mass:950,hcg:.49,T:215,red:6600,gears:[3.3,2.1,1.45,1.1,.88],fin:4.3,fs:1,lock:.55,lag:.3,k:[24e3,19e3],c:[2300,1850],arb:[5e3,11e3],trav:[.11,.12],wd:.61,Cl:.1,Cd:.66},
 calder:{z100:4.4,name:'Calder Ridge S',year:2021,blurb:'A fast SUV that never got told it was one. Heavy, grippy, unstoppable.',cls:'Sport SUV',mass:1820,hcg:.60,T:720,red:6800,gears:[3.2,2.15,1.6,1.24,1.0,.82,.68],fin:4.2,fs:.42,lock:.8,lag:.4,k:[46e3,45e3],c:[4700,4600],arb:[24e3,22e3],trav:[.17,.18],Cl:.2,Cd:.95},
 solenne:{z100:6.8,name:'Solenne GT',year:1995,blurb:'Long bonnet, straight six, rear drive. Slides like it was drawn that way.',cls:'90s GT',mass:1380,hcg:.44,T:500,red:7200,gears:[2.9,1.95,1.42,1.12,.9,.74],fin:4.0,fs:0,lock:.72,lag:.6,k:[31e3,29e3],c:[2900,2800],arb:[16e3,7e3],trav:[.12,.13],Cl:.3,Cd:.68,wd:.53}
,
 // ---- barn finds. Not in ORDER: nothing lists them, races them or mentions them until they turn up
 vesper:{z100:5.6,name:'Vesper Zero',year:1984,blurb:'The prototype they said was crushed. The boost arrives late and all at once.',cls:'Lost prototype',mass:1090,hcg:.41,T:640,red:7800,gears:[2.75,1.95,1.45,1.14,.92],fin:4.1,fs:0,lock:.65,lag:1.5,k:[29e3,33e3],c:[2800,3100],arb:[13e3,7e3],trav:[.12,.13],wd:.44,Cl:.45,Cd:.55},
 marrow:{z100:6.2,name:'Old Marrow',year:1934,blurb:'An aeroplane engine on bicycle tyres. Point it uphill and hold on.',cls:'Hill-climb special',mass:960,hcg:.54,T:780,red:3800,gears:[2.3,1.5,1.05],fin:3.4,fs:0,lock:.5,k:[24e3,21e3],c:[1900,1750],arb:[10e3,2e3],trav:[.12,.13],wd:.49,Cl:0,Cd:.95},
 tuck:{z100:5.4,name:'Tuck',year:1969,blurb:'Delivered eggs for thirty years. Then someone found a racing engine that fitted the bed.',cls:'Farm pickup',mass:690,hcg:.56,T:300,red:9400,gears:[3.2,2.2,1.65,1.3,1.05],fin:4.7,fs:0,lock:.6,k:[17e3,21e3],c:[1650,2000],arb:[9e3,2e3],trav:[.14,.15],wd:.41,Cl:0,Cd:.75},
 hearse:{z100:7.7,name:'Hearse 9',year:1971,blurb:'Last ride, repeatedly. Two and a quarter tons that would rather be sideways.',cls:'Working V8',mass:2240,hcg:.66,T:880,red:5400,gears:[2.9,1.95,1.38,1.0],fin:3.8,fs:0,lock:.7,k:[44e3,40e3],c:[4300,4100],arb:[20e3,7e3],trav:[.16,.17],wd:.53,Cl:0,Cd:1.0},
 skarn:{z100:5.4,name:'Skarn Dune',year:1983,blurb:'A cage, two seats and a lot of spring. Hates tarmac, forgives everything else.',cls:'Desert buggy',mass:740,hcg:.55,T:300,red:7600,gears:[3.1,2.1,1.52,1.16],fin:4.5,fs:0,lock:.75,k:[15e3,19e3],c:[1900,2250],arb:[5e3,2e3],trav:[.28,.30],wd:.42,Cl:0,Cd:.85},
 dozy:{z100:4.4,name:'Dozy',year:1976,blurb:'Ninety-nine flavours, four driven wheels. Press H for the jingle.',cls:'Ice cream van',mass:1480,hcg:.68,T:560,red:7000,gears:[3.2,2.15,1.55,1.2,.96],fin:4.4,fs:.45,lock:.75,lag:.5,k:[38e3,37e3],c:[3500,3400],arb:[24e3,21e3],trav:[.15,.16],wd:.53,Cl:0,Cd:1.15},
 lumen:{z100:3.4,name:'Lumen',year:2031,blurb:'No gears, no pipes, no noise to speak of. Nobody knows who left it here.',cls:'Electric prototype',mass:1420,hcg:.37,T:720,red:12000,gears:[1.8],fin:4.4,fs:.4,lock:.75,ev:1,k:[36e3,34e3],c:[3500,3300],arb:[16e3,14e3],trav:[.13,.14],wd:.5,Cl:.35,Cd:.45}
};
for(const k in CARS){CARS[k].key=k;Object.assign(CARS[k],SHAPES[k])}
export const ORDER=['kestrel','sorano','orrin','juno','corvo','solenne','calder','zest','pip','halvard','merle','bastion'];
export const defaultTune=s=>({pf:24,pr:24,ride:0,spring:1,damp:1,arbF:1,arbR:1,bias:.62,lock:s.lock,gear:1,tc:.3});
