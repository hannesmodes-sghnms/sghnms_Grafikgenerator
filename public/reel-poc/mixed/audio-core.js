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
  // AAC access units are 1024 samples; allow up to two units for encoder priming/padding.
  const tolerance=2*1024/track.sampleRate+.002;
  return track.codec==="aac"&&[1,2].includes(track.channels)&&[44100,48000].includes(track.sampleRate)
    &&Number.isFinite(track.firstTimestamp)&&Math.abs(track.firstTimestamp)<=tolerance
    &&Number.isFinite(track.endTimestamp)&&Math.abs(track.endTimestamp-seconds)<=tolerance&&track.canDecode===true;
}
