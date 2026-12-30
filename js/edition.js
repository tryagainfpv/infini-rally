// Which edition of the game this is, and its version. This one is for GitHub and for trying things out. The itch.io packages carry a copy of
// this file with their own values in it, written when they are packed.
export const VERSION='1.0.0',
  EDITION='demo',  // web, full (the itch.io downloads) or demo (plays on the itch.io page)
  PLATFORM='',    // windows, mac or linux in the downloads
  EXTRA=["pip", "solenne"],       // cars that are there from the start, besides the first one
  // where to buy it. Empty: not for sale yet, and the buttons for it stay away
  STORE='',LATEST='https://onedadstudios.com/infini-rally/version.json';
export const DEMO=EDITION==='demo';
const num=v=>typeof v==='string'&&/^\d{1,4}(\.\d{1,4}){1,3}$/.test(v)?v.split('.').map(Number):null;
// is version a newer than b? Anything that does not read as a version is not
export const newer=(a,b)=>{const p=num(a),q=num(b);if(!p||!q)return false;for(let i=0;i<4;i++){const d=(p[i]||0)-(q[i]||0);if(d)return d>0}return false};
// the newest version for this system, if there is one after this. A small file on the studio's site says so: {"windows":"1.0.1","mac":"1.0.0",...}.
// Without a connection, or with anything odd in the file, nothing is said. Nothing about the player is sent
export async function update(){if(EDITION!=='full'||!PLATFORM)return null;try{const c=new AbortController,t=setTimeout(()=>c.abort(),8000),r=await fetch(LATEST+'?'+Math.floor(Date.now()/6e5),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:c.signal});clearTimeout(t);if(!r.ok)return null;const s=await r.text();if(s.length>2000)return null;const v=JSON.parse(s)?.[PLATFORM];return newer(v,VERSION)?v:null}catch(e){return null}}
