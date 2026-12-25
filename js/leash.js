// Keeps a race on its road. Sliding wide is fine, and so is a scramble back. Drive off across country and you get a warning
// and a few seconds to turn round, then the car goes back to where it left. Also catches a short cut that rejoins further on.
export const WIDE=20,FAR=65,GRACE=5;
export class Leash{
  constructor(){this.clear()}
  clear(){this.i=null;this.t=0;this.warn=false;this.d=0;this.away=false}
  // off: metres from the middle of the road, i: nearest point on the route, s(i): metres along it, v: speed. Says 'back' when time is up
  tick(dt,off,i,s,v){
    if(this.i===null){this.i=i;return}
    if(off<9){ // on the road, or its verge
      if(this.away&&s(i)-s(this.i)>this.d*1.5+45){this.clip=true;return'back'}
      this.i=i;this.t=0;this.warn=false;this.d=0;this.away=false;return}
    this.away=true;this.d+=v*dt;
    if(off>WIDE||this.warn&&off>WIDE-5){this.warn=true;this.t+=dt*(off>FAR?3:1);if(this.t>=GRACE){this.clip=false;return'back'}}
    else{this.warn=false;this.t=Math.max(0,this.t-dt*2)}}
  get left(){return Math.max(1,Math.ceil(GRACE-this.t))}
}
