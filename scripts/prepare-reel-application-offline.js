import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
const sha=b=>createHash("sha256").update(b).digest("hex");
// Explicit application closure, not the PoC models or private/local projects.
export const APPLICATION_ASSETS=Object.freeze([
 "index.html","entry.js","app.js","app.css","offline.js","manifest.json",
 "engine/project.js","engine/timeline.js","engine/render.js","engine/export.js","storage/projects.js","media/import.js",
 "../reel-poc/compat/compat-core.js","../reel-poc/shared/edo.js","../reel-poc/encoding/core.js","../reel-poc/encoding/deterministic.js","../reel-poc/encoding/deterministic-core.js","../reel-poc/mixed/audio-core.js",
 "../vendor/mediabunny/1.66.5/mediabunny.min.mjs","../vendor/mediabunny/1.66.5/LICENSE",
 "../vendor/reel-fonts/v1/edo.ttf","../vendor/reel-fonts/v1/1001fonts-edo-eula.txt",
 "../assets/fonts/BebasNeue-Bold.ttf","../assets/fonts/OFL.txt","../assets/fonts/About.txt",
 "../assets/app/icon-192.png","../assets/app/icon-512.png","../assets/app/icon-512-maskable.png"
]);
export async function prepareReelApplicationOffline(dist){
 const dir=path.join(dist,"reels"),index=path.join(dir,"index.html"),sw=path.join(dir,"sw.js");
 const worker=await fs.readFile(sw,"utf8"),html=await fs.readFile(index,"utf8"),marker='name="reel-app-pack" content="development"';
 if(!worker.includes("const PACK = null; // APPLICATION_PACK_MARKER")||!html.includes(marker))throw Error("Application offline build marker missing");
 const assets=await Promise.all(APPLICATION_ASSETS.map(async file=>{const bytes=await fs.readFile(path.resolve(dir,file));return {path:file,bytes:bytes.length,sha256:sha(bytes)};}));
 const version=sha(JSON.stringify(assets)+worker).slice(0,20),patched=html.replace(marker,'name="reel-app-pack" content="'+version+'"');
 assets[0]={path:"index.html",bytes:Buffer.byteLength(patched),sha256:sha(patched)};
 const pack={version,assets};
 await fs.writeFile(index,patched);await fs.writeFile(sw,worker.replace("const PACK = null; // APPLICATION_PACK_MARKER","const PACK = "+JSON.stringify(pack)+";"));await fs.writeFile(path.join(dir,"pack.json"),JSON.stringify(pack,null,2));
 console.log("Reel application pack",version,assets.length,assets.reduce((n,a)=>n+a.bytes,0));
 return pack;
}
