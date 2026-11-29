export function audioLayout(plan,rate){
  if(![44100,48000].includes(rate))throw Error("PoC unterstützt 44,1 und 48 kHz.");
  const length=Math.round(plan.seconds*rate),clipLength=Math.round(plan.clipSeconds*rate),offset=Math.round(3*rate);
  if(!Number.isFinite(plan.sourceStart)||!Number.isFinite(plan.sourceEnd)||clipLength<rate||clipLength>10*rate||offset+clipLength>length||length>16*rate)throw Error("Invalid audio timeline");
  return {length,clipLength,offset,rate,sourceStart:plan.sourceStart,sourceEnd:plan.sourceEnd};
}
export function audioSpan(layout,timestamp,count){
  if(!Number.isFinite(timestamp)||!Number.isSafeInteger(count)||count<0)throw Error("Invalid audio sample");
  const relative=Math.round((timestamp-layout.sourceStart)*layout.rate);
  const from=Math.min(count,Math.max(0,-relative)),to=Math.max(from,Math.min(count,layout.clipLength-relative));
  return {from,to,relative};
}
export function envelope(i,length,rate,volume,fadeSeconds){
  if(!Number.isFinite(volume)||volume<0||volume>1||!Number.isFinite(fadeSeconds)||fadeSeconds<0||fadeSeconds>1)throw Error("Invalid audio settings");
  const fade=Math.min(Math.round(rate*fadeSeconds),Math.floor(length/2));
  if(!fade)return volume;
  return volume*Math.max(0,Math.min(1,i/fade,(length-1-i)/fade));
}
export function copyAudioChunk(target,source,layout,timestamp,volume,fadeSeconds){
  const {from,to,relative}=audioSpan(layout,timestamp,source.length);
  for(let i=from;i<to;i++){const pos=relative+i;target[layout.offset+pos]=source[i]*envelope(pos,layout.clipLength,layout.rate,volume,fadeSeconds);}
  return to-from;
}
export function assessAudio(track,seconds){
  if(track.codec!=="aac"||![1,2].includes(track.channels)||![44100,48000].includes(track.sampleRate)
    ||track.canDecode!==true||!Number.isFinite(seconds)||seconds<=0
    ||!Number.isFinite(track.firstTimestamp)||!Number.isFinite(track.endTimestamp))return false;
  // Retain the original end/padding tolerance. A negative raw packet PTS is
  // not the presentation start if an explicit MP4 edit removes the priming.
  const tolerance=2*1024/track.sampleRate+.002;
  if(Math.abs(track.endTimestamp-seconds)>tolerance)return false;
  const e=track.edit;
  if(e==null)return Math.abs(track.firstTimestamp)<=.002;
  if(![e.movieScale,e.mediaScale,e.mediaTime,e.duration].every(Number.isSafeInteger)
    ||e.movieScale<=0||e.mediaScale<=0||e.mediaTime<0||e.duration<=0||e.rate!==1)return false;
  const trim=e.mediaTime/e.mediaScale,presentationDuration=e.duration/e.movieScale;
  // Bound accepted priming to four AAC access units, covering the independently
  // measured 3136-sample encoder delay. No positive leading gap or arbitrary edit.
  if(trim>4*1024/track.sampleRate||track.firstTimestamp>.002)return false;
  if(Math.abs(track.firstTimestamp+trim)>.002)return false;
  return Math.abs(presentationDuration-seconds)<=tolerance
    &&Math.abs(presentationDuration-track.endTimestamp)<=.002+1/e.movieScale;
}
