import {normalizeProject,FPS,MAX_FRAMES} from "./project.js";
import {planTemplate,recommendFrames} from "./templates.js";
const VARIANTS=Object.freeze([
 {id:"balanced",label:"Ausgewogen",pace:1,strength:1,seedOffset:0},
 {id:"compact",label:"Kompakt",pace:.8,strength:1.25,seedOffset:0x55555555},
 {id:"calm",label:"Ruhiger",pace:1.2,strength:.65,seedOffset:0xaaaaaaaa}
].map(Object.freeze));
export function generateDrafts(raw,{targetFrames=null}={}){
 const p=normalizeProject(raw);
 if(p.scenes.length)throw Error("Entwürfe nur für ein Projekt ohne Szenen erstellen. Bestehende Bearbeitungen bleiben geschützt.");
 const recommended=recommendFrames(p);
 // Obtain the canonical grouping first, then compute feasible bounds.
 const base=planTemplate(p,{targetFrames:targetFrames??recommended});
 const byId=new Map(p.media.map(m=>[m.id,m])),scenes=base.project.scenes;
 const lower=Math.max(FPS,p.template.id==="data-motion"&&p.media.length?15+Math.max(FPS,p.media.reduce((n,m)=>n+(m.kind==="video"?Math.min(15,m.sourceFrames):15),0)):0,scenes.reduce((n,s)=>n+(s.trim?Math.min(15,byId.get(s.mediaRefs[0]).sourceFrames):15),0));
 const upper=Math.min(MAX_FRAMES,scenes.reduce((n,s)=>n+(s.trim?Math.min(MAX_FRAMES,byId.get(s.mediaRefs[0]).sourceFrames):MAX_FRAMES),0));
 const signatures=new Map();
 return VARIANTS.map(v=>{
  const seed=(p.seed+v.seedOffset)>>>0,target=targetFrames??Math.max(lower,Math.min(upper,Math.round(recommended*v.pace)));
  const plan=planTemplate({...p,seed,globalMotionIntensity:Math.min(1,p.globalMotionIntensity*v.strength)},{targetFrames:target});
  // Signature ignores seed/metadata and ineffective intensity; never promise
  // distinct rendered content when a short video-only input constrains all plans.
  const signature=JSON.stringify(plan.project.scenes.map(s=>({duration:s.durationFrames,refs:s.mediaRefs,dataView:s.dataView,layout:s.layout,trim:s.trim,transition:s.transitionOut.type,motion:s.motion.type==="none"||plan.project.globalMotionIntensity===0?{type:"none"}:{type:s.motion.type,direction:s.motion.direction,strength:s.motion.intensity*plan.project.globalMotionIntensity}})));
  const equivalentTo=signatures.get(signature)??null;if(!equivalentTo)signatures.set(signature,v.id);
  return {...plan,id:v.id,label:v.label,equivalentTo};
 });
}
