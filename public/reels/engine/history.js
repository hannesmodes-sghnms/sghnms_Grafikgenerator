// Bounded local metadata history. Binary originals/depth never enter snapshots.
import {normalizeProject} from "./project.js";
export const HISTORY_LIMIT=30,HISTORY_CHAR_LIMIT=2*1024*1024;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const signature=p=>JSON.stringify([...p.media].sort((a,b)=>a.id.localeCompare(b.id)));
const empty=()=>({past:[],future:[]});
export function readHistory(raw){
 if(raw==null)return empty();
 if(!Array.isArray(raw.past)||!Array.isArray(raw.future)||raw.past.length+raw.future.length>HISTORY_LIMIT)throw Error("Ungültige lokale Historie.");
 let length=0;const copy=items=>items.map(e=>{if(typeof e?.project!=="string"||typeof e.label!=="string"||e.label.length>120)throw Error("Ungültiger Historieneintrag.");length+=e.project.length;return {project:e.project,label:e.label};});
 const result={past:copy(raw.past),future:copy(raw.future)};if(length>HISTORY_CHAR_LIMIT)throw Error("Lokale Historie überschreitet das Limit.");return result;
}
function bounded(h){
 const length=()=>[...h.past,...h.future].reduce((n,e)=>n+e.project.length,0);
 while(h.past.length+h.future.length>HISTORY_LIMIT||length()>HISTORY_CHAR_LIMIT){
  // Drop the farthest undo first, then the farthest redo.
  if(h.past.length)h.past.shift();else h.future.shift();
 }
 return h;
}
function label(a,b){
 const changes=[];
 if(a.title!==b.title)changes.push("Titel");
 if(!equal(a.template,b.template))changes.push("Template");
 if(!equal(a.media,b.media))changes.push("Medienreihenfolge");
 if(!equal(a.mediaAnnotations,b.mediaAnnotations))changes.push("Medienbeschriftung");
 if(!equal(a.dataSnapshot,b.dataSnapshot))changes.push("Eingefrorener Datenstand");
 if(!equal(a.scenes,b.scenes)){
  if(a.scenes.length!==b.scenes.length)changes.push("Szenen / Entwurf");
  else if(!equal(a.scenes.map(s=>s.id),b.scenes.map(s=>s.id)))changes.push("Szenenreihenfolge");
  else changes.push("Szeneneinstellungen");
 }
 if(a.timingMode!==b.timingMode||a.fixedFrames!==b.fixedFrames)changes.push("Gesamtlänge");
 if(a.globalMotionIntensity!==b.globalMotionIntensity)changes.push("Bewegungsintensität");
 if(!equal(a.photoDefaults,b.photoDefaults)||!equal(a.photoOverrides,b.photoOverrides))changes.push("Bildoptimierung");
 if(!equal(a.cover,b.cover))changes.push("Cover");
 if(!equal(a.branding,b.branding))changes.push("Branding");
 if(!equal(a.bookends,b.bookends))changes.push("Intro / Outro");
 if(!equal(a.output,b.output))changes.push("Exportprofil");
 return (changes.join(" · ")||"Projekteinstellungen").slice(0,120);
}
export function recordHistory(before,after,raw){
 const a=normalizeProject(before),b=normalizeProject(after),h=readHistory(raw);
 if(a.projectId!==b.projectId||signature(a)!==signature(b))return empty();
 if(equal(a,b))return h;
 return bounded({past:[...h.past,{project:JSON.stringify(a),label:label(a,b)}],future:[]});
}
export function moveHistory(current,raw,direction,count=1){
 let project=normalizeProject(current),h=readHistory(raw);
 if(!["undo","redo"].includes(direction)||!Number.isSafeInteger(count)||count<1)throw Error("Ungültige Historienaktion.");
 const from=direction==="undo"?h.past:h.future,to=direction==="undo"?h.future:h.past;
 if(count>from.length)throw Error("Historieneintrag nicht verfügbar.");
 for(let i=0;i<count;i++){
  const entry=from.pop(),next=normalizeProject(JSON.parse(entry.project));
  if(next.projectId!==project.projectId||signature(next)!==signature(project))throw Error("Historie passt nicht zu den vorhandenen Originalmedien.");
  to.push({project:JSON.stringify(project),label:entry.label});project=next;
 }
 return {project,history:bounded(h)};
}
