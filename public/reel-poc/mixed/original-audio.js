import {audioLayout,copyAudioChunk} from "./audio-core.js";
export async function prepareOriginalAudio(mb,input,plan,settings,cancelled){
  const active=()=>{if(cancelled())throw new DOMException("Abgebrochen","AbortError");};
  const started=performance.now(),track=await input.getPrimaryAudioTrack();
  if(!track)throw Error("Originalton aktiviert, aber keine Audiospur gefunden. Bitte manuell deaktivieren.");
  const rate=await track.getSampleRate(),channels=await track.getNumberOfChannels(),codec=await track.getCodec();
  if(![1,2].includes(channels))throw Error("PoC unterstützt nur Mono/Stereo.");
  if(!await track.canDecode())throw Error("Originalton kann nicht dekodiert werden.");
  const layout=audioLayout(plan,rate);
  const first=await track.getFirstTimestamp(),end=await track.computeDuration();
  const start=Math.max(layout.sourceStart,first),stop=Math.min(layout.sourceEnd,end);
  if(!(stop>start))throw Error("Keine Audioüberlappung mit dem gewählten Videoausschnitt.");
  const output=new AudioBuffer({length:layout.length,numberOfChannels:channels,sampleRate:rate});
  const planes=Array.from({length:channels},(_,i)=>output.getChannelData(i));
  let decoded=0,copied=0,minTimestamp=null,maxEnd=null;
  // Include any audio sample straddling the cut; clip exact PCM sample indices afterwards.
  const sink=new mb.AudioSampleSink(track);
  const decodeStart=Math.max(first,start-1);
  for await(const sample of sink.samples(decodeStart,stop)){
    try{
      active();
      const b=sample.toAudioBuffer();
      if(b.sampleRate!==rate||b.numberOfChannels!==channels)throw Error("Audioformatwechsel innerhalb des Clips nicht unterstützt.");
      let count=0;
      for(let c=0;c<channels;c++)count=copyAudioChunk(planes[c],b.getChannelData(c),layout,sample.timestamp,settings.volume,settings.fadeSeconds);
      if(count){decoded++;copied+=count;minTimestamp=minTimestamp===null?sample.timestamp:Math.min(minTimestamp,sample.timestamp);maxEnd=maxEnd===null?sample.timestamp+sample.duration:Math.max(maxEnd,sample.timestamp+sample.duration);}
    }finally{sample.close();}
  }
  active();if(!copied)throw Error("Kein Originalton innerhalb des gewählten Ausschnitts dekodiert.");
  return {buffer:output,diagnostics:{sourceCodec:codec,sourceFirst:first,sourceEnd:end,sampleRate:rate,channels,decodedSamples:decoded,copiedFrames:copied,firstCopiedSampleTimestamp:minTimestamp,lastCopiedSampleEnd:maxEnd,timelineFrames:layout.length,clipOffsetFrames:layout.offset,clipFrames:layout.clipLength,volume:settings.volume,fadeSeconds:settings.fadeSeconds,preparationMs:Math.round(performance.now()-started)}};
}
