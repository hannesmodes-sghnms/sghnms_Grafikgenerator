const {chromium}=require(process.env.PLAYWRIGHT_PATH||"playwright");
const sharp=require("sharp");
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),crypto=require("node:crypto"),{execFileSync}=require("node:child_process");
const live="https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/";
const analytics="https://hannesmodes-sghnms.github.io/sghnms_analytics/data/";
const out=path.resolve(process.env.PHASE4_LIVE_ARTIFACTS||"phase4-live-artifacts");fs.mkdirSync(out,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function fetchText(url){const r=await fetch(url,{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(url+" HTTP "+r.status);return {text:await r.text(),headers:Object.fromEntries(r.headers)};}
async function fetchJson(url){const {text}=await fetchText(url);return JSON.parse(text);}
async function waitForDeployment(){
 for(let i=0;i<30;i++){
  try{
   const q="?phase4qa="+Date.now(),story=await fetchText(live+"reels/engine/story.js"+q),flow=await fetchText(live+"reels/engine/flow-catalog.js"+q);
   if(story.text.includes("upcomingStorySuggestions")&&story.text.includes("adoptUpcomingStory")&&flow.text.includes("flowSnapshotsForSelection"))return;
  }catch{}
  await sleep(10000);
 }
 throw Error("Published Pages version does not contain the Phase 4 closeout code.");
}
function forbiddenKeys(value,keys,out=[]){
 if(Array.isArray(value)){for(const v of value)forbiddenKeys(v,keys,out);return out;}
 if(value&&typeof value==="object")for(const [k,v] of Object.entries(value)){if(keys.has(k))out.push(k);forbiddenKeys(v,keys,out);}
 return out;
}
function sha(data){return crypto.createHash("sha256").update(data).digest("hex");}
function probeMp4(file){
 const p=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-select_streams","v:0","-show_entries","stream=width,height,nb_read_frames,duration","-of","json",file],{encoding:"utf8"}));
 assert.equal(p.streams.length,1);const s=p.streams[0];return {width:s.width,height:s.height,frames:Number(s.nb_read_frames),duration:Number(s.duration)};
}
async function liveContracts(){
 const [matches,flows,upcoming]=await Promise.all([fetchJson(analytics+"matches.json"),fetchJson(analytics+"senior-match-flows.json"),fetchJson(analytics+"upcoming-team-matches.json")]);
 assert.equal(flows.generatedAt,matches.generatedAt,"Flow catalog must share exact matches.json snapshot");
 assert.equal(flows.schema,1);assert.equal(flows.matches.length,flows.totals.senior);
 assert.equal(flows.totals.senior,flows.totals.verified+flows.totals.rejected+flows.totals.excluded);
 const senior=matches.matches.filter(m=>m.ownTeam?.ageGroup==="senior"&&m.status?.finished===true&&!m.status?.live);
 assert.equal(flows.totals.senior,senior.length,"Every finished senior result must be classified");
 assert.ok(flows.totals.verified>0&&flows.totals.verified<flows.totals.senior);
 assert.ok(upcoming.matches.length>0);
 for(const m of upcoming.matches){assert.equal(m.competitionScope,"league");assert.equal(m.statsRelevant,true);assert.equal(m.status.finished,false);assert.equal(m.status.live,false);}
 const forbidden=new Set(["topScorers","playerId","playerName","players","lineups","scorers","scoringCoverage"]);
 assert.deepEqual(forbiddenKeys(upcoming,forbidden),[],"Team-only upcoming export contains individual fields");
 assert.deepEqual(forbiddenKeys(flows,forbidden),[],"Senior flow export contains individual fields");
 return {matches,flows,upcoming,usableUpcoming:upcoming.matches.filter(m=>m.opponentProfile?.season?.games>0).length,verifiedLeague:flows.matches.filter(m=>m.status==="verified"&&m.scope==="league").length};
}
async function makeQaImage(){
 const svg=Buffer.from('<svg width="1080" height="1920" xmlns="http://www.w3.org/2000/svg"><rect width="1080" height="1920" fill="#20385b"/><rect y="1280" width="1080" height="640" fill="#cf3d48"/><text x="540" y="900" text-anchor="middle" fill="white" font-family="sans-serif" font-size="96" font-weight="700">SGHNMS</text><text x="540" y="1020" text-anchor="middle" fill="white" font-family="sans-serif" font-size="54">PHASE 4 LIVE QA</text></svg>');
 return sharp(svg).png().toBuffer();
}
async function waitLiveData(page,flows){
 await page.waitForFunction(expected=>{
  const s=document.querySelector("#reel-editor-host")?.shadowRoot;if(!s)return false;
  return s.getElementById("data-source")?.textContent?.startsWith("Aktuell geladen")&&
   s.getElementById("upcoming-source")?.textContent?.startsWith("Aktuell geladen")&&
   s.getElementById("flow-quality")?.textContent?.includes(expected+" verifizierte Seniorenspiele");
 },flows.totals.verified,{timeout:90000});
}
async function uiCase(browser,viewport,contracts,qaImage){
 const ctx=await browser.newContext({viewport,timezoneId:"Europe/Berlin",acceptDownloads:true,serviceWorkers:"allow"});
 const page=await ctx.newPage(),errors=[],requests=[],badResponses=[];await page.addInitScript(()=>{try{sessionStorage.setItem("reel-advanced","1")}catch{}});
 page.on("pageerror",e=>errors.push(e.message));
 page.on("request",r=>requests.push(r.url()));
 page.on("response",r=>{if(r.status()>=400&&r.url().startsWith(live))badResponses.push({status:r.status(),url:r.url()});});
 try{
  await page.goto(live+"?reel=true",{waitUntil:"domcontentloaded",timeout:60000});
  await page.locator("#generator-form button").first().waitFor({timeout:30000});
  assert.equal(await page.locator("#reel-entry").count(),1);
  assert.equal(requests.filter(u=>new URL(u).pathname.startsWith("/sghnms_analytics/data/")).length,0,"Analytics must remain lazy before Reel tab entry");
  await page.locator("#reel-tab").click();
  const host=page.locator("#reel-editor-host");await host.locator("#create-project").waitFor({timeout:60000});await waitLiveData(page,contracts.flows);
  const analyticsPaths=requests.filter(u=>new URL(u).pathname.startsWith("/sghnms_analytics/data/")).map(u=>new URL(u).pathname);
  const expected=["/sghnms_analytics/data/coverage.json","/sghnms_analytics/data/matches.json","/sghnms_analytics/data/quality.json","/sghnms_analytics/data/senior-match-flows.json","/sghnms_analytics/data/standings.json","/sghnms_analytics/data/upcoming-team-matches.json"];
  assert.deepEqual([...new Set(analyticsPaths)].sort(),expected);
  assert.ok(!analyticsPaths.some(p=>p.endsWith("/upcoming-matches.json")||p.includes("/match-analytics/")));
  const flowText=await host.locator("#flow-quality").textContent(),upcomingText=await host.locator("#upcoming-summary").textContent();
  assert.match(flowText,new RegExp(contracts.flows.totals.verified+" verifizierte Seniorenspiele"));
  assert.match(upcomingText,new RegExp("^"+contracts.upcoming.matches.length+" kommende Ligaspiele · "+contracts.usableUpcoming+" mit auswertbarem Profil"));
  assert.equal(await host.locator("#flow-match option").count(),contracts.verifiedLeague+1);
  assert.equal(await host.locator("#upcoming-story-select option").count(),contracts.usableUpcoming+1);
  const layout=await page.evaluate(()=>{const h=document.querySelector("#reel-editor-host");return {docClient:document.documentElement.clientWidth,docScroll:document.documentElement.scrollWidth,hostClient:h.clientWidth,hostScroll:h.scrollWidth};});
  assert.ok(layout.docScroll<=layout.docClient+1,"Document horizontal overflow");
  assert.ok(layout.hostScroll<=layout.hostClient+1,"Reel host horizontal overflow");
  const shot=path.join(out,"live-"+viewport.width+"x"+viewport.height+".png");await page.screenshot({path:shot,fullPage:true});
  const result={viewport,analyticsPaths:[...new Set(analyticsPaths)].sort(),flowText,upcomingText,layout,screenshot:path.basename(shot)};
  if(viewport.width!==1280)return result;

  const title="Phase4 Live Acceptance "+Date.now();
  await host.locator("#new-title").fill(title);await host.locator("#template").selectOption("data-motion");await host.locator("#create-project").click();
  await page.waitForFunction(t=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("project-title")?.textContent===t,title,{timeout:30000});
  await host.locator("#data-kind").selectOption("results");await host.locator("#data-scope").selectOption("league");await host.locator("#data-group").selectOption("senior");await host.locator("#data-period").selectOption("last");await host.locator("#data-last").fill("3");
  await page.waitForFunction(()=>/^3 Spiele/.test(document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("data-summary")?.textContent||""),null,{timeout:30000});
  await host.locator("#data-freeze").click();await page.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Datenstand im Projekt eingefroren.",null,{timeout:30000});
  await host.locator("#data-scene-view").selectOption("tiles");await host.locator("#data-scene-frames").fill("450");await host.locator("#data-scene-add").click();
  await page.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Datenszene hinzugefügt.",null,{timeout:30000});
  await host.locator("#export-quality").selectOption("compact");await host.locator("#export-codec").selectOption("avc");await host.locator("#profile-save").click();
  await page.waitForFunction(()=>!document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("profile-save")?.disabled,null,{timeout:30000});
  await host.locator("#export-avc").click();
  await page.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;if(!s||s.getElementById("export-avc").disabled)return false;try{return JSON.parse(s.getElementById("export-report").textContent).status==="deterministic-output"&&!s.getElementById("export-download").hidden;}catch{return false;}},null,{timeout:420000});
  const dl=page.waitForEvent("download",{timeout:30000});await host.locator("#export-download").click();const d=await dl,mp4=path.join(out,"phase4-live-15s-avc.mp4");await d.saveAs(mp4);
  const mp4Probe=probeMp4(mp4);assert.deepEqual({width:mp4Probe.width,height:mp4Probe.height,frames:mp4Probe.frames},{width:1080,height:1920,frames:450});assert.ok(mp4Probe.duration>=14.9&&mp4Probe.duration<=15.1);

  await host.locator("#files").setInputFiles({name:"phase4-live-qa.png",mimeType:"image/png",buffer:qaImage});
  await page.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.querySelectorAll("#media li").length===1,null,{timeout:30000});
  await host.locator("#media li").first().getByRole("button",{name:"Szene hinzufügen"}).click();
  await page.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.querySelectorAll("#scenes li").length===2,null,{timeout:30000});
  const scene2=host.locator("#scenes li").nth(1),edit2=(await scene2.locator("button.scene-primary").count())?scene2.locator("button.scene-primary"):scene2.getByRole("button",{name:"Bearbeiten",exact:true});await edit2.click();await host.locator("#scene-frames").fill("2250");await host.locator("#scene-save").click();
  await page.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Szeneneinstellungen gespeichert.",null,{timeout:30000});
  const project=await page.evaluate(async title=>{const api=await import(new URL("./reels/storage/projects.js",location.href).href);const row=(await api.listProjects()).find(x=>x.title===title);const e=await api.getProject(row.projectId);return {total:e.project.scenes.filter(s=>s.enabled).reduce((n,s)=>n+s.durationFrames,0),scenes:e.project.scenes.map(s=>({frames:s.durationFrames,data:!!s.dataView,media:s.mediaRefs.length}))};},title);
  assert.equal(project.total,2700);assert.deepEqual(project.scenes.map(s=>s.frames),[450,2250]);assert.equal(project.scenes[0].data,true);assert.equal(project.scenes[1].media,1);
  const samples={};
  for(const frame of [0,449,450,1350,2699]){
   await host.locator("#preview-frame").evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event("input",{bubbles:true}));},frame);
   await host.locator("#preview-show").click();await page.waitForFunction(()=>!document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("preview-show")?.disabled,null,{timeout:60000});
   const thumb=await page.evaluate(()=>{const s=document.querySelector("#reel-editor-host").shadowRoot,c=s.getElementById("preview"),t=document.createElement("canvas");t.width=90;t.height=160;t.getContext("2d").drawImage(c,0,0,90,160);return t.toDataURL("image/png");});
   samples[frame]=sha(Buffer.from(thumb.split(",")[1],"base64"));
  }
  assert.ok(new Set(Object.values(samples)).size>=2,"90s mixed timeline samples must not all be identical");
  const projectShot=path.join(out,"live-1280x900-90s-project.png");await page.screenshot({path:projectShot,fullPage:true});
  result.production={fifteenSecondExport:{file:path.basename(mp4),...mp4Probe},ninetySecondTimeline:{...project,samples},projectScreenshot:path.basename(projectShot)};
  return result;
 }finally{assert.deepEqual(errors,[],"Page errors");assert.deepEqual(badResponses,[],"Live Pages returned failing resources");await ctx.close();}
}
async function main(){
 await waitForDeployment();
 const contracts=await liveContracts(),qaImage=await makeQaImage(),browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
  const desktop=await uiCase(browser,{width:1280,height:900},contracts,qaImage),mobile=await uiCase(browser,{width:390,height:844},contracts,qaImage);
  const report={checkedAt:new Date().toISOString(),live,analytics:{matchesGeneratedAt:contracts.matches.generatedAt,flowGeneratedAt:contracts.flows.generatedAt,upcomingGeneratedAt:contracts.upcoming.generatedAt,senior:contracts.flows.totals,upcoming:contracts.upcoming.matches.length,usableUpcoming:contracts.usableUpcoming},desktop,mobile};
  fs.writeFileSync(path.join(out,"phase4-live-report.json"),JSON.stringify(report,null,2));
  console.log("PHASE4_LIVE_ACCEPTANCE_RESULT",JSON.stringify({analytics:report.analytics,desktop:{overflow:false,flowOptions:contracts.verifiedLeague,upcomingStories:contracts.usableUpcoming,exportFrames:desktop.production.fifteenSecondExport.frames,timelineFrames:desktop.production.ninetySecondTimeline.total},mobile:{overflow:false},pageErrors:0}));
 }finally{await browser.close();}
}
main().catch(e=>{console.error("PHASE4_LIVE_ACCEPTANCE_FAILED",e);process.exitCode=1;});
