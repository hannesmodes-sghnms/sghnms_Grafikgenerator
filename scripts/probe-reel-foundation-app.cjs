const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-foundation-app-")),mime={".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
async function main(){
 const clip=path.join(tmp,"clip.mp4");execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","color=c=red:s=320x240:r=25:d=2","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",clip]);
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{const ctx=await b.newContext({viewport:{width:1280,height:900},serviceWorkers:"block",acceptDownloads:true}),p=await ctx.newPage(),errors=[],requests=[],external=[],nonRead=[];p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{requests.push(r.url());if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());if(r.method()!=="GET")nonRead.push(r.method());});
 for(const flag of ["","?reel=false","?reel=True","?reel=true&reel=true"]){await p.goto(origin+"/reels/"+flag);assert.equal(await p.locator("#workspace").isVisible(),false);assert.equal(await p.locator("#locked").isVisible(),true);}
 assert.ok(!requests.some(u=>/\/reels\/(app\.(js|css)|storage\/|engine\/|media\/)|\/vendor\/mediabunny\//.test(u)));
 await p.goto(origin+"/reels/?reel=true");await p.locator("#create-project").waitFor();await p.locator("#new-title").fill("CI Projekt");await p.locator("#template").selectOption("documentary");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="CI Projekt"&&!document.getElementById("files").disabled);
 const png=Buffer.from(await p.evaluate(()=>{const c=document.createElement("canvas");c.width=64;c.height=48;const x=c.getContext("2d");x.fillStyle="#20385b";x.fillRect(0,0,64,48);return c.toDataURL("image/png").split(",")[1];}),"base64");
 await p.locator("#files").setInputFiles([{name:"synthetic.png",mimeType:"image/png",buffer:png},{name:"invalid.png",mimeType:"image/png",buffer:Buffer.from("not an image")},{name:"clip.mp4",mimeType:"video/mp4",buffer:fs.readFileSync(clip)}]);
 await p.waitForFunction(()=>document.getElementById("status").textContent.includes("2 von 3 Dateien lokal importiert."),{},{timeout:90000});assert.equal(await p.locator("#media li").count(),2);assert.equal(await p.locator("#import-errors li").count(),1);
 await p.locator("#media li").nth(0).getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===1&&!document.getElementById("files").disabled);
 await p.locator("#media li").nth(1).getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("files").disabled);
 const before=await p.evaluate(async()=>{const api=await import("/reels/storage/projects.js"),list=await api.listProjects(),e=await api.getProject(list[0].projectId),hashes=[];for(const m of e.project.media){const b=await api.getOriginal(e.project.projectId,m.id,e.revision);hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await b.arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join(""));}return {project:e.project,hashes};});
 assert.deepEqual(before.hashes,[createHash("sha256").update(png).digest("hex"),createHash("sha256").update(fs.readFileSync(clip)).digest("hex")]);assert.deepEqual(before.project.scenes.map(s=>s.durationFrames),[90,60]);assert.equal(before.project.media[1].sourceFrames,60);assert.equal(before.project.scenes[1].originalAudioEnabled,false);
 if(process.env.FOUNDATION_RENDER==="1"){
  // Actual shared renderer on generated plans, with temporary in-memory second image reference.
  const templateReport=await p.evaluate(async()=>{
   const api=await import("/reels/storage/projects.js"),{planTemplate}=await import("/reels/engine/templates.js"),{createRenderer}=await import("/reels/engine/render.js");
   const e=await api.getProject((await api.listProjects())[0].projectId),[photo,video]=e.project.media,second={...photo,id:"ci-second-photo",storageKey:e.project.projectId+"/ci-second-photo"};
   const base={...e.project,media:[photo,second,video],scenes:[],cover:{type:"frame",frame:null}};
   const original=id=>api.getOriginal(e.project.projectId,id===second.id?photo.id:id,e.revision);
   const report=[];
   for(const id of ["dynamic-sports","documentary","photo-collage","cinematic-parallax"]){
    const plan=planTemplate({...base,template:{id,version:1}}),canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1920;
    if(id==="cinematic-parallax"){
     let rejected=false;try{const r=await createRenderer({project:plan.project,canvas,loadOriginal:original});await r.dispose();}catch(e){if(!String(e.message).includes("Parallax"))throw e;rejected=true;}
     if(!rejected)throw Error("Depth must not silently become 2D.");report.push({id,requiresDepth:plan.requiresDepth,rejected});continue;
    }
    const r=await createRenderer({project:plan.project,canvas,loadOriginal:original});try{
     const first=await r.draw(0),last=await r.draw(r.timeline.totalFrames-1),pixel=[...canvas.getContext("2d").getImageData(540,960,1,1).data];
     if(first.localFrame!==0||last.sourceFrame!==59||pixel[0]<180||pixel[1]>40||pixel[2]>40)throw Error("Generated plan renderer mismatch "+id);
     report.push({id,frames:r.timeline.totalFrames,scenes:plan.project.scenes.length,collage:plan.project.scenes[0].layout.type==="collage",rendered:r.metrics().drawnFrames});
    }finally{await r.dispose();}
   }
   const after=await api.getProject(e.project.projectId);if(after.revision!==e.revision)throw Error("Planning changed stored project");
   return report;
  });
  assert.equal(templateReport.length,4);assert.equal(templateReport[2].collage,true);assert.equal(templateReport[3].rejected,true);assert.ok(templateReport.slice(0,3).every(x=>x.rendered===2));console.log("MVP_TEMPLATE_RESULT",JSON.stringify(templateReport));

  // Compare the same frame through the preview canvas and separate cover export.
  await p.locator("#preview-frame").fill("90");await p.locator("#preview-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Vorschau bereit."&&!document.getElementById("preview-show").disabled);
  const preview=await p.locator("#preview").evaluate(c=>Array.from(c.getContext("2d").getImageData(540,960,1,1).data));assert.ok(preview[0]>180&&preview[1]<40&&preview[2]<40);
  await p.locator("#cover-frame").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Cover-Frame gespeichert."&&!document.getElementById("export-cover").disabled);
  await p.locator("#export-cover").click();await p.waitForFunction(()=>!document.getElementById("export-download").hidden&&!document.getElementById("export-cover").disabled);
  const cq=p.waitForEvent("download");await p.locator("#export-download").click();const cover=path.join(tmp,"cover.png");await(await cq).saveAs(cover);const pngBytes=fs.readFileSync(cover);assert.equal(pngBytes.readUInt32BE(16),1080);assert.equal(pngBytes.readUInt32BE(20),1920);
  const coverRgb=execFileSync("ffmpeg",["-v","error","-i",cover,"-vf","crop=2:2:540:960,format=rgb24","-f","rawvideo","-"]);assert.deepEqual([...coverRgb.subarray(0,3)],preview.slice(0,3));
  await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("render-cancel").disabled);await p.locator("#render-cancel").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled);assert.equal(await p.locator("#export-download").isVisible(),false);assert.equal(JSON.parse(await p.locator("#export-report").textContent()).status,"cancelled");
  await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:180000});const run=JSON.parse(await p.locator("#export-report").textContent());assert.equal(run.status,"deterministic-output",run.error);assert.equal(run.trackValidated,true);assert.equal(run.track.packetCount,150);assert.equal(run.videoFrames,60);assert.equal(run.drawnFrames,150);
  const q=p.waitForEvent("download");await p.locator("#export-download").click();const mp4=path.join(tmp,"reel.mp4");await(await q).saveAs(mp4);const streams=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",mp4],{encoding:"utf8"})).streams;assert.equal(streams.length,1);assert.equal(streams[0].codec_name,"h264");assert.equal(streams[0].nb_read_frames,"150");assert.equal(streams[0].width,1080);assert.equal(streams[0].height,1920);assert.ok(Math.abs(Number(streams[0].duration)-5)<.002);
  const rgb=execFileSync("ffmpeg",["-v","error","-xerror","-i",mp4,"-vf","crop=2:2:540:960,format=rgb24","-f","rawvideo","-"],{timeout:120000});assert.equal(rgb.length,150*12);for(let i=0;i<150;i++){const [r,g,b]=rgb.subarray(i*12,i*12+3);if(i<90)assert.ok(b>r&&g>r,"Photo frame "+i);else assert.ok(r>180&&g<40&&b<40,"Video frame "+i);}
  console.log("FOUNDATION_RENDER_RESULT",JSON.stringify({frames:150,videoFrames:60,fullDecode:true,cutAtFrame:90,previewCoverMatch:true,cancelVerified:true,renderMs:run.renderMs,codec:run.track.codec,bytes:run.bytes}));
 }
 await p.reload();await p.locator("#projects li").getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("files").disabled);assert.equal(await p.locator("#project-title").textContent(),"CI Projekt");
 await p.setViewportSize({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
 await p.locator("#rename").fill("CI geändert");await p.locator("#save-title").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="CI geändert"&&!document.getElementById("files").disabled);
 await p.locator("#scenes li").first().getByRole("button",{name:"Szene entfernen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===1&&!document.getElementById("files").disabled);assert.equal(await p.locator("#media li").count(),2);
 p.once("dialog",d=>d.accept());await p.locator("#delete-project").click();await p.waitForFunction(()=>document.getElementById("editor").hidden&&document.querySelectorAll("#projects li").length===0);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(nonRead,[]);
 console.log("FOUNDATION_APP_RESULT",JSON.stringify({browser:b.version(),flagIsolation:true,validImports:2,invalidRejected:1,originalHashesMatch:true,source25fpsSampledAt30:true,sceneFrames:[90,60],reopen:true,rename:true,scopedDelete:true,mobileWidth:390,externalRequests:0,nonReadRequests:0,pageErrors:0}));
 }finally{await b.close();server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true});}}
main().catch(e=>{console.error("FOUNDATION_APP_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true});});
