const {createHash}=require("node:crypto");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),{execFileSync}=require("node:child_process");
const root=process.env.HEIC_TEST_ROOT;
if(!root)throw Error("Temporary dependency root required");
const {chromium}=require(path.join(root,"node_modules/playwright"));
const lib=path.join(root,"node_modules/libheif-js"),bundle=path.join(lib,"libheif-wasm/libheif-bundle.mjs");
const pkg=JSON.parse(fs.readFileSync(path.join(lib,"package.json"),"utf8"));
const lock=JSON.parse(fs.readFileSync(path.join(root,"package-lock.json"),"utf8"));
if(pkg.version!=="1.23.5")throw Error("Unexpected decoder version");
console.log("PACKAGE",JSON.stringify({version:pkg.version,license:pkg.license,integrity:lock.packages["node_modules/libheif-js"].integrity,bundleBytes:fs.statSync(bundle).size,bundleSha256:createHash("sha256").update(fs.readFileSync(bundle)).digest("hex"),licenseFiles:fs.readdirSync(lib).filter(s=>/license|copying/i.test(s)),wasmFiles:fs.readdirSync(path.dirname(bundle)).filter(s=>/license|copying/i.test(s))}));
const worker=`import createLibheif from "/decoder.mjs";
const libheif=await createLibheif();
self.onmessage=async e=>{
 const started=performance.now();let images=[],decoder=null;
 try{
  const bytes=new Uint8Array(e.data);
  if(bytes.length>32*1024*1024)throw Error("File size limit");
  decoder=new libheif.HeifDecoder();images=decoder.decode(bytes);
  const primary=images.find(x=>x.is_primary());
  if(!primary)throw Error("Primary image missing");
  const width=primary.get_width(),height=primary.get_height();
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>16000000)throw Error("Image pixel limit");
  const pixels=new Uint8ClampedArray(width*height*4);
  await new Promise((resolve,reject)=>primary.display({data:pixels,width,height},r=>r?resolve():reject(Error("HEIC display failed"))));
  self.postMessage({width,height,count:images.length,ms:performance.now()-started,pixels},[pixels.buffer]);
 }catch(error){self.postMessage({error:String(error.message||error)});}
 finally{for(const image of images)image.free();if(decoder?.decoder)libheif.heif_context_free(decoder.decoder);}
};`;
const server=http.createServer((req,res)=>{
 res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'");
 if(req.url==="/decoder.mjs"){res.setHeader("Content-Type","text/javascript");res.end(fs.readFileSync(bundle));}
 else if(req.url==="/worker.mjs"){res.setHeader("Content-Type","text/javascript");res.end(worker);}
 else if(req.url==="/"){res.setHeader("Content-Type","text/html");res.end("<!doctype html><title>Temporary HEIC test</title><canvas id=c></canvas>");}
 else{res.statusCode=404;res.end();}
});
async function main(){
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--disable-dev-shm-usage"]});
 try{
  const page=await browser.newPage();
  const url="http://127.0.0.1:"+server.address().port+"/";
  await page.goto(url);
  console.log("BROWSER",browser.version());
  for(const [width,height] of [[480,640],[3024,4032]]){
   const png=path.join(root,"synthetic-"+width+".png"),heic=path.join(root,"synthetic-"+width+".heic");
   const png64=await page.evaluate(({width,height})=>{
    const c=document.createElement("canvas");c.width=width;c.height=height;const x=c.getContext("2d");
    x.fillStyle="#dd2020";x.fillRect(0,0,width/2,height);
    x.fillStyle="#2038d0";x.fillRect(width/2,0,width/2,height);
    x.fillStyle="#1fc04a";x.fillRect(0,0,width,height/4);
    return c.toDataURL("image/png").split(",")[1];
   },{width,height});
   fs.writeFileSync(png,Buffer.from(png64,"base64"));
   console.log("SIPS",execFileSync("sips",["-s","format","heic",png,"--out",heic],{encoding:"utf8"}).trim());
   const b=fs.readFileSync(heic);
   if(b.toString("ascii",4,8)!=="ftyp")throw Error("Expected ISO BMFF synthetic HEIC");
   const result=await page.evaluate(async({data,width,height})=>{
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const blob=new Blob([bytes],{type:"image/heic"}),u=URL.createObjectURL(blob);
    let native=false;try{const i=new Image();i.src=u;await i.decode();native=true;}catch{}finally{URL.revokeObjectURL(u);}
    const started=performance.now(),w=new Worker("/worker.mjs",{type:"module"});
    try{
     const r=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error("Worker timeout")),60000);w.onmessage=e=>{clearTimeout(timeout);resolve(e.data);};w.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};w.postMessage(bytes.buffer,[bytes.buffer]);});
     if(r.error)throw Error(r.error);
     const canvas=document.getElementById("c");canvas.width=r.width;canvas.height=r.height;const ctx=canvas.getContext("2d");ctx.putImageData(new ImageData(r.pixels,r.width,r.height),0,0);
     const rgb=(x,y)=>Array.from(ctx.getImageData(Math.floor(x*r.width),Math.floor(y*r.height),1,1).data);
     const red=rgb(.25,.65),blue=rgb(.75,.65),green=rgb(.5,.1);
     return {native,width:r.width,height:r.height,primaryCount:r.count,workerDecodeMs:r.ms,wallMs:performance.now()-started,red,blue,green,valid:r.width===width&&r.height===height&&red[0]>red[2]+70&&blue[2]>blue[0]+70&&green[1]>green[0]+70};
    }finally{w.terminate();}
   },{data:b.toString("base64"),width,height});
   console.log("HEIC_RESULT",JSON.stringify({sourceBytes:b.length,majorBrand:b.toString("ascii",8,12),...result}));
   if(!result.valid)throw Error("Decoded pixels or dimensions differ");
  }
  console.log("FINAL_RESULT passed");
 }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;server.close();});
