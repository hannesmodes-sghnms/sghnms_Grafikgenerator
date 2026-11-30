const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),mime={".js":"text/javascript",".mjs":"text/javascript",".json":"application/json",".wasm":"application/wasm",".png":"image/png",".html":"text/html"};
const hash=b=>createHash("sha256").update(b).digest("hex");
async function fixture(){
 const r=await fetch("https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png",{signal:AbortSignal.timeout(30000)});
 if(!r.ok)throw Error("Public-domain fixture HTTP "+r.status);
 const b=Buffer.from(await r.arrayBuffer());
 assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),"834cda0012478c5edc8d43bade96d315dedeaab4");
 return b;
}
async function main(){
 const sample=await fixture(),server=http.createServer((req,res)=>{
  const u=new URL(req.url,"http://127.0.0.1");
  if(u.pathname==="/matrix.html"){res.setHeader("Content-Type","text/html");return res.end("<!doctype html><meta charset=utf-8><title>Phase 5 Depth Matrix</title>");}
  if(u.pathname==="/fixture.png"){res.setHeader("Content-Type","image/png");res.setHeader("Cache-Control","no-store");return res.end(sample);}
  const file=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return res.writeHead(404).end();
  res.setHeader("Content-Type",mime[path.extname(file)]||"application/octet-stream");fs.createReadStream(file).pipe(res);
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
  const ctx=await browser.newContext({viewport:{width:1280,height:900},serviceWorkers:"block"}),page=await ctx.newPage(),errors=[],requests=[],nonRead=[];
  page.on("pageerror",e=>errors.push(String(e.message||e)));
  page.on("request",r=>{requests.push(r.url());if(r.method()!=="GET")nonRead.push(r.method()+" "+r.url());});
  await page.goto(origin+"/matrix.html",{waitUntil:"domcontentloaded"});
  const result=await page.evaluate(async()=>{
   const response=await fetch("/fixture.png",{cache:"no-store"}),blob=await response.blob(),bitmap=await createImageBitmap(blob),media={kind:"image",width:bitmap.width,height:bitmap.height};bitmap.close();
   if(media.width!==512||media.height!==512)throw Error("Unexpected fixture dimensions");
   const client=await import("/reels/media/depth-client.js"),artifactApi=await import("/reels/engine/depth-artifact.js"),qualityApi=await import("/reels/engine/depth-quality.js"),guidance=await import("/reels/engine/depth-guidance.js");
   const rows=[];
   for(const quality of ["economy","balanced","high"]){
    const messages=[],started=performance.now(),artifact=await client.inferDepth(blob,media,{quality,progress:m=>messages.push(m)}),validated=await artifactApi.validateDepth(artifact,media),data=new Uint8Array(await validated.blob.arrayBuffer()),assessment=guidance.assessDepthData(data,validated.width,validated.height),expected=artifactApi.depthDimensions(media,quality),profile=qualityApi.DEPTH_QUALITY_PROFILES[quality];
    if(validated.quality!==quality||validated.width!==expected.width||validated.height!==expected.height||validated.blob.size!==expected.width*expected.height)throw Error("Frozen artifact mismatch for "+quality);
    if(!messages.some(m=>m.includes("Modellziel "+profile.modelTarget+" px")))throw Error("Missing model target progress for "+quality);
    let lo=255,hi=0;for(const x of data){lo=Math.min(lo,x);hi=Math.max(hi,x);}if(!(hi>lo))throw Error("Flat real depth output for "+quality);
    rows.push({quality,label:profile.label,modelTarget:profile.modelTarget,width:validated.width,height:validated.height,bytes:validated.blob.size,sha256:validated.sha256,range:[lo,hi],assessment,elapsedMs:Math.round(performance.now()-started),messages});
   }
   return {media,rows};
  },{timeout:480000});
  assert.deepEqual(errors,[],"Page errors");
  assert.deepEqual(nonRead,[],"Unexpected non-GET browser requests");
  const external=requests.filter(u=>{const x=new URL(u);return x.origin!==origin;});assert.deepEqual(external,[],"Browser must use local pinned assets only");
  assert.deepEqual(result.rows.map(r=>r.quality),["economy","balanced","high"]);
  assert.deepEqual(result.rows.map(r=>r.modelTarget),[322,420,518]);
  assert.deepEqual(result.rows.map(r=>[r.width,r.height]),[[384,384],[512,512],[512,512]]);
  assert.ok(result.rows.every(r=>r.assessment.rating!=="unsuitable"),JSON.stringify(result.rows.map(r=>({q:r.quality,a:r.assessment}))));
  console.log("PHASE5_DEPTH_MATRIX_RESULT",JSON.stringify({browser:browser.version(),fixtureSha256:hash(sample),...result,externalRequests:0,pageErrors:0}));
  await ctx.close();
 }finally{await browser.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error("PHASE5_DEPTH_MATRIX_FAILED",e);process.exitCode=1;});
