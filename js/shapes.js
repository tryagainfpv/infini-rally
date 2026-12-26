// Design sheets for the cars drawn in code: the barn finds (js/secret.js). The rally cars are Blender models, see js/models.js. Metres, origin on the ground between the axles, +z forward.
// belt: top edge of the side, nose to tail. rf: roof centreline from screen header to backlight header.
// nose/tail: fascia profile as [height, metres ahead of/behind the datum]. sw/swR: how far the corners sweep back.
// sec: tuck (sill tumble-in), top (shoulder roll), cr (height of the feature line, 0-1), sc (door scallop depth), rise (feature line climb).
// win: glass breaks along the side, screen to tail. front/rear: details as [m mirrored | c central, colour, stand-off, points u,y...], u is a fraction of half width.
// Colours: k black, g graphite, c chrome, w lit white, y lit warm, r lit red, a lit amber, R dark red lens, b body, p accent, s smoked lens.
import {SHEETS} from './secret.js';
export const SHAPES={};

// ---- lamps. Each one is a four-cornered housing [inner top, inner bottom, outer bottom, outer top]; the distance across runs
// 0..1 from the centre line to the corner of the car, then on down the wing in metres, so a lamp can wrap the corner.
export const cell=q=>(s,t)=>{const m=(a,b,k)=>a+(b-a)*k,L=[m(q[2],q[0],t),m(q[3],q[1],t)],R=[m(q[4],q[6],t),m(q[5],q[7],t)];return[m(L[0],R[0],s),m(L[1],R[1],s)]};
const box=(c,col,o,s0,t0,s1,t1,k=0)=>['m',col,o,...c(s0,t1),...c(s0+k,t0),...c(s1+k,t0),...c(s1,t1)];
export const HEAD={
  twin:c=>[box(c,'g',.008,.05,.10,.70,.72,-.02),box(c,'w',.013,.09,.20,.30,.66,-.02),box(c,'w',.013,.38,.20,.60,.66,-.02),box(c,'w',.013,.06,.80,.93,.93),box(c,'a',.013,.76,.16,.93,.62)],
  bars:c=>[box(c,'g',.008,.04,.08,.80,.92),box(c,'w',.013,.05,.60,.80,.90),box(c,'w',.013,.05,.12,.80,.42),box(c,'a',.013,.85,.12,.96,.90)],
  hook:c=>[box(c,'g',.008,.28,.12,.88,.70,-.02),box(c,'w',.013,.34,.22,.60,.70,-.03),box(c,'w',.013,.05,.80,.95,.94),box(c,'w',.013,.05,.12,.20,.80,.02),box(c,'a',.013,.68,.20,.90,.60)],
  tri:c=>[box(c,'g',.008,.04,.26,.80,.92),...[0,1,2].map(i=>box(c,'w',.013,.07+i*.24,.38,.25+i*.24,.84)),box(c,'w',.013,.05,.07,.95,.20),box(c,'a',.013,.83,.34,.95,.86)],
  soft:c=>[box(c,'g',.008,.05,.12,.94,.88),box(c,'w',.013,.10,.18,.46,.82,-.02),box(c,'c',.013,.52,.22,.70,.78),box(c,'a',.013,.76,.20,.92,.80)]};
export const TAIL={
  hook:c=>[box(c,'R',.008,.04,.08,.96,.92),box(c,'r',.013,.06,.70,.95,.90),box(c,'r',.013,.72,.12,.95,.70),box(c,'a',.013,.36,.18,.66,.50),box(c,'w',.013,.10,.18,.30,.50)],
  rows:c=>[box(c,'R',.008,.03,.06,.97,.94),box(c,'r',.013,.05,.56,.95,.90),box(c,'r',.013,.40,.10,.95,.42),box(c,'w',.013,.05,.10,.20,.42),box(c,'a',.013,.23,.10,.37,.42)],
  bar:c=>[box(c,'R',.008,.03,.08,.97,.92),box(c,'r',.013,.04,.54,.96,.88),box(c,'a',.013,.50,.14,.72,.42),box(c,'r',.013,.75,.14,.96,.42),box(c,'w',.013,.30,.14,.46,.42)],
  tall:c=>[box(c,'R',.008,.05,.03,.95,.97),box(c,'r',.013,.09,.66,.91,.94),box(c,'a',.013,.09,.44,.91,.60),box(c,'w',.013,.09,.28,.91,.38),box(c,'r',.013,.09,.06,.91,.23)]};
// The corners of the nose and tail must turn in ahead of the wheel opening: short overhangs get a tighter corner and a little more length
Object.assign(SHAPES,SHEETS);for(const k in SHAPES){const s=SHAPES[k];if(s.open)continue;const nf=Math.min(...s.nose.map(n=>n[1])),nr=Math.min(...s.tail.map(n=>n[1])),f=.065-(s.zF+nf-(s.fa+s.arch+.02)-s.sw),r=.065-(-(s.zR-nr)+(s.ra-s.arch-.02)-s.swR);if(f>0){const a=Math.min(.07,f*.45);s.zF+=a;s.sw-=f-a}if(r>0){const a=Math.min(.06,r*.45);s.zR-=a;s.swR-=r-a}}
