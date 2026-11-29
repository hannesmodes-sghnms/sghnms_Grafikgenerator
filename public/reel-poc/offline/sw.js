// Populated only by prepare-pages; never use this unbuilt template as a release.
const PACK = null; // OFFLINE_PACK_MARKER
const PREFIX="sghnms-reel-offline-poc-";
if(!PACK)throw Error("Offline package not built");
const CACHE=PREFIX+PACK.version;
const urls=new Map(PACK.assets.map(a=>[new URL(a.path,self.registration.scope).href,a]));
const entry=new URL("./index.html",self.registration.scope).href;
const scope=new URL(self.registration.scope);
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 try{
  for(const [url,a] of urls){
   const r=await fetch(url,{cache:"no-store",credentials:"omit"});
   if(!r.ok||r.redirected)throw Error("Offline asset HTTP "+r.status+" "+a.path);
   const b=await r.clone().arrayBuffer();
   if(b.byteLength!==a.bytes||await digest(b)!==a.sha256)throw Error("Offline asset mismatch "+a.path);
   await cache.put(url,r);
  }
 }catch(e){await caches.delete(CACHE);throw e;}
 // No skipWaiting: an existing controlled tab keeps its complete previous version.
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener("message",e=>{
 if(!["status","repair"].includes(e.data?.type)||!e.ports[0])return;
 e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  if(e.data.type==="repair"){try{for(const [url,a] of urls){if(await c.match(url))continue;const r=await fetch(url,{cache:"no-store",credentials:"omit"});if(!r.ok||r.redirected)throw Error("Offline repair HTTP "+r.status);const b=await r.clone().arrayBuffer();if(b.byteLength!==a.bytes||await digest(b)!==a.sha256)throw Error("Offline repair mismatch");await c.put(url,r);}}catch(error){e.ports[0].postMessage({error:String(error.message||error)});return;}}
  const keys=await c.keys(),present=new Set(keys.map(k=>k.url));
  e.ports[0].postMessage({version:PACK.version,assets:urls.size,bytes:PACK.assets.reduce((n,a)=>n+a.bytes,0),complete:[...urls.keys()].every(u=>present.has(u))});
 })());
});
self.addEventListener("fetch",e=>{
 const r=e.request;if(r.method!=="GET")return;
 const u=new URL(r.url);if(u.origin!==scope.origin)return;
 let key=u.href;
 if(r.mode==="navigate"&&(u.pathname===scope.pathname||u.pathname===scope.pathname+"index.html"))key=entry;
 else if(urls.has(u.origin+u.pathname))key=u.origin+u.pathname;
 if(!urls.has(key))return;
 e.respondWith(caches.open(CACHE).then(async c=>await c.match(key)||new Response("Offline-Paket unvollständig; online neu bereitstellen",{status:503})));
});
