import {mediaStorageKey} from "../engine/project.js";
import {fileBrands,identifyFile} from "../../reel-poc/compat/compat-core.js";
const MiB=1024*1024;
export function detectMedia(bytes){
 const b=new Uint8Array(bytes),ascii=(i,n)=>String.fromCharCode(...b.subarray(i,i+n));
 if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return "image/jpeg";
 if(b.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return "image/png";
 if(b.length>=12&&ascii(0,4)==="RIFF"&&ascii(8,4)==="WEBP")return "image/webp";
 const brands=fileBrands(bytes),format=identifyFile(brands,"");
 if(format==="HEIC/HEIF (HEVC)")return "image/heic";
 if(format==="HEIF")return "image/heif";
 if(format==="QuickTime/MOV")return "video/quicktime";
 if(brands&&[brands.major,...brands.compatible].some(x=>/^(isom|iso[2-9]|mp4[12]|avc1|hvc1|hev1|M4V )$/.test(x))&&format!=="AVIF")return "video/mp4";
 throw Error("Dateiformat nicht unterstützt. JPEG, PNG, WebP, natives HEIC/HEIF oder MP4/MOV erforderlich.");
}
async function inspectImage(blob){
 const url=URL.createObjectURL(blob),im=new Image();
 try{
  im.src=url;try{await im.decode();}catch{throw Error("Bild kann nicht nativ dekodiert werden. HEIC/HEIF gegebenenfalls lokal in JPEG/PNG konvertieren.");}
  const width=im.naturalWidth,height=im.naturalHeight;if(!width||!height)throw Error("Ungültige Bildgröße.");
  const c=document.createElement("canvas");c.width=c.height=1;const ctx=c.getContext("2d");ctx.drawImage(im,0,0,1,1);ctx.getImageData(0,0,1,1);
  return {width,height,sourceFrames:null,hasAudio:false};
 }finally{im.removeAttribute("src");URL.revokeObjectURL(url);}
}
async function inspectVideo(blob){
 const mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs"),input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(blob)});
 try{
  const track=await input.getPrimaryVideoTrack();if(!track||!await track.canDecode())throw Error("Videospur nicht nativ dekodierbar.");
  const first=await track.getFirstTimestamp(),end=await track.computeDuration(),width=await track.getDisplayWidth(),height=await track.getDisplayHeight(),sourceFrames=Math.floor((end-first)*30+1e-6);
  if(!Number.isFinite(first)||!Number.isSafeInteger(sourceFrames)||sourceFrames<1||!width||!height)throw Error("Ungültige Videodauer oder Bildgröße.");
  const scale=Math.min(1,768/Math.max(width,height)),sink=new mb.CanvasSink(track,{width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale)),fit:"contain",poolSize:1});
  const readback=document.createElement("canvas");readback.width=readback.height=1;
  const ctx=readback.getContext("2d",{willReadFrequently:true});
  if(!ctx)throw Error("Video-Readback-Kontext nicht verfügbar.");
  for(const [label,time] of [["erster",first],["letzter",first+(sourceFrames-1)/30]]){
   try{
    const sample=await sink.getCanvas(time);
    if(!sample||!Number.isFinite(sample.timestamp)||sample.timestamp>time+.002)throw Error("Kein gültiger dekodierter Frame bei "+time.toFixed(3)+" s (PTS "+sample?.timestamp+").");
    ctx.drawImage(sample.canvas,0,0,1,1);ctx.getImageData(0,0,1,1);
   }catch(e){throw Error("Video-Import ("+label+" Frame): "+String(e.message||e),{cause:e});}
  }
  return {width,height,sourceFrames,hasAudio:!!await input.getPrimaryAudioTrack()};
 }finally{input.dispose();}
}
export async function inspectMedia(file,projectId,id=crypto.randomUUID()){
 if(!(file instanceof Blob)||!file.size||file.size>256*MiB)throw Error("Leere oder zu große Datei (max. 256 MiB).");
 const mime=detectMedia(await file.slice(0,65536).arrayBuffer()),kind=mime.startsWith("image/")?"image":"video";
 if(kind==="image"&&file.size>32*MiB)throw Error("Foto zu groß (max. 32 MiB).");
 // Canonical MIME for browser decoding; slice preserves every original byte.
 const blob=file.slice(0,file.size,mime),details=await (kind==="image"?inspectImage(blob):inspectVideo(blob));
 return {meta:{id,storageKey:mediaStorageKey(projectId,id),kind,mime,bytes:blob.size,...details},blob};
}
