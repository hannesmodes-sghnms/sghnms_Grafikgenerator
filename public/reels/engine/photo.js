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


// Creative compositing in device pixels. No canvas clipping or readback of
// the composed frame: background and every mask sample have defined alpha.
export function creativeBackground(width,height,composition,blur=null){
 const data=new Uint8ClampedArray(width*height*4),words=new Uint32Array(data.buffer);
 // Uint32 writes use native byte order; derive the packed value from bytes.
 const word=rgb=>new Uint32Array(Uint8Array.of(...rgb,255).buffer)[0];
 const rect=(x,y,w,h,rgb)=>{const a=Math.max(0,Math.ceil(x*width/1080-.5)),b=Math.min(width,Math.ceil((x+w)*width/1080-.5)),top=Math.max(0,Math.ceil(y*height/1920-.5)),bottom=Math.min(height,Math.ceil((y+h)*height/1920-.5)),color=word(rgb);for(let j=top;j<bottom;j++)words.fill(color,j*width+a,j*width+b);};
 words.fill(word(composition==="editorial"?[241,238,232]:composition==="product"?[237,241,245]:[32,56,91]));
 if(composition==="editorial"){rect(72,200,936,12,[32,56,91]);rect(72,1510,936,8,[32,56,91]);rect(72,1550,96,12,[207,61,72]);}
 else if(composition==="product"){rect(72,324,936,1152,[255,255,255]);rect(108,1500,864,12,[207,61,72]);}
 else if(blur){for(let y=0;y<height;y++){const sy=Math.min(blur.height-1,Math.floor((y+.5)*blur.height/height));for(let x=0;x<width;x++){const i=(y*width+x)*4,j=(sy*blur.width+Math.min(blur.width-1,Math.floor((x+.5)*blur.width/width)))*4;for(let k=0;k<3;k++)data[i+k]=blur.data[j+k]*.75;}}}
 return data;
}
// Blend bilinear samples over a cached opaque background; a one-device-pixel
// mask edge softens the boundary. All logical geometry is shared with fit().
export function compositeCreative(out,background,width,height,source,box,f,{mask="none",reveal=1,angle=0,matte=null}={}){
 if(out.length!==width*height*4||background.length!==out.length||source.data.length!==source.width*source.height*4)throw Error("Invalid creative raster");
 out.set(background);
 const scale=width/1080,syScale=height/1920,left=box.x*scale,top=box.y*syScale,w=box.w*scale,h=box.h*syScale,cx=left+w/2,cy=top+h/2;
 const cos=Math.cos(angle),sin=Math.sin(angle),fx=(box.x+f.x)*scale,fy=(box.y+f.y)*syScale,fw=f.w*scale,fh=f.h*syScale;
 const sw=source.width,sh=source.height,src=source.data,rad=Math.min(60,box.w/6,box.h/6)*scale;
 const x0=Math.max(0,Math.floor(left)),x1=Math.min(width,Math.ceil(left+w)),y0=Math.max(0,Math.floor(top)),y1=Math.min(height,Math.ceil(top+h));
 for(let y=y0;y<y1;y++){
  const dy=y+.5-cy,uy=y+.5-top;
  for(let x=x0;x<x1;x++){
   const dx=x+.5-cx,ux=x+.5-left;let distance=Math.min(ux,w-ux,uy,h-uy);
   if(mask==="reveal"||mask==="foreground-reveal")distance=Math.min(distance,w*reveal-ux);
   else if(mask==="ellipse")distance=Math.min(distance,(1-Math.sqrt((dx/(w/2))**2+(dy/(h/2))**2))*Math.min(w,h)/2);
   else if(mask==="rounded"){const qx=Math.abs(dx)-w/2+rad,qy=Math.abs(dy)-h/2+rad;distance=Math.min(distance,rad-Math.hypot(Math.max(qx,0),Math.max(qy,0))-Math.min(Math.max(qx,qy),0));}
   if(distance<=-.5)continue;
   const px=cx+cos*dx+sin*dy,py=cy-sin*dx+cos*dy;
   const u=(px-fx)/fw,v=(py-fy)/fh;if(u<0||u>=1||v<0||v>=1)continue;
   const ax=Math.max(0,Math.min(sw-1,u*sw-.5)),ay=Math.max(0,Math.min(sh-1,v*sh-.5)),ix=Math.floor(ax),iy=Math.floor(ay),nx=Math.min(sw-1,ix+1),ny=Math.min(sh-1,iy+1),tx=ax-ix,ty=ay-iy;
   const a=(iy*sw+ix)*4,b=(iy*sw+nx)*4,c=(ny*sw+ix)*4,d=(ny*sw+nx)*4,i=(y*width+x)*4,alpha=Math.min(1,distance+.5)*(matte?matte.data[Math.min(matte.height-1,Math.floor(v*matte.height))*matte.width+Math.min(matte.width-1,Math.floor(u*matte.width))]/255:1);
   for(let k=0;k<3;k++){const value=(src[a+k]*(1-tx)+src[b+k]*tx)*(1-ty)+(src[c+k]*(1-tx)+src[d+k]*tx)*ty;out[i+k]=value*alpha+out[i+k]*(1-alpha);}
   out[i+3]=255;
  }
 }
 return out;
}
