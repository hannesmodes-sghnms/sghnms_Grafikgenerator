import {WIDTH,HEIGHT} from "./core.js";
import {PHOTO_COUNT,reducedDimensions,fitRect,photoScene} from "./photo-core.js";

async function load(file){
  // Decode from a local object URL; no upload, no metadata or filename in the report.
  if(!file.type.startsWith("image/")&&!/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))throw Error("Nur Bilddateien sind für diesen Benchmark erlaubt.");
  const url=URL.createObjectURL(file),img=new Image();
  try{
    img.src=url;
    await img.decode();
    const originalWidth=img.naturalWidth,originalHeight=img.naturalHeight;
    const {width,height}=reducedDimensions(originalWidth,originalHeight);
    const canvas=document.createElement("canvas");
    canvas.width=width;canvas.height=height;
    canvas.getContext("2d",{alpha:false}).drawImage(img,0,0,width,height);
    return {image:canvas,info:{originalWidth,originalHeight,width,height,bytes:file.size}};
  }finally{img.removeAttribute("src");URL.revokeObjectURL(url);}
}
export async function preparePhotos(files,cancelled=()=>false){
  if(files.length!==PHOTO_COUNT)throw Error("Bitte genau fünf Fotos auswählen.");
  const start=performance.now(),items=[];
  try{
    for(const f of files){
      if(cancelled())throw new DOMException("Abgebrochen","AbortError");
      items.push(await load(f));
    }
    if(cancelled())throw new DOMException("Abgebrochen","AbortError");
    return {items,preparationMs:Math.round(performance.now()-start)};
  }catch(e){releasePhotos(items);throw e;}
}
export function releasePhotos(items){for(const {image} of items){image.width=1;image.height=1;}}
function paint(ctx,img,x,y,w,h,mode="cover",position=.5,zoom=1){
  const r=fitRect(img.width,img.height,w,h,mode,position,zoom);
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+r.x,y+r.y,r.w,r.h);ctx.restore();
}
export function createPhotoDraw(canvas,items){
  const ctx=canvas.getContext("2d",{alpha:false}),imgs=items.map(x=>x.image);
  // Cached low-resolution backgrounds for letterboxed scenes.
  const backgrounds=imgs.map(img=>{
    const c=document.createElement("canvas");c.width=270;c.height=480;
    const g=c.getContext("2d",{alpha:false});g.fillStyle="#20385b";g.fillRect(0,0,270,480);
    g.filter="blur(7px)";paint(g,img,-20,-20,310,520);g.filter="none";g.fillStyle="#07132288";g.fillRect(0,0,270,480);
    return c;
  });
  const eased=t=>t*t*(3-2*t);
  function draw(frame){
    const {scene,progress}=photoScene(frame),p=eased(progress);
    ctx.globalAlpha=1;ctx.fillStyle="#20385b";ctx.fillRect(0,0,WIDTH,HEIGHT);
    const img=imgs[scene];
    if(scene===0){paint(ctx,img,0,0,WIDTH,HEIGHT,"cover",.5,1+p*.12);}
    if(scene===1){paint(ctx,img,0,0,WIDTH,HEIGHT,"cover",p,1.02);}
    if(scene===2){
      ctx.drawImage(backgrounds[2],0,0,WIDTH,HEIGHT);
      paint(ctx,img,32,220,1016,1480,"contain",.5,1);
    }
    if(scene===3){
      ctx.fillStyle="#20385b";ctx.fillRect(0,0,WIDTH,HEIGHT);
      paint(ctx,imgs[3],28,100,1024,840,"cover",.5,1+p*.06);
      paint(ctx,imgs[1],28,960,502,810,"cover",.5,1);
      paint(ctx,imgs[2],550,960,502,810,"cover",.5,1);
      ctx.fillStyle="#cf3d48";ctx.fillRect(28,1788,1024,12);
    }
    if(scene===4){
      ctx.drawImage(backgrounds[4],0,0,WIDTH,HEIGHT);
      paint(ctx,img,32,160,1016,1600,"contain",.5,1);
      ctx.fillStyle="#20385bcc";ctx.fillRect(0,1640,WIDTH,280);
      ctx.fillStyle="white";ctx.font="bold 54px system-ui";ctx.fillText("SG HANDBALL",64,1745);ctx.fillText("NEUMÜNSTER",64,1810);
    }
    // Fade-in/out at the scene boundaries; no fabricated motion.
    const fade=Math.min(1,progress*12,(1-progress)*12);
    if(scene>0&&progress<1/12||scene<4&&progress>11/12){
      ctx.globalAlpha=1-fade;ctx.fillStyle="#20385b";ctx.fillRect(0,0,WIDTH,HEIGHT);ctx.globalAlpha=1;
    }
  }
  return {draw,dispose:()=>{for(const c of backgrounds){c.width=1;c.height=1;}}};
}
