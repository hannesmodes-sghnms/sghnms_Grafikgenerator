import {normalizeDepth,normalizeRGB,modelDimensions} from "./depth-core.js";
const root=new URL("../../vendor/reel-depth/v1/",import.meta.url);
const modelRoot=new URL("models/depth-anything-v2-small/",root);
let session=null,currentDevice=null,config=null;
const status=message=>postMessage({type:"status",message});
const nativeFetch=globalThis.fetch.bind(globalThis);
globalThis.fetch=(input,init)=>{
  const url=new URL(typeof input==="string"||input instanceof URL?input:input.url,location.href);
  if(url.origin!==location.origin||!url.pathname.startsWith(root.pathname))return Promise.reject(Error("External or unexpected resource blocked: "+url.origin));
  return nativeFetch(input,init);
};
self.onmessage=async({data})=>{
  try{
    const {device,width,height,pixels}=data,modelTarget=data.modelTarget??518,quality=data.quality??"high";
    if(!["wasm","webgpu"].includes(device)||!Number.isInteger(width)||!Number.isInteger(height)||pixels.byteLength!==width*height*4||![322,420,518].includes(modelTarget)||!["economy","balanced","high"].includes(quality))throw Error("Invalid request");
    const start=performance.now();
    // Keep the app's single-threaded CPU path independent of the experimental JSEP runtime.
    const bundle=device==="wasm"?"ort.wasm.bundle.min.mjs":"ort.webgpu.bundle.min.mjs";
    status("Lade lokale "+(device==="wasm"?"WASM-only":"WebGPU/JSEP")+"-Runtime …");
    const ort=await import(new URL("runtime/"+bundle,root).href);
    ort.env.wasm.wasmPaths=new URL("runtime/",root).href;
    ort.env.wasm.numThreads=1;
    ort.env.wasm.proxy=false;
    if(device==="webgpu"&&!navigator.gpu)throw Error("WebGPU nicht verfügbar; WASM bitte manuell wählen.");
    const reused=!!session&&currentDevice===device;
    if(!reused){
      if(session){await session.release();session=null;}
      status("Lade Modellkonfiguration …");
      const res=await fetch(new URL("preprocessor_config.json",modelRoot));
      if(!res.ok)throw Error("Preprocessor config HTTP "+res.status);
      config=await res.json();
      status("Initialisiere "+(device==="wasm"?"WASM-only":"WebGPU/JSEP")+"-Modellsitzung …");
      session=await ort.InferenceSession.create(new URL("onnx/model_quantized.onnx",modelRoot).href,{executionProviders:[device],graphOptimizationLevel:"all"});
      currentDevice=device;
      if(!session.inputNames.includes("pixel_values")||!session.outputNames.includes("predicted_depth"))throw Error("Unexpected ONNX model contract");
    }
    const modelLoadMs=Math.round(performance.now()-start);
    status("Berechne Tiefenkarte …");
    const inferStart=performance.now();
    status("Tiefenmodell: Eingabe vorbereiten …");
    const source=new OffscreenCanvas(width,height);
    source.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(pixels),width,height),0,0);
    const dims=modelDimensions(width,height,modelTarget);
    const resized=new OffscreenCanvas(dims.width,dims.height);
    const ctx=resized.getContext("2d",{willReadFrequently:true});
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
    ctx.drawImage(source,0,0,dims.width,dims.height);
    const input=new ort.Tensor("float32",normalizeRGB(ctx.getImageData(0,0,dims.width,dims.height).data,dims.width,dims.height,config),[1,3,dims.height,dims.width]);
    let outputs;
    try{status("Tiefenmodell: ONNX-Inferenz …");outputs=await session.run({pixel_values:input});status("Tiefenmodell: Ausgabe verarbeiten …");}finally{input.dispose?.();}
    const d=outputs.predicted_depth;
    try{
      const [h,w]=d.dims.slice(-2);
      if(!w||!h||d.data.length!==w*h)throw Error("Unexpected depth dimensions");
      const {pixels:out,min,max}=normalizeDepth(d.data);
      const depth=new OffscreenCanvas(w,h);
      depth.getContext("2d").putImageData(new ImageData(out,w,h),0,0);
      const final=new OffscreenCanvas(width,height),fctx=final.getContext("2d");
      fctx.drawImage(depth,0,0,width,height);
      const rgba=fctx.getImageData(0,0,width,height).data;
      const inferenceMs=Math.round(performance.now()-inferStart);
      postMessage({type:"result",width,height,pixels:rgba.buffer,modelLoadMs,inferenceMs,reused,min,max,device,quality,modelTarget,modelInput:dims,rawDepth:{width:w,height:h}},[rgba.buffer]);
    }finally{for(const t of Object.values(outputs))t.dispose?.();}
  }catch(e){postMessage({type:"error",message:String(e?.message||e)});}
};
