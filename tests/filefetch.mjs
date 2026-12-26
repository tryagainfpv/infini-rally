// lets the game's modules read their files when they run in Node
import fs from 'fs';const f=globalThis.fetch;globalThis.fetch=async(u,o)=>String(u).startsWith('file:')?new Response(fs.readFileSync(new URL(u))):f(u,o);
