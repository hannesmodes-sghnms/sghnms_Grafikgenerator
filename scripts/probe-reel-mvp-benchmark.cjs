// Production renderer benchmark; synthetic/public-domain inputs only, no private media.
const {chromium,webkit}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-mvp-benchmark-")),kind=process.env.BENCH_CODEC||"avc";
assert.ok(["avc","hevc"].includes(kind));
const templates=["dynamic-sports","documentary","photo-collage","cinematic-parallax"],selection=process.env.BENCH_TEMPLATE||"all";assert.ok(selection==="all"||templates.includes(selection));
const mime={".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".wasm":"application/wasm",".png":"image/png",".ttf":"font/ttf"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
const run=(bin,args)=>execFileSync(bin,args,{timeout:240000,maxBuffer:40*1024*1024}),ff=args=>run("ffmpeg",["-v","error","-nostdin",...args]);
const sha=b=>createHash("sha256").update(b).digest("hex");
async function fixture(){
 for(let n=0;n<3;n++){try{const r=await fetch("https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png",{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error("Fixture HTTP "+r.status);const b=Buffer.from(await r.arrayBuffer());assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),"834cda0012478c5edc8d43bade96d315dedeaab4");return b;}catch(e){if(n===2)throw e;}}
}
function compare(a,b){assert.equal(a.length,b.length);let sum=0,max=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);sum+=d;max=Math.max(max,d);}return {mean:sum/a.length,max};}
async function main(){
 const sample=await fixture(),clips=[];
 for(const [i,dims] of ["640x360","360x640"].entries()){const f=path.join(tmp,"clip-"+i+".mp4");ff(["-f","lavfi","-i","testsrc2=s="+dims+":r=25:d=4","-f","lavfi","-i","sine=frequency="+(440+i*220)+":sample_rate=48000:duration=4","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart","-t","4",f]);clips.push(fs.readFileSync(f));}
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
  const c=await b.newContext({acceptDownloads:true,viewport:{width:1280,height:900}}),p=await c.newPage(),errors=[],external=[],nonRead=[],modelRequests=[];await c.addInitScript(()=>{try{sessionStorage.setItem("sghnms-reel-workspace-mode","full");}catch{}});p.setDefaultTimeout(180000);
  p.on("pageerror",e=>errors.push(e.message));p.on("console",m=>{if(["error","warning"].includes(m.type()))console.log("MVP_BENCHMARK_BROWSER",m.type(),m.text());});p.on("requestfailed",r=>console.log("MVP_BENCHMARK_REQUEST_FAILED",r.url(),r.failure()?.errorText));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());if(r.method()!=="GET")nonRead.push(r.method());if(r.url().includes("/models/depth-anything-v2-small/"))modelRequests.push(r.url());});
  await p.goto(origin+"/reels/?reel=true");await p.locator("#create-project").waitFor();
  const capability=await p.evaluate(async kind=>{const mb=await import("/vendor/mediabunny/1.66.5/mediabunny.min.mjs");return {audio:await mb.canEncodeAudio("aac",{numberOfChannels:2,sampleRate:48000,quality:new mb.Quality({bitrate:128000})}),video:await mb.canEncodeVideo(kind,{width:1080,height:1920,frameRate:30,quality:new mb.Quality({bitrate:kind==="hevc"?5000000:8000000})}),webgl2:!!document.createElement("canvas").getContext("webgl2")};},kind);console.log("MVP_BENCHMARK_CAPABILITY",JSON.stringify(capability));assert.ok(capability.audio&&capability.video&&capability.webgl2,"Native codec/AAC/WebGL2 capability missing; no fallback.");
  const photos=await p.evaluate(async bytes=>{
   const url=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:"image/png"})),im=new Image();im.src=url;await im.decode();
   try{return await Promise.all([[1080,1920],[1600,900],[1200,1200],[900,1600]].map(async([w,h],i)=>{
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;const x=canvas.getContext("2d");x.fillStyle=["#20385b","#cf3d48","#a4a4a4","#587887"][i];x.fillRect(0,0,w,h);
    const s=Math.min(w,h)*.86;x.drawImage(im,(w-s)/2,(h-s)/2,s,s);
    if(i===1)x.drawImage(im,0,h*.32,h*.46,h*.46);
    const blob=await new Promise(r=>canvas.toBlob(r,"image/png"));return Array.from(new Uint8Array(await blob.arrayBuffer()));
   }));}finally{URL.revokeObjectURL(url);}
  },Array.from(sample));
  const inputs=[...photos.slice(0,3).map((x,i)=>({name:"photo-"+i+".png",mimeType:"image/png",buffer:Buffer.from(x)})),{name:"landscape.mp4",mimeType:"video/mp4",buffer:clips[0]},{name:"photo-3.png",mimeType:"image/png",buffer:Buffer.from(photos[3])},{name:"portrait.mp4",mimeType:"video/mp4",buffer:clips[1]}];
  const expectedHashes=inputs.map(x=>sha(x.buffer)),results=[];
  const graphics=await p.evaluate(()=>{const c=document.createElement("canvas"),gl=c.getContext("webgl2"),ext=gl?.getExtension("WEBGL_debug_renderer_info");const out={renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER),vendor:ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL):gl?.getParameter(gl.VENDOR)};gl?.getExtension("WEBGL_lose_context")?.loseContext();return out;});
  const report={browser:b.version(),platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0]?.model,cores:os.cpus().length,memory:os.totalmem(),kind,selection,capability,graphics,results,complete:false};
  const checkpoint=()=>fs.writeFileSync("mvp-benchmark-"+kind+".json",JSON.stringify(report,null,2));checkpoint();
  for(const template of templates.filter(t=>selection==="all"||t===selection)){
   await p.locator("#new-title").fill("Benchmark "+template);await p.locator("#template").selectOption(template);await p.locator("#create-project").click();await p.waitForFunction(t=>document.getElementById("project-title").textContent==="Benchmark "+t&&!document.getElementById("files").disabled,template);
   const importStart=Date.now();await p.locator("#files").setInputFiles(inputs);await p.waitForFunction(()=>document.getElementById("status").textContent==="6 von 6 Dateien lokal importiert."&&!document.getElementById("files").disabled);const importMs=Date.now()-importStart;
   // Fix seed before generating drafts so both codec jobs use the same recipe.
   await p.evaluate(async template=>{const api=await import("/reels/storage/projects.js"),row=(await api.listProjects()).find(x=>x.title==="Benchmark "+template),e=await api.getProject(row.projectId);await api.saveProject({...e.project,seed:42},{expectedRevision:e.revision});},template);
   await p.reload();await p.locator("#projects li").filter({hasText:"Benchmark "+template}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(t=>document.getElementById("project-title").textContent==="Benchmark "+t&&!document.getElementById("files").disabled,template);
   // Deterministic plan via actual editor, exact 450-frame target.
   await p.locator("#draft-seconds").fill("15");await p.locator("#draft-generate").click();await p.waitForFunction(()=>!document.getElementById("draft-apply").disabled);
   await p.locator("#draft-select").selectOption("balanced");await p.locator("#draft-apply").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Entwurf übernommen. Szenen können jetzt bearbeitet werden."&&!document.getElementById("export-avc").disabled);
   // One common branded Edo overlay, exact same photo correction and original AAC settings.
   const prepared=await p.evaluate(async({template,kind})=>{
    const api=await import("/reels/storage/projects.js"),{normalizeProject}=await import("/reels/engine/project.js"),{compileTimeline}=await import("/reels/engine/timeline.js"),row=(await api.listProjects()).find(x=>x.title==="Benchmark "+template),e=await api.getProject(row.projectId);
    const scenes=e.project.scenes.map((s,i)=>({...s,...(s.trim?{originalAudioEnabled:true,audioSettings:{volume:.5,fadeInFrames:3,fadeOutFrames:3}}:{}),...(i===0?{textOverlays:[{id:"benchmark-text",text:"SPIELTAG",font:"Edo",x:.5,y:.65,size:.09,fill:"#FFFFFF",stroke:"#000000",wrap:true}]}:{})}));
    const project=normalizeProject({...e.project,scenes,branding:{logo:true,team:"SG Handball Neumünster"},output:{...e.project.output,quality:"standard",codecPreference:kind},photoDefaults:{brightness:.05,contrast:.05,saturation:.05,sharpness:.1}});
    const saved=await api.saveProject(project,{expectedRevision:e.revision});return {id:row.projectId,project:saved.project,total:compileTimeline(saved.project).totalFrames};
   },{template,kind});
   assert.equal(prepared.total,450);assert.deepEqual(prepared.project.scenes.flatMap(s=>s.mediaRefs),prepared.project.media.map(m=>m.id));assert.equal(prepared.project.scenes.filter(s=>s.trim).length,2);
   await p.reload();await p.locator("#projects li").filter({hasText:"Benchmark "+template}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(t=>document.getElementById("project-title").textContent==="Benchmark "+t&&!document.getElementById("export-avc").disabled,template);
   let depthMs=0,depthCount=0;
   if(template==="cinematic-parallax"){
    const start=Date.now();await p.locator("#depth-prepare").click();await p.waitForFunction(()=>!document.getElementById("depth-prepare").disabled,{},{timeout:540000});const depthStatus=await p.locator("#status").textContent();console.log("MVP_BENCHMARK_DEPTH",JSON.stringify({template,status:depthStatus,report:await p.locator("#depth-report").textContent(),ms:Date.now()-start}));assert.equal(depthStatus,"Tiefenkarten lokal vorbereitet.");depthMs=Date.now()-start;depthCount=prepared.project.scenes.filter(s=>s.motion.type==="parallax").length;assert.equal(depthCount,4);
   }
   const fingerprint=()=>p.evaluate(async id=>{
    const api=await import("/reels/storage/projects.js"),e=await api.getProject(id),hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await b.arrayBuffer())),n=>n.toString(16).padStart(2,"0")).join("");
    const hashes=await Promise.all(e.project.media.map(async m=>hash(await api.getOriginal(id,m.id,e.revision)))),depth=[];
    for(const m of e.project.media.filter(m=>m.kind==="image")){const d=await api.getDepth(id,m.id,e.revision);if(d)depth.push(d.sha256);}
    return {project:e.project,hashes,depth};
   },prepared.id);
   const before=await fingerprint();assert.deepEqual(before.hashes,expectedHashes);assert.equal(before.depth.length,depthCount);
   const modelsBefore=modelRequests.length,outputs=[],decoded=[];
   for(let repeat=0;repeat<2;repeat++){
    const start=Date.now();await p.locator("#export-"+kind).click();
    let lastFrame=-1,lastAdvance=start,lastStatus="",nextLog=0;
    try{
     while(true){
      const state=await p.evaluate(()=>({busy:document.getElementById("export-avc").disabled,status:document.getElementById("status").textContent}));const now=Date.now(),match=state.status.match(/^Render (\d+) \/ (\d+)/),frame=match?Number(match[1]):null;
      if(frame!==null&&frame>lastFrame){lastFrame=frame;lastAdvance=now;}else if(frame===null&&state.status!==lastStatus){lastAdvance=now;}
      lastStatus=state.status;
      if(now>=nextLog||!state.busy){const progress={template,kind,repeat,elapsedMs:now-start,lastFrame,status:state.status,busy:state.busy};console.log("MVP_BENCHMARK_PROGRESS",JSON.stringify(progress));report.active=progress;checkpoint();nextLog=now+15000;}
      if(!state.busy)break;
      if(now-lastAdvance>120000)throw Error("No export progress for 120s; last frame "+lastFrame+"; "+lastStatus);
      if(now-start>720000)throw Error("Export exceeded 720s diagnostic ceiling; last frame "+lastFrame+"; "+lastStatus);
      await new Promise(resolve=>setTimeout(resolve,3000));
     }
    }catch(error){report.failure={template,kind,repeat,lastFrame,lastStatus,elapsedMs:Date.now()-start,error:String(error.message||error)};checkpoint();console.log("MVP_BENCHMARK_STALLED",JSON.stringify(report.failure));await p.locator("#render-cancel").click({timeout:5000}).catch(()=>{});throw error;}
    const wallMs=Date.now()-start,r=JSON.parse(await p.locator("#export-report").textContent());delete report.active;
    console.log("MVP_BENCHMARK_EXPORT",JSON.stringify({template,kind,repeat,wallMs,run:r}));
    assert.equal(r.status,"deterministic-output",r.error);assert.equal(r.track.packetCount,450);assert.equal(r.drawnFrames,450);assert.equal(r.track.width,1080);assert.equal(r.track.height,1920);assert.equal(r.track.timestampsMatch,true);assert.equal(r.audioValidated,true);assert.equal(r.capability.video,true);assert.equal(r.capability.audioRequired,true);assert.equal(r.capability.audioSupported,true);for(const k of ["drawMs","videoSubmitMs","finalizeMs","aacSubmitMs","outputStartMs","yieldMs"])assert.ok(Number.isFinite(r.encoderTiming?.[k])&&r.encoderTiming[k]>=0,k);for(const k of ["setupMs","sceneOpenMs","videoSampleMs","parallaxSubmitCompositeMs","paint2dMs","textMs","transitionMs","brandMs"])assert.ok(Number.isFinite(r.rendererTiming?.[k])&&r.rendererTiming[k]>=0,k);assert.ok(r.rendererTiming.sceneOpens>0);
    assert.equal(r.videoFrames,prepared.project.scenes.filter(s=>s.trim).reduce((n,s)=>n+s.durationFrames,0));if(depthCount)assert.equal(r.parallaxFrames,prepared.project.scenes.filter(s=>s.motion.type==="parallax").reduce((n,s)=>n+s.durationFrames,0));
    const d=p.waitForEvent("download");await p.locator("#export-download").click();const f=path.join(tmp,template+"-"+repeat+".mp4");await(await d).saveAs(f);
    const streams=JSON.parse(run("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",f])).streams,v=streams.find(s=>s.codec_type==="video"),audio=streams.find(s=>s.codec_type==="audio");
    assert.equal(streams.length,2);assert.equal(v.codec_name,kind==="hevc"?"hevc":"h264");assert.equal(v.width,1080);assert.equal(v.height,1920);assert.equal(v.nb_read_frames,"450");assert.equal(v.avg_frame_rate,"30/1");assert.ok(Math.abs(Number(v.duration)-15)<.002);assert.equal(audio.codec_name,"aac");assert.ok(Math.abs(Number(audio.duration)-15)<.06);
    ff(["-xerror","-i",f,"-map","0:v:0","-map","0:a:0","-f","null","-"]);
    const rgb=ff(["-xerror","-i",f,"-map","0:v:0","-an","-vf","scale=64:112,format=rgb24","-fps_mode","passthrough","-f","rawvideo","-"]);assert.equal(rgb.length,450*64*112*3);decoded.push(rgb);
    const pcm=ff(["-xerror","-copyts","-i",f,"-map","0:a:0","-vn","-af","aresample=48000:async=1:first_pts=0","-ac","1","-ar","48000","-f","s16le","-"]);
    assert.ok(pcm.length>=15*48000*2-4800);let peak=0;for(let i=0;i+1<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));assert.ok(peak>100);
    outputs.push({renderMs:r.renderMs,validationMs:r.validationMs,encoderTiming:r.encoderTiming,rendererTiming:r.rendererTiming,depthPreparationMs:r.depthPreparationMs,audioPreparationMs:r.audioPreparationMs,capabilityMs:r.capabilityMs,wallMs,bytes:fs.statSync(f).size,videoFrames:r.videoFrames,transitionFrames:r.transitionFrames,parallaxFrames:r.parallaxFrames,fullDecode:true,within120s:r.renderMs<=120000,sha256:sha(fs.readFileSync(f))});
    await p.locator("#export-cover").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="PNG-Cover bereit."&&!document.getElementById("export-cover").disabled);const pngDownload=p.waitForEvent("download");await p.locator("#export-download").click();const pngFile=path.join(tmp,template+"-"+repeat+".png");await(await pngDownload).saveAs(pngFile);const png=fs.readFileSync(pngFile);assert.equal(png.readUInt32BE(16),1080);assert.equal(png.readUInt32BE(20),1920);outputs.at(-1).coverSha256=sha(png);report.active={template,kind,repeat,completedExport:outputs.at(-1)};checkpoint();
    await p.reload();await p.locator("#projects li").filter({hasText:"Benchmark "+template}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(t=>document.getElementById("project-title").textContent==="Benchmark "+t&&!document.getElementById("export-avc").disabled,template);
    assert.deepEqual(await fingerprint(),before);
   }
   const delta=compare(...decoded);assert.ok(delta.mean<=2,JSON.stringify(delta));assert.equal(outputs[0].coverSha256,outputs[1].coverSha256);assert.equal(modelRequests.length,modelsBefore);
   const templateReport={template,kind,frames:450,seconds:15,sourceCount:6,sceneCount:prepared.project.scenes.length,importMs,depthMs,depthCount,outputs,repeatMeanRGBDelta:delta.mean,repeatMaxRGBDelta:delta.max,originalHashesMatch:true,reopen:true,noReinference:true,coverRepeat:true};
   console.log("MVP_BENCHMARK_TEMPLATE",JSON.stringify(templateReport));results.push(templateReport);delete report.active;checkpoint();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(nonRead,[]);
  Object.assign(report,{complete:true,allWithin120s:results.every(x=>x.outputs.every(o=>o.within120s)),externalRequests:0,nonReadRequests:0,pageErrors:0});checkpoint();console.log("MVP_BENCHMARK_RESULT",JSON.stringify(report));
 }finally{await b.close();server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("MVP_BENCHMARK_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});});
