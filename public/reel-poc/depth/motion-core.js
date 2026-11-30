export const MOTION_MODES=["slide","crane","dolly","dolly-in","dolly-out","orbit-clockwise","orbit-counterclockwise","combined"];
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
export function motionAt(mode,phase,strength,depthEnabled=true,depthStrength=strength){
  if(!MOTION_MODES.includes(mode)||!Number.isFinite(phase)||!Number.isFinite(strength)||!Number.isFinite(depthStrength))throw Error("Invalid motion parameters");
  const t=Math.min(1,Math.max(0,phase)),s=Math.min(1,Math.max(0,strength/100)),ds=Math.min(1,Math.max(0,depthStrength/100));
  const wave=Math.sin(t*2*Math.PI),pulse=(1-Math.cos(t*2*Math.PI))/2,amount=depthEnabled?ds:0;
  let x=0,y=0,dx=0,dy=0,dolly=0,zoom=1.10;
  if(mode==="slide"){x=wave*.025*s;dx=wave*.025*amount;}
  else if(mode==="crane"){y=wave*.025*s;dy=wave*.025*amount;}
  else if(mode==="dolly"){dolly=pulse*.055*amount;zoom+=pulse*.05*s;}
  else if(mode==="dolly-in"){dolly=t*.045*amount;zoom+=t*.04*s;}
  else if(mode==="dolly-out"){dolly=(1-t)*.045*amount;zoom+=(1-t)*.04*s;}
  else if(mode==="orbit-clockwise"||mode==="orbit-counterclockwise"){
    const sign=mode==="orbit-clockwise"?1:-1;
    x=sign*wave*.018*s;y=pulse*.010*s;
    dx=sign*wave*.018*amount;dy=pulse*.010*amount;
  }else if(mode==="combined"){
    x=wave*.016*s;y=-wave*.008*s;
    dx=wave*.016*amount;dy=-wave*.008*amount;
    dolly=pulse*.035*amount;zoom+=pulse*.03*s;
  }
  return {x,y,dx,dy,dolly,zoom};
}
