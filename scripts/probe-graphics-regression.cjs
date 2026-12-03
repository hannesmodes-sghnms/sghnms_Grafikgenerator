const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),os=require("node:os"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),live="https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/",tmp=fs.mkdtempSync(path.join(os.tmpdir(),"graphics-probe-"));
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".svg":"image/svg+xml",".ttf":"font/ttf"};
async function main(){
 const files=new Map();
 for(const n of ["matches.json","inclusion-matches.json","club-logos.json"]){
  const res=await fetch(live+"data/"+n,{signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error("Published data "+n+" HTTP "+res.status);
  const bytes=Buffer.from(await res.arrayBuffer()),json=JSON.parse(bytes);files.set("/data/"+n,{bytes,json});
 }
 const regular=files.get("/data/matches.json").json,inclusion=files.get("/data/inclusion-matches.json").json;
 console.log("DATA_SNAPSHOT",JSON.stringify({regular:regular.matches.length,inclusion:inclusion.matches.length,regularGeneratedAt:regular.generatedAt,inclusionGeneratedAt:inclusion.generatedAt}));
 assert.ok(regular.matches.length&&inclusion.matches.length);
 const {TEAM_LABELS}=await import(path.join(root,"config.js"));
 const valid=m=>TEAM_LABELS[String(m.home?.id)]||TEAM_LABELS[String(m.away?.id)];
 const finished=m=>!m.status?.live&&(m.status?.finished||(m.result?.home!=null&&m.result?.away!=null));
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Berlin"}).format(new Date());
 const pick=(data,complete)=>data.matches.filter(m=>valid(m)&&m.date<=today&&(!complete||finished(m))).sort((a,b)=>b.date.localeCompare(a.date))[0]?.date;
 const normalDay=pick(regular,true),incDay=pick(inclusion,true);assert.ok(normalDay&&incDay);
 // Minimal in-memory contracts for the six deliberate Reel reads. Keep
 // graphics fixtures and the existing published read-only snapshot unchanged.
 const stamp="2026-11-29T12:00:00Z",point={round:1,position:1,played:1,points:2};
 const analytics=new Map([
  ["/sghnms_analytics/data/matches.json",{generatedAt:stamp,matches:[{id:1,date:"2026-11-29",ownTeamId:"86805",ownTeam:{label:"HERREN 1",ageGroup:"senior"},home:{id:99,name:"Gegner"},away:{id:86805,name:"SG"},result:{home:1,away:2},status:{finished:true,live:false},competitionScope:"league",statsRelevant:true}]}],
  ["/sghnms_analytics/data/standings.json",{generatedAt:stamp,teams:[{teamId:"86805",team:{label:"HERREN 1"},phases:[{phaseId:"1",phaseName:"Liga",competition:"Liga",competitionScope:"league",statsRelevant:true,teamCount:12,currentRound:1,current:point,history:[point]}]}]}]
 ]);
 analytics.set("/sghnms_analytics/data/coverage.json",{generatedAt:stamp,finishedMatches:1,analysesAvailable:1,endpointCoverage:{eventsAvailable:1,lineupsAvailable:1,bothAvailable:1},verifiedAnalytics:{eligibleMatches:1,excludedMatches:0},verification:{eventScoreMatchesOfficial:1,durationMatchesExpected:1},teams:[{id:"86805",label:"HERREN 1",finishedMatches:1,eventsAvailable:1,lineupsAvailable:1,bothAvailable:1,analyticsEligible:1,analyticsExcluded:0}],warningSummary:[]});
 analytics.set("/sghnms_analytics/data/quality.json",{generatedAt:stamp,matches:[{id:1,date:"2026-11-29",ownTeamId:"86805",quality:{status:"verified",officialScore:{home:1,away:2},eventsAvailable:true,lineupsAvailable:true,analyticsEligible:true,eventScoreMatchesOfficial:true,durationMatchesExpected:true,warnings:[]}}]});
 analytics.set("/sghnms_analytics/data/upcoming-team-matches.json",{generatedAt:stamp,matches:[]});
 analytics.set("/sghnms_analytics/data/senior-match-flows.json",{schema:1,generatedAt:stamp,totals:{senior:1,verified:1,excluded:0,rejected:0,warnings:0,comebacks:0,drawRecoveries:0,leadChanges:0},matches:[{id:"1",date:"2026-11-29",teamId:"86805",opponentId:"99",home:false,own:2,other:1,scope:"league",status:"verified",flow:{schema:1,matchId:"1",source:"match-analytics/1.json",generatedAt:"2026-11-29T12:00:01Z",quality:"verified",seconds:3600,goals:[{seconds:60,own:0,other:1},{seconds:120,own:1,other:1},{seconds:3500,own:2,other:1}]},facts:{maxDeficit:1,leadChanges:1,comeback:false,drawRecovery:false}}]});
 const analyticsRequests=urls=>urls.filter(u=>new URL(u).pathname.startsWith("/sghnms_analytics/data/"));
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));
  if(analytics.has(u.pathname)){res.setHeader("Content-Type","application/json");res.setHeader("Cache-Control","no-store");return res.end(JSON.stringify(analytics.get(u.pathname)));}
  if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  if(files.has(u.pathname)){res.setHeader("Content-Type","application/json");return res.end(files.get(u.pathname).bytes);}
  res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  console.log("BROWSER",browser.version());
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
   const ctx=await browser.newContext({viewport,acceptDownloads:true,timezoneId:"Europe/Berlin"}),page=await ctx.newPage(),errors=[],requests=[],missing=[];
   page.on("pageerror",e=>errors.push(e.message));page.on("request",r=>requests.push(r.url()));page.on("response",r=>{if(r.status()>=400&&r.url().startsWith(origin))missing.push(new URL(r.url()).pathname);});
   await page.goto(origin+"/");await page.waitForFunction(()=>!document.querySelector("#generator-form button").disabled);
   await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
   const count=await page.locator("#mode option").count();assert.equal(count,6);
   for(const format of ["post","story"])for(const mode of ["gameday","results","inclusion","inclusion-results","single","single-result"]){
    const day=mode.startsWith("inclusion")?incDay:normalDay;
    await page.locator("#from").fill(day);await page.locator("#to").fill(day);
    await page.locator("#format").selectOption(format);await page.locator("#mode").selectOption(mode);
    if(mode.startsWith("single")){const options=await page.locator("#single-match option").evaluateAll(xs=>xs.map(x=>x.value));const id=options.find(v=>v&&!v.startsWith("inclusion"));assert.ok(id);await page.locator("#single-match").selectOption(id);}
    await page.locator("#generator-form button").click();
    await page.locator("#status.success").waitFor({timeout:20000});
    const card=page.locator("#slides .slide-card").filter({has:page.locator("iframe")}).first();
    await card.locator("iframe").waitFor();await page.waitForFunction(()=>{const f=document.querySelector("#slides iframe");return typeof f?.contentWindow?.sghnmsRenderSlidePng==="function"&&(document.querySelector("#format").value!=="story"||f.contentDocument.querySelector("#slide-root,#single-slide-root")?.dataset.storyFormatApplied==="true");},{},{timeout:20000});
    await card.locator(".download").waitFor();const ready=page.waitForEvent("download",{timeout:30000});await card.locator(".download").click();const d=await ready;const name=viewport.width+"-"+format+"-"+mode+".png",f=path.join(tmp,name);await d.saveAs(f);const bytes=fs.readFileSync(f);assert.equal(bytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a");assert.equal(bytes.readUInt32BE(16),1122);assert.equal(bytes.readUInt32BE(20),format==="story"?1994:1402);
    const layout=await page.evaluate(()=>({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,slides:document.querySelectorAll("#slides iframe").length,sponsor:document.querySelectorAll("#slides .sponsor-card").length}));
    assert.equal(layout.sponsor,1);assert.ok(layout.slides>=1);assert.equal(layout.scrollWidth,layout.viewport,"Horizontal page overflow: "+mode+" "+format);
    console.log("GRAPHICS_CASE",JSON.stringify({viewport:viewport.width,format,mode,day,bytes:bytes.length,png:[1122,bytes.readUInt32BE(20)],...layout}));
    // One representative ZIP per viewport, inspect CRC and entries with Python stdlib.
    if(mode==="inclusion-results"&&format==="post"){const q=page.waitForEvent("download",{timeout:60000});await page.locator(".download-all").click();const zip=path.join(tmp,viewport.width+".zip");await(await q).saveAs(zip);console.log("ZIP",execFileSync("python3",["-c","import sys,zipfile; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert len(z.namelist())>=2; assert all(x.endswith('.png') for x in z.namelist()); print(len(z.namelist()))",zip],{encoding:"utf8"}).trim());}
   }
   // Editorial removal and restoration, plus new games in both overview modes.
   for(const mode of ["gameday","results"]){
    await page.locator("#from").fill(normalDay);await page.locator("#to").fill(normalDay);await page.locator("#mode").selectOption(mode);
    await page.locator("#generator-form button").click();await page.locator("#status.success").waitFor();
    const card=page.locator("#slides .slide-card").filter({has:page.locator("iframe")}).first();
    await card.locator(".override-toggle").click();
    const row=card.locator(".override-row").first(),id=await row.getAttribute("data-match-id");
    const count=await page.locator("#slides .override-row").count();
    await row.locator(".match-remove").click();
    assert.equal(await page.locator("#slides .override-row").count(),count-1);
    assert.equal(await page.locator('.override-row[data-match-id="'+id+'"]').count(),0);
    await page.locator(".editorial-removed button").first().click();
    assert.equal(await page.locator("#slides .override-row").count(),count);
    const editor=page.locator(".editorial-form");
    await editor.locator('[name="team"]').selectOption("87277");
    await editor.locator('[name="opponent"]').fill("Testgegner");
    await editor.locator('[name="venue"]').fill("KSV-HALLE");
    if(mode==="results")await editor.locator('[name="score"]').fill("24:19");else await editor.locator('[name="time"]').fill("15:30");
    await editor.locator('button[type="submit"]').click();
    assert.equal(await page.locator("#slides .override-row").count(),count+1);
    const manual=page.locator('.override-row[data-match-id^="manual-"]').last();
    assert.match(await manual.textContent(),/WJC 2/);
    const manualCard=manual.locator("xpath=ancestor::article");
    await manualCard.locator("iframe").waitFor();
    const frame=manualCard.locator("iframe").contentFrame();
    await frame.locator(".opponent-text").filter({hasText:"Testgegner"}).waitFor();
    assert.equal(await page.locator("#slides .sponsor-card").count(),1);
    console.log("GRAPHICS_EDITORIAL_CASE",JSON.stringify({mode,viewport:viewport.width,removed:true,restored:true,manual:true}));
   }
   for(const flag of ["","?reel=false","?reel=True","?reel=true&reel=true","?reel=true&reel=false","?reel=true"]){
    await page.goto(origin+"/"+flag);await page.waitForFunction(()=>!document.querySelector("#generator-form button").disabled);
    assert.equal(await page.locator("#mode option").count(),6);
    assert.equal(await page.locator("#reel-entry").count(),flag==="?reel=true"?1:0);
    assert.equal(await page.locator("#generator-form").isVisible(),true);
    assert.equal(analyticsRequests(requests).length,0,"No analytics requests before deliberate Reel tab entry");
    if(flag==="?reel=true"){
     assert.equal(await page.locator("#reel-panel").isVisible(),false);
     assert.equal(requests.filter(u=>/\/reels\/|\/reel-poc\/|\/vendor\/(mediabunny|reel-depth|reel-person)\//.test(u)).length,0,"No Reel requests before deliberate tab entry");
     const original=await page.locator("#from").inputValue();
     await page.locator("#reel-tab").click();
     assert.equal(await page.locator("#generator-form").isVisible(),false);
     assert.equal(await page.locator("#reel-panel").isVisible(),true);
     assert.equal(await page.locator("#reel-panel ul a").count(),9);
     assert.equal(await page.locator("#reel-panel a").count(),9);
     await page.locator("#reel-editor-host").locator("#create-project").waitFor();
     assert.equal(await page.locator("#reel-editor-host").locator("#workspace").isVisible(),true);
     assert.equal(new URL(page.url()).search,"?reel=true");
     assert.equal(await page.locator("#reel-editor-host iframe").count(),0);
     assert.equal(await page.locator("link[rel=manifest]").count(),1);
     await page.locator("#reel-editor-host").locator("#new-title").fill("Tab CI "+viewport.width);
     await page.locator("#reel-editor-host").locator("#create-project").click();
     await page.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("project-title")?.textContent?.startsWith("Tab CI")&&!s.getElementById("create-project").disabled;});
     await page.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("data-source").textContent.startsWith("Aktuell geladen")&&!s.getElementById("data-refresh").disabled;});
     assert.deepEqual(analyticsRequests(requests).map(u=>new URL(u).pathname).sort(),[...analytics.keys()].sort(),"Exactly six allowlisted aggregate reads after deliberate entry");
     assert.ok(!requests.some(u=>/\/vendor\/(mediabunny|reel-depth|reel-person)\//.test(u)));
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     assert.match(await page.locator('#reel-panel a[href="./reel-poc/offline/reference.html?reel=true"]').getAttribute("href"),/^\.\/reel-poc\/offline\/reference\.html\?reel=true$/);
     await page.locator("#graphics-tab").click();
     assert.equal(await page.locator("#generator-form").isVisible(),true);
     assert.equal(await page.locator("#from").inputValue(),original);
     const n=requests.filter(u=>/\/reels\//.test(u)).length;
     await page.locator("#reel-tab").click();await page.locator("#reel-editor-host").locator("#project-title").waitFor();
     assert.equal(await page.locator("#reel-editor-host").locator("#project-title").textContent(),"Tab CI "+viewport.width);
     assert.equal(requests.filter(u=>/\/reels\//.test(u)).length,n,"Editor not remounted");
     assert.equal(analyticsRequests(requests).length,6,"No duplicate catalog refresh on tab switch");
     await page.locator("#graphics-tab").click();
    }
   }
   const reelRequests=requests.filter(u=>/\/reels\/|\/reel-poc\/|\/vendor\/(mediabunny|reel-depth|reel-person)\//.test(u));console.log("ISOLATION",JSON.stringify({viewport:viewport.width,reelRequests,errors,missing:[...new Set(missing)]}));assert.ok(reelRequests.some(u=>u.includes("/reels/mount.js")));const sharedValidators=new Set(["/reel-poc/data/data-core.js","/reel-poc/data/standings-core.js"]);for(const allowed of sharedValidators)assert.ok(reelRequests.some(u=>new URL(u).pathname===allowed),"Expected shared validator "+allowed);assert.ok(!reelRequests.some(u=>/\/reel-poc\/(offline|depth|crop|mixed|data|instagram)\/|\/vendor\/(mediabunny|reel-depth|reel-person)\//.test(u)&&!sharedValidators.has(new URL(u).pathname)),"Only the two shared pure data validators are allowed; all PoC labs and heavy assets remain forbidden");assert.ok(!missing.some(u=>u.startsWith("/sghnms_analytics/data/")),"No missing catalog endpoint");assert.equal(errors.length,0);
   await ctx.close();
  }
  console.log("FINAL_RESULT passed");
 }finally{await browser.close();server.close();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;});
