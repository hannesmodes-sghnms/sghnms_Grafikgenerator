// Build-generated immutable resource allowlist. No local media or data exports in CacheStorage.
const PACK = null; // APPLICATION_PACK_MARKER
const PREFIX="sghnms-reels-app-";
if(!PACK)throw Error("Application offline package not built");
const CACHE=PREFIX+PACK.version,scope=new URL(self.registration.scope),entry=new URL("index.html",scope).href;
const urls=new Map(PACK.assets.map(a=>[new URL(a.path,scope).href,a]));
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");
async function verified(url,a){
 const response=await fetch(url,{cache:"no-store",credentials:"omit"});
 if(!response.ok||response.redirected)throw Error("Offline-Ressource HTTP "+response.status+" "+a.path);
 const bytes=await response.clone().arrayBuffer();
 if(bytes.byteLength!==a.bytes||await digest(bytes)!==a.sha256)throw Error("Offline-Ressource stimmt nicht mit Version überein: "+a.path);
 return response;
}
async function status(){
 const c=await caches.open(CACHE),keys=new Set((await c.keys()).map(k=>k.url));
 return {version:PACK.version,assets:urls.size,bytes:PACK.assets.reduce((n,a)=>n+a.bytes,0),complete:[...urls.keys()].every(u=>keys.has(u))};
}
self.addEventListener("install",e=>e.waitUntil((async()=>{
 // Never overwrite an existing complete same-version pack; reinstallation may reuse it.
 const existing=await caches.has(CACHE);
 if(existing&&(await status()).complete)return;
 const cache=await caches.open(CACHE);
 try{for(const [url,a] of urls)await cache.put(url,await verified(url,a));}
 catch(error){if(!existing)await caches.delete(CACHE);throw error;}
 // No skipWaiting. Active clients retain their prior complete version until all close.
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener("message",e=>{
 if(!e.ports[0]||!["status","repair"].includes(e.data?.type))return;
 const clientUrl=e.source?.url?new URL(e.source.url):null;
 if(!clientUrl||clientUrl.origin!==scope.origin||!clientUrl.pathname.startsWith(scope.pathname))return;
 e.waitUntil((async()=>{try{
  if(e.data.type==="repair"){
   const c=await caches.open(CACHE);
   for(const [url,a] of urls)if(!await c.match(url))await c.put(url,await verified(url,a));
  }
  e.ports[0].postMessage(await status());
 }catch(error){e.ports[0].postMessage({error:String(error.message||error)});}})());
});
self.addEventListener("fetch",e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=="GET"||u.origin!==scope.origin)return;
 let key=u.href;
 if(r.mode==="navigate"&&(u.pathname===scope.pathname||u.pathname===scope.pathname+"index.html"))key=entry;
 // Preserve exact flag semantics: cached HTML runs entry.js against actual location.search.
 if(!urls.has(key))return;
 e.respondWith(caches.open(CACHE).then(async c=>await c.match(key)||new Response("Offline-Paket unvollständig. Online neu bereitstellen.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}})));
});
