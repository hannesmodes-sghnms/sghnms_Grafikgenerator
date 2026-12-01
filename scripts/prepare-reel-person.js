import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url)),dir=path.join(root,"public/vendor/reel-person/v1");
const file=path.join(dir,"yolox_nano.onnx"),hash="c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d";
const release="0.1.1rc0",assetName="yolox_nano.onnx",direct="https://github.com/Megvii-BaseDetection/YOLOX/releases/download/"+release+"/"+assetName;
const verify=b=>b?.length===3659407&&createHash("sha256").update(b).digest("hex")===hash;
const headers=()=>{const h={"User-Agent":"sghnms-grafikgenerator-build","Accept":"application/octet-stream"};const token=process.env.GITHUB_TOKEN||process.env.GH_TOKEN;if(token)h.Authorization="Bearer "+token;return h;};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function fetchBytes(url,{accept="application/octet-stream"}={}){
 let last;
 for(let attempt=1;attempt<=3;attempt++){
  try{
   const h=headers();h.Accept=accept;
   const res=await fetch(url,{headers:h,redirect:"follow",signal:AbortSignal.timeout(60000)});
   if(res.ok)return Buffer.from(await res.arrayBuffer());
   last=Error("HTTP "+res.status+" "+url);
  }catch(error){last=error;}
  if(attempt<3)await sleep(1000*attempt);
 }
 throw last;
}
async function download(){
 // Prefer the authenticated Releases API in CI. It avoids transient release-redirect
 // failures (including GitHub HTTP 618) while preserving the exact pinned asset/hash.
 try{
  const apiHeaders=headers();apiHeaders.Accept="application/vnd.github+json";
  const meta=await fetch("https://api.github.com/repos/Megvii-BaseDetection/YOLOX/releases/tags/"+release,{headers:apiHeaders,signal:AbortSignal.timeout(30000)});
  if(meta.ok){
   const releaseJson=await meta.json(),asset=releaseJson.assets?.find(a=>a.name===assetName);
   if(asset?.url){
    const bytes=await fetchBytes(asset.url);
    if(verify(bytes))return bytes;
   }
  }
 }catch{}
 const bytes=await fetchBytes(direct);
 if(!verify(bytes))throw Error("YOLOX SHA256 mismatch");
 return bytes;
}
await fs.mkdir(dir,{recursive:true});
let bytes=await fs.readFile(file).catch(()=>null);
if(!verify(bytes)){bytes=await download();if(!verify(bytes))throw Error("YOLOX SHA256 mismatch");await fs.writeFile(file,bytes);}
for(const f of ["LICENSE","NOTICE.md"])await fs.copyFile(path.join(root,"third-party/yolox",f),path.join(dir,f));
console.log("YOLOX-Nano official ONNX model verified");
