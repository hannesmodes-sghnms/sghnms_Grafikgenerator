// Playback only. Logical scene geometry stays Full HD; export is separate.
export const PREVIEW_SIZES=Object.freeze([Object.freeze([360,640]),Object.freeze([540,960]),Object.freeze([720,1280]),Object.freeze([1080,1920])]);
export function initialPreviewLevel({cores,memory,displayWidth=360,dpr=1}={}){
 const pixels=displayWidth*Math.min(2,dpr);
 if((Number.isFinite(memory)&&memory<=2)||(Number.isFinite(cores)&&cores<=2))return 0;
 if((Number.isFinite(memory)&&memory<=4)||(Number.isFinite(cores)&&cores<=4))return 1;
 return pixels>720?3:pixels>540?2:1;
}
export function previewPolicy(level){
 let slow=0;
 return {sample(ms){if(!Number.isFinite(ms)||ms<0)return level;if(ms>42)slow++;else slow=0;if(slow>=4&&level>0){level--;slow=0;}return level;}};
}
const active=signal=>{if(signal?.aborted)throw new DOMException("Abgebrochen","AbortError");};
export async function playAdaptive({canvas,create,totalFrames,signal,onFrame=()=>{},onQuality=()=>{},initialLevel,now=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
 if(!Number.isSafeInteger(totalFrames)||totalFrames<1)throw Error("Keine Vorschauframes.");
 let level=initialLevel??initialPreviewLevel({cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,displayWidth:canvas.clientWidth||360,dpr:globalThis.devicePixelRatio||1});
 if(!Number.isInteger(level)||!PREVIEW_SIZES[level])throw Error("Ungültige Vorschauqualität.");
 const policy=previewPolicy(level),scratch=document.createElement("canvas"),out=canvas.getContext("2d",{alpha:false});if(!out)throw Error("Vorschau nicht verfügbar.");
 let renderer=null,rendered=0,last=-1,changes=0;
 async function open(){
  await renderer?.dispose();renderer=null;active(signal);
  [scratch.width,scratch.height]=PREVIEW_SIZES[level];renderer=await create(scratch);onQuality(scratch.width,scratch.height);
 }
 async function draw(i){
  active(signal);const begin=now();await renderer.draw(i);active(signal);
  out.save();out.setTransform(1,0,0,1,0,0);out.globalAlpha=1;out.globalCompositeOperation="source-over";out.drawImage(scratch,0,0,canvas.width,canvas.height);out.restore();
  rendered++;last=i;onFrame(i,totalFrames);return now()-begin;
 }
 try{
  await open();await draw(0);const start=now();let i=1;
  while(i<totalFrames){
   active(signal);const due=start+i*1000/30,delay=due-now();if(delay>0)await sleep(delay);active(signal);
   i=Math.min(totalFrames-1,Math.max(i,Math.floor((now()-start)*30/1000)));
   const ms=await draw(i),next=policy.sample(ms);
   if(next!==level&&i<totalFrames-1){level=next;changes++;await open();}
   i=Math.max(i+1,Math.floor((now()-start)*30/1000));
  }
  if(last!==totalFrames-1)await draw(totalFrames-1);
  return {rendered,changes,level,last};
 }finally{await renderer?.dispose();scratch.width=scratch.height=1;}
}
