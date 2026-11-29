import {normalizeDepth} from "./depth-core.js";
const root=new URL("../../vendor/reel-depth/v1/",import.meta.url);
let estimator=null,currentDevice=null;
const status=message=>postMessage({type:"status",message});
// Deny remote network access through fetch even if a future runtime changes its defaults.
const nativeFetch=globalThis.fetch.bind(globalThis);
globalThis.fetch=(input,init)=>{
  const url=new URL(typeof input==="string"||input instanceof URL?input:input.url,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith(root.pathname))return Promise.reject(Error("External or unexpected resource blocked: "+url.origin));
  return nativeFetch(input,init);
};
self.onmessage=async({data})=>{
  try{
    const {device,width,height,pixels}=data;
    if(!["wasm","webgpu"].includes(device)||!Number.isInteger(width)||!Number.isInteger(height)||pixels.byteLength!==width*height*4)throw Error("Invalid request");
    const start=performance.now();
    const {pipeline,env,RawImage}=await import(new URL("runtime/transformers.min.js",root).href);
    env.allowRemoteModels=false;env.allowLocalModels=true;
    env.localModelPath=new URL("models/",root).href;
    env.useBrowserCache=false;
    env.backends.onnx.wasm.wasmPaths=new URL("runtime/",root).href;
    env.backends.onnx.wasm.numThreads=1;
    env.backends.onnx.wasm.proxy=false;
    if(device==="webgpu"&&!navigator.gpu)throw Error("WebGPU nicht verfügbar; WASM bitte manuell wählen.");
    const reused=!!estimator&&currentDevice===device;
    if(!reused){
      if(estimator){await estimator.dispose();estimator=null;}
      status("Lade Modell und Runtime …");
      estimator=await pipeline("depth-estimation","depth-anything-v2-small",{device,dtype:"q8",progress_callback:p=>{if(p.status==="progress"&&Number.isFinite(p.progress))status("Lade Modell-Ressourcen: "+Math.round(p.progress)+" %");}});
      currentDevice=device;
    }
    const modelLoadMs=Math.round(performance.now()-start);
    status("Berechne Tiefenkarte …");
    const inferStart=performance.now();
    const result=await estimator(new RawImage(new Uint8ClampedArray(pixels),width,height,4));
    const inferenceMs=Math.round(performance.now()-inferStart);
    const d=result.predicted_depth;
    const [h,w]=d.dims.slice(-2);
    if(w!==width||h!==height||d.data.length!==w*h)throw Error("Unexpected depth dimensions");
    const {pixels:out,min,max}=normalizeDepth(d.data);
    d.dispose?.();
    postMessage({type:"result",width:w,height:h,pixels:out.buffer,modelLoadMs,inferenceMs,reused,min,max,device},[out.buffer]);
  }catch(e){postMessage({type:"error",message:String(e?.message||e)});}
};
