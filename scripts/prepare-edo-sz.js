// Shared graphics/Reel font. Pin the exact owner-provided TTF, without modifying glyphs.
import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
import {fetchVerifiedAsset} from "./fetch-verified-asset.js";

export const EDO_SZ_SHA256="bc67cf1c852c6d4ffbb7bc8fb4cd702d293ee49bda3de12c94e3635d80a4d55b";
export const EDO_SZ_PATH="vendor/sg-fonts/v2/edosz.ttf";
export const EDO_SZ_BYTES=48820;
// These commit-pinned public mirrors contain the exact same Git blob as the
// owner-provided ZIP. Used only at build time, never from a browser.
const MIRRORS=[
 "https://raw.githubusercontent.com/adam-lynch/fonts/664674549376e2fd5fc0b1c035b930b573063043/edosz.ttf",
 "https://raw.githubusercontent.com/leon196/DingDong/d7d7577c7a1a90b52fef83b39d35467a8ed3167b/Assets/Fonts/edosz.ttf"
];
const root=fileURLToPath(new URL("../",import.meta.url));
export function verifyEdoSz(bytes){
 return !!bytes&&bytes.length===EDO_SZ_BYTES&&createHash("sha256").update(bytes).digest("hex")===EDO_SZ_SHA256;
}
export async function prepareEdoSz({localPath=process.env.SGHNMS_EDO_SZ_PATH,fetchAsset=fetchVerifiedAsset}={}){
 const file=path.join(root,"public",EDO_SZ_PATH),dir=path.dirname(file);
 let bytes;
 if(localPath){
  bytes=await fs.readFile(localPath);
  if(!verifyEdoSz(bytes))throw Error("Provided Edo SZ TTF differs from the approved original");
 }else{
  bytes=await fs.readFile(file).catch(error=>{if(error.code==="ENOENT")return null;throw error;});
  if(!verifyEdoSz(bytes)){
   let last;
   for(const url of MIRRORS){
    try{bytes=await fetchAsset(url,EDO_SZ_SHA256);if(!verifyEdoSz(bytes))throw Error("Edo SZ integrity mismatch");last=null;break;}
    catch(error){last=error;bytes=null;}
   }
   if(last||!verifyEdoSz(bytes))throw Error("Unable to provision the verified Edo SZ font",{cause:last});
  }
 }
 if(!verifyEdoSz(bytes))throw Error("Edo SZ integrity mismatch");
 await fs.mkdir(dir,{recursive:true});
 await fs.writeFile(file+".tmp",bytes);await fs.rename(file+".tmp",file);
 await fs.copyFile(path.join(root,"third-party/edo-sz/1001fonts-edo-sz-eula.txt"),path.join(dir,"1001fonts-edo-sz-eula.txt"));
 // Do not accidentally ship the superseded synthetic-umlaut binary from an old local build.
 await fs.rm(path.join(root,"public/vendor/reel-fonts"),{recursive:true,force:true});
 console.log("Shared Edo SZ TTF verified:",EDO_SZ_SHA256);
}
