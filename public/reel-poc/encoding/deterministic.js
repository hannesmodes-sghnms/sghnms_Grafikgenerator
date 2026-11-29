import {WIDTH,HEIGHT,FPS,SECONDS,CODECS,inspectMp4} from "./core.js";
import {expectedFramesMatch,assessTrack,exportTiming} from "./deterministic-core.js";

const VERSION="1.66.5";
const yieldUi=()=>new Promise(resolve=>setTimeout(resolve,0));

export async function encodeDeterministic({canvas,draw,kind,cancelled,progress,run,seconds=SECONDS}){
  const {frames}=exportTiming(seconds,FPS);
  run.secondsTarget=seconds;run.framesTarget=frames;
  const mb=await import("../../vendor/mediabunny/1.66.5/mediabunny.min.mjs");
  const {Output,Mp4OutputFormat,BufferTarget,CanvasSource,Quality,canEncodeVideo,Input,BlobSource,ALL_FORMATS,EncodedPacketSink}=mb;
  run.library="Mediabunny "+VERSION;
  const quality=new Quality({bitrate:CODECS[kind].bitrate});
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
  let finalized=false;
  const start=performance.now();
  try{
    await output.start();
    for(let i=0;i<frames;i++){
      ensureActive();
      const drawn=draw(i);
      if(drawn&&typeof drawn.then==="function")await drawn;
      ensureActive();
      await source.add(i/FPS,1/FPS,{keyFrame:i%(FPS*2)===0});
      run.framesSubmitted=i+1;
      progress(i+1,performance.now()-start);
      if(i%8===7)await yieldUi();
    }
    ensureActive();
    await output.finalize();
    finalized=true;
    run.renderMs=Math.round(performance.now()-start);
    ensureActive();
  }finally{
    if(!finalized)await output.cancel().catch(()=>{});
  }
  if(!target.buffer)throw Error("Kein MP4-Buffer erzeugt");
  const buffer=target.buffer instanceof ArrayBuffer?target.buffer:target.buffer.buffer.slice(target.buffer.byteOffset,target.buffer.byteOffset+target.buffer.byteLength);
  run.bytes=buffer.byteLength;
  run.inspection=inspectMp4(buffer);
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
    run.validationMs=Math.round(performance.now()-validationStart);
    ensureActive();
    return blob;
  }finally{input.dispose();}
}
