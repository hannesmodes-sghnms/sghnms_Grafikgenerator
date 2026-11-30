import {WIDTH,HEIGHT,FPS,SECONDS,CODECS,inspectMp4} from "./core.js";
import {expectedFramesMatch,assessTrack,exportTiming} from "./deterministic-core.js";

import {assessAudio} from "../mixed/audio-core.js";

const VERSION="1.66.5";
const yieldUi=()=>new Promise(resolve=>setTimeout(resolve,0));

export async function encodeDeterministic({canvas,draw,kind,cancelled,progress,run,seconds=SECONDS,audioBuffer=null,videoBitrate=null}){
  const {frames}=exportTiming(seconds,FPS);
  run.secondsTarget=seconds;run.framesTarget=frames;
  const mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs");
  const {Output,Mp4OutputFormat,BufferTarget,CanvasSource,Quality,canEncodeVideo,Input,BlobSource,ALL_FORMATS,EncodedPacketSink}=mb;
  run.library="Mediabunny "+VERSION;
  const bitrate=videoBitrate??CODECS[kind].bitrate;if(!Number.isSafeInteger(bitrate)||bitrate<1000000||bitrate>20000000)throw Error("Ungültige Video-Bitrate.");
  run.targetBitrate=bitrate;const quality=new Quality({bitrate});
  const config={codec:kind,quality,keyFrameInterval:2,hardwareAcceleration:"no-preference",latencyMode:"quality"};
  const ensureActive=()=>{if(cancelled())throw new DOMException("Abgebrochen","AbortError");};
  ensureActive();
  run.supported=await canEncodeVideo(kind,{width:WIDTH,height:HEIGHT,frameRate:FPS,quality});
  if(!run.supported)throw Error("Gewählter Codec wird nicht unterstützt; bitte anderen Codec manuell auswählen.");
  ensureActive();
  const target=new BufferTarget();
  const output=new Output({format:new Mp4OutputFormat(),target});
  const source=new CanvasSource(canvas,config);
  output.addVideoTrack(source,{frameRate:FPS});
  let audioSource=null;
  if(audioBuffer){
    const audioQuality=new Quality({bitrate:128000});
    run.audioSupported=await mb.canEncodeAudio("aac",{numberOfChannels:audioBuffer.numberOfChannels,sampleRate:audioBuffer.sampleRate,quality:audioQuality});
    if(!run.audioSupported)throw Error("AAC-Encoding nicht verfügbar; Originalton bitte manuell deaktivieren.");
    ensureActive();
    audioSource=new mb.AudioBufferSource({codec:"aac",quality:audioQuality});
    output.addAudioTrack(audioSource);
  }
  let finalized=false;
  const start=performance.now(),timing={outputStartMs:0,aacSubmitMs:0,drawMs:0,videoSubmitMs:0,yieldMs:0,finalizeMs:0};let tick=start;
  try{
    await output.start();timing.outputStartMs=performance.now()-tick;
    if(audioSource){tick=performance.now();await audioSource.add(audioBuffer);audioSource.close();timing.aacSubmitMs=performance.now()-tick;ensureActive();}
    for(let i=0;i<frames;i++){
      ensureActive();
      tick=performance.now();const drawn=draw(i);
      if(drawn&&typeof drawn.then==="function")await drawn;
      timing.drawMs+=performance.now()-tick;ensureActive();tick=performance.now();
      await source.add(i/FPS,1/FPS,{keyFrame:i%(FPS*2)===0});timing.videoSubmitMs+=performance.now()-tick;
      run.framesSubmitted=i+1;
      progress(i+1,performance.now()-start);
      if(i%8===7){tick=performance.now();await yieldUi();timing.yieldMs+=performance.now()-tick;}
    }
    ensureActive();
    tick=performance.now();await output.finalize();timing.finalizeMs=performance.now()-tick;
    finalized=true;
    run.renderMs=Math.round(performance.now()-start);
    ensureActive();
  }finally{
    run.encoderTiming=Object.fromEntries(Object.entries(timing).map(([k,v])=>[k,Math.round(v)]));
    if(!finalized)await output.cancel().catch(()=>{});
  }
  if(!target.buffer)throw Error("Kein MP4-Buffer erzeugt");
  const buffer=target.buffer instanceof ArrayBuffer?target.buffer:target.buffer.buffer.slice(target.buffer.byteOffset,target.buffer.byteOffset+target.buffer.byteLength);
  run.bytes=buffer.byteLength;
  run.inspection=inspectMp4(buffer,{audioEdit:!!audioBuffer});
  if(!run.inspection.videoCodecs.some(c=>CODECS[kind].prefixes.includes(c)))throw Error("MP4 enthält nicht den gewählten Codec");
  const blob=new Blob([buffer],{type:"video/mp4"});
  const validationStart=performance.now();
  const input=new Input({formats:ALL_FORMATS,source:new BlobSource(blob)});
  try{
    const track=await input.getPrimaryVideoTrack();
    if(!track)throw Error("MP4 enthält keinen Videotrack");
    const stats=await track.computePacketStats();
    const timestamps=[];
    for await(const packet of new EncodedPacketSink(track).packets()){
      ensureActive();
      timestamps.push(packet.timestamp);
    }
    run.track={
      codec:await track.getCodec(),
      codecString:await track.getCodecParameterString(),
      width:await track.getCodedWidth(),
      height:await track.getCodedHeight(),
      duration:await track.computeDuration(),
      firstTimestamp:await track.getFirstTimestamp(),
      packetCount:stats.packetCount,
      averagePacketRate:stats.averagePacketRate,
      averageBitrate:stats.averageBitrate,
      timestampsMatch:expectedFramesMatch(timestamps,FPS,frames),
      canDecode:await track.canDecode()
    };
    run.trackValidated=assessTrack(run.track,kind,{width:WIDTH,height:HEIGHT,fps:FPS,seconds});
    const audioTrack=await input.getPrimaryAudioTrack();
    if(audioBuffer){
      if(!audioTrack)throw Error("Erwartete AAC-Tonspur fehlt.");
      run.audioTrack={codec:await audioTrack.getCodec(),codecString:await audioTrack.getCodecParameterString(),channels:await audioTrack.getNumberOfChannels(),sampleRate:await audioTrack.getSampleRate(),firstTimestamp:await audioTrack.getFirstTimestamp(),endTimestamp:await audioTrack.computeDuration(),canDecode:await audioTrack.canDecode()};
      run.audioTrack.edit=run.inspection.audioEdit;
      run.audioValidated=assessAudio(run.audioTrack,seconds);
    }else if(audioTrack)throw Error("Unerwartete Audiospur im stummen Export.");
    run.validationMs=Math.round(performance.now()-validationStart);
    ensureActive();
    return blob;
  }finally{input.dispose();}
}
