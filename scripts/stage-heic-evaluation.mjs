import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
const input=path.resolve(process.argv[2]||"");
if(!process.argv[2]||process.env.HEIC_EVALUATION!=="1")throw Error("Explicit CI evaluation only");
const dest=path.resolve("public/vendor/reel-heic/1.23.7");
const pinned={"decoder.mjs":"48364ebc2d7dcb3961111441a12096c5b8897f339d3796f28a510e6ac67e9460","decoder.wasm":"b5ec379c386539a3f01f15d75cd61ec6d44cd7c4341ddb85c60c4149a1413b4a"};
const files=["decoder.mjs","decoder.wasm","heic-abi.mjs","heic-candidate-worker.mjs","libheif-COPYING","libde265-COPYING","emscripten-LICENSE"];
const hash=b=>createHash("sha256").update(b).digest("hex");
const assets=[];
for(const name of files){
 const bytes=await fs.readFile(path.join(input,"runtime",name));
 if(!bytes.length||pinned[name]&&hash(bytes)!==pinned[name])throw Error("Invalid evaluated asset "+name);
 if(["heic-abi.mjs","heic-candidate-worker.mjs"].includes(name)){
  const source=await fs.readFile(path.join("scripts",name));if(!source.equals(bytes))throw Error("Source mismatch "+name);
 }
 assets.push({name,bytes,sha256:hash(bytes)});
}
await fs.rm(dest,{recursive:true,force:true});await fs.mkdir(dest,{recursive:true});
for(const a of assets)await fs.writeFile(path.join(dest,a.name),a.bytes);
await fs.writeFile(path.join(dest,"evaluation.json"),JSON.stringify({evaluationOnly:true,sourceRun:46290299903,artifact:15322071011,assets:assets.map(({name,bytes,sha256})=>({name,bytes:bytes.length,sha256}))},null,2));
console.log("STAGED_EVALUATION",assets.map(({name,bytes})=>[name,bytes.length]));
