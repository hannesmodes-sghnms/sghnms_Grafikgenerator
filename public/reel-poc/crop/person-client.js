import {SIZE,letterbox} from "./person-core.js";
export async function detectPersons(image){
 const box=letterbox(image.width,image.height),c=document.createElement("canvas");c.width=SIZE;c.height=SIZE;
 const ctx=c.getContext("2d",{willReadFrequently:true});ctx.fillStyle="rgb(114,114,114)";ctx.fillRect(0,0,SIZE,SIZE);ctx.drawImage(image,0,0,box.width,box.height);
 const pixels=ctx.getImageData(0,0,SIZE,SIZE).data.buffer;
 const w=new Worker(new URL("./person-worker.js",import.meta.url),{type:"module"});
 let timer;
 try{return await new Promise((resolve,reject)=>{
  timer=setTimeout(()=>reject(Error("Motivanalyse: Zeitlimit erreicht")),60000);
  w.onmessage=({data})=>data.type==="result"?resolve(data):reject(Error(data.message||"Motivanalyse fehlgeschlagen"));
  w.onerror=()=>reject(Error("Motivanalyse-Worker konnte nicht geladen werden"));
  w.postMessage({pixels,box},[pixels]);
 });}finally{clearTimeout(timer);w.terminate();}
}
