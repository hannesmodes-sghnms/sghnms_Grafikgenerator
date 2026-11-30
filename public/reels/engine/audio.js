import {audioPlan,copyResampled,AUDIO_RATE,mixSoundEffects} from "./audio-core.js";
const active=signal=>{if(signal?.aborted)throw new DOMException("Abgebrochen","AbortError");};
export async function prepareProjectAudio({project,loadOriginal,signal}){
 const plan=audioPlan(project);if(!plan.entries.length&&!plan.effects.length)return {buffer:null,diagnostics:[]};
 active(signal);const started=performance.now(),mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs");
 const buffer=new AudioBuffer({length:plan.length,numberOfChannels:2,sampleRate:AUDIO_RATE}),planes=[buffer.getChannelData(0),buffer.getChannelData(1)],scenes=[];
 for(const entry of plan.entries){
  active(signal);const blob=await loadOriginal(entry.mediaId);active(signal);
  const input=new mb.Input({formats:mb.ALL_FORMATS,source:new mb.BlobSource(blob)});
  try{
   const video=await input.getPrimaryVideoTrack(),track=await input.getPrimaryAudioTrack();
   if(!video||!track||!await track.canDecode())throw Error("Originalton nicht dekodierbar. Bitte manuell deaktivieren.");
   const firstVideo=await video.getFirstTimestamp(),first=await track.getFirstTimestamp(),end=await track.computeDuration(),rate=await track.getSampleRate(),channels=await track.getNumberOfChannels();
   if(![44100,48000].includes(rate)||![1,2].includes(channels))throw Error("Originalton benötigt Mono/Stereo mit 44,1 oder 48 kHz. Bitte manuell deaktivieren.");
   const sourceStart=firstVideo+entry.sourceStartFrame/30,sourceEnd=firstVideo+entry.sourceEndFrameExclusive/30,start=Math.max(first,sourceStart),stop=Math.min(end,sourceEnd);
   if(![firstVideo,first,end].every(Number.isFinite)||!(stop>start))throw Error("Kein Originalton im gewählten Videoausschnitt. Bitte manuell deaktivieren.");
   let copied=0,decoded=0;
   for await(const sample of new mb.AudioSampleSink(track).samples(Math.max(first,start-1),stop)){
    try{
     active(signal);const b=sample.toAudioBuffer();if(b.sampleRate!==rate||b.numberOfChannels!==channels)throw Error("Audioformatwechsel innerhalb des Clips nicht unterstützt.");
     const n=copyResampled(planes,Array.from({length:channels},(_,c)=>b.getChannelData(c)),rate,sample.timestamp,sourceStart,entry);
     if(n){copied+=n;decoded++;}
    }finally{sample.close();}
   }
   active(signal);if(!copied)throw Error("Keine Audio-Samples im gewählten Ausschnitt dekodiert. Bitte manuell deaktivieren.");
   scenes.push({sceneId:entry.sceneId,sourceStart,sourceEnd,offset:entry.offset,length:entry.length,copied,decoded,rate,channels,volume:entry.volume,fadeInFrames:entry.fadeInFrames,fadeOutFrames:entry.fadeOutFrames});
  }finally{input.dispose();}
 }
 active(signal);mixSoundEffects(planes,plan.effects);return {buffer,diagnostics:{sampleRate:AUDIO_RATE,channels:2,samples:plan.length,scenes,effects:plan.effects.map(({type,offset,length,volume,duck})=>({type,offset,length,volume,duck})),preparationMs:Math.round(performance.now()-started)}};
}
