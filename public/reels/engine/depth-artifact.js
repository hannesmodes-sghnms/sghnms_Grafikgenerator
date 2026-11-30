// Frozen relative-depth artifact, one unsigned byte per pixel; source media is immutable.
export const DEPTH_MODEL="depth-anything-v2-small-q8@4472b7362082ad9968fee890ca0f1e5aca36b93d:ort1.22.0:wasm:relative-u8-v1";
export const DEPTH_MAX_SIDE=768;
export function depthDimensions(media){
 const {width:w,height:h}=media;
 if(media.kind!=="image"||![w,h].every(n=>Number.isSafeInteger(n)&&n>0)||Math.max(w/h,h/w)>3)throw Error("Parallax benötigt ein Foto mit Seitenverhältnis bis 3:1. Bitte bei Bedarf manuell 2D wählen.");
 const scale=Math.min(1,DEPTH_MAX_SIDE/Math.max(w,h));return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale))};
}
export async function depthHash(blob){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),n=>n.toString(16).padStart(2,"0")).join("");}
export async function validateDepth(artifact,media){
 const {width,height}=depthDimensions(media);
 if(!artifact||artifact.model!==DEPTH_MODEL||artifact.width!==width||artifact.height!==height||!(artifact.blob instanceof Blob)||artifact.blob.type!=="application/octet-stream"||artifact.blob.size!==width*height||!/^[a-f0-9]{64}$/.test(artifact.sha256)||await depthHash(artifact.blob)!==artifact.sha256)throw Error("Ungültige oder beschädigte Tiefenkarte. Kein automatischer 2D-Fallback.");
 return {model:DEPTH_MODEL,width,height,blob:artifact.blob,sha256:artifact.sha256};
}
export async function createDepthArtifact(rgba,media){
 const {width,height}=depthDimensions(media);
 if(!(rgba instanceof Uint8ClampedArray)||rgba.length!==width*height*4)throw Error("Ungültige Tiefenkarte.");
 const data=new Uint8Array(width*height);let lo=255,hi=0;
 for(let i=0;i<data.length;i++){const n=rgba[i*4];if(rgba[i*4+1]!==n||rgba[i*4+2]!==n||rgba[i*4+3]!==255)throw Error("Ungültige Tiefenpixel.");data[i]=n;lo=Math.min(lo,n);hi=Math.max(hi,n);}
 if(hi===lo)throw Error("Keine nutzbare Tiefenvariation. Bitte manuell 2D wählen.");
 const blob=new Blob([data],{type:"application/octet-stream"});return {model:DEPTH_MODEL,width,height,blob,sha256:await depthHash(blob)};
}
export async function depthCanvas(artifact,media){
 const a=await validateDepth(artifact,media),data=new Uint8Array(await a.blob.arrayBuffer()),rgba=new Uint8ClampedArray(data.length*4);
 for(let i=0;i<data.length;i++){rgba[i*4]=rgba[i*4+1]=rgba[i*4+2]=data[i];rgba[i*4+3]=255;}
 const c=document.createElement("canvas");c.width=a.width;c.height=a.height;c.getContext("2d").putImageData(new ImageData(rgba,a.width,a.height),0,0);return c;
}
