import {FPS} from "../encoding/core.js";
export const PHOTO_FRAMES=3*FPS;
export const MAX_CLIP_FRAMES=10*FPS;
export function availableFrames(first,end){
  if(!Number.isFinite(first)||!Number.isFinite(end)||end<=first)throw Error("Ungültige Zeitstempel im Video.");
  return Math.floor((end-first)*FPS+1e-6);
}
export function clipPlan(first,end,startFrame,clipFrames){
  const total=availableFrames(first,end);
  if(!Number.isSafeInteger(startFrame)||!Number.isSafeInteger(clipFrames)||startFrame<0||clipFrames<FPS||clipFrames>MAX_CLIP_FRAMES||startFrame+clipFrames>total)throw Error("Ungültiger Videoausschnitt (1–10 Sekunden).");
  const frames=2*PHOTO_FRAMES+clipFrames;
  return {first,end,startFrame,clipFrames,frames,seconds:frames/FPS,
    startSeconds:startFrame/FPS,clipSeconds:clipFrames/FPS,
    sourceStart:first+startFrame/FPS,sourceEnd:first+(startFrame+clipFrames)/FPS};
}
export function sceneAt(index,plan){
  if(!Number.isInteger(index)||index<0||index>=plan.frames)throw Error("Ungültiger Timeline-Frame.");
  if(index<PHOTO_FRAMES)return {kind:"photo",index:0,progress:index/(PHOTO_FRAMES-1)};
  const clipIndex=index-PHOTO_FRAMES;
  if(clipIndex<plan.clipFrames)return {kind:"video",index:clipIndex,timestamp:plan.sourceStart+clipIndex/FPS};
  return {kind:"photo",index:1,progress:(clipIndex-plan.clipFrames)/(PHOTO_FRAMES-1)};
}
export function* clipTimestamps(plan){for(let i=0;i<plan.clipFrames;i++)yield plan.sourceStart+i/FPS;}
