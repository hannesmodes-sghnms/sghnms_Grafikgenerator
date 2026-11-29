import {encodeDeterministic} from "../encoding/deterministic.js";
import {fitRect} from "../encoding/photo-core.js";
import {createMotionRenderer} from "../depth/motion-renderer.js";
import {SIZE,letterbox,personPlan} from "../crop/person-core.js";
import {loadEdo,drawEdo} from "../shared/edo.js";
import {drawData} from "../data/data-render.js";
export const SCENES=[{type:"pan",p:[0]},{type:"collage",p:[1,2,3]},{type:"video",v:0},{type:"crop",p:[4]},{type:"depth",p:[5]},{type:"collage",p:[6,7,8]},{type:"video",v:1},{type:"pan",p:[9]},{type:"collage",p:[10,11]},{type:"data"}];
export const SHORT=[1,2,3,4,9];
const make=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;};
const check=signal=>{if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");};
const releaseCanvas=c=>{if(c)c.width=c.height=1;};
const STAGED_LIMIT=64*1024*1024;
const safeType=f=>/^image\/(jpeg|png|webp|heic|heif|avif)$/.test(f.type)?f.type:"other-image";
function workerJob(name,data,signal){
 return new Promise((resolve,reject)=>{
  check(signal);const w=new Worker(new URL(name,import.meta.url),{type:"module"});let timer;
  const abort=()=>finish(null,new DOMException("Abgebrochen","AbortError"));
  const finish=(result,error)=>{clearTimeout(timer);signal.removeEventListener("abort",abort);w.terminate();error?reject(error):resolve(result);};
  timer=setTimeout(()=>finish(null,Error("Modell-Zeitlimit")),120000);signal.addEventListener("abort",abort,{once:true});
  w.onmessage=({data})=>{if(data.type==="result")finish(data);else if(data.type==="error")finish(null,Error("Modellberechnung fehlgeschlagen: "+data.message));};
  w.onerror=()=>finish(null,Error("Modell-Worker fehlgeschlagen"));w.postMessage(data,[data.pixels]);
 });
}
export async function prepareReference({files,videos,match,canvas,signal,status,device="wasm"}){
 if(files.length!==12||videos.length!==2||!match)throw Error("12 Fotos, 2 Clips und offizielles Ergebnis erforderlich.");
 const start=performance.now(),photos=[],photoInfo=[],videoInfo=[];let depthCanvas,motionCanvas,motion;
 const cleanup=()=>{motion?.dispose();releaseCanvas(motionCanvas);releaseCanvas(depthCanvas);photos.forEach(releaseCanvas);};
 try{
  await loadEdo();check(signal);
  const mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs");
  const prep=performance.now();
  for(let i=0;i<files.length;i++){
   check(signal);status("Foto "+(i+1)+" / 12");const f=files[i];if(!f.size||f.size>32*1024*1024)throw Error("Foto "+(i+1)+": Größenlimit 32 MiB");
   const u=URL.createObjectURL(f),im=new Image();
   try{
    im.src=u;try{await im.decode();}catch{throw Error("Foto "+(i+1)+": native Dekodierung fehlgeschlagen. Kein HEIC-WASM-Fallback.");}check(signal);
    const w=im.naturalWidth,h=im.naturalHeight,s=Math.min(1,1280/Math.max(w,h)),proxy=make(Math.max(1,Math.round(w*s)),Math.max(1,Math.round(h*s)));
    proxy.getContext("2d",{alpha:false}).drawImage(im,0,0,proxy.width,proxy.height);photos.push(proxy);photoInfo.push({slot:i+1,type:safeType(f),bytes:f.size,width:w,height:h,proxyWidth:proxy.width,proxyHeight:proxy.height});
   }finally{im.removeAttribute("src");URL.revokeObjectURL(u);}
  }
  for(let i=0;i<videos.length;i++){
   check(signal);status("Prüfe Clip "+(i+1));const f=videos[i];if(!f.size||f.size>256*1024*1024)throw Error("Clip "+(i+1)+": Größenlimit 256 MiB");
   const input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(f)});
   try{const t=await input.getPrimaryVideoTrack();if(!t||!await t.canDecode())throw Error("Clip "+(i+1)+": Codec nicht dekodierbar");const first=await t.getFirstTimestamp(),end=await t.computeDuration();if(end-first<3.5)throw Error("Clip "+(i+1)+": mindestens 3,5 s erforderlich");videoInfo.push({slot:i+1,codec:await t.getCodec(),width:await t.getDisplayWidth(),height:await t.getDisplayHeight(),duration:end-first,bytes:f.size});}finally{input.dispose();}
  }
  const mediaPreparationMs=Math.round(performance.now()-prep);
  status("Smart Crop: Personenmodell");const group=photos[4],box=letterbox(group.width,group.height),pc=make(SIZE,SIZE),pg=pc.getContext("2d");pg.fillStyle="rgb(114,114,114)";pg.fillRect(0,0,SIZE,SIZE);pg.drawImage(group,0,0,box.width,box.height);
  let person;try{person=await workerJob("person-worker.js",{box,pixels:pg.getImageData(0,0,SIZE,SIZE).data.buffer},signal);}finally{releaseCanvas(pc);}
  const ratio=group.width/group.height,target=1080/1920,axis=ratio>target?"x":"y",fraction=Math.min(1,axis==="x"?target/ratio:ratio/target),plan=personPlan(person.boxes,axis,fraction);
  // fitRect controls horizontal pan only; use contain for vertical crop rather than cutting people.
  if(axis==="y"&&fraction<1)plan.recommendation="contain";
  status("Parallax: Tiefenmodell");const src=photos[5],scale=Math.min(1,768/Math.max(src.width,src.height)),dc=make(Math.round(src.width*scale),Math.round(src.height*scale)),dg=dc.getContext("2d");dg.drawImage(src,0,0,dc.width,dc.height);
  let depth;try{depth=await workerJob("depth-worker.js",{device,width:dc.width,height:dc.height,pixels:dg.getImageData(0,0,dc.width,dc.height).data.buffer},signal);}finally{releaseCanvas(dc);}
  check(signal);if(!(depth.max>depth.min))throw Error("Tiefenkarte ohne Variation");
  depthCanvas=make(depth.width,depth.height);depthCanvas.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(depth.pixels),depth.width,depth.height),0,0);
  motionCanvas=make(1080,1920);motion=createMotionRenderer(motionCanvas,src,depthCanvas);
  const modelInfo={person:{count:person.boxes.length,loadMs:person.loadMs,inferenceMs:person.inferenceMs,plan},depth:{device,loadMs:depth.modelLoadMs,inferenceMs:depth.inferenceMs,width:depth.width,height:depth.height,min:depth.min,max:depth.max}};
  const ctx=canvas.getContext("2d",{alpha:false});
  const scenes=SCENES,short=SHORT.map(i=>scenes[i]);
  let active=null,videoFrames=0,peakHeap=0;
   const heap=()=>{peakHeap=Math.max(peakHeap,performance.memory?.usedJSHeapSize??0);};
   async function closeVideo(){if(!active)return;try{await active.iterator.return?.();}finally{active.input.dispose();active=null;}}
   async function openVideo(v,run,staged=false){const input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(videos[v])});try{const track=await input.getPrimaryVideoTrack();if(!track||!await track.canDecode())throw Error("Video decoder unavailable");const first=await track.getFirstTimestamp(),end=await track.computeDuration();if(end-first<3.5)throw Error("Video too short");const times=Array.from({length:90},(_,j)=>first+.5+j/30),w=await track.getDisplayWidth(),h=await track.getDisplayHeight(),scale=staged?Math.min(1,960/Math.max(w,h)):1;run.clip={slot:v+1,sourceFirst:first,sourceEnd:end,codec:await track.getCodec(),codecString:await track.getCodecParameterString(),width:w,height:h,sinkWidth:Math.max(1,Math.round(w*scale)),sinkHeight:Math.max(1,Math.round(h*scale))};run.stage=staged?"predecode-create-sink":"create-video-sink";const sink=new mb.CanvasSink(track,{width:run.clip.sinkWidth,height:run.clip.sinkHeight,fit:"contain",poolSize:1});active={input,times,iterator:sink.canvasesAtTimestamps(times)[Symbol.asyncIterator]()};}catch(e){input.dispose();throw e;}}
   function paint(img,x,y,w,h,mode="cover",position=.5,zoom=1){const r=fitRect(img.width,img.height,w,h,mode,position,zoom);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+r.x,y+r.y,r.w,r.h);ctx.restore();}
   const ease=t=>t*t*(3-2*t);
   function drawScene(s,t,frameVideo=null){
    ctx.globalAlpha=1;ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);
    if(s.type==="pan")paint(photos[s.p[0]],0,0,1080,1920,"cover",ease(t),1+.04*t);
    if(s.type==="collage"){s.p.forEach((n,j)=>{const h=1500/s.p.length;paint(photos[n],32+Math.round(20*(1-ease(t))),150+j*h,1016,h-12,"cover",.5,1+.03*t);});}
    if(s.type==="crop")paint(group,24,200,1032,1500,plan.recommendation==="cover"?"cover":"contain",plan.position);
    if(s.type==="depth"){motion.draw(t,"dolly",70,true);ctx.drawImage(motionCanvas,0,0);}
    if(s.type==="video")paint(frameVideo,0,0,1080,1920,"contain");
    if(s.type==="data")drawData(canvas,match,null,t);
    if(s.type!=="data"){ctx.fillStyle="#20385bcc";ctx.fillRect(0,1590,1080,190);drawEdo(ctx,"SG HANDBALL",540,1660,66,950);drawEdo(ctx,"NEUMÜNSTER",540,1730,52,950);}
    ctx.fillStyle="#cf3d48";ctx.fillRect(0,1790,1080,12);
   }
  const preparation={photoInfo,videoInfo,mediaPreparationMs,modelInfo,totalPreparationMs:Math.round(performance.now()-start),proxyLimit:1280,peakProxyBytes:photos.reduce((n,p)=>n+p.width*p.height*4,0)};
  return {preparation,preview(scene=1,t=.5){const s=scenes[scene];if(!s||s.type==="video")throw Error("Video-Vorschau nur im Export");drawScene(s,t);},
   async measurePreview(signal){const samples=[];let last=performance.now();for(let i=0;i<36;i++){check(signal);await new Promise(r=>requestAnimationFrame(r));const now=performance.now();samples.push(now-last);last=now;drawScene(short[i<18?0:3],(i%18)/17);}samples.sort((a,b)=>a-b);return {samples:samples.length,medianMs:samples[18],p95Ms:samples[34],scope:"collage+parallax only"};},
   async render({kind,seconds,signal,progress,run,videoMode="stream",status=()=>{}}){
    if(![15,30].includes(seconds)||!["hevc","avc"].includes(kind))throw Error("Ungültiges Profil");
    const seq=seconds===15?short:scenes;let idx=-1;videoFrames=0;peakHeap=0;const start=performance.now();
    if(!["stream","staged"].includes(videoMode))throw Error("Ungültiger Decoder-Modus");
    const staged=new Map();let stagedBytes=0;run.videoMode=videoMode;run.stage="start";
    function validFrame(n,expected){if(n.done||!n.value||!Number.isFinite(n.value.timestamp)||n.value.timestamp>expected+.002)throw Error("Fehlender oder ungültiger Video-Frame");return n.value;}
    try{
     if(videoMode==="staged"){
      const pre=performance.now();run.predecode={frames:0,bytes:0,format:"image/jpeg",quality:.95,maxSide:960};
      for(const s of seq.filter(s=>s.type==="video")){
       run.stage="predecode-open";status("Dekodiere Clip "+(s.v+1)+" vor dem Encoding");await openVideo(s.v,run,true);const frames=[];
       try{for(let j=0;j<90;j++){check(signal);run.stage="predecode-frame";run.clipFrame=j;run.requestedTimestamp=active.times[j];const n=await active.iterator.next();if(n.value)run.actualTimestamp=n.value.timestamp;const v=validFrame(n,active.times[j]);const blob=await new Promise(r=>v.canvas.toBlob(r,"image/jpeg",.95));if(!blob||blob.type!=="image/jpeg")throw Error("Video-Zwischenframe konnte nicht gespeichert werden");stagedBytes+=blob.size;if(stagedBytes>STAGED_LIMIT)throw Error("Zwischenframe-Limit 64 MiB erreicht");frames.push(blob);run.predecode.frames++;run.predecode.bytes=stagedBytes;}}
       finally{await closeVideo();}
       staged.set(s.v,frames);
      }
      run.predecode.ms=Math.round(performance.now()-pre);
     }
     run.stage="encoder-start";
     const blob=await encodeDeterministic({canvas,kind,seconds,run,cancelled:()=>signal.aborted,progress:(n,ms)=>{heap();if(n===seq.length*90)run.stage="finalize-or-validate";progress(n,ms);},draw:async f=>{
      const i=Math.floor(f/90),j=f%90,t=j/89,s=seq[i];
      run.scene=i+1;run.sceneType=s.type;run.frameIndex=f;
      if(i!==idx){run.stage="scene-switch";await closeVideo();check(signal);if(s.type==="video"&&videoMode==="stream"){run.stage="open-video";await openVideo(s.v,run);}idx=i;}
      let frame=null,bitmap=null;
      try{if(s.type==="video"){run.clipFrame=j;run.stage=videoMode==="staged"?"decode-intermediate":"decode-video-frame";if(videoMode==="staged"){bitmap=await createImageBitmap(staged.get(s.v)[j]);frame=bitmap;}else{run.requestedTimestamp=active.times[j];const n=await active.iterator.next();if(n.value)run.actualTimestamp=n.value.timestamp;const v=validFrame(n,active.times[j]);frame=v.canvas;}videoFrames++;}
       run.stage="draw-scene";drawScene(s,t,frame);
      }finally{bitmap?.close();}
      if(i>0&&j<5||i<seq.length-1&&j>84){ctx.globalAlpha=(j<5?1-j/5:(j-84)/5);ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);ctx.globalAlpha=1;}
      run.stage="encode-frame";
     }});
     if(!run.trackValidated||videoFrames!==seq.filter(s=>s.type==="video").length*90)throw Error("Exportvalidierung fehlgeschlagen");
     run.stage="complete";return blob;
    }finally{staged.clear();try{await closeVideo();}finally{Object.assign(run,{videoFrames,peakHeap:peakHeap||null,wallMs:Math.round(performance.now()-start)});}}
   },dispose:cleanup};
 }catch(e){cleanup();throw e;}
}
