const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const root=path.resolve("dist"),hits=[],mime={".js":"text/javascript",".html":"text/html"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");hits.push(u.pathname);if(u.pathname==="/test-storage"){res.setHeader("Content-Type","text/html");return res.end("<!doctype html><meta charset=utf-8><title>Isolated CI storage test</title>");}const f=path.resolve(root,"."+u.pathname);if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
async function main(){
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{const ctx=await b.newContext(),errors=[],external=[],nonRead=[];ctx.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());if(r.method()!=="GET")nonRead.push(r.method());});const openPage=async()=>{const p=await ctx.newPage();p.on("pageerror",e=>errors.push(e.message));await p.goto(origin+"/test-storage");return p;};
 let p=await openPage();
 // Install an actual v1 database before the v2 application opens it.
 await p.evaluate(async()=>{const {createProject}=await import("/reels/engine/project.js");const project={...createProject({projectId:"legacy"}),template:{id:"dynamic-sports",version:1}};await new Promise((resolve,reject)=>{const r=indexedDB.open("sghnms-reels-projects-v1",1);r.onupgradeneeded=()=>{const db=r.result;db.createObjectStore("projects",{keyPath:"projectId"}).add({projectId:"legacy",project,revision:"legacy-revision",createdAt:1,updatedAt:1});db.createObjectStore("media",{keyPath:"storageKey"}).createIndex("projectId","projectId",{unique:false});};r.onerror=()=>reject(r.error);r.onsuccess=()=>{r.result.close();resolve();};});});
 const init=page=>page.evaluate(async()=>{window.api=await import("/reels/storage/projects.js");window.model=await import("/reels/engine/project.js");const assert=(ok,msg)=>{if(!ok)throw Error(msg);};window.check=assert;window.digest=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),x=>x.toString(16).padStart(2,"0")).join("");window.reject=async(fn,name)=>{try{await fn();}catch(e){if(name&&e.name!==name)throw e;return e.name;}throw Error("Expected rejection");};});await init(p);
 const migrated=await p.evaluate(async()=>{const e=await api.getProject("legacy");check(e.revision==="legacy-revision"&&e.project.template.version===1,"v1 preserved");await api.deleteProject("legacy",e.revision);return api.DB_VERSION;});assert.equal(migrated,3);
 const created=await p.evaluate(async()=>{
  const {createProject,createScene,mediaStorageKey}=model;const c=document.createElement("canvas");c.width=64;c.height=48;const x=c.getContext("2d");x.fillStyle="#20385b";x.fillRect(0,0,64,48);const blob=await new Promise(r=>c.toBlob(r,"image/png"));const media=(pid,id,b=blob)=>({id,storageKey:mediaStorageKey(pid,id),kind:"image",mime:b.type,bytes:b.size,width:64,height:48,sourceFrames:null,hasAudio:false});
  const m=media("p1","photo"),scene=createScene({sceneId:"s1",mediaId:"photo"}),p={...createProject({projectId:"p1",seed:42}),media:[m],scenes:[scene,{...scene,id:"s2"}],cover:{type:"frame",frame:0}};
  const e=await api.saveProject(p,{newMedia:new Map([["photo",blob]])});const p2={...createProject({projectId:"p2"}),media:[media("p2","photo")]};await api.saveProject(p2,{newMedia:new Map([["photo",blob]])});
  // Separate PoC namespace sentinel, never used or deleted by the new store.
  await new Promise((resolve,reject)=>{const r=indexedDB.open("sghnms-reel-poc-sentinel",1);r.onupgradeneeded=()=>r.result.createObjectStore("sentinel");r.onerror=()=>reject(r.error);r.onsuccess=()=>{r.result.close();resolve();};});
  const {createDepthArtifact}=await import("/reels/engine/depth-artifact.js");const rgba=new Uint8ClampedArray(64*48*4);for(let i=0;i<64*48;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=i%256;rgba[i*4+3]=255;}const d=await createDepthArtifact(rgba,m);check(await api.getDepth("p1","photo",e.revision)===null,"initially absent");await api.storeDepth("p1","photo",e.revision,d);const e2=await api.getProject("p2");await api.storeDepth("p2","photo",e2.revision,d);check((await api.getProject("p1")).revision===e.revision,"derived data not project mutation");check((await api.getDepth("p1","photo",e.revision)).sha256===d.sha256,"depth stored");
  const list=await api.listProjects();check(list.length===2,"project count");check(list.find(x=>x.projectId==="p1").mediaBytes===blob.size,"no repeated scene bytes");
  check(await digest(await api.getOriginal("p1","photo",e.revision))===await digest(blob),"byte integrity");
  await reject(()=>api.saveProject(p,{newMedia:new Map([["photo",blob]])}),"InvalidStateError");
  await reject(()=>api.saveProject({...p,title:"replace"},{expectedRevision:e.revision,newMedia:new Map([["photo",blob]])}));
  await reject(()=>api.saveProject({...p,media:[{...m,bytes:m.bytes+1}]},{expectedRevision:e.revision}));
  return {revision:e.revision,hash:await digest(blob),bytes:blob.size,depthHash:d.sha256};
 });
 const pOther=await openPage();await init(pOther);const before=await pOther.evaluate(()=>api.getProject("p1"));assert.equal(before.revision,created.revision);
 const next=await p.evaluate(async()=>{const e=await api.getProject("p1");return api.saveProject({...e.project,title:"Edited",scenes:e.project.scenes.map(s=>({...s,layout:{...s.layout,focusX:.25}}))},{expectedRevision:e.revision});});assert.notEqual(next.revision,created.revision);
 await pOther.evaluate(async stale=>{await reject(()=>api.saveProject({...stale.project,title:"Stale"},{expectedRevision:stale.revision}),"InvalidStateError");await reject(()=>api.deleteProject("p1",stale.revision),"InvalidStateError");await reject(()=>api.getOriginal("p1","photo",stale.revision),"InvalidStateError");await reject(()=>api.getDepth("p1","photo",stale.revision),"InvalidStateError");},before);
 await p.close();p=await openPage();await init(p);
 const reopened=await p.evaluate(async()=>{const e=await api.getProject("p1");return {title:e.project.title,focus:e.project.scenes[0].layout.focusX,revision:e.revision,hash:await digest(await api.getOriginal("p1","photo",e.revision)),estimate:await api.storageEstimate()};});assert.equal(reopened.hash,created.hash);assert.equal(reopened.title,"Edited");assert.equal(reopened.focus,.25);assert.equal(reopened.revision,next.revision);
 assert.equal(await p.evaluate(async()=>{const e=await api.getProject("p1");return (await api.getDepth("p1","photo",e.revision)).sha256;}),created.depthHash);
 console.log("STORAGE_ROUNDTRIP_VERIFIED",JSON.stringify({originalBytes:created.bytes,revisionConflict:true,immutableOriginal:true,reopened:true}));
 // Reuse the proven #54 actual Chromium quota protocol: the IndexedDB BucketContext
 // caches remaining write allowance for up to 30 seconds. Expire it before writing.
 // Exercise lossless retry after an injected unsupported-Blob write in a real
 // transaction. The first queued media add must roll back, then both retry as
 // bytes, with original hashes and no duplicate records. The WebKit suite
 // separately exercises its native failure/success without injection.
 const fallback=await p.evaluate(async()=>{
  const {createProject,mediaStorageKey}=model,pid="binary-retry",blob=new Blob([new Uint8Array([0,255,1,7,9])],{type:"image/png"});
  const meta=id=>({id,storageKey:mediaStorageKey(pid,id),kind:"image",mime:blob.type,bytes:blob.size,width:1,height:1,sourceFrames:null,hasAudio:false});
  const base=await api.saveProject(createProject({projectId:pid})),raw={...base.project,media:[meta("a"),meta("b")]};
  const add=IDBObjectStore.prototype.add;let blobAdds=0,byteAdds=0;
  IDBObjectStore.prototype.add=function(value,...args){
   if(this.name==="media"&&value.projectId===pid){
    if(value.blob instanceof Blob&&++blobAdds===2)throw new DOMException("Injected unsupported Blob","UnknownError");
    if(value.bytes instanceof ArrayBuffer)byteAdds++;
   }
   return add.call(this,value,...args);
  };
  let saved;try{saved=await api.saveProject(raw,{expectedRevision:base.revision,newMedia:new Map([["a",blob],["b",blob]])});}finally{IDBObjectStore.prototype.add=add;}
  const hashes=await Promise.all(["a","b"].map(async id=>digest(await api.getOriginal(pid,id,saved.revision))));
  const expected=await digest(blob);check(hashes.every(h=>h===expected),"fallback hashes");
  await api.deleteProject(pid,saved.revision);return {blobAdds,byteAdds,hashesMatch:true};
 });
 assert.deepEqual(fallback,{blobAdds:2,byteAdds:2,hashesMatch:true});console.log("MVP_BINARY_RETRY_RESULT",JSON.stringify(fallback));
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

 const historyResult=await p.evaluate(async()=>{
  const edited=await api.getProject("p1");check(edited.history.past.length===1,"metadata history persisted");
  const undone=await api.restoreProjectHistory("p1",edited.revision,"undo");check(undone.project.title!=="Edited","undo");
  await reject(()=>api.restoreProjectHistory("p1",edited.revision,"redo"),"InvalidStateError");
  const redone=await api.restoreProjectHistory("p1",undone.revision,"redo");check(JSON.stringify(redone.project)===JSON.stringify(edited.project),"exact redo");
  const originalHash=await digest(await api.getOriginal("p1","photo",redone.revision)),depthHash=(await api.getDepth("p1","photo",redone.revision)).sha256;
  return {originalHash,depthHash,revisionGuard:true,historyCount:redone.history.past.length};
 });assert.equal(historyResult.originalHash,created.hash);assert.equal(historyResult.depthHash,created.depthHash);assert.equal(historyResult.historyCount,1);console.log("ADVANCED_HISTORY_STORAGE_RESULT",JSON.stringify({revisionGuard:true,originalHashPreserved:true,depthHashPreserved:true,historyCount:1}));
 const presetResult=await p.evaluate(async()=>{const e=await api.getProject("p1"),preset={version:1,id:"test-preset",name:"Offline",updatedAt:1,config:{template:e.project.template,output:e.project.output,globalMotionIntensity:.3}};await api.savePreset(preset);const found=await api.listPresets();check(found.length===1&&found[0].config.globalMotionIntensity===.3,"offline preset");await api.deletePreset(preset.id);check((await api.listPresets()).length===0,"preset removed");return true;});assert.equal(presetResult,true);console.log("PRESET_STORAGE_RESULT",JSON.stringify({offline:true,migration:3,delete:true}));
 const end=await p.evaluate(async()=>{const e=await api.getProject("p1"),empty={...e.project,media:[],scenes:[],cover:{type:"frame",frame:null}},saved=await api.saveProject(empty,{expectedRevision:e.revision});await reject(()=>api.getOriginal("p1","photo",saved.revision));await api.deleteProject("p1",saved.revision);const p2=await api.getProject("p2"),hash=await digest(await api.getOriginal("p2","photo",p2.revision));const keys=await new Promise((resolve,reject)=>{const r=indexedDB.open(api.DB_NAME);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction("media"),q=tx.objectStore("media").getAllKeys();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);tx.oncomplete=()=>db.close();};});const dbs=(await indexedDB.databases()).map(x=>x.name);check(dbs.includes("sghnms-reel-poc-sentinel"),"other namespace preserved");const recreated=await api.saveProject(model.createProject({projectId:"p1"}));await reject(()=>api.deleteProject("p1",e.revision),"InvalidStateError");await api.deleteProject("p1",recreated.revision);const depthKeys=await new Promise((resolve,reject)=>{const r=indexedDB.open(api.DB_NAME);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction("depth"),q=tx.objectStore("depth").getAllKeys();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);tx.oncomplete=()=>db.close();};});return {keys,hash,depthKeys,depthHash:(await api.getDepth("p2","photo",p2.revision)).sha256,projects:(await api.listProjects()).map(p=>p.projectId)};});
 assert.deepEqual(end.keys,["p2/photo"]);assert.deepEqual(end.depthKeys,["p2/photo"]);assert.equal(end.depthHash,created.depthHash);console.log("MVP_DEPTH_STORAGE_RESULT",JSON.stringify({migration:true,revisionGuard:true,artifactHashPreserved:true,scopedCleanup:true,offline:true}));assert.deepEqual(end.projects,["p2"]);assert.equal(end.hash,created.hash);assert.equal(hits.length,count);assert.deepEqual(external,[]);assert.deepEqual(nonRead,[]);assert.deepEqual(errors,[]);
 console.log("FOUNDATION_STORAGE_RESULT",JSON.stringify({browser:b.version(),originalBytes:created.bytes,roundtrip:true,repeatedMediaSingleCopy:true,immutableOriginal:true,staleRevisionRejected:true,quotaRollback:true,scopedDeletion:true,otherNamespacePreserved:true,offlineStorage:true,offlineOriginHits:0,externalRequests:0,nonReadRequests:0,pageErrors:0}));
 }finally{await b.close();if(server.listening){server.close();server.closeAllConnections();}}}
main().catch(e=>{console.error("FOUNDATION_STORAGE_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections();});