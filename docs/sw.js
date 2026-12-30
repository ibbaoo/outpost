const name='outpost-5d0b4651915e83';
const files=["./Inter-LICENSE.txt","./SpaceGrotesk-LICENSE.txt","./icon-180.png","./icon-192.png","./icon-512.png","./icon.svg","./index.html","./manifest.webmanifest","./assets/index-Br8AsiPf.css","./assets/index-DACRVXHk.js","./assets/inter-cyrillic-ext-wght-normal-BG0jYTdU.woff2","./assets/inter-cyrillic-wght-normal-D0yUc97B.woff2","./assets/inter-extra-wght-normal-CwWlnjR_.woff2","./assets/inter-greek-ext-wght-normal-C3crNfvN.woff2","./assets/inter-greek-wght-normal-BtSaepdR.woff2","./assets/inter-latin-ext-wght-normal-DZcvxkTI.woff2","./assets/inter-latin-wght-normal-CPo4TwZS.woff2","./assets/inter-vietnamese-wght-normal-DKY3fCyw.woff2","./assets/space-grotesk-extra-wght-normal-CZJguV8t.woff2","./assets/space-grotesk-latin-ext-wght-normal-CwwjJ0q8.woff2","./assets/space-grotesk-latin-wght-normal-CpTllTKm.woff2","./assets/space-grotesk-vietnamese-wght-normal-Q4axs9cL.woff2"];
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
});