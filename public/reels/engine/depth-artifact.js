import {DEPTH_QUALITY_PROFILES,normalizeDepthQuality} from "./depth-quality.js";
// Frozen relative-depth artifact, one unsigned byte per pixel; source media is immutable.
export const DEPTH_MODEL="depth-anything-v2-small-q8@4472b7362082ad9968fee890ca0f1e5aca36b93d:ort1.22.0:wasm:relative-u8-v1";
export const DEPTH_MAX_SIDE=DEPTH_QUALITY_PROFILES.high.maxSide;
export function depthDimensions(media,quality="high"){
 const {width:w,height:h}=media,q=normalizeDepthQuality(quality),max=DEPTH_QUALITY_PROFILES[q].maxSide;
 if(media.kind!=="image"||![w,h].every(n=>Number.isSafeInteger(n)&&n>0)||Math.max(w/h,h/w)>3)throw Error("Parallax benötigt ein Foto mit Seitenverhältnis bis 3:1. Bitte bei Bedarf manuell 2D wählen.");
 const scale=Math.min(1,max/Math.max(w,h));return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};
}
export async function depthHash(blob){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),n=>n.toString(16).padStart(2,"0")).join("");}
export async function validateDepth(artifact,media){
 const quality=artifact?.quality===undefined?"high":normalizeDepthQuality(artifact.quality),{width,height}=depthDimensions(media,quality);
 if(!artifact||artifact.model!==DEPTH_MODEL||artifact.width!==width||artifact.height!==height||!(artifact.blob instanceof Blob)||artifact.blob.type!=="application/octet-stream"||artifact.blob.size!==width*height||!/^[a-f0-9]{64}$/.test(artifact.sha256)||await depthHash(artifact.blob)!==artifact.sha256)throw Error("Ungültige oder beschädigte Tiefenkarte. Kein automatischer 2D-Fallback.");
 return {model:DEPTH_MODEL,quality,width,height,blob:artifact.blob,sha256:artifact.sha256};
}
export async function createDepthArtifact(rgba,media,quality="high"){
 const q=normalizeDepthQuality(quality),{width,height}=depthDimensions(media,q);
 if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==width*height*4)throw Error("Ungültige Tiefenkarte.");
 const data=new Uint8Array(width*height);let lo=255,hi=0;
 for(let i=0;i<data.length;i++){const n=rgba[i*4];if(rgba[i*4+1]!==n||rgba[i*4+2]!==n||rgba[i*4+3]!==255)throw Error("Ungültige Tiefenpixel.");data[i]=n;lo=Math.min(lo,n);hi=Math.max(hi,n);}
 if(hi===lo)throw Error("Keine nutzbare Tiefenvariation. Bitte manuell 2D wählen.");
 const blob=new Blob([data],{type:"application/octet-stream"});return {model:DEPTH_MODEL,quality:q,width,height,blob,sha256:await depthHash(blob)};
}
export async function depthCanvas(artifact,media){
 const a=await validateDepth(artifact,media),data=new Uint8Array(await a.blob.arrayBuffer()),rgba=new Uint8ClampedArray(data.length*4);
 for(let i=0;i<data.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=data[i];rgba[i*4+3]=255;}
 const c=document.createElement("canvas");c.width=a.width;c.height=a.height;c.getContext("2d").putImageData(new ImageData(rgba,a.width,a.height),0,0);return c;
}


export const foregroundMaskSelected=s=>["foreground","foreground-reveal"].includes(s.layout.mask);
export const sceneNeedsDepth=s=>s.motion.type==="parallax"||foregroundMaskSelected(s);
// Depth Anything V2 estimates relative inverse depth (larger = nearer).
// Otsu threshold separates near/far classes without semantic identity.
// Reject ambiguous or tiny/near-full foreground instead of silently falling back.
export function foregroundMatte(data,width,height){
 if(!(data instanceof Uint8Array)||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||data.length!==width*height)throw Error("Ungültige Tiefenmaske.");
 const hist=new Uint32Array(256),n=data.length;let sum=0;for(const v of data){hist[v]++;sum+=v;}
 let count=0,total=0,best=-1,threshold=0,nearCount=0,gap=0;
 for(let t=0;t<255;t++){count+=hist[t];total+=hist[t]*t;if(count===0||count===n)continue;const farMean=total/count,nearMean=(sum-total)/(n-count),delta=nearMean-farMean,score=count*(n-count)*delta*delta;if(score>best){best=score;threshold=t;nearCount=n-count;gap=delta;}}
 const ratio=nearCount/n;if(best<=0||ratio<.05||ratio>.9||gap<24)throw Error("Keine ausreichend getrennte Vordergrundtiefe. Bitte andere Maske wählen.");
 // Midpoint of class means, rather than a histogram-bin boundary in a gap.
 let farN=0,farSum=0,nearSum=0;for(let i=0;i<256;i++){if(i<=threshold){farN+=hist[i];farSum+=i*hist[i];}else nearSum+=i*hist[i];}
 const cut=(farSum/farN+nearSum/(n-farN))/2,soft=Math.max(6,Math.min(24,gap*.18)),matte=new Uint8ClampedArray(n);
 for(let i=0;i<n;i++){const t=Math.max(0,Math.min(1,(data[i]-cut+soft)/(2*soft)));matte[i]=255*t*t*(3-2*t);}
 return {width,height,data:matte,ratio,cut};
}
