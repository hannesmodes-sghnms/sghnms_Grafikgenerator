const CACHE_PREFIX = "sghnms-generator-";
const BUILD_VERSION = "development";
const APP_CACHE = `${CACHE_PREFIX}app-${BUILD_VERSION}`;
const DATA_CACHE = `${CACHE_PREFIX}data-v1`;

const scopedUrl = (path) =>
  new URL(path, self.location.href).href;

const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./root-entry.js",
  "./app.js",
  "./story-format.js",
  "./pwa.js",
  "./manifest.json",
  "./vendor/sg-fonts/v2/edosz.ttf",
  "./assets/app/favicon-48.png",
  "./assets/app/apple-touch-icon.png",
  "./assets/app/icon-192.png",
  "./assets/app/icon-512.png",
  "./assets/app/icon-512-maskable.png"
].map(scopedUrl);


// Reel application resources share this worker but not the graphics cache.
// The manifest is embedded at build time; a normal visit never downloads the pack.
const REEL_PACK = null; // APPLICATION_PACK_MARKER
const REEL_PREFIX="sghnms-reels-app-",rootScope=new URL(self.registration.scope);
const reelRoot=new URL("reels/",rootScope),reelEntry=new URL("index.html",reelRoot).href;
const reelCache=REEL_PACK?REEL_PREFIX+REEL_PACK.version:null;
const reelUrls=new Map((REEL_PACK?.assets||[]).map(a=>[new URL(a.path,reelRoot).href,a]));
const readyKey=new URL(".offline-ready",reelRoot).href;
const exactReel=u=>{const f=u.searchParams.getAll("reel");return f.length===1&&f[0]==="true";};
const isReelPage=u=>u.origin===rootScope.origin&&(u.pathname===reelRoot.pathname||u.pathname===reelRoot.pathname+"index.html");
const isFlaggedRoot=u=>u.origin===rootScope.origin&&(u.pathname===rootScope.pathname||u.pathname===rootScope.pathname+"index.html")&&exactReel(u);
const isReelClient=u=>(isReelPage(u)&&exactReel(u))||isFlaggedRoot(u);
const isReelInferenceWorker=u=>u.origin===rootScope.origin&&["media/person-worker.js","media/depth-worker.js"].some(p=>u.pathname===new URL(p,reelRoot).pathname);
const isInferenceResource=u=>u.pathname.startsWith(new URL("../vendor/reel-depth/v1/",reelRoot).pathname)||u.pathname.startsWith(new URL("../reel-poc/depth/",reelRoot).pathname)||u.pathname.startsWith(new URL("../vendor/reel-person/v1/",reelRoot).pathname)||u.pathname===new URL("../reel-poc/crop/person-core.js",reelRoot).pathname||u.pathname===new URL("../reel-poc/crop/person-worker.js",reelRoot).pathname;
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),v=>v.toString(16).padStart(2,"0")).join("");
async function verifiedReel(url,a){
 const response=await fetch(url,{cache:"no-store",credentials:"omit"});
 if(!response.ok||response.redirected)throw Error("Reel-Ressource HTTP "+response.status+" "+a.path);
 const bytes=await response.clone().arrayBuffer();
 if(bytes.byteLength!==a.bytes||await digest(bytes)!==a.sha256)throw Error("Reel-Ressource passt nicht zur Version: "+a.path);
 return response;
}
async function reelStatus(){
 if(!REEL_PACK)return {version:null,complete:false,provisioned:false,assets:0,bytes:0};
 if(!await caches.has(reelCache))return {version:REEL_PACK.version,complete:false,provisioned:false,assets:reelUrls.size,bytes:REEL_PACK.assets.reduce((n,a)=>n+a.bytes,0)};
 const c=await caches.open(reelCache),keys=new Set((await c.keys()).map(k=>k.url)),provisioned=keys.has(readyKey);
 return {version:REEL_PACK.version,assets:reelUrls.size,bytes:REEL_PACK.assets.reduce((n,a)=>n+a.bytes,0),provisioned,complete:provisioned&&[...reelUrls.keys()].every(u=>keys.has(u))};
}
let provisioning=null;
function provisionReel(){
 if(!REEL_PACK)return Promise.reject(Error("Reel-Offline-Paket nicht gebaut."));
 if(provisioning)return provisioning;
 provisioning=(async()=>{
  const existing=await reelStatus();if(existing.complete)return existing;
  const c=await caches.open(reelCache);
  try{
   for(const [url,a] of reelUrls)if(!await c.match(url))await c.put(url,await verifiedReel(url,a));
   await c.put(readyKey,new Response(REEL_PACK.version));
   return await reelStatus();
  }catch(e){if(!existing.provisioned)await caches.delete(reelCache);throw e;}
 })().finally(()=>{provisioning=null;});
 return provisioning;
}
async function previouslyProvisioned(){
 for(const key of await caches.keys())if(key.startsWith(REEL_PREFIX)){
  const c=await caches.open(key);if(await c.match(readyKey))return true;
 }
 return false;
}
// A flagged root is a dedicated Reel Studio page and shares this worker with graphics.
 // Treat it conservatively as a production window, including older clients.
async function canAutoActivateGraphics(){
 const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
 return !windows.some(c=>{const u=new URL(c.url);return u.href.startsWith(rootScope.href)&&(isReelClient(u)||isReelPage(u)||u.pathname.startsWith(new URL("reel-poc/",rootScope).pathname));});
}
self.addEventListener("message",e=>{
 if(e.data?.type!=="graphics-update-activate")return;
 const u=e.source?.url?new URL(e.source.url):null;
 if(!u||!u.href.startsWith(rootScope.href)||isReelClient(u)||isReelPage(u))return;
 e.waitUntil((async()=>{if(await canAutoActivateGraphics())await self.skipWaiting();})());
});
// Manual activation is allowed only from the sole open generator window.
self.addEventListener("message",e=>{
 if(e.data?.type!=="reel-update-activate"||!e.ports[0])return;
 const port=e.ports[0];
 e.waitUntil((async()=>{
  try{
   const source=e.source,u=source?.url?new URL(source.url):null;
   if(!u||!isReelClient(u)||source.frameType==="nested")throw Error("Update nur aus dem Reelgenerator möglich.");
   const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
   const others=windows.filter(c=>c.id!==source.id&&c.frameType!=="nested"&&c.url.startsWith(rootScope.href));
   if(others.length)throw Error("Bitte zuerst alle anderen Generator-Tabs und PWA-Fenster schließen.");
   port.postMessage({ok:true});
   await self.skipWaiting();
  }catch(error){port.postMessage({error:String(error.message||error)});}
 })());
});
self.addEventListener("message",e=>{
 if(!e.ports[0]||!["reel-pack-status","reel-pack-provision"].includes(e.data?.type))return;
 const u=e.source?.url?new URL(e.source.url):null;
 if(!u||!isReelClient(u))return;
 e.waitUntil((async()=>{try{e.ports[0].postMessage(e.data.type==="reel-pack-provision"?await provisionReel():await reelStatus());}
 catch(error){e.ports[0].postMessage({error:String(error.message||error)});}})());
});
const unavailable=()=>new Response("Reel-Ressource nicht verfügbar. Online neu öffnen oder Offline-Paket reparieren.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
async function reelResponse(key){
 const asset=reelUrls.get(key);if(!asset)return unavailable();
 const s=await reelStatus();
 if(s.provisioned){const c=await caches.open(reelCache);return await c.match(key)||unavailable();}
 // Before opt-in provisioning, online use is allowed but never populate the Reel cache.
 try{return await verifiedReel(key,asset);}catch{return unavailable();}
}

self.addEventListener("install", (event) => {
  event.waitUntil((async()=>{
    const existed=await caches.has(APP_CACHE);
    try {
      await (await caches.open(APP_CACHE)).addAll(APP_SHELL.map(url=>new Request(url,{cache:"reload"})));
      // Upgrade an explicitly provisioned pack as part of the same candidate.
      // No new Reel downloads for graphics-only installations.
      if(REEL_PACK&&await previouslyProvisioned())await provisionReel();
    } catch(error) {
      if(!existed)await caches.delete(APP_CACHE);
      throw error;
    }
    // Graphics-only installations adopt a complete new build immediately.
    // Never force a shared-worker change while a Reel or PoC window is open.
    if(await canAutoActivateGraphics())await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith(CACHE_PREFIX) &&
                ![APP_CACHE, DATA_CACHE].includes(key)
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(async()=>{if(REEL_PACK&&(await reelStatus()).complete){for(const key of await caches.keys())if(key.startsWith(REEL_PREFIX)&&key!==reelCache)await caches.delete(key);}})
      .then(() => self.clients.claim())
  );
});

async function networkFirst(request, cacheName, fallbackUrl = null) {
  const cache = await caches.open(cacheName);

  try {
    const response = await fetch(request, {
      cache: "no-store"
    });

    if (response.ok) {
      await cache.put(
        request,
        response.clone()
      );
    }

    return response;
  } catch (error) {
    const cached =
      await cache.match(request);

    if (cached) {
      return cached;
    }

    if (fallbackUrl) {
      const fallback =
        await caches
          .open(APP_CACHE)
          .then((appCache) =>
            appCache.match(
              scopedUrl(fallbackUrl)
            )
          );

      if (fallback) {
        return fallback;
      }
    }

    throw error;
  }
}

async function staleWhileRevalidate(request) {
  const cache =
    await caches.open(
      APP_CACHE
    );

  const cached =
    await cache.match(
      request
    );

  const refresh =
    fetch(request)
      .then(async (response) => {
        if (response.ok) {
          await cache.put(
            request,
            response.clone()
          );
        }

        return response;
      })
      .catch(() => null);

  return (
    cached ||
    (await refresh) ||
    Response.error()
  );
}

self.addEventListener("fetch", (event) => {
  const request =
    event.request;

  if (
    request.method !== "GET"
  ) {
    return;
  }

  const url =
    new URL(
      request.url
    );

  if (
    url.origin !==
    self.location.origin
  ) {
    return;
  }

  // Reel catalog and explicitly requested match-detail reads must never
  // write raw responses into graphics DATA_CACHE.
  if (request.cache==="no-store" && request.credentials==="omit" &&
      !url.search && ([ "/sghnms_analytics/data/matches.json","/sghnms_analytics/data/standings.json","/sghnms_analytics/data/coverage.json","/sghnms_analytics/data/quality.json","/sghnms_analytics/data/upcoming-team-matches.json","/sghnms_analytics/data/upcoming-matches.json","/sghnms_analytics/data/senior-match-flows.json"].includes(url.pathname)||/^\/sghnms_analytics\/data\/match-analytics\/\d{1,20}\.json$/.test(url.pathname))) {
    return;
  }
  // Only application navigation or requests from that application use the Reel allowlist.
  // Shared fonts/icons requested by graphics still use the original graphics caching path.
  if (request.mode === "navigate" && isReelPage(url)) {
    if(REEL_PACK){event.respondWith(reelResponse(reelEntry));return;}
  }
  if (REEL_PACK && reelUrls.has(url.href)) {
    event.respondWith((async()=>{
      const client=event.clientId?await self.clients.get(event.clientId):null;
      const from=client?.url?new URL(client.url):null;
      if(from&&(isReelClient(from)||isReelInferenceWorker(from)))return reelResponse(url.href);
      // Some engines omit clientId on dedicated worker module/dependency fetches.
      // Restrict the fallback to version-pinned inference resources and only the active pack.
      if(!from&&isInferenceResource(url)&&(await reelStatus()).provisioned)return reelResponse(url.href);
      if(from&&isReelPage(from))return reelResponse(url.href);
      return networkFirst(request,APP_CACHE);
    })());
    return;
  }
  if (
    request.mode === "navigate"
  ) {
    event.respondWith(
      networkFirst(
        request,
        APP_CACHE,
        "./index.html"
      )
    );

    return;
  }

  const isDynamicData =
    url.pathname.includes("/data/") ||
    (
      url.pathname.endsWith(".json") &&
      !url.pathname.endsWith("/manifest.json")
    );

  if (isDynamicData) {
    event.respondWith(
      networkFirst(
        request,
        DATA_CACHE
      )
    );

    return;
  }

  // Layout, modules, fonts and artwork must not be served stale online.
  // The versioned cache remains available as an offline fallback.
  event.respondWith(networkFirst(request,APP_CACHE));
});
