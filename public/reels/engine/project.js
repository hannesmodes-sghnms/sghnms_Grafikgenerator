// Application Foundation v1: canonical JSON metadata, no media bytes or browser dependencies.
import {normalizePhoto} from "./photo.js";
import {normalizeDataSnapshot} from "./data-catalog.js";
import {normalizeDataView} from "./data-motion.js";
export const SCHEMA_VERSION=1,FPS=30,MAX_FRAMES=90*FPS;
export const DEFAULT_AUDIO=Object.freeze({volume:1,fadeInFrames:3,fadeOutFrames:3});
export const TRANSITION_TYPES=Object.freeze(["cut","crossfade","slide","zoom","wipe","motion-blur"]);
export const MOTION_CURVES=Object.freeze(["smooth","linear","accelerate","decelerate"]);
export const TEMPLATE_IDS=Object.freeze(["dynamic-sports","documentary","photo-collage","cinematic-parallax","editorial","product-showcase","data-motion"]);
const fail=message=>{throw new Error(message);};
const object=(v,keys,label)=>{if(!v||typeof v!=="object"||Array.isArray(v)||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).some(k=>!keys.includes(k)))fail("Invalid "+label);return v;};
const integer=(v,min,max,label)=>{if(!Number.isSafeInteger(v)||v<min||v>max)fail("Invalid "+label);return v;};
const number=(v,min,max,label)=>{if(!Number.isFinite(v)||v<min||v>max)fail("Invalid "+label);return v;};
const text=(v,max,label,empty=false)=>{if(typeof v!=="string"||v.length>max||(!empty&&!v.trim()))fail("Invalid "+label);return v;};
const id=(v,label)=>{if(typeof v!=="string"||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(v))fail("Invalid "+label);return v;};
const choice=(v,choices,label)=>{if(!choices.includes(v))fail("Invalid "+label);return v;};
const bool=(v,label)=>{if(typeof v!=="boolean")fail("Invalid "+label);return v;};
const array=(v,max,label)=>{if(!Array.isArray(v)||v.length>max)fail("Invalid "+label);return v;};
const unique=(v,label)=>{if(new Set(v).size!==v.length)fail("Duplicate "+label);return v;};
export const mediaStorageKey=(projectId,mediaId)=>id(projectId,"project ID")+"/"+id(mediaId,"media ID");
function readMedia(raw,projectId){
 const m=object(raw,["id","storageKey","kind","mime","bytes","width","height","sourceFrames","hasAudio"],"media"),mid=id(m.id,"media ID"),kind=choice(m.kind,["image","video"],"media kind");
 if(m.storageKey!==mediaStorageKey(projectId,mid))fail("Media storage key outside project");
 const mime=choice(m.mime,kind==="image"?["image/jpeg","image/png","image/webp","image/heic","image/heif"]:["video/mp4","video/quicktime"],"media MIME");
 const sourceFrames=kind==="video"?integer(m.sourceFrames,1,Number.MAX_SAFE_INTEGER,"source frames"):null;
 if(kind==="image"&&(m.sourceFrames!==null||m.hasAudio!==false))fail("Image cannot have video timing/audio");
 return {id:mid,storageKey:m.storageKey,kind,mime,bytes:integer(m.bytes,1,Number.MAX_SAFE_INTEGER,"media bytes"),width:integer(m.width,1,65536,"media width"),height:integer(m.height,1,65536,"media height"),sourceFrames,hasAudio:bool(m.hasAudio,"audio availability")};
}
function readOverlays(input){
 const overlays=array(input,20,"overlays").map(raw=>{
  const o=object(raw,["id","text","font","x","y","size","fill","stroke","animation","wrap"],"overlay");
  const color=v=>{if(typeof v!=="string"||!/^#[0-9A-Fa-f]{6}$/.test(v))fail("Invalid overlay color");return v.toUpperCase();};
  const font=choice(o.font,["Edo","Bebas Neue"],"overlay font"),fill=color(o.fill),stroke=color(o.stroke);
  if(font==="Edo"&&(fill!=="#FFFFFF"||stroke!=="#000000"))fail("Edo overlay requires white fill and black stroke");
  return {id:id(o.id,"overlay ID"),text:text(o.text,500,"overlay text"),font,x:number(o.x,0,1,"overlay x"),y:number(o.y,0,1,"overlay y"),size:number(o.size,.005,.5,"overlay size"),fill,stroke,...(o.animation!==undefined&&choice(o.animation,["static","fade","rise","scale"],"text animation")!=="static"?{animation:o.animation}:{}),...(o.wrap!==undefined&&bool(o.wrap,"wrap")?{wrap:true}:{})};
 });
 unique(overlays.map(o=>o.id),"overlay ID");
 return overlays;
}
// Local editorial overrides for system-generated data captions. A missing text
// keeps its dynamic value (scores, times and opponent names are not frozen).
function readDataTexts(input){
 if(input===undefined)return {};
 const allowed=new Set(Array.from({length:80},(_,i)=>"text-"+(i+1)).concat(["club","headline","matchup","score","clock","moment"]));
 const inputKeys=Object.keys(input??{});
 if(inputKeys.length>100||inputKeys.some(key=>!allowed.has(key)&&!/^moment-[1-9]\d{0,3}$/.test(key)))fail("Ungültiges Datenbeschriftungsfeld.");
 const raw=object(input,inputKeys,"data texts");
 const out={};
 for(const [key,value] of Object.entries(raw)){
  const item=object(value,["text","font","size"],"data text override");
  const font=choice(item.font,["Edo","Bebas Neue"],"data text font");
  const size=number(item.size,12,350,"data text size");
  const override={font,size,...(item.text===undefined?{}:{text:text(item.text,500,"data text",true)})};
  out[key]=override;
 }
 return out;
}
function readScene(raw,media,snapshot){
 const s=object(raw,["id","durationFrames","enabled","locked","mediaRefs","layout","motion","transitionOut","trim","originalAudioEnabled","audioSettings","soundEffect","textOverlays","manualOverrides","dataView","dataTexts"],"scene");
 const refs=unique(array(s.mediaRefs,4,"media references").map(x=>id(x,"media reference")),"scene media reference");
 const dataView=s.dataView===undefined?null:normalizeDataView(s.dataView,snapshot);
 if(dataView?refs.length!==0:!refs.length||refs.some(x=>!media.has(x)))fail("Missing or incompatible scene media reference");
 const durationFrames=integer(s.durationFrames,1,MAX_FRAMES,"scene duration");
 const assets=refs.map(x=>media.get(x)),video=assets.some(x=>x.kind==="video");
 if(video&&(refs.length!==1||assets[0].kind!=="video"))fail("Video scene requires exactly one video");
 const layout=object(s.layout,["type","focusX","focusY","zoom","background","composition","mask","motionBlur"],"layout"),layoutType=choice(layout.type,["contain","cover","collage"],"layout type");
 if((layoutType==="collage")!==(refs.length>1))fail("Collage requires multiple images");
 const zoom=number(layout.zoom??1,1,3,"layout zoom"),background=choice(layout.background??"sg",["sg","blur"],"layout background");
 if(layoutType!=="contain"&&background!=="sg")fail("Blur background requires contain layout");
 if(video&&background==="blur")fail("Blur background currently requires a photo");
 const composition=choice(layout.composition??"full",["full","editorial","product"],"composition"),mask=choice(layout.mask??"none",["none","rounded","ellipse","reveal","foreground","foreground-reveal"],"mask"),motionBlur=bool(layout.motionBlur??false,"motion blur");
 if((composition!=="full"||mask!=="none"||motionBlur)&&(video||refs.length!==1))fail("Creative composition requires a single photo");
 const motion=object(s.motion,["type","direction","intensity","depthIntensity","curve"],"motion"),motionType=choice(motion.type,["none","pan","zoom","rotate","split","parallax"],"motion type");
 const direction=choice(motion.direction,["none","left-to-right","right-to-left","up","down","in","out","clockwise","counterclockwise","open","close","slide","crane","dolly","dolly-in","dolly-out","orbit-clockwise","orbit-counterclockwise","combined"],"motion direction");
 const compatible={none:["none"],pan:["left-to-right","right-to-left","up","down"],zoom:["in","out"],rotate:["clockwise","counterclockwise"],split:["open","close"],parallax:["slide","crane","dolly","dolly-in","dolly-out","orbit-clockwise","orbit-counterclockwise","combined"]};
 if(!compatible[motionType].includes(direction)||(motionType==="parallax"||motionType==="rotate")&&(video||refs.length!==1)||motionType==="split"&&refs.length<2)fail("Invalid motion for scene");
 const intensity=number(motion.intensity,0,1,"motion intensity"),depthIntensity=motionType==="parallax"?number(motion.depthIntensity??intensity,0,1,"depth intensity"):null;
 if(motionType!=="parallax"&&motion.depthIntensity!==undefined)fail("Depth intensity requires parallax");
 if(motionType==="parallax"&&(zoom!==1||composition!=="full"||mask!=="none"||motionBlur))fail("Manual zoom or creative composition not supported with parallax");
 if(dataView&&(layoutType!=="contain"||zoom!==1||background!=="sg"||composition!=="full"||mask!=="none"||motionBlur||motionType!=="none"||s.audioSettings!==undefined||s.originalAudioEnabled||s.trim!==null))fail("Datenszenen unterstützen keine Foto-/Video-Einstellungen");
 const curve=choice(motion.curve===undefined?"smooth":motion.curve,MOTION_CURVES,"motion curve");
 const transition=object(s.transitionOut,["type"],"transition"),transitionType=choice(transition.type,TRANSITION_TYPES,"transition type");
 let trim=null;
 if(video){const v=object(s.trim,["startFrame","endFrameExclusive"],"trim"),startFrame=integer(v.startFrame,0,assets[0].sourceFrames-1,"trim start"),endFrameExclusive=integer(v.endFrameExclusive,startFrame+1,assets[0].sourceFrames,"trim end");if(endFrameExclusive-startFrame!==durationFrames)fail("Trim length must equal scene duration");trim={startFrame,endFrameExclusive};}
 else if(s.trim!==null)fail("Image cannot have video trim");
 const originalAudioEnabled=bool(s.originalAudioEnabled,"original audio");
 if(originalAudioEnabled&&(!video||!assets[0].hasAudio))fail("No original audio available");
 let audioSettings=null;
 if(s.audioSettings!==undefined){if(!video)fail("Image cannot have audio settings");const a=object(s.audioSettings,["volume","fadeInFrames","fadeOutFrames"],"audio settings");audioSettings={volume:number(a.volume,0,1,"audio volume"),fadeInFrames:integer(a.fadeInFrames,0,30,"audio fade in"),fadeOutFrames:integer(a.fadeOutFrames,0,30,"audio fade out")};if(JSON.stringify(audioSettings)===JSON.stringify(DEFAULT_AUDIO))audioSettings=null;}
 let soundEffect=null;if(s.soundEffect!==undefined){const a=object(s.soundEffect,["type","volume","duck"],"sound effect");const type=choice(a.type,["click","swoosh"],"sound effect type");soundEffect={type,volume:number(a.volume,0,1,"effect volume"),duck:number(a.duck,0,1,"effect ducking")};}
 const overlays=readOverlays(s.textOverlays);
  const dataTexts=dataView?readDataTexts(s.dataTexts):{};
  if(!dataView&&s.dataTexts!==undefined)fail("Only data scenes accept data text overrides");
 const overrides=unique(array(s.manualOverrides,8,"manual overrides").map(x=>choice(x,["duration","media","layout","motion","transition","trim","audio","text"],"manual override")),"override");
 return {id:id(s.id,"scene ID"),durationFrames,enabled:bool(s.enabled,"enabled"),locked:bool(s.locked,"locked"),mediaRefs:refs,...(dataView?{dataView}:{}),layout:{type:layoutType,focusX:number(layout.focusX,0,1,"focus x"),focusY:number(layout.focusY,0,1,"focus y"),...(zoom===1?{}:{zoom}),...(background==="sg"?{}:{background}),...(composition==="full"?{}:{composition}),...(mask==="none"?{}:{mask}),...(motionBlur?{motionBlur}:{})},motion:{type:motionType,direction,intensity,...(motionType==="parallax"&&depthIntensity!==intensity?{depthIntensity}:{}),...(curve==="smooth"?{}:{curve})},transitionOut:{type:transitionType},trim,originalAudioEnabled,...(audioSettings?{audioSettings}:{}),...(soundEffect?{soundEffect}:{}),textOverlays:overlays,...(Object.keys(dataTexts).length?{dataTexts}:{}),manualOverrides:overrides};
}
// Only small, locally generated PNG logo derivatives. No SVG, remote URL,
// project media reference or original file is embedded here.
export function normalizeBrandLogo(value){
 if(value===undefined||value===null||value==="")return null;
 if(typeof value!=="string"||value.length>100000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))fail("Invalid local brand logo");
 let bytes;try{bytes=atob(value.slice(22));}catch{fail("Invalid local brand logo encoding");}
 if(bytes.length<33||bytes.slice(0,8)!=="\x89PNG\r\n\x1a\n"||bytes.slice(12,16)!=="IHDR")fail("Invalid local PNG header");
 const u32=i=>((bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1))*256+bytes.charCodeAt(i+2))*256+bytes.charCodeAt(i+3);
 if(u32(8)!==13||u32(16)<1||u32(16)>128||u32(20)<1||u32(20)>128)fail("Invalid local logo dimensions");
 return value;
}
export function normalizeProject(raw){
 if(raw?.schemaVersion!==SCHEMA_VERSION)fail("Unsupported project schema version");
 const p=object(raw,["schemaVersion","projectId","title","template","seed","output","timingMode","fixedFrames","globalMotionIntensity","media","dataSnapshot","scenes","cover","branding","photoDefaults","photoOverrides","bookends","mediaAnnotations"],"project");
 const projectId=id(p.projectId,"project ID"),template=object(p.template,["id","version"],"template"),output=object(p.output,["width","height","fps","codecPreference","quality"],"output");
 if(output.width!==1080||output.height!==1920||output.fps!==FPS)fail("Foundation supports 1080x1920 at 30 fps only");
 if(![1,2].includes(template.version))fail("Unsupported template version");
 const media=array(p.media,1000,"project media").map(m=>readMedia(m,projectId));unique(media.map(m=>m.id),"media ID");
 const dataSnapshot=normalizeDataSnapshot(p.dataSnapshot);
 const byId=new Map(media.map(m=>[m.id,m])),scenes=array(p.scenes,MAX_FRAMES,"scenes").map(s=>readScene(s,byId,dataSnapshot));unique(scenes.map(s=>s.id),"scene ID");
 // Keep local snapshots within the existing bounded metadata/history budget.
 const dataChars=JSON.stringify(dataSnapshot).length+scenes.reduce((n,s)=>n+(s.dataView?.snapshot?JSON.stringify(s.dataView.snapshot).length:0),0);
 if(dataChars>750000)fail("Datenstände zu groß. Bitte kleinere Filter oder weniger Datenszenen verwenden.");
 const total=scenes.reduce((n,s)=>n+(s.enabled?s.durationFrames:0),0);integer(total,0,MAX_FRAMES,"total duration");
 const timingMode=choice(p.timingMode,["flexible","fixed"],"timing mode");
 const fixedFrames=timingMode==="fixed"?integer(p.fixedFrames,1,MAX_FRAMES,"fixed duration"):null;
 if(timingMode==="fixed"&&total!==fixedFrames)fail("Fixed duration conflicts with enabled scenes");
 if(timingMode==="flexible"&&p.fixedFrames!==null)fail("Flexible duration cannot have fixed frame target");
 const cover=object(p.cover,["type","frame","overlays"],"cover");choice(cover.type,["frame","designed"],"cover type");
 const coverOverlays=cover.type==="designed"?readOverlays(cover.overlays):[];if(cover.type==="frame"&&cover.overlays!==undefined)fail("Frame cover cannot contain independent overlays");
 if(cover.type==="designed"&&(!coverOverlays.length||!total))fail("Designed cover requires text");
 let branding=null;if(p.branding!==undefined){const b=object(p.branding,["logo","team","claim","sponsor","opponent","x","y","scale","background","accent","opponentLogo","sponsorLogo"],"branding");const logo=bool(b.logo,"brand logo"),team=text(b.team,60,"team label",true),claim=text(b.claim??"",80,"claim",true),sponsor=text(b.sponsor??"",80,"sponsor",true),opponent=text(b.opponent??"",80,"opponent",true);
 const x=number(b.x??72/1080,0,1,"branding x"),y=number(b.y??260/1920,0,1,"branding y"),scale=number(b.scale??1,.5,1.2,"branding scale"),color=(v,def)=>{v=v??def;if(typeof v!=="string"||!/^#[0-9a-f]{6}$/i.test(v))fail("Invalid branding color");return v.toUpperCase();},background=color(b.background,"#20385B"),accent=color(b.accent,"#CF3D48");
 const opponentLogo=normalizeBrandLogo(b.opponentLogo),sponsorLogo=normalizeBrandLogo(b.sponsorLogo);
 if(logo||team||claim||sponsor||opponent||opponentLogo||sponsorLogo)branding={logo,team,...(opponentLogo?{opponentLogo}:{}),...(sponsorLogo?{sponsorLogo}:{}),...(claim?{claim}:{}),...(sponsor?{sponsor}:{}),...(opponent?{opponent}:{}),...(x===72/1080?{}:{x}),...(y===260/1920?{}:{y}),...(scale===1?{}:{scale}),...(background==="#20385B"?{}:{background}),...(accent==="#CF3D48"?{}:{accent})};}
 let bookends=null;if(p.bookends!==undefined){const b=object(p.bookends,["intro","outro"],"bookends");const read=v=>{if(v===undefined)return null;const t=object(v,["text","frames"],"title card");return {text:text(t.text,120,"title card text"),frames:integer(t.frames,6,180,"title card frames")};};const intro=read(b.intro),outro=read(b.outro);if(intro||outro)bookends={...(intro?{intro}:{}),...(outro?{outro}:{})};}
 if(total===0&&cover.frame!==null||total>0&&cover.frame===null)fail("Cover frame requires non-empty timeline");
 const bookendFrames=total?(bookends?.intro?.frames??0)+(bookends?.outro?.frames??0):0;
 if(total+bookendFrames>MAX_FRAMES)fail("Intro, Szenen und Outro dürfen zusammen maximal 90 Sekunden lang sein.");
 if(total>0)integer(cover.frame,0,total+bookendFrames-1,"cover frame");
 const mediaAnnotations=p.mediaAnnotations===undefined?[]:array(p.mediaAnnotations,1000,"media annotations").map(raw=>{const a=object(raw,["mediaId","team","caption"],"media annotation");if(!byId.has(a.mediaId))fail("Annotation requires existing medium");return {mediaId:a.mediaId,team:text(a.team,60,"media team",true).trim(),caption:text(a.caption,300,"media caption",true).trim()};});unique(mediaAnnotations.map(a=>a.mediaId),"media annotation");
 const annotations=mediaAnnotations.filter(a=>a.team||a.caption).sort((a,b)=>a.mediaId.localeCompare(b.mediaId));
 const photoDefaults=p.photoDefaults===undefined?null:normalizePhoto(p.photoDefaults);
 const photoOverrides=p.photoOverrides===undefined?[]:array(p.photoOverrides,1000,"photo overrides").map(raw=>{const o=object(raw,["mediaId","settings"],"photo override");if(byId.get(o.mediaId)?.kind!=="image")fail("Photo override requires image");return {mediaId:o.mediaId,settings:normalizePhoto(o.settings)};});unique(photoOverrides.map(x=>x.mediaId),"photo override");
 return {schemaVersion:SCHEMA_VERSION,projectId,title:text(p.title,80,"project title"),template:{id:choice(template.id,TEMPLATE_IDS,"template ID"),version:template.version},seed:integer(p.seed,0,0xffffffff,"seed"),output:{width:1080,height:1920,fps:FPS,codecPreference:choice(output.codecPreference,["hevc","avc"],"codec preference"),quality:choice(output.quality,["compact","standard","high"],"quality")},timingMode,fixedFrames,globalMotionIntensity:number(p.globalMotionIntensity,0,1,"global motion intensity"),media,...(annotations.length?{mediaAnnotations:annotations}:{}),dataSnapshot,scenes,cover:{type:cover.type,frame:cover.frame,...(cover.type==="designed"?{overlays:coverOverlays}:{})},...(branding?{branding}:{}),...(bookends?{bookends}:{}),...(photoDefaults?{photoDefaults}:{}),...(photoOverrides.length?{photoOverrides}:{})};
}
export function createProject({projectId,title="Neues Reel",templateId="dynamic-sports",seed=0}){
 return normalizeProject({schemaVersion:1,projectId,title,template:{id:templateId,version:2},seed,output:{width:1080,height:1920,fps:30,codecPreference:"hevc",quality:"standard"},timingMode:"flexible",fixedFrames:null,globalMotionIntensity:.65,media:[],dataSnapshot:null,scenes:[],cover:{type:"frame",frame:null}});
}
export function createScene({sceneId,mediaId,durationFrames=90,trim=null}){
 return {id:sceneId,durationFrames,enabled:true,locked:false,mediaRefs:[mediaId],layout:{type:"contain",focusX:.5,focusY:.5},motion:{type:"none",direction:"none",intensity:1},transitionOut:{type:"cut"},trim,originalAudioEnabled:false,textOverlays:[],manualOverrides:[]};
}
// Unknown versions fail closed. No migration from experimental PoC databases.
export const decodeProject=json=>normalizeProject(JSON.parse(json));
export const encodeProject=project=>JSON.stringify(normalizeProject(project));


// Keep user-editable metadata separate from immutable original media.
export function setMediaAnnotation(raw,mediaId,value=null){
 const p=normalizeProject(raw);if(!p.media.some(m=>m.id===mediaId))fail("Annotation requires existing medium");
 const mediaAnnotations=(p.mediaAnnotations??[]).filter(a=>a.mediaId!==mediaId);
 if(value!==null){const a=object(value,["team","caption"],"media annotation");mediaAnnotations.push({mediaId,team:a.team,caption:a.caption});}
 return normalizeProject({...p,mediaAnnotations});
}
export function mediaAnnotationText(raw,mediaId){
 const p=normalizeProject(raw),a=p.mediaAnnotations?.find(x=>x.mediaId===mediaId);
 return a?[a.team,a.caption].filter(Boolean).join("\n"):"";
}

export function createDataScene({sceneId,dataView,durationFrames=180}){
 const s=createScene({sceneId,mediaId:"unused",durationFrames});
 return {...s,mediaRefs:[],dataView,motion:{type:"none",direction:"none",intensity:0}};
}
