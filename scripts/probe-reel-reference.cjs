const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-reference-")),hits=[];
const ff=args=>execFileSync("ffmpeg",["-v","error","-nostdin",...args],{timeout:180000,maxBuffer:32*1024*1024});
const hash=b=>createHash("sha256").update(b).digest("hex");
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript",".wasm":"application/wasm",".json":"application/json",".png":"image/png",".ttf":"font/ttf"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));hits.push(u.pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");res.setHeader("Cache-Control","no-store");const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);});
async function fetchBytes(url){const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error("Fixture HTTP "+r.status);return Buffer.from(await r.arrayBuffer());}
function rss(){const rows=execFileSync("ps",["-eo","pid=,ppid=,rss="],{encoding:"utf8"}).trim().split("\n").map(l=>l.trim().split(/\s+/).map(Number));const ids=new Set([process.pid]);for(let changed=true;changed;){changed=false;for(const [pid,ppid] of rows)if(ids.has(ppid)&&!ids.has(pid)){ids.add(pid);changed=true;}}return rows.filter(([pid])=>ids.has(pid)).reduce((n,r)=>n+r[2],0)*1024;}
async function main(){
 const sample=await fetchBytes("https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png");
 assert.equal(createHash("sha1").update("blob "+sample.length+"\0").update(sample).digest("hex"),"834cda0012478c5edc8d43bade96d315dedeaab4");
 // Existing public aggregate result, never refresh the backend or transfer player data.
 const payload=JSON.parse(await fetchBytes("https://hannesmodes-sghnms.github.io/sghnms_analytics/data/matches.json"));
 const m=payload.matches.find(x=>String(x.id)==="504541");assert.ok(m,"Pinned public match absent");
 const publicResult={generatedAt:payload.generatedAt,matches:[{id:m.id,date:m.date,ownTeamId:m.ownTeamId,ownTeam:{label:m.ownTeam?.label,name:m.ownTeam?.name},home:{id:m.home.id,name:m.home.name},away:{id:m.away.id,name:m.away.name},status:{finished:m.status.finished,live:m.status.live},result:{home:m.result.home,away:m.result.away},competition:m.competition,statsRelevant:m.statsRelevant,competitionScope:m.competitionScope}]};
 const clips=[];
 for(const [i,w,h,fps] of [[0,1280,720,25],[1,720,1280,60]]){const file=path.join(tmp,"clip-"+i+".mp4");ff(["-f","lavfi","-i","testsrc2=size="+w+"x"+h+":rate="+fps+":duration=4","-vf","hue=h="+i*85,"-c:v","libx264","-preset","fast","-crf","23","-pix_fmt","yuv420p","-an","-movflags","+faststart",file]);const bytes=fs.readFileSync(file);clips.push(bytes.toString("base64"));}
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});let timer;
 try{
  const c=await b.newContext({acceptDownloads:true}),p=await c.newPage(),errors=[],external=[];
  p.on("pageerror",e=>errors.push(e.message));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(new URL(r.url()).origin);});
  p.on("console",m=>{if(m.text().startsWith("REF_"))console.log(m.text());});
  await p.goto(origin+"/reel-poc/offline/?reel=true");await p.locator("#lab").waitFor();
  await p.locator("#install").click();await p.waitForFunction(()=>document.getElementById("pack").textContent.startsWith("Offline-Paket vollständig")&&!document.getElementById("install").disabled,{},{timeout:150000});
  const pack=JSON.parse(await p.locator("#diagnostics").textContent()).pack;
  // Actual origin shutdown, not just DevTools network emulation.
  await c.setOffline(true);await new Promise(r=>{server.close(r);server.closeAllConnections();});await assert.rejects(fetch(origin+"/reel-poc/offline/index.html",{signal:AbortSignal.timeout(2000)}));const before=hits.length;
  const baseline=rss();let peak=baseline,measurements=0;timer=setInterval(()=>{try{peak=Math.max(peak,rss());measurements++;}catch{}},1000);
  const result=await p.evaluate(async ({sample,clips,publicResult})=>{
   const {encodeDeterministic}=await import("/reel-poc/encoding/deterministic.js"),{fitRect,reducedDimensions}=await import("/reel-poc/encoding/photo-core.js");
   const {createMotionRenderer}=await import("/reel-poc/depth/motion-renderer.js"),{SIZE,letterbox,personPlan}=await import("/reel-poc/crop/person-core.js");
   const {loadEdo,drawEdo}=await import("/reel-poc/shared/edo.js"),{readMatches}=await import("/reel-poc/data/data-core.js"),{drawData}=await import("/reel-poc/data/data-render.js");
   const mb=await import("/vendor/mediabunny/1.66.5/mediabunny.min.mjs");
   await loadEdo();const parsed=readMatches(publicResult),match=parsed.matches[0];if(!match||match.id!=="504541"||match.own!==30||match.other!==22)throw Error("Public aggregate result changed or invalid");
   const make=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;};
   const image=new Image();image.src="data:image/png;base64,"+sample;await image.decode();
   const photos=[],photoInfo=[],fixtureStart=performance.now();
   for(let i=0;i<12;i++){
    const [w,h]=i===4?[1200,640]:[[1200,800],[800,1200],[1280,720],[720,1280]][i%4];
    const c=make(w,h),g=c.getContext("2d",{alpha:false});g.fillStyle="hsl("+(i*43%360)+" 40% 40%)";g.fillRect(0,0,w,h);
    if(i===4){g.fillStyle="#a4a4a4";g.fillRect(0,0,w,h);g.drawImage(image,10,90,480,480);g.drawImage(image,710,90,480,480);}
    else if(i===5){const r=fitRect(image.width,image.height,w,h,"cover");g.drawImage(image,r.x,r.y,r.w,r.h);}
    else{for(let j=0;j<160;j++){g.fillStyle="hsl("+((j*37+i*13)%360)+" 60% "+(20+j%60)+"%)";g.fillRect((j*71)%w,(j*137)%h,30+j%100,30+j%80);}const r=fitRect(image.width,image.height,w*.7,h*.7,"contain");g.drawImage(image,w*.15+r.x,h*.15+r.y,r.w,r.h);g.fillStyle="#fff";g.font="bold 60px sans-serif";g.fillText("MEDIA "+(i+1),32,80);}
    const type=["image/jpeg","image/png","image/webp"][i%3],blob=await new Promise(r=>c.toBlob(r,type,.9));if(!blob||blob.type!==type)throw Error("Image fixture encoding failed");c.width=c.height=1;
    const u=URL.createObjectURL(blob),im=new Image();try{im.src=u;await im.decode();const d=reducedDimensions(im.naturalWidth,im.naturalHeight),proxy=make(d.width,d.height);proxy.getContext("2d",{alpha:false}).drawImage(im,0,0,d.width,d.height);photos.push(proxy);photoInfo.push({i,width:w,height:h,type,bytes:blob.size});}finally{im.removeAttribute("src");URL.revokeObjectURL(u);}
   }
   image.removeAttribute("src");
   const videos=clips.map(x=>new Blob([Uint8Array.from(atob(x),c=>c.charCodeAt(0))],{type:"video/mp4"}));
   const fixtureMs=Math.round(performance.now()-fixtureStart);
   const workerJob=(name,data)=>new Promise((resolve,reject)=>{const w=new Worker("/reel-poc/offline/"+name,{type:"module"}),timer=setTimeout(()=>finish(null,Error("Model timeout")),120000);function finish(result,error){clearTimeout(timer);w.terminate();error?reject(error):resolve(result);}w.onmessage=({data})=>{if(data.type==="result")finish(data);else if(data.type==="error")finish(null,Error(data.message));};w.onerror=e=>finish(null,Error(e.message));w.postMessage(data,[data.pixels]);});
   const group=photos[4],box=letterbox(group.width,group.height),pc=make(SIZE,SIZE),pg=pc.getContext("2d");pg.fillStyle="rgb(114,114,114)";pg.fillRect(0,0,SIZE,SIZE);pg.drawImage(group,0,0,box.width,box.height);
   const person=await workerJob("person-worker.js",{box,pixels:pg.getImageData(0,0,SIZE,SIZE).data.buffer});pc.width=pc.height=1;
   const plan=personPlan(person.boxes,"x",Math.min(1,(1080/1920)/(group.width/group.height)));if(person.boxes.length<2||!plan.overflow)throw Error("Expected group crop overflow not detected");
   const src=photos[5],scale=Math.min(1,768/Math.max(src.width,src.height)),dc=make(Math.round(src.width*scale),Math.round(src.height*scale)),dg=dc.getContext("2d");dg.drawImage(src,0,0,dc.width,dc.height);
   const depth=await workerJob("depth-worker.js",{device:"wasm",width:dc.width,height:dc.height,pixels:dg.getImageData(0,0,dc.width,dc.height).data.buffer});dc.width=dc.height=1;
   if(!(depth.max>depth.min))throw Error("Nonvarying depth");
   const depthCanvas=make(depth.width,depth.height);depthCanvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(depth.pixels),depth.width,depth.height),0,0);
   const motionCanvas=make(1080,1920),motion=createMotionRenderer(motionCanvas,src,depthCanvas);
   const modelInfo={person:{count:person.boxes.length,loadMs:person.loadMs,inferenceMs:person.inferenceMs,plan},depth:{loadMs:depth.modelLoadMs,inferenceMs:depth.inferenceMs,width:depth.width,height:depth.height,min:depth.min,max:depth.max}};
   console.log("REF_MODELS "+JSON.stringify(modelInfo));
   const canvas=make(1080,1920),ctx=canvas.getContext("2d",{alpha:false});document.body.append(canvas);canvas.style.width="270px";
   const scenes=[{type:"pan",p:[0]},{type:"collage",p:[1,2,3]},{type:"video",v:0},{type:"crop",p:[4]},{type:"depth",p:[5]},{type:"collage",p:[6,7,8]},{type:"video",v:1},{type:"pan",p:[9]},{type:"collage",p:[10,11]},{type:"data"}];
   const short=[scenes[1],scenes[2],scenes[3],scenes[4],scenes[9]];
   let active=null,videoFrames=0,peakHeap=0;
   const heap=()=>{peakHeap=Math.max(peakHeap,performance.memory?.usedJSHeapSize??0);};
   async function closeVideo(){if(!active)return;try{await active.iterator.return?.();}finally{active.input.dispose();active=null;}}
   async function openVideo(v){const input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(videos[v])});try{const track=await input.getPrimaryVideoTrack();if(!track||!await track.canDecode())throw Error("Video decoder unavailable");const first=await track.getFirstTimestamp(),end=await track.computeDuration();if(end-first<3.5)throw Error("Video too short");const times=Array.from({length:90},(_,j)=>first+.5+j/30),sink=new mb.CanvasSink(track,{width:await track.getDisplayWidth(),height:await track.getDisplayHeight(),fit:"contain",poolSize:1});active={input,times,iterator:sink.canvasesAtTimestamps(times)[Symbol.asyncIterator]()};}catch(e){input.dispose();throw e;}}
   function paint(img,x,y,w,h,mode="cover",position=.5,zoom=1){const r=fitRect(img.width,img.height,w,h,mode,position,zoom);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+r.x,y+r.y,r.w,r.h);ctx.restore();}
   const ease=t=>t*t*(3-2*t);
   function drawScene(s,t,frameVideo=null){
    ctx.globalAlpha=1;ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);
    if(s.type==="pan")paint(photos[s.p[0]],0,0,1080,1920,"cover",ease(t),1+.04*t);
    if(s.type==="collage"){s.p.forEach((n,j)=>{const h=1500/s.p.length;paint(photos[n],32+Math.round(20*(1-ease(t))),150+j*h,1016,h-12,"cover",.5,1+.03*t);});}
    if(s.type==="crop")paint(group,24,200,1032,1500,plan.overflow?"contain":"cover",plan.position);
    if(s.type==="depth"){motion.draw(t,"dolly",70,true);ctx.drawImage(motionCanvas,0,0);}
    if(s.type==="video")paint(frameVideo,0,0,1080,1920,"contain");
    if(s.type==="data")drawData(canvas,match,null,t);
    if(s.type!=="data"){ctx.fillStyle="#20385bcc";ctx.fillRect(0,1590,1080,190);drawEdo(ctx,"SG HANDBALL",540,1660,66,950);drawEdo(ctx,"NEUMÜNSTER",540,1730,52,950);}
    ctx.fillStyle="#cf3d48";ctx.fillRect(0,1790,1080,12);
   }
   // Preview evidence only for non-video scenes; monitor actual animation frame intervals.
   const preview=[];let last=performance.now();for(let i=0;i<36;i++){await new Promise(requestAnimationFrame);const now=performance.now();preview.push(now-last);last=now;drawScene(short[i<18?0:3],(i%18)/17);}
   preview.sort((a,b)=>a-b);const previewInfo={samples:preview.length,medianMs:preview[Math.floor(preview.length/2)],p95Ms:preview[Math.ceil(preview.length*.95)-1],scope:"collage+parallax only"};
   const runs=[];
   try{
    for(const [name,seq] of [["15s",short],["30s",scenes],["15s-repeat",short]]){
     const run={kind:"avc",workload:"reference-"+name};let idx=-1;videoFrames=0;const start=performance.now();
     const blob=await encodeDeterministic({canvas,kind:"avc",seconds:seq.length*3,run,cancelled:()=>false,progress:n=>{if(n%90===0){heap();console.log("REF_PROGRESS "+name+" "+n);}},draw:async f=>{
      const i=Math.floor(f/90),j=f%90,t=j/89,s=seq[i];
      if(i!==idx){await closeVideo();if(s.type==="video")await openVideo(s.v);idx=i;}
      let frame=null;if(s.type==="video"){const n=await active.iterator.next();if(n.done||!n.value||n.value.timestamp>active.times[j]+.002)throw Error("Missing video frame");frame=n.value.canvas;videoFrames++;}
      drawScene(s,t,frame);
      // Short transition over brand background, not cross-dissolve.
      if(i>0&&j<5||i<seq.length-1&&j>84){ctx.globalAlpha=(j<5?1-j/5:(j-84)/5);ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);ctx.globalAlpha=1;}
     }});await closeVideo();
     if(!run.trackValidated||videoFrames!==seq.filter(s=>s.type==="video").length*90)throw Error("Export validation failed");
     const url=URL.createObjectURL(blob),a=document.createElement("a");a.id="ref-"+name;a.download=name+".mp4";a.href=url;a.textContent=name;document.body.append(a);
     runs.push({name,run,videoFrames,wallMs:Math.round(performance.now()-start)});heap();
    }
   }finally{await closeVideo();motion.dispose();motionCanvas.width=motionCanvas.height=1;depthCanvas.width=depthCanvas.height=1;for(const p of photos)p.width=p.height=1;canvas.width=canvas.height=1;}
   return {modelInfo,photoInfo,videoBytes:videos.map(x=>x.size),fixtureMs,previewInfo,runs,peakHeap:peakHeap||null,offline:!navigator.onLine,publicMatch:{id:match.id,own:match.own,other:match.other,generatedAt:parsed.generatedAt}};
  },{sample:sample.toString("base64"),clips,publicResult});
  clearInterval(timer);timer=null;peak=Math.max(peak,rss());
  console.log("REF_RESULT",JSON.stringify({...result,pack,browser:b.version(),platform:os.platform(),rssBaseline:baseline,rssPeak:peak,rssSamples:measurements}));
  assert.equal(result.offline,true);assert.equal(result.photoInfo.length,12);assert.equal(result.videoBytes.length,2);
  assert.ok(result.runs[0].run.renderMs<=120000,"CI 15s render target missed (not reference-device acceptance)");
  const decoded=[];
  for(const item of result.runs){
   const dl=p.waitForEvent("download");await p.locator("#ref-"+item.name).click();const file=path.join(tmp,item.name+".mp4");await(await dl).saveAs(file);
   const v=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",file],{encoding:"utf8",timeout:180000})).streams;assert.equal(v.length,1);assert.equal(v[0].codec_name,"h264");assert.equal(v[0].width,1080);assert.equal(v[0].height,1920);assert.equal(v[0].nb_read_frames,String(item.run.framesTarget));assert.equal(v[0].avg_frame_rate,"30/1");assert.ok(Math.abs(Number(v[0].duration)-item.run.secondsTarget)<.002);
   const raw=ff(["-xerror","-i",file,"-map","0:v:0","-an","-vf","scale=64:112","-vsync","0","-pix_fmt","rgb24","-f","rawvideo","-"]);assert.equal(raw.length,item.run.framesTarget*64*112*3);
   decoded.push({name:item.name,frames:item.run.framesTarget,hash:hash(raw),bytes:fs.statSync(file).size,raw});
  }
  const first=decoded[0].raw,repeat=decoded[2].raw;assert.equal(first.length,repeat.length);let diff=0,max=0;for(let i=0;i<first.length;i++){const d=Math.abs(first[i]-repeat[i]);diff+=d;max=Math.max(max,d);}const mean=diff/first.length;assert.ok(mean<=1,"Repeated export mean decoded pixel delta exceeds 1/255");
  assert.equal(hits.length,before);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  console.log("REF_INDEPENDENT",JSON.stringify({outputs:decoded.map(({raw,...x})=>x),repeatMeanPixelDelta:mean,repeatMaxPixelDelta:max,externalRequests:external.length,offlineHits:hits.length-before,pageErrors:errors.length}));
  await c.close();
 }finally{if(timer)clearInterval(timer);await b.close();if(server.listening){server.close();server.closeAllConnections();}fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("REF_FAILED",e);process.exitCode=1;if(server.listening){server.close();server.closeAllConnections();}fs.rmSync(tmp,{recursive:true,force:true});});
