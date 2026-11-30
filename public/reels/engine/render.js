import {normalizeProject,FPS} from "./project.js";
import {compileTimeline,frameAt} from "./timeline.js";
import {loadEdo} from "../../reel-poc/shared/edo.js";
import {drawText,textLayout,SG_COLORS,titleCardState,creativeRect,revealFraction} from "./design.js";
import {photoSettings,adjustPixels,blurPixels,directionalBlurPixels} from "./photo.js";
import {PREVIEW_SIZES} from "./preview.js";
const active=signal=>{if(signal?.aborted)throw new DOMException("Abgebrochen","AbortError");};
const ease=t=>t*t*(3-2*t);
const clamp=n=>Math.max(0,Math.min(1,n));
export function motionPhase(phase,curve="smooth"){const t=clamp(phase);switch(curve){case "linear":return t;case "accelerate":return t*t;case "decelerate":return 1-(1-t)*(1-t);default:return ease(t);}}
let bebas=null;
async function loadBebas(){
 if(!bebas)bebas=(async()=>{const face=new FontFace("SGHNMS Bebas",'url("'+new URL("../../assets/fonts/BebasNeue-Bold.ttf",import.meta.url).href+'")',{weight:"700"});await face.load();document.fonts.add(face);return face;})().catch(e=>{bebas=null;throw e;});
 return bebas;
}
export function assertRenderable(project,{exporting=false,loadDepth=null}={}){
 const p=normalizeProject(project),timeline=compileTimeline(p);
 if(!timeline.totalFrames)throw Error("Bitte mindestens eine Szene hinzufügen.");
 if(exporting&&timeline.totalFrames<FPS)throw Error("Export benötigt mindestens eine Sekunde.");

 for(const s of p.scenes.filter(s=>s.enabled)){
  if(s.motion.type==="parallax"&&typeof loadDepth!=="function")throw Error("Parallax benötigt eine lokal vorbereitete Tiefenkarte. Kein automatischer 2D-Fallback.");
  if(s.motion.type==="parallax"&&s.layout.type!=="cover")throw Error("Parallax benötigt Vollbild-Layout. Bitte Vollbild oder manuell eine 2D-Bewegung wählen.");

 }
 return {project:p,timeline};
}
export function fit(sw,sh,dw,dh,{mode="cover",focusX=.5,focusY=.5,zoom=1}={}){
 if(![sw,sh,dw,dh,zoom].every(n=>Number.isFinite(n)&&n>0))throw Error("Ungültige Bildgröße.");
 const scale=(mode==="contain"?Math.min(dw/sw,dh/sh):Math.max(dw/sw,dh/sh))*zoom,w=sw*scale,h=sh*scale;
 return {x:w>dw?(dw-w)*clamp(focusX):(dw-w)/2,y:h>dh?(dh-h)*clamp(focusY):(dh-h)/2,w,h};
}
export function sceneTransform(scene,phase,global){
 const t=motionPhase(phase,scene.motion.curve),strength=scene.motion.intensity*global;let {focusX,focusY}=scene.layout,zoom=scene.layout.zoom??1;
 if(scene.motion.type==="pan"){
  const p=(t-.5)*strength;
  if(scene.motion.direction==="left-to-right")focusX=clamp(focusX+p);
  if(scene.motion.direction==="right-to-left")focusX=clamp(focusX-p);
  if(scene.motion.direction==="up")focusY=clamp(focusY-p);
  if(scene.motion.direction==="down")focusY=clamp(focusY+p);
 }else if(scene.motion.type==="zoom")zoom*=1+.18*strength*(scene.motion.direction==="in"?t:1-t);
 const angle=scene.motion.type==="rotate"?(t-.5)*Math.PI/30*strength*(scene.motion.direction==="clockwise"?1:-1):0;
 return {focusX,focusY,zoom,angle};
}
export function collageRects(count,width=1080,height=1920){
 if(![2,3,4].includes(count))throw Error("Ungültige Collage.");
 const gap=12,margin=24,w=width-2*margin,h=(height-2*margin-(count-1)*gap)/count;
 return Array.from({length:count},(_,i)=>({x:margin,y:margin+i*(h+gap),w,h}));
}
// Animated split screen: weighted rows with constant outer edges and gaps;
// no panel can overlap another or become invisible.
export function animatedCollageRects(count,scene,phase,global){
 const base=collageRects(count);if(scene.motion.type!=="split")return base;
 const t=motionPhase(phase,scene.motion.curve),strength=scene.motion.intensity*global;
 const shift=(scene.motion.direction==="open"?t:1-t)*strength*.32;
 const weights=base.map((_,i)=>1+shift*(i===0?1:-1/(count-1)));
 const available=base.reduce((sum,r)=>sum+r.h,0);let y=base[0].y;
 return base.map((b,i)=>{const h=available*weights[i]/count,r={...b,y,h};y+=h+12;return r;});
}
export function transitionPhase(scene,next,localFrame){
 // Exact duration preserved: blend/slide the next scene's first rendered frame
 // into the outgoing tail. Short scenes and last scenes remain cuts.
 if(!next||scene.transitionOut.type==="cut"||scene.durationFrames<6)return 0;
 const n=Math.min(12,Math.floor(scene.durationFrames/3)),start=scene.durationFrames-n;
 return localFrame<start?0:ease((localFrame-start+1)/n);
}
export async function createRenderer({project,canvas,loadOriginal,loadDepth=null,signal,exporting=false,playback=false}){
 const initStart=performance.now();
 const {project:p,timeline}=assertRenderable(project,{exporting,loadDepth}),scenes=new Map(p.scenes.map(s=>[s.id,s])),media=new Map(p.media.map(m=>[m.id,m]));
 const full=canvas.width===1080&&canvas.height===1920;
 if(!full&&(exporting||!playback||!PREVIEW_SIZES.some(([w,h])=>w===canvas.width&&h===canvas.height)))throw Error("Renderer benötigt 1080 × 1920; kleinere Puffer nur für Wiedergabe.");
 const scale=canvas.width/1080,proxyLimit=canvas.height;
 const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("Canvas nicht verfügbar.");
 const assertCanvas=()=>{if(ctx.isContextLost?.()||canvas.width!==1080*scale||canvas.height!==1920*scale)throw Error("Canvas-Kontext verloren oder Größe verändert. Vorschau erneut öffnen; bei wiederholtem Fehler Browser neu starten.");};assertCanvas();
 const fonts=new Set([...p.scenes.filter(s=>s.enabled).flatMap(s=>s.textOverlays.map(o=>o.font)),...(p.cover.overlays??[]).map(o=>o.font)]);if(p.branding?.team||p.bookends)fonts.add("Bebas Neue");
 if(fonts.has("Edo"))await loadEdo();if(fonts.has("Bebas Neue"))await loadBebas();
 let logo=null;if(p.branding?.logo){logo=new Image();logo.src=new URL("../../assets/club-logos/overrides/1yrb3n9.png",import.meta.url).href;await logo.decode();}active(signal);
 const layouts=new WeakMap(),layoutFor=o=>{if(!layouts.has(o))layouts.set(o,textLayout(ctx,o));return layouts.get(o);};
 const cardOverlays=new Map();for(const k of ["intro","outro"]){const card=p.bookends?.[k];if(card&&!cardOverlays.has(card.text)){const o={text:card.text,font:"Bebas Neue",size:.095,x:.5,y:.5,fill:"#FFFFFF",stroke:"#20385B",wrap:true};cardOverlays.set(card.text,o);layoutFor(o);}}
 const warnings=new Set();for(const s of p.scenes.filter(s=>s.enabled))for(const id of s.mediaRefs){const m=media.get(id);if(m.width<540||m.height<540)warnings.add("Szene "+s.id+": geringe Quellauflösung");}for(const s of p.scenes.filter(s=>s.enabled))for(const o of s.textOverlays)for(const w of layoutFor(o).warnings)warnings.add("Szene "+s.id+": "+w);for(const o of p.cover.overlays??[])for(const w of layoutFor(o).warnings)warnings.add("Cover: "+w);
 function brand(){if(!p.branding)return;ctx.save();ctx.fillStyle=SG_COLORS.navy;ctx.fillRect(72,260,828,116);ctx.fillStyle=SG_COLORS.red;ctx.fillRect(72,260,8,116);let x=96;if(logo){const z=Math.min(84/logo.naturalWidth,84/logo.naturalHeight);ctx.drawImage(logo,x,276,logo.naturalWidth*z,logo.naturalHeight*z);x+=104;}if(p.branding.team){ctx.fillStyle="#fff";ctx.font='700 58px "SGHNMS Bebas"';ctx.textAlign="left";ctx.textBaseline="middle";ctx.fillText(p.branding.team,x,318,880-x);}ctx.restore();}
 let creativeCanvas=null,creativeContext=null,resident=null,disposed=false,drawnFrames=0,videoFrames=0,transitionImage=null,transitionBlur=null,transitionId=null,transitionFrames=0,parallaxFrames=0;
 const timings={setupMs:performance.now()-initStart,sceneOpenMs:0,sceneOpens:0,videoSampleMs:0,parallaxSubmitCompositeMs:0,paint2dMs:0,textMs:0,transitionMs:0,brandMs:0};
 const nextById=new Map(timeline.entries.slice(0,-1).map((e,i)=>[e.sceneId,scenes.get(timeline.entries[i+1].sceneId)]));
 function clearTransition(){if(transitionImage){transitionImage.width=1;transitionImage.height=1;}transitionImage=null;if(transitionBlur){transitionBlur.width=1;transitionBlur.height=1;}transitionBlur=null;transitionId=null;}
 async function incomingFrame(next){
  if(transitionImage&&transitionId===next.id)return transitionImage;
  clearTransition();const c=document.createElement("canvas");c.width=canvas.width;c.height=canvas.height;
  const {branding:ignoredBrand,bookends:ignoredCards,...rest}=p;const one={...rest,timingMode:"flexible",fixedFrames:null,scenes:[{...next,transitionOut:{type:"cut"}}],cover:{type:"frame",frame:0}};
  let other;try{other=await createRenderer({project:one,canvas:c,loadOriginal,loadDepth,signal,exporting:false,playback});await other.draw(0);active(signal);transitionImage=c;transitionId=next.id;return c;}catch(e){c.width=1;c.height=1;throw e;}finally{await other?.dispose();}
 }
 async function closeResident(){
  if(!resident)return;const r=resident;resident=null;
  try{await r.iterator?.return?.();}finally{r.input?.dispose();try{r.parallax?.dispose();}finally{if(r.depthCanvas){r.depthCanvas.width=1;r.depthCanvas.height=1;}if(r.glCanvas){r.glCanvas.width=1;r.glCanvas.height=1;}if(r.background){r.background.width=1;r.background.height=1;}for(const image of [...(r.images||[]),...(r.blurImages||[])]){image.width=1;image.height=1;}}}
 }
 async function imageProxy(blob,meta){
  const u=URL.createObjectURL(blob),im=new Image();
  try{im.src=u;await im.decode();active(signal);if(im.naturalWidth!==meta.width||im.naturalHeight!==meta.height)throw Error("Bildmetadaten stimmen nicht mehr überein.");
   const scale=Math.min(1,proxyLimit/Math.max(meta.width,meta.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(meta.width*scale));c.height=Math.max(1,Math.round(meta.height*scale));const x=c.getContext("2d",{alpha:false}),settings=photoSettings(p,meta.id);x.drawImage(im,0,0,c.width,c.height);if(Object.values(settings).some(Boolean)){const pixels=x.getImageData(0,0,c.width,c.height);adjustPixels(pixels.data,c.width,c.height,settings);x.putImageData(pixels,0,0);}return c;
  }finally{im.removeAttribute("src");URL.revokeObjectURL(u);}
 }
 function blurProxy(im,radius){
  const c=document.createElement("canvas");c.width=im.width;c.height=im.height;
  const x=c.getContext("2d",{alpha:false}),source=im.getContext("2d").getImageData(0,0,im.width,im.height);
  const out=x.createImageData(im.width,im.height);out.data.set(directionalBlurPixels(source.data,im.width,im.height,radius));x.putImageData(out,0,0);return c;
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
    const scale=Math.min(1,proxyLimit/Math.max(w,h));r.sink=new mb.CanvasSink(track,{width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),fit:"contain",poolSize:1});r.first=first;
   }
   if(s.layout.motionBlur&&s.motion.type!=="none"&&s.motion.intensity*p.globalMotionIntensity>0){const im=r.images[0],box=creativeRect(s.layout.composition),f=fit(im.width,im.height,box.w,box.h,{mode:s.layout.type,zoom:s.layout.zoom??1}),radius=Math.max(1,Math.min(64,Math.round(12*s.motion.intensity*p.globalMotionIntensity*im.width/f.w)));r.blurImages=[];for(const amount of [Math.max(1,Math.round(radius/2)),radius])r.blurImages.push(blurProxy(im,amount));}
   if(s.layout.background==="blur"){const c=document.createElement("canvas");c.width=64;c.height=114;const x=c.getContext("2d",{alpha:false}),im=r.images[0],f=fit(im.width,im.height,c.width,c.height);x.drawImage(im,f.x,f.y,f.w,f.h);const pixels=x.getImageData(0,0,c.width,c.height);blurPixels(pixels.data,c.width,c.height);x.putImageData(pixels,0,0);r.background=c;}
   if(s.motion.type==="parallax"){
    const m=media.get(s.mediaRefs[0]),artifact=await loadDepth(m.id);active(signal);
    const {depthCanvas}=await import("./depth-artifact.js"),{createMotionRenderer}=await import("../../reel-poc/depth/motion-renderer.js");
    r.depthCanvas=await depthCanvas(artifact,m);active(signal);
    r.glCanvas=document.createElement("canvas");r.glCanvas.width=canvas.width;r.glCanvas.height=canvas.height;
    r.parallax=createMotionRenderer(r.glCanvas,r.images[0],r.depthCanvas,{releaseContext:true});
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
 function paint(im,r,options,target=ctx){
  const angle=options.angle||0;
  // Cover rotation needs extra overscan so corner pixels stay filled, including
  // a narrow portrait canvas. Contain deliberately retains background.
  const overscan=angle&&options.mode==="cover"?Math.max(Math.abs(Math.cos(angle))+r.h/r.w*Math.abs(Math.sin(angle)),Math.abs(Math.cos(angle))+r.w/r.h*Math.abs(Math.sin(angle))):1;
  const f=fit(im.width,im.height,r.w,r.h,{...options,zoom:(options.zoom??1)*overscan});
  if(angle&&options.mode==="cover"){
   const bw=Math.abs(Math.cos(angle))*r.w+Math.abs(Math.sin(angle))*r.h,bh=Math.abs(Math.sin(angle))*r.w+Math.abs(Math.cos(angle))*r.h;
   const left=(r.w-bw)/2,top=(r.h-bh)/2;f.x=Math.max(left+bw-f.w,Math.min(left,f.x));f.y=Math.max(top+bh-f.h,Math.min(top,f.y));
  }
  target.save();target.beginPath();
  if(options.mask==="ellipse")target.ellipse(r.x+r.w/2,r.y+r.h/2,r.w/2,r.h/2,0,0,Math.PI*2);
  else if(options.mask==="rounded"){const q=Math.min(60,r.w/6,r.h/6);target.moveTo(r.x+q,r.y);target.arcTo(r.x+r.w,r.y,r.x+r.w,r.y+r.h,q);target.arcTo(r.x+r.w,r.y+r.h,r.x,r.y+r.h,q);target.arcTo(r.x,r.y+r.h,r.x,r.y,q);target.arcTo(r.x,r.y,r.x+r.w,r.y,q);target.closePath();}
  else if(options.mask==="reveal")target.rect(r.x,r.y,r.w*revealFraction(options.phase),r.h);
  else target.rect(r.x,r.y,r.w,r.h);target.clip();
  if(angle){target.translate(r.x+r.w/2,r.y+r.h/2);target.rotate(angle);target.translate(-r.x-r.w/2,-r.y-r.h/2);}
  target.drawImage(im,r.x+f.x,r.y+f.y,f.w,f.h);
  target.restore();
 }
 return {timeline,async draw(frame){
  if(disposed)throw Error("Renderer geschlossen.");active(signal);assertCanvas();const at=frameAt(timeline,frame),s=scenes.get(at.sceneId);
  let tick=performance.now();if(resident?.id!==s.id){clearTransition();await openScene(s,at.localFrame);timings.sceneOpenMs+=performance.now()-tick;timings.sceneOpens++;}
  tick=performance.now();const r=resident,video=r.sink?await sampleVideo(r,s,at.localFrame):null;active(signal);if(r.sink)timings.videoSampleMs+=performance.now()-tick;tick=performance.now();
  ctx.setTransform(scale,0,0,scale,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);
  if(r.background){ctx.drawImage(r.background,0,0,1080,1920);ctx.fillStyle="rgba(0,0,0,.25)";ctx.fillRect(0,0,1080,1920);}
  const transform=sceneTransform(s,at.phase,p.globalMotionIntensity);
  timings.paint2dMs+=performance.now()-tick;tick=performance.now();
  if(r.parallax){r.parallax.draw(motionPhase(at.phase,s.motion.curve),s.motion.direction,s.motion.intensity*p.globalMotionIntensity*100,true,{focusX:s.layout.focusX,focusY:s.layout.focusY});ctx.drawImage(r.glCanvas,0,0,1080,1920);parallaxFrames++;}
  else if(s.layout.type==="collage")animatedCollageRects(r.images.length,s,at.phase,p.globalMotionIntensity).forEach((box,i)=>paint(r.images[i],box,{mode:"cover",...transform}));
  else if(s.layout.composition||s.layout.mask||s.layout.motionBlur){
   // Masked creative compositions are rasterized on their own opaque 2D
   // surface. Never clip the output canvas for these effects. The CPU-backed
   // hint avoids accelerated clip/readback anomalies seen in CI Chrome.
   if(!creativeCanvas){creativeCanvas=document.createElement("canvas");creativeCanvas.width=canvas.width;creativeCanvas.height=canvas.height;creativeContext=creativeCanvas.getContext("2d",{alpha:false,willReadFrequently:true});if(!creativeContext)throw Error("Kreativ-Canvas nicht verfügbar.");}
   const x=creativeContext;if(x.isContextLost?.())throw Error("Kreativ-Canvas-Kontext verloren.");
   x.setTransform(scale,0,0,scale,0,0);x.globalAlpha=1;x.globalCompositeOperation="source-over";x.fillStyle=SG_COLORS.navy;x.fillRect(0,0,1080,1920);
   if(r.background){x.drawImage(r.background,0,0,1080,1920);x.fillStyle="rgba(0,0,0,.25)";x.fillRect(0,0,1080,1920);}
   const box=creativeRect(s.layout.composition);
   if(s.layout.composition==="editorial"){x.fillStyle="#f1eee8";x.fillRect(0,0,1080,1920);x.fillStyle=SG_COLORS.navy;x.fillRect(72,200,936,12);x.fillRect(72,1510,936,8);x.fillStyle=SG_COLORS.red;x.fillRect(72,1550,96,12);}
   if(s.layout.composition==="product"){x.fillStyle="#edf1f5";x.fillRect(0,0,1080,1920);x.fillStyle="#ffffff";x.fillRect(72,324,936,1152);x.fillStyle=SG_COLORS.red;x.fillRect(108,1500,864,12);}
   const amount=r.blurImages?Math.sin(Math.PI*at.phase):0,im=amount>=.75?r.blurImages[1]:amount>=.25?r.blurImages[0]:r.images[0];
   paint(im,box,{mode:s.layout.type,...transform,mask:s.layout.mask,phase:at.phase},x);
   if(x.isContextLost?.())throw Error("Kreativ-Canvas-Kontext verloren.");
   // A Canvas-to-Canvas draw can retain a deferred dependency on the
   // source surface. Preview disposes it immediately after draw(); CI
   // observed a correct center but missing background on repeated reads.
   // Commit a detached raster, in device pixels, before releasing/reusing
   // any of the creative surfaces. putImageData ignores the logical transform.
   const raster=x.getImageData(0,0,canvas.width,canvas.height);
   ctx.putImageData(raster,0,0);
  }else paint(video||r.images[0],{x:0,y:0,w:1080,h:1920},{mode:s.layout.type,...transform});
  timings[r.parallax?"parallaxSubmitCompositeMs":"paint2dMs"]+=performance.now()-tick;tick=performance.now();
  for(const o of s.textOverlays)drawText(ctx,o,at.localFrame,s.durationFrames,{layout:layoutFor(o)});
  timings.textMs+=performance.now()-tick;tick=performance.now();
  const next=nextById.get(s.id),phase=transitionPhase(s,next,at.localFrame);
  if(phase>0){
   const image=await incomingFrame(next);active(signal);ctx.save();
   switch(s.transitionOut.type){
    case "crossfade":ctx.globalAlpha=phase;ctx.drawImage(image,0,0,1080,1920);break;
    case "slide":ctx.drawImage(image,1080*(1-phase),0,1080,1920);break;
    case "zoom":{const z=1+.14*(1-phase);ctx.globalAlpha=phase;ctx.drawImage(image,(1080-1080*z)/2,(1920-1920*z)/2,1080*z,1920*z);break;}
    case "motion-blur":{const shift=1080*(1-phase),moving=phase<.98;if(moving&&!transitionBlur)transitionBlur=blurProxy(image,Math.max(1,Math.round(24*scale)));ctx.globalAlpha=phase;ctx.drawImage(moving?transitionBlur:image,shift,0,1080,1920);break;}
    case "wipe":{const edge=1080*phase;ctx.beginPath();ctx.rect(0,0,edge,1920);ctx.clip();ctx.drawImage(image,0,0,1080,1920);if(phase<1){ctx.fillStyle="#cf3d48";ctx.fillRect(Math.max(0,edge-12),0,Math.min(edge,12),1920);}break;}
   }
   ctx.restore();transitionFrames++;
  }else if(transitionImage)clearTransition();
  timings.transitionMs+=performance.now()-tick;tick=performance.now();brand();const card=titleCardState(p.bookends,frame,timeline.totalFrames);if(card){ctx.save();ctx.globalAlpha=card.alpha;ctx.fillStyle=SG_COLORS.navy;ctx.fillRect(0,0,1080,1920);ctx.fillStyle=SG_COLORS.red;ctx.fillRect(108,700,864,12);const o=cardOverlays.get(card.text);drawText(ctx,o,0,1,{staticFrame:true,layout:layoutFor(o)});ctx.restore();}timings.brandMs+=performance.now()-tick;
  if(phase>0&&s.transitionOut.type==="motion-blur"){const commitStart=performance.now();ctx.putImageData(ctx.getImageData(0,0,canvas.width,canvas.height),0,0);timings.transitionMs+=performance.now()-commitStart;}
  assertCanvas();drawnFrames++;return at;
 },drawCoverDesign(){assertCanvas();if(p.cover.type==="designed")for(const o of p.cover.overlays)drawText(ctx,o,0,1,{staticFrame:true,layout:layoutFor(o)});assertCanvas();},warnings:()=>[...warnings],metrics:()=>({drawnFrames,videoFrames,transitionFrames,parallaxFrames,rendererTiming:Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,k==="sceneOpens"?v:Math.round(v)]))}),async dispose(){disposed=true;clearTransition();logo?.removeAttribute("src");try{await closeResident();}finally{if(creativeCanvas){creativeCanvas.width=1;creativeCanvas.height=1;creativeCanvas=null;creativeContext=null;}}}};
}
