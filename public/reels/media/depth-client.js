import {depthDimensions,createDepthArtifact} from "../engine/depth-artifact.js";
import {DEPTH_QUALITY_PROFILES,browserDepthQuality,depthQualityLabel,normalizeDepthQuality} from "../engine/depth-quality.js";
const active=signal=>{if(signal?.aborted)throw new DOMException("Abgebrochen","AbortError");};
export async function inferDepth(blob,media,{signal,progress=()=>{},quality=null}={}){
 active(signal);const selected=quality===null?browserDepthQuality().quality:normalizeDepthQuality(quality),profile=DEPTH_QUALITY_PROFILES[selected],{width,height}=depthDimensions(media,selected),url=URL.createObjectURL(blob),im=new Image();let worker,timer,abort,lastStage="Worker starten";
 try{
  progress("Tiefenqualität "+depthQualityLabel(selected)+" · "+width+" × "+height+" · Modellziel "+profile.modelTarget+" px");
  im.src=url;await im.decode();active(signal);
  if(im.naturalWidth!==media.width||im.naturalHeight!==media.height)throw Error("Bildmetadaten stimmen nicht mehr überein.");
  const c=document.createElement("canvas");c.width=width;c.height=height;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0,width,height);
  const pixels=x.getImageData(0,0,width,height).data.buffer;c.width=1;c.height=1;
  worker=new Worker(new URL("./depth-worker.js",import.meta.url),{type:"module"});
  const data=await new Promise((resolve,reject)=>{
   abort=()=>reject(new DOMException("Abgebrochen","AbortError"));
   signal?.addEventListener("abort",abort,{once:true});if(signal?.aborted){abort();return;}
   timer=setTimeout(()=>reject(Error("Tiefenberechnung: Zeitlimit erreicht ("+lastStage+").")),120000);
   worker.onmessage=({data})=>{if(data.type==="status"){lastStage=data.message;progress(data.message);return;}if(data.type==="result"&&data.width===width&&data.height===height&&data.device==="wasm"&&data.quality===selected&&data.modelTarget===profile.modelTarget&&data.pixels instanceof ArrayBuffer&&Number.isFinite(data.min)&&data.max>data.min)resolve(data);else reject(Error(data.message||"Ungültiges Tiefenmodell-Ergebnis."));};
   worker.onerror=()=>reject(Error("Tiefen-Worker konnte nicht geladen werden."));
   worker.postMessage({device:"wasm",quality:selected,modelTarget:profile.modelTarget,width,height,pixels},[pixels]);
  });
  active(signal);const result=await createDepthArtifact(new Uint8ClampedArray(data.pixels),media,selected);active(signal);return result;
 }finally{clearTimeout(timer);if(abort)signal?.removeEventListener("abort",abort);worker?.terminate();im.removeAttribute("src");URL.revokeObjectURL(url);}
}
