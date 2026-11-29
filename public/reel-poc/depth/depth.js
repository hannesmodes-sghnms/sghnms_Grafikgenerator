import {flagEnabled,FPS} from "../encoding/core.js";
import {textureDimensions} from "./motion-core.js";
import {exportTiming} from "../encoding/deterministic-core.js";
import {inputDimensions} from "./depth-core.js";
if(flagEnabled(location.search))init();
function init(){
  const $=id=>document.getElementById(id);
  $("locked").hidden=true;$("lab").hidden=false;
  let worker=null,busy=false,source=null,report=null,url=null,generation=0,photoTexture=null,motion=null,motionUrl=null,raf=0,exporting=false,cancelExport=false;
  const status=s=>$("status").textContent=s;
  function show(){
    $("result").textContent=report?JSON.stringify(report,null,2):"Noch nicht getestet.";
    $("report").disabled=!report||busy;
  }
  function controls(){motionControls();for(const id of ["photo","device"])$(id).disabled=busy;$("run").disabled=busy||!source;$("clear").disabled=busy||!source;$("cancel").disabled=!busy;show();}
  function resetResult(){resetMotion();if(url)URL.revokeObjectURL(url);url=null;$("download").hidden=true;$("depth").width=1;$("depth").height=1;$("rating").value="unrated";report=null;}
  function stop(){generation++;worker?.terminate();worker=null;busy=false;controls();}
  $("photo").onchange=async()=>{
    stop();source=null;releaseTexture();resetResult();$("original").width=1;$("original").height=1;
    const f=$("photo").files[0];if(!f){controls();return;}
    const token=generation;busy=true;controls();
    const local=URL.createObjectURL(f);const image=new Image();
    try{
      image.src=local;await image.decode();
      if(token!==generation)return;
      const dimensions=inputDimensions(image.naturalWidth,image.naturalHeight);
      const c=$("original");c.width=dimensions.width;c.height=dimensions.height;
      const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0,c.width,c.height);
      const dims=textureDimensions(image.naturalWidth,image.naturalHeight);
      photoTexture=document.createElement("canvas");photoTexture.width=dims.width;photoTexture.height=dims.height;
      photoTexture.getContext("2d",{alpha:false}).drawImage(image,0,0,dims.width,dims.height);
      source={originalWidth:image.naturalWidth,originalHeight:image.naturalHeight,width:c.width,height:c.height,bytes:f.size,textureWidth:dims.width,textureHeight:dims.height};
      status("Foto lokal vorbereitet.");
    }catch(e){if(token===generation)status("Foto konnte nicht geladen werden: "+e.message);}
    finally{image.removeAttribute("src");URL.revokeObjectURL(local);if(token===generation){busy=false;controls();}}
  };
  $("run").onclick=()=>{
    if(busy||!source)return;
    resetResult();busy=true;
    const start=performance.now(),device=$("device").value,token=++generation;
    report={test:"depth-estimation-v2",model:"Depth Anything V2 Small q8",runtime:"ONNX Runtime Web 1.22.0 (direct)",userAgent:navigator.userAgent,device,source:{...source},status:"running",rating:"unrated"};
    controls();status("Starte lokalen Worker …");
    try{
      if(!worker)worker=new Worker(new URL("./depth-worker.js",import.meta.url),{type:"module"});
      const fail=message=>{if(token!==generation)return;report.status="failed";report.error=message;report.wallMs=Math.round(performance.now()-start);stop();status(message);};
      worker.onerror=e=>fail(e.message||"Worker-Fehler");
      worker.onmessage=({data})=>{
        if(token!==generation)return;
        if(data.type==="status"){status(data.message);return;}
        if(data.type==="error"){fail(data.message);return;}
        if(data.type!=="result")return;
        try{
          const c=$("depth");c.width=data.width;c.height=data.height;
          c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(data.pixels),data.width,data.height),0,0);
          const {pixels,type,...details}=data;Object.assign(report,details,{status:"success",wallMs:Math.round(performance.now()-start)});
          $("motion").hidden=false;busy=false;controls();status("Tiefenkarte erstellt. Bitte visuell bewerten.");
          c.toBlob(blob=>{if(token!==generation||!blob)return;url=URL.createObjectURL(blob);$("download").href=url;$("download").download="sghnms-depth.png";$("download").hidden=false;},"image/png");
        }catch(e){fail(e.message);}
      };
      const c=$("original"),pixels=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
      worker.postMessage({device,width:c.width,height:c.height,pixels:pixels.buffer},[pixels.buffer]);
    }catch(e){report.status="failed";report.error=e.message;stop();status(e.message);}
  };
  $("cancel").onclick=()=>{if(exporting){cancelExport=true;motionStatus("Abbruch angefordert …");return;}if(report?.status==="running")report.status="cancelled";stop();status("Abgebrochen");};
  $("clear").onclick=()=>{stop();source=null;releaseTexture();$("photo").value="";$("original").width=1;$("original").height=1;resetResult();controls();status("Foto entfernt.");};
  $("rating").onchange=()=>{if(report){report.rating=$("rating").value;show();}};
  const motionStatus=s=>$("motion-status").textContent=s;
  function releaseTexture(){if(photoTexture){photoTexture.width=1;photoTexture.height=1;photoTexture=null;}}
  function stopPreview(){if(raf)cancelAnimationFrame(raf);raf=0;$("motion-play").textContent="Vorschau abspielen";}
  function clearMotionVideo(){const v=$("motion-video");v.pause();v.removeAttribute("src");v.load();v.hidden=true;$("motion-download").hidden=true;if(motionUrl)URL.revokeObjectURL(motionUrl);motionUrl=null;}
  function resetMotion(){stopPreview();if(motion){motion.dispose();motion=null;}clearMotionVideo();$("motion").hidden=true;$("motion-controls").hidden=true;$("motion-phase").value="0";$("motion-progress").value=0;$("motion-rating").value="unrated";$("preview-rating").value="unrated";}
  function motionControls(){
    $("motion-init").disabled=busy||!photoTexture||report?.status!=="success"||!!motion;
    for(const id of ["motion-mode","motion-strength","motion-duration","preview-rating","motion-depth","motion-phase","motion-play","motion-hevc","motion-avc","motion-rating"])$(id).disabled=busy||!motion;
  }
  const settings=()=>({mode:$("motion-mode").value,strength:Number($("motion-strength").value),depthEnabled:$("motion-depth").checked,seconds:Number($("motion-duration").value)});
  function renderPhase(phase){if(!motion)return;const s=settings();motion.draw(phase,s.mode,s.strength,s.depthEnabled);}
  function updateMotion(){try{renderPhase(Number($("motion-phase").value)/1000);}catch(e){stopPreview();motionStatus(e.message);}}
  $("motion-init").onclick=async()=>{
    if(busy||!photoTexture||report?.status!=="success")return;
    const token=++generation;busy=true;controls();
    try{
      const {createMotionRenderer}=await import("./motion-renderer.js");
      if(token!==generation)return;
      motion=createMotionRenderer($("motion-canvas"),photoTexture,$("depth"));
      $("motion-controls").hidden=false;updateMotion();motionStatus("Vorschau bereit. Intensität und Bewegung testen.");
    }catch(e){if(token===generation){motionStatus(e.message);status("Bewegung konnte nicht vorbereitet werden: "+e.message);}}
    finally{if(token===generation){busy=false;controls();}}
  };
  function settingsChanged(){ $("preview-rating").value="unrated";updateMotion(); }
  $("motion-strength").oninput=()=>{$("strength-value").value=$("motion-strength").value;settingsChanged();};
  $("motion-duration").onchange=()=>{stopPreview();const {seconds,frames}=exportTiming(settings().seconds,FPS);$("motion-progress").max=frames;$("motion-progress").value=0;for(const [id,codec] of [["motion-hevc","H.265"],["motion-avc","H.264"]])$(id).textContent=seconds+" s "+codec+" exportieren";settingsChanged();};
  $("motion-phase").oninput=()=>{stopPreview();updateMotion();};
  $("motion-mode").onchange=settingsChanged;$("motion-depth").onchange=settingsChanged;
  $("motion-play").onclick=()=>{
    if(busy||!motion)return;
    if(raf){stopPreview();return;}
    const start=performance.now(),seconds=settings().seconds;
    const tick=now=>{
      try{
        const phase=((now-start)/(seconds*1000))%1;
        $("motion-phase").value=String(Math.round(phase*1000));renderPhase(phase);
        raf=requestAnimationFrame(tick);
      }catch(e){stopPreview();motionStatus(e.message);}
    };
    $("motion-play").textContent="Vorschau stoppen";raf=requestAnimationFrame(tick);
  };
  async function exportMotion(kind){
    if(busy||!motion)return;
    stopPreview();clearMotionVideo();busy=true;exporting=true;cancelExport=false;controls();
    const s=settings(),started=performance.now(),{frames}=exportTiming(s.seconds,FPS);
    const run={kind,workload:"single-photo-depth-motion-v2",settings:s,texture:{width:photoTexture.width,height:photoTexture.height},status:"running",rating:"unrated"};
    (report.motionRuns??=[]).push(run);$("motion-rating").value="unrated";$("motion-progress").max=frames;$("motion-progress").value=0;
    try{
      const {encodeDeterministic}=await import("../encoding/deterministic.js");
      const canvas=$("motion-canvas");
      const blob=await encodeDeterministic({canvas,kind,run,seconds:s.seconds,cancelled:()=>cancelExport,draw:i=>motion.draw(i/(frames-1),s.mode,s.strength,s.depthEnabled),progress:(n,elapsed)=>{$("motion-progress").value=n;if(n%15===0||n===frames)motionStatus("Frames "+n+"/"+frames+" · "+Math.round(elapsed)+" ms");}});
      if(cancelExport)throw new DOMException("Abgebrochen","AbortError");
      run.status=run.trackValidated?"deterministic-output":"validation-warning";
      motionUrl=URL.createObjectURL(blob);$("motion-video").src=motionUrl;$("motion-video").hidden=false;
      $("motion-download").href=motionUrl;$("motion-download").download="sghnms-parallax-"+kind+".mp4";$("motion-download").hidden=false;
      motionStatus(run.trackValidated?"MP4 validiert. Bitte abspielen und visuell bewerten.":"MP4 erstellt, Track-Validierung nicht bestanden.");
    }catch(e){run.status=cancelExport?"cancelled":"failed";run.error=e.message;motionStatus(e.message);}
    finally{run.wallMs=Math.round(performance.now()-started);exporting=false;busy=false;controls();updateMotion();}
  }
  $("motion-hevc").onclick=()=>exportMotion("hevc");$("motion-avc").onclick=()=>exportMotion("avc");
  $("preview-rating").onchange=()=>{if(report&&$("preview-rating").value!=="unrated"){(report.previewRatings??=[]).push({...settings(),rating:$("preview-rating").value});show();}};
  $("motion-rating").onchange=()=>{const last=report?.motionRuns?.at(-1);if(last){last.rating=$("motion-rating").value;show();}};
  $("report").onclick=()=>{if(!report)return;const u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="sghnms-depth-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);};
  controls();
}
