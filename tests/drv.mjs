import fs0 from 'fs';fs0.mkdirSync(new URL('./out/',import.meta.url),{recursive:true});
// Serves the game and opens it in a headless Chrome. Set CHROME to your browser's path if it is somewhere else.
import {chromium} from 'playwright-core';import http from 'http';import fs from 'fs';import path from 'path';
const root=new URL('..',import.meta.url).pathname,ty={'.html':'text/html','.js':'text/javascript','.css':'text/css'};
export const srv=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0].replace(/\/$/,'/index.html'));if(!fs.existsSync(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':ty[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});r.end(fs.readFileSync(f))}).listen(0);
export const base=()=>'http://localhost:'+srv.address().port;
export const launch=async()=>{const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox']});return b};
export const page=async(ctx,url,init)=>{const p=await ctx.newPage();p.on('console',m=>{if(!/GPU stall|GL Driver/.test(m.text()))console.log('['+m.type()+']',m.text().slice(0,900))});p.on('pageerror',e=>console.log('ERR',e.stack?.slice(0,700)));await p.route(/googleapis|gstatic/,r=>r.abort());if(init)await p.addInitScript(init);await p.goto(base()+url);return p};
