const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),dir="/reel-poc/offline/",prefix="sghnms-reel-offline-poc-";
const v1=JSON.parse(fs.readFileSync(path.join(root,dir,"pack.json"),"utf8"));
const sha=b=>createHash("sha256").update(b).digest("hex");
const index=fs.readFileSync(path.join(root,dir,"index.html"),"utf8"),worker=fs.readFileSync(path.join(root,dir,"sw.js"),"utf8");
const css=fs.readFileSync(path.join(root,dir,"offline.css"));
const css2=Buffer.concat([css,Buffer.from("\n/* CI lifecycle version two */\n")]);
const v2={version:sha(Buffer.concat([Buffer.from(v1.version),css2])).slice(0,20),assets:v1.assets.map(a=>({...a}))};
const index2=Buffer.from(index.replace('content="'+v1.version+'"','content="'+v2.version+'"'));
for(const [name,bytes] of [["index.html",index2],["offline.css",css2]]){const a=v2.assets.find(a=>a.path===name);assert.ok(a);a.bytes=bytes.length;a.sha256=sha(bytes);}
assert.notEqual(v1.version,v2.version);assert.ok(worker.includes(JSON.stringify(v1)));
const worker2=worker.replace(JSON.stringify(v1),JSON.stringify(v2));
let served=1,corrupt=false,hits=[],external=[],errors=[];
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript",".json":"application/json",".wasm":"application/wasm",".png":"image/png",".ttf":"font/ttf"};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));
 hits.push(u.pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");res.setHeader("Cache-Control","no-store");
 if(served===2){
  if(u.pathname===dir+"sw.js")return res.end(worker2);
  if(u.pathname===dir+"pack.json")return res.end(JSON.stringify(v2));
  if([dir,dir+"index.html"].includes(u.pathname))return res.end(index2);
  if(u.pathname===dir+"offline.css")return res.end(corrupt?Buffer.concat([css2,Buffer.from("bad")]):css2);
 }
 const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);
});
const log=(k,v)=>console.log(k,JSON.stringify(v));
async function main(){
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const port=server.address().port,origin="http://127.0.0.1:"+port,url=origin+dir+"?reel=true";
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const c=await b.newContext({acceptDownloads:true});
  c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(new URL(r.url()).origin);});
  const newPage=async()=>{const p=await c.newPage();p.on("pageerror",e=>errors.push(e.message));return p;};
  const observer=await newPage();await observer.goto(origin+"/reel-poc/encoding/");
  await observer.evaluate(async()=>{await navigator.serviceWorker.register("/sw.js");await navigator.serviceWorker.ready;});
  await observer.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith("/sw.js"));
  const keys=()=>observer.evaluate(()=>caches.keys());
  const rootKeys=(await keys()).filter(k=>k.startsWith("sghnms-generator-"));assert.ok(rootKeys.length);
  const marker=origin+"/ci-other-project-marker";await observer.evaluate(async marker=>{const cache=await caches.open("ci-unrelated-project");await cache.put(marker,new Response("preserve"));},marker);
  const p=await newPage();await p.goto(url);await p.locator("#lab").waitFor();
  await p.locator("#install").click();await p.waitForFunction(()=>document.getElementById("pack").textContent.startsWith("Offline-Paket vollständig")&&!document.getElementById("install").disabled,{},{timeout:150000});
  const status=page=>page.evaluate(()=>new Promise((resolve,reject)=>{const m=new MessageChannel(),timer=setTimeout(()=>reject(Error("status timeout")),10000);m.port1.onmessage=e=>{clearTimeout(timer);m.port1.close();resolve(e.data);};navigator.serviceWorker.controller.postMessage({type:"status"},[m.port2]);}));
  const version=page=>page.locator('meta[name="reel-pack"]').getAttribute("content");
  assert.equal(await version(p),v1.version);assert.equal((await status(p)).version,v1.version);
  const png=await p.evaluate(()=>{const x=document.createElement("canvas");x.width=320;x.height=480;const g=x.getContext("2d");g.fillStyle="#20385b";g.fillRect(0,0,320,480);g.fillStyle="#cf3d48";g.fillRect(20,50,100,150);return x.toDataURL().split(",")[1];});
  await p.locator("#photo").setInputFiles({name:"synthetic.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  await p.waitForFunction(()=>!document.getElementById("save").disabled);await p.locator("#title").fill("Lifecycle original");await p.locator("#save").click();
  await p.waitForFunction(()=>document.getElementById("status").textContent==="Projekt lokal gespeichert."&&!document.getElementById("save").disabled);
  const id=await p.locator("#projects").inputValue();assert.ok(id);
  const record=page=>page.evaluate(async id=>{const {getProject,listProjects}=await import("/reel-poc/offline/store.js"),r=await getProject(id);return {count:(await listProjects()).length,title:r.title,schema:r.schema,mode:r.mode,strength:r.strength,bytes:r.photo.size,sha:Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await r.photo.arrayBuffer())),b=>b.toString(16).padStart(2,"0")).join("")};},id);
  const saved=await record(p);assert.equal(saved.count,1);assert.equal(saved.sha,sha(Buffer.from(png,"base64")));
  log("V1", {pack:await status(p),record:saved,rootKeys});
  // Failed update must not activate or remove old assets.
  served=2;corrupt=true;
  const trigger=page=>page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration("./");if(!r?.active)throw Error("Missing active registration");const found=new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("updatefound timeout")),30000);r.addEventListener("updatefound",()=>{clearTimeout(timer);const w=r.installing;if(!w)return reject(Error("Missing installing worker"));const check=()=>{if(["installed","redundant","activated"].includes(w.state)){w.removeEventListener("statechange",check);resolve(w.state);}};w.addEventListener("statechange",check);check();},{once:true});});await r.update();return await found;});
  assert.equal(await trigger(p),"redundant");await observer.waitForFunction(async key=>!(await caches.keys()).includes(key),prefix+v2.version,{timeout:30000});
  assert.equal((await status(p)).version,v1.version);assert.equal((await status(p)).complete,true);assert.deepEqual(await record(p),saved);assert.ok((await keys()).includes(prefix+v1.version));log("CORRUPT_UPDATE_REJECTED",true);
  // Successful update should wait until all old clients are gone.
  corrupt=false;assert.equal(await trigger(p),"installed");
  await p.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration("./"))?.waiting,{},{timeout:30000});
  assert.equal((await status(p)).version,v1.version);assert.equal(await version(p),v1.version);
  const p2=await newPage();await p2.goto(url);await p2.locator("#lab").waitFor();assert.equal(await version(p2),v1.version);assert.equal((await status(p2)).version,v1.version);
  const both=await keys();assert.ok(both.includes(prefix+v1.version)&&both.includes(prefix+v2.version));
  await p.close();assert.equal((await status(p2)).version,v1.version);assert.deepEqual(await record(p2),saved);
  await p2.close();
  await observer.waitForFunction(async ({scope,key})=>{const r=await navigator.serviceWorker.getRegistration(scope);return r?.active?.state==="activated"&&!r.waiting&&!(await caches.keys()).includes(key);},{scope:origin+dir,key:prefix+v1.version},{timeout:60000});
  let page=await newPage();await page.goto(url);await page.locator("#lab").waitFor();
  assert.equal(await version(page),v2.version);assert.equal((await status(page)).version,v2.version);assert.equal((await status(page)).complete,true);
  assert.deepEqual(await record(page),saved);assert.ok(rootKeys.every(k=>both.includes(k)));
  const after=await keys();assert.ok(rootKeys.every(k=>after.includes(k)));assert.ok(after.includes("ci-unrelated-project"));assert.equal(await observer.evaluate(async u=>(await(await caches.open("ci-unrelated-project")).match(u)).text(),marker),"preserve");log("UPDATE_WAIT_AND_ACTIVATE",{old:v1.version,new:v2.version,keys:after,projectPreserved:true});
  // Quota failure from real IndexedDB transaction via Chromium CDP.
  const cdp=await c.newCDPSession(page);const estimateBefore=await page.evaluate(()=>navigator.storage.estimate());
  const beforeQuota=await cdp.send("Storage.getUsageAndQuota",{origin});
  // Allow the existing pack and DB to fit, but leave at most 1 MiB headroom.
  // Never simulate eviction by lowering the quota below the existing usage.
  const quotaSize=Math.ceil(beforeQuota.usage)+1024*1024;
  try{
   await cdp.send("Storage.overrideQuotaForOrigin",{origin,quotaSize});
   const applied=await cdp.send("Storage.getUsageAndQuota",{origin});
   log("QUOTA_OVERRIDE",{before:beforeQuota,estimateBefore,applied,quotaSize});
   assert.equal(applied.overrideActive,true,"CDP quota override not active");
   assert.equal(applied.quota,quotaSize,"CDP quota override differs from request");
   // IndexedDB BucketContext caches remaining space for up to 30 seconds.
   // No writes during this interval: expire the previous allowance before testing.
   await new Promise(resolve=>setTimeout(resolve,35000));
   const effective=await cdp.send("Storage.getUsageAndQuota",{origin});
   assert.equal(effective.overrideActive,true);
   assert.equal(effective.quota,quotaSize);
   assert.ok(effective.quota-effective.usage>=0&&effective.quota-effective.usage<8*1024*1024,"Insufficient quota pressure or existing data exceeds quota");
   const failed=await page.evaluate(async id=>{const {getProject,saveProject}=await import("/reel-poc/offline/store.js");const r=await getProject(id);const data=new Uint8Array(8*1024*1024);for(let i=0;i<data.length;i+=65536)crypto.getRandomValues(data.subarray(i,i+65536));try{await saveProject({...r,title:"Must not overwrite",photo:new Blob([data],{type:"application/octet-stream"})});return {failed:false};}catch(e){return {failed:true,name:e.name,message:e.message};}},id);
   log("QUOTA",{effective,attemptBytes:8388608,cacheExpiryWaitMs:35000,result:failed});
   assert.equal(failed.failed,true,"Real IndexedDB write must fail under quota pressure");
   assert.match(failed.name+" "+failed.message,/quota/i);
   assert.deepEqual(await record(page),saved,"Previous record must survive failed transaction");
  }finally{await cdp.send("Storage.overrideQuotaForOrigin",{origin});await cdp.detach();}
  assert.deepEqual(await record(page),saved);
  log("QUOTA_ROLLBACK_VERIFIED",true);
  // Simulate targeted missing asset (not OS eviction). Offline cache fails closed.
  const repairUrl=origin+"/vendor/reel-fonts/v1/1001fonts-edo-eula.txt";
  assert.equal(await page.evaluate(async ({key,url})=>(await caches.open(key)).delete(url),{key:prefix+v2.version,url:repairUrl}),true);
  assert.equal((await status(page)).complete,false);
  await c.setOffline(true);await new Promise(r=>{server.close(r);server.closeAllConnections();});await assert.rejects(fetch(origin+dir,{signal:AbortSignal.timeout(2000)}));
  const n=hits.length;assert.equal(await page.evaluate(async u=>(await fetch(u)).status,repairUrl),503);
  assert.deepEqual(await record(page),saved);assert.equal(hits.length,n);
  await c.setOffline(false);await new Promise(r=>server.listen(port,"127.0.0.1",r));
  await page.locator("#install").click();await page.waitForFunction(()=>document.getElementById("status").textContent==="Offline-Paket bereit."&&!document.getElementById("install").disabled,{},{timeout:150000});assert.equal((await status(page)).complete,true);
  log("REPAIR",{offlineMissingStatus:503,onlineComplete:true,projectPreserved:true});
  // Reopen after actual origin shutdown and export via existing UI.
  await c.setOffline(true);await page.close();await new Promise(r=>{server.close(r);server.closeAllConnections();});
  await assert.rejects(fetch(origin+dir,{signal:AbortSignal.timeout(2000)}));const before=hits.length;
  page=await newPage();await page.goto(url);await page.locator("#lab").waitFor();await page.locator("#projects option[value='"+id+"']").waitFor({state:"attached"});
  await page.locator("#projects").selectOption(id);await page.locator("#open").click();await page.waitForFunction(()=>document.getElementById("status").textContent==="Projekt wieder geöffnet.");
  assert.deepEqual(await record(page),saved);assert.equal(await version(page),v2.version);
  const download=page.waitForEvent("download");await page.locator("#png").click();const dl=await download;assert.equal(dl.suggestedFilename(),"sghnms-offline.png");const pngOut=fs.readFileSync(await dl.path());assert.equal(pngOut.readUInt32BE(16),1080);assert.equal(pngOut.readUInt32BE(20),1920);
  await page.locator("#avc").click();await page.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:180000});
  const run=JSON.parse(await page.locator("#diagnostics").textContent()).runs.at(-1);assert.equal(run.status,"deterministic-output");assert.equal(run.track.packetCount,90);assert.equal(run.offline,true);
  assert.equal(hits.length,before);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  log("FINAL_RESULT",{passed:true,version:v2.version,offlinePNG:[1080,1920],offlineMP4Frames:90,project:saved,offlineHits:hits.length-before,pageErrors:errors.length,externalRequests:external.length,platform:os.platform(),browser:b.version()});
  await c.close();
 }finally{await b.close();if(server.listening){server.close();server.closeAllConnections?.();}}
}
main().catch(e=>{console.error("LIFECYCLE_FAILED",e);process.exitCode=1;if(server.listening){server.close();server.closeAllConnections?.();}});
