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
const files=["runtime/transformers.min.js","runtime/ort-wasm-simd-threaded.jsep.mjs","runtime/ort-wasm-simd-threaded.jsep.wasm","licenses/transformers-LICENSE","licenses/onnxruntime-LICENSE","licenses/onnxruntime-ThirdPartyNotices.txt","licenses/jinja-LICENSE","licenses/model-LICENSE","models/depth-anything-v2-small/config.json","models/depth-anything-v2-small/preprocessor_config.json","models/depth-anything-v2-small/README.md","NOTICE.md"];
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
async function copyNotice(pkg,kind,dest){
  const pattern=kind==="license"?/^(license|licence)(\\.(txt|md))?$/i:/^third[ _-]?party[ _-]?notices?(\\.(txt|md))?$/i;
  const matches=pkg.files.filter(f=>pattern.test(path.basename(f))).sort((a,b)=>a.split("/").length-b.split("/").length||a.localeCompare(b));
  if(!matches.length)throw Error("Missing "+kind+" in "+pkg.root+"; available notice files: "+pkg.files.filter(f=>/license|notice|copyright/i.test(f)).join(", ")+"; root entries: "+pkg.files.filter(f=>!f.includes("/")).join(", "));
  console.log("Using packaged "+kind+": "+matches[0]);
  await copy(path.join(pkg.root,matches[0]),dest);
}
async function ortNotice(pkg,filename,dest){
  const wanted=filename.toLowerCase();
  const match=pkg.files.find(f=>path.basename(f).toLowerCase()===wanted);
  if(match){await copy(path.join(pkg.root,match),dest);return;}
  const commitText=await fs.readFile(path.join(pkg.root,"__commit.txt"),"utf8");
  const commit=commitText.match(/\\b[0-9a-f]{40}\\b/i)?.[0]??commitText.match(/\\b89f8206ba4[0-9a-f]*\\b/i)?.[0];
  if(!commit||!commit.toLowerCase().startsWith("89f8206ba4"))throw Error("Cannot verify ORT source commit: "+commitText.slice(0,200));
  const url="https://raw.githubusercontent.com/microsoft/onnxruntime/"+commit+"/"+filename;
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error("ORT "+filename+" at "+commit+": HTTP "+response.status);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(!bytes.length)throw Error("Empty ORT notice "+filename);
  await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,bytes);
  console.log("Using ORT "+filename+" at "+commit);
}
async function download(relative,dest){
  const res=await fetch("https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/"+revision+"/"+relative,{signal:AbortSignal.timeout(60000)});
  if(!res.ok)throw Error("Model asset "+relative+": HTTP "+res.status);
  const b=Buffer.from(await res.arrayBuffer());
  if(relative.endsWith(".onnx")&&hash(b)!==modelHash)throw Error("Model SHA-256 mismatch");
  await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,b);
}
async function valid(){
  try{
    if(hash(await fs.readFile(weights))!==modelHash)return false;
    const manifest=JSON.parse(await fs.readFile(path.join(dir,"manifest.json"),"utf8"));
    if(manifest.revision!==revision||manifest.transformers!=="3.8.1"||manifest.ort!=="1.22.0-dev.20250409-89f8206ba4")return false;
    for(const f of files){const b=await fs.readFile(path.join(dir,f));if(!b.length||hash(b)!==manifest.sha256[f])return false;}
    return true;
  }catch{return false;}
}
if(!(await valid())){
  await fs.rm(dir,{recursive:true,force:true});
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),"sgh-depth-"));
  try{
    const [tr,ort,jinja]=await Promise.all([
      pack("@huggingface/transformers@3.8.1",path.join(temp,"tr")),
      pack("onnxruntime-web@1.22.0-dev.20250409-89f8206ba4",path.join(temp,"ort")),
      pack("@huggingface/jinja@0.5.3",path.join(temp,"jinja"))
    ]);
    for(const f of ["transformers.min.js","ort-wasm-simd-threaded.jsep.mjs","ort-wasm-simd-threaded.jsep.wasm"]){
      const primary=path.join(tr.root,"dist",f);
      const src=await fs.access(primary).then(()=>primary,()=>path.join(ort.root,"dist",f));
      await copy(src,path.join(dir,"runtime",f));
    }
    await copyNotice(tr,"license",path.join(dir,"licenses","transformers-LICENSE"));
    await ortNotice(ort,"LICENSE",path.join(dir,"licenses","onnxruntime-LICENSE"));
    await ortNotice(ort,"ThirdPartyNotices.txt",path.join(dir,"licenses","onnxruntime-ThirdPartyNotices.txt"));
    await copyNotice(jinja,"license",path.join(dir,"licenses","jinja-LICENSE"));
    await copy(path.join(dir,"licenses","transformers-LICENSE"),path.join(dir,"licenses","model-LICENSE"));
    await Promise.all(["config.json","preprocessor_config.json","README.md","onnx/model_quantized.onnx"].map(f=>download(f,path.join(modelDir,f))));
    const notice="Depth Anything V2 Small (Apache-2.0), ONNX Community conversion at "+revision+"; https://huggingface.co/onnx-community/depth-anything-v2-small/tree/"+revision+"\nTransformers.js 3.8.1 (Apache-2.0): https://github.com/huggingface/transformers.js/tree/3.8.1\nONNX Runtime Web 1.22.0-dev.20250409-89f8206ba4 (MIT and third-party notices): https://github.com/microsoft/onnxruntime\nHugging Face Jinja 0.5.3 (MIT): https://github.com/huggingface/huggingface.js\nUnmodified upstream distributable runtime and model. See licenses/ and model card.\n";
    await fs.writeFile(path.join(dir,"NOTICE.md"),notice);
    const sha256={};for(const f of files)sha256[f]=hash(await fs.readFile(path.join(dir,f)));
    await fs.writeFile(path.join(dir,"manifest.json"),JSON.stringify({revision,transformers:"3.8.1",ort:"1.22.0-dev.20250409-89f8206ba4",jinja:"0.5.3",npmIntegrity:{transformers:tr.integrity,ort:ort.integrity,jinja:jinja.integrity},modelHash,sha256},null,2));
    if(!(await valid()))throw Error("Depth asset validation failed");
  }finally{await fs.rm(temp,{recursive:true,force:true});}
}
console.log("Reel depth PoC assets verified");
