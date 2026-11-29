const {chromium}=require(process.env.PLAYWRIGHT_PATH);
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const root=path.resolve("dist");
const source="https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png";
async function fixture(){
 const response=await fetch(source,{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw Error("Public domain fixture HTTP "+response.status);
 const b=Buffer.from(await response.arrayBuffer());
 assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),"834cda0012478c5edc8d43bade96d315dedeaab4");return b;
}
async function main(){
 const sample=await fixture();
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));
  if(!f.startsWith(root+path.sep)){res.statusCode=403;return res.end();}
  const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".wasm":"application/wasm",".css":"text/css",".onnx":"application/octet-stream"};
  res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[],external=[];page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());});
  await page.goto(origin+"/reel-poc/crop/");assert.equal(await page.locator("#lab").isVisible(),false);
  await page.goto(origin+"/reel-poc/crop/?reel=true");await page.locator("#lab").waitFor();
  console.log("BROWSER",browser.version());
  const cases=[{name:"single-public-photo",kind:"original"},{name:"right-subject-left-clutter",kind:"clutter"},{name:"two-separated-subjects",kind:"group"},{name:"blank",kind:"blank"}];
  for(const c of cases){
   const data=await page.evaluate(async({kind,png})=>{
    const i=new Image();i.src="data:image/png;base64,"+png;await i.decode();
    const c=document.createElement("canvas"),x=c.getContext("2d");c.width=kind==="original"?512:1200;c.height=kind==="original"?512:640;
    x.fillStyle="#a4a4a4";x.fillRect(0,0,c.width,c.height);
    if(kind==="original")x.drawImage(i,0,0,512,512);
    if(kind==="clutter"){for(let j=0;j<20;j++){x.fillStyle=j%2?"#111":"#eee";x.fillRect(j*23,0,23,640);}x.drawImage(i,690,64,512,512);}
    if(kind==="group"){x.drawImage(i,10,90,480,480);x.drawImage(i,710,90,480,480);}
    return c.toDataURL("image/png").split(",")[1];
   },{kind:c.kind,png:sample.toString("base64")});
   await page.locator("#photo").setInputFiles({name:c.name+".png",mimeType:"image/png",buffer:Buffer.from(data,"base64")});
   await page.locator("#analyze").click();await page.locator("#results").waitFor({timeout:75000});
   const r=JSON.parse(await page.locator("#diagnostics").textContent()),d=r.analysis;
   console.log("PERSON_CASE",JSON.stringify({name:c.name,analysis:d,selection:r.selection}));
   assert.equal(d.detector,"yolox-nano");
   if(c.kind==="original")assert.ok(d.personCount>=1);
   if(c.kind==="clutter"){assert.ok(d.personCount>=1);if(d.recommendation==="cover")assert.ok(d.position>.5);}
   if(c.kind==="group"){assert.ok(d.personCount>=2);assert.equal(r.selection.mode,"contain");}
   if(c.kind==="blank"){assert.equal(d.personCount,0);assert.equal(r.selection.mode,"contain");}
   await page.locator("#mode").selectOption("manual");await page.locator("#position").fill("1000");
   assert.equal(JSON.parse(await page.locator("#diagnostics").textContent()).selection.position,1);
   await page.locator("#clear").click();
  }
  console.log("EXTERNAL_REQUESTS",JSON.stringify(external));console.log("JS_ERRORS",JSON.stringify(errors));assert.equal(external.length,0);assert.equal(errors.length,0);
  console.log("FINAL_RESULT passed");
 }finally{await browser.close();server.close();}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;});
