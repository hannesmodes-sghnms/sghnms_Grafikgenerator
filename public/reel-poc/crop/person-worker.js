import {SIZE,bgrTensor,decodePersons} from "./person-core.js";
const runtime=new URL("../../vendor/reel-depth/v1/runtime/",import.meta.url);
const model=new URL("../../vendor/reel-person/v1/yolox_nano.onnx",import.meta.url);
const nativeFetch=fetch.bind(self);
self.fetch=(input,init)=>{const u=new URL(typeof input==="string"||input instanceof URL?input:input.url,location.href);if(u.origin!==location.origin||!(u.pathname.startsWith(runtime.pathname)||u.pathname===model.pathname))return Promise.reject(Error("Unexpected resource blocked"));return nativeFetch(input,init);};
self.onmessage=async({data})=>{
 let session,input,outputs;
 try{
  const {pixels,box}=data,started=performance.now();
  const ort=await import(new URL("ort.webgpu.bundle.min.mjs",runtime).href);
  ort.env.wasm.wasmPaths=runtime.href;ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
  session=await ort.InferenceSession.create(model.href,{executionProviders:["wasm"],graphOptimizationLevel:"all"});
  if(session.inputNames[0]!=="images"||session.outputNames[0]!=="output")throw Error("Unexpected model contract");
  const loadMs=Math.round(performance.now()-started),infer=performance.now();
  input=new ort.Tensor("float32",bgrTensor(new Uint8ClampedArray(pixels)),[1,3,SIZE,SIZE]);
  outputs=await session.run({images:input});const output=outputs.output;
  if(output.dims.join(",")!=="1,3549,85")throw Error("Unexpected model output");
  postMessage({type:"result",boxes:decodePersons(output.data,box),loadMs,inferenceMs:Math.round(performance.now()-infer)});
 }catch(e){postMessage({type:"error",message:String(e.message||e)});}
 finally{input?.dispose?.();for(const t of Object.values(outputs||{}))t.dispose?.();await session?.release?.();}
};
