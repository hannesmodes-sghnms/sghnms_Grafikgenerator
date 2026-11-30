// Diagnostic, not a passed compatibility gate when inference fails.
const {webkit}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),mime={".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".wasm":"application/wasm",".png":"image/png"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
async function main(){
 const r=await fetch("https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png",{signal:AbortSignal.timeout(30000)});assert.ok(r.ok);const sample=Buffer.from(await r.arrayBuffer());assert.equal(createHash("sha1").update("blob "+sample.length+"\0").update(sample).digest("hex"),"834cda0012478c5edc8d43bade96d315dedeaab4");
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,b=await webkit.launch({headless:true});
 try{
  const c=await b.newContext(),p=await c.newPage(),messages=[],failed=[],external=[];p.on("console",m=>{if(["warning","error"].includes(m.type()))messages.push(m.text());});p.on("pageerror",e=>messages.push(e.message));p.on("requestfailed",r=>failed.push({url:r.url(),error:r.failure()?.errorText}));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());});
  await p.goto(origin+"/reels/?reel=true");await p.locator("#create-project").waitFor();
  const outcome=await p.evaluate(async bytes=>{
   const {inferDepth}=await import("/reels/media/depth-client.js"),blob=new Blob([new Uint8Array(bytes)],{type:"image/png"}),progress=[],start=performance.now();
   try{const a=await inferDepth(blob,{kind:"image",width:512,height:512},{progress:m=>progress.push(m)});return {status:"passed",ms:performance.now()-start,progress,sha256:a.sha256,bytes:a.blob.size};}
   catch(e){return {status:"failed",ms:performance.now()-start,progress,error:String(e?.message||e),name:e?.name};}
  },Array.from(sample));
  const report={browser:b.version(),...outcome,messages,failed,external,compatibilityGate:outcome.status};fs.writeFileSync("mvp-webkit-depth-diagnostic.json",JSON.stringify(report,null,2));console.log("MVP_WEBKIT_DEPTH_DIAGNOSTIC",JSON.stringify(report));assert.deepEqual(external,[]);if(outcome.status==="passed")assert.equal(outcome.bytes,512*512);else assert.ok(outcome.error);
 }finally{await b.close();server.close();server.closeAllConnections?.();}
}
main().catch(e=>{console.error(e);process.exitCode=1;server.close();server.closeAllConnections?.();});
