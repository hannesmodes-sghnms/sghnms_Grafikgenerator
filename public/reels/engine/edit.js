import {normalizeProject,MAX_FRAMES} from "./project.js";
import {compileTimeline,frameAt} from "./timeline.js";
function withScenes(project,scenes){
 const total=scenes.reduce((n,s)=>n+(s.enabled?s.durationFrames:0),0),old=compileTimeline(project);
 // Preserve selected cover's scene and local frame whenever that scene survives.
 let frame=total?Math.min(project.cover.frame??0,total-1):null;
 if(total&&old.totalFrames&&project.cover.frame!==null){
  const at=frameAt(old,project.cover.frame);let start=0;
  for(const s of scenes){if(!s.enabled)continue;if(s.id===at.sceneId){frame=start+Math.min(at.localFrame,s.durationFrames-1);break;}start+=s.durationFrames;}
 }
 return normalizeProject({...project,scenes,cover:{type:"frame",frame}});
}
export function editScene(raw,id,action){
 const p=normalizeProject(raw),i=p.scenes.findIndex(s=>s.id===id);
 if(i<0)throw Error("Szene nicht gefunden.");
 const scenes=[...p.scenes],s=scenes[i];
 switch(action.type){
  case "move":{
   if(![-1,1].includes(action.delta))throw Error("Ungültige Sortierung.");
   const j=i+action.delta;if(j<0||j>=scenes.length)return p;[scenes[i],scenes[j]]=[scenes[j],scenes[i]];break;
  }
  case "duplicate":scenes.splice(i+1,0,{...s,id:action.newId,locked:false});break;
  case "remove":scenes.splice(i,1);break;
  case "toggle":scenes[i]={...s,enabled:!s.enabled};break;
  case "lock":scenes[i]={...s,locked:!s.locked};break;
  case "settings":{
   const d=action.durationFrames;if(!Number.isSafeInteger(d)||d<1||d>MAX_FRAMES)throw Error("Ungültige Szenendauer.");
   const m=p.media.find(m=>m.id===s.mediaRefs[0]);
   const trim=s.trim?{startFrame:s.trim.startFrame,endFrameExclusive:s.trim.startFrame+d}:null;
   if(trim&&trim.endFrameExclusive>m.sourceFrames)throw Error("Szenendauer überschreitet den Videoclip.");
   const layout={...s.layout,type:action.layout},motion={type:action.motionType,direction:action.direction,intensity:action.intensity};
   const overrides=new Set(s.manualOverrides);
   if(d!==s.durationFrames){overrides.add("duration");if(trim)overrides.add("trim");}
   if(layout.type!==s.layout.type)overrides.add("layout");
   if(JSON.stringify(motion)!==JSON.stringify(s.motion))overrides.add("motion");
   scenes[i]={...s,durationFrames:d,trim,layout,motion,manualOverrides:[...overrides]};break;
  }
  default:throw Error("Unbekannte Szenenaktion.");
 }
 return withScenes(p,scenes);
}
