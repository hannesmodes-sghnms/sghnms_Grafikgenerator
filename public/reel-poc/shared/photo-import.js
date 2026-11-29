import {fileBrands,identifyFile} from "../compat/compat-core.js";
const MAX_BYTES=32*1024*1024,MAX_PIXELS=16000000;
function canvasFor(w,h,limit){
 if(!Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<1||h<1||w*h>MAX_PIXELS)throw Error("Bildgröße außerhalb des Testlimits (16 MP).");
 const scale=Math.min(1,limit/Math.max(w,h)),canvas=document.createElement("canvas");
 canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));return canvas;
}
function draw(source,w,h,limit){
 const canvas=canvasFor(w,h,limit),ctx=canvas.getContext("2d");ctx.drawImage(source,0,0,canvas.width,canvas.height);ctx.getImageData(0,0,1,1);return canvas;
}
async function wasmDecode(blob,workerUrl){
 const bytes=await blob.arrayBuffer();
 return new Promise((resolve,reject)=>{
  const w=new Worker(workerUrl,{type:"module"});let ready=null,done=false;
  const timer=setTimeout(()=>finish(null,Error("HEIC-Worker-Zeitlimit")),60000);
  function finish(r,e){if(done)return;done=true;clearTimeout(timer);w.terminate();e?reject(e):resolve(r);}
  w.onerror=()=>finish(null,Error("HEIC-Fallback nicht verfügbar oder Worker-Fehler."));
  w.onmessageerror=()=>finish(null,Error("HEIC-Worker-Nachricht ungültig."));
  w.onmessage=({data:r})=>{
   if(r?.type==="ready"&&!ready&&r.version===0x01170700){ready=r;try{w.postMessage(bytes,[bytes]);}catch(e){finish(null,e);}return;}
   if(r?.type==="error"){finish(null,Error(String(r.error).slice(0,180)));return;}
   if(r?.type!=="result"||!ready||!(r.pixels instanceof Uint8ClampedArray)||!Number.isSafeInteger(r.width)||!Number.isSafeInteger(r.height)||r.width<1||r.height<1||r.width*r.height>MAX_PIXELS||r.pixels.length!==r.width*r.height*4){finish(null,Error("Ungültige HEIC-Decoder-Antwort."));return;}
   finish({...r,initMs:ready.initMs,version:ready.version});
  };
 });
}
export async function decodePhoto(blob,{limit=2400,workerUrl,onAttempt=()=>{}}={}){
 if(!(blob instanceof Blob)||blob.size<1||blob.size>MAX_BYTES)throw Error("Dateigröße außerhalb des Testlimits (32 MiB).");
 if(!Number.isInteger(limit)||limit<1||limit>2400)throw Error("Ungültige Vorschaugröße.");
 const brands=fileBrands(await blob.slice(0,65536).arrayBuffer()),format=identifyFile(brands,"");
 const finish=(method,w,h,canvas,extra={})=>{onAttempt({method,success:true});return {canvas,method,width:w,height:h,format,...extra};};
 const url=URL.createObjectURL(blob),img=new Image();
 try{
  img.src=url;await img.decode();
  return finish("HTMLImageElement",img.naturalWidth,img.naturalHeight,draw(img,img.naturalWidth,img.naturalHeight,limit));
 }catch(e){onAttempt({method:"HTMLImageElement",success:false,error:"Native Dekodierung fehlgeschlagen oder Bildlimit erreicht."});}
 finally{img.removeAttribute("src");URL.revokeObjectURL(url);}
 if(typeof createImageBitmap==="function"){
  let bitmap=null;try{bitmap=await createImageBitmap(blob,{imageOrientation:"from-image"});return finish("createImageBitmap",bitmap.width,bitmap.height,draw(bitmap,bitmap.width,bitmap.height,limit));}
  catch(e){onAttempt({method:"createImageBitmap",success:false,error:"Native Dekodierung fehlgeschlagen oder Bildlimit erreicht."});}
  finally{bitmap?.close();}
 }
 if(!["HEIC/HEIF (HEVC)","HEIF"].includes(format))throw Error("Kein nativer Bilddecoder für dieses Format verfügbar.");
 if(!workerUrl)throw Error("HEIC-Fallback nicht bereitgestellt.");
 try{
  const r=await wasmDecode(blob,workerUrl),canvas=canvasFor(r.width,r.height,limit);
  const original=document.createElement("canvas");original.width=r.width;original.height=r.height;
  try{original.getContext("2d").putImageData(new ImageData(r.pixels,r.width,r.height),0,0);canvas.getContext("2d").drawImage(original,0,0,canvas.width,canvas.height);canvas.getContext("2d").getImageData(0,0,1,1);}
  finally{original.width=1;original.height=1;}
  return finish("libheif-wasm",r.width,r.height,canvas,{initMs:r.initMs,decodeMs:r.ms,version:r.version});
 }catch(e){onAttempt({method:"libheif-wasm",success:false,error:String(e.message||e).slice(0,180)});throw e;}
}
