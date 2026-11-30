import {depthDimensions,createDepthArtifact} from "../engine/depth-artifact.js";
const active=signal=>{if(signal?.aborted)throw new DOMException("Abgebrochen","AbortError");};
export async function inferDepth(blob,media,{signal,progress=()=>{}}={}){
 active(signal);const {width,height}=depthDimensions(media),url=URL.createObjectURL(blob),im=new Image();let worker,timer,abort,lastStage="Worker starten";
 try{
  im.src=url;await im.decode();active(signal);
  if(im.naturalWidth!==media.width||im.naturalHeight!==media.height)throw Error("Bildmetadaten stimmen nicht mehr überein.");
  const c=document.createElement("canvas");c.width=width;c.height=height;const x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,0,0,width,height);
  const pixels=x.getImageData(0,0,width,height).data.buffer;c.width=1;c.height=1;
  worker=new Worker(new URL("./depth-worker.js",import.meta.url),{type:"module"});
  const data=await new Promise((resolve,reject)=>{
   abort=()=>reject(new DOMException("Abgebrochen","AbortError"));
   signal?.addEventListener("abort",abort,{once:true});if(signal?.aborted){abort();return;}
   timer=setTimeout(()=>reject(Error("Tiefenberechnung: Zeitlimit erreicht ("+lastStage+").")),120000);
   worker.onmessage=({data})=>{if(data.type==="status"){lastStage=data.message;progress(data.message);return;}if(data.type==="result"&&data.width===width&&data.height===height&&data.device==="wasm"&&data.pixels instanceof ArrayBuffer&&Number.isFinite(data.min)&&data.max>data.min)resolve(data);else reject(Error(data.message||"Ungültiges Tiefenmodell-Ergebnis."));};
   worker.onerror=()=>reject(Error("Tiefen-Worker konnte nicht geladen werden."));
   worker.postMessage({device:"wasm",width,height,pixels},[pixels]);
  });
  active(signal);const result=await createDepthArtifact(new Uint8ClampedArray(data.pixels),media);active(signal);return result;
 }finally{clearTimeout(timer);if(abort)signal?.removeEventListener("abort",abort);worker?.terminate();im.removeAttribute("src");URL.revokeObjectURL(url);}
}
