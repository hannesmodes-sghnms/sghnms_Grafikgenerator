// Canonical audio clock: 48 kHz, exactly 1600 samples per 30 fps frame.
import {normalizeProject,FPS,DEFAULT_AUDIO} from "./project.js";
import {compileTimeline} from "./timeline.js";
export const AUDIO_RATE=48000,SAMPLES_PER_FRAME=AUDIO_RATE/FPS;
export function audioPlan(raw){
 const p=normalizeProject(raw),timeline=compileTimeline(p),scenes=new Map(p.scenes.map(s=>[s.id,s]));
 const entries=timeline.entries.filter(e=>scenes.get(e.sceneId).originalAudioEnabled).map(e=>{
  const s=scenes.get(e.sceneId),a=s.audioSettings??DEFAULT_AUDIO;
  return {sceneId:s.id,mediaId:s.mediaRefs[0],sourceStartFrame:s.trim.startFrame,sourceEndFrameExclusive:s.trim.endFrameExclusive,offset:e.startFrame*SAMPLES_PER_FRAME,length:e.durationFrames*SAMPLES_PER_FRAME,...a};
 });
 return {length:timeline.totalFrames*SAMPLES_PER_FRAME,entries};
}
export function audioGain(i,entry){
 const fadeIn=Math.min(entry.fadeInFrames*SAMPLES_PER_FRAME,Math.floor(entry.length/2)),fadeOut=Math.min(entry.fadeOutFrames*SAMPLES_PER_FRAME,Math.floor(entry.length/2));
 return entry.volume*Math.max(0,Math.min(1,fadeIn?i/fadeIn:1,fadeOut?(entry.length-1-i)/fadeOut:1));
}
// Map each native decoded chunk to exact output sample intervals. Interpolate
// locally at 44.1k, hold the last sample at a packet edge; no accumulated drift.
export function copyResampled(planes,sources,rate,timestamp,sourceStart,entry){
 if(![44100,48000].includes(rate)||!Number.isFinite(timestamp)||!Number.isFinite(sourceStart)||![1,2].includes(sources.length)||planes.length!==2||!sources[0]?.length||sources.some(s=>s.length!==sources[0].length)||!Number.isSafeInteger(entry.offset)||!Number.isSafeInteger(entry.length)||entry.offset<0||entry.length<1||planes.some(p=>entry.offset+entry.length>p.length))throw Error("Ungültige Audio-Samples.");
 const relative=Math.round((timestamp-sourceStart)*rate),length=sources[0].length,ratio=AUDIO_RATE/rate;
 const from=Math.max(0,Math.ceil(relative*ratio-1e-8)),to=Math.min(entry.length,Math.ceil((relative+length)*ratio-1e-8));
 for(let j=from;j<to;j++){
  const t=Math.max(0,Math.min(length-1,j/ratio-relative)),i=Math.floor(t),k=Math.min(i+1,length-1),f=t-i,g=audioGain(j,entry);
  for(let c=0;c<2;c++){const s=sources[Math.min(c,sources.length-1)],v=(s[i]*(1-f)+s[k]*f)*g;if(!Number.isFinite(v))throw Error("Nicht-endliche PCM-Daten.");planes[c][entry.offset+j]=Math.max(-1,Math.min(1,v));}
 }
 return Math.max(0,to-from);
}
