export function inputDimensions(w,h,max=768){
  if(![w,h,max].every(x=>Number.isFinite(x)&&x>0))throw Error("Invalid image dimensions");
  if(Math.max(w/h,h/w)>3)throw Error("Aspect ratio above 3:1 is excluded from this benchmark.");
  const scale=Math.min(1,max/Math.max(w,h));
  return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};
}
export function normalizeDepth(values){
  let min=Infinity,max=-Infinity;
  for(const v of values){if(!Number.isFinite(v))throw Error("Non-finite depth");min=Math.min(min,v);max=Math.max(max,v);}
  if(!(max>min))throw Error("Empty or flat depth map");
  const pixels=new Uint8ClampedArray(values.length*4);
  for(let i=0;i<values.length;i++){const n=Math.round(255*(values[i]-min)/(max-min));pixels[i*4]=pixels[i*4+1]=pixels[i*4+2]=n;pixels[i*4+3]=255;}
  return {pixels,min,max};
}

// DPT lower-distortion aspect-preserving resize, constrained to patch multiples.
export function modelDimensions(w,h,target=518){
  if(![w,h,target].every(n=>Number.isFinite(n)&&n>0)||target%14!==0)throw Error("Invalid dimensions");
  const a=target/w,b=target/h,scale=Math.abs(1-a)<Math.abs(1-b)?a:b;
  return {width:Math.max(14,Math.round(w*scale/14)*14),height:Math.max(14,Math.round(h*scale/14)*14)};
}
export function normalizeRGB(rgba,w,h,cfg){
  const n=w*h;
  if(rgba.length!==4*n||cfg.image_mean?.length!==3||cfg.image_std?.length!==3||cfg.image_std.some(s=>!Number.isFinite(s)||s<=0)||!Number.isFinite(cfg.rescale_factor))throw Error("Invalid DPT pixels/config");
  const out=new Float32Array(n*3);
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)out[c*n+i]=(rgba[4*i+c]*cfg.rescale_factor-cfg.image_mean[c])/cfg.image_std[c];
  return out;
}
