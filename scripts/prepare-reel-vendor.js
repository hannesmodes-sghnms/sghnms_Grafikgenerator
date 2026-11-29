import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";

const VERSION="1.66.5";
const SHA256="42d6f069c9a96836f97be3a93a5c4fdceb3695217e04a07bf345ae597c0dc9c4";
const URL="https://github.com/Vanilagy/mediabunny/releases/download/v"+VERSION+"/mediabunny.min.mjs";
const ROOT=fileURLToPath(new globalThis.URL("../",import.meta.url));
const dir=path.join(ROOT,"public","vendor","mediabunny",VERSION);
const file=path.join(dir,"mediabunny.min.mjs");
const hash=b=>createHash("sha256").update(b).digest("hex");

await fs.mkdir(dir,{recursive:true});
let bytes=await fs.readFile(file).catch(()=>null);
if(!bytes||hash(bytes)!==SHA256){
  let lastError;
  for(let attempt=0;attempt<2;attempt++){
    try{
      const response=await fetch(URL,{signal:AbortSignal.timeout(60000)});
      if(!response.ok)throw Error("HTTP "+response.status);
      const candidate=Buffer.from(await response.arrayBuffer());
      if(hash(candidate)!==SHA256)throw Error("Mediabunny release SHA-256 mismatch");
      bytes=candidate;
      break;
    }catch(error){lastError=error;bytes=null;}
  }
  if(!bytes)throw lastError;
  await fs.writeFile(file+".tmp",bytes);
  await fs.rename(file+".tmp",file);
}
await fs.copyFile(path.join(ROOT,"third-party","mediabunny","LICENSE"),path.join(dir,"LICENSE"));
await fs.copyFile(path.join(ROOT,"third-party","mediabunny","NOTICE.md"),path.join(dir,"NOTICE.md"));
console.log("Mediabunny "+VERSION+" self-hosted bundle, SHA-256 verified");
