export const PHOTO_COUNT=5;
export const MAX_SIDE=2400;
export function fitRect(sw,sh,dw,dh,mode="cover",position=.5,zoom=1){
  if(![sw,sh,dw,dh,zoom].every(n=>Number.isFinite(n)&&n>0))throw Error("Invalid dimensions");
  const scale=(mode==="contain"?Math.min(dw/sw,dh/sh):Math.max(dw/sw,dh/sh))*zoom;
  const w=sw*scale,h=sh*scale,p=Math.min(1,Math.max(0,position));
  return {x:w>dw?(p===0?0:(dw-w)*p):(dw-w)/2,y:(dh-h)/2,w,h};
}
export function photoScene(frame){
  if(!Number.isInteger(frame)||frame<0||frame>=450)throw Error("Invalid frame");
  const scene=Math.floor(frame/90);
  return {scene,progress:(frame%90)/89};
}
export function reducedDimensions(w,h){
  if(![w,h].every(n=>Number.isFinite(n)&&n>0))throw Error("Invalid image dimensions");
  const scale=Math.min(1,MAX_SIDE/Math.max(w,h));
  return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};
}
