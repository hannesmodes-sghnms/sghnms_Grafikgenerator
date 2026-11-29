import {normalizeProject,FPS} from "./project.js";
import {compileTimeline,frameAt} from "./timeline.js";
import {loadEdo,drawEdo} from "../../reel-poc/shared/edo.js";
const active=signal=>{if(signal?.aborted)throw new DOMException("Abgebrochen","AbortError");};
const ease=t=>t*t*(3-2*t);
const clamp=n=>Math.max(0,Math.min(1,n));
let bebas=null;
async function loadBebas(){
 if(!bebas)bebas=(async()=>{const face=new FontFace("SGHNMS Bebas",'url("'+new URL("../../assets/fonts/BebasNeue-Bold.ttf",import.meta.url).href+'")',{weight:"700"});await face.load();document.fonts.add(face);return face;})().catch(e=>{bebas=null;throw e;});
 return bebas;
}
export function assertRenderable(project,{exporting=false}={}){
 const p=normalizeProject(project),timeline=compileTimeline(p);
 if(!timeline.totalFrames)throw Error("Bitte mindestens eine Szene hinzufügen.");
 if(exporting&&timeline.totalFrames<FPS)throw Error("Export benötigt mindestens eine Sekunde.");
 if(exporting&&p.output.quality!=="standard")throw Error("Nur das Standard-Qualitätsprofil ist in der Foundation verfügbar.");
 for(const s of p.scenes.filter(s=>s.enabled)){
  if(s.motion.type==="parallax")throw Error("Parallax wird erst mit dem Cinematic-Template angebunden.");
  if(exporting&&s.originalAudioEnabled)throw Error("Originalton ist in dieser Foundation noch nicht verfügbar; bitte nicht stillschweigend stumm exportieren.");
 }
 return {project:p,timeline};
}
export function fit(sw,sh,dw,dh,{mode="cover",focusX=.5,focusY=.5,zoom=1}={}){
 if(![sw,sh,dw,dh,zoom].every(n=>Number.isFinite(n)&&n>0))throw Error("Ungültige Bildgröße.");
 const scale=(mode==="contain"?Math.min(dw/sw,dh/sh):Math.max(dw/sw,dh/sh))*zoom,w=sw*scale,h=sh*scale;
 return {x:w>dw?(dw-w)*clamp(focusX):(dw-w)/2,y:h>dh?(dh-h)*clamp(focusY):(dh-h)/2,w,h};
}
export function sceneTransform(scene,phase,global){
 const t=ease(clamp(phase)),strength=scene.motion.intensity*global;let {focusX,focusY}=scene.layout,zoom=1;
 if(scene.motion.type==="pan"){
  const p=(t-.5)*strength;
  if(scene.motion.direction==="left-to-right")focusX=clamp(focusX+p);
  if(scene.motion.direction==="right-to-left")focusX=clamp(focusX-p);
  if(scene.motion.direction==="up")focusY=clamp(focusY-p);
  if(scene.motion.direction==="down")focusY=clamp(focusY+p);
 }else if(scene.motion.type==="zoom")zoom=1+.18*strength*(scene.motion.direction==="in"?t:1-t);
 return {focusX,focusY,zoom};
}
export function collageRects(count,width=1080,height=1920){
 if(![2,3,4].includes(count))throw Error("Ungültige Collage.");
 const gap=12,margin=24,w=width-2*margin,h=(height-2*margin-(count-1)*gap)/count;
 return Array.from({length:count},(_,i)=>({x:margin,y:margin+i*(h+gap),w,h}));
}
export async function createRenderer({project,canvas,loadOriginal,signal,exporting=false}){
 const {project:p,timeline}=assertRenderable(project,{exporting}),scenes=new Map(p.scenes.map(s=>[s.id,s])),media=new Map(p.media.map(m=>[m.id,m]));
 if(canvas.width!==1080||canvas.height!==1920)throw Error("Renderer benötigt 1080 × 1920.");
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("Canvas nicht verfügbar.");
 const fonts=new Set(p.scenes.filter(s=>s.enabled).flatMap(s=>s.textOverlays.map(o=>o.font)));
 if(fonts.has("Edo"))await loadEdo();if(fonts.has("Bebas Neue"))await loadBebas();active(signal);
 let resident=null,disposed=false,drawnFrames=0,videoFrames=0;
 async function closeResident(){
  if(!resident)return;const r=resident;resident=null;
  try{await r.iterator?.return?.();}finally{r.input?.dispose();for(const image of r.images||[]){image.width=1;image.height=1;}}
 }
 async function imageProxy(blob,meta){
  const u=URL.createObjectURL(blob),im=new Image();
  try{im.src=u;await im.decode();active(signal);if(im.naturalWidth!==meta.width||im.naturalHeight!==meta.height)throw Error("Bildmetadaten stimmen nicht mehr überein.");
   const scale=Math.min(1,1920/Math.max(meta.width,meta.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(meta.width*scale));c.height=Math.max(1,Math.round(meta.height*scale));c.getContext("2d",{alpha:false}).drawImage(im,0,0,c.width,c.height);return c;
  }finally{im.removeAttribute("src");URL.revokeObjectURL(u);}
 }
 async function openScene(s,localFrame){
  await closeResident();active(signal);const r={id:s.id,images:[],input:null,iterator:null,nextLocal:localFrame};resident=r;
  try{
   for(const id of s.mediaRefs){
    const m=media.get(id),blob=await loadOriginal(id);active(signal);
    if(m.kind==="image"){r.images.push(await imageProxy(blob,m));continue;}
    const mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs");r.input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(blob)});
    const track=await r.input.getPrimaryVideoTrack();if(!track||!await track.canDecode())throw Error("Video kann nicht dekodiert werden.");
    const first=await track.getFirstTimestamp(),end=await track.computeDuration(),w=await track.getDisplayWidth(),h=await track.getDisplayHeight();
    if(w!==m.width||h!==m.height||Math.floor((end-first)*FPS+1e-6)!==m.sourceFrames)throw Error("Videometadaten stimmen nicht mehr überein.");
    const scale=Math.min(1,1920/Math.max(w,h));r.sink=new mb.CanvasSink(track,{width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),fit:"contain",poolSize:1});r.first=first;
   }
   active(signal);
  }catch(e){await closeResident();throw e;}
 }
 async function sampleVideo(r,s,localFrame){
  const timestamp=r.first+(s.trim.startFrame+localFrame)/FPS;
  if(r.iterator&&r.nextLocal!==localFrame){await r.iterator.return?.();r.iterator=null;}
  if(!r.iterator){
   const times=Array.from({length:s.durationFrames-localFrame},(_,j)=>r.first+(s.trim.startFrame+localFrame+j)/FPS);
   r.iterator=r.sink.canvasesAtTimestamps(times)[Symbol.asyncIterator]();
  }
  const n=await r.iterator.next(),v=n.value;if(n.done||!v||!Number.isFinite(v.timestamp)||v.timestamp>timestamp+.002)throw Error("Fehlender oder ungültiger Video-Frame.");
  r.nextLocal=localFrame+1;videoFrames++;return v.canvas;
 }
 function paint(im,r,options){
  const f=fit(im.width,im.height,r.w,r.h,options);ctx.save();ctx.beginPath();ctx.rect(r.x,r.y,r.w,r.h);ctx.clip();ctx.drawImage(im,r.x+f.x,r.y+f.y,f.w,f.h);ctx.restore();
 }
 return {timeline,async draw(frame){
  if(disposed)throw Error("Renderer geschlossen.");active(signal);const at=frameAt(timeline,frame),s=scenes.get(at.sceneId);
  if(resident?.id!==s.id)await openScene(s,at.localFrame);
  const r=resident,video=r.sink?await sampleVideo(r,s,at.localFrame):null;active(signal);
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);
  const transform=sceneTransform(s,at.phase,p.globalMotionIntensity);
  if(s.layout.type==="collage")collageRects(r.images.length).forEach((box,i)=>paint(r.images[i],box,{mode:"cover",...transform}));
  else paint(video||r.images[0],{x:0,y:0,w:1080,h:1920},{mode:s.layout.type,...transform});
  for(const o of s.textOverlays){
   const size=o.size*1080,x=o.x*1080,y=o.y*1920,maxWidth=Math.max(1,2*Math.min(x,1080-x));
   if(o.font==="Edo")drawEdo(ctx,o.text,x,y,size,maxWidth);
   else{ctx.save();ctx.font='700 '+size+'px "SGHNMS Bebas"';ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineWidth=Math.max(2,size*.065);ctx.lineJoin="round";ctx.fillStyle=o.fill;ctx.strokeStyle=o.stroke;ctx.strokeText(o.text,x,y,maxWidth);ctx.fillText(o.text,x,y,maxWidth);ctx.restore();}
  }
  drawnFrames++;return at;
 },metrics:()=>({drawnFrames,videoFrames}),async dispose(){disposed=true;await closeResident();}};
}
