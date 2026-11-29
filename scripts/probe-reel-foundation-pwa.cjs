const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),fsp=require("node:fs/promises"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto"),{pathToFileURL}=require("node:url");
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-pwa-")),second=path.join(tmp,"v2"),prefix="/sghnms_Grafikgenerator",app=prefix+"/reels/",hits=[];
const mime={".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".png":"image/png",".ttf":"font/ttf",".txt":"text/plain"};
let variant="v1";
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://localhost");hits.push(u.pathname);
 if(u.pathname===prefix+"/test-root"){res.setHeader("Content-Type","text/html");return res.end("<!doctype html><meta charset=utf-8><title>Parent worker CI</title>");}
 if(!u.pathname.startsWith(prefix+"/"))return res.writeHead(404).end();
 const rel=u.pathname.slice(prefix.length)+(u.pathname.endsWith("/")?"index.html":"");
 const f=path.resolve(root,"."+rel),alt=path.resolve(second,"."+rel);
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 const chosen=variant!=="v1"&&fs.existsSync(alt)?alt:f;
 if(!fs.existsSync(chosen))return res.writeHead(404).end();
 res.setHeader("Content-Type",mime[path.extname(chosen)]||"application/octet-stream");res.setHeader("Cache-Control","no-store");
 if(variant==="broken"&&rel==="/reels/app.css")return res.end(fs.readFileSync(chosen,"utf8")+"\n/* corrupted update */");
 fs.createReadStream(chosen).pipe(res);
});
const hash=b=>createHash("sha256").update(b).digest("hex");
async function main(){
 const v1=JSON.parse(fs.readFileSync(path.join(root,"reels","pack.json"),"utf8"));
 for(const a of v1.assets){const file=path.resolve(root,"reels",a.path),dest=path.resolve(second,"reels",a.path);assert.ok(file.startsWith(root+path.sep));assert.ok(dest.startsWith(second+path.sep));assert.equal(hash(fs.readFileSync(file)),a.sha256);await fsp.mkdir(path.dirname(dest),{recursive:true});await fsp.copyFile(file,dest);}
 const idx=path.join(second,"reels","index.html"),html=fs.readFileSync(idx,"utf8").replace('name="reel-app-pack" content="'+v1.version+'"','name="reel-app-pack" content="development"');
 assert.ok(html.includes('name="reel-app-pack" content="development"'));await fsp.writeFile(idx,html);await fsp.copyFile(path.resolve("public/reels/sw.js"),path.join(second,"reels","sw.js"));await fsp.appendFile(path.join(second,"reels","app.css"),"\n/* v2 CI fixture */\n");
 const {prepareReelApplicationOffline}=await import(pathToFileURL(path.resolve("scripts/prepare-reel-application-offline.js")).href),v2=await prepareReelApplicationOffline(second);assert.notEqual(v1.version,v2.version);assert.equal(v1.assets.length,v2.assets.length);
 const clip=path.join(tmp,"clip.mp4");execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","color=c=red:s=320x240:r=25:d=2","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",clip]);
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,url=origin+app+"?reel=true",b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const c=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true}),errors=[],external=[],nonRead=[];
  c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());if(/^https?:/.test(r.url())&&r.method()!=="GET")nonRead.push(r.method());});
  async function page(){const p=await c.newPage();p.on("pageerror",e=>errors.push(e.message));return p;}
  const parent=await page();await parent.goto(origin+prefix+"/test-root");await parent.evaluate(async p=>{await navigator.serviceWorker.register(p+"/sw.js");await navigator.serviceWorker.ready;await caches.open("sghnms-reel-offline-poc-ci-sentinel");},prefix);await parent.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith("/sw.js"));const parentKeys=await parent.evaluate(()=>caches.keys());assert.ok(parentKeys.some(k=>k.startsWith("sghnms-generator-")));
  let p=await page();await p.goto(url);await p.locator("#create-project").waitFor();await p.waitForFunction(()=>document.getElementById("offline-state").textContent==="Offline-Paket nicht bereitgestellt.");assert.equal(await p.locator("link[rel=manifest]").count(),1);
  await p.locator("#offline-action").click();await p.waitForFunction(()=>document.getElementById("offline-state").textContent.startsWith("Offline-Paket vollständig")&&!document.getElementById("offline-action").disabled,{},{timeout:120000});
  const readPack=p=>p.evaluate(()=>new Promise((resolve,reject)=>{const channel=new MessageChannel(),timer=setTimeout(()=>reject(Error("pack status timeout")),5000);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data);};navigator.serviceWorker.controller.postMessage({type:"status"},[channel.port2]);}));
  const pack1=await readPack(p);assert.equal(pack1.version,v1.version);assert.equal(pack1.complete,true);assert.equal(pack1.assets,v1.assets.length);
  console.log("FOUNDATION_PACK_READY",JSON.stringify(pack1));
  await p.locator("#new-title").fill("Offline CI");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Offline CI"&&!document.getElementById("files").disabled);
  const png=Buffer.from(await p.evaluate(()=>{const canvas=document.createElement("canvas");canvas.width=64;canvas.height=48;const x=canvas.getContext("2d");x.fillStyle="#20385b";x.fillRect(0,0,64,48);return canvas.toDataURL("image/png").split(",")[1];}),"base64");
  await p.locator("#files").setInputFiles([{name:"synthetic.png",mimeType:"image/png",buffer:png},{name:"clip.mp4",mimeType:"video/mp4",buffer:fs.readFileSync(clip)}]);await p.waitForFunction(()=>document.getElementById("status").textContent.includes("2 von 2 Dateien lokal importiert."),{},{timeout:90000});
  for(let i=0;i<2;i++){await p.locator("#media li").nth(i).getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(n=>document.querySelectorAll("#scenes li").length===n&&!document.getElementById("files").disabled,i+1);}
  // Exercise both font dependencies in the real renderer using a persisted canonical scene.
  const stored=await p.evaluate(async base=>{const api=await import(base+"/reels/storage/projects.js"),row=(await api.listProjects())[0],e=await api.getProject(row.projectId);const overlay=(id,font,y)=>({id,font,text:"SG",x:.5,y,size:.06,fill:"#FFFFFF",stroke:"#000000"});const scenes=e.project.scenes.map((s,i)=>i===0?{...s,textOverlays:[overlay("edo","Edo",.12),overlay("bebas","Bebas Neue",.20)]}:s);const saved=await api.saveProject({...e.project,scenes},{expectedRevision:e.revision});return {id:saved.project.projectId,revision:saved.revision};},prefix);
  await p.reload();await p.locator("#projects li").getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("export-avc").disabled);
  const other=await page();await other.goto(url);await other.locator("#create-project").waitFor();assert.equal((await readPack(other)).version,v1.version);
  async function installCandidate(p){
   return p.evaluate(async scope=>{const reg=await navigator.serviceWorker.getRegistration(scope);return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{reg.removeEventListener("updatefound",found);reject(Error("update state timeout"));},120000);
    const found=()=>{const w=reg.installing;if(!w)return;const change=()=>{if(["installed","redundant","activated"].includes(w.state)){clearTimeout(timer);reg.removeEventListener("updatefound",found);w.removeEventListener("statechange",change);resolve(w.state);}};w.addEventListener("statechange",change);change();};
    reg.addEventListener("updatefound",found);if(reg.installing)found();else reg.update().catch(e=>{clearTimeout(timer);reg.removeEventListener("updatefound",found);reject(e);});
   });},origin+app);
  }
  variant="broken";assert.equal(await installCandidate(p),"redundant");assert.equal((await readPack(p)).version,v1.version);assert.ok(!(await p.evaluate(()=>caches.keys())).includes("sghnms-reels-app-"+v2.version));console.log("FOUNDATION_CORRUPT_UPDATE_REJECTED",true);
  variant="v2";assert.equal(await installCandidate(p),"installed");
  await p.waitForFunction(async scope=>!!(await navigator.serviceWorker.getRegistration(scope))?.waiting,origin+app);assert.equal((await readPack(p)).version,v1.version);assert.equal((await readPack(other)).version,v1.version);
  await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:180000});const during=JSON.parse(await p.locator("#export-report").textContent());assert.equal(during.status,"deterministic-output",during.error);assert.equal(during.track.packetCount,150);assert.equal((await readPack(p)).version,v1.version);assert.equal((await readPack(other)).version,v1.version);console.log("FOUNDATION_WAITING_UPDATE_EXPORT",JSON.stringify({frames:150,version:v1.version,renderMs:during.renderMs}));
  await p.close();assert.equal((await readPack(other)).version,v1.version);await other.close();
  await parent.waitForFunction(async ({scope,key,old})=>{const reg=await navigator.serviceWorker.getRegistration(scope),keys=await caches.keys();return !!reg?.active&&!reg.waiting&&keys.includes(key)&&!keys.includes(old);},{scope:origin+app,key:"sghnms-reels-app-"+v2.version,old:"sghnms-reels-app-"+v1.version},{timeout:60000});
  p=await page();await p.goto(url);await p.locator("#create-project").waitFor();assert.equal((await readPack(p)).version,v2.version);assert.equal(await p.locator('meta[name="reel-app-pack"]').getAttribute("content"),v2.version);
  const keys=await p.evaluate(()=>caches.keys());assert.ok(parentKeys.every(k=>keys.includes(k)));console.log("FOUNDATION_UPDATE_ACTIVATED",JSON.stringify({version:v2.version,parentCachesPreserved:true}));
  // Targeted missing optional license asset: fail closed and repair against the active manifest.
  const repairUrl=origin+prefix+"/vendor/reel-fonts/v1/1001fonts-edo-eula.txt";assert.equal(await p.evaluate(async ({key,url})=>(await caches.open(key)).delete(url),{key:"sghnms-reels-app-"+v2.version,url:repairUrl}),true);assert.equal((await readPack(p)).complete,false);assert.equal(await p.evaluate(async u=>(await fetch(u)).status,repairUrl),503);
  await p.locator("#offline-action").click();await p.waitForFunction(()=>document.getElementById("offline-state").textContent.startsWith("Offline-Paket vollständig")&&!document.getElementById("offline-action").disabled,{},{timeout:120000});assert.equal((await readPack(p)).complete,true);console.log("FOUNDATION_PACK_REPAIRED",true);
  await p.close();await c.setOffline(true);await new Promise(r=>{server.close(r);server.closeAllConnections();});await assert.rejects(fetch(origin+app,{signal:AbortSignal.timeout(2000)}));const before=hits.length;
  p=await page();await p.goto(origin+app);assert.equal(await p.locator("#workspace").isVisible(),false);assert.equal(await p.locator("link[rel=manifest]").count(),0);
  await p.goto(url);await p.locator("#projects li").getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("export-avc").disabled);assert.equal((await readPack(p)).version,v2.version);
  const reopened=await p.evaluate(async ({base,id})=>{const api=await import(base+"/reels/storage/projects.js"),e=await api.getProject(id),hashes=[];for(const m of e.project.media){const b=await api.getOriginal(id,m.id,e.revision);hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await b.arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join(""));}return {revision:e.revision,hashes,overlays:e.project.scenes[0].textOverlays.length};},{base:prefix,id:stored.id});
  assert.equal(reopened.revision,stored.revision);assert.equal(reopened.overlays,2);assert.deepEqual(reopened.hashes,[hash(png),hash(fs.readFileSync(clip))]);
  await p.locator("#rename").fill("Offline geändert");await p.locator("#save-title").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Offline geändert"&&!document.getElementById("export-cover").disabled);
  await p.locator("#export-cover").click();await p.waitForFunction(()=>!document.getElementById("export-download").hidden&&!document.getElementById("export-cover").disabled);
  const cq=p.waitForEvent("download");await p.locator("#export-download").click();const cover=path.join(tmp,"cover.png");await(await cq).saveAs(cover);const bytes=fs.readFileSync(cover);assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),1920);assert.ok(await p.evaluate(()=>document.fonts.check('400 64px "SGHNMS Edo"')&&document.fonts.check('700 64px "SGHNMS Bebas"')));
  await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:180000});const run=JSON.parse(await p.locator("#export-report").textContent());assert.equal(run.status,"deterministic-output",run.error);assert.equal(run.track.packetCount,150);assert.equal(run.videoFrames,60);
  const q=p.waitForEvent("download");await p.locator("#export-download").click();const mp4=path.join(tmp,"offline.mp4");await(await q).saveAs(mp4);const stream=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",mp4],{encoding:"utf8"})).streams[0];assert.equal(stream.codec_name,"h264");assert.equal(stream.nb_read_frames,"150");assert.equal(stream.width,1080);assert.equal(stream.height,1920);assert.ok(Math.abs(Number(stream.duration)-5)<.002);execFileSync("ffmpeg",["-v","error","-xerror","-i",mp4,"-map","0:v:0","-f","null","-"],{timeout:120000});
  assert.equal(hits.length,before);assert.deepEqual(external,[]);assert.deepEqual(nonRead,[]);assert.deepEqual(errors,[]);
  console.log("FOUNDATION_PWA_RESULT",JSON.stringify({browser:b.version(),assets:v2.assets.length,bytes:pack1.bytes,oldVersion:v1.version,newVersion:v2.version,corruptRejected:true,waitingWhileExport:true,parentCachesPreserved:true,repair:true,offlineReopen:true,originalHashesMatch:true,offlineEdit:true,fontsLoaded:true,offlineFrames:150,fullDecode:true,offlineOriginHits:0,externalRequests:0,nonReadRequests:0,pageErrors:0}));
 }finally{await b.close();if(server.listening){server.close();server.closeAllConnections();}fs.rmSync(tmp,{recursive:true,force:true});}}
main().catch(e=>{console.error("FOUNDATION_PWA_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true});});
