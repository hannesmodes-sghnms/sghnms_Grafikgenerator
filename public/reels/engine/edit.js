import {normalizeProject,MAX_FRAMES,DEFAULT_AUDIO} from "./project.js";
import {compileTimeline,frameAt} from "./timeline.js";
import {templateProfile} from "./templates.js";
import {setPhotoSettings} from "./photo.js";
// Fixed length: adjust only enabled, unlocked scenes without manual timing/trim.
function rebalance(p,scenes,target,protectedIds=new Set()){
 const total=scenes.reduce((n,s)=>n+(s.enabled?s.durationFrames:0),0);
 if(total===target)return scenes;
 const media=new Map(p.media.map(m=>[m.id,m]));
 const rows=scenes.map((s,i)=>{
  if(!s.enabled||s.locked||protectedIds.has(s.id)||s.manualOverrides.some(x=>x==="duration"||x==="trim"))return null;
  const max=s.trim?Math.min(MAX_FRAMES,media.get(s.mediaRefs[0]).sourceFrames-s.trim.startFrame):MAX_FRAMES;
  return {i,old:s.durationFrames,n:s.durationFrames,min:Math.min(15,s.durationFrames),max};
 }).filter(Boolean);
 let delta=target-total;
 const capacity=rows.reduce((n,r)=>n+(delta>0?r.max-r.n:r.n-r.min),0);
 if(Math.abs(delta)>capacity)throw Error("Feste Gesamtlänge nicht erreichbar: gesperrte oder manuell gesetzte Dauern und Videogrenzen bleiben erhalten.");
 const direction=Math.sign(delta);
 // Proportional changes with deterministic source-order tie break and exact integer total.
 while(delta!==0){
  let best=null,score=Infinity;
  for(const r of rows){if(direction>0?r.n>=r.max:r.n<=r.min)continue;const cost=Math.abs(r.n+direction-r.old)/r.old;if(cost<score){score=cost;best=r;}}
  if(!best)throw Error("Feste Gesamtlänge nicht erreichbar.");
  best.n+=direction;delta-=direction;
 }
 const result=[...scenes];for(const r of rows){if(r.n===r.old)continue;const s=scenes[r.i];result[r.i]={...s,durationFrames:r.n,trim:s.trim?{startFrame:s.trim.startFrame,endFrameExclusive:s.trim.startFrame+r.n}:null};}return result;
}
function withScenes(project,scenes,{mode=project.timingMode,target=project.fixedFrames,protectedIds=new Set()}={}){
 if(mode==="fixed")scenes=rebalance(project,scenes,target,protectedIds);
 const total=scenes.reduce((n,s)=>n+(s.enabled?s.durationFrames:0),0),old=compileTimeline(project),intro=project.bookends?.intro?.frames??0,outro=project.bookends?.outro?.frames??0;
 // Preserve selected cover's media content and local frame even when title
 // bookends are separate intervals in the full video timeline.
 let frame=total?Math.min(project.cover.frame??intro,intro+total+outro-1):null;
 if(total&&old.totalFrames&&project.cover.frame!==null){
  const at=frameAt(old,project.cover.frame);
  if(at.bookend==="intro")frame=Math.min(at.localFrame,Math.max(0,intro-1));
  else if(at.bookend==="outro")frame=intro+total+Math.min(at.localFrame,Math.max(0,outro-1));
  else{
   let start=intro;
   for(const scene of scenes){if(!scene.enabled)continue;if(scene.id===at.sceneId){frame=start+Math.min(at.localFrame,scene.durationFrames-1);break;}start+=scene.durationFrames;}
  }
 }
 return normalizeProject({...project,scenes,timingMode:mode,fixedFrames:mode==="fixed"?target:null,cover:total?{...project.cover,frame}:{type:"frame",frame:null}});
}
// Explicit, atomic reset of the complete timeline, including title cards.
// Media, their metadata, project settings and shared source data are retained.
export function clearScenes(raw){
 const p=normalizeProject(raw),{bookends,...rest}=p;
 return normalizeProject({...rest,scenes:[],timingMode:"flexible",fixedFrames:null,cover:{type:"frame",frame:null}});
}
export function editScene(raw,id,action){
 const p=normalizeProject(raw),i=p.scenes.findIndex(s=>s.id===id);
 if(i<0)throw Error("Szene nicht gefunden.");
 const scenes=[...p.scenes],s=scenes[i],protectedIds=new Set([id]);
 switch(action.type){
  case "move":{
   if(![-1,1].includes(action.delta))throw Error("Ungültige Sortierung.");
   const j=i+action.delta;if(j<0||j>=scenes.length)return p;[scenes[i],scenes[j]]=[scenes[j],scenes[i]];break;
  }
  case "move-to":{
   const j=scenes.findIndex(x=>x.id===action.targetId);if(j<0)throw Error("Zielszene nicht gefunden.");if(i===j)return p;
   scenes.splice(i,1);scenes.splice(j,0,s);break;
  }
  case "duplicate":scenes.splice(i+1,0,{...s,id:action.newId,locked:false});protectedIds.add(action.newId);break;
  case "replace":{
   const slot=action.slot,old=p.media.find(m=>m.id===s.mediaRefs[slot]),next=p.media.find(m=>m.id===action.mediaId);
   if(!Number.isSafeInteger(slot)||!old||!next||old.kind!==next.kind)throw Error("Nur Medien desselben Typs können ausgetauscht werden.");
   if(old.id===next.id)return p;
   if(s.mediaRefs.includes(next.id))throw Error("Medium ist bereits in dieser Collage enthalten.");
   if(s.trim&&s.trim.endFrameExclusive>next.sourceFrames)throw Error("Ersatzclip ist für den vorhandenen Ausschnitt zu kurz.");
   if(s.originalAudioEnabled&&!next.hasAudio)throw Error("Ersatzclip besitzt keinen Originalton.");
   const mediaRefs=[...s.mediaRefs];mediaRefs[slot]=next.id;
   scenes[i]={...s,mediaRefs,manualOverrides:[...new Set([...s.manualOverrides,"media"])]};break;
  }
  case "sound":{const {soundEffect:old,...rest}=s;const effect=action.effect??null;if(JSON.stringify(old??null)===JSON.stringify(effect))return p;scenes[i]={...rest,...(effect?{soundEffect:effect}:{}),manualOverrides:[...new Set([...s.manualOverrides,"audio"])]};break;}
  case "text":{
   scenes[i]={...s,textOverlays:action.overlays,manualOverrides:[...new Set([...s.manualOverrides,"text"])]};break;
  }
  case "data-text":{
   if(!s.dataView)throw Error("Textfelder sind nur in Datenszenen verfügbar.");
   const dataTexts={...(s.dataTexts??{})};
   if(action.value===null)delete dataTexts[action.key];else dataTexts[action.key]=action.value;
   const {dataTexts:previous,...rest}=s;
   scenes[i]={...rest,...(Object.keys(dataTexts).length?{dataTexts}:{}),manualOverrides:[...new Set([...s.manualOverrides,"text"])]};break;
  }
  case "remove":scenes.splice(i,1);break;
  case "toggle":scenes[i]={...s,enabled:!s.enabled};break;
  case "lock":scenes[i]={...s,locked:!s.locked};break;
  case "data-settings":{if(!s.dataView)throw Error("Keine Datenszene.");const durationFrames=action.durationFrames,transitionOut={type:action.transition??s.transitionOut.type},dataView=action.dataView??s.dataView;const overrides=new Set(s.manualOverrides);if(durationFrames!==s.durationFrames)overrides.add("duration");if(transitionOut.type!==s.transitionOut.type)overrides.add("transition");scenes[i]={...s,durationFrames,transitionOut,dataView,manualOverrides:[...overrides]};break;}
  case "settings":{
   const d=action.durationFrames;if(!Number.isSafeInteger(d)||d<1||d>MAX_FRAMES)throw Error("Ungültige Szenendauer.");
   const m=p.media.find(m=>m.id===s.mediaRefs[0]);
   const start=action.trimStart??s.trim?.startFrame;
   if(s.trim&&(!Number.isSafeInteger(start)||start<0))throw Error("Ungültiger Trim-Start.");
   const trim=s.trim?{startFrame:start,endFrameExclusive:start+d}:null;
   if(trim&&trim.endFrameExclusive>m.sourceFrames)throw Error("Szenendauer überschreitet den Videoclip.");
   const layout={type:action.layout,focusX:action.focusX??s.layout.focusX,focusY:action.focusY??s.layout.focusY,...((action.zoom??s.layout.zoom??1)===1?{}:{zoom:action.zoom??s.layout.zoom}),...(action.layout==="contain"&&(action.background??s.layout.background)==="blur"?{background:"blur"}:{}),...((action.composition??s.layout.composition??"full")!=="full"?{composition:action.composition??s.layout.composition}:{}),...((action.mask??s.layout.mask??"none")!=="none"?{mask:action.mask??s.layout.mask}:{}),...((action.motionBlur??s.layout.motionBlur??false)?{motionBlur:true}:{})},depthIntensity=action.motionType==="parallax"?(action.depthIntensity??(s.motion.type==="parallax"&&s.motion.depthIntensity!==undefined?s.motion.depthIntensity:action.intensity)):null,motion={type:action.motionType,direction:action.direction,intensity:action.intensity,...(action.motionType==="parallax"&&depthIntensity!==action.intensity?{depthIntensity}:{}),...((action.curve??s.motion.curve??"smooth")==="smooth"?{}:{curve:action.curve??s.motion.curve})};
   const transitionOut={type:action.transition??s.transitionOut.type};
   const overrides=new Set(s.manualOverrides);
   if(d!==s.durationFrames)overrides.add("duration");
   if(JSON.stringify(trim)!==JSON.stringify(s.trim))overrides.add("trim");
   const originalAudioEnabled=action.originalAudioEnabled??s.originalAudioEnabled,audioSettings=action.audioSettings??s.audioSettings;
   if(originalAudioEnabled!==s.originalAudioEnabled||JSON.stringify(audioSettings??DEFAULT_AUDIO)!==JSON.stringify(s.audioSettings??DEFAULT_AUDIO))overrides.add("audio");
   if(JSON.stringify(layout)!==JSON.stringify(s.layout))overrides.add("layout");
   if(JSON.stringify(motion)!==JSON.stringify(s.motion))overrides.add("motion");
   if(transitionOut.type!==s.transitionOut.type)overrides.add("transition");
   scenes[i]={...s,durationFrames:d,trim,layout,motion,transitionOut,originalAudioEnabled,...(audioSettings?{audioSettings}:{}),manualOverrides:[...overrides]};break;
  }
  default:throw Error("Unbekannte Szenenaktion.");
 }
 return withScenes(p,scenes,{protectedIds});
}

export function setTiming(raw,mode,target=null){
 const p=normalizeProject(raw);
 if(mode==="flexible")return withScenes(p,p.scenes,{mode,target:null});
 if(mode!=="fixed"||!Number.isSafeInteger(target)||target<1||target>MAX_FRAMES)throw Error("Ungültige feste Gesamtlänge.");
 return withScenes(p,p.scenes,{mode,target});
}
export function appendScene(raw,scene){
 const p=normalizeProject(raw);
 return withScenes(p,[...p.scenes,scene],{protectedIds:new Set([scene.id])});
}
// Regeneration changes only automatic motion fields. Locked, disabled and
// manually overridden scenes are unchanged, including their other properties.
export function regenerateMotion(raw,id=null){
 const p=normalizeProject(raw),cfg=templateProfile(p.template.id,p.template.version),byId=new Map(p.media.map(m=>[m.id,m]));
 if(id!==null&&!p.scenes.some(s=>s.id===id))throw Error("Szene nicht gefunden.");
 let changed=0;
 const scenes=p.scenes.map(s=>{
  if((id!==null&&s.id!==id)||s.locked||!s.enabled||s.dataView||s.manualOverrides.includes("motion")||s.mediaRefs.some(m=>byId.get(m).kind==="video"))return s;
  const options=cfg.motion.filter(([type])=>!["parallax","rotate"].includes(type)||s.mediaRefs.length===1).filter(([type])=>type!=="split"||s.mediaRefs.length>1).filter(([type])=>type!=="parallax"||(s.layout.type==="cover"&&(s.layout.zoom??1)===1&&!s.layout.composition&&!s.layout.mask&&!s.layout.motionBlur));
  if(!options.length)return s;
  const i=options.findIndex(([type,direction])=>s.motion.type===type&&s.motion.direction===direction);
  const [type,direction]=options[(i+1)%options.length],motion={type,direction,intensity:type==="none"?0:cfg.intensity};
  if(JSON.stringify(motion)===JSON.stringify(s.motion))return s;
  changed++;return {...s,motion};
 });
 return {project:withScenes(p,scenes),changed};
}

export function setGlobalMotion(raw,value){
 const p=normalizeProject(raw);return normalizeProject({...p,globalMotionIntensity:value});
}
export function cropEligible(project,scene,{explicit=false}={}){
 const m=project.media.find(m=>m.id===scene.mediaRefs[0]);
 return scene.enabled&&!scene.locked&&scene.mediaRefs.length===1&&m?.kind==="image"&&scene.motion.type!=="parallax"&&!scene.layout.composition&&!scene.layout.mask&&!scene.layout.motionBlur&&(explicit||!scene.manualOverrides.some(k=>k==="layout"||k==="motion"));
}


// Keep scene order, frame allocations, source trims, covers, text and all
// manual fields. Only still-to-still automatic transition boundaries rotate.
const TRANSITION_CYCLES=Object.freeze({
 "dynamic-sports":Object.freeze(["cut","slide","zoom","wipe"]),
 "documentary":Object.freeze(["cut","crossfade"]),
 "photo-collage":Object.freeze(["cut","wipe","slide","crossfade"]),
 "cinematic-parallax":Object.freeze(["cut","crossfade","slide"]),
 "editorial":Object.freeze(["cut","crossfade","wipe"]),
 "product-showcase":Object.freeze(["cut","motion-blur","zoom"]),
 "data-motion":Object.freeze(["cut","crossfade","slide"])
});
export function regenerateTransitions(raw,id=null){
 const p=normalizeProject(raw),cycle=TRANSITION_CYCLES[p.template.id],enabled=p.scenes.filter(s=>s.enabled),nextById=new Map(enabled.slice(0,-1).map((s,i)=>[s.id,enabled[i+1]]));
 if(id!==null&&!p.scenes.some(s=>s.id===id))throw Error("Szene nicht gefunden.");
 let changed=0;
 const scenes=p.scenes.map(s=>{
  if((id!==null&&s.id!==id)||!s.enabled||s.locked||s.manualOverrides.includes("transition"))return s;
  const next=nextById.get(s.id);
  if(!next||s.durationFrames<6||s.trim||next.trim||s.dataView||next.dataView)return s;
  // Do not change the first displayed image of a locked incoming scene.
  if(next.locked)return s;
  const type=cycle[(cycle.indexOf(s.transitionOut.type)+1)%cycle.length];
  if(type===s.transitionOut.type)return s;
  changed++;return {...s,transitionOut:{type}};
 });
 return {project:withScenes(p,scenes),changed};
}
export function regenerateStaging(raw,id=null){
 const motion=regenerateMotion(raw,id),transition=regenerateTransitions(motion.project,id);
 return {project:transition.project,motions:motion.changed,transitions:transition.changed};
}


// The library order is the source order for future drafts, never a scene edit.
export function reorderDraftMedia(raw,id,targetId){
 const p=normalizeProject(raw);if(p.scenes.length)throw Error("Medienreihenfolge nur vor der Szenenerstellung ändern.");
 const from=p.media.findIndex(m=>m.id===id),to=p.media.findIndex(m=>m.id===targetId);
 if(from<0||to<0)throw Error("Medium nicht gefunden.");
 const media=p.media.slice();media.splice(to,0,media.splice(from,1)[0]);return normalizeProject({...p,media});
}
export function selectDraftTemplate(raw,id){
 const p=normalizeProject(raw);if(p.scenes.length)throw Error("Template nur vor der Szenenerstellung wechseln.");
 if(id===p.template.id)return p;
 templateProfile(id,2);return normalizeProject({...p,template:{id,version:2}});
}


// Batch is one normalization/rebalance; no partially applied scene changes.
export function editScenes(raw,ids,action){
 const p=normalizeProject(raw),selected=new Set(ids);
 if(!Array.isArray(ids)||!ids.length||selected.size!==ids.length||ids.some(id=>!p.scenes.some(s=>s.id===id)))throw Error("Ungültige Szenenauswahl.");
 if(p.scenes.some(s=>selected.has(s.id)&&s.locked))throw Error("Gesperrte Szenen zuerst entsperren.");
 if(action.type==="photo"){
  if(p.scenes.some(s=>selected.has(s.id)&&s.dataView))throw Error("Bildoptimierung nicht für Datenszenen.");
  const media=new Set(p.scenes.filter(s=>selected.has(s.id)).flatMap(s=>s.mediaRefs));
  if([...media].some(id=>p.media.find(m=>m.id===id)?.kind!=="image"))throw Error("Bildoptimierung nur für Fotoszenen.");
  if(p.scenes.some(s=>!selected.has(s.id)&&s.mediaRefs.some(id=>media.has(id))))throw Error("Ein Foto wird auch in einer nicht ausgewählten Szene verwendet. Bitte alle betreffenden Szenen auswählen.");
  let next=p;for(const id of media)next=setPhotoSettings(next,id,action.settings);return normalizeProject(next);
 }
 const scenes=p.scenes.map(s=>{
  if(!selected.has(s.id))return s;const overrides=new Set(s.manualOverrides);let change;
  switch(action.type){
   case "duration":{
    const n=action.frames;if(!Number.isSafeInteger(n)||n<1||n>MAX_FRAMES)throw Error("Ungültige Szenendauer.");
    if(s.trim&&s.trim.startFrame+n>p.media.find(m=>m.id===s.mediaRefs[0]).sourceFrames)throw Error("Szenendauer überschreitet einen Videoclip.");
    if(n===s.durationFrames)return s;
    overrides.add("duration");if(s.trim)overrides.add("trim");change={durationFrames:n,trim:s.trim?{startFrame:s.trim.startFrame,endFrameExclusive:s.trim.startFrame+n}:null};break;
   }
   case "motion":{
    if((s.trim||s.dataView)&&action.motion.type!=="none")throw Error("Stapelanimation nur für Fotos; Videos können stumm in ihrer Bewegung bleiben.");
    if(action.motion.type==="parallax"&&s.layout.type!=="cover")throw Error("Parallax benötigt Vollbild.");
    change={motion:action.motion};if(JSON.stringify(change.motion)===JSON.stringify(s.motion))return s;overrides.add("motion");break;
   }
   case "transition":if(action.transition===s.transitionOut.type)return s;change={transitionOut:{type:action.transition}};overrides.add("transition");break;
   default:throw Error("Unbekannte Mehrfachbearbeitung.");
  }
  return {...s,...change,manualOverrides:[...overrides]};
 });
 return withScenes(p,scenes,{protectedIds:selected});
}


// Full regeneration keeps the existing scene grouping/order and media,
// all manual fields, text, disabled/locked scenes, and audio. Fixed timing
// remains exact; flexible timing changes only automatic still durations.
export function regenerateArrangement(raw,id=null){
 const p=normalizeProject(raw);if(id!==null&&!p.scenes.some(s=>s.id===id))throw Error("Szene nicht gefunden.");
 const cfg=templateProfile(p.template.id,p.template.version),eligible=s=>(id===null||s.id===id)&&s.enabled&&!s.locked;
 let q=regenerateStaging(p,id).project;
 const scenes=q.scenes.map(s=>{
  if(!eligible(s)||s.trim||s.dataView)return s;
  let next=s;
  if(!s.manualOverrides.includes("layout")&&s.mediaRefs.length===1&&s.motion.type!=="parallax"){
   const type=s.layout.type==="cover"?"contain":"cover";
   const {background,...layout}=s.layout;
   next={...next,layout:{...layout,type,...(type==="contain"&&background?{background}:{})}};
  }
  if(p.timingMode==="flexible"&&!s.manualOverrides.some(k=>k==="duration"||k==="trim")){
   const typical=cfg.photoFrames,target=s.durationFrames<typical?typical:Math.max(15,Math.round(typical*.8));
   next={...next,durationFrames:target};
  }
  return next;
 });
 q=withScenes(p,scenes,{protectedIds:new Set(scenes.map(s=>s.id))});
 return {project:q,changed:q.scenes.filter((s,i)=>JSON.stringify(s)!==JSON.stringify(p.scenes[i])).length};
}
