import {encodeDeterministic} from "../../reel-poc/encoding/deterministic.js";
import {createRenderer,assertRenderable} from "./render.js";
import {exportBitrate} from "./design.js";
export async function exportVideo({project,canvas,loadOriginal,loadDepth=null,kind,signal,progress=()=>{},run={}}){
 if(!["hevc","avc"].includes(kind))throw Error("Codec ausdrücklich auswählen.");
 const {timeline}=assertRenderable(project,{exporting:true,loadDepth}),r=await createRenderer({project,canvas,loadOriginal,loadDepth,signal,exporting:true});
 try{
  Object.assign(run,{kind,workload:"foundation-v1",status:"running",quality:project.output.quality,warnings:r.warnings()});
  let audioBuffer=null;
  if(project.scenes.some(s=>s.enabled&&s.originalAudioEnabled)){
   const {prepareProjectAudio}=await import("./audio.js");const a=await prepareProjectAudio({project,loadOriginal,signal});audioBuffer=a.buffer;run.audioPreparation=a.diagnostics;
   if(!audioBuffer)throw Error("Aktivierter Originalton fehlt.");
  }
  const blob=await encodeDeterministic({canvas,kind,seconds:timeline.durationSeconds,run,audioBuffer,videoBitrate:exportBitrate(project.output.quality,kind),draw:i=>r.draw(i),cancelled:()=>!!signal?.aborted,progress});
  if(!run.trackValidated||(audioBuffer&&run.audioValidated!==true)||r.metrics().drawnFrames!==timeline.totalFrames)throw Error("Exportvalidierung fehlgeschlagen.");
  run.status="deterministic-output";return blob;
 }catch(e){run.status=signal?.aborted?"cancelled":"failed";run.error=String(e?.message||e);throw e;}
 finally{Object.assign(run,r.metrics());await r.dispose();}
}
export async function exportCover({project,canvas,loadOriginal,loadDepth=null,signal}){
 const r=await createRenderer({project,canvas,loadOriginal,loadDepth,signal});
 try{await r.draw(project.cover.frame);r.drawCoverDesign();if(signal?.aborted)throw new DOMException("Abgebrochen","AbortError");return await new Promise((resolve,reject)=>canvas.toBlob(b=>b&&b.type==="image/png"?resolve(b):reject(Error("PNG-Export fehlgeschlagen.")),"image/png"));}
 finally{await r.dispose();}
}
