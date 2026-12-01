import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";

const VERSION="1.66.5";
const SHA256="42d6f069c9a96836f97be3a93a5c4fdceb3695217e04a07bf345ae597c0dc9c4";
const ASSET="mediabunny.min.mjs";
const DIRECT="https://github.com/Vanilagy/mediabunny/releases/download/v"+VERSION+"/"+ASSET;
const API="https://api.github.com/repos/Vanilagy/mediabunny/releases/tags/v"+VERSION;
const ROOT=fileURLToPath(new globalThis.URL("../",import.meta.url));
const dir=path.join(ROOT,"public","vendor","mediabunny",VERSION);
const file=path.join(dir,ASSET);
const hash=b=>createHash("sha256").update(b).digest("hex");
const headers=accept=>{const h={"User-Agent":"sghnms-grafikgenerator-build","Accept":accept};const token=process.env.GITHUB_TOKEN||process.env.GH_TOKEN;if(token)h.Authorization="Bearer "+token;return h;};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function fetchBytes(url,{accept="application/octet-stream",attempts=3}={}){
 let last;
 for(let attempt=1;attempt<=attempts;attempt++){
  try{
   const response=await fetch(url,{headers:headers(accept),redirect:"follow",signal:AbortSignal.timeout(60000)});
   if(response.ok)return Buffer.from(await response.arrayBuffer());
   last=Error("HTTP "+response.status+" "+url);
  }catch(error){last=error;}
  if(attempt<attempts)await sleep(attempt*1000);
 }
 throw last;
}
async function download(){
 try{
  const meta=await fetch(API,{headers:headers("application/vnd.github+json"),signal:AbortSignal.timeout(30000)});
  if(meta.ok){
   const release=await meta.json(),asset=release.assets?.find(a=>a.name===ASSET);
   if(asset?.url){
    const candidate=await fetchBytes(asset.url);
    if(hash(candidate)===SHA256)return candidate;
   }
  }
 }catch{}
 const candidate=await fetchBytes(DIRECT);
 if(hash(candidate)!==SHA256)throw Error("Mediabunny release SHA-256 mismatch");
 return candidate;
}

await fs.mkdir(dir,{recursive:true});
let bytes=await fs.readFile(file).catch(()=>null);
if(!bytes||hash(bytes)!==SHA256){
  bytes=await download();
  if(hash(bytes)!==SHA256)throw Error("Mediabunny release SHA-256 mismatch");
  await fs.writeFile(file+".tmp",bytes);
  await fs.rename(file+".tmp",file);
}
await fs.copyFile(path.join(ROOT,"third-party","mediabunny","LICENSE"),path.join(dir,"LICENSE"));
await fs.copyFile(path.join(ROOT,"third-party","mediabunny","NOTICE.md"),path.join(dir,"NOTICE.md"));
console.log("Mediabunny "+VERSION+" self-hosted bundle, SHA-256 verified");
