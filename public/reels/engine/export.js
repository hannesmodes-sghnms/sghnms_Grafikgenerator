import {encodeDeterministic} from "../../reel-poc/encoding/deterministic.js";
import {createRenderer,assertRenderable} from "./render.js";
import {exportBitrate} from "./design.js";
export async function checkExportSupport(project,kind){
 if(!["hevc","avc"].includes(kind))throw Error("Codec ausdrücklich auswählen.");
 const mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs"),check=k=>mb.canEncodeVideo(k,{width:1080,height:1920,frameRate:30,quality:new mb.Quality({bitrate:exportBitrate(project.output.quality,k)})});
 const video=await check(kind),alternate=kind==="hevc"?"avc":"hevc",alternateSupported=video?null:await check(alternate),audioRequired=project.scenes.some(s=>s.enabled&&s.originalAudioEnabled),audioSupported=audioRequired?await mb.canEncodeAudio("aac",{numberOfChannels:2,sampleRate:48000,quality:new mb.Quality({bitrate:128000})}):null;
 return {video,alternate,alternateSupported,audioRequired,audioSupported};
}
export function supportProblem(s){if(!s.video)return s.alternateSupported?"Gewählter Codec wird nicht unterstützt; "+(s.alternate==="avc"?"H.264 / AVC":"H.265 / HEVC")+" ist verfügbar. Bitte ausdrücklich auswählen.":"Keiner der beiden MP4-Codecs wird unterstützt. Bitte anderen Browser oder Gerät verwenden.";if(s.audioRequired&&!s.audioSupported)return "AAC-Encoding nicht verfügbar; Originalton bitte manuell deaktivieren oder anderen Browser verwenden.";return null;}
export async function exportVideo({project,canvas,loadOriginal,loadDepth=null,kind,signal,progress=()=>{},run={}}){
 if(!["hevc","avc"].includes(kind))throw Error("Codec ausdrücklich auswählen.");
 const {timeline}=assertRenderable(project,{exporting:true,loadDepth}),r=await createRenderer({project,canvas,loadOriginal,loadDepth,signal,exporting:true});
 try{
  Object.assign(run,{kind,workload:"foundation-v1",status:"running",quality:project.output.quality,warnings:r.warnings()});
  let audioBuffer=null;const audioStart=performance.now();
  if(project.scenes.some(s=>s.enabled&&s.originalAudioEnabled)){
   const {prepareProjectAudio}=await import("./audio.js");const a=await prepareProjectAudio({project,loadOriginal,signal});audioBuffer=a.buffer;run.audioPreparation=a.diagnostics;
   if(!audioBuffer)throw Error("Aktivierter Originalton fehlt.");
  }
  run.audioPreparationMs=Math.round(performance.now()-audioStart);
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
