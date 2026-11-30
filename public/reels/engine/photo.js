// Non-destructive settings and deterministic pixel processing of bounded photo proxies.
export const NEUTRAL_PHOTO=Object.freeze({brightness:0,contrast:0,saturation:0,sharpness:0});
export function normalizePhoto(v){
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).some(k=>!Object.hasOwn(NEUTRAL_PHOTO,k)))throw Error("Invalid photo adjustment");
 const out={};for(const k of Object.keys(NEUTRAL_PHOTO)){const n=v[k];if(!Number.isFinite(n)||n<(k==="sharpness"?0:-1)||n>1)throw Error("Invalid photo "+k);out[k]=n;}
 return out;
}
export function photoSettings(project,id){return project.photoOverrides?.find(x=>x.mediaId===id)?.settings??project.photoDefaults??NEUTRAL_PHOTO;}
export function setPhotoSettings(project,id,settings){
 const next={...project};if(id===null){if(settings===null)delete next.photoDefaults;else next.photoDefaults=normalizePhoto(settings);return next;}
 if(!project.media.some(m=>m.id===id&&m.kind==="image"))throw Error("Foto fehlt.");
 const overrides=(project.photoOverrides??[]).filter(x=>x.mediaId!==id);
 if(settings!==null)overrides.push({mediaId:id,settings:normalizePhoto(settings)});
 if(overrides.length)next.photoOverrides=overrides;else delete next.photoOverrides;return next;
}
export function adjustPixels(data,width,height,settings){
 const {brightness,contrast,saturation,sharpness}=normalizePhoto(settings);
 if(![brightness,contrast,saturation,sharpness].some(Boolean))return data;
 const clamp=x=>Math.min(255,Math.max(0,x)),gain=1+contrast*.75,sat=1+saturation,offset=brightness*90;
 for(let i=0;i<data.length;i+=4){
  const r=data[i],g=data[i+1],b=data[i+2],gray=.2126*r+.7152*g+.0722*b;
  data[i]=clamp(((gray+(r-gray)*sat)-128)*gain+128+offset);
  data[i+1]=clamp(((gray+(g-gray)*sat)-128)*gain+128+offset);
  data[i+2]=clamp(((gray+(b-gray)*sat)-128)*gain+128+offset);
 }
 if(sharpness){
  const src=new Uint8ClampedArray(data),stride=width*4;
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const i=y*stride+x*4;for(let c=0;c<3;c++){const j=i+c;data[j]=clamp(src[j]+sharpness*.65*(4*src[j]-src[j-4]-src[j+4]-src[j-stride]-src[j+stride]));}}
 }
 return data;
}
export function blurPixels(data,width,height,radius=4){
 // Two separable box passes, small background proxy only. O(w*h*radius).
 for(const vertical of [false,true]){const src=new Uint8ClampedArray(data);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=(y*width+x)*4;for(let c=0;c<3;c++){let sum=0;for(let k=-radius;k<=radius;k++){const xx=vertical?x:Math.max(0,Math.min(width-1,x+k)),yy=vertical?Math.max(0,Math.min(height-1,y+k)):y;sum+=src[(yy*width+xx)*4+c];}data[i+c]=sum/(2*radius+1);}}
 }return data;
}

// Opaque, edge-clamped horizontal motion trail. Five weighted taps, no
// partially transparent draw within a clipped destination canvas.
export function directionalBlurPixels(source,width,height,radius){
 if(!Number.isSafeInteger(width)||width<1||!Number.isSafeInteger(height)||height<1||source.length!==width*height*4||!Number.isSafeInteger(radius)||radius<0||radius>64)throw Error("Invalid directional blur");
 const out=new Uint8ClampedArray(source.length),half=Math.round(radius/2);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const row=y*width,i=(row+x)*4;
  const a=(row+Math.max(0,x-radius))*4,b=(row+Math.max(0,x-half))*4,c=(row+Math.min(width-1,x+half))*4,d=(row+Math.min(width-1,x+radius))*4;
  for(let k=0;k<3;k++)out[i+k]=(source[a+k]+2*source[b+k]+4*source[i+k]+2*source[c+k]+source[d+k])/10;
  out[i+3]=255;
 }
 return out;
}
