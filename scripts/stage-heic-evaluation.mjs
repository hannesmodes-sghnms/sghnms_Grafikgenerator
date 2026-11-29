import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
const input=path.resolve(process.argv[2]||"");
if(!process.argv[2]||process.env.HEIC_EVALUATION!=="1")throw Error("Explicit CI evaluation only");
const dest=path.resolve("public/vendor/reel-heic/1.23.7");
const pinned={"decoder.mjs":"48364ebc2d7dcb3961111441a12096c5b8897f339d3796f28a510e6ac67e9460","decoder.wasm":"b5ec379c386539a3f01f15d75cd61ec6d44cd7c4341ddb85c60c4149a1413b4a"};
const files=["decoder.mjs","decoder.wasm","heic-abi.mjs","heic-candidate-worker.mjs","libheif-COPYING","libde265-COPYING","emscripten-LICENSE"];
const hash=b=>createHash("sha256").update(b).digest("hex");
const replacement=process.argv[3]?path.resolve(process.argv[3]):null;
if(replacement&&process.env.HEIC_REBUILD!=="1")throw Error("Explicit rebuild evaluation only");
const assets=[];
for(const name of files){
 const original=await fs.readFile(path.join(input,"runtime",name));
 if(!original.length||pinned[name]&&hash(original)!==pinned[name])throw Error("Invalid evaluated asset "+name);
 const bytes=replacement&&pinned[name]?await fs.readFile(path.join(replacement,name)):original;
 if(!bytes.length)throw Error("Empty replacement asset "+name);
 if(["heic-abi.mjs","heic-candidate-worker.mjs"].includes(name)){
  const source=await fs.readFile(path.join("scripts",name));if(!source.equals(bytes))throw Error("Source mismatch "+name);
 }
 assets.push({name,bytes,sha256:hash(bytes)});
}
await fs.rm(dest,{recursive:true,force:true});await fs.mkdir(dest,{recursive:true});
for(const a of assets)await fs.writeFile(path.join(dest,a.name),a.bytes);
await fs.writeFile(path.join(dest,"evaluation.json"),JSON.stringify({evaluationOnly:true,build:replacement?"source-rebuild":"original-vendored",sourceRun:46290299903,artifact:15322071011,assets:assets.map(({name,bytes,sha256})=>({name,bytes:bytes.length,sha256}))},null,2));
console.log("STAGED_EVALUATION",assets.map(({name,bytes})=>[name,bytes.length]));

// Source delivery is intentionally outside the offline pack. Only explicit CI staging.
const sourceDelivery=path.join(dest,"corresponding-source");
await fs.mkdir(sourceDelivery,{recursive:true});
await fs.cp(path.join(input,"source"),path.join(sourceDelivery,"source"),{recursive:true});
await fs.cp(path.join(input,"runtime"),path.join(sourceDelivery,"runtime"),{recursive:true,filter:f=>!["decoder.mjs","decoder.wasm"].includes(path.basename(f))});
for(const name of ["PROVENANCE.txt","README.md","VENDOR-NOTICE.md","SHA256SUMS","EVALUATION-SHA256SUMS"])await fs.copyFile(path.join(input,name),path.join(sourceDelivery,name));
await fs.copyFile("scripts/rebuild-heic-vendor.sh",path.join(sourceDelivery,"rebuild-heic-vendor.sh"));
await fs.copyFile("docs/reelgenerator/HEIC_DISTRIBUTION.md",path.join(sourceDelivery,"DISTRIBUTION.md"));
// Keep the original binary pair alongside the source checksums so the complete
// audited package is independently verifiable even during replacement evaluation.
for(const name of Object.keys(pinned))await fs.copyFile(path.join(input,"runtime",name),path.join(sourceDelivery,"runtime",name));
const notice=`<!doctype html><html lang="de"><meta charset="utf-8"><title>HEIC Decoder: Lizenzen und Quellcode</title><h1>HEIC Decoder – Evaluierung, keine produktive Freigabe</h1><p>libheif 1.23.7 und libde265 1.1.3, Copyright Struktur AG und Dirk Farin, GNU LGPL v3; Emscripten SDK 4.0.20. Der Decoder ist ein separat geladenes JS/WASM-Modul. Keine Einschränkung der LGPL-Rechte durch diese Hinweise.</p><ul><li><a href="libheif-COPYING">libheif LGPL/GPL/MIT</a></li><li><a href="libde265-COPYING">libde265 LGPL/GPL/MIT</a></li><li><a href="emscripten-LICENSE">Emscripten-Lizenz</a></li><li><a href="corresponding-source/DISTRIBUTION.md">Distribution und Wiederaufbau</a></li><li><a href="corresponding-source/SHA256SUMS">Prüfsummen des Originalpakets</a></li><li><a href="corresponding-source/source/libheif-source.tar.gz">libheif-Quellen</a></li><li><a href="corresponding-source/source/libde265-source.tar.gz">libde265-Quellen</a></li><li><a href="corresponding-source/source/emsdk-source.tar.gz">emsdk-Quellen</a></li><li><a href="corresponding-source/source/emscripten-4.0.20-source.tar.gz">Emscripten-Quellen</a></li><li><a href="corresponding-source/source/project/scripts/heic-bridge.cpp">Bridge-Quellcode</a></li><li><a href="corresponding-source/rebuild-heic-vendor.sh">Rebuild-Skript</a></li></ul></html>`;
await fs.writeFile(path.join(dest,"licenses.html"),notice);
for(const relative of ["reel-poc/compat/index.html","reel-poc/offline/index.html"]){
 const target=path.resolve("public",relative),html=await fs.readFile(target,"utf8");
 await fs.writeFile(target,html.replace("</section>",'<p><a href="../../vendor/reel-heic/1.23.7/licenses.html">HEIC-Decoder: Lizenzen und Quellcode</a></p></section>'));
}
