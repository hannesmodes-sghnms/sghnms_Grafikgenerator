import {WIDTH,HEIGHT,FPS,SECONDS,FRAMES,CODECS,frameTime,flagEnabled,inspectMp4} from "./core.js";
if(flagEnabled(location.search)){document.querySelector("#locked").hidden=true;document.querySelector("#lab").hidden=false;init();}
function init(){
  const $=id=>document.getElementById(id),canvas=$("canvas"),ctx=canvas.getContext("2d",{alpha:false});
  let busy=false,cancelled=false,stopCurrent=null,previewUrl=null,photoSet=null,photoModule=null,photoRenderer=null;
  const report={test:"encoding-comparison-v3",width:WIDTH,height:HEIGHT,fpsTarget:FPS,durationTarget:SECONDS,secureContext:isSecureContext,userAgent:navigator.userAgent,probe:null,runs:[]};
  const show=()=>{$("result").textContent=JSON.stringify(report,null,2);$("report").disabled=false;};
  const status=s=>$("status").textContent=s;
  function lock(v){busy=v;for(const id of ["probe","hevc","avc","det-hevc","det-avc","photos"])$(id).disabled=v;for(const id of ["photo-hevc","photo-avc","photo-clear"])$(id).disabled=v||!photoSet;$("abort").disabled=!v;}
  function draw(i){
    const t=i/FPS,phase=Math.min(4,Math.floor(t/3)),f=(t%3)/3;
    const g=ctx.createLinearGradient(0,0,WIDTH,HEIGHT);g.addColorStop(0,"#20385b");g.addColorStop(1,"#081528");ctx.fillStyle=g;ctx.fillRect(0,0,WIDTH,HEIGHT);
    ctx.save();ctx.translate(540,960);ctx.rotate(-.2+t*.04);
    for(let j=0;j<16;j++){ctx.fillStyle=j%3===0?"#cf3d48":"#49688c";ctx.globalAlpha=.22+(j%3)*.1;ctx.fillRect(-1200,j*145-1100+(t*80)%145,2400,55);}
    ctx.restore();ctx.globalAlpha=1;
    ctx.fillStyle="#fff";ctx.font="bold 60px system-ui";ctx.fillText("SGHNMS / PHASE 0",76,145);
    ctx.save();ctx.translate(540,800);ctx.rotate((phase%2?-1:1)*.06);ctx.scale(1+f*.08,1+f*.08);ctx.fillStyle="#cf3d48";ctx.fillRect(-390,-250,780,500);ctx.textAlign="center";ctx.font="900 230px system-ui";ctx.fillStyle="#fff";ctx.fillText(String(phase+1).padStart(2,"0"),0,83);ctx.restore();
    ctx.fillStyle="#fff";ctx.font="bold 76px system-ui";ctx.fillText(["MOTION","DYNAMIK","LAYOUT","TIMING","EXPORT"][phase],76,1280);ctx.font="44px system-ui";ctx.fillText("FRAME "+String(i+1).padStart(3,"0")+" / "+FRAMES,76,1380);
    ctx.fillRect(76,1510,928,12);ctx.fillStyle="#cf3d48";ctx.fillRect(76,1510,928*(i+1)/FRAMES,12);
  }
  draw(0);
  const candidates=k=>[...CODECS[k].configs,...CODECS[k].prefixes].map(c=>"video/mp4;codecs="+c);
  async function probeCodec(k){
    if(typeof VideoEncoder==="undefined"||typeof VideoFrame==="undefined")return {available:false};
    const attempts=[];
    for(const codec of CODECS[k].configs){
      if(cancelled)break;
      try{
        const support=await VideoEncoder.isConfigSupported({codec,width:WIDTH,height:HEIGHT,framerate:FPS,bitrate:CODECS[k].bitrate,hardwareAcceleration:"no-preference"});
        if(!support.supported){attempts.push({codec,supported:false});continue;}
        let chunks=0,bytes=0,error=null;const started=performance.now();
        const enc=new VideoEncoder({output:c=>{chunks++;bytes+=c.byteLength;},error:e=>{error=String(e);}});
        try{
          enc.configure(support.config);
          for(let i=0;i<12&&!cancelled;i++){draw(i);const frame=new VideoFrame(canvas,{timestamp:frameTime(i),duration:frameTime(i+1)-frameTime(i)});try{enc.encode(frame,{keyFrame:i===0});}finally{frame.close();}}
          let timeout;try{await Promise.race([enc.flush(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("Encoder flush timeout")),15000);})]);}finally{clearTimeout(timeout);}
          attempts.push({codec,supported:true,chunks,bytes,ms:Math.round(performance.now()-started),error});
          if(!error&&chunks===12)return {available:true,actualEncode:true,attempts};
        }finally{if(enc.state!=="closed")enc.close();}
      }catch(e){attempts.push({codec,error:String(e)});}
    }
    return {available:true,actualEncode:false,attempts};
  }
  $("probe").onclick=async()=>{
    if(busy)return;lock(true);cancelled=false;status("Encoder werden geprüft …");
    try{report.probe={};for(const kind of ["hevc","avc"]){if(cancelled)break;report.probe[kind]={mediaRecorder:typeof MediaRecorder==="undefined"?[]:candidates(kind).filter(m=>MediaRecorder.isTypeSupported(m)),webCodecs:await probeCodec(kind)};show();}status(cancelled?"Abgebrochen":"Probe abgeschlossen – noch kein MP4-Nachweis");}catch(e){status(String(e));}finally{lock(false);draw(0);show();}
  };
  function meta(blob){
    return new Promise(resolve=>{
      const v=document.createElement("video"),url=URL.createObjectURL(blob);let finished=false;
      const done=x=>{if(finished)return;finished=true;clearTimeout(timer);v.removeAttribute("src");v.load();URL.revokeObjectURL(url);resolve(x);};
      const timer=setTimeout(()=>done({playbackMetadataError:"timeout"}),8000);
      v.preload="metadata";v.muted=true;v.playsInline=true;v.onloadedmetadata=()=>done({width:v.videoWidth,height:v.videoHeight,duration:Number.isFinite(v.duration)?v.duration:null});v.onerror=()=>done({playbackMetadataError:"decode failure"});v.src=url;
    });
  }
  async function record(kind){
    if(busy)return;lock(true);cancelled=false;$("progress").value=0;
    $("download").hidden=true;$("video").hidden=true;$("video").removeAttribute("src");if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
    const run={kind,startedAt:new Date().toISOString(),method:"MediaRecorder realtime canvas",status:"running"};report.runs.push(run);
    let stream,rec,raf=0,timer=0,framesDrawn=0;
    try{
      if(typeof MediaRecorder==="undefined"||!canvas.captureStream)throw Error("MediaRecorder/captureStream nicht verfügbar");
      const mime=candidates(kind).find(m=>MediaRecorder.isTypeSupported(m));if(!mime)throw Error("Kein natives MP4-Profil für den gewählten Codec gemeldet");
      run.requestedMime=mime;draw(0);stream=canvas.captureStream(FPS);
      rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:CODECS[kind].bitrate});
      const chunks=[];let resolveStop,rejectStop;
      const stopped=new Promise((resolve,reject)=>{resolveStop=resolve;rejectStop=reject;});
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      rec.onerror=e=>rejectStop(e.error||Error("Recorder error"));rec.onstop=()=>resolveStop();
      const started=performance.now();rec.start();framesDrawn=1;
      const stop=()=>{cancelAnimationFrame(raf);if(rec.state!=="inactive")rec.stop();};stopCurrent=stop;
      let last=0;
      const tick=now=>{if(cancelled||document.hidden){cancelled=true;stop();return;}const elapsed=now-started;if(elapsed>=SECONDS*1000){stop();return;}const i=Math.max(0,Math.min(FRAMES-1,Math.floor(elapsed*FPS/1000)));if(i!==last){draw(i);last=i;framesDrawn++;}$("progress").value=i+1;raf=requestAnimationFrame(tick);};
      raf=requestAnimationFrame(tick);
      timer=setTimeout(()=>{if(rec.state!=="inactive")stop();rejectStop(Error("Recording timeout"));},(SECONDS+20)*1000);
      status("Aufzeichnung läuft …");await stopped;clearTimeout(timer);run.wallMs=Math.round(performance.now()-started);run.framesDrawn=framesDrawn;run.actualMime=rec.mimeType;run.actualBitrate=rec.videoBitsPerSecond;
      if(cancelled){run.status="cancelled";status("Abgebrochen");return;}
      const blob=new Blob(chunks,{type:"video/mp4"});run.bytes=blob.size;run.inspection=inspectMp4(await blob.arrayBuffer());run.metadata=await meta(blob);
      if(!run.inspection.videoCodecs.some(c=>CODECS[kind].prefixes.includes(c)))throw Error("Tatsächlicher MP4-Codec stimmt nicht mit Auswahl überein");
      run.status=run.metadata.width===WIDTH&&run.metadata.height===HEIGHT&&Number.isFinite(run.metadata.duration)&&Math.abs(run.metadata.duration-SECONDS)<=1?"baseline-output":"metadata-warning";
      previewUrl=URL.createObjectURL(blob);$("video").src=previewUrl;$("video").hidden=false;$("download").href=previewUrl;$("download").download="sghnms-poc-"+kind+".mp4";$("download").hidden=false;$("progress").value=FRAMES;status("MP4 erstellt – bitte abspielen und extern prüfen");
    }catch(e){run.status=cancelled?"cancelled":"failed";run.error=String(e);status(run.error);}finally{clearTimeout(timer);cancelAnimationFrame(raf);stopCurrent=null;if(rec&&rec.state!=="inactive")rec.stop();stream?.getTracks().forEach(t=>t.stop());lock(false);show();}
  }
  async function deterministic(kind,withPhotos=false){
    if(busy||withPhotos&&!photoSet)return;
    lock(true);cancelled=false;$("progress").value=0;
    $("download").hidden=true;$("video").hidden=true;$("video").removeAttribute("src");
    if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
    const run={kind,startedAt:new Date().toISOString(),method:"Mediabunny deterministic CanvasSource / WebCodecs",status:"running",targetBitrate:CODECS[kind].bitrate,framesSubmitted:0};
    run.workload=withPhotos?"five-local-photos-v1":"synthetic-v1";
    if(withPhotos){run.photoPreparationMs=photoSet.preparationMs;run.photos=photoSet.items.map(x=>x.info);}
    report.runs.push(run);
    const started=performance.now();
    try{
      status("Lokales Mediabunny-Bundle laden …");
      const {encodeDeterministic}=await import("./deterministic.js");
      const blob=await encodeDeterministic({canvas,draw:withPhotos?photoRenderer.draw:draw,kind,cancelled:()=>cancelled,run,progress:(n,elapsed)=>{
        $("progress").value=n;
        if(n%15===0||n===FRAMES){
          const remaining=Math.max(0,elapsed/n*(FRAMES-n)/1000);
          status("Frames "+n+"/"+FRAMES+" · Restzeit ca. "+Math.ceil(remaining)+" s");
        }
      }});
      run.metadata=await meta(blob);
      if(cancelled)throw new DOMException("Abgebrochen","AbortError");
      const playbackMetadataOk=run.metadata.width===WIDTH&&run.metadata.height===HEIGHT&&Math.abs(run.metadata.duration-SECONDS)<=0.05;
      run.status=run.trackValidated&&playbackMetadataOk?"deterministic-output":"validation-warning";
      previewUrl=URL.createObjectURL(blob);$("video").src=previewUrl;$("video").hidden=false;
      $("download").href=previewUrl;$("download").download="sghnms-poc-"+(withPhotos?"photos-":"deterministic-")+kind+".mp4";$("download").hidden=false;
      status(run.status==="deterministic-output"?"MP4 mit 450 Frames und exaktem Timing bestätigt – bitte abspielen":"MP4 erstellt, aber Validierungswarnung – Diagnose prüfen");
    }catch(e){run.status=cancelled?"cancelled":"failed";run.error=String(e);status(run.error);}
    finally{run.wallMs=Math.round(performance.now()-started);lock(false);show();}
  }
  function clearPhotos(){
    if(photoRenderer){photoRenderer.dispose();photoRenderer=null;}
    if(photoSet){photoModule.releasePhotos(photoSet.items);photoSet=null;}
    $("photos").value="";$("photo-status").textContent="Keine Fotos geladen.";
    draw(0);lock(false);
  }
  $("photo-clear").onclick=()=>{if(!busy){clearPhotos();if(previewUrl){$("video").removeAttribute("src");$("video").load();URL.revokeObjectURL(previewUrl);previewUrl=null;$("video").hidden=true;$("download").hidden=true;}}};
  $("photos").onchange=async()=>{
    if(busy)return;
    const files=[...$("photos").files];
    clearPhotos();
    if(!files.length)return;
    lock(true);cancelled=false;
    try{
      $("photo-status").textContent="Fotos werden lokal vorbereitet …";
      photoModule=await import("./photo-benchmark.js");
      photoSet=await photoModule.preparePhotos(files,()=>cancelled);
      photoRenderer=photoModule.createPhotoDraw(canvas,photoSet.items);
      photoRenderer.draw(0);
      $("photo-status").textContent="5 Fotos bereit · Vorbereitung "+photoSet.preparationMs+" ms";
    }catch(e){clearPhotos();$("photo-status").textContent="Foto-Import fehlgeschlagen: "+e.message;}
    finally{lock(false);}
  };
  $("photo-hevc").onclick=()=>deterministic("hevc",true);
  $("photo-avc").onclick=()=>deterministic("avc",true);
  $("det-hevc").onclick=()=>deterministic("hevc");
  $("det-avc").onclick=()=>deterministic("avc");
  $("hevc").onclick=()=>record("hevc");$("avc").onclick=()=>record("avc");
  $("abort").onclick=()=>{cancelled=true;stopCurrent?.();status("Abbruch angefordert …");};
  $("report").onclick=()=>{const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="sghnms-encoding-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
}
