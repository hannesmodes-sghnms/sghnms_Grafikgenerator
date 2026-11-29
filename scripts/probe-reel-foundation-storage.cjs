const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const root=path.resolve("dist"),hits=[],mime={".js":"text/javascript",".html":"text/html"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");hits.push(u.pathname);if(u.pathname==="/test-storage"){res.setHeader("Content-Type","text/html");return res.end("<!doctype html><meta charset=utf-8><title>Isolated CI storage test</title>");}const f=path.resolve(root,"."+u.pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
async function main(){
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{const ctx=await b.newContext(),errors=[],external=[],nonRead=[];ctx.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());if(r.method()!=="GET")nonRead.push(r.method());});const openPage=async()=>{const p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(origin+"/test-storage");return p;};
 let p=await openPage();const init=page=>page.evaluate(async()=>{window.api=await import("/reels/storage/projects.js");window.model=await import("/reels/engine/project.js");const assert=(ok,msg)=>{if(!ok)throw Error(msg);};window.check=assert;window.digest=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),x=>x.toString(16).padStart(2,"0")).join("");window.reject=async(fn,name)=>{try{await fn();}catch(e){if(name&&e.name!==name)throw e;return e.name;}throw Error("Expected rejection");};});await init(p);
 const created=await p.evaluate(async()=>{
  const {createProject,createScene,mediaStorageKey}=model;const c=document.createElement("canvas");c.width=64;c.height=48;const x=c.getContext("2d");x.fillStyle="#20385b";x.fillRect(0,0,64,48);const blob=await new Promise(r=>c.toBlob(r,"image/png"));const media=(pid,id,b=blob)=>({id,storageKey:mediaStorageKey(pid,id),kind:"image",mime:b.type,bytes:b.size,width:64,height:48,sourceFrames:null,hasAudio:false});
  const m=media("p1","photo"),scene=createScene({sceneId:"s1",mediaId:"photo"}),p={...createProject({projectId:"p1",seed:42}),media:[m],scenes:[scene,{...scene,id:"s2"}],cover:{type:"frame",frame:0}};
  const e=await api.saveProject(p,{newMedia:new Map([["photo",blob]])});const p2={...createProject({projectId:"p2"}),media:[media("p2","photo")]};await api.saveProject(p2,{newMedia:new Map([["photo",blob]])});
  // Separate PoC namespace sentinel, never used or deleted by the new store.
  await new Promise((resolve,reject)=>{const r=indexedDB.open("sghnms-reel-poc-sentinel",1);r.onupgradeneeded=()=>r.result.createObjectStore("sentinel");r.onerror=()=>reject(r.error);r.onsuccess=()=>{r.result.close();resolve();};});
  const list=await api.listProjects();check(list.length===2,"project count");check(list.find(x=>x.projectId==="p1").mediaBytes===blob.size,"no repeated scene bytes");
  check(await digest(await api.getOriginal("p1","photo",e.revision))===await digest(blob),"byte integrity");
  await reject(()=>api.saveProject(p,{newMedia:new Map([["photo",blob]])}),"InvalidStateError");
  await reject(()=>api.saveProject({...p,title:"replace"},{expectedRevision:e.revision,newMedia:new Map([["photo",blob]])}));
  await reject(()=>api.saveProject({...p,media:[{...m,bytes:m.bytes+1}]},{expectedRevision:e.revision}));
  return {revision:e.revision,hash:await digest(blob),bytes:blob.size};
 });
 const pOther=await openPage();await init(pOther);const before=await pOther.evaluate(()=>api.getProject("p1"));assert.equal(before.revision,created.revision);
 const next=await p.evaluate(async()=>{const e=await api.getProject("p1");return api.saveProject({...e.project,title:"Edited",scenes:e.project.scenes.map(s=>({...s,layout:{...s.layout,focusX:.25}}))},{expectedRevision:e.revision});});assert.notEqual(next.revision,created.revision);
 await pOther.evaluate(async stale=>{await reject(()=>api.saveProject({...stale.project,title:"Stale"},{expectedRevision:stale.revision}),"InvalidStateError");await reject(()=>api.deleteProject("p1",stale.revision),"InvalidStateError");await reject(()=>api.getOriginal("p1","photo",stale.revision),"InvalidStateError");},before);
 await p.close();p=await openPage();await init(p);
 const reopened=await p.evaluate(async()=>{const e=await api.getProject("p1");return {title:e.project.title,focus:e.project.scenes[0].layout.focusX,revision:e.revision,hash:await digest(await api.getOriginal("p1","photo",e.revision)),estimate:await api.storageEstimate()};});assert.equal(reopened.hash,created.hash);assert.equal(reopened.title,"Edited");assert.equal(reopened.focus,.25);assert.equal(reopened.revision,next.revision);
 console.log("STORAGE_ROUNDTRIP_VERIFIED",JSON.stringify({originalBytes:created.bytes,revisionConflict:true,immutableOriginal:true,reopened:true}));
 // Reuse the proven #54 actual Chromium quota protocol: the IndexedDB BucketContext
 // caches remaining write allowance for up to 30 seconds. Expire it before writing.
 const cdp=await ctx.newCDPSession(p),beforeQuota=await cdp.send("Storage.getUsageAndQuota",{origin}),quotaSize=Math.ceil(beforeQuota.usage)+1024*1024;
 try{
  await cdp.send("Storage.overrideQuotaForOrigin",{origin,quotaSize});
  const applied=await cdp.send("Storage.getUsageAndQuota",{origin});assert.equal(applied.overrideActive,true);assert.equal(applied.quota,quotaSize);
  console.log("STORAGE_QUOTA_OVERRIDE",JSON.stringify({before:beforeQuota,applied,quotaSize,cacheExpiryWaitMs:35000}));
  await new Promise(resolve=>setTimeout(resolve,35000));
  const effective=await cdp.send("Storage.getUsageAndQuota",{origin});assert.equal(effective.overrideActive,true);assert.equal(effective.quota,quotaSize);assert.ok(effective.quota-effective.usage>=0&&effective.quota-effective.usage<8*1024*1024);
  const quota=await p.evaluate(async()=>{
   const e=await api.getProject("p1"),data=new Uint8Array(8*1024*1024);
   for(let i=0;i<data.length;i+=65536)crypto.getRandomValues(data.subarray(i,i+65536));
   const blob=new Blob([data],{type:"image/png"}),meta={id:"large",storageKey:"p1/large",kind:"image",mime:blob.type,bytes:blob.size,width:64,height:48,sourceFrames:null,hasAudio:false};
   try{await api.saveProject({...e.project,title:"Should roll back",media:[...e.project.media,meta]},{expectedRevision:e.revision,newMedia:new Map([["large",blob]])});return {failed:false};}
   catch(e){return {failed:true,name:e.name,message:e.message};}
  });
  console.log("STORAGE_QUOTA_RESULT",JSON.stringify({effective,attemptBytes:8388608,result:quota}));assert.equal(quota.failed,true,"Actual IndexedDB transaction must reject under quota pressure");assert.equal(quota.name,"QuotaExceededError");
 }finally{await cdp.send("Storage.overrideQuotaForOrigin",{origin});await cdp.detach();}
 const rollback=await p.evaluate(async()=>{const e=await api.getProject("p1");const keys=await new Promise((resolve,reject)=>{const r=indexedDB.open(api.DB_NAME);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction("media"),q=tx.objectStore("media").getAllKeys();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);tx.oncomplete=()=>db.close();};});return {title:e.project.title,revision:e.revision,count:e.project.media.length,hash:await digest(await api.getOriginal("p1","photo",e.revision)),keys};});assert.deepEqual(rollback,{title:"Edited",revision:next.revision,count:1,hash:created.hash,keys:["p1/photo","p2/photo"]});console.log("STORAGE_QUOTA_ROLLBACK_VERIFIED",true);
 // Once modules are loaded, all project IO works without network. This tests storage, not offline navigation.
 await ctx.setOffline(true);await new Promise(r=>{server.close(r);server.closeAllConnections();});const count=hits.length;
 const end=await p.evaluate(async()=>{const e=await api.getProject("p1"),empty={...e.project,media:[],scenes:[],cover:{type:"frame",frame:null}},saved=await api.saveProject(empty,{expectedRevision:e.revision});await reject(()=>api.getOriginal("p1","photo",saved.revision));await api.deleteProject("p1",saved.revision);const p2=await api.getProject("p2"),hash=await digest(await api.getOriginal("p2","photo",p2.revision));const keys=await new Promise((resolve,reject)=>{const r=indexedDB.open(api.DB_NAME);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction("media"),q=tx.objectStore("media").getAllKeys();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);tx.oncomplete=()=>db.close();};});const dbs=(await indexedDB.databases()).map(x=>x.name);check(dbs.includes("sghnms-reel-poc-sentinel"),"other namespace preserved");const recreated=await api.saveProject(model.createProject({projectId:"p1"}));await reject(()=>api.deleteProject("p1",e.revision),"InvalidStateError");await api.deleteProject("p1",recreated.revision);return {keys,hash,projects:(await api.listProjects()).map(p=>p.projectId)};});
 assert.deepEqual(end.keys,["p2/photo"]);assert.deepEqual(end.projects,["p2"]);assert.equal(end.hash,created.hash);assert.equal(hits.length,count);assert.deepEqual(external,[]);assert.deepEqual(nonRead,[]);assert.deepEqual(errors,[]);
 console.log("FOUNDATION_STORAGE_RESULT",JSON.stringify({browser:b.version(),originalBytes:created.bytes,roundtrip:true,repeatedMediaSingleCopy:true,immutableOriginal:true,staleRevisionRejected:true,quotaRollback:true,scopedDeletion:true,otherNamespacePreserved:true,offlineStorage:true,offlineOriginHits:0,externalRequests:0,nonReadRequests:0,pageErrors:0}));
 }finally{await b.close();if(server.listening){server.close();server.closeAllConnections();}}}
main().catch(e=>{console.error("FOUNDATION_STORAGE_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections();});