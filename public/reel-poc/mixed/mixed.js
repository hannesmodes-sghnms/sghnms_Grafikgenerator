import {flagEnabled,WIDTH,HEIGHT,FPS} from "../encoding/core.js";
import {fitRect,reducedDimensions} from "../encoding/photo-core.js";
import {availableFrames,clipPlan,clipTimestamps,sceneAt,MAX_CLIP_FRAMES} from "./mixed-core.js";
if(flagEnabled(location.search))init();
function init(){
  const $=id=>document.getElementById(id),canvas=$("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  $("locked").hidden=true;$("lab").hidden=false;
  let busy=false,cancelled=false,project=null,previewUrl=null,mb=null;
  const report={test:"mixed-media-v2",userAgent:navigator.userAgent,status:"ready",runs:[]};
  const status=s=>$("status").textContent=s;
  function show(){$("result").textContent=JSON.stringify(report,null,2);$("report").disabled=busy||report.status==="ready";}
  function controls(){
    for(const id of ["photo-a","photo-b","clip","inspect","clear"])$(id).disabled=busy;
    for(const id of ["clip-length","clip-start","fit","original-audio","audio-volume","audio-fade","preview","hevc","avc"])$(id).disabled=busy||!project;
    $("audio-volume").disabled=busy||!project||!$("original-audio").checked;
    $("audio-fade").disabled=busy||!project||!$("original-audio").checked;
    $("cancel").disabled=!busy;$("rating").disabled=busy||!previewUrl;show();
  }
  function blank(){ctx.fillStyle="#20385b";ctx.fillRect(0,0,WIDTH,HEIGHT);}
  function clearVideo(){const v=$("video");v.pause();v.removeAttribute("src");v.load();v.hidden=true;$("download").hidden=true;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;$("rating").value="unrated";}
  function release(){if(project){for(const p of project.photos){p.image.width=1;p.image.height=1;}project=null;}$("trim").hidden=true;$("original-audio").checked=false;clearVideo();blank();}
  function resetReport(){for(const key of ["media","error","inspectionMs"])delete report[key];report.runs=[];report.status="ready";}
  function active(){if(cancelled)throw new DOMException("Abgebrochen","AbortError");}
  async function loadPhoto(file){
    const u=URL.createObjectURL(file),img=new Image();
    try{
      img.src=u;await img.decode();active();
      const {width,height}=reducedDimensions(img.naturalWidth,img.naturalHeight);
      const c=document.createElement("canvas");c.width=width;c.height=height;
      c.getContext("2d",{alpha:false}).drawImage(img,0,0,width,height);
      return {image:c,info:{originalWidth:img.naturalWidth,originalHeight:img.naturalHeight,width,height,bytes:file.size}};
    }finally{img.removeAttribute("src");URL.revokeObjectURL(u);}
  }
  async function openClip(file){
    mb??=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs");
    const input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(file)});
    try{
      const track=await input.getPrimaryVideoTrack();
      if(!track)throw Error("Keine Videospur gefunden.");
      const first=await track.getFirstTimestamp(),end=await track.computeDuration();
      const total=availableFrames(first,end);
      if(total<FPS)throw Error("Videoclip muss mindestens eine Sekunde lang sein.");
      const info={codec:await track.getCodec(),codecString:await track.getCodecParameterString(),width:await track.getDisplayWidth(),height:await track.getDisplayHeight(),first,end,duration:end-first,bytes:file.size,canDecode:await track.canDecode()};
      if(!info.canDecode)throw Error("Video-Codec kann auf diesem Gerät nicht dekodiert werden: "+info.codecString);
      return {input,track,info,total};
    }catch(e){input.dispose();throw e;}
  }
  function plan(){
    const n=Number($("clip-length").value),start=Number($("clip-start").value);
    return clipPlan(project.info.first,project.info.end,start,n);
  }
  function sync(){
    if(!project)return;
    const n=Number($("clip-length").value);
    $("clip-start").max=String(project.total-n);
    $("clip-start").value=String(Math.min(Number($("clip-start").value),project.total-n));
    const p=plan();
    $("start-value").value=p.startSeconds.toFixed(2)+" s";
    $("length-value").value=p.clipSeconds.toFixed(2)+" s";
    $("timeline").textContent="3 s Foto + "+p.clipSeconds.toFixed(2)+" s Video + 3 s Foto = "+p.seconds.toFixed(2)+" s / "+p.frames+" Frames";
    $("progress").max=p.frames;$("progress").value=0;
  }
  function drawPhoto(photo,t,second){
    blank();const r=fitRect(photo.width,photo.height,WIDTH,HEIGHT,"cover",.5,1+(second?1-t:t)*.07);
    ctx.drawImage(photo,r.x,r.y,r.w,r.h);
  }
  function sinkFor(track,info,fit){
    // Decode at a bounded display size; CanvasSink respects original orientation metadata.
    const dims=reducedDimensions(info.width,info.height);
    return new mb.CanvasSink(track,{width:dims.width,height:dims.height,fit:"contain",poolSize:1});
  }
  function drawClip(wrapped,fit){blank();const c=wrapped.canvas,r=fitRect(c.width,c.height,WIDTH,HEIGHT,fit);ctx.drawImage(c,r.x,r.y,r.w,r.h);}
  for(const id of ["photo-a","photo-b","clip"])$(id).onchange=()=>{release();resetReport();status("Medien geändert. Bitte erneut prüfen.");controls();};
  $("clear").onclick=()=>{release();resetReport();for(const id of ["photo-a","photo-b","clip"])$(id).value="";status("Medien entfernt.");controls();};
  $("original-audio").onchange=controls;
  $("audio-volume").oninput=()=>{$("audio-volume-value").value=$("audio-volume").value+" %";};
  $("clip-length").oninput=sync;$("clip-start").oninput=sync;
  $("inspect").onclick=async()=>{
    if(busy)return;release();resetReport();busy=true;cancelled=false;controls();
    const started=performance.now(),photos=[];
    let opened=null;
    try{
      const a=$("photo-a").files[0],b=$("photo-b").files[0],file=$("clip").files[0];
      if(!a||!b||!file)throw Error("Bitte zwei Fotos und einen Videoclip auswählen.");
      if(!/\.(mp4|mov)$/i.test(file.name)&&!["video/mp4","video/quicktime"].includes(file.type))throw Error("Bitte MP4 oder MOV verwenden.");
      status("Prüfe lokale Medien …");
      photos.push(await loadPhoto(a));photos.push(await loadPhoto(b));opened=await openClip(file);active();
      project={photos,file,info:opened.info,total:opened.total};
      report.media={photos:photos.map(x=>x.info),video:opened.info};report.status="ready-to-export";
      $("clip-length").max=String(Math.min(MAX_CLIP_FRAMES,project.total));
      $("clip-length").value=String(Math.min(90,project.total));$("clip-start").value="0";sync();
      $("clip-info").textContent=opened.info.codecString+" · "+opened.info.width+" × "+opened.info.height+" · "+opened.info.duration.toFixed(2)+" s";
      $("trim").hidden=false;drawPhoto(photos[0].image,0,false);status("Medien bereit. Ausschnitt wählen.");
    }catch(e){if(project)release();else for(const p of photos){p.image.width=1;p.image.height=1;}report.status=cancelled?"cancelled":"failed";report.error=String(e.message||e);status(report.error);}
    finally{opened?.input.dispose();report.inspectionMs=Math.round(performance.now()-started);busy=false;controls();}
  };
  $("preview").onclick=async()=>{
    if(busy||!project)return;busy=true;cancelled=false;controls();let opened=null;
    try{
      const p=plan(),fit=$("fit").value;
      status("Dekodiere Startframe …");opened=await openClip(project.file);active();
      const wrapped=await sinkFor(opened.track,opened.info,fit).getCanvas(p.sourceStart);active();
      if(!wrapped)throw Error("Kein Frame zum gewählten Zeitpunkt.");
      drawClip(wrapped,fit);$("canvas-label").textContent="Startframe des gewählten Clips";status("Startframe bereit.");
    }catch(e){status(String(e.message||e));}
    finally{opened?.input.dispose();busy=false;controls();}
  };
  async function render(kind){
    if(busy||!project)return;
    clearVideo();busy=true;cancelled=false;controls();
    const started=performance.now(),p=plan(),fit=$("fit").value;
    const audioSettings={enabled:$("original-audio").checked,volume:Number($("audio-volume").value)/100,fadeSeconds:Number($("audio-fade").value)};
    const run={kind,workload:"photo-video-photo-v2",audioSettings,status:"running",plan:p,fit,decodedRequests:0,uniqueSourceFrames:0,maxSourceFrameAgeMs:0,rating:"unrated"};
    report.runs.push(run);$("progress").value=0;
    let opened=null,iterator=null,previousTimestamp=null;
    try{
      status("Öffne Videospur …");opened=await openClip(project.file);active();
      let audioBuffer=null;
      if(audioSettings.enabled){
        status("Bereite Originalton vor …");
        const {prepareOriginalAudio}=await import("./original-audio.js");
        const prepared=await prepareOriginalAudio(mb,opened.input,p,audioSettings,()=>cancelled);
        audioBuffer=prepared.buffer;run.audioPreparation=prepared.diagnostics;active();
      }
      const sink=sinkFor(opened.track,opened.info,fit);
      iterator=sink.canvasesAtTimestamps(clipTimestamps(p))[Symbol.asyncIterator]();
      const {encodeDeterministic}=await import("../encoding/deterministic.js");
      const blob=await encodeDeterministic({canvas,kind,run,seconds:p.seconds,audioBuffer,cancelled:()=>cancelled,
        draw:async index=>{
          const s=sceneAt(index,p);
          if(s.kind==="photo"){drawPhoto(project.photos[s.index].image,s.progress,s.index===1);return;}
          const result=await iterator.next();active();
          if(result.done||!result.value)throw Error("Fehlender dekodierter Quellframe bei "+s.timestamp.toFixed(3)+" s.");
          const wrapped=result.value;
          if(!Number.isFinite(wrapped.timestamp)||wrapped.timestamp>s.timestamp+.002)throw Error("Ungültiger Quellframe-Zeitstempel.");
          run.decodedRequests++;
          if(previousTimestamp!==wrapped.timestamp)run.uniqueSourceFrames++;
          previousTimestamp=wrapped.timestamp;
          run.maxSourceFrameAgeMs=Math.max(run.maxSourceFrameAgeMs,Math.round((s.timestamp-wrapped.timestamp)*1000));
          drawClip(wrapped,fit);
        },
        progress:(n,elapsed)=>{$("progress").value=n;if(n%15===0||n===p.frames)status("Frames "+n+"/"+p.frames+" · "+Math.round(elapsed)+" ms");}
      });
      active();
      run.status=run.trackValidated&&run.decodedRequests===p.clipFrames&&(!audioSettings.enabled||run.audioValidated)?"deterministic-output":"validation-warning";
      previewUrl=URL.createObjectURL(blob);$("video").src=previewUrl;$("video").hidden=false;$("download").href=previewUrl;$("download").download="sghnms-mixed-"+kind+".mp4";$("download").hidden=false;
      status(run.status==="deterministic-output"?"MP4 mit validierter Timeline erstellt – bitte abspielen.":"MP4 erstellt, aber Validierungswarnung.");
    }catch(e){run.status=cancelled?"cancelled":"failed";run.error=String(e.message||e);status(run.error);}
    finally{try{await iterator?.return?.();}catch{}opened?.input.dispose();run.wallMs=Math.round(performance.now()-started);busy=false;controls();}
  }
  $("hevc").onclick=()=>render("hevc");$("avc").onclick=()=>render("avc");
  $("cancel").onclick=()=>{cancelled=true;status("Abbruch angefordert …");};
  $("rating").onchange=()=>{const r=report.runs.at(-1);if(r&&previewUrl){r.rating=$("rating").value;show();}};
  $("report").onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="sghnms-mixed-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);};
  blank();controls();
}
