const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const dist=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-stress-"));
const ff=(args)=>execFileSync("ffmpeg",["-v","error","-nostdin",...args],{timeout:180000,maxBuffer:32*1024*1024});
const probe=(file)=>JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-show_format","-of","json",file],{encoding:"utf8",timeout:180000,maxBuffer:2*1024*1024}));
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript",".mp4":"video/mp4"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),fixture=/^\/fixtures\/clip-[0-3]\.mp4$/.test(u.pathname),root=fixture?tmp:dist,f=fixture?path.join(tmp,path.basename(u.pathname)):path.resolve(dist,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);});
function rss(){const rows=execFileSync("ps",["-eo","pid=,ppid=,rss="],{encoding:"utf8"}).trim().split("\n").map(l=>l.trim().split(/\s+/).map(Number));const ids=new Set([process.pid]);for(let changed=true;changed;){changed=false;for(const [pid,ppid] of rows)if(ids.has(ppid)&&!ids.has(pid)){ids.add(pid);changed=true;}}return rows.filter(([pid])=>ids.has(pid)).reduce((n,r)=>n+r[2],0)*1024;}
async function main(){
 const sourceInfo=[];
 for(const [i,w,h,fps] of [[0,1280,720,25],[1,720,1280,30],[2,1920,1080,50],[3,1080,1920,60]]){
  const file=path.join(tmp,"clip-"+i+".mp4");
  ff(["-f","lavfi","-i","testsrc2=size="+w+"x"+h+":rate="+fps+":duration=4","-vf","hue=h="+(i*50),"-c:v","libx264","-preset","fast","-crf","23","-pix_fmt","yuv420p","-an","-movflags","+faststart",file]);
  const v=probe(file).streams.find(s=>s.codec_type==="video");assert.equal(v.codec_name,"h264");assert.equal(v.nb_read_frames,String(fps*4));sourceInfo.push({width:w,height:h,fps,bytes:fs.statSync(file).size});
 }
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port,b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 let sampler;try{
  const c=await b.newContext({acceptDownloads:true}),p=await c.newPage(),errors=[],external=[];
  p.on("pageerror",e=>errors.push(e.message));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(new URL(r.url()).origin);});
  p.on("console",m=>{if(m.text().startsWith("STRESS_"))console.log(m.text());});
  await p.goto(origin+"/reel-poc/encoding/?reel=true");await p.locator("#lab").waitFor();
  const baseline=rss();let peak=baseline,measurements=0;sampler=setInterval(()=>{try{peak=Math.max(peak,rss());measurements++;}catch{}},1000);
  const started=Date.now(),result=await p.evaluate(async()=>{
   const {encodeDeterministic}=await import("/reel-poc/encoding/deterministic.js"),{fitRect,reducedDimensions}=await import("/reel-poc/encoding/photo-core.js");
   const mb=await import("/vendor/mediabunny/1.66.5/mediabunny.min.mjs");
   const media=[],info=[],prep=performance.now(),videoAt=new Map([[5,0],[12,1],[19,2],[26,3]]);
   for(let i=0;i<30;i++){
    if(videoAt.has(i)){
     const n=videoAt.get(i),r=await fetch("/fixtures/clip-"+n+".mp4");if(!r.ok)throw Error("Fixture fetch failed");
     const blob=await r.blob();media.push({type:"video",blob});info.push({i,type:"video",bytes:blob.size});continue;
    }
    const [w,h]=[[4032,3024],[3024,4032],[1920,1080],[1080,1920]][i%4];
    const type=["image/jpeg","image/png","image/webp"][i%3],canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    const g=canvas.getContext("2d",{alpha:false});g.fillStyle="hsl("+(i*53%360)+" 55% 40%)";g.fillRect(0,0,w,h);
    // Deterministic varied synthetic scene with small-scale detail, no private media.
    let seed=i+1;for(let j=0;j<2400;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed%w;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=seed%h;g.fillStyle="hsl("+((j*37+i*13)%360)+" 65% "+(20+j%60)+"%)";g.fillRect(x,y,20+j%160,20+j%130);}
    g.font="bold "+Math.round(w*.08)+"px sans-serif";g.fillStyle="#fff";g.fillText("MEDIA "+(i+1),w*.08,h*.45);
    const blob=await new Promise(r=>canvas.toBlob(r,type,.9));canvas.width=1;canvas.height=1;
    if(!blob||blob.type!==type)throw Error("Fixture format unavailable: "+type);
    media.push({type:"photo",blob});info.push({i,type,bytes:blob.size,width:w,height:h});
   }
   const fixtureMs=Math.round(performance.now()-prep);
   const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1920;const ctx=canvas.getContext("2d",{alpha:false});
   let current=null,currentIndex=-1,decodedPhotos=0,decodedVideos=0,videoFrames=0,peakProxyBytes=0,peakHeap=0,scenePreparationMs=0;
   const heap=()=>performance.memory?.usedJSHeapSize??0;
   function sample(){peakHeap=Math.max(peakHeap,heap());}
   async function release(){if(!current)return;try{if(current.iterator)await current.iterator.return?.();}finally{current.input?.dispose();if(current.canvas){current.canvas.width=1;current.canvas.height=1;}current=null;}}
   async function load(i){
    await release();const t=performance.now(),m=media[i];
    if(m.type==="photo"){
     const u=URL.createObjectURL(m.blob),img=new Image();
     try{img.src=u;await img.decode();const expected=info[i];if(img.naturalWidth!==expected.width||img.naturalHeight!==expected.height)throw Error("Unexpected image dimensions");
      const d=reducedDimensions(img.naturalWidth,img.naturalHeight),c=document.createElement("canvas");c.width=d.width;c.height=d.height;c.getContext("2d",{alpha:false}).drawImage(img,0,0,d.width,d.height);current={canvas:c};decodedPhotos++;peakProxyBytes=Math.max(peakProxyBytes,d.width*d.height*4);
     }finally{img.removeAttribute("src");URL.revokeObjectURL(u);}
    }else{
     const input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(m.blob)});
     try{const track=await input.getPrimaryVideoTrack();if(!track||!await track.canDecode())throw Error("Video decoder unavailable");
      const first=await track.getFirstTimestamp(),end=await track.computeDuration(),d=reducedDimensions(await track.getDisplayWidth(),await track.getDisplayHeight());
      if(end-first<3.5)throw Error("Fixture too short");
      const sink=new mb.CanvasSink(track,{width:d.width,height:d.height,fit:"contain",poolSize:1});
      const times=Array.from({length:90},(_,j)=>first+.5+j/30);
      current={input,iterator:sink.canvasesAtTimestamps(times)[Symbol.asyncIterator](),times};decodedVideos++;peakProxyBytes=Math.max(peakProxyBytes,d.width*d.height*4);
     }catch(e){input.dispose();throw e;}
    }
    currentIndex=i;scenePreparationMs+=performance.now()-t;sample();console.log("STRESS_SCENE "+JSON.stringify({i,type:m.type,heap:heap()}));
   }
   const run={kind:"avc",workload:"30-media-90s-sequential-synthetic"};
   const start=performance.now();let blob;
   try{blob=await encodeDeterministic({canvas,kind:"avc",seconds:90,run,cancelled:()=>false,progress:(n)=>{if(n%300===0){sample();console.log("STRESS_PROGRESS "+n);}},draw:async(frame)=>{
    const i=Math.floor(frame/90),j=frame%90,t=j/89;if(i!==currentIndex)await load(i);
    let source=current.canvas;
    if(current.iterator){const next=await current.iterator.next();if(next.done||!next.value||next.value.timestamp>current.times[j]+.002)throw Error("Missing/invalid source video frame");source=next.value.canvas;videoFrames++;}
    ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);
    const r=fitRect(source.width,source.height,1080,1920,current.iterator||i%3===0?"contain":"cover",t,current.iterator?1:1+t*.05);
    ctx.drawImage(source,r.x,r.y,r.w,r.h);
    // Independent per-scene identity marker, outside any user media.
    ctx.fillStyle="rgb("+(30+40*(i%6))+","+(30+45*Math.floor(i/6))+",100)";ctx.fillRect(0,0,80,80);
   }});}finally{await release();canvas.width=1;canvas.height=1;}
   const url=URL.createObjectURL(blob),link=document.createElement("a");link.id="stress-download";link.href=url;link.download="synthetic-stress.mp4";link.textContent="CI test export";document.body.append(link);
   sample();return {run,fixtureMs,scenePreparationMs:Math.round(scenePreparationMs),wallMs:Math.round(performance.now()-start),decodedPhotos,decodedVideos,videoFrames,peakProxyBytes,peakHeap:peakHeap||null,media:info,originalBytes:info.reduce((n,x)=>n+x.bytes,0),maxResidentSceneProxies:1};
  });
  assert.equal(result.decodedPhotos,26);assert.equal(result.decodedVideos,4);assert.equal(result.videoFrames,360);
  assert.equal(result.run.trackValidated,true);assert.equal(result.run.track.packetCount,2700);assert.equal(result.media.length,30);
  const d=p.waitForEvent("download");await p.locator("#stress-download").click();const output=path.join(tmp,"stress.mp4");await(await d).saveAs(output);
  clearInterval(sampler);sampler=null;peak=Math.max(peak,rss());
  console.log("STRESS_RESULT",JSON.stringify({...result,sourceInfo,browser:b.version(),platform:os.platform(),release:os.release(),arch:os.arch(),rssBaseline:baseline,rssPeak:peak,rssSamples:measurements,elapsedMs:Date.now()-started}));
  const q=probe(output),v=q.streams.find(s=>s.codec_type==="video");
  assert.equal(q.streams.length,1);assert.equal(v.codec_name,"h264");assert.equal(v.width,1080);assert.equal(v.height,1920);assert.equal(v.nb_read_frames,"2700");assert.equal(v.avg_frame_rate,"30/1");assert.ok(Math.abs(Number(v.duration)-90)<.002);
  ff(["-xerror","-i",output,"-map","0:v:0","-an","-f","null","-"]);
  const rgb=ff(["-xerror","-i",output,"-map","0:v:0","-an","-vf","crop=32:32:24:24,scale=1:1","-fps_mode","passthrough","-pix_fmt","rgb24","-f","rawvideo","-"]);assert.equal(rgb.length,2700*3);
  for(let f=0;f<2700;f++){const i=Math.floor(f/90),expected=[30+40*(i%6),30+45*Math.floor(i/6),100];for(let j=0;j<3;j++)assert.ok(Math.abs(rgb[f*3+j]-expected[j])<=24,"Wrong scene marker at frame "+f);}
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log("STRESS_INDEPENDENT",JSON.stringify({frames:2700,seconds:90,sceneMarkers:30,verifiedMarkerFrames:2700,fullDecode:true,externalRequests:external.length,pageErrors:errors.length}));
  await c.close();
 }finally{if(sampler)clearInterval(sampler);await b.close();server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("STRESS_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});});
