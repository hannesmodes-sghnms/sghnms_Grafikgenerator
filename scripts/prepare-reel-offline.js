import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
const sha=b=>createHash("sha256").update(b).digest("hex");
export async function prepareOffline(dist){
 const dir=path.join(dist,"reel-poc/offline");
 const files=["index.html","../shared/photo-import.js","../compat/compat-core.js","../shared/edo.js","../../vendor/reel-fonts/v1/edo.ttf","../../vendor/reel-fonts/v1/1001fonts-edo-eula.txt","offline.js","offline.css","offline-core.js","store.js","depth-worker.js","person-worker.js","manifest.json","../encoding/poc.css","../mixed/mixed.css","../encoding/core.js","../encoding/deterministic.js","../encoding/deterministic-core.js","../encoding/photo-core.js","../mixed/audio-core.js","../depth/depth-core.js","../depth/depth-worker.js","../depth/motion-renderer.js","../depth/motion-core.js","../crop/person-core.js","../crop/person-worker.js","../data/data-core.js","../data/data-render.js","../../config.js","../../assets/app/icon-192.png","../../assets/app/icon-512.png","../../vendor/mediabunny/1.66.5/mediabunny.min.mjs","../../vendor/mediabunny/1.66.5/LICENSE","../../vendor/reel-depth/v1/runtime/ort.webgpu.bundle.min.mjs","../../vendor/reel-depth/v1/runtime/ort-wasm-simd-threaded.jsep.mjs","../../vendor/reel-depth/v1/runtime/ort-wasm-simd-threaded.jsep.wasm","../../vendor/reel-depth/v1/models/depth-anything-v2-small/preprocessor_config.json","../../vendor/reel-depth/v1/models/depth-anything-v2-small/onnx/model_quantized.onnx","../../vendor/reel-depth/v1/licenses/onnxruntime-LICENSE","../../vendor/reel-depth/v1/licenses/onnxruntime-ThirdPartyNotices.txt","../../vendor/reel-depth/v1/licenses/model-LICENSE","../../vendor/reel-depth/v1/NOTICE.md","../../vendor/reel-person/v1/yolox_nano.onnx","../../vendor/reel-person/v1/LICENSE","../../vendor/reel-person/v1/NOTICE.md"];
 // Evaluation package injected only by the explicitly scoped CI job; normal builds
 // keep the previous offline capabilities until permanent distribution is approved.
 const heicDir="../../vendor/reel-heic/1.23.7";
 const heicManifest=path.resolve(dir,heicDir,"evaluation.json");
 if(await fs.stat(heicManifest).then(s=>s.isFile(),()=>false)){
  files.push("heic-worker.js",...["decoder.mjs","decoder.wasm","heic-abi.mjs","heic-candidate-worker.mjs","libheif-COPYING","libde265-COPYING","emscripten-LICENSE","evaluation.json"].map(f=>heicDir+"/"+f));
 }
 const worker=await fs.readFile(path.join(dir,"sw.js"),"utf8");
 const assets=await Promise.all(files.map(async f=>{const b=await fs.readFile(path.resolve(dir,f));return {path:f,bytes:b.length,sha256:sha(b)};}));
 const version=sha(JSON.stringify(assets)+worker).slice(0,20);
 const index=path.join(dir,"index.html"),html=(await fs.readFile(index,"utf8")).replace('name="reel-pack" content="development"','name="reel-pack" content="'+version+'"');
 await fs.writeFile(index,html);assets[0]={path:"index.html",bytes:Buffer.byteLength(html),sha256:sha(html)};
 const pack={version,assets};
 if(!worker.includes("const PACK = null; // OFFLINE_PACK_MARKER"))throw Error("Offline marker missing");
 await fs.writeFile(path.join(dir,"sw.js"),worker.replace("const PACK = null; // OFFLINE_PACK_MARKER","const PACK = "+JSON.stringify(pack)+";"));
 await fs.writeFile(path.join(dir,"pack.json"),JSON.stringify(pack,null,2));
 console.log("Reel offline pack",version,assets.length,assets.reduce((n,a)=>n+a.bytes,0));
}
