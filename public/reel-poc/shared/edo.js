const FAMILY="SGHNMS Edo";
let loaded=null;
export function loadEdo(){
 if(!loaded)loaded=(async()=>{
  const face=new FontFace(FAMILY,'url("'+new URL("../../vendor/sg-fonts/v2/edosz.ttf",import.meta.url).href+'")',{style:"normal",weight:"400"});
  await face.load();document.fonts.add(face);
  if(face.status!=="loaded")throw Error("Edo SZ konnte nicht geladen werden.");
  return face;
 })().catch(e=>{loaded=null;throw e;});
 return loaded;
}
export function drawEdo(ctx,text,x,y,size,maxWidth){
 ctx.save();
 ctx.font='400 '+size+'px "'+FAMILY+'"';
 ctx.textAlign="center";ctx.textBaseline="middle";
 ctx.lineJoin="round";ctx.lineCap="round";
 ctx.strokeStyle="#000000";ctx.fillStyle="#FFFFFF";ctx.lineWidth=Math.max(2,size*.065);
 ctx.strokeText(text,x,y,maxWidth);ctx.fillText(text,x,y,maxWidth);
 ctx.restore();
}
