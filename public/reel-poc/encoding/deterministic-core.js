// All timestamps are presentation timestamps, in seconds.
export function expectedFramesMatch(timestamps, fps, count, tolerance=0.000002){
  if(timestamps.length!==count||!Number.isFinite(fps)||fps<=0)return false;
  const sorted=[...timestamps].sort((a,b)=>a-b);
  return sorted.every((value,index)=>Number.isFinite(value)&&Math.abs(value-index/fps)<=tolerance);
}
export function assessTrack({codec,width,height,duration,packetCount,averagePacketRate,timestampsMatch},kind,{width:W,height:H,fps,seconds}){
  return codec===kind&&width===W&&height===H&&packetCount===Math.round(fps*seconds)
    && Number.isFinite(duration)&&Math.abs(duration-seconds)<=0.002
    && Number.isFinite(averagePacketRate)&&Math.abs(averagePacketRate-fps)<=0.01
    && timestampsMatch===true;
}

export function exportTiming(seconds=15,fps=30){
  const frames=Math.round(seconds*fps);
  if(!Number.isFinite(seconds)||seconds<1||seconds>90||!Number.isInteger(fps)||fps<=0||Math.abs(seconds*fps-frames)>1e-8)throw Error("Invalid export duration");
  return {seconds,fps,frames};
}
