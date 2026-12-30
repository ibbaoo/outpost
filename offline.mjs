import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("docs", { recursive: true, withFileTypes: true })
  .filter((x) => x.isFile())
  .map(
    (x) =>
      "./" + x.parentPath.replace(/^docs\/?/, "") + (x.parentPath === "docs" ? "" : "/") + x.name,
  );
const hash = createHash("sha256");
hash.update(readFileSync("offline.mjs"));
files.forEach((f) => hash.update(readFileSync("docs/" + f)));
writeFileSync("docs/.nojekyll", "");
writeFileSync(
  "docs/sw.js",
  `const name='outpost-${hash.digest("hex").slice(0, 14)}';
const files=${JSON.stringify(files)};
self.addEventListener('install',e=>e.waitUntil((async()=>{const cache=await caches.open(name);await cache.addAll(files.map(f=>new Request(f,{cache:'reload'})));await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const n of await caches.keys()) if(n.startsWith('outpost-') && n!==name)await caches.delete(n);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return;
 e.respondWith((async()=>{
   const c=await caches.open(name);
   if(e.request.mode==='navigate'){
     try{
       const latest=await fetch(e.request,{cache:'no-cache',signal:AbortSignal.timeout(4000)});
       if(latest.ok)return latest;
     }catch{}
     return (await c.match('./index.html',{ignoreVary:true}))||Response.error();
   }
   return (await c.match(e.request,{ignoreSearch:true,ignoreVary:true}))||fetch(e.request);
 })())
});`,
);
