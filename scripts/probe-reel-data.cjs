const {chromium}=require(process.env.PLAYWRIGHT_PATH);
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const origin="https://hannesmodes-sghnms.github.io",prefix="/sghnms_Grafikgenerator/",dataPrefix="/sghnms_analytics/data/",root=path.resolve("dist");
async function main(){
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const page=await b.newPage({viewport:{width:1280,height:900},acceptDownloads:true,serviceWorkers:"block"}),requests=[],errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",r=>{if(r.url().startsWith(origin+dataPrefix))requests.push(new URL(r.url()).pathname);});
  await page.route(origin+prefix+"**",async route=>{
   const u=new URL(route.request().url()),rel=u.pathname.slice(prefix.length),f=path.resolve(root,rel+(rel.endsWith("/")?"index.html":""));
   if(!f.startsWith(root+path.sep))return route.abort();
   const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".wasm":"application/wasm"};
   if(!fs.existsSync(f))return route.fulfill({status:404,body:"not found"});
   await route.fulfill({path:f,contentType:mime[path.extname(f)]||"application/octet-stream"});
  });
  const url=origin+prefix+"reel-poc/data/";
  await page.goto(url);assert.equal(await page.locator("#lab").isVisible(),false);assert.equal(requests.length,0);
  await page.goto(url+"?reel=true");await page.locator("#match option").first().waitFor({state:"attached",timeout:30000});
  const read=async()=>JSON.parse(await page.locator("#diagnostics").textContent());
  console.log("BROWSER",b.version());
  console.log("LEAGUE_COUNT",await page.locator("#match option").count());
  await page.locator("#scope").selectOption("tournament");console.log("TOURNAMENT_COUNT",await page.locator("#match option").count());assert.ok(await page.locator("#match option").count()>0);
  await page.locator("#scope").selectOption("all");console.log("ALL_COUNT",await page.locator("#match option").count());
  await page.locator("#scope").selectOption("league");await page.locator("#team").selectOption("87110");assert.equal(await page.locator("#mode option[value=flow]").isDisabled(),true);
  await page.locator("#preview").click();await page.locator("#hevc").waitFor({state:"visible"});assert.equal(await page.locator("#hevc").isEnabled(),true);
  const youth=await read();console.log("YOUTH_RESULT",JSON.stringify({mode:youth.mode,official:youth.official,goalCount:youth.goalCount}));assert.equal(youth.goalCount,null);assert.ok(requests.every(x=>x.endsWith("/matches.json")));
  await page.locator("#team").selectOption("86805");await page.locator("#match").selectOption("504541");
  await page.locator("#mode").selectOption("flow");await page.locator("#preview").click();await page.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:30000});
  const r=await read();console.log("FLOW",JSON.stringify({official:r.official,goalCount:r.goalCount,duration:r.duration,sourceGeneratedAt:r.sourceGeneratedAt}));
  assert.deepEqual(r.official,{own:30,other:22});assert.equal(r.goalCount,52);assert.equal(r.duration,3600);
  const capture=async()=>page.locator("#canvas").evaluate(c=>c.toDataURL());await page.locator("#phase").fill("0");const first=await capture();await page.locator("#phase").fill("1000");assert.notEqual(first,await capture());
  await page.locator("#avc").click();await page.waitForFunction(()=>{try{const r=JSON.parse(document.getElementById("diagnostics").textContent).runs.at(-1);return r&&r.status!=="running"&&!document.getElementById("avc").disabled;}catch{return false;}},{},{timeout:150000});
  const out=(await read()).runs.at(-1);console.log("EXPORT",JSON.stringify(out));assert.equal(out.status,"deterministic-output");assert.equal(out.track.packetCount,300);
  const dl=page.waitForEvent("download");await page.locator("#download").click();assert.equal((await dl).suggestedFilename(),"sghnms-data-avc.mp4");
  console.log("DATA_REQUESTS",JSON.stringify(requests));assert.ok(requests.every(x=>x===dataPrefix+"matches.json"||x===dataPrefix+"match-analytics/504541.json"));
  console.log("JS_ERRORS",JSON.stringify(errors));assert.equal(errors.length,0);console.log("FINAL_RESULT passed");
 }finally{await b.close();}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;});
