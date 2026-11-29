const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"heic-import-")),hits=[],errors=[],external=[];
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript",".json":"application/json",".wasm":"application/wasm",".png":"image/png",".ttf":"font/ttf"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));hits.push(u.pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const x=fs.createReadStream(f);x.on("error",()=>{res.statusCode=404;res.end();});x.pipe(res);});
async function main(){
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const c=await b.newContext({acceptDownloads:true,viewport:{width:390,height:844}});c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(new URL(r.url()).origin);});
  let p=await c.newPage();const track=p=>p.on("pageerror",e=>errors.push(e.message));track(p);
  const compat=origin+"/reel-poc/compat/",offline=origin+"/reel-poc/offline/?reel=true";
  const decoderHits=()=>hits.filter(s=>s.includes("/reel-heic/")||s.endsWith("/heic-worker.js")).length;
  await p.goto(compat);assert.equal(await p.locator("#lab").isVisible(),false);assert.equal(decoderHits(),0);
  await p.goto(compat+"?reel=true");await p.locator("#lab").waitFor();assert.equal(decoderHits(),0);
  console.log("BROWSER",b.version());
  // Verify same-origin source delivery separately from decoder runtime loading.
  const sourceBase=origin+"/vendor/reel-heic/1.23.7/";
  const notice=await fetch(sourceBase+"licenses.html");assert.equal(notice.status,200);assert.ok((await notice.text()).includes("libheif-Quellen"));
  const shaFile=await fetch(sourceBase+"corresponding-source/SHA256SUMS");assert.equal(shaFile.status,200);
  const sums=(await shaFile.text()).trim().split("\n");
  for(const name of ["source/libheif-source.tar.gz","source/libde265-source.tar.gz","source/emsdk-source.tar.gz","source/emscripten-4.0.20-source.tar.gz","source/project/scripts/heic-bridge.cpp"]){
   const expected=sums.find(l=>l.endsWith("  ./"+name))?.split(" ")[0];assert.ok(expected);
   const response=await fetch(sourceBase+"corresponding-source/"+name);assert.equal(response.status,200);
   const actual=require("node:crypto").createHash("sha256").update(Buffer.from(await response.arrayBuffer())).digest("hex");assert.equal(actual,expected);
  }
  hits.length=0; // source-delivery HTTP probe is not part of lazy decoder request accounting
  console.log("SAME_ORIGIN_SOURCE verified");
  const png=path.join(tmp,"fixture.png"),heic=path.join(tmp,"fixture.heic");
  const encoded=await p.evaluate(()=>{const c=document.createElement("canvas");c.width=3024;c.height=4032;const x=c.getContext("2d");x.fillStyle="#dd2020";x.fillRect(0,0,1512,4032);x.fillStyle="#2038d0";x.fillRect(1512,0,1512,4032);x.fillStyle="#1fc04a";x.fillRect(0,0,3024,1008);return c.toDataURL("image/png").split(",")[1];});
  fs.writeFileSync(png,Buffer.from(encoded,"base64"));execFileSync("heif-enc",["-q","85","-o",heic,png],{timeout:120000,stdio:"ignore"});
  const bytes=fs.readFileSync(heic);assert.equal(bytes.toString("ascii",4,8),"ftyp");
  async function checkPhoto(file,mimeType,buffer){await p.locator("#photo").setInputFiles({name:file,mimeType,buffer});await p.locator("#check-photo").click();await p.waitForFunction(()=>!document.getElementById("check-photo").disabled,{},{timeout:90000});return JSON.parse(await p.locator("#result").textContent()).results.at(-1);}
  const native=await checkPhoto("native.png","image/png",fs.readFileSync(png));assert.equal(native.status,"decoded");assert.equal(native.decoded.method,"HTMLImageElement");assert.equal(decoderHits(),0);console.log("NATIVE",JSON.stringify(native));
  const decoded=await checkPhoto("fixture.heic","image/heic",bytes);assert.equal(decoded.status,"decoded");assert.equal(decoded.decoded.method,"libheif-wasm");assert.equal(decoded.decoded.width,3024);assert.equal(decoded.decoded.height,4032);assert.ok(decoderHits()>0);console.log("FALLBACK",JSON.stringify(decoded));
  const pixels=await p.locator("#canvas").evaluate(c=>{const x=c.getContext("2d"),at=(a,b)=>Array.from(x.getImageData(Math.floor(c.width*a),Math.floor(c.height*b),1,1).data);return [at(.25,.65),at(.75,.65),at(.5,.1)];});
  assert.ok(pixels[0][0]>pixels[0][2]+70&&pixels[1][2]>pixels[1][0]+70&&pixels[2][1]>pixels[2][0]+70);console.log("PREVIEW_RGB",JSON.stringify(pixels));
  const beforeInvalid=decoderHits(),invalid=await checkPhoto("invalid.heic","image/heic",Buffer.from("not an image"));assert.equal(invalid.status,"failed");assert.equal(decoderHits(),beforeInvalid);console.log("INVALID",JSON.stringify(invalid));
  await p.goto(offline);await p.locator("#lab").waitFor();await p.locator("#install").click();await p.waitForFunction(()=>document.getElementById("pack").textContent.startsWith("Offline-Paket vollständig")&&!document.getElementById("install").disabled,{},{timeout:150000});
  const read=async()=>JSON.parse(await p.locator("#diagnostics").textContent());console.log("PACK",JSON.stringify((await read()).pack));
  const cache=await p.evaluate(async()=>{for(const key of await caches.keys())if(key.startsWith("sghnms-reel-offline-poc-")){const c=await caches.open(key);return (await c.keys()).filter(r=>r.url.includes("/reel-heic/")).length;}return 0;});assert.equal(cache,8);
  await p.locator("#photo").setInputFiles({name:"fixture.heic",mimeType:"image/heic",buffer:bytes});await p.waitForFunction(()=>!document.getElementById("save").disabled,{},{timeout:90000});await p.locator("#title").fill("HEIC offline test");await p.locator("#save").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Projekt lokal gespeichert."&&!document.getElementById("save").disabled);const id=await p.locator("#projects").inputValue();assert.ok(id);
  await c.setOffline(true);await p.close();await new Promise(r=>{server.close(r);server.closeAllConnections();});await assert.rejects(fetch(origin,{signal:AbortSignal.timeout(3000)}));const before=hits.length;
  p=await c.newPage();track(p);await p.goto(offline);await p.locator("#projects option").nth(1).waitFor({state:"attached"});await p.locator("#projects").selectOption(id);await p.locator("#open").click();await p.waitForFunction(()=>document.getElementById("status").textContent==="Projekt wieder geöffnet.",{},{timeout:90000});const rr=await read();assert.equal(rr.imports.at(-1).method,"libheif-wasm");assert.equal(rr.imports.at(-1).offline,true);console.log("OFFLINE_REOPEN",JSON.stringify(rr.imports.at(-1)));
  const q=p.waitForEvent("download");await p.locator("#png").click();const d=await q;const data=fs.readFileSync(await d.path());assert.equal(data.readUInt32BE(16),1080);assert.equal(data.readUInt32BE(20),1920);console.log("PNG",data.length);
  await p.locator("#avc").click();await p.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:150000});const run=(await read()).runs.at(-1);assert.equal(run.status,"deterministic-output");assert.equal(run.track.packetCount,90);assert.equal(run.offline,true);console.log("MP4",JSON.stringify(run));
  const saved=await p.evaluate(async id=>{const {getProject}=await import("/reel-poc/offline/store.js");const r=await getProject(id);const b=await r.photo.arrayBuffer();return {size:r.photo.size,mime:r.photo.type,hash:Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",b)),x=>x.toString(16).padStart(2,"0")).join("")};},id);
  assert.equal(saved.hash,require("node:crypto").createHash("sha256").update(bytes).digest("hex"));console.log("ORIGINAL_RETAINED",JSON.stringify(saved));
  console.log("OFFLINE_SERVER_HITS",JSON.stringify(hits.slice(before)));assert.equal(hits.length,before);console.log("EXTERNAL_REQUESTS",JSON.stringify(external));assert.equal(external.length,0);console.log("PAGE_ERRORS",JSON.stringify(errors));assert.equal(errors.length,0);console.log("FINAL_RESULT passed");
 }finally{await b.close();if(server.listening)server.close();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;if(server.listening)server.close();});
