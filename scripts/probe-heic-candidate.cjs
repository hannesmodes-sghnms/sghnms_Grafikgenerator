const {createHash}=require("node:crypto");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const root=process.env.HEIC_TEST_ROOT;
const {chromium}=require(path.join(root,"node_modules/playwright"));
const dir=path.join(root,"decoder");
const worker=fs.readFileSync(path.join(__dirname,"heic-candidate-worker.mjs"),"utf8");
const server=http.createServer((req,res)=>{
 res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'");
 if(req.url==="/decoder.mjs"||req.url==="/decoder.wasm"){res.setHeader("Content-Type",req.url.endsWith(".wasm")?"application/wasm":"text/javascript");res.end(fs.readFileSync(path.join(dir,req.url.slice(1))));}
 else if(req.url==="/worker.mjs"){res.setHeader("Content-Type","text/javascript");res.end(worker);}
 else if(req.url==="/"){res.setHeader("Content-Type","text/html");res.end("<!doctype html><title>Temporary HEIC test</title><canvas id=c></canvas>");}
 else{res.statusCode=404;res.end();}
});
async function main(){
 for(const n of ["decoder.mjs","decoder.wasm"]){const b=fs.readFileSync(path.join(dir,n));console.log("ASSET",n,b.length,createHash("sha256").update(b).digest("hex"));}
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const page=await browser.newPage();
  const url="http://127.0.0.1:"+server.address().port+"/";
  await page.goto(url);console.log("BROWSER",browser.version());
  async function decode(b){
   return page.evaluate(async data=>{
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const blob=new Blob([bytes],{type:"image/heic"}),u=URL.createObjectURL(blob);
    let native=false;try{const i=new Image();i.src=u;await i.decode();native=true;}catch{}finally{URL.revokeObjectURL(u);}
    const started=performance.now(),w=new Worker("/worker.mjs",{type:"module"});
    try{
     const r=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error("Worker timeout")),60000);w.onmessage=e=>{clearTimeout(timeout);resolve(e.data);};w.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};w.postMessage(bytes.buffer,[bytes.buffer]);});
     if(r.error)return {error:r.error,native};
     const canvas=document.getElementById("c");canvas.width=r.width;canvas.height=r.height;const ctx=canvas.getContext("2d");ctx.putImageData(new ImageData(r.pixels,r.width,r.height),0,0);
     const rgb=(x,y)=>Array.from(ctx.getImageData(Math.floor(x*r.width),Math.floor(y*r.height),1,1).data);
     return {native,width:r.width,height:r.height,primaryCount:r.count,workerDecodeMs:r.ms,wallMs:performance.now()-started,red:rgb(.25,.65),blue:rgb(.75,.65),green:rgb(.5,.1)};
    }finally{w.terminate();}
   },b.toString("base64"));
  }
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
   execFileSync("heif-enc",["-q","85","-o",heic,png],{timeout:120000,stdio:"ignore"});
   const b=fs.readFileSync(heic);assert.equal(b.toString("ascii",4,8),"ftyp");
   const r=await decode(b);console.log("HEIC_RESULT",JSON.stringify({sourceBytes:b.length,...r}));
   assert.equal(r.width,width);assert.equal(r.height,height);assert.ok(r.red[0]>r.red[2]+70&&r.blue[2]>r.blue[0]+70&&r.green[1]>r.green[0]+70);
  }
  const malformed=await decode(Buffer.from("invalid HEIC"));console.log("MALFORMED",JSON.stringify(malformed));assert.ok(malformed.error);
  console.log("FINAL_RESULT passed");
 }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;server.close();});
