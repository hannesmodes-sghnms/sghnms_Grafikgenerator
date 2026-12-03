import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
const sha=b=>createHash("sha256").update(b).digest("hex");
// Explicit application closure including pinned inference assets, never local project data.
export const APPLICATION_ASSETS=Object.freeze([
 "index.html","entry.js","mount.js","app.js","app.css","offline.js",
 "engine/club-logos.js","engine/depth-artifact.js","engine/depth-quality.js","engine/depth-guidance.js","engine/project.js","engine/timeline.js","engine/templates.js","engine/drafts.js","engine/edit.js","engine/smart-crop.js","engine/render.js","engine/export.js","engine/audio-core.js","engine/audio.js","engine/design.js","engine/photo.js","engine/preview.js","engine/diagnostics.js","engine/history.js","engine/presets.js","engine/data-catalog.js","engine/data-client.js","engine/data-quality.js","engine/upcoming.js","engine/flow-catalog.js","engine/wrapped.js","engine/match-flow.js","engine/flow-client.js","engine/data-periods.js","engine/story.js","engine/data-motion.js","engine/data-render.js","engine/league-history.js","engine/standings-timeline.js","data/league-history.json","../reel-poc/data/data-core.js","../reel-poc/data/standings-core.js","../config.js","../assets/club-logos/index.json","../assets/club-logos/overrides/1yrb3n9.png","../assets/canva/slide-bg.png","../assets/sghnms_images/sghnms_bg.png","storage/projects.js","media/import.js","media/zip.js","media/person-client.js","media/person-worker.js","media/depth-client.js","media/depth-worker.js",
 "../reel-poc/depth/depth-core.js","../reel-poc/depth/depth-worker.js","../reel-poc/depth/motion-core.js","../reel-poc/depth/motion-renderer.js",
 "../vendor/reel-depth/v1/models/depth-anything-v2-small/preprocessor_config.json","../vendor/reel-depth/v1/models/depth-anything-v2-small/onnx/model_quantized.onnx","../vendor/reel-depth/v1/models/depth-anything-v2-small/README.md","../vendor/reel-depth/v1/licenses/model-LICENSE",
 "../reel-poc/crop/person-core.js","../reel-poc/crop/person-worker.js",
 "../vendor/reel-depth/v1/runtime/ort.wasm.bundle.min.mjs","../vendor/reel-depth/v1/runtime/ort-wasm-simd-threaded.mjs","../vendor/reel-depth/v1/runtime/ort-wasm-simd-threaded.wasm",
 "../vendor/reel-depth/v1/licenses/onnxruntime-LICENSE","../vendor/reel-depth/v1/licenses/onnxruntime-ThirdPartyNotices.txt","../vendor/reel-depth/v1/NOTICE.md",
 "../vendor/reel-person/v1/yolox_nano.onnx","../vendor/reel-person/v1/LICENSE","../vendor/reel-person/v1/NOTICE.md",
 "../reel-poc/compat/compat-core.js","../reel-poc/shared/edo.js","../reel-poc/encoding/core.js","../reel-poc/encoding/deterministic.js","../reel-poc/encoding/deterministic-core.js","../reel-poc/mixed/audio-core.js",
 "../vendor/mediabunny/1.66.5/mediabunny.min.mjs","../vendor/mediabunny/1.66.5/LICENSE","../vendor/mediabunny/1.66.5/NOTICE.md",
 "../vendor/sg-fonts/v2/edosz.ttf","../vendor/sg-fonts/v2/1001fonts-edo-sz-eula.txt",
 "../assets/fonts/BebasNeue-Bold.ttf","../assets/fonts/OFL.txt","../assets/fonts/About.txt"
]);
const CLUB_LOGO_ASSET=/^assets\/club-logos\/(?:overrides|raw)\/[A-Za-z0-9._-]+$/;
async function applicationAssets(dir){
 const sourcePath=path.resolve(dir,"../data/club-logos.json"),manifestPath=path.resolve(dir,"../assets/club-logos/index.json");
 let manifest;
 try{
  const raw=JSON.parse(await fs.readFile(sourcePath,"utf8")),clubs={},teams={};
  for(const [clubId,c] of Object.entries(raw?.clubs??{})){
   const asset=typeof c?.asset==="string"&&CLUB_LOGO_ASSET.test(c.asset)?c.asset:null,names=Array.isArray(c?.names)?c.names.filter(n=>typeof n==="string"&&n.trim()).slice(0,20):[];
   if(asset)clubs[clubId]={clubId,asset,names};
  }
  for(const [teamId,clubId] of Object.entries(raw?.teams??{}))if(clubs[clubId]&&/^\d{1,20}$/.test(teamId))teams[teamId]=clubId;
  manifest={clubs,teams};await fs.mkdir(path.dirname(manifestPath),{recursive:true});await fs.writeFile(manifestPath,JSON.stringify(manifest));
 }catch(error){
  if(error?.code!=="ENOENT")throw error;
  manifest=JSON.parse(await fs.readFile(manifestPath,"utf8"));
 }
 const logos=Object.values(manifest?.clubs??{}).map(c=>c?.asset).filter(asset=>typeof asset==="string"&&CLUB_LOGO_ASSET.test(asset)).map(asset=>"../"+asset);
 return [...new Set([...APPLICATION_ASSETS,...logos])];
}
export async function prepareReelApplicationOffline(dist){
 const dir=path.join(dist,"reels"),index=path.join(dir,"index.html"),sw=path.join(dist,"sw.js");
 const worker=await fs.readFile(sw,"utf8"),html=await fs.readFile(index,"utf8"),marker='name="reel-app-pack" content="development"';
 if(!worker.includes("const REEL_PACK = null; // APPLICATION_PACK_MARKER")||!html.includes(marker))throw Error("Application offline build marker missing");
 const files=await applicationAssets(dir),assets=await Promise.all(files.map(async file=>{const bytes=await fs.readFile(path.resolve(dir,file));return {path:file,bytes:bytes.length,sha256:sha(bytes)};}));
 const version=sha(JSON.stringify(assets)+worker).slice(0,20),patched=html.replace(marker,'name="reel-app-pack" content="'+version+'"');
 assets[0]={path:"index.html",bytes:Buffer.byteLength(patched),sha256:sha(patched)};
 const pack={version,assets};
 await fs.writeFile(index,patched);await fs.writeFile(sw,worker.replace("const REEL_PACK = null; // APPLICATION_PACK_MARKER","const REEL_PACK = "+JSON.stringify(pack)+";"));await fs.writeFile(path.join(dir,"pack.json"),JSON.stringify(pack,null,2));
 console.log("Reel application pack",version,assets.length,assets.reduce((n,a)=>n+a.bytes,0));
 return pack;
}
