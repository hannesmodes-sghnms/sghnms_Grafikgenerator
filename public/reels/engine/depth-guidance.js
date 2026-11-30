// Deterministic local guidance from relative depth only.
// No semantic identity, subject recognition, network access or automatic scene mutation.
const fail=()=>{throw Error("Ungültige Tiefendaten für 3D-Eignungsprüfung.");};
const q=(hist,n,p)=>{const target=Math.floor((n-1)*p);let c=0;for(let i=0;i<256;i++){c+=hist[i];if(c>target)return i;}return 255;};
export function assessDepthData(data,width,height){
 if(!(data instanceof Uint8Array)||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||data.length!==width*height)fail();
 const hist=new Uint32Array(256);for(const v of data)hist[v]++;
 const p10=q(hist,data.length,.10),p25=q(hist,data.length,.25),p50=q(hist,data.length,.50),p75=q(hist,data.length,.75),p90=q(hist,data.length,.90);
 const spread=p90-p10,coreSpread=p75-p25;
 const rating=spread<24||coreSpread<6?"unsuitable":spread<48||coreSpread<12?"cautious":"good";
 return Object.freeze({rating,p10,p25,p50,p75,p90,spread,coreSpread});
}
export async function assessDepthArtifact(artifact,media){
 const {validateDepth}=await import("./depth-artifact.js"),a=await validateDepth(artifact,media),data=new Uint8Array(await a.blob.arrayBuffer());
 return assessDepthData(data,a.width,a.height);
}
const baseFrames=direction=>{
 if(["dolly","dolly-in","dolly-out"].includes(direction))return 135;
 if(["orbit-clockwise","orbit-counterclockwise"].includes(direction))return 165;
 if(direction==="combined")return 180;
 return 150;
};
export function recommendDepthFrames({rating,direction,intensity=.65,depthIntensity=intensity}){
 if(!["good","cautious","unsuitable"].includes(rating)||!Number.isFinite(intensity)||!Number.isFinite(depthIntensity))fail();
 if(rating==="unsuitable")return null;
 const strength=Math.max(0,Math.min(1,Math.max(intensity,depthIntensity)));
 let frames=baseFrames(direction)+Math.round((strength-.5)*60)+(rating==="cautious"?30:0);
 frames=Math.max(90,Math.min(210,frames));
 return Math.round(frames/15)*15;
}
export function recommend2DMotion(media){
 if(media?.kind!=="image"||![media.width,media.height].every(n=>Number.isSafeInteger(n)&&n>0))throw Error("2D-Alternative benötigt ein Foto.");
 return media.width/media.height>1.15?Object.freeze({type:"pan",direction:"left-to-right",intensity:.35}):Object.freeze({type:"zoom",direction:"in",intensity:.3});
}
export function guidanceText(result){
 if(result?.rating==="good")return "Gute relative Tiefenstaffelung. 3D ist ein geeigneter Kandidat; Bewegung trotzdem redaktionell auswählen und Vorschau prüfen.";
 if(result?.rating==="cautious")return "Begrenzte relative Tiefenstaffelung. 3D nur dezent einsetzen und Vorschau besonders prüfen.";
 if(result?.rating==="unsuitable")return "Zu wenig belastbare Tiefenstaffelung für 3D. 2D-Alternative empfohlen.";
 throw Error("Unbekannte 3D-Eignung.");
}
