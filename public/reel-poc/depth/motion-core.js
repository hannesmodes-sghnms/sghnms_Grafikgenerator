export const MOTION_MODES=["slide","crane","dolly"];
export const MAX_TEXTURE_SIDE=2400;
export function textureDimensions(w,h){
  if(![w,h].every(n=>Number.isFinite(n)&&n>0))throw Error("Invalid texture dimensions");
  const scale=Math.min(1,MAX_TEXTURE_SIDE/Math.max(w,h));
  return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};
}
export function coverScale(sw,sh,dw,dh){
  if(![sw,sh,dw,dh].every(n=>Number.isFinite(n)&&n>0))throw Error("Invalid cover dimensions");
  const a=sw/sh,b=dw/dh;
  return a>b?[b/a,1]:[1,a/b];
}
export function motionAt(mode,phase,strength,depthEnabled=true){
  if(!MOTION_MODES.includes(mode)||!Number.isFinite(phase)||!Number.isFinite(strength))throw Error("Invalid motion parameters");
  const t=Math.min(1,Math.max(0,phase)),s=Math.min(1,Math.max(0,strength/100));
  const wave=Math.sin(t*2*Math.PI),pulse=(1-Math.cos(t*2*Math.PI))/2;
  const amount=depthEnabled?s:0;
  // Common crop/zoom and base camera motion; depth only changes differential motion.
  return {x:mode==="slide"?wave*.025*s:0,y:mode==="crane"?wave*.025*s:0,
    dx:mode==="slide"?wave*.025*amount:0,dy:mode==="crane"?wave*.025*amount:0,
    dolly:mode==="dolly"?pulse*.055*amount:0,zoom:1.10+(mode==="dolly"?pulse*.05*s:0)};
}
