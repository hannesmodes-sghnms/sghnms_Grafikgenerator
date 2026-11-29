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
