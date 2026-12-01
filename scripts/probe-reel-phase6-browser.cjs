// Phase 6A: actual editor + native codecs on non-Chromium engines.
// Synthetic/public-domain media only. Negative capability is blocked, never passed.
const { firefox, webkit } = require(process.env.PLAYWRIGHT_PATH);
const fs = require("node:fs"), path = require("node:path"), http = require("node:http");
const os = require("node:os"), assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process"), { createHash } = require("node:crypto");
const kind = process.env.REEL_BROWSER;
assert.ok(["firefox","webkit"].includes(kind), "Set REEL_BROWSER=firefox or webkit");
const root = path.resolve("dist"), tmp = fs.mkdtempSync(path.join(os.tmpdir(),"reel-phase6-"));
const report = { engine: kind, os: os.platform(), arch: os.arch(), release: os.release(), commit: process.env.GITHUB_SHA || null, ui: "unverified", codecs: {}, depth: { status: "unverified" }, complete: false };
const checkpoint = () => fs.writeFileSync("phase6-browser-"+kind+".json", JSON.stringify(report,null,2));
const mime = {".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".wasm":"application/wasm",".png":"image/png",".jpg":"image/jpeg",".svg":"image/svg+xml",".ttf":"font/ttf",".woff2":"font/woff2"};
const serverRequests=[];
const server = http.createServer((req,res)=>{
 const u = new URL(req.url,"http://127.0.0.1");
 serverRequests.push(u.pathname);
 const f = path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));
 if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()) return res.writeHead(404).end();
 res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream"); fs.createReadStream(f).pipe(res);
});
const run=(bin,args)=>execFileSync(bin,args,{timeout:180000,maxBuffer:16*1024*1024});
async function publicFixture(){
 const r=await fetch("https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png",{signal:AbortSignal.timeout(30000)});
 assert.ok(r.ok,"Pinned fixture unavailable"); const b=Buffer.from(await r.arrayBuffer());
 assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),"834cda0012478c5edc8d43bade96d315dedeaab4"); return b;
}
async function main(){
 checkpoint();
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 const browser=await ({firefox,webkit}[kind]).launch({headless:true});
 report.browser=browser.version(); checkpoint();
 try {
  const ctx=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true,serviceWorkers:"block"});
await ctx.addInitScript(()=>{try{sessionStorage.setItem("sghnms-reel-workspace-mode","full");}catch{}});
  const p=await ctx.newPage(), requests=[], errors=[], external=[], nonRead=[];
  p.setDefaultTimeout(45000);
  p.on("pageerror",e=>errors.push(String(e.message||e)));
  p.on("request",r=>{if(!/^https?:/.test(r.url()))return;requests.push(r.url());if(new URL(r.url()).origin!==origin)external.push({method:r.method(),url:r.url()});if(r.method()!=="GET")nonRead.push(r.method());});
  // No network access outside the local test origin, including application data reads.
  await ctx.route("**/*",route=>/^https?:/.test(route.request().url())&&new URL(route.request().url()).origin!==origin?route.abort():route.continue());
  const tab=async()=>{await p.locator("#reel-tab").click();await p.locator("#reel-editor-host #create-project").waitFor();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent==="Bereit. Projekte bleiben in diesem Browser.";});};
  const wait=async(id,value)=>p.waitForFunction(({id,value})=>{const e=document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById(id);return e?.textContent===value;},{id,value});
  const idle=async(id)=>p.waitForFunction(id=>{const e=document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById(id);return e&&!e.disabled;},id);
  await p.goto(origin+"/"); assert.equal(await p.locator("#reel-tab").count(),0);
  assert.ok(!requests.some(u=>/\/reels\/(?:mount|app|engine|media|storage)|\/vendor\/reel-depth\//.test(u)),"Reel loaded on normal route");
  await p.goto(origin+"/?reel=true"); await p.locator("#reel-tab").waitFor();
  assert.equal(await p.locator("#graphics-tab").getAttribute("aria-pressed"),"true");
  assert.equal(await p.locator("#reel-editor-host #create-project").count(),0,"Editor eagerly mounted");
  await tab();
  report.capabilities=await p.evaluate(()=>{const c=document.createElement("canvas"),gl=c.getContext("webgl2");const o={videoEncoder:typeof VideoEncoder!=="undefined",videoDecoder:typeof VideoDecoder!=="undefined",webgl2:!!gl,indexedDB:!!window.indexedDB,serviceWorker:!!navigator.serviceWorker};gl?.getExtension("WEBGL_lose_context")?.loseContext();return o;});
  await p.locator("#new-title").fill("Phase6 synthetic");
  await p.locator("#template").selectOption("documentary");
  await p.locator("#create-project").click(); await wait("project-title","Phase6 synthetic"); await idle("files");
  const pictures=await p.evaluate(()=>[[640,480,"#20385b"],[480,640,"#cf3d48"]].map(([w,h,color])=>{const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.fillStyle=color;x.fillRect(0,0,w,h);x.fillStyle="white";x.fillRect(w/4,h/4,w/2,h/2);return c.toDataURL("image/png").split(",")[1];}));
  const inputs=pictures.map((b,i)=>({name:"synthetic-"+i+".png",mimeType:"image/png",buffer:Buffer.from(b,"base64")}));
  await p.locator("#files").setInputFiles(inputs); await wait("status","2 von 2 Dateien lokal importiert."); await idle("draft-generate");
  await p.locator("#draft-seconds").fill("3"); await p.locator("#draft-generate").click(); await idle("draft-apply");
  assert.equal(await p.locator("#draft-select option").count(),3);
  await p.locator("#draft-select").selectOption("balanced"); await p.locator("#draft-apply").click();
  await wait("status","Entwurf übernommen. Szenen können jetzt bearbeitet werden."); await idle("export-cover");
  const fingerprint=()=>p.evaluate(async()=>{
   const api=await import("/reels/storage/projects.js"),{compileTimeline}=await import("/reels/engine/timeline.js");
   const row=(await api.listProjects()).find(r=>r.title==="Phase6 synthetic"),e=await api.getProject(row.projectId),hashes=[];
   for(const m of e.project.media){const b=await api.getOriginal(row.projectId,m.id,e.revision);hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await b.arrayBuffer())),n=>n.toString(16).padStart(2,"0")).join(""));}
   return {project:e.project,hashes,frames:compileTimeline(e.project).totalFrames};
  });
  const before=await fingerprint(); assert.equal(before.frames,90);assert.equal(before.hashes.length,2);
  assert.deepEqual(before.hashes,inputs.map(x=>createHash("sha256").update(x.buffer).digest("hex")));
  const download=async(file)=>{const event=p.waitForEvent("download");await p.locator("#export-download").click();await (await event).saveAs(file);};
  await p.locator("#export-cover").click();await wait("status","PNG-Cover bereit.");await idle("export-cover");
  const png=path.join(tmp,"cover.png");await download(png);
  const bytes=fs.readFileSync(png);assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),1920);
  run("ffmpeg",["-v","error","-xerror","-i",png,"-f","null","-"]);
  // Exercise actual editor's explicit codec selection, not just isConfigSupported().
  for(const codec of ["hevc","avc"]){
   await p.locator("#export-"+codec).click();
   await p.waitForFunction(codec=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;try{const r=JSON.parse(s.getElementById("export-report").textContent);return r.kind===codec&&["deterministic-output","failed","cancelled"].includes(r.status)&&!s.getElementById("export-"+codec).disabled;}catch{return false;}},codec,{timeout:240000});
   const result=JSON.parse(await p.locator("#export-report").textContent());
   report.codecs[codec]={status:"failed",stage:result.stage,capability:result.capability,error:result.error||null,wallMs:result.wallMs,renderMs:result.renderMs};checkpoint();
   if(result.capability?.video===false){
    assert.equal(result.status,"failed");assert.equal(result.stage,"capability");assert.match(result.error,/nicht unterstützt/);assert.equal(await p.locator("#export-download").isVisible(),false);
    report.codecs[codec].status="blocked-native-codec";checkpoint();continue;
   }
   assert.equal(result.status,"deterministic-output",result.error);assert.equal(result.track.packetCount,90);assert.equal(result.drawnFrames,90);
   const file=path.join(tmp,codec+".mp4");await download(file);
   const info=JSON.parse(run("ffprobe",["-v","error","-count_frames","-show_streams","-show_format","-of","json",file]));
   assert.equal(info.streams.length,1);const v=info.streams[0];assert.match(info.format.format_name,/mp4/);
   assert.equal(v.codec_name,codec==="hevc"?"hevc":"h264");assert.equal(v.width,1080);assert.equal(v.height,1920);assert.equal(v.nb_read_frames,"90");assert.equal(v.avg_frame_rate,"30/1");assert.ok(Math.abs(Number(v.duration)-3)<.002);
   run("ffmpeg",["-v","error","-xerror","-i",file,"-map","0:v:0","-f","null","-"]);
   Object.assign(report.codecs[codec],{status:"passed",frames:90,fullDecode:true,bytes:fs.statSync(file).size});checkpoint();
  }
  await p.locator("#graphics-tab").click();assert.equal(await p.locator("#reel-panel").isVisible(),false);
  await p.locator("#reel-tab").click();await idle("export-cover");assert.deepEqual(await fingerprint(),before);
  await p.reload();await tab();
  await p.locator("#projects li").filter({hasText:"Phase6 synthetic"}).getByRole("button",{name:"Öffnen"}).click();await wait("project-title","Phase6 synthetic");await idle("export-cover");assert.deepEqual(await fingerprint(),before);
  await p.setViewportSize({width:390,height:844});assert.equal(await p.locator("#export-cover").isVisible(),true);
  report.mobileViewport=await p.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
  assert.ok(report.mobileViewport.scrollWidth<=report.mobileViewport.width+1,"Root mobile overflow");
  report.ui="passed";report.png={status:"passed",width:1080,height:1920};report.reopen=true;checkpoint();
  const fixture=await publicFixture();
  const depthStartRequest=serverRequests.length;
  report.depth=await p.evaluate(async bytes=>{
   const progress=[],start=performance.now();
   try{
    const client=await import("/reels/media/depth-client.js"),artifactApi=await import("/reels/engine/depth-artifact.js"),media={kind:"image",width:512,height:512};
    const a=await client.inferDepth(new Blob([new Uint8Array(bytes)],{type:"image/png"}),media,{quality:"economy",progress:m=>progress.push(m)});
    const checked=await artifactApi.validateDepth(a,media),data=new Uint8Array(await checked.blob.arrayBuffer());let lo=255,hi=0;for(const x of data){lo=Math.min(lo,x);hi=Math.max(hi,x);}
    if(checked.quality!=="economy"||checked.width!==384||checked.height!==384||data.length!==384*384||hi<=lo)throw Error("Invalid or flat real depth artifact");
    return {status:"passed",quality:checked.quality,width:checked.width,height:checked.height,range:[lo,hi],ms:Math.round(performance.now()-start),progress};
   }catch(e){return {status:"failed",error:String(e?.message||e),ms:Math.round(performance.now()-start),progress};}
  },Array.from(fixture));
  report.depth.runtimeRequests=serverRequests.slice(depthStartRequest).filter(x=>x.includes("/vendor/reel-depth/v1/runtime/"));
  report.pageErrors=errors;report.externalRequests=external;report.nonReadRequests=nonRead;
  report.complete=true;checkpoint();
  assert.deepEqual(errors,[],"Page errors");assert.deepEqual(nonRead,[],"Unexpected non-GET traffic");
  // Expected external *read* attempts are reported, blocked by the harness. No external
  // media request or mutation is allowed. Application offline acceptance is a separate gate.
  assert.ok(external.every(x=>x.method==="GET"&&/^https:\/\/hannesmodes-sghnms\.github\.io\/sghnms_analytics\/data\/(?:matches|standings|coverage|quality|upcoming-team-matches|senior-match-flows)\.json(?:\?.*)?$/.test(x.url)),"Unexpected external request");
  assert.ok(report.depth.runtimeRequests.some(x=>x.endsWith("/ort.wasm.bundle.min.mjs")),"CPU depth must load the WASM-only JS bundle");
  assert.ok(!report.depth.runtimeRequests.some(x=>/jsep|webgpu/i.test(x)),"CPU depth unexpectedly requested JSEP/WebGPU");
  assert.equal(report.depth.status,"passed",report.depth.error);
  assert.ok(report.depth.runtimeRequests.some(x=>x.endsWith("/ort-wasm-simd-threaded.wasm")),"No native WASM-only binary request observed");
  console.log("PHASE6_BROWSER_RESULT",JSON.stringify(report));await ctx.close();
 }finally{await browser.close();}
}
main().catch(e=>{report.failure=String(e?.stack||e);checkpoint();console.error("PHASE6_BROWSER_FAILED",JSON.stringify(report));process.exitCode=1;}).finally(()=>{server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});});
