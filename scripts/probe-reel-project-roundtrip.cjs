const {chromium}=require(process.env.PLAYWRIGHT_PATH);
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),os=require("node:os"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-roundtrip-")),hash=b=>createHash("sha256").update(b).digest("hex");
const root=path.resolve("dist"),hits=[];
const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".wasm":"application/wasm",".json":"application/json",".png":"image/png",".onnx":"application/octet-stream"};
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));
 hits.push(u.pathname);
 if(!f.startsWith(root+path.sep)){res.statusCode=403;return res.end();}
 res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");
 const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);
});
async function main(){
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port,url=origin+"/reel-poc/offline/?reel=true";
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
  const c=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
  let page=await c.newPage();const errors=[];const track=p=>p.on("pageerror",e=>errors.push(e.message));track(page);
  await page.goto(origin+"/reel-poc/offline/");assert.equal(await page.locator("#lab").isVisible(),false);
  await page.evaluate(async()=>{await navigator.serviceWorker.register("/sw.js");await navigator.serviceWorker.ready;});
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.scriptURL.endsWith("/sw.js"));
  const rootBefore=await page.evaluate(()=>caches.keys());assert.ok(rootBefore.some(k=>k.startsWith("sghnms-generator-")));
  await page.goto(url);await page.locator("#lab").waitFor();
  console.log("BROWSER",browser.version());
  await page.locator("#install").click();
  await page.waitForFunction(()=>document.getElementById("pack").textContent.startsWith("Offline-Paket vollständig")&&!document.getElementById("install").disabled,{},{timeout:150000});
  const read=async()=>JSON.parse(await page.locator("#diagnostics").textContent());
  console.log("PACK",JSON.stringify((await read()).pack));
  const keys=await page.evaluate(()=>caches.keys());assert.ok(rootBefore.every(k=>keys.includes(k)));console.log("CACHE_KEYS",JSON.stringify(keys));
  const photo=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=480;c.height=640;const x=c.getContext("2d");x.fillStyle="#a5adba";x.fillRect(0,0,480,640);x.fillStyle="#20385b";x.fillRect(120,180,240,350);x.fillStyle="#cf3d48";x.beginPath();x.arc(240,130,80,0,Math.PI*2);x.fill();return c.toDataURL("image/png").split(",")[1];});
  await page.locator("#photo").setInputFiles({name:"synthetic.png",mimeType:"image/png",buffer:Buffer.from(photo,"base64")});
  await page.waitForFunction(()=>!document.getElementById("save").disabled);
  await page.locator("#title").fill("Offline Test");
  await page.locator("#data").click();
  await page.waitForFunction(()=>!document.getElementById("data").disabled,{},{timeout:25000});
  if(await page.locator("#result option[value='504541']").count()){
   await page.locator("#result").selectOption("504541");
  }else{
   console.log("PUBLIC_SOURCE_UI_BLOCKED",await page.locator("#status").textContent());
   // No synthetic SG data: obtain existing public snapshot read-only on the runner.
   // Browser same-origin production path tested in Data Motion PR. Localhost CORS is not required.
   const r=await fetch("https://hannesmodes-sghnms.github.io/sghnms_analytics/data/matches.json",{signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error("Public source HTTP "+r.status);
   const payload=await r.json();
   await page.evaluate(async payload=>{
    const {readMatches}=await import("/reel-poc/data/data-core.js"),{saveProject}=await import("/reel-poc/offline/store.js");
    const s=readMatches(payload),m=s.matches.find(x=>x.id==="504541");if(!m)throw Error("Missing match");
    const f=document.getElementById("photo").files[0];
    await saveProject({schema:1,id:"public-snapshot",title:"Offline Snapshot",photo:new Blob([f],{type:f.type}),depth:null,mode:"slide",strength:100,snapshot:{match:m,generatedAt:s.generatedAt}});
   },payload);
   await page.reload();await page.locator("#projects option[value='public-snapshot']").waitFor({state:"attached"});
   await page.locator("#projects").selectOption("public-snapshot");await page.locator("#open").click();await page.waitForFunction(()=>document.getElementById("status").textContent==="Projekt wieder geöffnet.");
  }
  await page.locator("#save").click();await page.waitForFunction(()=>document.getElementById("status").textContent==="Projekt lokal gespeichert."&&!document.getElementById("save").disabled);
  const id=await page.locator("#projects").inputValue();assert.ok(id);
  await c.setOffline(true);await page.close();
  // DevTools offline mode can leave SW update/background requests on a separate target.
  // Shut down the actual origin, including existing connections, before reopening.
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  await assert.rejects(fetch(origin+"/reel-poc/offline/index.html",{signal:AbortSignal.timeout(3000)}));
  console.log("ORIGIN_UNREACHABLE",true);
  const before=hits.length;page=await c.newPage();track(page);
  await page.goto(url,{waitUntil:"domcontentloaded"});await page.locator("#projects option").nth(1).waitFor({state:"attached"});
  assert.equal(await page.evaluate(()=>navigator.onLine),false);
  await page.locator("#projects").selectOption(id);await page.locator("#open").click();await page.waitForFunction(()=>document.getElementById("status").textContent==="Projekt wieder geöffnet.");
  assert.ok((await page.locator("#snapshot").textContent()).includes("Gespeichertes Ergebnis"));
  await page.locator("#depth").click();await page.waitForFunction(()=>!document.getElementById("depth").disabled,{},{timeout:100000});
  const models1=(await read()).models;console.log("DEPTH",JSON.stringify(models1));assert.ok(models1.some(m=>m.kind==="depth"&&m.offline));
  await page.locator("#person").click();await page.waitForFunction(()=>!document.getElementById("person").disabled,{},{timeout:100000});
  const models2=(await read()).models;console.log("MODELS",JSON.stringify(models2));assert.ok(models2.some(m=>m.kind==="person"&&m.offline));
  await page.locator("#mode").selectOption("dolly");await page.locator("#strength").fill("80");await page.locator("#save").click();
  await page.waitForFunction(()=>document.getElementById("status").textContent==="Projekt lokal gespeichert."&&!document.getElementById("save").disabled);
  await page.reload();await page.locator("#projects option").nth(1).waitFor({state:"attached"});await page.locator("#projects").selectOption(id);await page.locator("#open").click();await page.waitForFunction(()=>document.getElementById("status").textContent==="Projekt wieder geöffnet.");
  assert.equal(await page.locator("#mode").inputValue(),"dolly");assert.equal(await page.locator("#strength").inputValue(),"80");
  const record=async id=>page.evaluate(async id=>{const {getProject}=await import("/reel-poc/offline/store.js"),p=await getProject(id),hash=async b=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",await b.arrayBuffer()))].map(x=>x.toString(16).padStart(2,"0")).join("");return {schema:p.schema,title:p.title,mode:p.mode,strength:p.strength,snapshot:p.snapshot,photo:await hash(p.photo),depth:await hash(p.depth)};},id);
  const state=await record(id);
  const wait=async(text,control="save")=>page.waitForFunction(({text,control})=>document.getElementById("status").textContent===text&&!document.getElementById(control).disabled,{text,control},{timeout:180000});
  const getFile=async(control,name)=>{const event=page.waitForEvent("download");await page.locator("#"+control).click();const dl=await event,f=path.join(tmp,name);await dl.saveAs(f);return f;};
  const pngs=async tag=>{const result=[];for(const value of ["0","250","750"]){await page.locator("#phase").fill(value);const f=await getFile("png",tag+"-"+value+".png");await wait("PNG erstellt.");const buf=fs.readFileSync(f);assert.equal(buf.readUInt32BE(16),1080);assert.equal(buf.readUInt32BE(20),1920);result.push({file:f,sha256:hash(buf),phase:value});}return result;};
  const video=async tag=>{await page.locator("#avc").click();await wait("deterministic-output","avc");const report=(await read()).runs.at(-1);assert.equal(report.track.packetCount,180);assert.equal(report.hasDepth,true);assert.equal(report.hasSnapshot,true);assert.equal(report.offline,true);const f=await getFile("download",tag+".mp4");const v=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",f],{encoding:"utf8",timeout:120000})).streams;assert.equal(v.length,1);assert.equal(v[0].codec_name,"h264");assert.equal(v[0].nb_read_frames,"180");assert.equal(v[0].width,1080);assert.equal(v[0].height,1920);assert.ok(Math.abs(Number(v[0].duration)-6)<.002);return execFileSync("ffmpeg",["-v","error","-xerror","-i",f,"-map","0:v:0","-vf","scale=64:112","-fps_mode","passthrough","-pix_fmt","rgb24","-f","rawvideo","-"],{timeout:120000,maxBuffer:16*1024*1024});};
  const firstPng=await pngs("original"),firstVideo=await video("original");assert.equal(firstVideo.length,180*64*112*3);
  const file=await getFile("backup-export","test.sghp");await wait("Projekt-Backup erstellt.");
  const backup=fs.readFileSync(file),corrupt=Buffer.from(backup);corrupt[corrupt.length-1]^=1;
  const count=await page.locator("#projects option").count();
  await page.locator("#backup-import").setInputFiles({name:"corrupt.sghp",mimeType:"application/octet-stream",buffer:corrupt});
  await wait("Backup-Prüfsumme stimmt nicht","backup-import");
  assert.equal(await page.locator("#projects option").count(),count);assert.deepEqual(await record(id),state);
  await page.locator("#backup-import").setInputFiles(file);await wait("Backup als neues Projekt importiert.");
  const copy=await page.locator("#projects").inputValue();assert.notEqual(copy,id);assert.deepEqual(await record(copy),state);assert.deepEqual(await record(id),state);
  await page.close();page=await c.newPage();track(page);await page.goto(url,{waitUntil:"domcontentloaded"});
  await page.locator("#projects option[value='"+copy+"']").waitFor({state:"attached"});await page.locator("#projects").selectOption(copy);await page.locator("#open").click();await wait("Projekt wieder geöffnet.");
  assert.deepEqual(await record(copy),state);assert.equal((await read()).models.length,0);
  const restoredPng=await pngs("restored"),pngResults=[];
  const decodePng=file=>execFileSync("ffmpeg",["-v","error","-xerror","-i",file,"-frames:v","1","-pix_fmt","rgb24","-f","rawvideo","-"],{timeout:120000,maxBuffer:16*1024*1024});
  for(let i=0;i<firstPng.length;i++){
   const a=firstPng[i],b=restoredPng[i],x=decodePng(a.file),y=decodePng(b.file);assert.equal(x.length,1080*1920*3);assert.equal(y.length,x.length);
   let sum=0,max=0,different=0,minX=1080,minY=1920,maxX=-1,maxY=-1;for(let j=0;j<x.length;j+=3){let changed=false;for(let k=0;k<3;k++){const delta=Math.abs(x[j+k]-y[j+k]);sum+=delta;max=Math.max(max,delta);changed||=delta>0;}if(changed){different++;const px=(j/3)%1080,py=Math.floor(j/3/1080);minX=Math.min(minX,px);minY=Math.min(minY,py);maxX=Math.max(maxX,px);maxY=Math.max(maxY,py);}}
   // Exact source hashes and settings remain mandatory. Allow only sparse one-level RGB rounding at rasterized edges.
   const entry={phase:a.phase,byteIdentical:a.sha256===b.sha256,pixelIdentical:different===0,differentPixels:different,meanRgbDelta:sum/x.length,maxRgbDelta:max,bounds:different?[minX,minY,maxX,maxY]:null,visualEquivalent:max<=1&&different<=Math.floor(1080*1920*.0001)&&sum/x.length<=.0001};pngResults.push(entry);console.log("ROUNDTRIP_PNG",JSON.stringify(entry));
  }
  assert.ok(pngResults.every(x=>x.visualEquivalent),"Full-resolution decoded PNG exceeds sparse rounding tolerance");
  const secondVideo=await video("restored");assert.equal((await read()).models.length,0);assert.equal(secondVideo.length,firstVideo.length);let sum=0,max=0;for(let i=0;i<firstVideo.length;i++){const diff=Math.abs(firstVideo[i]-secondVideo[i]);sum+=diff;max=Math.max(max,diff);}const mean=sum/firstVideo.length;console.log("ROUNDTRIP_MP4_COMPARE",JSON.stringify({decodedFrames:360,meanPixelDelta:mean,maxPixelDelta:max}));assert.ok(mean<=2,"Visual delta exceeds 2/255: "+mean);
  console.log("ROUNDTRIP_RESULT",JSON.stringify({backupBytes:backup.length,metadataAndMediaHashesMatch:true,corruptionRejected:true,originalPreserved:true,visuallyEquivalentPngs:pngResults.filter(x=>x.visualEquivalent).length,identicalPngPixels:pngResults.filter(x=>x.pixelIdentical).length,byteIdenticalPngs:pngResults.filter(x=>x.byteIdentical).length,pngResults,decodedFrames:360,meanPixelDelta:mean,maxPixelDelta:max,modelRecomputed:false,offline:true}));
  page.once("dialog",d=>d.accept());await page.locator("#delete").click();await page.waitForFunction(()=>document.getElementById("status").textContent==="Projekt gelöscht."&&!document.getElementById("new").disabled);
  await page.locator("#projects").selectOption(id);await page.locator("#open").click();await wait("Projekt wieder geöffnet.");
  const frame=()=>page.locator("#canvas").evaluate(c=>c.toDataURL());await page.locator("#phase").fill("0");const first=await frame();await page.locator("#phase").fill("250");assert.notEqual(first,await frame());
  const png=page.waitForEvent("download");await page.locator("#png").click();assert.equal((await png).suggestedFilename(),"sghnms-offline.png");await page.waitForFunction(()=>!document.getElementById("png").disabled);
  await page.locator("#avc").click();await page.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:180000});
  const r=(await read()).runs.at(-1);console.log("EXPORT",JSON.stringify(r));assert.equal(r.status,"deterministic-output");assert.equal(r.track.packetCount,180);assert.equal(r.offline,true);assert.equal(r.hasDepth,true);assert.equal(r.hasSnapshot,true);
  const dl=page.waitForEvent("download");await page.locator("#download").click();assert.equal((await dl).suggestedFilename(),"sghnms-offline-avc.mp4");
  const saved=await page.evaluate(async id=>{const {getProject}=await import("/reel-poc/offline/store.js"),p=await getProject(id);return {photoBytes:p.photo.size,depthBytes:p.depth.size,score:[p.snapshot.match.own,p.snapshot.match.other],mode:p.mode,strength:p.strength};},id);
  console.log("SAVED",JSON.stringify(saved));assert.deepEqual(saved.score,[30,22]);
  await page.locator("#projects").selectOption(id);page.once("dialog",d=>d.accept());await page.locator("#delete").click();await page.waitForFunction(()=>document.getElementById("status").textContent==="Projekt gelöscht.");
  assert.equal(await page.locator("#projects option").count(),1);
  console.log("OFFLINE_SERVER_HITS",JSON.stringify(hits.slice(before)));assert.equal(hits.length,before);
  console.log("JS_ERRORS",JSON.stringify(errors));assert.equal(errors.length,0);
  console.log("FINAL_RESULT passed");
 }finally{await browser.close();if(server.listening)server.close();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;if(server.listening)server.close();});
