import fs from "node:fs/promises";
import path from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url)),dir=path.join(root,"public/vendor/reel-person/v1");
const file=path.join(dir,"yolox_nano.onnx"),hash="c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d";
const url="https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_nano.onnx";
const verify=b=>b?.length===3659407&&createHash("sha256").update(b).digest("hex")===hash;
await fs.mkdir(dir,{recursive:true});
let bytes=await fs.readFile(file).catch(()=>null);
if(!verify(bytes)){const r=await fetch(url,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw Error("YOLOX asset HTTP "+r.status);bytes=Buffer.from(await r.arrayBuffer());if(!verify(bytes))throw Error("YOLOX SHA256 mismatch");await fs.writeFile(file,bytes);}
for(const f of ["LICENSE","NOTICE.md"])await fs.copyFile(path.join(root,"third-party/yolox",f),path.join(dir,f));
console.log("YOLOX-Nano official ONNX model verified");
