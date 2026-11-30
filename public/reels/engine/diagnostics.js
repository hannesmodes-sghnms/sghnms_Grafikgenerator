// Deliberate allowlist: no original media, project titles, IDs, filenames,
// text overlays, URL, stack, user agent or free-text errors in shareable JSON.
const numbers=(obj,keys)=>Object.fromEntries(keys.filter(k=>Number.isFinite(obj?.[k])).map(k=>[k,obj[k]]));
const flags=(obj,keys)=>Object.fromEntries(keys.filter(k=>typeof obj?.[k]==="boolean").map(k=>[k,obj[k]]));
export function exportDiagnostic(run){
 const status=["preparing","running","failed","cancelled","deterministic-output"].includes(run?.status)?run.status:"unknown";
 const stage=["capability","depth","render","bundle","complete"].includes(run?.stage)?run.stage:"unknown";
 return {version:1,status,stage,codec:["hevc","avc"].includes(run?.kind)?run.kind:null,quality:["compact","standard","high"].includes(run?.quality)?run.quality:null,
  ...numbers(run,["framesTarget","framesSubmitted","secondsTarget","drawnFrames","videoFrames","parallaxFrames","transitionFrames","targetBitrate","bytes","renderMs","validationMs","audioPreparationMs","depthPreparationMs","capabilityMs","wallMs"]),
  ...flags(run,["trackValidated","audioValidated"]),
  support:flags(run?.capability,["video","alternateSupported","audioRequired","audioSupported"]),
  encoderTiming:numbers(run?.encoderTiming,["outputStartMs","aacSubmitMs","drawMs","videoSubmitMs","yieldMs","finalizeMs"]),
  rendererTiming:numbers(run?.rendererTiming,["setupMs","sceneOpenMs","sceneOpens","videoSampleMs","parallaxSubmitCompositeMs","paint2dMs","textMs","transitionMs","brandMs"]),
  track:numbers(run?.track,["width","height","duration","packetCount","averagePacketRate","averageBitrate"]),
  trackChecks:flags(run?.track,["timestampsMatch","canDecode"])}; 
}
