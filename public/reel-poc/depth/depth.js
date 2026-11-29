import {flagEnabled} from "../encoding/core.js";
import {inputDimensions} from "./depth-core.js";
if(flagEnabled(location.search))init();
function init(){
  const $=id=>document.getElementById(id);
  $("locked").hidden=true;$("lab").hidden=false;
  let worker=null,busy=false,source=null,report=null,url=null,generation=0;
  const status=s=>$("status").textContent=s;
  function show(){
    $("result").textContent=report?JSON.stringify(report,null,2):"Noch nicht getestet.";
    $("report").disabled=!report||busy;
  }
  function controls(){for(const id of ["photo","device"])$(id).disabled=busy;$("run").disabled=busy||!source;$("clear").disabled=busy||!source;$("cancel").disabled=!busy;show();}
  function resetResult(){if(url)URL.revokeObjectURL(url);url=null;$("download").hidden=true;$("depth").width=1;$("depth").height=1;$("rating").value="unrated";report=null;}
  function stop(){generation++;worker?.terminate();worker=null;busy=false;controls();}
  $("photo").onchange=async()=>{
    stop();source=null;resetResult();$("original").width=1;$("original").height=1;
    const f=$("photo").files[0];if(!f){controls();return;}
    const token=generation;busy=true;controls();
    const local=URL.createObjectURL(f);const image=new Image();
    try{
      image.src=local;await image.decode();
      if(token!==generation)return;
      const dimensions=inputDimensions(image.naturalWidth,image.naturalHeight);
      const c=$("original");c.width=dimensions.width;c.height=dimensions.height;
      const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(image,0,0,c.width,c.height);
      source={originalWidth:image.naturalWidth,originalHeight:image.naturalHeight,width:c.width,height:c.height,bytes:f.size};
      status("Foto lokal vorbereitet.");
    }catch(e){if(token===generation)status("Foto konnte nicht geladen werden: "+e.message);}
    finally{image.removeAttribute("src");URL.revokeObjectURL(local);if(token===generation){busy=false;controls();}}
  };
  $("run").onclick=()=>{
    if(busy||!source)return;
    resetResult();busy=true;
    const start=performance.now(),device=$("device").value,token=++generation;
    report={test:"depth-estimation-v1",model:"Depth Anything V2 Small q8",runtime:"ONNX Runtime Web 1.22.0 (direct)",userAgent:navigator.userAgent,device,source:{...source},status:"running",rating:"unrated"};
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
          busy=false;controls();status("Tiefenkarte erstellt. Bitte visuell bewerten.");
          c.toBlob(blob=>{if(token!==generation||!blob)return;url=URL.createObjectURL(blob);$("download").href=url;$("download").download="sghnms-depth.png";$("download").hidden=false;},"image/png");
        }catch(e){fail(e.message);}
      };
      const c=$("original"),pixels=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
      worker.postMessage({device,width:c.width,height:c.height,pixels:pixels.buffer},[pixels.buffer]);
    }catch(e){report.status="failed";report.error=e.message;stop();status(e.message);}
  };
  $("cancel").onclick=()=>{if(report?.status==="running")report.status="cancelled";stop();status("Abgebrochen");};
  $("clear").onclick=()=>{stop();source=null;$("photo").value="";$("original").width=1;$("original").height=1;resetResult();controls();status("Foto entfernt.");};
  $("rating").onchange=()=>{if(report){report.rating=$("rating").value;show();}};
  $("report").onclick=()=>{if(!report)return;const u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="sghnms-depth-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);};
  controls();
}
