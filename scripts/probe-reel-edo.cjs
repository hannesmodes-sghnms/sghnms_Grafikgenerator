const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),hits=[];
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript",".wasm":"application/wasm",".ttf":"font/ttf",".json":"application/json"};
const s=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));hits.push(u.pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const x=fs.createReadStream(f);x.on("error",()=>{res.statusCode=404;res.end();});x.pipe(res);});
async function main(){
 await new Promise(r=>s.listen(0,"127.0.0.1",r));const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox"]});
 try{
 const ctx=await b.newContext({acceptDownloads:true}),p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));const base="http://127.0.0.1:"+s.address().port+"/";
 await p.goto(base+"reel-poc/instagram/");assert.equal(await p.locator("#lab").isVisible(),false);assert.equal(hits.filter(x=>x.endsWith("/edosz.ttf")).length,0);
 await p.goto(base+"reel-poc/instagram/?reel=true");await p.locator("#lab").waitFor();
 const r=await p.evaluate(async()=>{
  const {drawEdo,loadEdo}=await import("/reel-poc/shared/edo.js"),face=await loadEdo();
  const c=document.createElement("canvas");c.width=1080;c.height=1920;const x=c.getContext("2d");x.fillStyle="#20385b";x.fillRect(0,0,1080,1920);drawEdo(x,"SG HANDBALL",540,690,100,900);const d=x.getImageData(0,560,1080,260).data;let white=0,black=0;for(let i=0;i<d.length;i+=4){if(d[i]>250&&d[i+1]>250&&d[i+2]>250)white++;if(d[i]<5&&d[i+1]<5&&d[i+2]<5)black++;}
  const u=document.createElement("canvas");u.width=1080;u.height=320;const ux=u.getContext("2d");ux.fillStyle="#20385b";ux.fillRect(0,0,u.width,u.height);drawEdo(ux,"ÄÖÜ äöü ß",540,160,120,980);const ud=ux.getImageData(0,0,u.width,u.height).data;let umlautWhite=0;for(let i=0;i<ud.length;i+=4)if(ud[i]>250&&ud[i+1]>250&&ud[i+2]>250)umlautWhite++;
  x.font='100px "SGHNMS Edo"';const edo=x.measureText("SG HANDBALL").width;x.font="100px Arial";const arial=x.measureText("SG HANDBALL").width;return {family:face.family,fontStatus:face.status,registered:document.fonts.has(face),fontCheck:document.fonts.check('100px "SGHNMS Edo"'),white,black,edo,arial,umlautWhite};
 });console.log("EDO",JSON.stringify(r));assert.equal(r.fontStatus,"loaded");assert.equal(r.registered,true);assert.equal(r.fontCheck,true);assert.ok(hits.some(x=>x.endsWith("/edosz.ttf")));assert.ok(r.white>1000&&r.black>1000&&Math.abs(r.edo-r.arial)>1);assert.ok(r.umlautWhite>1000,"Edo umlaut glyphs must render visible outlines");
 const shared=await p.evaluate(async()=>{
  const frame=document.createElement("iframe");
  const ready=new Promise(resolve=>frame.onload=resolve);
  frame.srcdoc='<!doctype html><html><head><meta charset="utf-8"><base href="'+location.origin+'/"></head><body><div class="slide"><div class="slide-title-fallback">ÄÖÜ äöü ß</div></div></body></html>';
  document.body.append(frame);await ready;
  const d=frame.contentDocument,e=d.querySelector(".slide-title-fallback"),sample="ÄÖÜ äöü ß";
  // Wait for the stylesheet and its @import explicitly; the iframe's load
  // event alone is not sufficient evidence that the cascade is ready.
  const link=d.createElement("link");link.rel="stylesheet";link.href=location.origin+"/slide.css";
  await new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=()=>reject(Error("Graphics slide stylesheet failed to load"));d.head.append(link);});
  const loaded=await d.fonts.load('400 100px "SGHNMS Edo"',sample);await d.fonts.ready;
  const g=d.createElement("canvas").getContext("2d"),r=document.createElement("canvas").getContext("2d");
  g.font=r.font='400 100px "SGHNMS Edo"';
  return {family:frame.contentWindow.getComputedStyle(e).fontFamily,weight:frame.contentWindow.getComputedStyle(e).fontWeight,loaded:loaded.length,graphics:g.measureText(sample).width,reel:r.measureText(sample).width};
 });
 assert.match(shared.family,/SGHNMS Edo/);assert.equal(shared.weight,"400");assert.ok(shared.loaded>0);assert.equal(shared.graphics,shared.reel);
 assert.equal(createHash("sha256").update(fs.readFileSync(path.join(root,"vendor/sg-fonts/v2/edosz.ttf"))).digest("hex"),"bc67cf1c852c6d4ffbb7bc8fb4cd702d293ee49bda3de12c94e3635d80a4d55b");
 console.log("SHARED_EDO_SZ",JSON.stringify(shared));
 if(process.argv.includes("--font-only")){assert.equal(errors.length,0);console.log("FINAL_RESULT passed");return;}
 const q=p.waitForEvent("download");await p.locator("#cover").click();const dl=await q;const data=fs.readFileSync(await dl.path());assert.equal(data.readUInt32BE(16),1080);assert.equal(data.readUInt32BE(20),1920);console.log("COVER",data.length);
 const pack=JSON.parse(fs.readFileSync(path.join(root,"reel-poc/offline/pack.json")));const font=pack.assets.find(x=>x.path==="../../vendor/sg-fonts/v2/edosz.ttf");assert.ok(font);assert.equal(font.sha256,createHash("sha256").update(fs.readFileSync(path.join(root,"vendor/sg-fonts/v2/edosz.ttf"))).digest("hex"));console.log("OFFLINE_FONT",JSON.stringify(font));
 await p.locator("#avc").click();await p.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:120000});
 const run=JSON.parse(await p.locator("#diagnostics").textContent()).runs.at(-1);console.log("EDO_EXPORT",JSON.stringify(run));assert.equal(run.status,"deterministic-output");assert.equal(run.track.packetCount,450);
 await p.goto(base+"reel-poc/offline/?reel=true");await p.locator("#lab").waitFor();
 await p.locator("#install").click();await p.waitForFunction(()=>document.getElementById("pack").textContent.startsWith("Offline-Paket vollständig")&&!document.getElementById("install").disabled,{},{timeout:150000});
 const context=p.context();await context.setOffline(true);await p.close();
 await new Promise(resolve=>{s.close(resolve);s.closeAllConnections();});await assert.rejects(fetch(base,{signal:AbortSignal.timeout(3000)}));
 const off=await context.newPage();await off.goto(base+"reel-poc/offline/?reel=true");await off.locator("#lab").waitFor();
 const f=await off.evaluate(async()=>{const {loadEdo}=await import("/reel-poc/shared/edo.js");const face=await loadEdo();return {online:navigator.onLine,status:face.status,registered:document.fonts.has(face)};});console.log("EDO_OFFLINE",JSON.stringify(f));assert.deepEqual(f,{online:false,status:"loaded",registered:true});assert.equal(errors.length,0);console.log("FINAL_RESULT passed");
 }finally{await b.close();if(s.listening)s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;s.close();});
