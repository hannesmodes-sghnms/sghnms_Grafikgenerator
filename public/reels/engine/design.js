// Meta's Reels placement guidance recommends keeping roughly 14% top,
 // 35% bottom and 6% on each side clear of key creative elements. Scaled to
 // the editor's 1080 x 1920 canvas and rounded to whole pixels.
export const SAFE_ZONES=Object.freeze({
 reel:Object.freeze({left:65,right:65,top:269,bottom:672}),
 // Feed/profile crop guides are editorial framing guides and remain distinct.
 feed:Object.freeze({left:0,right:0,top:285,bottom:285}),
 profile:Object.freeze({left:0,right:0,top:240,bottom:240})
});
export const SG_COLORS=Object.freeze({navy:"#20385b",red:"#cf3d48",white:"#ffffff"});
export const QUALITY_BITRATES=Object.freeze({compact:Object.freeze({hevc:3000000,avc:4500000}),standard:Object.freeze({hevc:5000000,avc:8000000}),high:Object.freeze({hevc:8000000,avc:12000000})});
export function exportBitrate(profile,kind){const n=QUALITY_BITRATES[profile]?.[kind];if(!Number.isInteger(n))throw Error("Ungültiges Exportprofil.");return n;}
export function textPhase(animation,localFrame,duration){
 if(!animation||animation==="static")return {alpha:1,dy:0};
 const n=Math.max(1,Math.min(12,Math.floor(duration/3))),t=Math.min(1,(localFrame+1)/n),v=t*t*(3-2*t);
 return {alpha:v,dy:animation==="rise"?(1-v)*60:0};
}
export function wrapText(text,maxWidth,measure){
 const result=[];
 for(const raw of text.split(/\r?\n/)){
  let line="";
  for(const word of raw.trim().split(/\s+/)){
   const next=line?line+" "+word:word;
   if(line&&measure(next)>maxWidth){result.push(line);line="";}
   if(measure(word)>maxWidth){
    for(const c of Array.from(word)){if(line&&measure(line+c)>maxWidth){result.push(line);line="";}line+=c;}
   }else line=line?line+" "+word:word;
  }
  result.push(line);
 }
 return result;
}
export function titleCardState(bookends,frame,total){if(!bookends||total<1)return null;const n=bookends.intro?Math.min(bookends.intro.frames,Math.max(1,Math.floor(total/(bookends.outro?2:1)))):0,m=bookends.outro?Math.min(bookends.outro.frames,total-n):0;let card,alpha;if(frame<n){card=bookends.intro;alpha=Math.min(1,(n-frame)/Math.max(1,Math.min(8,n)));}else if(m&&frame>=total-m){card=bookends.outro;alpha=Math.min(1,(frame-(total-m)+1)/Math.max(1,Math.min(8,m)));}else return null;return {text:card.text,alpha};}
export function creativeRect(composition){return composition==="editorial"?{x:72,y:300,w:936,h:1130}:composition==="product"?{x:108,y:360,w:864,h:1080}:{x:0,y:0,w:1080,h:1920};}
export function revealFraction(phase){const t=Math.min(1,Math.max(0,phase*3));return .06+.94*t*t*(3-2*t);}
const fontFor=o=>(o.font==="Edo"?'400 ':'700 ')+(o.size*1080)+'px "'+(o.font==="Edo"?"SGHNMS Edo":"SGHNMS Bebas")+'"';
export function textLayout(ctx,o){
 const size=o.size*1080,x=o.x*1080,y=o.y*1920,stroke=Math.max(2,size*.065),maxWidth=Math.max(1,2*Math.min(x,1080-x)-(o.wrap?stroke+4:0));
 ctx.font=fontFor(o);
 const lines=o.wrap?wrapText(o.text,maxWidth,t=>ctx.measureText(t).width):[o.text],lineHeight=size*1.12;
 const width=Math.max(...lines.map(t=>ctx.measureText(t).width)),height=lines.length*lineHeight;
 const bounds={left:x-Math.min(width,maxWidth)/2-stroke,right:x+Math.min(width,maxWidth)/2+stroke,top:y-height/2-stroke,bottom:y+height/2+stroke+(o.animation==="rise"?60:0)};
 const warnings=[];if(width>maxWidth+1||bounds.top<0||bounds.bottom>1920||bounds.left<0||bounds.right>1080)warnings.push("Textüberlauf");
 for(const [name,z] of Object.entries(SAFE_ZONES))if(bounds.left<z.left||bounds.right>1080-z.right||bounds.top<z.top||bounds.bottom>1920-z.bottom)warnings.push(name+"-Safe-Zone");
 return {size,x,y,stroke,maxWidth,lines,lineHeight,bounds,warnings};
}
export function drawText(ctx,o,frame=0,duration=1,{staticFrame=false,layout=null}={}){
 ctx.save();try{
  const l=layout??textLayout(ctx,o),phase=staticFrame?{alpha:1,dy:0}:textPhase(o.animation,frame,duration);
  ctx.font=fontFor(o);ctx.globalAlpha*=phase.alpha;if(o.animation==="scale"&&!staticFrame){const z=.92+.08*phase.alpha;ctx.translate(l.x,l.y);ctx.scale(z,z);ctx.translate(-l.x,-l.y);}ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineWidth=l.stroke;ctx.lineJoin="round";ctx.lineCap="round";ctx.fillStyle=o.fill;ctx.strokeStyle=o.stroke;
  l.lines.forEach((line,i)=>{const y=l.y+(i-(l.lines.length-1)/2)*l.lineHeight+phase.dy;ctx.strokeText(line,l.x,y,l.maxWidth);ctx.fillText(line,l.x,y,l.maxWidth);});
  return l.warnings;
 }finally{ctx.restore();}
}

// Distinct, full-frame bookends over the existing branded SG background.
// Intro intentionally keeps only the editable Edo title plus SG header/logo;
// outro retains the previous title panel and editorial captions.
// Keep words intact and honor authored line breaks. Fit the actual Edo glyph
// widths (including the outline) before deciding whether a layout fits.
export function bookendTitleLayout(ctx,text,{maxWidth=840,maxHeight=440,maxLines=3}={}){
 const title=String(text).trim().toUpperCase();
 for(let size=116;size>=8;size-=1){
  ctx.font='400 '+size+'px "SGHNMS Edo"';
  const measure=v=>ctx.measureText(v).width,stroke=Math.max(3,size*.065),width=maxWidth-stroke-8,step=size*1.17;
  const lines=[];
  for(const raw of title.split(/\r?\n/)){
   let line="";
   for(const word of raw.trim().split(/\s+/).filter(Boolean)){
    const next=line?line+" "+word:word;
    if(line&&measure(next)>width){lines.push(line);line=word;}else line=next;
   }
   lines.push(line);
  }
  if(lines.length<=maxLines&&lines.every(line=>measure(line)<=width)&&lines.length*step+stroke<=maxHeight)
   return {fontSize:size,lines,step,stroke,maxWidth};
 }
 // Extremely long copy: preserve complete words, even if the preferred line
 // count must be exceeded. The input schema already limits title length.
 ctx.font='400 8px "SGHNMS Edo"';
 const words=title.split(/\r?\n/).flatMap(raw=>{
  const lines=[];let line="";
  for(const word of raw.trim().split(/\s+/).filter(Boolean)){
   const next=line?line+" "+word:word;
   if(line&&ctx.measureText(next).width>maxWidth-11){lines.push(line);line=word;}else line=next;
  }
  lines.push(line);return lines;
 });
 return {fontSize:8,lines:words,step:9.36,stroke:3,maxWidth};
}

export function drawBookendScene(ctx,{kind,text,phase,logo=null}){
 if(!["intro","outro"].includes(kind)||typeof text!=="string"||!text.trim())throw Error("Ungültige Intro-/Outro-Szene.");
 const t=Math.max(0,Math.min(1,phase)),enter=Math.min(1,(t+.03)/.16),exit=Math.min(1,(1-t+.06)/.16);
 const smooth=v=>v*v*(3-2*v),alpha=smooth(Math.min(enter,exit)),shift=(1-smooth(enter))*26;
 const x=120,y=640,w=840,h=600,hasPanel=kind==="outro";
 ctx.save();
 try{
  ctx.globalAlpha*=alpha;
  if(hasPanel){
   ctx.fillStyle="rgba(0,21,46,.76)";ctx.fillRect(x,y,w,h);
   ctx.fillStyle=SG_COLORS.red;ctx.fillRect(x,y,13,h);
  }
  // Existing SG header, red brand line and unmodified logo stay in both scenes.
  ctx.fillStyle=SG_COLORS.white;ctx.font='700 47px "SGHNMS Bebas"';
  ctx.textAlign="left";ctx.textBaseline="middle";
  ctx.fillText("SG HANDBALL NEUMÜNSTER",x,385,655);
  ctx.fillStyle=SG_COLORS.red;ctx.fillRect(x,433,650,9);
  if(logo?.naturalWidth&&logo?.naturalHeight){
   const f=Math.min(164/logo.naturalWidth,164/logo.naturalHeight);
   const lw=logo.naturalWidth*f,lh=logo.naturalHeight*f;
   ctx.drawImage(logo,866-lw/2,360-lh/2,lw,lh);
  }
  if(hasPanel){
   ctx.fillStyle="#c3ccda";ctx.font='700 43px "SGHNMS Bebas"';
   ctx.fillText("HANDBALL · SGHNMS",x+44,y+80,716);
  }
  const {fontSize,lines,step,stroke,maxWidth}=bookendTitleLayout(ctx,text,{maxWidth:hasPanel?732:840,maxHeight:hasPanel?410:440});
  const center=y+(hasPanel?335:300),titleX=hasPanel?x+43:x;
  ctx.font='400 '+fontSize+'px "SGHNMS Edo"';
  ctx.fillStyle="#FFFFFF";ctx.strokeStyle="#000000";ctx.lineWidth=stroke;
  ctx.lineJoin="round";ctx.lineCap="round";
  for(let i=0;i<lines.length;i++){
   const lineY=center+(i-(lines.length-1)/2)*step+shift;
   ctx.strokeText(lines[i],titleX,lineY,maxWidth);
   ctx.fillText(lines[i],titleX,lineY,maxWidth);
  }
  if(hasPanel){
   ctx.fillStyle="#c3ccda";ctx.font='700 38px "SGHNMS Bebas"';
   ctx.fillText("HANDBALL AUS NEUMÜNSTER",x,1372,750);
  }
 }finally{ctx.restore();}
}
