// Use the existing anonymous person detector geometry; no identity or boxes persisted.
import {normalizeProject} from "./project.js";
import {personPlan} from "../../reel-poc/crop/person-core.js";
export function cropEligible(project,scene,{explicit=false}={}){
 const m=project.media.find(m=>m.id===scene.mediaRefs[0]);
 return scene.enabled&&!scene.locked&&scene.mediaRefs.length===1&&m?.kind==="image"&&scene.motion.type!=="parallax"&&(explicit||!scene.manualOverrides.some(k=>k==="layout"||k==="motion"));
}
export function recommendCrop(media,boxes){
 if(media.kind!=="image"||!Array.isArray(boxes))throw Error("Motivanalyse benötigt ein Foto.");
 const aspect=9/16,axis=media.width/media.height>=aspect?"x":"y";
 const fraction=axis==="x"?media.height*aspect/media.width:media.width/aspect/media.height;
 const plan=personPlan(boxes,axis,Math.min(1,fraction));
 const cover=plan.recommendation==="cover";
 return {layout:{type:cover?"cover":"contain",focusX:cover&&axis==="x"?plan.position:.5,focusY:cover&&axis==="y"?plan.position:.5},motion:{type:"none",direction:"none",intensity:0},personCount:plan.regionCount,reason:plan.reason};
}
export function applyCrop(raw,id,boxes,{explicit=false}={}){
 const p=normalizeProject(raw),s=p.scenes.find(s=>s.id===id);
 if(!s||!cropEligible(p,s,{explicit}))throw Error("Szene für Smart Crop nicht verfügbar. Einzelnes ungesperrtes Foto ohne 3D-Effekt erforderlich.");
 const m=p.media.find(m=>m.id===s.mediaRefs[0]),r=recommendCrop(m,boxes);
 // The applied crop is an explicitly accepted edit. Protect it against
 // subsequent automatic motion regeneration; manual edits remain possible.
 const scene={...s,layout:r.layout,motion:r.motion,manualOverrides:[...new Set([...s.manualOverrides,"layout","motion"])]};
 return {project:normalizeProject({...p,scenes:p.scenes.map(x=>x.id===id?scene:x)}),personCount:r.personCount,reason:r.reason,layout:r.layout.type};
}
