import createLibheif from "./decoder.mjs";
import {decodePrimary,EXPECTED_VERSION} from "./heic-abi.mjs";
// Register the listener before asynchronous initialization. Main thread waits for ready.
let module=null;
self.onmessage=e=>{
 try{
  if(!module)throw Error("Decoder not initialized");
  const started=performance.now(),r=decodePrimary(module,new Uint8Array(e.data));
  self.postMessage({type:"result",...r,ms:performance.now()-started},[r.pixels.buffer]);
 }catch(error){self.postMessage({type:"error",error:String(error.message||error)});}
};
try{
 const started=performance.now();
 module=await createLibheif({printErr:s=>console.error("WASM",s)});
 const version=module._reel_heif_version();
 if(version!==EXPECTED_VERSION)throw Error("Wrong libheif version "+version);
 self.postMessage({type:"ready",version,initMs:performance.now()-started});
}catch(error){self.postMessage({type:"error",error:"Initialization: "+String(error.message||error)});}
