export const DEPTH_QUALITY_PROFILES=Object.freeze({
 economy:Object.freeze({maxSide:384,modelTarget:322,label:"sparsam"}),
 balanced:Object.freeze({maxSide:512,modelTarget:420,label:"ausgewogen"}),
 high:Object.freeze({maxSide:768,modelTarget:518,label:"hoch"})
});
export function normalizeDepthQuality(value){if(!Object.hasOwn(DEPTH_QUALITY_PROFILES,value))throw Error("Ungültige Tiefenqualität.");return value;}
const metric=v=>v==null?null:Number.isFinite(v)&&v>0?v:null;
export function selectDepthQuality({deviceMemory=null,hardwareConcurrency=null,maxTextureSize=null}={}){
 const memory=metric(deviceMemory),cores=metric(hardwareConcurrency),texture=metric(maxTextureSize);
 if(memory!==null&&memory<=4||cores!==null&&cores<=4||texture!==null&&texture<4096)return "economy";
 if(memory!==null&&memory>=8&&cores!==null&&cores>=8&&texture!==null&&texture>=8192)return "high";
 return "balanced";
}
export function browserDepthCapabilities(){
 const memory=metric(globalThis.navigator?.deviceMemory),cores=metric(globalThis.navigator?.hardwareConcurrency);let texture=null,c;
 try{c=document.createElement("canvas");const gl=c.getContext("webgl2");if(gl){texture=metric(gl.getParameter(gl.MAX_TEXTURE_SIZE));gl.getExtension("WEBGL_lose_context")?.loseContext();}}catch{}finally{if(c){c.width=1;c.height=1;}}
 return Object.freeze({deviceMemory:memory,hardwareConcurrency:cores,maxTextureSize:texture});
}
export function browserDepthQuality(){const capabilities=browserDepthCapabilities(),quality=selectDepthQuality(capabilities);return Object.freeze({quality,profile:DEPTH_QUALITY_PROFILES[quality],capabilities});}
export const depthQualityLabel=quality=>DEPTH_QUALITY_PROFILES[normalizeDepthQuality(quality)].label;
