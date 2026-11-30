const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-foundation-app-")),mime={".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".wasm":"application/wasm"};
const testMatch={id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"HERREN 1",ageGroup:"senior"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:1,away:2},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true};
const testPoint={round:3,position:2,played:2,points:4};
const testStandings={generatedAt:"2026-11-29T12:00:00Z",teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:[{phaseId:"1",phaseName:"Liga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:12,currentRound:3,current:testPoint,history:[{round:1,position:3,played:1,points:2},testPoint],dateHistory:[{date:"2026-11-15",observedAt:"2026-11-15T12:00:00Z",position:3,played:1,points:2,teamCount:12},{date:"2026-11-29",observedAt:"2026-11-29T12:00:00Z",position:2,played:2,points:4,teamCount:12}]}]}]};
const testResults={generatedAt:"2026-11-29T12:00:00Z",matches:[testMatch,{...testMatch,id:2,competitionScope:"nonLeague",statsRelevant:false,result:{home:2,away:1}}]};
let dataResponse=testResults;
const flowQuality={status:"verified",analyticsEligible:true,eventScoreMatchesOfficial:true,durationMatchesExpected:true,expectedDurationSeconds:3600,eventDurationSeconds:3600};
const flowMatch={...testMatch,quality:flowQuality,analyticsAvailable:true,analyticsPath:"match-analytics/1.json"};
const flowDetail=()=>({generatedAt:new Date(Date.parse(dataResponse.generatedAt)+1000).toISOString(),match:flowMatch,quality:flowQuality,analytics:{duration:{analysisSeconds:3600},score:{final:{own:2,opponent:1}},matchFlow:[{seconds:60,score:{own:0,opponent:1},player:"not stored"},{seconds:120,score:{own:1,opponent:1}},{seconds:3500,score:{own:2,opponent:1}}],players:[{name:"not stored"}]}});
function serveDataFixture(u,res){if(u.pathname==="/sghnms_analytics/data/match-analytics/1.json"){res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(flowDetail()));return true;}if(u.pathname==="/sghnms_analytics/data/matches.json"||u.pathname==="/sghnms_analytics/data/standings.json"){res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(u.pathname.endsWith("/matches.json")?dataResponse:testStandings));return true;}return false;}
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");if(serveDataFixture(u,res))return;const f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});

async function cropFixture(){
 const r=await fetch("https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png",{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error("Public domain fixture HTTP "+r.status);
 const b=Buffer.from(await r.arrayBuffer());assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),"834cda0012478c5edc8d43bade96d315dedeaab4");return b;
}

async function main(){
 const clip=path.join(tmp,"clip.mp4");execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","color=c=red:s=320x240:r=25:d=2","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",clip]);
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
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
  // Fast, isolated reproduction of the failed creative frame before expensive
  // legacy model/codec probes. Use the same real renderer and repeated disposals.
  const creativeEarly=await p.evaluate(async()=>{
   const {createProject,normalizeProject}=await import("/reels/engine/project.js"),{planTemplate}=await import("/reels/engine/templates.js"),{createRenderer}=await import("/reels/engine/render.js");
   const source=document.createElement("canvas");source.width=360;source.height=640;const x=source.getContext("2d");x.fillStyle="#e02020";x.fillRect(0,0,360,640);x.fillStyle="#f09030";x.fillRect(0,0,60,640);
   const blob=await new Promise(resolve=>source.toBlob(resolve,"image/png"));const media=["a","b"].map(id=>({id,storageKey:"creative-ci/"+id,kind:"image",mime:"image/png",bytes:blob.size,width:360,height:640,sourceFrames:null,hasAudio:false}));
   const project=planTemplate(normalizeProject({...createProject({projectId:"creative-ci",templateId:"product-showcase",seed:42}),media}),{targetFrames:60}).project;
   const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1920;const report=[];
   const sample=c=>{const ctx=c.getContext("2d");return {background:[...ctx.getImageData(20,20,1,1).data],center:[...ctx.getImageData(Math.floor(c.width/2),Math.floor(c.height/2),1,1).data]};};
   // The original failure sequence reads ONLY after disposal, without a
   // prior readback that could hide a deferred-source lifetime problem.
   for(const frame of [0,15,0,15,25,30,59,15]){
    const r=await createRenderer({project,canvas,loadOriginal:async()=>blob});try{await r.draw(frame);}finally{await r.dispose();}
    report.push({frame,stage:"after-dispose",...sample(canvas)});
   }
   // Additional independent lifetime/reuse check, with both full and
   // adaptive-size output, using one resident renderer over several frames.
   for(const [width,height] of [[1080,1920],[540,960]]){
    const c=document.createElement("canvas");c.width=width;c.height=height;
    const r=await createRenderer({project,canvas:c,loadOriginal:async()=>blob,playback:width!==1080});
    try{for(const frame of [0,15,25,30,45,59,15]){await r.draw(frame);report.push({frame,width,stage:"resident",...sample(c)});}}finally{await r.dispose();}
    report.push({frame:15,width,stage:"after-resident-dispose",...sample(c)});
   }return report;
  });
  for(const entry of creativeEarly){assert.deepEqual(entry.background,[237,241,245,255],JSON.stringify(creativeEarly));assert.equal(entry.center[3],255,JSON.stringify(creativeEarly));}
  console.log("CREATIVE_EARLY_RASTER_RESULT",JSON.stringify(creativeEarly));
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
  assert.ok(run.encoderTiming.drawMs>=0&&run.encoderTiming.videoSubmitMs>=0&&run.encoderTiming.finalizeMs>=0);assert.ok(run.rendererTiming.sceneOpens>=2&&run.rendererTiming.videoSampleMs>=0);assert.equal(run.stage,"complete");assert.equal(run.capability.video,true);
  await p.locator("details").filter({hasText:"Technische Exportdiagnose"}).locator("summary").click();const diagnosticDownload=p.waitForEvent("download");await p.locator("#export-diagnostic").click();const diagnosticFile=path.join(tmp,"export-diagnostic.json");await(await diagnosticDownload).saveAs(diagnosticFile);const diagnostic=JSON.parse(fs.readFileSync(diagnosticFile));assert.equal(diagnostic.status,"deterministic-output");assert.equal(diagnostic.framesSubmitted,150);assert.equal(diagnostic.track.width,1080);assert.ok(!("warnings" in diagnostic)&&!("error" in diagnostic)&&!("audioPreparation" in diagnostic));console.log("MVP_HARDENING_RESULT",JSON.stringify(diagnostic));
  console.log("FOUNDATION_RENDER_RESULT",JSON.stringify({frames:150,videoFrames:60,fullDecode:true,cutAtFrame:90,previewCoverMatch:true,cancelVerified:true,renderMs:run.renderMs,codec:run.track.codec,bytes:run.bytes}));
 }
 await p.reload();await p.locator("#projects li").getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("files").disabled);assert.equal(await p.locator("#project-title").textContent(),"CI Projekt");
 await p.setViewportSize({width:390,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
 await p.locator("#rename").fill("CI geändert");await p.locator("#save-title").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="CI geändert"&&!document.getElementById("files").disabled);
 await p.locator("#scenes li").first().getByRole("button",{name:"Szene entfernen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===1&&!document.getElementById("files").disabled);assert.equal(await p.locator("#media li").count(),2);
 p.once("dialog",d=>d.accept());await p.locator("#delete-project").click();await p.waitForFunction(()=>document.getElementById("editor").hidden&&document.querySelectorAll("#projects li").length===0);
 // End-to-end new project: generation, all three previews, no writes before adoption,
 // multi-tab stale draft protection, scene operations and durable reopen.
 await p.locator("#new-title").fill("MVP Entwürfe");await p.locator("#template").selectOption("documentary");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="MVP Entwürfe"&&!document.getElementById("files").disabled);
 await p.locator("#files").setInputFiles([{name:"synthetic.png",mimeType:"image/png",buffer:png},{name:"clip.mp4",mimeType:"video/mp4",buffer:fs.readFileSync(clip)}]);await p.waitForFunction(()=>document.getElementById("status").textContent.includes("2 von 2 Dateien lokal importiert.")&&!document.getElementById("draft-generate").disabled);
 const read=()=>p.evaluate(async()=>{const api=await import("/reels/storage/projects.js"),row=(await api.listProjects())[0];return api.getProject(row.projectId);});
 const initial=await read();await p.locator("#draft-seconds").fill("3");await p.locator("#draft-generate").click();await p.waitForFunction(()=>document.querySelectorAll("#draft-select option").length===3&&!document.getElementById("draft-apply").disabled);
 for(const id of ["balanced","compact","calm"]){await p.locator("#draft-select").selectOption(id);await p.locator("#draft-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Entwurf: erstes Bild angezeigt."&&!document.getElementById("draft-show").disabled);const rgb=await p.locator("#draft-preview").evaluate(c=>Array.from(c.getContext("2d").getImageData(540,960,1,1).data));assert.ok(rgb[2]>rgb[0]&&rgb[1]>rgb[0]);}
 await p.locator("#draft-play").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Entwurf abgespielt."&&!document.getElementById("draft-play").disabled,{},{timeout:20000});const last=await p.locator("#draft-preview").evaluate(c=>Array.from(c.getContext("2d").getImageData(540,960,1,1).data));assert.ok(last[0]>180&&last[1]<40&&last[2]<40);assert.match(await p.locator("#draft-quality").textContent(),/Wiedergabe: \d+ × \d+/);
 assert.deepEqual(await read(),initial);assert.equal(await p.locator("#scenes li").count(),0);
 await p.evaluate(async()=>{const api=await import("/reels/storage/projects.js"),row=(await api.listProjects())[0],e=await api.getProject(row.projectId);await api.saveProject({...e.project,title:"MVP Entwürfe neu"},{expectedRevision:e.revision});});
 await p.locator("#draft-apply").click();await p.waitForFunction(()=>document.getElementById("status").textContent.includes("anderen Tab")&&!document.getElementById("draft-apply").disabled);assert.equal((await read()).project.scenes.length,0);
 await p.locator("#refresh-projects").click();await p.waitForFunction(()=>document.querySelector("#projects li strong")?.textContent==="MVP Entwürfe neu"&&!document.getElementById("refresh-projects").disabled);await p.locator("#projects li").getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="MVP Entwürfe neu"&&!document.getElementById("draft-generate").disabled);
 await p.locator("#draft-seconds").fill("3");await p.locator("#draft-generate").click();await p.waitForFunction(()=>!document.getElementById("draft-apply").disabled);await p.locator("#draft-select").selectOption("compact");await p.locator("#draft-apply").click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("files").disabled);
 const adopted=await read();assert.equal(adopted.project.scenes.reduce((n,s)=>n+s.durationFrames,0),90);assert.equal(await p.locator("#draft-generate").isDisabled(),true);assert.deepEqual(adopted.project.media,initial.project.media);
 await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-frames").fill("75");await p.locator("#scene-layout").selectOption("cover");await p.locator("#scene-motion").selectOption("zoom:in");await p.locator("#scene-intensity").fill("40");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);
 let edited=await read();assert.equal(edited.project.scenes[0].durationFrames,75);assert.equal(edited.project.scenes[0].motion.intensity,.4);assert.ok(edited.project.scenes[0].manualOverrides.includes("duration"));assert.ok(edited.project.scenes[0].manualOverrides.includes("layout"));
 const firstId=edited.project.scenes[0].id,videoDuration=edited.project.scenes[1].durationFrames;
 await p.locator("#preview-frame").fill("5");await p.locator("#cover-frame").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Cover-Frame gespeichert."&&!document.getElementById("cover-frame").disabled);
 await p.locator("#scenes li").first().getByRole("button",{name:"Nach unten"}).click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szene verschoben."&&!document.getElementById("files").disabled);
 edited=await read();assert.equal(edited.project.scenes[1].id,firstId);assert.equal(edited.project.cover.frame,videoDuration+5);
 await p.locator("#scenes li").nth(1).getByRole("button",{name:"Sperren",exact:true}).click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szenensperre gespeichert."&&!document.getElementById("files").disabled);
 await p.locator("#scenes li").nth(1).getByRole("button",{name:"Duplizieren"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===3&&!document.getElementById("files").disabled);
 await p.locator("#scenes li").nth(2).getByRole("button",{name:"Deaktivieren"}).click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szenenstatus gespeichert."&&!document.getElementById("files").disabled);
 edited=await read();assert.equal(edited.project.scenes[1].locked,true);assert.equal(edited.project.scenes[2].locked,false);assert.equal(edited.project.scenes[2].enabled,false);assert.equal(new Set(edited.project.scenes.map(s=>s.id)).size,3);
 await p.reload();await p.locator("#projects li").getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===3&&!document.getElementById("files").disabled);assert.deepEqual(await read(),edited);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
 const originalHashes=await p.evaluate(async()=>{const api=await import("/reels/storage/projects.js"),row=(await api.listProjects())[0],e=await api.getProject(row.projectId),hashes=[];for(const m of e.project.media){const b=await api.getOriginal(e.project.projectId,m.id,e.revision);hashes.push(Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await b.arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join(""));}return hashes;});assert.deepEqual(originalHashes,before.hashes);
 console.log("MVP_PRODUCTION_RESULT",JSON.stringify({drafts:3,previewed:3,played:true,preAdoptionUnchanged:true,staleDraftRejected:true,adoptedFrames:90,sceneSettings:true,coverPreserved:true,reorder:true,lock:true,duplicate:true,disable:true,reopen:true,originalHashesMatch:true,mobileWidth:390}));
 // Continue from the actual adopted, edited and reopened project.
 const originalTimeline=await read(),oldTotal=originalTimeline.project.scenes.reduce((n,s)=>n+(s.enabled?s.durationFrames:0),0),target=oldTotal-5;
 await p.locator("#timing-mode").selectOption("fixed");await p.locator("#timing-frames").fill(String(target));await p.locator("#timing-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Feste Gesamtlänge gespeichert."&&!document.getElementById("timing-save").disabled);
 let fixed=await read();assert.equal(fixed.project.fixedFrames,target);assert.equal(fixed.project.scenes[0].durationFrames,originalTimeline.project.scenes[0].durationFrames-5);assert.deepEqual(fixed.project.scenes[1],originalTimeline.project.scenes[1]);assert.deepEqual(fixed.project.scenes[2],originalTimeline.project.scenes[2]);
 await p.locator("#scenes li").first().getByRole("button",{name:"Sperren",exact:true}).click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szenensperre gespeichert."&&!document.getElementById("timing-save").disabled);
 const blocked=await read();await p.locator("#timing-frames").fill(String(target+1));await p.locator("#timing-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent.includes("Feste Gesamtlänge nicht erreichbar")&&!document.getElementById("timing-save").disabled);assert.deepEqual(await read(),blocked);
 await p.locator("#timing-mode").selectOption("flexible");await p.locator("#timing-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Flexible Gesamtlänge gespeichert."&&!document.getElementById("timing-save").disabled);assert.equal((await read()).project.fixedFrames,null);
 await p.locator("#files").setInputFiles([{name:"replacement.png",mimeType:"image/png",buffer:png}]);await p.waitForFunction(()=>document.getElementById("status").textContent.includes("1 von 1 Dateien lokal importiert.")&&!document.getElementById("files").disabled);
 const replacement=(await read()).project.media.at(-1).id;
 await p.locator("#scenes li").nth(1).getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-replacements select").selectOption(replacement);await p.locator("#scene-replacements").getByRole("button",{name:"Medium 1 austauschen"}).click();await p.waitForFunction(()=>document.getElementById("status").textContent.startsWith("Medium ausgetauscht.")&&!document.getElementById("files").disabled);
 let exchanged=await read();assert.equal(exchanged.project.scenes[1].mediaRefs[0],replacement);assert.equal(exchanged.project.scenes[1].locked,true);assert.ok(exchanged.project.scenes[1].manualOverrides.includes("media"));assert.equal(exchanged.project.media.length,3);
 // Desktop HTML drag-and-drop, in addition to the touch-friendly buttons already exercised.

 // Both handles must remain visible throughout a real pointer drag; scrolling
 // the target into view after starting a drag can move it under the cursor.
 await p.setViewportSize({width:1280,height:1400});const movedId=exchanged.project.scenes[2].id;
 const sourceGrip=p.locator("#scenes li").nth(2).locator(".scene-grip"),targetGrip=p.locator("#scenes li").first().locator(".scene-grip");
 await p.locator("#scenes").evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
 await p.evaluate(()=>{window.__sceneDragTrace=[];const list=document.getElementById("scenes");for(const type of ["dragstart","dragenter","dragover","drop","dragend"])list.addEventListener(type,e=>{if(window.__sceneDragTrace.length<60)window.__sceneDragTrace.push({type,target:e.target.className,prevented:e.defaultPrevented,active:list.classList.contains("scene-drag-active")});});});
 const src=await sourceGrip.boundingBox(),dst=await targetGrip.boundingBox();assert.ok(src&&dst&&src.y>=0&&dst.y>=0&&src.y+src.height<1400&&dst.y+dst.height<1400,"Both grips visible");
 const sx=src.x+Math.min(50,src.width/2),sy=src.y+src.height/2,dx=dst.x+Math.min(50,dst.width/2),dy=dst.y+dst.height/2;
 await p.mouse.move(sx,sy);await p.mouse.down();
 try{await p.mouse.move(sx+15,sy,{steps:5});await p.mouse.move(dx,dy,{steps:12});await p.mouse.move(dx+2,dy);}finally{await p.mouse.up();}
 try{await p.waitForFunction(()=>document.getElementById("status").textContent==="Szene verschoben."&&!document.getElementById("files").disabled);}
 catch(e){console.error("ADVANCED_DRAG_DIAGNOSTIC",JSON.stringify(await p.evaluate(()=>({status:document.getElementById("status").textContent,trace:window.__sceneDragTrace,scrollY:scrollY,scenes:[...document.querySelectorAll("#scenes li")].map(li=>({title:li.querySelector("strong")?.textContent,grip:li.querySelector(".scene-grip")?.draggable,locked:li.querySelector(".batch-select")?.disabled}))}))));throw e;}
 const trace=await p.evaluate(()=>window.__sceneDragTrace);assert.ok(trace.some(e=>e.type==="dragstart")&&trace.some(e=>e.type==="drop"),JSON.stringify(trace));console.log("ADVANCED_DRAG_RESULT",JSON.stringify({native:true,events:trace.map(e=>e.type)}));
 await p.setViewportSize({width:1280,height:900});
 exchanged=await read();assert.equal(exchanged.project.scenes[0].id,movedId);
 await p.locator("#motion-regenerate").click();await p.waitForFunction(()=>document.getElementById("status").textContent.startsWith("Keine automatisch änderbaren Bewegungen.")&&!document.getElementById("motion-regenerate").disabled);assert.deepEqual(await read(),exchanged);
 await p.locator("#media li").last().getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===4&&!document.getElementById("motion-regenerate").disabled);
 const preRegen=await read();await p.locator("#motion-regenerate").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="1 Szenenbewegungen neu erzeugt."&&!document.getElementById("motion-regenerate").disabled);
 const afterRegen=await read();assert.deepEqual(afterRegen.project.scenes.slice(0,3),preRegen.project.scenes.slice(0,3));assert.notDeepEqual(afterRegen.project.scenes[3].motion,preRegen.project.scenes[3].motion);assert.deepEqual(afterRegen.project.media,preRegen.project.media);
 await p.reload();await p.locator("#projects li").getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===4&&!document.getElementById("files").disabled);assert.deepEqual(await read(),afterRegen);
 console.log("MVP_SCENE_CONTROL_RESULT",JSON.stringify({fixedTarget:target,exactRedistribution:true,lockedConflictAtomic:true,flexible:true,mediumExchange:true,dragSort:true,protectedRegen:true,automaticMotionRegen:true,reopen:true}));
 // Real pinned YOLOX inference through the application UI, not a mock.
 assert.ok(!requests.some(u=>/\/vendor\/reel-person\/|\/vendor\/reel-depth\/v1\/runtime\//.test(u)),"No model before deliberate analysis");
 const sample=await cropFixture(),photos=await p.evaluate(async png=>{
  const i=new Image();i.src="data:image/png;base64,"+png;await i.decode();const output=[];
  for(const kind of ["right","group","blank"]){const c=document.createElement("canvas");c.width=1200;c.height=640;const x=c.getContext("2d");x.fillStyle="#a4a4a4";x.fillRect(0,0,1200,640);
   if(kind==="right"){for(let j=0;j<20;j++){x.fillStyle=j%2?"#111":"#eee";x.fillRect(j*23,0,23,640);}x.drawImage(i,690,64,512,512);}
   if(kind==="group"){x.drawImage(i,10,90,480,480);x.drawImage(i,710,90,480,480);}
   output.push(c.toDataURL("image/png").split(",")[1]);
  }return output;
 },sample.toString("base64"));
 await p.locator("#new-title").fill("Smart Crop CI");await p.locator("#template").selectOption("dynamic-sports");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Smart Crop CI"&&!document.getElementById("files").disabled);
 await p.locator("#files").setInputFiles(photos.map((s,i)=>({name:"photo-"+i+".png",mimeType:"image/png",buffer:Buffer.from(s,"base64")})));await p.waitForFunction(()=>document.getElementById("status").textContent.includes("3 von 3 Dateien lokal importiert.")&&!document.getElementById("files").disabled);
 for(let i=0;i<3;i++){await p.locator("#media li").nth(i).getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(n=>document.querySelectorAll("#scenes li").length===n&&!document.getElementById("files").disabled,i+1);}
 const beforeCrop=await read();
 await p.locator("#smart-crop-all").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Smart Crop gespeichert."&&!document.getElementById("files").disabled,{},{timeout:180000});
 let cropped=await read();assert.equal(cropped.project.scenes[1].layout.type,"contain");assert.equal(cropped.project.scenes[2].layout.type,"contain");assert.ok(cropped.project.scenes.every(s=>s.motion.type==="none"&&s.manualOverrides.includes("layout")&&s.manualOverrides.includes("motion")));assert.deepEqual(cropped.project.media,beforeCrop.project.media);assert.equal(cropped.project.scenes.reduce((n,s)=>n+s.durationFrames,0),270);
 const report=await p.locator("#crop-report").textContent();const counts=report.match(/(\d+) erkannte Personenregionen/);assert.ok(counts&&Number(counts[1])>=3,report);if(cropped.project.scenes[0].layout.type==="cover")assert.ok(cropped.project.scenes[0].layout.focusX>.5);
 assert.equal(await p.locator("#smart-crop-all").isDisabled(),true);
 await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-layout").selectOption("cover");await p.locator("#scene-focus-x").fill("0.8");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);cropped=await read();assert.equal(cropped.project.scenes[0].layout.focusX,.8);
 await p.reload();await p.locator("#projects li").filter({hasText:"Smart Crop CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Smart Crop CI"&&!document.getElementById("files").disabled);assert.deepEqual(await read(),cropped);
 console.log("MVP_SMART_CROP_RESULT",JSON.stringify({realModel:true,detectedRegions:Number(counts[1]),groupContain:true,blankContain:true,manualFocus:.8,reopen:true,originalMetadataPreserved:true,report}));
 // Real transition pixels, split geometry, rotation and editor/export consistency.
 const motionPhotos=await p.evaluate(()=>["#e02020","#2020e0"].map((color,i)=>{const c=document.createElement("canvas");c.width=360;c.height=640;const x=c.getContext("2d");x.fillStyle=color;x.fillRect(0,0,c.width,c.height);if(i===0){x.fillStyle="#f09030";x.fillRect(0,0,60,640);}return c.toDataURL("image/png").split(",")[1];}));
 await p.locator("#new-title").fill("Motion CI");await p.locator("#template").selectOption("documentary");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Motion CI"&&!document.getElementById("files").disabled);
 await p.locator("#files").setInputFiles(motionPhotos.map((s,i)=>({name:"motion-"+i+".png",mimeType:"image/png",buffer:Buffer.from(s,"base64")})));await p.waitForFunction(()=>document.getElementById("status").textContent.includes("2 von 2 Dateien lokal importiert.")&&!document.getElementById("files").disabled);
 for(let i=0;i<2;i++){await p.locator("#media li").nth(i).getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(n=>document.querySelectorAll("#scenes li").length===n&&!document.getElementById("files").disabled,i+1);}
 for(let i=0;i<2;i++){await p.locator("#scenes li").nth(i).getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-frames").fill("30");if(i===0){await p.locator("#scene-layout").selectOption("cover");await p.locator("#scene-transition").selectOption("crossfade");await p.locator("#scene-motion").selectOption("rotate:clockwise");await p.locator("#scene-curve").selectOption("accelerate");await p.locator("#scene-intensity").fill("100");}await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);}
 await p.locator("#global-motion").fill("100");await p.locator("#global-motion-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Globale Bewegungsintensität gespeichert."&&!document.getElementById("global-motion-save").disabled);
 const motionState=await read();assert.equal(motionState.project.template.version,2);assert.equal(motionState.project.scenes[0].motion.curve,"accelerate");assert.equal(motionState.project.scenes[0].transitionOut.type,"crossfade");assert.equal(motionState.project.globalMotionIntensity,1);
 const rendered=await p.evaluate(async()=>{
  const api=await import("/reels/storage/projects.js"),{createRenderer}=await import("/reels/engine/render.js"),row=(await api.listProjects()).find(x=>x.title==="Motion CI"),e=await api.getProject(row.projectId),[a,b]=e.project.scenes;
  const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1920;const ctx=canvas.getContext("2d",{alpha:false}),pixel=(x=540,y=960)=>Array.from(ctx.getImageData(x,y,1,1).data).slice(0,3);
  const loader=id=>api.getOriginal(e.project.projectId,id,e.revision),report=[];
  for(const type of ["cut","crossfade","slide","zoom","wipe"]){
   const r=await createRenderer({project:{...e.project,scenes:[{...a,transitionOut:{type}},b]},canvas,loadOriginal:loader});
   try{await r.draw(0);const first=pixel(),corner=pixel(0,0);await r.draw(19);const pre=pixel();await r.draw(24);const mid=pixel(),left=pixel(200),right=pixel(880);await r.draw(29);const end=pixel();await r.draw(30);const next=pixel();
    report.push({type,first,corner,pre,mid,left,right,end,next,frames:r.timeline.totalFrames,transitionFrames:r.metrics().transitionFrames});
   }finally{await r.dispose();}
  }
  const split={...a,durationFrames:30,mediaRefs:[a.mediaRefs[0],b.mediaRefs[0]],layout:{type:"collage",focusX:.5,focusY:.5},motion:{type:"split",direction:"open",intensity:1},transitionOut:{type:"cut"}};
  const r=await createRenderer({project:{...e.project,scenes:[split],cover:{type:"frame",frame:0}},canvas,loadOriginal:loader});
  let splitStart,splitEnd;try{await r.draw(0);splitStart=pixel(540,1050);await r.draw(29);splitEnd=pixel(540,1050);}finally{await r.dispose();}
  return {report,splitStart,splitEnd};
 });
 const red=rgb=>rgb[0]>170&&rgb[2]<80,blue=rgb=>rgb[2]>170&&rgb[0]<80,mixed=rgb=>rgb[0]>80&&rgb[0]<180&&rgb[2]>80&&rgb[2]<180;
 for(const r of rendered.report){assert.equal(r.frames,60);assert.ok(red(r.first)&&red(r.pre)&&blue(r.next),JSON.stringify(r));assert.ok(r.corner[0]>170,"Rotation cover corner filled");if(r.type==="cut"){assert.ok(red(r.end));assert.equal(r.transitionFrames,0);}else{assert.ok(blue(r.end));assert.equal(r.transitionFrames,2);}if(["crossfade","zoom"].includes(r.type))assert.ok(mixed(r.mid),JSON.stringify(r));if(r.type==="slide")assert.ok(red(r.left)&&blue(r.right),JSON.stringify(r));if(r.type==="wipe")assert.ok(blue(r.left)&&red(r.right),JSON.stringify(r));}
 assert.ok(blue(rendered.splitStart)&&red(rendered.splitEnd),JSON.stringify(rendered));
 await p.locator("#preview-frame").fill("24");await p.locator("#preview-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Vorschau bereit."&&!document.getElementById("preview-show").disabled);const blend=await p.locator("#preview").evaluate(c=>Array.from(c.getContext("2d").getImageData(540,960,1,1).data).slice(0,3));assert.ok(mixed(blend));
 await p.locator("#cover-frame").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Cover-Frame gespeichert."&&!document.getElementById("export-cover").disabled);
 await p.locator("#export-cover").click();await p.waitForFunction(()=>!document.getElementById("export-download").hidden&&!document.getElementById("export-cover").disabled);const mc=p.waitForEvent("download");await p.locator("#export-download").click();const motionCover=path.join(tmp,"motion-cover.png");await(await mc).saveAs(motionCover);const motionRgb=execFileSync("ffmpeg",["-v","error","-i",motionCover,"-vf","crop=2:2:540:960,format=rgb24","-f","rawvideo","-"]);assert.deepEqual([...motionRgb.subarray(0,3)],blend);
 await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:180000});const motionRun=JSON.parse(await p.locator("#export-report").textContent());assert.equal(motionRun.status,"deterministic-output",motionRun.error);assert.equal(motionRun.track.packetCount,60);assert.equal(motionRun.transitionFrames,10);
 const mq=p.waitForEvent("download");await p.locator("#export-download").click();const motionMp4=path.join(tmp,"motion.mp4");await(await mq).saveAs(motionMp4);const motionFrames=execFileSync("ffmpeg",["-v","error","-xerror","-i",motionMp4,"-vf","crop=2:2:540:960,format=rgb24","-f","rawvideo","-"],{timeout:120000});assert.equal(motionFrames.length,60*12);assert.ok(red([...motionFrames.subarray(0,3)]));assert.ok(mixed([...motionFrames.subarray(24*12,24*12+3)]));assert.ok(blue([...motionFrames.subarray(29*12,29*12+3)]));assert.ok(blue([...motionFrames.subarray(59*12,59*12+3)]));
 console.log("MVP_MOTION_RESULT",JSON.stringify({transitionTypes:rendered.report.map(r=>r.type),rotation:true,splitGeometry:true,curve:"accelerate",previewCoverMatch:true,fullDecode:true,frames:60,transitionFrames:10,blend}));
 // Real depth inference in unadopted drafts, frozen adoption, three actual differential modes,
 // and a mixed photo/video full export with no inference after camera changes.
 assert.ok(!requests.some(u=>u.includes("/models/depth-anything-v2-small/")),"No depth model before explicit use");
 await p.locator("#new-title").fill("Cinematic CI");await p.locator("#template").selectOption("cinematic-parallax");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Cinematic CI"&&!document.getElementById("files").disabled);
 await p.locator("#files").setInputFiles([{name:"public-domain.png",mimeType:"image/png",buffer:sample},{name:"clip.mp4",mimeType:"video/mp4",buffer:fs.readFileSync(clip)}]);await p.waitForFunction(()=>document.getElementById("status").textContent.includes("2 von 2 Dateien lokal importiert.")&&!document.getElementById("files").disabled);
 const initialDepthProject=await read();
 const depthState=()=>p.evaluate(async()=>{const api=await import("/reels/storage/projects.js"),row=(await api.listProjects()).find(x=>x.title==="Cinematic CI"),e=await api.getProject(row.projectId),d=await api.getDepth(e.project.projectId,e.project.media[0].id,e.revision);return d?{sha256:d.sha256,model:d.model,width:d.width,height:d.height,bytes:d.blob.size}:null;});
 await p.locator("#draft-seconds").fill("2");await p.locator("#draft-generate").click();await p.waitForFunction(()=>!document.getElementById("draft-show").disabled);
 await p.locator("#draft-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Entwurf: erstes Bild angezeigt."&&!document.getElementById("draft-show").disabled,{},{timeout:150000});
 assert.match(await p.locator("#depth-report").textContent(),/1 berechnet/);assert.equal(await depthState(),null);assert.deepEqual(await read(),initialDepthProject);
 await p.locator("#draft-select").selectOption("compact");await p.locator("#draft-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Entwurf: erstes Bild angezeigt."&&!document.getElementById("draft-show").disabled);assert.match(await p.locator("#depth-report").textContent(),/0 berechnet · 1 wiederverwendet/);
 await p.locator("#draft-apply").click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("files").disabled);
 const frozen=await depthState();assert.ok(frozen&&frozen.bytes===512*512&&frozen.model.includes("4472b736"));const cinematic=await read();assert.equal(cinematic.project.scenes[0].motion.type,"parallax");assert.equal(cinematic.project.scenes.reduce((n,s)=>n+s.durationFrames,0),60);
 const differential=await p.evaluate(async()=>{
  const api=await import("/reels/storage/projects.js"),{createRenderer,motionPhase}=await import("/reels/engine/render.js"),{depthCanvas}=await import("/reels/engine/depth-artifact.js"),{createMotionRenderer}=await import("/reel-poc/depth/motion-renderer.js");
  const e=await api.getProject((await api.listProjects()).find(x=>x.title==="Cinematic CI").projectId),m=e.project.media[0],s=e.project.scenes[0],artifact=await api.getDepth(e.project.projectId,m.id,e.revision);
  const c=document.createElement("canvas"),control=document.createElement("canvas"),photo=document.createElement("canvas"),small=document.createElement("canvas");c.width=control.width=1080;c.height=control.height=1920;photo.width=m.width;photo.height=m.height;small.width=96;small.height=170;
  const blob=await api.getOriginal(e.project.projectId,m.id,e.revision),image=await createImageBitmap(blob);photo.getContext("2d",{alpha:false}).drawImage(image,0,0);image.close();
  const depth=await depthCanvas(artifact,m),flat=createMotionRenderer(control,photo,depth,{releaseContext:true}),ctx=small.getContext("2d",{willReadFrequently:true});
  const sample=source=>{ctx.drawImage(source,0,0,small.width,small.height);return ctx.getImageData(0,0,small.width,small.height).data;},results=[];
  try{for(const direction of ["slide","crane","dolly"]){
   const scene={...s,motion:{type:"parallax",direction,intensity:1,curve:"linear"},transitionOut:{type:"cut"}},frame=Math.max(1,Math.round((scene.durationFrames-1)*(direction==="dolly"?.5:.25))),phase=motionPhase(frame/(scene.durationFrames-1),"linear");
   const r=await createRenderer({project:{...e.project,globalMotionIntensity:1,scenes:[scene],cover:{type:"frame",frame:0}},canvas:c,loadOriginal:id=>api.getOriginal(e.project.projectId,id,e.revision),loadDepth:id=>api.getDepth(e.project.projectId,id,e.revision)});
   try{await r.draw(frame);const actual=sample(c);flat.draw(phase,direction,100,false,{focusX:scene.layout.focusX,focusY:scene.layout.focusY});const noDepth=sample(control);flat.draw(phase,direction,100,true,{focusX:scene.layout.focusX,focusY:scene.layout.focusY});const reference=sample(control);
    let differing=0,referenceDelta=0;for(let i=0;i<actual.length;i+=4){if(Math.max(...[0,1,2].map(j=>Math.abs(actual[i+j]-noDepth[i+j])))>4)differing++;for(let j=0;j<3;j++)referenceDelta+=Math.abs(actual[i+j]-reference[i+j]);}
    results.push({direction,differing,referenceMean:referenceDelta/(small.width*small.height*3),parallaxFrames:r.metrics().parallaxFrames});
   }finally{await r.dispose();}
  }}finally{flat.dispose();depth.width=1;photo.width=1;control.width=1;}return results;
 });
 assert.ok(differential.every(x=>x.differing>20&&x.referenceMean<3&&x.parallaxFrames===1),JSON.stringify(differential));
 const modelRequests=requests.filter(u=>u.includes("/models/depth-anything-v2-small/")).length;assert.ok(modelRequests>=1);
 await p.reload();await p.locator("#projects li").filter({hasText:"Cinematic CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Cinematic CI"&&!document.getElementById("files").disabled);
 await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-motion").selectOption("parallax:dolly");await p.locator("#scene-focus-x").fill("0.6");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);
 await p.locator("#depth-view").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Tiefenkarte angezeigt."&&!document.getElementById("depth-view").disabled);assert.equal(await p.locator("#depth-preview").isVisible(),true);assert.deepEqual(await depthState(),frozen);
 await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:180000});const cinematicRun=JSON.parse(await p.locator("#export-report").textContent());assert.equal(cinematicRun.status,"deterministic-output",cinematicRun.error);assert.equal(cinematicRun.track.packetCount,60);assert.equal(cinematicRun.parallaxFrames,cinematic.project.scenes[0].durationFrames);assert.equal(cinematicRun.videoFrames,cinematic.project.scenes[1].durationFrames);
 const ciDownload=p.waitForEvent("download");await p.locator("#export-download").click();const ciMp4=path.join(tmp,"cinematic.mp4");await(await ciDownload).saveAs(ciMp4);const ciStream=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",ciMp4],{encoding:"utf8"})).streams[0];assert.equal(ciStream.nb_read_frames,"60");execFileSync("ffmpeg",["-v","error","-xerror","-i",ciMp4,"-map","0:v:0","-f","null","-"],{timeout:120000});
 assert.deepEqual(await depthState(),frozen);assert.equal(requests.filter(u=>u.includes("/models/depth-anything-v2-small/")).length,modelRequests);
 console.log("MVP_CINEMATIC_RESULT",JSON.stringify({actualModel:true,frozen,unadoptedNoWrites:true,draftReuse:true,differential,reopenReuse:true,noReinference:true,frames:60,parallaxFrames:cinematicRun.parallaxFrames,videoFrames:cinematicRun.videoFrames,fullDecode:true}));
 // Real foreground mask on the already frozen public-domain depth map.
 await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten",exact:true}).click();
 await p.locator("#scene-motion").selectOption("none:none");await p.locator("#scene-layout").selectOption("contain");await p.locator("#scene-mask").selectOption("foreground-reveal");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);
 await p.locator("#preview-frame").fill(String(cinematic.project.scenes[0].durationFrames-1));await p.locator("#preview-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Vorschau bereit."&&!document.getElementById("preview-show").disabled);
 assert.match(await p.locator("#depth-report").textContent(),/0 berechnet · 1 wiederverwendet/);assert.deepEqual(await depthState(),frozen);
 const foreground=await p.evaluate(async()=>{
  const api=await import("/reels/storage/projects.js"),{foregroundMatte}=await import("/reels/engine/depth-artifact.js"),e=await api.getProject((await api.listProjects()).find(x=>x.title==="Cinematic CI").projectId),m=e.project.media[0],d=await api.getDepth(e.project.projectId,m.id,e.revision),matte=foregroundMatte(new Uint8Array(await d.blob.arrayBuffer()),d.width,d.height);
  const c=document.getElementById("preview"),data=c.getContext("2d").getImageData(0,420,1080,1080).data;let background=0,subject=0,transparent=0;for(let i=0;i<data.length;i+=4){if(data[i+3]!==255)transparent++;if(data[i]===32&&data[i+1]===56&&data[i+2]===91)background++;else subject++;}return {ratio:matte.ratio,background,subject,transparent};
 });
 assert.ok(foreground.background>1000&&foreground.subject>1000&&foreground.transparent===0,JSON.stringify(foreground));assert.equal(requests.filter(u=>u.includes("/models/depth-anything-v2-small/")).length,modelRequests);
 console.log("FOREGROUND_REAL_DEPTH_RESULT",JSON.stringify({...foreground,frozen:true,noReinference:true}));
 // Actual text/font/branding pixels, guide isolation and cover/export profile persistence.
 await p.locator("#new-title").fill("Design CI");await p.locator("#template").selectOption("documentary");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Design CI"&&!document.getElementById("files").disabled);
 await p.locator("#files").setInputFiles({name:"design.png",mimeType:"image/png",buffer:Buffer.from(motionPhotos[0],"base64")});await p.waitForFunction(()=>document.getElementById("status").textContent.includes("1 von 1 Dateien lokal importiert.")&&!document.getElementById("files").disabled);
 await p.locator("#media li").first().getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===1&&!document.getElementById("files").disabled);
 await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-frames").fill("30");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);
 await p.locator("#text-value").fill("SG HANDBALL\nNEUMÜNSTER");await p.locator("#text-animation").selectOption("rise");await p.locator("#text-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Text gespeichert."&&!document.getElementById("text-save").disabled);
 await p.locator("#text-select").selectOption("new");await p.locator("#text-value").fill("SPIELTAG");await p.locator("#text-font").selectOption("Bebas Neue");await p.locator("#text-y").fill("0.95");await p.locator("#text-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Text gespeichert."&&!document.getElementById("text-save").disabled);
 await p.locator("#brand-logo").check();await p.locator("#brand-team").fill("HERREN 1");await p.locator("#brand-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Branding gespeichert."&&!document.getElementById("brand-save").disabled);
 const canvasHash=()=>p.locator("#preview").evaluate(async c=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",c.getContext("2d").getImageData(0,0,c.width,c.height).data)),n=>n.toString(16).padStart(2,"0")).join(""));
 async function designFrame(n){await p.locator("#preview-frame").fill(String(n));await p.locator("#preview-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Vorschau bereit."&&!document.getElementById("preview-show").disabled);return canvasHash();}
 const initialDesignHash=await designFrame(0),finalDesignHash=await designFrame(15);assert.notEqual(initialDesignHash,finalDesignHash);
 const textPixels=await p.locator("#preview").evaluate(c=>{const x=c.getContext("2d"),a=x.getImageData(72,260,1,1).data,b=x.getImageData(82,270,1,1).data,white=x.getImageData(150,1050,780,300).data;let count=0;for(let i=0;i<white.length;i+=4)if(white[i]>235&&white[i+1]>235&&white[i+2]>235)count++;return {red:[...a].slice(0,3),navy:[...b].slice(0,3),white:count,edo:document.fonts.check('400 50px "SGHNMS Edo"'),bebas:document.fonts.check('700 50px "SGHNMS Bebas"')};});
 assert.deepEqual(textPixels.red,[207,61,72]);assert.deepEqual(textPixels.navy,[32,56,91]);assert.ok(textPixels.white>1000&&textPixels.edo&&textPixels.bebas);assert.match(await p.locator("#design-warnings").textContent(),/Safe-Zone/);
 await p.locator("#safe-zone").selectOption("reel");assert.equal(await p.locator("#safe-guide").isVisible(),true);assert.equal(await canvasHash(),finalDesignHash);
 await p.locator("#cover-frame").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Cover-Frame gespeichert."&&!document.getElementById("cover-frame").disabled);
 await p.locator("#cover-text").fill("COVER TITEL");await p.locator("#cover-design-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Covergestaltung gespeichert."&&!document.getElementById("cover-preview").disabled);
 await p.locator("#cover-preview").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Cover-Vorschau bereit."&&!document.getElementById("cover-preview").disabled);const coverHash=await canvasHash();assert.notEqual(coverHash,finalDesignHash);
 await p.locator("#export-name").fill("SG Test");await p.locator("#export-cover").click();await p.waitForFunction(()=>!document.getElementById("export-download").hidden&&!document.getElementById("export-cover").disabled);assert.equal(await p.locator("#export-download").getAttribute("download"),"SG Test.png");
 const dd=p.waitForEvent("download");await p.locator("#export-download").click();const dp=path.join(tmp,"designed-cover.png");await(await dd).saveAs(dp);const dpRGBA=execFileSync("ffmpeg",["-v","error","-i",dp,"-pix_fmt","rgba","-f","rawvideo","-"],{maxBuffer:12*1024*1024});assert.equal(createHash("sha256").update(dpRGBA).digest("hex"),coverHash);
 assert.equal(await designFrame(15),finalDesignHash,"Cover independent of video");
 const profiles=[];
 for(const [quality,bitrate] of [["compact",4500000],["standard",8000000],["high",12000000]]){
  await p.locator("#export-quality").selectOption(quality);await p.locator("#export-codec").selectOption("avc");await p.locator("#profile-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Exportprofil gespeichert."&&!document.getElementById("profile-save").disabled);
  await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:180000});
  const run=JSON.parse(await p.locator("#export-report").textContent());assert.equal(run.status,"deterministic-output",run.error);assert.equal(run.targetBitrate,bitrate);assert.equal(run.quality,quality);assert.equal(run.track.packetCount,30);
  const d=p.waitForEvent("download");await p.locator("#export-download").click();const f=path.join(tmp,"design-"+quality+".mp4");await(await d).saveAs(f);execFileSync("ffmpeg",["-v","error","-xerror","-i",f,"-map","0:v:0","-f","null","-"],{timeout:120000});profiles.push({quality,bitrate,frames:30,fullDecode:true});
 }
 const designSaved=await read();assert.equal(designSaved.project.cover.type,"designed");assert.equal(designSaved.project.scenes[0].textOverlays.length,2);assert.equal(designSaved.project.output.codecPreference,"avc");
 await p.reload();await p.locator("#projects li").filter({hasText:"Design CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Design CI"&&!document.getElementById("files").disabled);assert.deepEqual(await read(),designSaved);assert.equal(await p.locator("#export-quality").inputValue(),"high");

 await p.locator("#new-title").fill("ZIP CI");await p.locator("#template").selectOption("documentary");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="ZIP CI"&&!document.getElementById("files").disabled);
 // Independent standard ZIP producer (deflate).
 const zipDir=fs.mkdtempSync(path.join(tmp,"zip-media-"));fs.writeFileSync(path.join(zipDir,"image.png"),png);fs.writeFileSync(path.join(zipDir,"invalid.txt"),"bad");const zipFile=path.join(tmp,"media.zip");execFileSync("zip",["-q",zipFile,"image.png","invalid.txt"],{cwd:zipDir});
 await p.locator("#files").setInputFiles(zipFile);await p.waitForFunction(()=>document.getElementById("status").textContent.includes("1 Medien aus 1 Eingabedateien")&&!document.getElementById("files").disabled);assert.equal(await p.locator("#import-errors li").count(),1);
 await p.locator("#paste-zone").evaluate((el,bytes)=>{const dt=new DataTransfer();dt.items.add(new File([new Uint8Array(bytes)],"paste.png",{type:"image/png"}));el.dispatchEvent(new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,composed:true,cancelable:true}));},Array.from(png));
 await p.waitForFunction(()=>document.querySelectorAll("#media li").length===2&&!document.getElementById("files").disabled);
 const originals=await p.evaluate(async()=>{const api=await import("/reels/storage/projects.js"),row=(await api.listProjects()).find(x=>x.title==="ZIP CI"),e=await api.getProject(row.projectId);return Promise.all(e.project.media.map(async m=>Array.from(new Uint8Array(await (await api.getOriginal(e.project.projectId,m.id,e.revision)).arrayBuffer()))));});
 assert.deepEqual(originals,[Array.from(png),Array.from(png)]);

 await p.locator("#media li").first().getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===1&&!document.getElementById("files").disabled);
 await p.locator("#photo-brightness").fill("50");await p.locator("#photo-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Bildoptimierung gespeichert."&&!document.getElementById("photo-save").disabled);
 await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten"}).click();await p.locator("#scene-zoom").fill("1.2");await p.locator("#scene-background").selectOption("blur");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);
 async function photoPixels(){await p.locator("#preview-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Vorschau bereit."&&!document.getElementById("preview-show").disabled);return p.locator("#preview").evaluate(c=>{const x=c.getContext("2d");return {center:Array.from(x.getImageData(540,960,1,1).data),corner:Array.from(x.getImageData(0,0,1,1).data)};});}
 const enhanced=await photoPixels();assert.deepEqual(enhanced.center,[77,101,136,255]);assert.notDeepEqual(enhanced.corner,[32,56,91,255]);
 await p.locator("#photo-target").selectOption({label:"Foto 1"});await p.locator("#photo-brightness").fill("0");await p.locator("#photo-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Bildoptimierung gespeichert."&&!document.getElementById("photo-save").disabled);
 assert.deepEqual((await photoPixels()).center,[32,56,91,255]);
 await p.locator("#photo-reset").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Bildoptimierung zurückgesetzt."&&!document.getElementById("photo-reset").disabled);
 assert.deepEqual(await photoPixels(),enhanced);
 await p.reload();await p.locator("#projects li").filter({hasText:"ZIP CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="ZIP CI"&&!document.getElementById("files").disabled);assert.deepEqual(await photoPixels(),enhanced);
 const preserved=await p.evaluate(async()=>{const api=await import("/reels/storage/projects.js"),row=(await api.listProjects()).find(x=>x.title==="ZIP CI"),e=await api.getProject(row.projectId);return Array.from(new Uint8Array(await (await api.getOriginal(e.project.projectId,e.project.media[0].id,e.revision)).arrayBuffer()));});assert.deepEqual(preserved,Array.from(png));

 await p.locator("#media li").nth(1).getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("transition-regenerate").disabled);
 const regenBefore=await read();await p.locator("#transition-regenerate").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="1 Szenenübergänge neu erzeugt."&&!document.getElementById("transition-regenerate").disabled);
 const regenAfter=await read();assert.equal(regenAfter.project.scenes[0].transitionOut.type,"crossfade");assert.deepEqual({...regenAfter.project.scenes[0],transitionOut:regenBefore.project.scenes[0].transitionOut},regenBefore.project.scenes[0]);assert.deepEqual(regenAfter.project.scenes[1],regenBefore.project.scenes[1]);assert.deepEqual(regenAfter.project.photoDefaults,regenBefore.project.photoDefaults);
 await p.locator("#scenes li").nth(1).getByRole("button",{name:"Sperren",exact:true}).click();await p.waitForFunction(()=>!document.getElementById("transition-regenerate").disabled);const locked=await read();await p.locator("#transition-regenerate").click();await p.waitForFunction(()=>document.getElementById("status").textContent.startsWith("Keine automatisch änderbaren Übergänge")&&!document.getElementById("transition-regenerate").disabled);assert.deepEqual(await read(),locked);
 await p.locator("#scenes li").nth(1).getByRole("button",{name:"Entsperren",exact:true}).click();await p.waitForFunction(()=>!document.getElementById("transition-regenerate").disabled);
 await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten"}).click();await p.locator("#scene-staging-regenerate").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="1 Bewegungen und 1 Übergänge neu erzeugt."&&!document.getElementById("scene-staging-regenerate").disabled);
 const staged=await read();assert.equal(staged.project.scenes[0].transitionOut.type,"cut");assert.equal(staged.project.scenes[0].motion.type,"pan");assert.deepEqual(staged.project.scenes[0].layout,regenBefore.project.scenes[0].layout);assert.deepEqual(staged.project.cover,regenBefore.project.cover);

 const adaptive=await p.evaluate(async()=>{
  const api=await import("/reels/storage/projects.js"),{createRenderer}=await import("/reels/engine/render.js"),{playAdaptive}=await import("/reels/engine/preview.js");
  const e=await api.getProject((await api.listProjects())[0].projectId),loadOriginal=id=>api.getOriginal(e.project.projectId,id,e.revision),canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1920;
  const qualities=[],frames=[];let clock=0,disposed=0;
  const result=await playAdaptive({canvas,totalFrames:25,initialLevel:2,now:()=>clock,sleep:async ms=>{clock+=ms;},onQuality:(w,h)=>qualities.push([w,h]),onFrame:n=>frames.push(n),create:async c=>{const r=await createRenderer({project:e.project,canvas:c,loadOriginal,playback:true});return {draw:async n=>{await r.draw(n);clock+=50;},dispose:async()=>{disposed++;await r.dispose();}};}});
  const small=document.createElement("canvas");small.width=360;small.height=640;let exportRejected=false;try{await createRenderer({project:e.project,canvas:small,loadOriginal,playback:true,exporting:true});}catch{exportRejected=true;}
  return {qualities,frames,result,disposed,exportRejected,display:[canvas.width,canvas.height],pixel:Array.from(canvas.getContext("2d").getImageData(540,960,1,1).data)};
 });
 assert.ok(adaptive.qualities.length>=2);assert.deepEqual(adaptive.qualities[0],[720,1280]);assert.deepEqual(adaptive.qualities[1],[540,960]);assert.equal(adaptive.frames.at(-1),24);assert.equal(adaptive.disposed,adaptive.qualities.length);assert.equal(adaptive.exportRejected,true);assert.deepEqual(adaptive.display,[1080,1920]);assert.deepEqual(adaptive.pixel,[77,101,136,255]);
 console.log("MVP_ADAPTIVE_PREVIEW_RESULT",JSON.stringify(adaptive));
 console.log("MVP_REGENERATION_RESULT",JSON.stringify({transition:true,combined:true,lockedIncoming:true,layoutPreserved:true,photoDefaultsPreserved:true,coverPreserved:true}));
 console.log("MVP_PHOTO_DESIGN_RESULT",JSON.stringify({enhanced,override:true,reset:true,reopen:true,originalBytes:true,manualZoom:true,blur:true}));
 console.log("MVP_ZIP_IMPORT_RESULT",JSON.stringify({valid:2,rejected:1,clipboard:true,originalBytes:true}));
 console.log("MVP_DESIGN_RESULT",JSON.stringify({fonts:textPixels,animatedText:true,guideNotBurned:true,warnings:true,independentCover:true,previewCoverMatch:true,profiles,reopen:true}));

 {
 // Media-first creation, order/template prior to draft, and scene-range playback.
 await p.locator("#new-title").fill("Media first CI");
 const red=Buffer.from(motionPhotos[0],"base64");
 await p.locator("#start-files").setInputFiles([{name:"blue.png",mimeType:"image/png",buffer:png},{name:"red.png",mimeType:"image/png",buffer:red}]);
 await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Media first CI"&&document.querySelectorAll("#media li").length===2&&!document.getElementById("files").disabled);
 const mediaFirstBefore=await read();await p.locator("#media li").nth(1).getByRole("button",{name:"Medium nach oben"}).click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Medienreihenfolge gespeichert."&&!document.getElementById("files").disabled);
 await p.locator("#draft-template").selectOption("documentary");await p.locator("#draft-template-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Template für neue Entwürfe gespeichert."&&!document.getElementById("files").disabled);
 const sorted=await read();assert.equal(sorted.project.template.id,"documentary");assert.deepEqual(sorted.project.media.map(m=>m.id),mediaFirstBefore.project.media.map(m=>m.id).reverse());
 await p.locator("#draft-seconds").fill("2");await p.locator("#draft-generate").click();await p.waitForFunction(()=>!document.getElementById("draft-apply").disabled);await p.locator("#draft-apply").click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("files").disabled);
 const adopted=await read();assert.deepEqual(adopted.project.scenes.flatMap(s=>s.mediaRefs),sorted.project.media.map(m=>m.id));assert.equal(await p.locator("#draft-template-save").isDisabled(),true);
 await p.locator("#scenes li").nth(1).getByRole("button",{name:"Bearbeiten"}).click();await p.locator("#scene-preview-play").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Stumme Szenenvorschau beendet."&&!document.getElementById("scene-preview-play").disabled);
 assert.equal(await p.locator("#preview-frame").inputValue(),"59");
 await p.locator("#scrub-live").check();await p.locator("#preview-frame").fill("0");await p.waitForFunction(()=>document.getElementById("status").textContent==="Direktvorschau bereit."&&!document.getElementById("preview-show").disabled&&document.getElementById("frame-label").textContent==="Frame 1 / 60");
 const firstPixel=await p.locator("#preview").evaluate(c=>Array.from(c.getContext("2d").getImageData(540,960,1,1).data));assert.ok(firstPixel[0]>180&&firstPixel[1]<50);
 await p.locator("#preview-frame").fill("59");await p.waitForFunction(()=>document.getElementById("status").textContent==="Direktvorschau bereit."&&!document.getElementById("preview-show").disabled&&document.getElementById("frame-label").textContent==="Frame 60 / 60");
 const lastPixel=await p.locator("#preview").evaluate(c=>Array.from(c.getContext("2d").getImageData(540,960,1,1).data));assert.deepEqual(lastPixel,[32,56,91,255]);assert.deepEqual(await read(),adopted);

 await p.locator("#scrub-live").uncheck();await p.locator("#scenes .batch-select").nth(0).check();await p.locator("#scenes .batch-select").nth(1).check();await p.locator("#batch-mode").selectOption("transition");await p.locator("#batch-transition").selectOption("slide");await p.locator("#batch-apply").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Mehrfachbearbeitung gespeichert."&&!document.getElementById("history-undo").disabled);
 const batch=await read();assert.equal(batch.history.past.length,adopted.history.past.length+1);assert.ok(batch.project.scenes.every(s=>s.transitionOut.type==="slide"));assert.deepEqual(batch.project.media,adopted.project.media);
 await p.locator("#history-undo").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Änderung rückgängig gemacht."&&!document.getElementById("history-redo").disabled);assert.deepEqual((await read()).project,adopted.project);
 await p.reload();await p.locator("#projects li").filter({hasText:"Media first CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Media first CI"&&!document.getElementById("history-redo").disabled);
 await p.locator("#history-redo").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Änderung wiederhergestellt."&&!document.getElementById("history-undo").disabled);assert.deepEqual((await read()).project,batch.project);
 await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten"}).click();await p.locator("#text-value").fill("SPIELTAG");await p.locator("#text-size-slider").fill("10");await p.locator("#text-position").click();await p.waitForFunction(()=>!document.getElementById("text-position-marker").hidden&&!document.getElementById("text-save").disabled);
 const bounds=await p.locator("#preview").boundingBox();await p.locator("#preview").click({position:{x:bounds.width*.25,y:bounds.height*.4}});assert.ok(Math.abs(Number(await p.locator("#text-x").inputValue())-.25)<.01);assert.ok(Math.abs(Number(await p.locator("#text-y").inputValue())-.4)<.01);
 await p.locator("#text-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Text gespeichert."&&!document.getElementById("history-undo").disabled);
 const placed=await read();const overlay=placed.project.scenes[0].textOverlays[0];assert.equal(overlay.size,.1);assert.ok(Math.abs(overlay.x-.25)<.01&&Math.abs(overlay.y-.4)<.01);assert.equal(await p.locator("#text-position-marker").isVisible(),false);
 await p.locator("#history-target").selectOption("undo:2");await p.locator("#history-jump").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Änderung rückgängig gemacht."&&!document.getElementById("history-redo").disabled);assert.deepEqual((await read()).project,adopted.project);
 console.log("ADVANCED_EDITOR_RESULT",JSON.stringify({batchAtomic:true,undo:true,redoAfterReload:true,jump:true,textPlacement:[overlay.x,overlay.y,overlay.size],originalMetadataPreserved:true}));
 console.log("MVP_MEDIA_WORKFLOW_RESULT",JSON.stringify({mediaFirst:true,reordered:true,templateSwitch:true,protectedAfterAdoption:true,sceneLastFrame:59,scrubPixels:[firstPixel,lastPixel],projectUnchanged:true}));
 }

 {
 // Exercise both new profiles through actual draft generation and renderer,
 // then export a short 60-frame Product Showcase with optional title cards.
 const red=Buffer.from(motionPhotos[0],"base64"),blue=Buffer.from(motionPhotos[1],"base64");
 const waitReady=()=>p.waitForFunction(()=>!document.getElementById("files").disabled);
 for(const id of ["editorial","product-showcase"]){
  // Isolate the creative profile from the long preceding sequence of GPU/codec
  // fixtures while retaining the same browser, origin, storage and UI paths.
  await p.reload();await p.locator("#create-project").waitFor();
  await p.locator("#new-title").fill("Creative "+id);await p.locator("#template").selectOption(id);await p.locator("#create-project").click();await p.waitForFunction(name=>document.getElementById("project-title").textContent===name&&!document.getElementById("files").disabled,"Creative "+id);
  await p.locator("#files").setInputFiles([{name:"red.png",mimeType:"image/png",buffer:red},{name:"blue.png",mimeType:"image/png",buffer:blue}]);await p.waitForFunction(()=>document.querySelectorAll("#media li").length===2&&!document.getElementById("files").disabled);
  await p.locator("#draft-seconds").fill("2");await p.locator("#draft-generate").click();await p.waitForFunction(()=>!document.getElementById("draft-apply").disabled);await p.locator("#draft-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Entwurf: erstes Bild angezeigt."&&!document.getElementById("draft-apply").disabled);
  await p.locator("#draft-apply").click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("files").disabled);
  const initial=await read();assert.equal(initial.project.scenes[0].layout.composition,id==="editorial"?"editorial":"product");
  const sample=async frame=>{await p.locator("#preview-frame").fill(String(frame));await p.locator("#preview-show").click();await p.waitForFunction(f=>document.getElementById("status").textContent==="Vorschau bereit."&&!document.getElementById("preview-show").disabled&&document.getElementById("frame-label").textContent==="Frame "+(f+1)+" / 60",frame);
   const report=await p.locator("#preview").evaluate(c=>{const x=c.getContext("2d"),lost=x.isContextLost?.()??false,im=x.getImageData(20,20,521,1481);return {width:c.width,height:c.height,lost,pixels:[[20,20],[540,960],[120,400],[540,1500]].map(([a,b])=>{const i=((b-20)*im.width+a-20)*4;return Array.from(im.data.slice(i,i+4));})};});
   assert.equal(report.width,1080,JSON.stringify(report));assert.equal(report.height,1920,JSON.stringify(report));assert.equal(report.lost,false,JSON.stringify(report));assert.ok(report.pixels.every(x=>x[3]===255),JSON.stringify({id,frame,...report}));return report.pixels;};
  const first=await sample(0),later=await sample(15);assert.deepEqual(first[0],id==="editorial"?[241,238,232,255]:[237,241,245,255]);assert.deepEqual(later[0],first[0],JSON.stringify({id,first,later}));assert.ok(later[1][0]>170&&later[1][1]<60,JSON.stringify(later));if(id==="editorial")assert.notDeepEqual(first[1],later[1]);
  await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten"}).click();await p.locator("#scene-mask").selectOption("ellipse");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("files").disabled);assert.equal((await read()).project.scenes[0].layout.mask,"ellipse");
  const masked=await sample(15);assert.notDeepEqual(masked[2],later[1]);assert.ok(masked[1][0]>170&&masked[1][1]<60);
  if(id==="product-showcase"){
   await p.locator("#intro-enabled").check();await p.locator("#intro-text").fill("SG HANDBALL");await p.locator("#intro-frames").fill("8");await p.locator("#outro-enabled").check();await p.locator("#outro-text").fill("DANKE");await p.locator("#outro-frames").fill("8");await p.locator("#bookends-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Intro und Outro gespeichert."&&!document.getElementById("files").disabled);
   const intro=await sample(0),end=await sample(59),middle=await sample(15),duringTransition=await sample(25);assert.ok(duringTransition.every(x=>x[3]===255));assert.deepEqual(intro[0],[32,56,91,255]);assert.deepEqual(end[0],[32,56,91,255]);assert.deepEqual(middle[0],[237,241,245,255],JSON.stringify({intro,end,middle}));
   const saved=await read();assert.equal(saved.project.scenes.reduce((n,s)=>n+s.durationFrames,0),60);assert.equal(saved.project.scenes[0].transitionOut.type,"motion-blur");assert.deepEqual(saved.project.media,initial.project.media);
   await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:180000});const run=JSON.parse(await p.locator("#export-report").textContent());assert.equal(run.status,"deterministic-output",run.error);assert.equal(run.track.packetCount,60);assert.ok(run.transitionFrames>0);
   const dl=p.waitForEvent("download");await p.locator("#export-download").click();const f=path.join(tmp,"creative.mp4");await(await dl).saveAs(f);execFileSync("ffmpeg",["-v","error","-i",f,"-f","null","-"]);
   await p.reload();await p.locator("#projects li").filter({hasText:"Creative product-showcase"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Creative product-showcase"&&!document.getElementById("files").disabled);assert.deepEqual(await read(),saved);
   console.log("CREATIVE_REEL_RESULT",JSON.stringify({templates:2,mask:true,animatedReveal:true,bookends:true,motionBlurTransitionFrames:run.transitionFrames,opaqueBackground:true,opaqueTransition:true,frames:60,fullDecode:true,reopen:true}));
  }
 }
 }

 if(process.env.FOUNDATION_RENDER==="1"){
  // A fresh project uses a stored preset without copying source media.
  await p.locator("#brand-team").fill("WJE");await p.locator("#brand-claim").fill("SG HANDBALL");await p.locator("#brand-sponsor").fill("Partner");await p.locator("#brand-opponent").fill("Gast");await p.locator("#brand-x").fill("0.1");await p.locator("#brand-y").fill("0.2");await p.locator("#brand-scale").fill("0.8");await p.locator("#brand-background").fill("#112233");await p.locator("#brand-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Branding gespeichert."&&!document.getElementById("files").disabled);
  await p.locator("#preset-name").fill("Creative CI");await p.locator("#preset-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Preset lokal gespeichert."&&!document.getElementById("files").disabled);
  const presetId=await p.locator("#preset-select").inputValue();assert.ok(presetId);
  await p.reload();await p.locator("#new-title").fill("Preset Target CI");await p.locator("#template").selectOption("documentary");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Preset Target CI"&&!document.getElementById("files").disabled);
  await p.locator("#preset-select").selectOption(presetId);await p.locator("#preset-apply").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Preset übernommen."&&!document.getElementById("files").disabled);
  assert.equal(await p.locator("#draft-template").inputValue(),"product-showcase");assert.equal(await p.locator("#brand-claim").inputValue(),"SG HANDBALL");assert.equal(await p.locator("#brand-sponsor").inputValue(),"Partner");assert.equal(await p.locator("#media li").count(),0);
  await p.locator("#files").setInputFiles([{name:"a.png",mimeType:"image/png",buffer:png},{name:"b.png",mimeType:"image/png",buffer:png}]);await p.waitForFunction(()=>document.querySelectorAll("#media li").length===2&&!document.getElementById("files").disabled);
  await p.locator("#draft-seconds").fill("2");await p.locator("#draft-generate").click();await p.waitForFunction(()=>!document.getElementById("draft-apply").disabled);await p.locator("#draft-apply").click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===2&&!document.getElementById("files").disabled);assert.equal(await p.locator("#preset-apply").isDisabled(),true);
  await p.locator("#scenes li").first().getByRole("button",{name:"Sperren",exact:true}).click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szenensperre gespeichert."&&!document.getElementById("files").disabled);
  const readCurrent=()=>p.evaluate(async()=>{const api=await import("/reels/storage/projects.js");const row=(await api.listProjects()).find(x=>x.title==="Preset Target CI");return api.getProject(row.projectId);});
  const prior=await readCurrent();await p.locator("#arrangement-regenerate").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="1 Szenen vollständig neu inszeniert."&&!document.getElementById("files").disabled);
  const regen=await readCurrent();assert.deepEqual(regen.project.scenes[0],prior.project.scenes[0]);assert.notDeepEqual(regen.project.scenes[1],prior.project.scenes[1]);assert.deepEqual(regen.project.media,prior.project.media);
  await p.locator("#scenes li").nth(1).getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#sound-type").selectOption("swoosh");await p.locator("#sound-volume").fill("70");await p.locator("#sound-duck").fill("30");await p.locator("#sound-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Soundeffekt gespeichert."&&!document.getElementById("files").disabled);
  const changed=await readCurrent();assert.deepEqual(changed.project.scenes[1].soundEffect,{type:"swoosh",volume:.7,duck:.3});assert.deepEqual(changed.project.scenes[0],prior.project.scenes[0]);
  await p.locator("#preview-frame").fill("15");await p.locator("#preview-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Vorschau bereit."&&!document.getElementById("preview-show").disabled);
  const brandPixel=await p.locator("#preview").evaluate(c=>[...c.getContext("2d").getImageData(130,400,1,1).data]);assert.deepEqual(brandPixel,[17,34,51,255]);
  console.log("PRODUCTION_COMFORT_RESULT",JSON.stringify({presetAfterReload:true,mediaIndependent:true,protectedRegeneration:true,syntheticEffect:true,brandingPixel:brandPixel}));
  // Synthetic approved logo fixtures; local import, both actual pixels, persistence and history.
  const logoFiles=await p.evaluate(()=>["#00c850","#c80050"].map(color=>{const c=document.createElement("canvas");c.width=64;c.height=64;const x=c.getContext("2d");x.fillStyle=color;x.fillRect(0,0,64,64);return c.toDataURL("image/png").split(",")[1];}));
  for(const [i,kind] of ["opponent","sponsor"].entries())await p.locator("#brand-"+kind+"-file").setInputFiles({name:kind+".png",mimeType:"image/png",buffer:Buffer.from(logoFiles[i],"base64")});
  await p.locator("#brand-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Branding gespeichert."&&!document.getElementById("files").disabled);
  const logoProject=await readCurrent();assert.ok(logoProject.project.branding.opponentLogo&&logoProject.project.branding.sponsorLogo);assert.deepEqual(logoProject.project.media,changed.project.media);
  await p.reload();await p.locator("#projects li").filter({hasText:"Preset Target CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Preset Target CI"&&!document.getElementById("files").disabled);assert.deepEqual(await readCurrent(),logoProject);
  await p.locator("#preview-frame").fill("15");await p.locator("#preview-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Vorschau bereit."&&!document.getElementById("preview-show").disabled);
  const logoPixels=await p.locator("#preview").evaluate(c=>{const x=c.getContext("2d");return [[636,429],[716,429]].map(([a,b])=>[...x.getImageData(a,b,1,1).data]);});
  assert.deepEqual(logoPixels,[[0,200,80,255],[200,0,80,255]]);
  await p.locator("#brand-opponent-remove").check();await p.locator("#brand-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Branding gespeichert."&&!document.getElementById("files").disabled);assert.equal((await readCurrent()).project.branding.opponentLogo,undefined);
  await p.locator("#history-undo").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Änderung rückgängig gemacht."&&!document.getElementById("history-redo").disabled);assert.deepEqual((await readCurrent()).project,logoProject.project);
  console.log("LOCAL_BRAND_LOGO_RESULT",JSON.stringify({logoPixels,reopen:true,undo:true,mediaUnchanged:true}));
  // Assign to the second original; explicit copy into an unlocked scene.
  const medium=logoProject.project.scenes[1].mediaRefs[0];
  await p.locator("#annotation-target").selectOption(medium);await p.locator("#annotation-team").fill("WJE 2");await p.locator("#annotation-caption").fill("Spieltag");await p.locator("#annotation-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Medienbeschriftung gespeichert."&&!document.getElementById("files").disabled);
  const annotated=await readCurrent();assert.deepEqual(annotated.project.media,logoProject.project.media);assert.deepEqual(annotated.project.scenes,logoProject.project.scenes);assert.deepEqual(annotated.project.mediaAnnotations,[{mediaId:medium,team:"WJE 2",caption:"Spieltag"}]);
  await p.locator("#scenes li").nth(1).getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#annotation-text-source").selectOption(medium);await p.locator("#annotation-text-add").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Medienbeschriftung als Szenentext übernommen."&&!document.getElementById("files").disabled);assert.equal(await p.locator("#text-value").inputValue(),"WJE 2\nSpieltag");
  const annotatedScene=await readCurrent();assert.equal(annotatedScene.project.scenes[1].textOverlays.at(-1).text,"WJE 2\nSpieltag");assert.deepEqual(annotatedScene.project.scenes[0],logoProject.project.scenes[0]);
  await p.reload();await p.locator("#projects li").filter({hasText:"Preset Target CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Preset Target CI"&&!document.getElementById("files").disabled);assert.deepEqual(await readCurrent(),annotatedScene);
  await p.locator("#history-undo").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Änderung rückgängig gemacht."&&!document.getElementById("history-redo").disabled);assert.deepEqual((await readCurrent()).project,annotated.project);
  console.log("MEDIA_ANNOTATION_RESULT",JSON.stringify({metadata:true,explicitOverlay:true,originalsUnchanged:true,lockedUnchanged:true,reopen:true,undo:true}));
 }
 if(process.env.FOUNDATION_RENDER==="1"){
  await p.locator("#new-title").fill("Data Foundation CI");await p.locator("#template").selectOption("documentary");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Data Foundation CI"&&!document.getElementById("files").disabled);
  await p.waitForFunction(()=>document.getElementById("data-source").textContent.startsWith("Aktuell geladen")&&!document.getElementById("data-freeze").disabled);
  assert.match(await p.locator("#data-summary").textContent(),/^1 Spiele · 1 S/);
  await p.locator("#data-scope").selectOption("tournament");assert.match(await p.locator("#data-summary").textContent(),/^1 Spiele · 0 S/);
  await p.locator("#data-team").selectOption("86805");await p.locator("#data-from").fill("2026-11-29");await p.locator("#data-to").fill("2026-11-29");
  await p.locator("#data-freeze").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Datenstand im Projekt eingefroren."&&!document.getElementById("files").disabled);
  const readData=()=>p.evaluate(async()=>{const api=await import("/reels/storage/projects.js");const row=(await api.listProjects()).find(x=>x.title==="Data Foundation CI");return api.getProject(row.projectId);});
  const frozen=await readData();assert.equal(frozen.project.dataSnapshot.rows.length,1);assert.equal(frozen.project.dataSnapshot.rows[0].id,"2");assert.equal(frozen.project.dataSnapshot.filter.scope,"tournament");
  dataResponse={generatedAt:"2026-11-30T12:00:00Z",matches:[testMatch,{...testResults.matches[1],result:{home:2,away:8}}]};
  await p.locator("#data-refresh").click();await p.waitForFunction(()=>document.getElementById("data-source").textContent.startsWith("Aktuell geladen")&&!document.getElementById("data-refresh").disabled);assert.match(await p.locator("#data-summary").textContent(),/^1 Spiele · 1 S/);assert.deepEqual(await readData(),frozen);
  dataResponse={generatedAt:"2026-12-01T12:00:00Z",matches:[]};await p.locator("#data-refresh").click();await p.waitForFunction(()=>document.getElementById("data-source").textContent.startsWith("Letzter gültiger Stand")&&!document.getElementById("data-refresh").disabled);assert.deepEqual(await readData(),frozen);assert.match(await p.locator("#data-summary").textContent(),/^1 Spiele · 1 S/);
  await p.locator("#data-kind").selectOption("standings");assert.equal(await p.locator("#data-scope").isDisabled(),true);assert.equal(await p.locator("#data-from").isDisabled(),true);assert.match(await p.locator("#data-summary").textContent(),/^1 Ligaphasen/);
  await p.reload();await p.locator("#projects li").filter({hasText:"Data Foundation CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Data Foundation CI"&&!document.getElementById("files").disabled);assert.deepEqual(await readData(),frozen);
  await p.locator("#history-undo").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Änderung rückgängig gemacht."&&!document.getElementById("history-redo").disabled);assert.equal((await readData()).project.dataSnapshot,null);
  await p.locator("#history-redo").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Änderung wiederhergestellt."&&!document.getElementById("history-undo").disabled);assert.deepEqual((await readData()).project,frozen.project);
  assert.ok(requests.filter(u=>u.includes("/sghnms_analytics/data/")).every(u=>/\/(matches|standings)\.json$/.test(u)));
  console.log("DATA_FOUNDATION_RESULT",JSON.stringify({autoRefresh:true,scope:true,period:true,standings:true,frozen:true,refreshIsolation:true,invalidRetained:true,reopen:true,undo:true,redo:true,teamOnly:true}));
  // All ten aggregate chart variants are actually rasterized by the shared renderer.
  // Two independent fixture snapshots; no extra backend calls or media.
  const charts=await p.evaluate(async ({testResults,testStandings})=>{
   const {adaptCatalog,freezeData}=await import("/reels/engine/data-catalog.js"),{dataViewOptions,dataViewKeys}=await import("/reels/engine/data-motion.js"),{createProject,createDataScene,normalizeProject}=await import("/reels/engine/project.js"),{createRenderer}=await import("/reels/engine/render.js");
   const results={...testResults,matches:[...testResults.matches,{...testResults.matches[0],id:3,date:"2026-11-30",result:{home:4,away:5}}]};
   const output=[];
   for(const [kind,payload] of [["results",results],["standings",testStandings]]){
    const snapshot=freezeData(adaptCatalog(kind,payload),{scope:kind==="results"?"all":"league"});
    for(const {type} of dataViewOptions(snapshot)){
     const scene=createDataScene({sceneId:"chart",dataView:{type,key:dataViewKeys(snapshot,type)[0].key},durationFrames:30}),project=normalizeProject({...createProject({projectId:"chart",templateId:"data-motion"}),dataSnapshot:snapshot,scenes:[scene],cover:{type:"frame",frame:29}});
     const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1920;
     const r=await createRenderer({project,canvas,loadOriginal:()=>{throw Error("Unexpected fake media");}});
     const sample=async()=>{const ctx=canvas.getContext("2d"),bytes=ctx.getImageData(72,510,936,950).data;let hash=0,opaque=true,nonBackground=0;for(let i=0;i<bytes.length;i+=4){hash=(Math.imul(hash,31)+bytes[i]+3*bytes[i+1]+7*bytes[i+2])>>>0;if(bytes[i+3]!==255)opaque=false;if(bytes[i]!==32||bytes[i+1]!==56||bytes[i+2]!==91)nonBackground++;}return {hash,opaque,nonBackground,stripe:[...ctx.getImageData(100,300,1,1).data]};};
     try{await r.draw(0);const first=await sample();await r.draw(29);const last=await sample();output.push({type,first,last});}finally{await r.dispose();}
    }
   }return output;
  },{testResults,testStandings});
  assert.equal(charts.length,10);for(const row of charts){assert.deepEqual(row.last.stripe,[207,61,72,255],row.type);assert.ok(row.first.opaque&&row.last.opaque&&row.last.nonBackground>1000,row.type);assert.notEqual(row.first.hash,row.last.hash,row.type);}
  // Data-only project generated as a normal draft, adopted, edited and exported.
  await p.locator("#draft-template").selectOption("data-motion");await p.locator("#draft-template-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Template für neue Entwürfe gespeichert."&&!document.getElementById("draft-generate").disabled);
  await p.locator("#draft-seconds").fill("1");await p.locator("#draft-generate").click();await p.waitForFunction(()=>!document.getElementById("draft-apply").disabled);assert.equal(await p.locator("#draft-select option").count(),3);
  await p.locator("#draft-show").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Entwurf: erstes Bild angezeigt."&&!document.getElementById("draft-apply").disabled);
  await p.locator("#draft-apply").click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===1&&!document.getElementById("files").disabled);
  assert.equal(await p.locator("#media li").count(),0);assert.equal(await p.locator("#data-freeze").isDisabled(),true);assert.equal(await p.locator("#data-clear").isDisabled(),true);
  await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-data-view").selectOption("result");await p.locator("#scene-data-key").selectOption("2");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);
  const pure=await readData();assert.deepEqual(pure.project.dataSnapshot,frozen.project.dataSnapshot);assert.deepEqual(pure.project.scenes[0].dataView,{type:"result",key:"2"});assert.deepEqual(pure.project.scenes[0].mediaRefs,[]);
  const protectedSource=await p.evaluate(async()=>{const api=await import("/reels/storage/projects.js");const row=(await api.listProjects()).find(x=>x.title==="Data Foundation CI"),e=await api.getProject(row.projectId);try{await api.saveProject({...e.project,dataSnapshot:{...e.project.dataSnapshot,generatedAt:"2026-12-01T12:00:00Z"}},{expectedRevision:e.revision});return false;}catch(err){return /schützen/.test(err.message);}});assert.equal(protectedSource,true);
  async function dataExport(name,frames,videoFrames){
   await p.locator("#export-avc").click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:180000});
   const run=JSON.parse(await p.locator("#export-report").textContent());assert.equal(run.status,"deterministic-output",run.error);assert.equal(run.track.packetCount,frames);assert.equal(run.videoFrames,videoFrames);
   const download=p.waitForEvent("download");await p.locator("#export-download").click();const file=path.join(tmp,name+".mp4");await(await download).saveAs(file);const streams=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",file],{encoding:"utf8"})).streams;assert.equal(streams.length,1);assert.equal(streams[0].nb_read_frames,String(frames));assert.equal(streams[0].width,1080);assert.equal(streams[0].height,1920);execFileSync("ffmpeg",["-v","error","-xerror","-i",file,"-map","0:v:0","-f","null","-"],{timeout:120000});
  }
  await dataExport("data-only",30,0);
  await p.locator("#files").setInputFiles([{name:"photo.png",mimeType:"image/png",buffer:png},{name:"clip.mp4",mimeType:"video/mp4",buffer:fs.readFileSync(clip)}]);await p.waitForFunction(()=>document.querySelectorAll("#media li").length===2&&!document.getElementById("files").disabled);
  for(const i of [0,1]){await p.locator("#media li").nth(i).getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(n=>document.querySelectorAll("#scenes li").length===n&&!document.getElementById("files").disabled,i+2);await p.locator("#scenes li").nth(i+1).getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-frames").fill("15");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);}
  const mixed=await readData();assert.deepEqual(mixed.project.dataSnapshot,frozen.project.dataSnapshot);assert.equal(mixed.project.scenes.length,3);assert.deepEqual(mixed.project.scenes.map(s=>s.durationFrames),[30,15,15]);
  await dataExport("data-photo-video",60,15);
  await p.reload();await p.locator("#projects li").filter({hasText:"Data Foundation CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Data Foundation CI"&&!document.getElementById("files").disabled);assert.deepEqual(await readData(),mixed);
  console.log("DATA_MOTION_RESULT",JSON.stringify({charts:charts.map(c=>c.type),opaque:true,animated:true,dataOnlyFrames:30,mixedFrames:60,videoFrames:15,fullDecode:true,sourceProtected:true,reopen:true}));
  // Distinct team results; two candidate groups, no automatic draft.
  const youth={...testMatch,id:10,ownTeamId:"87110",ownTeam:{label:"WJE 2",ageGroup:"youth"},away:{id:87110,name:"SG"},date:"2026-11-08",result:{home:25,away:20}};
  dataResponse={generatedAt:"2026-12-02T12:00:00Z",matches:[testMatch,youth,{...youth,id:11,date:"2026-11-15"},{...youth,id:12,date:"2026-11-22",result:{home:24,away:25}}]};
  await p.locator("#new-title").fill("Story CI");await p.locator("#template").selectOption("data-motion");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Story CI"&&!document.getElementById("files").disabled);
  await p.locator("#data-refresh").click();await p.waitForFunction(()=>document.getElementById("data-source").textContent.startsWith("Aktuell geladen")&&!document.getElementById("data-refresh").disabled);
  await p.locator("#data-group").selectOption("E");await p.locator("#data-period").selectOption("month");await p.locator("#data-anchor").fill("2026-11-30");
  assert.equal(await p.locator("#data-from").inputValue(),"2026-11-01");assert.equal(await p.locator("#data-to").inputValue(),"2026-11-30");assert.match(await p.locator("#data-summary").textContent(),/^3 Spiele · 1 S/);
  const readStory=()=>p.evaluate(async()=>{const api=await import("/reels/storage/projects.js");const row=(await api.listProjects()).find(x=>x.title==="Story CI");return api.getProject(row.projectId);});
  const initial=await readStory();assert.equal(initial.project.dataSnapshot,null);assert.equal(initial.project.scenes.length,0);assert.equal(await p.locator("#story-adopt").isDisabled(),true);
  // Immediate update before blur, followed by selection of the changed evidence.
  await p.locator("#data-period").selectOption("last");await p.locator("#data-last").fill("1");assert.match(await p.locator("#data-summary").textContent(),/^1 Spiele · 1 S/);
  await p.locator("#story-select").selectOption("87110:latest");assert.equal(await p.locator("#story-select").inputValue(),"87110:latest");
  await p.locator("#data-last").fill("3");assert.equal(await p.locator("#story-select").inputValue(),"");assert.equal(await p.locator("#story-adopt").isDisabled(),true);
  await p.locator("#data-period").selectOption("month");assert.match(await p.locator("#data-summary").textContent(),/^3 Spiele · 1 S/);
  await p.locator("#story-select").selectOption("87110:loss-end");assert.match(await p.locator("#story-detail").textContent(),/2 vorherige Niederlagen/);assert.deepEqual(await readStory(),initial);
  await p.locator("#story-adopt").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Thema als Datenszene übernommen."&&!document.getElementById("files").disabled);
  const adopted=await readStory();assert.equal(adopted.project.dataSnapshot.rows.length,3);assert.equal(adopted.project.dataSnapshot.filter.teamId,"87110");assert.equal(adopted.project.scenes[0].dataView.headline,"WJE 2 · Niederlagenserie beendet");assert.equal(await p.locator("#story-adopt").isDisabled(),true);
  await p.reload();await p.locator("#projects li").filter({hasText:"Story CI"}).getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Story CI"&&!document.getElementById("files").disabled);assert.deepEqual(await readStory(),adopted);
  const rotation=await p.evaluate(async()=>{const {readRotation}=await import("/reels/engine/story.js");return readRotation();});assert.equal(rotation.find(r=>r.teamId==="87110").count,1);
  await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten",exact:true}).click();assert.equal(await p.locator("#scene-data-headline").inputValue(),"WJE 2 · Niederlagenserie beendet");
  await p.locator("#scene-data-headline").fill("WJE 2 · Spieltagsmomente");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);assert.equal((await readStory()).project.scenes[0].dataView.headline,"WJE 2 · Spieltagsmomente");
  console.log("STORY_EXPLORER_RESULT",JSON.stringify({group:true,calendarPeriod:true,manualSelection:true,sourceFrozen:true,rotationPersisted:true,editableHeadline:true,reopen:true}));
  dataResponse={generatedAt:"2026-12-03T12:00:00Z",matches:[flowMatch]};
  await p.locator("#new-title").fill("Verified Flow CI");await p.locator("#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Verified Flow CI"&&!document.getElementById("files").disabled);
  await p.locator("#data-refresh").click();await p.waitForFunction(()=>document.getElementById("data-source").textContent.startsWith("Aktuell geladen")&&!document.getElementById("data-refresh").disabled);
  await p.locator("#data-group").selectOption("");await p.locator("#data-period").selectOption("free");await p.locator("#data-from").fill("");await p.locator("#data-to").fill("");
  await p.locator("#flow-match").selectOption("1");assert.equal(await p.locator("#scenes li").count(),0);
  await p.locator("#flow-add").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Verifizierten Torverlauf übernommen."&&!document.getElementById("files").disabled);
  const readFlowProject=()=>p.evaluate(async()=>{const api=await import("/reels/storage/projects.js");const row=(await api.listProjects()).find(x=>x.title==="Verified Flow CI");return api.getProject(row.projectId);});
  const flowSaved=await readFlowProject();assert.equal(flowSaved.project.scenes[0].dataView.type,"match-flow");assert.equal(flowSaved.project.dataSnapshot.flow.goals.length,3);assert.ok(!JSON.stringify(flowSaved).includes("not stored"));
  assert.match(await p.locator("#flow-quality").textContent(),/Endstand und Spieluhr geprüft/);assert.equal(await p.locator("#flow-add").isDisabled(),true);
  await p.locator("#scenes li").first().getByRole("button",{name:"Bearbeiten",exact:true}).click();await p.locator("#scene-frames").fill("30");await p.locator("#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);
  await dataExport("verified-flow",30,0);
  assert.equal(requests.filter(u=>u.includes("/match-analytics/")).length,1);console.log("VERIFIED_FLOW_RESULT",JSON.stringify({explicit:true,events:3,quality:true,aggregateOnly:true,fullDecode:true,frames:30}));



 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(nonRead,[]);
 console.log("FOUNDATION_APP_RESULT",JSON.stringify({browser:b.version(),flagIsolation:true,validImports:2,invalidRejected:1,originalHashesMatch:true,source25fpsSampledAt30:true,sceneFrames:[90,60],reopen:true,rename:true,scopedDelete:true,mobileWidth:390,externalRequests:0,nonReadRequests:0,pageErrors:0}));
 }finally{await b.close();server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true});}}
main().catch(e=>{console.error("FOUNDATION_APP_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true});});
