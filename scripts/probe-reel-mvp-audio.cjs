const {studioLocator}=require("./reel-studio-navigation.cjs");
const {webkit}=require(process.env.PROBE_ROOT+"/playwright"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const ffmpeg=process.env.FFMPEG_PATH,ffprobe=process.env.FFPROBE_PATH;assert.ok(ffmpeg&&ffprobe);
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-mvp-audio-")),mime={".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
const run=(bin,args)=>execFileSync(bin,args,{timeout:180000,maxBuffer:32*1024*1024}),ff=args=>run(ffmpeg,["-v","error","-nostdin",...args]);
const sha=b=>createHash("sha256").update(b).digest("hex");
function rms(pcm,start,end){let sum=0,n=0;for(let i=Math.round(start*48000);i<Math.round(end*48000);i++){const v=pcm.readInt16LE(i*2)/32768;sum+=v*v;n++;}return Math.sqrt(sum/n);}
async function main(){
 const files=[44100,48000].map((rate,i)=>{const f=path.join(tmp,"source-"+rate+".mp4");ff(["-f","lavfi","-i","color=c=black:s=320x240:r=25:d=4","-f","lavfi","-i","aevalsrc=if(between(t\\,2\\,2.6)\\,0.5*sin(2*PI*440*t)\\,0):s="+rate+":d=4","-vf","drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='gte(t,2)'","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac",...(i===1?["-af","pan=stereo|c0=c0|c1=c0"]:[]),"-ac",String(i+1),"-b:a","128k","-movflags","+faststart","-t","4",f]);return f;});
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,b=await webkit.launch({headless:true});
 try{
  const c=await b.newContext({acceptDownloads:true}),p=await c.newPage(),errors=[],external=[],nonRead=[];await p.addInitScript(()=>{try{sessionStorage.setItem("reel-advanced","1")}catch{}});p.on("pageerror",e=>errors.push(e.message));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());if(r.method()!=="GET")nonRead.push(r.method());});
  await p.goto(origin+"/reels/?reel=true");await studioLocator(p,"#create-project").waitFor();await studioLocator(p,"#new-title").fill("Audio CI");await studioLocator(p,"#create-project").click();await p.waitForFunction(()=>document.getElementById("project-title").textContent==="Audio CI"&&!document.getElementById("files").disabled);
  const png=Buffer.from(await p.evaluate(()=>{const c=document.createElement("canvas");c.width=320;c.height=240;const x=c.getContext("2d");x.fillStyle="#dd2020";x.fillRect(0,0,320,240);return c.toDataURL("image/png").split(",")[1];}),"base64");
  const inputs=[{name:"photo.png",mimeType:"image/png",buffer:png},...files.map(f=>({name:path.basename(f),mimeType:"video/mp4",buffer:fs.readFileSync(f)}))];
  for(const f of files)console.log("MVP_AUDIO_SOURCE",JSON.stringify(JSON.parse(run(ffprobe,["-v","error","-show_streams","-of","json",f])).streams.map(s=>({codec:s.codec_name,rate:s.sample_rate,channels:s.channels,start:s.start_time,duration:s.duration,profile:s.profile}))));
  p.on("console",m=>{if(m.type()==="error"||m.type()==="warning")console.log("MVP_AUDIO_BROWSER",m.type(),m.text());});
  await studioLocator(p,"#files").setInputFiles(inputs);
  try{await p.waitForFunction(()=>(/\d+ von 3 Dateien lokal importiert\./.test(document.getElementById("status").textContent)||document.getElementById("status").textContent.startsWith("Lokale Speicherung fehlgeschlagen:"))&&!document.getElementById("files").disabled,{},{timeout:90000});}
  catch(e){console.error("MVP_AUDIO_IMPORT_TIMEOUT",JSON.stringify(await p.evaluate(()=>({status:document.getElementById("status").textContent,errors:document.getElementById("import-errors").textContent,media:document.getElementById("media").textContent}))));throw e;}
  const imported=await p.evaluate(()=>({status:document.getElementById("status").textContent,errors:document.getElementById("import-errors").textContent,media:document.getElementById("media").textContent}));console.log("MVP_AUDIO_IMPORT_RESULT",JSON.stringify(imported));assert.equal(imported.status,"3 von 3 Dateien lokal importiert.",imported.errors);assert.equal(await studioLocator(p,"#media li").count(),3);
  for(const [i,n] of [0,1,0,2].map((v,i)=>[v,i+1])){await studioLocator(p,"#media li").nth(i).getByRole("button",{name:"Szene hinzufügen"}).click();await p.waitForFunction(n=>document.querySelectorAll("#scenes li").length===n&&!document.getElementById("files").disabled,n);}
  const read=()=>p.evaluate(async()=>{const api=await import("/reels/storage/projects.js");return api.getProject((await api.listProjects())[0].projectId);});
  async function settings(i,enable=false,volume=100){
    await studioLocator(p,'.studio-tools [data-primary-tool="scenes"]').click();
    await studioLocator(p,"#scenes li").nth(i).getByRole("button",{name:i%2?"Ausschnitt wählen":"Bild & Bewegung",exact:true}).click();
   if(i%2===0)await studioLocator(p,"#scene-frames").fill("30");
   else{
     assert.equal(await studioLocator(p,"#scene-trim-preview").isVisible(),true);assert.equal(await studioLocator(p,"#scene-trim-use-start").isVisible(),true);assert.equal(await studioLocator(p,"#scene-trim-use-end").isVisible(),true);assert.match(await studioLocator(p,"#scenes li").nth(i).textContent(),/Ausschnitt/);assert.doesNotMatch(await studioLocator(p,"#scenes li").nth(i).textContent(),/Frames/);
    await studioLocator(p,"#scene-trim-start-range").fill("30");await studioLocator(p,"#scene-trim-end-range").fill("90");assert.equal(await studioLocator(p,"#scene-trim-start").inputValue(),"30");assert.equal(await studioLocator(p,"#scene-trim-end").inputValue(),"90");assert.equal(await studioLocator(p,"#scene-frames").inputValue(),"60");assert.match(await studioLocator(p,"#scene-trim-summary").textContent(),/1,0 s.*3,0 s.*2,0 s/);
    if(enable){await studioLocator(p,"#scene-audio-enabled").check();await studioLocator(p,"#scene-audio-volume").fill(String(volume));await studioLocator(p,"#scene-audio-fade-in").fill("3");await studioLocator(p,"#scene-audio-fade-out").fill("3");}
   }
   await studioLocator(p,"#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);
  }
  for(let i=0;i<4;i++)await settings(i);
  const binaryRows=await p.evaluate(async()=>{const api=await import("/reels/storage/projects.js");return new Promise((resolve,reject)=>{const r=indexedDB.open(api.DB_NAME);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction("media"),q=tx.objectStore("media").getAll();q.onsuccess=()=>resolve(q.result.map(x=>({kind:x.blob instanceof Blob?"blob":x.bytes instanceof ArrayBuffer?"bytes":"invalid",size:x.blob?.size??x.bytes?.byteLength})));q.onerror=()=>reject(q.error);tx.oncomplete=()=>db.close();};});});assert.equal(binaryRows.length,3);assert.ok(binaryRows.every(x=>x.kind!=="invalid"&&x.size>0));console.log("MVP_AUDIO_BINARY_STORAGE",JSON.stringify(binaryRows));
  const muted=await read();assert.equal(muted.project.scenes.reduce((n,s)=>n+s.durationFrames,0),180);assert.ok(muted.project.scenes.every(s=>!s.originalAudioEnabled));
  async function exportFile(kind,name,expectAudio){
   await studioLocator(p,"#export-"+kind).click();await p.waitForFunction(()=>!document.getElementById("export-avc").disabled,{},{timeout:240000});
   const r=JSON.parse(await studioLocator(p,"#export-report").textContent());console.log("MVP_AUDIO_EXPORT",JSON.stringify(r));assert.equal(r.status,"deterministic-output",r.error);assert.equal(r.track.packetCount,180);assert.equal(r.capability.audioRequired,expectAudio);assert.equal(r.capability.audioSupported,expectAudio?true:null);if(!expectAudio){assert.equal(r.encoderTiming.aacSubmitMs,0);assert.equal(r.audioValidated,undefined);}assert.ok(r.audioPreparationMs>=0&&r.encoderTiming.aacSubmitMs>=0&&r.rendererTiming.videoSampleMs>=0);
   const d=p.waitForEvent("download");await studioLocator(p,"#export-download").click();const f=path.join(tmp,name+".mp4");await(await d).saveAs(f);return {r,f};
  }
  const silent=await exportFile("avc","muted",false),silentStreams=JSON.parse(run(ffprobe,["-v","error","-show_streams","-of","json",silent.f])).streams;assert.equal(silentStreams.length,1);assert.equal(silentStreams[0].codec_type,"video");
  await settings(1,true,100);await settings(3,true,50);
  const saved=await read();assert.deepEqual(saved.project.scenes.filter(s=>s.trim).map(s=>s.trim),[{startFrame:30,endFrameExclusive:90},{startFrame:30,endFrameExclusive:90}]);assert.equal(saved.project.scenes[3].audioSettings.volume,.5);
  await p.reload();await studioLocator(p,"#projects li").getByRole("button",{name:"Öffnen"}).click();await p.waitForFunction(()=>document.querySelectorAll("#scenes li").length===4&&!document.getElementById("files").disabled);assert.deepEqual(await read(),saved);
  const outcomes=[];
  for(const kind of ["avc","hevc"]){
   const {r,f}=await exportFile(kind,kind,true);assert.equal(r.audioValidated,true);assert.equal(r.videoFrames,120);assert.equal(r.audioPreparation.samples,288000);assert.deepEqual(r.audioPreparation.scenes.map(s=>s.offset),[48000,192000]);assert.deepEqual(r.audioPreparation.scenes.map(s=>s.rate),[44100,48000]);
   const streams=JSON.parse(run(ffprobe,["-v","error","-count_frames","-show_streams","-of","json",f])).streams,v=streams.find(s=>s.codec_type==="video"),a=streams.find(s=>s.codec_type==="audio");assert.equal(streams.length,2);assert.equal(v.nb_read_frames,"180");assert.equal(v.codec_name,kind==="hevc"?"hevc":"h264");assert.equal(v.width,1080);assert.equal(v.height,1920);assert.equal(a.codec_name,"aac");assert.equal(a.channels,2);assert.equal(a.sample_rate,"48000");assert.ok(Math.abs(Number(a.start_time))<=.002);assert.ok(Math.abs(Number(a.duration)-6)<.06);
   const rgb=ff(["-xerror","-i",f,"-map","0:v:0","-an","-vf","crop=32:32:(iw-32)/2:(ih-32)/2,scale=1:1","-fps_mode","passthrough","-pix_fmt","rgb24","-f","rawvideo","-"]);assert.equal(rgb.length,180*3);
   const luma=i=>(rgb[i*3]+rgb[i*3+1]+rgb[i*3+2])/3;
   const markers=[30,120].map(start=>Array.from({length:60},(_,i)=>start+i).find(i=>luma(i)>220));assert.ok(markers.every(Number.isInteger));assert.ok(Math.abs(markers[0]-60)<=1&&Math.abs(markers[1]-150)<=1,JSON.stringify(markers));
   const pcm=ff(["-xerror","-copyts","-i",f,"-map","0:a:0","-vn","-af","aresample=48000:async=1:first_pts=0","-ac","1","-ar","48000","-f","s16le","-"]);
   const events=[2,5].map(t=>{const hits=[];for(let i=Math.round((t-.2)*100);i<Math.round((t+.8)*100);i++){if(rms(pcm,i/100,(i+1)/100)>.025)hits.push(i);}return {onset:hits[0]/100,end:(hits.at(-1)+1)/100};});
   for(let i=0;i<2;i++){assert.ok(Math.abs(events[i].onset-markers[i]/30)<=.04,JSON.stringify({events,markers}));assert.ok(Math.abs(events[i].end-([2.6,5.6][i]))<=.04);}
   const levels={photo:rms(pcm,.2,.8),before:rms(pcm,1.3,1.7),middle:rms(pcm,3.2,3.8),last:rms(pcm,5.8,5.95),firstTone:rms(pcm,2.15,2.45),secondTone:rms(pcm,5.15,5.45)};
   for(const k of ["photo","before","middle","last"])assert.ok(levels[k]<.02,k+" not silent");assert.ok(levels.firstTone>.1);assert.ok(Math.abs(levels.secondTone/levels.firstTone-.5)<.12,JSON.stringify(levels));
   ff(["-xerror","-i",f,"-map","0:v:0","-map","0:a:0","-max_muxing_queue_size","4096","-f","null","-"]);
   outcomes.push({kind,frames:180,markers,events,levels,fullDecode:true,audioValidated:true});
  }
  // Real AAC export with synthetic effect only: no source audio on any scene.
  await settings(1);await settings(3); // settings(false) does not toggle an existing checkbox
  for(const i of [1,3]){await studioLocator(p,"#scenes li").nth(i).locator("button.scene-primary").click();await studioLocator(p,"#scene-audio-enabled").uncheck();await studioLocator(p,"#scene-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Szeneneinstellungen gespeichert."&&!document.getElementById("scene-save").disabled);}
  await studioLocator(p,"#scenes li").first().locator("button.scene-primary").click();await studioLocator(p,"#sound-type").selectOption("swoosh");await studioLocator(p,"#sound-volume").fill("100");await studioLocator(p,"#sound-duck").fill("50");await studioLocator(p,"#sound-save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Soundeffekt gespeichert."&&!document.getElementById("files").disabled);
  const effectOnly=await read();assert.ok(effectOnly.project.scenes.every(s=>!s.originalAudioEnabled));assert.equal(effectOnly.project.scenes[0].soundEffect.type,"swoosh");
  const cue=await exportFile("avc","effect-only",true);assert.equal(cue.r.audioValidated,true);assert.equal(cue.r.audioPreparation.scenes.length,0);assert.equal(cue.r.audioPreparation.effects.length,1);assert.equal(cue.r.audioPreparation.effects[0].length,14400);
  const cuePcm=ff(["-xerror","-copyts","-i",cue.f,"-map","0:a:0","-vn","-af","aresample=48000:async=1:first_pts=0","-ac","1","-ar","48000","-f","s16le","-"]);
  assert.ok(rms(cuePcm,.07,.23)>.025);assert.ok(rms(cuePcm,.5,.9)<.02);assert.ok(rms(cuePcm,2.1,2.5)<.02);ff(["-xerror","-i",cue.f,"-f","null","-"]);
  console.log("SYNTHETIC_AUDIO_RESULT",JSON.stringify({effectOnly:true,frames:180,fullDecode:true,aac:true,shortCueRms:rms(cuePcm,.07,.23),silentAfter:rms(cuePcm,.5,.9)}));
  const hashes=await p.evaluate(async()=>{const api=await import("/reels/storage/projects.js"),e=await api.getProject((await api.listProjects())[0].projectId);return Promise.all(e.project.media.map(async m=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await(await api.getOriginal(e.project.projectId,m.id,e.revision)).arrayBuffer())),v=>v.toString(16).padStart(2,"0")).join("")));});assert.deepEqual(hashes,[sha(png),...files.map(f=>sha(fs.readFileSync(f)))]);
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(nonRead,[]);
  console.log("MVP_AV_SYNC_RESULT",JSON.stringify({browser:b.version(),platform:os.platform(),defaultMuted:true,reopen:true,originalHashesMatch:true,outcomes}));
 }finally{await b.close();server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("MVP_AV_SYNC_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});});
