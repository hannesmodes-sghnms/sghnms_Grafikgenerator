import {SIZE,letterbox} from "../../reel-poc/crop/person-core.js";
const check=signal=>{if(signal?.aborted)throw new DOMException("Abgebrochen","AbortError");};
export async function analyzePhoto(blob,media,{signal}={}){
 check(signal);const url=URL.createObjectURL(blob),im=new Image();let worker,timer,abort;
 try{
  im.src=url;await im.decode();check(signal);
  if(im.naturalWidth!==media.width||im.naturalHeight!==media.height)throw Error("Bildmetadaten stimmen nicht mehr überein.");
  const box=letterbox(im.naturalWidth,im.naturalHeight),c=document.createElement("canvas");c.width=SIZE;c.height=SIZE;
  const ctx=c.getContext("2d",{willReadFrequently:true});ctx.fillStyle="rgb(114,114,114)";ctx.fillRect(0,0,SIZE,SIZE);ctx.drawImage(im,0,0,box.width,box.height);
  const pixels=ctx.getImageData(0,0,SIZE,SIZE).data.buffer;
  worker=new Worker(new URL("./person-worker.js",import.meta.url),{type:"module"});
  return await new Promise((resolve,reject)=>{
   abort=()=>reject(new DOMException("Abgebrochen","AbortError"));
   signal?.addEventListener("abort",abort,{once:true});if(signal?.aborted){abort();return;}
   timer=setTimeout(()=>reject(Error("Motivanalyse: Zeitlimit erreicht")),60000);
   worker.onmessage=({data})=>data.type==="result"&&Array.isArray(data.boxes)?resolve(data):reject(Error(data.message||"Motivanalyse fehlgeschlagen"));
   worker.onerror=()=>reject(Error("Motivanalyse-Worker konnte nicht geladen werden."));
   worker.postMessage({pixels,box},[pixels]);
  });
 }finally{clearTimeout(timer);if(abort)signal?.removeEventListener("abort",abort);worker?.terminate();im.removeAttribute("src");URL.revokeObjectURL(url);}
}
