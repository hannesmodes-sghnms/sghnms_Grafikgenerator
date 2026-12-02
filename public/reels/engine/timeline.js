import {normalizeProject,FPS} from "./project.js";
// Half-open intervals [startFrame,endFrameExclusive); disabled scenes consume no frames.
// Build once per project revision, reuse for every preview/export frame.
export function compileTimeline(project){
 const p=normalizeProject(project),entries=[];let totalFrames=0;
 const hasContent=p.scenes.some(s=>s.enabled);
 const addBookend=kind=>{
  const card=p.bookends?.[kind];
  if(!hasContent||!card)return;
  const startFrame=totalFrames;
  totalFrames+=card.frames;
  entries.push(Object.freeze({sceneId:"__bookend:"+kind,startFrame,endFrameExclusive:totalFrames,durationFrames:card.frames,sourceStartFrame:null,bookend:kind}));
 };
 addBookend("intro");
 for(const scene of p.scenes){if(!scene.enabled)continue;const startFrame=totalFrames;totalFrames+=scene.durationFrames;entries.push(Object.freeze({sceneId:scene.id,startFrame,endFrameExclusive:totalFrames,durationFrames:scene.durationFrames,sourceStartFrame:scene.trim?.startFrame??null}));}
 addBookend("outro");
 return Object.freeze({fps:FPS,totalFrames,durationSeconds:totalFrames/FPS,entries:Object.freeze(entries)});
}
export function frameAt(timeline,frame){
 if(!Number.isSafeInteger(frame)||frame<0||frame>=timeline.totalFrames)throw Error("Frame outside timeline");
 let lo=0,hi=timeline.entries.length-1;
 while(lo<=hi){const mid=(lo+hi)>>1,e=timeline.entries[mid];if(frame<e.startFrame)hi=mid-1;else if(frame>=e.endFrameExclusive)lo=mid+1;else{const localFrame=frame-e.startFrame;return {sceneId:e.sceneId,frame,localFrame,phase:e.durationFrames===1?0:localFrame/(e.durationFrames-1),sourceFrame:e.sourceStartFrame===null?null:e.sourceStartFrame+localFrame,timestampSeconds:frame/FPS,...(e.bookend?{bookend:e.bookend}:{})};}}
 throw Error("Invalid compiled timeline");
}
