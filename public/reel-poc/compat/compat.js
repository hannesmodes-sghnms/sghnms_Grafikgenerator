import {flagEnabled} from "../encoding/core.js";
import {fileBrands,identifyFile,sampleTimes} from "./compat-core.js";
if(flagEnabled(location.search))init();
function init(){
  const $=id=>document.getElementById(id),canvas=$("canvas");
  $("locked").hidden=true;$("lab").hidden=false;
  let busy=false;
  const report={test:"media-compatibility-v1",userAgent:navigator.userAgent,results:[]};
  const status=s=>$("status").textContent=s;
  function show(){$("result").textContent=JSON.stringify(report,null,2);$("report").disabled=busy||!report.results.length;}
  function lock(v){busy=v;for(const id of ["photo","clip","audio","check-photo","check-video","clear"])$(id).disabled=v;show();}
  function display(source,w,h){
    const scale=Math.min(1,768/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    const ctx=canvas.getContext("2d",{alpha:false});ctx.drawImage(source,0,0,canvas.width,canvas.height);
    // Verify that the decoded source is readable rather than only testing capability.
    ctx.getImageData(0,0,1,1);
  }
  function cleanError(e,file){
    return String(e?.message||e).split(file.name).join("[Datei]").replace(/blob:[^\s]+/g,"[lokale URL]").slice(0,500);
  }
  async function base(file,kind){
    const extension=(file.name.match(/\.([a-z0-9]{1,8})$/i)?.[1]||"").toLowerCase();
    const brands=fileBrands(await file.slice(0,65536).arrayBuffer());
    return {kind,extension,bytes:file.size,mime:file.type||null,brands,detectedFormat:identifyFile(brands,extension),status:"running"};
  }
  $("check-photo").onclick=async()=>{
    const file=$("photo").files[0];if(busy||!file){if(!busy)status("Bitte Foto auswählen.");return;}
    lock(true);status("Prüfe Foto lokal …");
    let r={kind:"photo",status:"running"},url=null,bitmap=null;const start=performance.now();
    try{
      r=await base(file,"photo");const attempts=[];r.attempts=attempts;
      url=URL.createObjectURL(file);const img=new Image();
      try{
        img.src=url;await img.decode();
        display(img,img.naturalWidth,img.naturalHeight);
        r.decoded={method:"HTMLImageElement",width:img.naturalWidth,height:img.naturalHeight};
        attempts.push({method:"HTMLImageElement",success:true});
      }catch(e){attempts.push({method:"HTMLImageElement",success:false,error:cleanError(e,file)});}
      finally{img.removeAttribute("src");}
      if(!r.decoded&&typeof createImageBitmap==="function"){
        try{
          bitmap=await createImageBitmap(file,{imageOrientation:"from-image"});
          display(bitmap,bitmap.width,bitmap.height);
          r.decoded={method:"createImageBitmap",width:bitmap.width,height:bitmap.height};
          attempts.push({method:"createImageBitmap",success:true});
        }catch(e){attempts.push({method:"createImageBitmap",success:false,error:cleanError(e,file)});}
      }
      r.status=r.decoded?"decoded":"unsupported-or-invalid";
      status(r.decoded?"Foto tatsächlich dekodiert. Bitte Ausrichtung prüfen.":"Native Bilddekodierung fehlgeschlagen. Kein automatischer Konverter aktiv.");
      $("canvas-label").textContent=r.decoded?"Dekodiertes Foto":"Keine neue Vorschau";
    }catch(e){r.status="failed";r.error=cleanError(e,file);status(r.error);}
    finally{bitmap?.close();if(url)URL.revokeObjectURL(url);r.wallMs=Math.round(performance.now()-start);report.results.push(r);lock(false);}
  };
  $("check-video").onclick=async()=>{
    const file=$("clip").files[0];if(busy||!file){if(!busy)status("Bitte Videoclip auswählen.");return;}
    lock(true);status("Prüfe Videospur …");
    let r={kind:"video",status:"running"},input=null;const start=performance.now(),audioRequested=$("audio").checked;
    try{
      r=await base(file,"video");
      if(!["mp4","mov"].includes(r.extension)&&!["video/mp4","video/quicktime"].includes(r.mime))throw Error("Bitte MP4/MOV-Clip auswählen.");
      const mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs");
      input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(file)});
      const track=await input.getPrimaryVideoTrack();if(!track)throw Error("Keine Videospur vorhanden.");
      const first=await track.getFirstTimestamp(),end=await track.computeDuration(),width=await track.getDisplayWidth(),height=await track.getDisplayHeight();
      r.video={mime:await input.getMimeType(),codec:await track.getCodec(),codecString:await track.getCodecParameterString(),width,height,codedWidth:await track.getCodedWidth(),codedHeight:await track.getCodedHeight(),rotation:await track.getRotation(),colorSpace:await track.getColorSpace(),hdrDetected:await track.hasHighDynamicRange(),first,end,duration:end-first,canDecode:await track.canDecode(),samples:[]};
      if(!r.video.canDecode)throw Error("Kein nativer Decoder für den Video-Codec verfügbar.");
      const scale=Math.min(1,768/Math.max(width,height)),sink=new mb.CanvasSink(track,{width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale)),fit:"contain",poolSize:1});
      const decoding=performance.now();
      for(const timestamp of sampleTimes(first,end)){
        const sample=await sink.getCanvas(timestamp);if(!sample)throw Error("Kein Bild zum Testzeitpunkt dekodiert.");
        if(!Number.isFinite(sample.timestamp)||sample.timestamp>timestamp+.002)throw Error("Ungültiger Quellzeitstempel.");
        display(sample.canvas,sample.canvas.width,sample.canvas.height);
        r.video.samples.push({requested:timestamp,actual:sample.timestamp,duration:sample.duration,width:sample.canvas.width,height:sample.canvas.height});
      }
      r.video.decodeMs=Math.round(performance.now()-decoding);
      r.status="decoded";$("canvas-label").textContent="Letzter dekodierter Videoframe – Ausrichtung/Farben prüfen";
      r.audio={requested:audioRequested,status:"not-requested"};
      if(audioRequested){
        try{
          const audio=await input.getPrimaryAudioTrack();
          if(!audio){r.audio.status="no-track";}
          else{
            Object.assign(r.audio,{codec:await audio.getCodec(),channels:await audio.getNumberOfChannels(),sampleRate:await audio.getSampleRate(),canDecode:await audio.canDecode()});
            if(!r.audio.canDecode)r.audio.status="unsupported";
            else{
              const firstAudio=await audio.getFirstTimestamp(),sample=await new mb.AudioSampleSink(audio).getSample(firstAudio);
              if(!sample)throw Error("Kein Audiosample dekodiert.");
              try{const buffer=sample.toAudioBuffer();r.audio.sample={timestamp:sample.timestamp,duration:sample.duration,frames:buffer.length,channels:buffer.numberOfChannels,sampleRate:buffer.sampleRate};r.audio.status="decoded";}finally{sample.close();}
            }
          }
        }catch(e){r.audio.status="failed";r.audio.error=cleanError(e,file);}
      }
      status("Drei Videoframes dekodiert. Originalton: "+r.audio.status+".");
    }catch(e){r.status="failed";r.error=cleanError(e,file);status(r.error);}
    finally{input?.dispose();r.wallMs=Math.round(performance.now()-start);report.results.push(r);lock(false);}
  };
  $("clear").onclick=()=>{if(busy)return;report.results=[];$("photo").value="";$("clip").value="";$("audio").checked=false;canvas.width=270;canvas.height=480;status("Bereit");$("canvas-label").textContent="Dekodierte Vorschau";show();};
  $("report").onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="sghnms-media-compat-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);};
  lock(false);
}
