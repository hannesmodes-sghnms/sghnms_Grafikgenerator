import {normalizeProject,FPS} from "./project.js";
import {compileTimeline,frameAt} from "./timeline.js";
import {loadEdo} from "../../reel-poc/shared/edo.js";
import {drawText,textLayout,SG_COLORS,titleCardState,creativeRect,revealFraction} from "./design.js";
import {photoSettings,adjustPixels,blurPixels,directionalBlurPixels,creativeBackground,compositeCreative} from "./photo.js";
import {prepareDataView} from "./data-motion.js";
import {drawDataScene} from "./data-render.js";
import {loadClubLogoIndex,clubLogoUrl,opponentIdentity} from "./club-logos.js";
import {PREVIEW_SIZES} from "./preview.js";
import {foregroundMatte,foregroundMaskSelected,sceneNeedsDepth,validateDepth} from "./depth-artifact.js";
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
  if(sceneNeedsDepth(s)&&typeof loadDepth!=="function")throw Error("Parallax oder Vordergrundmaske benötigt eine lokal vorbereitete Tiefenkarte. Kein automatischer 2D-Fallback.");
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
 const fonts=new Set([...p.scenes.filter(s=>s.enabled).flatMap(s=>s.textOverlays.map(o=>o.font)),...(p.cover.overlays??[]).map(o=>o.font)]);if(p.branding||p.bookends||p.scenes.some(s=>s.enabled&&s.dataView))fonts.add("Bebas Neue");if(p.scenes.some(s=>s.enabled&&s.dataView))fonts.add("Edo");
 if(fonts.has("Edo"))await loadEdo();if(fonts.has("Bebas Neue"))await loadBebas();
 const decodeLogo=async(src,{cropAlpha=false,removeOpaqueWhiteEdge=false,keyWhiteBackdrop=false}={})=>{
  if(!src)return null;let image=new Image();image.src=src;await image.decode();
  if((cropAlpha||removeOpaqueWhiteEdge)&&image.naturalWidth&&image.naturalHeight){
   const temp=document.createElement("canvas");temp.width=image.naturalWidth;temp.height=image.naturalHeight;const x=temp.getContext("2d",{willReadFrequently:true});x.drawImage(image,0,0);
   let pixels=x.getImageData(0,0,temp.width,temp.height),data=pixels.data;
   if(removeOpaqueWhiteEdge){
    const count=temp.width*temp.height;let translucent=0,nearWhite=0;
    for(let p=0;p<count;p++){const i=p*4,a=data[i+3];if(a<245)translucent++;if(a>220&&data[i]>=238&&data[i+1]>=238&&data[i+2]>=238)nearWhite++;}
    const opaqueWhiteBackdrop=keyWhiteBackdrop||(translucent/count<.04&&nearWhite/count>.22);
    if(opaqueWhiteBackdrop){
     for(let p=0;p<count;p++){const i=p*4,r=data[i],g=data[i+1],b=data[i+2],a=data[i+3],lo=Math.min(r,g,b);if(a>8&&lo>=238)data[i+3]=0;else if(a>8&&lo>218)data[i+3]=Math.round(a*(238-lo)/20);}
    }else{
     const w=temp.width,h=temp.height,seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
     const background=i=>{const a=data[i*4+3];return a<40||(a>8&&data[i*4]>=238&&data[i*4+1]>=238&&data[i*4+2]>=238);};
     let head=0,tail=0;const push=p=>{if(p<0||p>=seen.length||seen[p]||!background(p))return;seen[p]=1;queue[tail++]=p;};
     for(let q=0;q<w;q++){push(q);push((h-1)*w+q);}for(let y=1;y<h-1;y++){push(y*w);push(y*w+w-1);}
     while(head<tail){const p=queue[head++],px=p%w,py=Math.floor(p/w);if(px)push(p-1);if(px<w-1)push(p+1);if(py)push(p-w);if(py<h-1)push(p+w);}
     for(let p=0;p<seen.length;p++)if(seen[p])data[p*4+3]=0;
    }
    x.putImageData(pixels,0,0);const cleaned=new Image();cleaned.src=temp.toDataURL("image/png");await cleaned.decode();image=cleaned;pixels=x.getImageData(0,0,temp.width,temp.height);data=pixels.data;
   }
   if(cropAlpha){let minX=temp.width,minY=temp.height,maxX=-1,maxY=-1;for(let y=0;y<temp.height;y++)for(let q=0;q<temp.width;q++)if(data[(y*temp.width+q)*4+3]>8){if(q<minX)minX=q;if(q>maxX)maxX=q;if(y<minY)minY=y;if(y>maxY)maxY=y;}if(maxX>=minX&&maxY>=minY)image.__contentBox={x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1};}
   temp.width=1;temp.height=1;
  }
  return image;
 };
 const logo=await decodeLogo(p.branding?.logo?new URL("../../assets/club-logos/overrides/1yrb3n9.png",import.meta.url).href:null),opponentLogo=await decodeLogo(p.branding?.opponentLogo),sponsorLogo=await decodeLogo(p.branding?.sponsorLogo);
 const hasData=p.scenes.some(s=>s.enabled&&s.dataView),clubLogoIndex=hasData?await loadClubLogoIndex().catch(()=>null):null,dataSgLogo=hasData?await decodeLogo(new URL("../../assets/club-logos/overrides/1yrb3n9.png",import.meta.url).href,{}):null,dataLogoImages=new Map();
 const dataOpponentLogo=async model=>{const identity=opponentIdentity(model),src=identity?clubLogoUrl(clubLogoIndex,identity):null;if(!src)return null;/* Supplied club assets are production-ready; preserve opaque white, alpha and original canvas. */if(!dataLogoImages.has(src))dataLogoImages.set(src,decodeLogo(src).catch(()=>null));return dataLogoImages.get(src);};
 const needsBrandBackground=p.scenes.some(s=>s.enabled&&(s.layout.background??"sg")==="sg")||!!p.bookends?.intro||!!p.bookends?.outro,dataBackgrounds=needsBrandBackground?await Promise.all([
  decodeLogo(new URL("../../assets/canva/slide-bg.png",import.meta.url).href),
  decodeLogo(new URL("../../assets/sghnms_images/sghnms_bg.png",import.meta.url).href)
 ]):[];active(signal);
 const drawBrandBackground=()=>{ctx.fillStyle="#001f44";ctx.fillRect(0,0,1080,1920);for(const image of dataBackgrounds){if(!image?.naturalWidth)continue;const z=Math.max(1080/image.naturalWidth,1920/image.naturalHeight),w=image.naturalWidth*z,h=image.naturalHeight*z;ctx.drawImage(image,(1080-w)/2,(1920-h)/2,w,h);}ctx.fillStyle="rgba(0,20,50,.12)";ctx.fillRect(0,0,1080,1920);};
 const layouts=new WeakMap(),layoutFor=o=>{if(!layouts.has(o))layouts.set(o,textLayout(ctx,o));return layouts.get(o);};
 const cardOverlays=new Map();for(const k of ["intro","outro"]){const card=p.bookends?.[k];if(card&&!cardOverlays.has(card.text)){const o={text:card.text,font:"Bebas Neue",size:.095,x:.5,y:.5,fill:"#FFFFFF",stroke:"#20385B",wrap:true};cardOverlays.set(card.text,o);layoutFor(o);}}
 const warnings=new Set();for(const s of p.scenes.filter(s=>s.enabled))for(const id of s.mediaRefs){const m=media.get(id);if(m.width<540||m.height<540)warnings.add("Szene "+s.id+": geringe Quellauflösung");}for(const s of p.scenes.filter(s=>s.enabled))for(const o of s.textOverlays)for(const w of layoutFor(o).warnings)warnings.add("Szene "+s.id+": "+w);for(const o of p.cover.overlays??[])for(const w of layoutFor(o).warnings)warnings.add("Cover: "+w);

 function brand(){
  const b=p.branding;if(!b)return;const extra=[b.claim,b.opponent&&"GEGNER: "+b.opponent,b.sponsor&&"PARTNER: "+b.sponsor].filter(Boolean),height=116+extra.length*40,z=b.scale??1;
  const left=Math.max(0,Math.min(1080-828*z,(b.x??72/1080)*1080)),top=Math.max(0,Math.min(1920-height*z,(b.y??260/1920)*1920));
  ctx.save();ctx.translate(left,top);ctx.scale(z,z);ctx.fillStyle=b.background??SG_COLORS.navy;ctx.fillRect(0,0,828,height);ctx.fillStyle=b.accent??SG_COLORS.red;ctx.fillRect(0,0,8,height);let x=24;
  if(logo){const size=Math.min(84/logo.naturalWidth,84/logo.naturalHeight);ctx.drawImage(logo,x,16,logo.naturalWidth*size,logo.naturalHeight*size);x+=104;}
  ctx.fillStyle="#fff";ctx.textAlign="left";ctx.textBaseline="middle";
  const logos=[opponentLogo,sponsorLogo].filter(Boolean);let right=808;
  for(const image of [...logos].reverse()){const z=Math.min(80/image.naturalWidth,80/image.naturalHeight);right-=100;ctx.fillStyle="#fff";ctx.fillRect(right+8,12,88,88);ctx.drawImage(image,right+12+(80-image.naturalWidth*z)/2,16+(80-image.naturalHeight*z)/2,image.naturalWidth*z,image.naturalHeight*z);}
  ctx.fillStyle="#fff";if(b.team){ctx.font='700 58px "SGHNMS Bebas"';ctx.fillText(b.team,x,58,Math.max(1,right-x));}
  ctx.font='700 34px "SGHNMS Bebas"';extra.forEach((value,i)=>ctx.fillText(value,24,116+i*40+16,784));
  ctx.restore();
 }
 let creativeRaster=null,resident=null,disposed=false,drawnFrames=0,videoFrames=0,transitionImage=null,transitionBlur=null,transitionId=null,transitionFrames=0,parallaxFrames=0;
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
  try{await r.iterator?.return?.();}finally{r.input?.dispose();try{r.parallax?.dispose();}finally{if(r.depthCanvas){r.depthCanvas.width=1;r.depthCanvas.height=1;}if(r.glCanvas){r.glCanvas.width=1;r.glCanvas.height=1;}if(r.background){r.background.width=1;r.background.height=1;}for(const image of r.images||[]){image.width=1;image.height=1;}}}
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
   if(s.dataView){r.dataModel=prepareDataView(p.dataSnapshot,s.dataView);r.dataLogos={sg:dataSgLogo,opponent:await dataOpponentLogo(r.dataModel)};return;}
   for(const id of s.mediaRefs){
    const m=media.get(id),blob=await loadOriginal(id);active(signal);
    if(m.kind==="image"){r.images.push(await imageProxy(blob,m));continue;}
    const mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs");r.input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(blob)});
    const track=await r.input.getPrimaryVideoTrack();if(!track||!await track.canDecode())throw Error("Video kann nicht dekodiert werden.");
    const first=await track.getFirstTimestamp(),end=await track.computeDuration(),w=await track.getDisplayWidth(),h=await track.getDisplayHeight();
    if(w!==m.width||h!==m.height||Math.floor((end-first)*FPS+1e-6)!==m.sourceFrames)throw Error("Videometadaten stimmen nicht mehr überein.");
    const scale=Math.min(1,proxyLimit/Math.max(w,h));r.sink=new mb.CanvasSink(track,{width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),fit:"contain",poolSize:1});r.first=first;
   }
   if(s.layout.background==="blur"){const c=document.createElement("canvas");c.width=64;c.height=114;const x=c.getContext("2d",{alpha:false}),im=r.images[0],f=fit(im.width,im.height,c.width,c.height);x.drawImage(im,f.x,f.y,f.w,f.h);const pixels=x.getImageData(0,0,c.width,c.height);blurPixels(pixels.data,c.width,c.height);x.putImageData(pixels,0,0);r.background=c;}
   if(s.layout.composition||s.layout.mask||s.layout.motionBlur){
    const im=r.images[0],source=im.getContext("2d").getImageData(0,0,im.width,im.height);r.creativeSource=source;
    if(foregroundMaskSelected(s)){const m=media.get(s.mediaRefs[0]),artifact=await validateDepth(await loadDepth(m.id),m);active(signal);r.matte=foregroundMatte(new Uint8Array(await artifact.blob.arrayBuffer()),artifact.width,artifact.height);warnings.add("Automatische Vordergrundmaske: relative Tiefe, keine semantische Segmentierung. Motiv prüfen.");}
    r.creativeBackground=creativeBackground(canvas.width,canvas.height,s.layout.composition,r.background?r.background.getContext("2d").getImageData(0,0,r.background.width,r.background.height):null);
    if(s.layout.motionBlur&&s.motion.type!=="none"&&s.motion.intensity*p.globalMotionIntensity>0){
     const box=creativeRect(s.layout.composition),f=fit(im.width,im.height,box.w,box.h,{mode:s.layout.type,zoom:s.layout.zoom??1}),radius=Math.max(1,Math.min(64,Math.round(12*s.motion.intensity*p.globalMotionIntensity*im.width/f.w)));
     r.blurSources=[Math.max(1,Math.round(radius/2)),radius].map(amount=>({width:im.width,height:im.height,data:directionalBlurPixels(source.data,im.width,im.height,amount)}));
    }
   }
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
 function paintGeometry(im,r,options){
  const angle=options.angle||0;
  // Cover rotation needs extra overscan so corner pixels stay filled, including
  // a narrow portrait canvas. Contain deliberately retains background.
  const overscan=angle&&options.mode==="cover"?Math.max(Math.abs(Math.cos(angle))+r.h/r.w*Math.abs(Math.sin(angle)),Math.abs(Math.cos(angle))+r.w/r.h*Math.abs(Math.sin(angle))):1;
  const f=fit(im.width,im.height,r.w,r.h,{...options,zoom:(options.zoom??1)*overscan});
  if(angle&&options.mode==="cover"){
   const bw=Math.abs(Math.cos(angle))*r.w+Math.abs(Math.sin(angle))*r.h,bh=Math.abs(Math.sin(angle))*r.w+Math.abs(Math.cos(angle))*r.h;
   const left=(r.w-bw)/2,top=(r.h-bh)/2;f.x=Math.max(left+bw-f.w,Math.min(left,f.x));f.y=Math.max(top+bh-f.h,Math.min(top,f.y));
  }
  return f;
 }
 function paint(im,r,options){
  const angle=options.angle||0,f=paintGeometry(im,r,options),target=ctx;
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
  ctx.setTransform(scale,0,0,scale,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";if((s.layout.background??"sg")==="sg")drawBrandBackground();else{ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);}
  if(r.background){ctx.drawImage(r.background,0,0,1080,1920);ctx.fillStyle="rgba(0,0,0,.25)";ctx.fillRect(0,0,1080,1920);}
  const transform=sceneTransform(s,at.phase,p.globalMotionIntensity);
  timings.paint2dMs+=performance.now()-tick;tick=performance.now();
  if(r.dataModel)drawDataScene(ctx,r.dataModel,s.durationFrames===1?1:at.phase,{backgrounds:dataBackgrounds,backgroundPrepared:true,logos:r.dataLogos,durationSeconds:s.durationFrames/FPS,textStyles:s.dataTexts??{}});
  else if(r.parallax){r.parallax.draw(motionPhase(at.phase,s.motion.curve),s.motion.direction,s.motion.intensity*p.globalMotionIntensity*100,true,{focusX:s.layout.focusX,focusY:s.layout.focusY},(s.motion.depthIntensity??s.motion.intensity)*p.globalMotionIntensity*100);ctx.drawImage(r.glCanvas,0,0,1080,1920);parallaxFrames++;}
  else if(s.layout.type==="collage")animatedCollageRects(r.images.length,s,at.phase,p.globalMotionIntensity).forEach((box,i)=>paint(r.images[i],box,{mode:"cover",...transform}));
  else if(s.layout.composition||s.layout.mask||s.layout.motionBlur){
   // Compose from cached detached source pixels, never via a clipped
   // Canvas-to-Canvas draw or readback of an intermediate frame.
   if(!creativeRaster)creativeRaster=ctx.createImageData(canvas.width,canvas.height);
   const box=creativeRect(s.layout.composition),amount=r.blurSources?Math.sin(Math.PI*at.phase):0,source=amount>=.75?r.blurSources[1]:amount>=.25?r.blurSources[0]:r.creativeSource;
   const f=paintGeometry(source,box,{mode:s.layout.type,...transform});
   compositeCreative(creativeRaster.data,r.creativeBackground,canvas.width,canvas.height,source,box,f,{mask:s.layout.mask,reveal:revealFraction(at.phase),angle:transform.angle,matte:r.matte});
   ctx.putImageData(creativeRaster,0,0);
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
  timings.transitionMs+=performance.now()-tick;tick=performance.now();brand();const card=titleCardState(p.bookends,frame,timeline.totalFrames);if(card){ctx.save();ctx.globalAlpha=card.alpha;drawBrandBackground();ctx.fillStyle="#bf0b0f";ctx.fillRect(108,700,864,12);const o=cardOverlays.get(card.text);drawText(ctx,o,0,1,{staticFrame:true,layout:layoutFor(o)});ctx.restore();}timings.brandMs+=performance.now()-tick;
  if(phase>0&&s.transitionOut.type==="motion-blur"){const commitStart=performance.now();ctx.putImageData(ctx.getImageData(0,0,canvas.width,canvas.height),0,0);timings.transitionMs+=performance.now()-commitStart;}
  assertCanvas();drawnFrames++;return at;
 },drawCoverDesign(){assertCanvas();if(p.cover.type==="designed")for(const o of p.cover.overlays)drawText(ctx,o,0,1,{staticFrame:true,layout:layoutFor(o)});assertCanvas();},warnings:()=>[...warnings],metrics:()=>({drawnFrames,videoFrames,transitionFrames,parallaxFrames,rendererTiming:Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,k==="sceneOpens"?v:Math.round(v)]))}),async dispose(){disposed=true;clearTransition();const cached=await Promise.all([...dataLogoImages.values()]);for(const image of new Set([logo,opponentLogo,sponsorLogo,dataSgLogo,...dataBackgrounds,...cached]))image?.removeAttribute("src");try{await closeResident();}finally{creativeRaster=null;}}};
}
