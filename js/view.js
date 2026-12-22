// Phones and tablets always play in landscape. If the screen is upright, the whole page is laid out sideways and turned a
// quarter, so it works even with rotation locked. Everything else asks VIEW for the size of the screen and where a finger is.
(()=>{const coarse=matchMedia('(pointer:coarse)'),sheets=[...document.querySelectorAll('style')].map(e=>[e,e.textContent]),V=window.VIEW={w:innerWidth,h:innerHeight,rot:false,mob:false};
  // the same styles, read for a screen on its side
  const swap=(a,b)=>s=>s===a?b:a,side={left:'top',top:'right',right:'bottom',bottom:'left'};
  const turn=t=>t.replace(/(\d*\.?\d+)v([wh])\b/g,(m,n,u)=>n+'v'+(u==='w'?'h':'w')).replace(/@media[^{]*/g,q=>q.replace(/width|height/g,swap('width','height')).replace(/portrait|landscape/g,swap('portrait','landscape'))).replace(/safe-area-inset-(\w+)/g,(m,s)=>'safe-area-inset-'+side[s]);
  let was=false;
  V.update=()=>{const W=innerWidth,H=innerHeight,b=document.body,typing=document.activeElement?.type==='text';V.mob=coarse.matches;V.rot=V.mob&&(typing&&was?true:H>W);V.w=V.rot?H:W;V.h=V.rot?W:H;V.pw=W;
    if(V.rot!==was){was=V.rot;for(const[e,t]of sheets)e.textContent=V.rot?turn(t):t}
    b.classList.toggle('mob',V.mob);Object.assign(b.style,V.rot?{position:'absolute',left:W+'px',top:0,width:H+'px',height:W+'px',transformOrigin:'0 0',transform:'rotate(90deg)'}:{position:'',left:'',top:'',width:'',height:'',transformOrigin:'',transform:''});
    document.documentElement.style.setProperty('--k',Math.max(.78,Math.min(1.5,V.h/390,V.w/720)).toFixed(3))};
  V.pt=e=>V.rot?[e.clientY,V.pw-e.clientX]:[e.clientX,e.clientY];
  V.rect=el=>{const r=el.getBoundingClientRect();return V.rot?{left:r.top,top:V.pw-r.right,width:r.height,height:r.width}:{left:r.left,top:r.top,width:r.width,height:r.height}};
  V.update();addEventListener('resize',V.update);coarse.addEventListener?.('change',()=>dispatchEvent(new Event('resize')))})();
