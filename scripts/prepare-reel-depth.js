import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import os from "node:os";
const exec=promisify(execFile);
const ROOT=fileURLToPath(new URL("../",import.meta.url));
const dir=path.join(ROOT,"public","vendor","reel-depth","v1");
const revision="4472b7362082ad9968fee890ca0f1e5aca36b93d";
const modelHash="fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d";
const modelDir=path.join(dir,"models","depth-anything-v2-small");
const weights=path.join(modelDir,"onnx","model_quantized.onnx");
const hash=b=>createHash("sha256").update(b).digest("hex");
const files=["runtime/ort.webgpu.bundle.min.mjs","runtime/ort-wasm-simd-threaded.jsep.mjs","runtime/ort-wasm-simd-threaded.jsep.wasm","licenses/onnxruntime-LICENSE","licenses/onnxruntime-ThirdPartyNotices.txt","licenses/model-LICENSE","models/depth-anything-v2-small/config.json","models/depth-anything-v2-small/preprocessor_config.json","models/depth-anything-v2-small/README.md","NOTICE.md"];
async function pack(spec,where){
  await fs.mkdir(where,{recursive:true});
  const npm=process.platform==="win32"?"npm.cmd":"npm";
  const {stdout}=await exec(npm,["pack",spec,"--ignore-scripts","--json","--pack-destination",where,"--registry=https://registry.npmjs.org"],{cwd:where,timeout:60000,maxBuffer:4*1024*1024});
  const info=JSON.parse(stdout)[0];
  if(!info?.integrity||!info.filename)throw Error("Missing npm pack integrity: "+spec);
  const tarball=path.join(where,info.filename);
  const [algorithm,digest]=info.integrity.split("-");
  if(algorithm!=="sha512"||createHash("sha512").update(await fs.readFile(tarball)).digest("base64")!==digest)throw Error("npm integrity mismatch");
  await exec("tar",["-xzf",tarball,"-C",where],{timeout:30000});
  return {root:path.join(where,"package"),integrity:info.integrity,files:info.files.map(f=>f.path)};
}
async function copy(src,dst){await fs.mkdir(path.dirname(dst),{recursive:true});await fs.copyFile(src,dst);}
async function retrieve(url,dest,expectedHash){
  const res=await fetch(url,{signal:AbortSignal.timeout(60000)});
  if(!res.ok)throw Error("Asset "+url+": HTTP "+res.status);
  const bytes=Buffer.from(await res.arrayBuffer());
  if(!bytes.length||expectedHash&&hash(bytes)!==expectedHash)throw Error("Asset integrity mismatch: "+url);
  await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes);
}
const ortVersion="1.22.0";
const ortCommit="f217402897f40ebba457e2421bc0a4702771968e";
async function ortNotice(pkg,filename,dest,temp){
  const found=pkg.files.find(f=>path.basename(f).toLowerCase()===filename.toLowerCase());
  if(found){await copy(path.join(pkg.root,found),dest);return;}
  const urls=[
    "https://raw.githubusercontent.com/microsoft/onnxruntime/"+ortCommit+"/"+filename,
    "https://raw.githubusercontent.com/microsoft/onnxruntime/v"+ortVersion+"/"+filename,
    "https://github.com/microsoft/onnxruntime/raw/"+ortCommit+"/"+filename,
    "https://cdn.jsdelivr.net/gh/microsoft/onnxruntime@"+ortCommit+"/"+filename
  ];
  const errors=[];
  for(const url of urls){
    try{
      await retrieve(url,dest);
      const content=await fs.readFile(dest,"utf8");
      const valid=filename==="LICENSE"?content.includes("MIT License")&&content.includes("Microsoft Corporation"):content.includes("THIRD PARTY SOFTWARE NOTICES AND INFORMATION")&&content.length>10000;
      if(!valid)throw Error("Unexpected notice contents");
      console.log("ORT release notice: "+url);
      return;
    }catch(error){errors.push(error.message);}
  }
  // Try the same release's official source archive and packaged notices.
  // Never publish the runtime without the actual notices.
  const archives=[
    ["https://github.com/microsoft/onnxruntime/archive/refs/tags/v"+ortVersion+".tar.gz","onnxruntime-"+ortVersion+"/"+filename],
    ["https://github.com/microsoft/onnxruntime/releases/download/v"+ortVersion+"/onnxruntime-linux-x64-"+ortVersion+".tgz","onnxruntime-linux-x64-"+ortVersion+"/"+filename],
    ["https://codeload.github.com/microsoft/onnxruntime/tar.gz/"+ortCommit,"onnxruntime-"+ortCommit+"/"+filename]
  ];
  for(const [url,member] of archives){
    const archive=path.join(temp,"ort-source-"+filename+".tar.gz");
    try{
      await retrieve(url,archive);
      const {stdout}=await exec("tar",["-xOzf",archive,member],{timeout:60000,maxBuffer:4*1024*1024});
      if(filename==="LICENSE"?!(stdout.includes("MIT License")&&stdout.includes("Microsoft Corporation")):!(stdout.includes("THIRD PARTY SOFTWARE NOTICES AND INFORMATION")&&stdout.length>10000))throw Error("Unexpected packaged notice contents");
      await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,stdout);
      console.log("ORT release notice archive: "+url);
      return;
    }catch(error){errors.push(error.message);}
  }
  throw Error("Unable to obtain ORT "+filename+" from exact release: "+errors.join(" | "));
}
async function valid(){
  try{
    if(hash(await fs.readFile(weights))!==modelHash)return false;
    const manifest=JSON.parse(await fs.readFile(path.join(dir,"manifest.json"),"utf8"));
    if(manifest.revision!==revision||manifest.ort!==ortVersion||manifest.runtime!=="direct-ort-v1")return false;
    for(const f of files){const bytes=await fs.readFile(path.join(dir,f));if(!bytes.length||hash(bytes)!==manifest.sha256[f])return false;}
    return true;
  }catch{return false;}
}
if(!(await valid())){
  await fs.rm(dir,{recursive:true,force:true});
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),"sgh-depth-"));
  try{
    const ort=await pack("onnxruntime-web@"+ortVersion,path.join(temp,"ort"));
    for(const f of ["ort.webgpu.bundle.min.mjs","ort-wasm-simd-threaded.jsep.mjs","ort-wasm-simd-threaded.jsep.wasm"]){
      await copy(path.join(ort.root,"dist",f),path.join(dir,"runtime",f));
    }
    const modelRoot="https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/"+revision+"/";
    await Promise.all([
      ortNotice(ort,"LICENSE",path.join(dir,"licenses","onnxruntime-LICENSE"),temp),
      ortNotice(ort,"ThirdPartyNotices.txt",path.join(dir,"licenses","onnxruntime-ThirdPartyNotices.txt"),temp),
      retrieve("https://www.apache.org/licenses/LICENSE-2.0.txt",path.join(dir,"licenses","model-LICENSE")),
      ...["config.json","preprocessor_config.json","README.md","onnx/model_quantized.onnx"].map(f=>retrieve(modelRoot+f,path.join(modelDir,f),f.endsWith(".onnx")?modelHash:undefined))
    ]);
    const cfg=JSON.parse(await fs.readFile(path.join(modelDir,"preprocessor_config.json"),"utf8"));
    if(cfg.image_processor_type!=="DPTImageProcessor"||cfg.ensure_multiple_of!==14||cfg.size?.width!==518||cfg.size?.height!==518||!cfg.keep_aspect_ratio||!cfg.do_normalize||!cfg.do_rescale)throw Error("Unexpected model preprocessing contract");
    const notice="Depth Anything V2 Small (Apache-2.0), ONNX Community conversion at "+revision+"; https://huggingface.co/onnx-community/depth-anything-v2-small/tree/"+revision+"\nONNX Runtime Web "+ortVersion+" (MIT and third-party notices): https://github.com/microsoft/onnxruntime/tree/v"+ortVersion+"\nOfficial release notices and unmodified browser bundle. See licenses/ and model card.\n";
    await fs.writeFile(path.join(dir,"NOTICE.md"),notice);
    const sha256={};for(const f of files)sha256[f]=hash(await fs.readFile(path.join(dir,f)));
    await fs.writeFile(path.join(dir,"manifest.json"),JSON.stringify({revision,ort:ortVersion,runtime:"direct-ort-v1",npmIntegrity:ort.integrity,modelHash,sha256},null,2));
    if(!(await valid()))throw Error("Depth asset validation failed");
  }finally{await fs.rm(temp,{recursive:true,force:true});}
}
console.log("Reel depth PoC assets verified");
