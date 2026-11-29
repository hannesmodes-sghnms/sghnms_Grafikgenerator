import {flagEnabled} from "../encoding/core.js";
import {encodeDeterministic} from "../encoding/deterministic.js";
import {DURATIONS,FPS,ZONES,within,containerFlags,syncSamples,SYNC_RATE,SYNC_START,SYNC_END} from "./reference-core.js";
import {drawReference,drawOverlay} from "./reference-render.js";
import {loadEdo} from "../shared/edo.js";
if(flagEnabled(location.search))loadEdo().then(init).catch(e=>{document.getElementById("locked").textContent="Edo nicht verfügbar: "+e.message;});
function init(){
 const $=id=>document.getElementById(id);
 $("locked").hidden=true;$("lab").hidden=false;
 const canvas=document.createElement("canvas");canvas.width=1080;canvas.height=1920;
 let busy=false,cancelled=false,raf=0,url=null;
 const report={test:"instagram-reference-v2",userAgent:navigator.userAgent,runs:[]};
 const seconds=()=>Number($("duration").value);
 function show(){$("diagnostics").textContent=JSON.stringify(report,null,2);$("report").disabled=busy||!report.runs.length;}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
 function preview(){drawReference($("preview"),Math.round(Number($("phase").value)/1000*(seconds()*FPS-1)),seconds(),false,$("sync-audio").checked);const z=$("zone").value;drawOverlay($("overlay"),z);$("zone-status").textContent=z?ZONES[z].label+" · Referenz-Textblock "+(within({x:100,y:480,w:880,h:730},ZONES[z])?"innerhalb":"außerhalb")+" der Zone":"Markierungen aus";}
 function clearVideo(){if(url)URL.revokeObjectURL(url);url=null;$("video").removeAttribute("src");$("video").hidden=true;$("download").hidden=true;}
 function controls(){for(const id of ["duration","zone","phase","play","cover","avc","hevc","sync-audio"])$(id).disabled=busy;$("cancel").disabled=!busy;show();}
 $("phase").oninput=()=>{stop();preview();};
 $("duration").onchange=()=>{stop();clearVideo();$("phase").value=0;$("progress").max=seconds()*FPS;$("progress").value=0;preview();};
 $("zone").onchange=preview;
 $("sync-audio").onchange=()=>{stop();clearVideo();preview();};
 $("play").onclick=()=>{stop();const start=performance.now();const tick=now=>{const t=Math.min(1,(now-start)/(seconds()*1000));$("phase").value=String(Math.round(t*1000));preview();if(t<1)raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);};
 function download(b,name){const u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);}
 $("cover").onclick=()=>{drawReference(canvas,0,seconds(),true);canvas.toBlob(b=>{if(b)download(b,"sghnms-reference-cover-"+seconds()+"s.png");},"image/png");};
 async function run(kind){
  if(busy)return;stop();clearVideo();busy=true;cancelled=false;controls();
  const duration=seconds(),audio=$("sync-audio").checked,start=performance.now(),heap=()=>performance.memory?.usedJSHeapSize??null;
  const r={kind,workload:"synthetic-reference-v2",audioMode:audio?"synthetic-sync":"silent",status:"running",jsHeapStart:heap(),jsHeapSampledPeak:heap()};report.runs.push(r);
  $("progress").max=duration*FPS;$("progress").value=0;
  $("status").textContent=audio?"Bereite AAC-Testton vor":"Bereite Export vor";show();
  try{
   let audioBuffer=null;if(audio){const samples=syncSamples(duration);audioBuffer=new AudioBuffer({length:samples.length,numberOfChannels:1,sampleRate:SYNC_RATE});audioBuffer.copyToChannel(samples,0);r.syncMarker={start:SYNC_START,end:SYNC_END,sampleRate:SYNC_RATE};}
   $("status").textContent="Starte Encoder";show();
   const blob=await encodeDeterministic({canvas,kind,run:r,seconds:duration,audioBuffer,cancelled:()=>cancelled,draw:i=>drawReference(canvas,i,duration,false,audio),progress:n=>{$("progress").value=n;if(n%30===0||n===1){const h=heap();if(h!==null)r.jsHeapSampledPeak=Math.max(r.jsHeapSampledPeak??0,h);$("status").textContent="Render "+n+" / "+duration*FPS;show();}}});
   $("status").textContent="Validiere MP4";show();
   r.containerFlags=containerFlags(await blob.arrayBuffer());if(!r.trackValidated||(audio&&!r.audioValidated))throw Error("Referenzexport nicht vollständig validiert.");r.status="deterministic-output";
   url=URL.createObjectURL(blob);$("video").src=url;$("video").hidden=false;$("download").href=url;$("download").download="sghnms-reference-"+kind+"-"+duration+"s-"+(audio?"aac-sync":"silent")+".mp4";$("download").hidden=false;
   $("status").textContent=r.status+(r.containerFlags.editList?" · API-Hinweis: edit list vorhanden":"")+(r.containerFlags.moovBeforeMdat?"":" · API-Hinweis: moov nicht vor mdat");
  }catch(e){r.status=cancelled?"cancelled":"failed";r.error=String(e.message||e);$("status").textContent=r.error;}
  finally{r.wallMs=Math.round(performance.now()-start);r.jsHeapEnd=heap();busy=false;controls();}
 }
 $("hevc").onclick=()=>run("hevc");$("avc").onclick=()=>run("avc");$("cancel").onclick=()=>{cancelled=true;$("status").textContent="Abbruch angefordert …";};
 $("report").onclick=()=>download(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}),"sghnms-instagram-reference-report.json");
 controls();preview();
}
