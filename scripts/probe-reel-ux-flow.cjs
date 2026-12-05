// First-time user UX smoke test for the integrated root Reel workflow.
const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),{execFileSync}=require("node:child_process"),assert=require("node:assert/strict");
const root=path.resolve("dist"),report={firstTime:true,complete:false};
const checkpoint=()=>fs.writeFileSync("reel-ux-flow.json",JSON.stringify(report,null,2));checkpoint();
const clip=path.join(os.tmpdir(),"reel-ux-first-time.mp4");execFileSync(process.env.FFMPEG_PATH||"ffmpeg",["-y","-f","lavfi","-i","testsrc2=size=360x640:rate=30","-t","5","-c:v","libx264","-pix_fmt","yuv420p","-an",clip],{stdio:"ignore"});
const mime={".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".wasm":"application/wasm",".png":"image/png",".jpg":"image/jpeg",".ttf":"font/ttf",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
async function main(){
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
  const c=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true,serviceWorkers:"block"}),p=await c.newPage(),errors=[],external=[],localRequests=[],nonRead=[];
  p.on("pageerror",e=>errors.push(String(e.message||e)));p.on("request",r=>{const url=r.url();if(url.startsWith(origin+"/"))localRequests.push(new URL(url).pathname);else if(/^https?:/.test(url))external.push(url);if(r.method()!=="GET")nonRead.push(r.method());});
  const countupPayload={generatedAt:"2026-12-01T18:00:00Z",matches:[
   {id:700001,date:"2026-09-20",ownTeamId:"87276",ownTeam:{label:"MJC 2",ageGroup:"youth"},home:{id:87276,name:"SG Handball Neumünster II"},away:{id:90001,name:"TESTGEGNER A"},result:{home:31,away:30},status:{finished:true,live:false},competition:"UX Liga",competitionScope:"league",statsRelevant:true},
   {id:700002,date:"2026-10-18",ownTeamId:"87276",ownTeam:{label:"MJC 2",ageGroup:"youth"},home:{id:90002,name:"TESTGEGNER B"},away:{id:87276,name:"SG Handball Neumünster II"},result:{home:40,away:41},status:{finished:true,live:false},competition:"UX Liga",competitionScope:"league",statsRelevant:true},
   {id:700003,date:"2026-12-01",ownTeamId:"87276",ownTeam:{label:"MJC 2",ageGroup:"youth"},home:{id:87276,name:"SG Handball Neumünster II"},away:{id:82192,name:"SG Dithmarschen Süd"},result:{home:46,away:46},status:{finished:true,live:false},competition:"UX Liga",competitionScope:"league",statsRelevant:true,quality:{status:"verified",analyticsEligible:true,eventScoreMatchesOfficial:true,durationMatchesExpected:true,expectedDurationSeconds:3000,eventDurationSeconds:3000},analyticsAvailable:true,analyticsPath:"match-analytics/700003.json"},
   {id:710001,date:"2026-11-20",ownTeamId:"99001",ownTeam:{label:"UX TEAM",ageGroup:"senior"},home:{id:99001,name:"UX TEAM"},away:{id:91001,name:"TESTGEGNER C"},result:{home:28,away:24},status:{finished:true,live:false},competition:"UX Liga",competitionScope:"league",statsRelevant:true},
   {id:710002,date:"2026-11-27",ownTeamId:"99001",ownTeam:{label:"UX TEAM",ageGroup:"senior"},home:{id:91002,name:"TESTGEGNER D"},away:{id:99001,name:"UX TEAM"},result:{home:25,away:29},status:{finished:true,live:false},competition:"UX Liga",competitionScope:"league",statsRelevant:true}
  ]};
  const standingsPayload={generatedAt:"2026-12-01T18:00:00Z",teams:[{teamId:"99001",team:{label:"UX TEAM",ageGroup:"senior"},phases:[{phaseId:"99001",phaseName:"UX Liga",competition:"UX Liga",competitionScope:"league",statsRelevant:true,teamCount:4,currentRound:2,current:{round:2,position:2,played:4,points:6},history:[{round:1,position:3,played:2,points:4},{round:2,position:2,played:4,points:6}],dateHistory:[{date:"2026-11-20",observedAt:"2026-11-20T18:00:00Z",position:3,played:2,points:4,teamCount:4},{date:"2026-12-01",observedAt:"2026-12-01T18:00:00Z",position:2,played:4,points:6,teamCount:4}],table:[
   {position:1,team:{id:99101,name:"TEST TEAM A",club:{id:"club-a"}},played:4,won:4,drawn:0,lost:0,goalsFor:120,goalsAgainst:90,goalDifference:30,points:8},
   {position:2,team:{id:99001,name:"UX TEAM",club:{id:"club-ux"}},played:4,won:3,drawn:0,lost:1,goalsFor:112,goalsAgainst:100,goalDifference:12,points:6},
   {position:3,team:{id:99103,name:"TEST TEAM B",club:{id:"club-b"}},played:4,won:1,drawn:1,lost:2,goalsFor:98,goalsAgainst:106,goalDifference:-8,points:3},
   {position:4,team:{id:99104,name:"TEST TEAM C",club:{id:"club-c"}},played:4,won:0,drawn:1,lost:3,goalsFor:88,goalsAgainst:122,goalDifference:-34,points:1}
  ]}]}]};
  const youthFlow=[];let own=0,opponent=0;for(let i=1;i<=92;i++){if(i%2)own++;else opponent++;youthFlow.push({seconds:i*30,score:{own,opponent},player:"must not survive"});}
  const youthDetail={generatedAt:"2026-12-01T18:00:01Z",match:countupPayload.matches[2],quality:countupPayload.matches[2].quality,analytics:{duration:{analysisSeconds:3000},score:{final:{own:46,opponent:46}},matchFlow:youthFlow},players:[{name:"discard"}]};
  await c.route("**/*",route=>{const url=route.request().url();if(url===origin+"/sghnms_analytics/data/matches.json")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(countupPayload)});if(url===origin+"/sghnms_analytics/data/standings.json")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(standingsPayload)});if(url===origin+"/sghnms_analytics/data/match-analytics/700003.json")return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(youthDetail)});return /^https?:/.test(url)&&new URL(url).origin!==origin?route.abort():route.continue();});
  await p.goto(origin+"/?reel=true");const host=p.locator("#reel-editor-host");await host.locator("#create-project").waitFor();assert.equal(await p.locator("#generator-form").count(),0);assert.equal(await p.locator("#reel-panel").count(),0);assert.equal(await host.getAttribute("data-page-mode"),"true");
  await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Bereit. Projekte bleiben in diesem Browser.");
  const templateGroups=await host.locator("#template optgroup").evaluateAll(gs=>gs.map(g=>({label:g.label,values:[...g.querySelectorAll("option")].map(o=>o.value)})));
  assert.deepEqual(templateGroups,[{label:"Empfohlen",values:["dynamic-sports","documentary","data-motion"]},{label:"Weitere Stile",values:["photo-collage","cinematic-parallax","editorial","product-showcase"]}]);
  const pixels=await p.evaluate(()=>["#bf0b0f","#001f44"].map((color,i)=>{const c=document.createElement("canvas");c.width=720;c.height=960;const x=c.getContext("2d");x.fillStyle=color;x.fillRect(0,0,c.width,c.height);x.fillStyle="white";x.font="700 90px sans-serif";x.fillText("SG "+(i+1),120,480);return c.toDataURL("image/png").split(",")[1];}));
  await host.locator("#new-title").fill("UX Erstes Reel");await host.locator("#template").selectOption("documentary");await host.locator("#start-files").setInputFiles([...pixels.map((b,i)=>({name:"ux-"+i+".png",mimeType:"image/png",buffer:Buffer.from(b,"base64")})),{name:"ux-clip.mp4",mimeType:"video/mp4",buffer:fs.readFileSync(clip)}]);
  await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent==="3 von 3 Dateien lokal importiert."&&!s.getElementById("draft-generate").disabled;});
  assert.equal(await host.locator("#draft-template").inputValue(),"documentary");assert.equal(await host.locator("#production-data").getAttribute("open"),null);assert.equal(await host.locator("#data-kind").isVisible(),false);assert.equal(await host.locator("#preview-empty").isVisible(),true);
   assert.equal(await host.locator("#project-title").textContent(),"UX Erstes Reel");assert.equal(await host.locator("#rename").inputValue(),"UX Erstes Reel");assert.equal(await host.locator("#editor").getAttribute("data-advanced"),"false");assert.equal(await host.locator(".studio-utility-menu>summary").isVisible(),true);assert.equal(await host.locator("#studio-advanced").isVisible(),false);await host.locator(".studio-utility-menu>summary").click();assert.equal(await host.locator("#studio-settings").isVisible(),true);assert.equal(await host.locator("#studio-advanced").isVisible(),true);await host.locator(".studio-utility-menu>summary").click();assert.equal(await host.locator("#project-start-panel").isVisible(),false);assert.equal(await host.locator(".workflow-nav").isVisible(),false);assert.equal(await host.locator("#production-tools").isVisible(),false);assert.equal(await host.locator("#scene-global-tools").isVisible(),false);assert.equal(await host.locator("#preset-name").isVisible(),false);assert.equal(await host.locator(".history-quick").isVisible(),false);assert.equal(await host.locator("#history-undo").isVisible(),true);assert.equal(await host.locator("#history-redo").isVisible(),true);assert.equal(await host.locator("#history-undo").evaluate(e=>e.parentElement?.classList.contains("studio-top-actions")),true);assert.equal(await host.locator("#history-redo").evaluate(e=>e.parentElement?.classList.contains("studio-top-actions")),true);assert.deepEqual(await host.locator(".studio-tools [data-primary-tool]").allTextContents(),["Erstellen","Szenen","Vorschau","Export"]);assert.equal(await host.locator("#history-target").isVisible(),false);
   assert.equal(await host.locator("#workflow-primary").textContent(),"Entwürfe erstellen");
   assert.deepEqual(await host.locator(".workflow-nav button").evaluateAll(bs=>bs.map(b=>b.dataset.step)),["1","2","3","4","5"]);assert.deepEqual(await host.locator(".workflow-nav button").evaluateAll(bs=>bs.map(b=>b.textContent.replace(/\s+/g,""))),["1Inhalt","2Entwurf","3Szenen","4Vorschau","5Export"]);assert.ok((await host.locator('.workflow-nav button[data-step="2"]').getAttribute("class")).includes("current"));
  const mediaOrder=await host.locator("#editor").evaluate(e=>{const a=e.querySelector("#production-media"),d=e.querySelector(".draft-panel"),data=e.querySelector("#production-data");return {mediaBeforeDraft:!!(a.compareDocumentPosition(d)&Node.DOCUMENT_POSITION_FOLLOWING),draftBeforeData:!!(d.compareDocumentPosition(data)&Node.DOCUMENT_POSITION_FOLLOWING)};});
  assert.deepEqual(mediaOrder,{mediaBeforeDraft:true,draftBeforeData:true});
    await host.locator('.studio-tools [data-primary-tool="create"]').click();assert.equal(await host.locator("#studio-create-panel").isVisible(),true);await host.locator('.studio-create-choice[data-create-tool="story"]').click();assert.equal(await host.locator("#production-data").getAttribute("open"),"");assert.equal(await host.locator("#data-kind").isVisible(),true);assert.equal(await host.locator("#result-countup").isVisible(),false);await host.locator('.studio-tools [data-primary-tool="create"]').click();await host.locator('.studio-create-choice[data-create-tool="draft"]').click();assert.equal(await host.locator("#data-kind").isVisible(),false);
  await host.locator("#draft-seconds").fill("3");await host.locator("#draft-generate").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.querySelectorAll("#draft-select option").length===3&&!s.getElementById("draft-apply").disabled;});
  assert.deepEqual(await host.locator("#draft-select option").allTextContents(),["Ausgewogen · 3 s","Kompakt · 3 s","Ruhiger · 3 s"]);
  await host.locator("#draft-select").selectOption("balanced");await host.locator("#draft-show").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent==="Entwurf: erstes Bild angezeigt."&&!s.getElementById("draft-apply").disabled;});
  await host.locator("#draft-apply").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.querySelectorAll("#scenes li").length===3&&!s.getElementById("preview-show").disabled;});
   assert.equal(await host.locator("#scenes .scene-menu").count(),3);
   assert.equal(await host.locator("#scenes .studio-scene-thumb").count(),3);
   assert.equal(await host.locator("#studio-track .studio-clip.selected").count(),1);
   assert.equal(await host.locator(".studio-safe-control").evaluate(e=>e.parentElement?.classList.contains("studio-preview-heading")),true);
   assert.equal(await host.locator("#status").evaluate(e=>e.parentElement?.classList.contains("studio-identity")),true);
   await host.locator('.studio-tools [data-primary-tool="scenes"]').click();assert.equal(await host.locator("#scenes-clear").evaluate(e=>e.parentElement?.classList.contains("studio-scene-danger")&&e.closest("#studio-scenes-panel")!==null),true);assert.equal(await host.locator("#scenes-clear").isVisible(),true);const firstMenu=host.locator("#scenes .scene-menu").first();assert.equal(await firstMenu.getByRole("button",{name:"Szene entfernen"}).isVisible(),false);await firstMenu.locator("summary").click();assert.equal(await firstMenu.getByRole("button",{name:"Szene entfernen"}).isVisible(),true);
   assert.equal(await host.locator("#safe-zone").inputValue(),"reel");assert.equal(await host.locator("#safe-guide").isVisible(),false);assert.equal(await host.locator("#preview-empty").isVisible(),true);assert.equal(await host.locator(".workflow-nav").isVisible(),false);
   assert.equal(await host.locator("#scene-video-settings").isVisible(),true);assert.equal(await host.locator("#scene-trim-preview").isVisible(),true);assert.equal(await host.locator("#scene-trim-use-start").isVisible(),true);assert.equal(await host.locator("#scene-trim-use-end").isVisible(),true);await p.waitForFunction(()=>{const v=document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("scene-trim-preview");return !!v?.src&&v.readyState>=1;});
   await host.locator("#scene-trim-preview").evaluate(async v=>{v.currentTime=1;await new Promise(resolve=>v.addEventListener("seeked",resolve,{once:true}));});await host.locator("#scene-trim-use-start").click();await host.locator("#scene-trim-preview").evaluate(async v=>{v.currentTime=2.5;await new Promise(resolve=>v.addEventListener("seeked",resolve,{once:true}));});await host.locator("#scene-trim-use-end").click();assert.match(await host.locator("#scene-trim-summary").textContent(),/1,0 s.*2,5 s.*1,5 s/);await host.locator("#scene-save").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Ausschnitt gespeichert.");const trimButton=host.locator("#scenes li").getByRole("button",{name:"Ausschnitt wählen",exact:true});assert.equal(await trimButton.count(),1);assert.match(await trimButton.locator("xpath=ancestor::li").textContent(),/Ausschnitt 0:01–0:02,5/);
   await host.locator('.studio-tools [data-primary-tool="scenes"]').click();assert.equal(await host.locator("#scenes li").first().getByRole("button",{name:"Bild & Bewegung",exact:true}).isVisible(),true);await host.locator("#scenes li").first().getByRole("button",{name:"Text",exact:true}).click();assert.equal(await host.locator("#text-form").isVisible(),true);assert.equal(await host.locator("#text-font").inputValue(),"Edo");assert.equal(await host.locator("#text-position-preset").inputValue(),"bottom");
   const previewHitbox=await host.locator("#preview-show").evaluate(button=>{const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}};const root=button.getRootNode(),r=button.getBoundingClientRect(),center=[r.left+r.width/2,r.top+r.height/2],editor=root.getElementById("editor");return {button:box(button),player:box(button.closest(".studio-player-controls")),stage:box(root.querySelector(".studio-preview-stage")),step:box(root.getElementById("preview-step")),centerPanel:box(editor.querySelector('section[aria-labelledby="preview-title"]')),header:box(editor.querySelector(".studio-top")),timeline:box(editor.querySelector(".studio-timeline")),editor:box(editor),viewport:{width:innerWidth,height:innerHeight},stack:(root.elementsFromPoint?.(...center)??document.elementsFromPoint(...center)).slice(0,8).map(e=>({tag:e.tagName,id:e.id,cls:String(e.className||"")}))};});console.log("PREVIEW_CONTROL_HITBOX",JSON.stringify(previewHitbox));
   await host.locator("#preview-show").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent==="Vorschau bereit."&&!s.getElementById("preview-show").disabled;});assert.equal(await host.locator("#preview-empty").isVisible(),false);assert.equal(await host.locator("#studio-export").isEnabled(),true);assert.equal(await host.locator("#safe-guide").isVisible(),true);assert.equal(await host.locator("#safe-guide svg").isVisible(),true);assert.deepEqual(await host.locator("#safe-outline").evaluate(e=>["x","y","width","height"].map(k=>Number(e.getAttribute(k)))),[65,269,950,979]);
  const preview=await host.locator("#preview").evaluate(c=>({w:c.width,h:c.height,p:[...c.getContext("2d").getImageData(540,100,1,1).data]}));assert.deepEqual([preview.w,preview.h],[1080,1920]);assert.equal(preview.p[3],255);
  const expectedBg=await p.evaluate(async()=>{const out=document.createElement("canvas");out.width=1080;out.height=1920;const x=out.getContext("2d",{alpha:false});x.fillStyle="#001f44";x.fillRect(0,0,1080,1920);for(const src of ["/assets/canva/slide-bg.png","/assets/sghnms_images/sghnms_bg.png"]){const im=new Image();im.src=src;await im.decode();const z=Math.max(1080/im.naturalWidth,1920/im.naturalHeight),w=im.naturalWidth*z,h=im.naturalHeight*z;x.drawImage(im,(1080-w)/2,(1920-h)/2,w,h);}x.fillStyle="rgba(0,20,50,.12)";x.fillRect(0,0,1080,1920);return [...x.getImageData(540,100,1,1).data];});assert.deepEqual(preview.p,expectedBg);
  const desktop=await host.locator('section[aria-labelledby="preview-title"]').evaluate(e=>({position:getComputedStyle(e).position,top:getComputedStyle(e).top}));assert.equal(desktop.position,"relative");const studio=await host.locator("#editor").evaluate(e=>{const r=e.getRootNode(),rect=id=>r.getElementById(id).getBoundingClientRect(),lib=e.querySelector(".studio-library").getBoundingClientRect(),stage=e.querySelector('section[aria-labelledby="preview-title"]').getBoundingClientRect(),timeline=e.querySelector(".studio-timeline").getBoundingClientRect(),tools=e.querySelector(".studio-tools").getBoundingClientRect();return {background:getComputedStyle(e).backgroundColor,library:lib.x,preview:rect("preview").x,previewBox:rect("preview"),inspector:rect("studio-inspector-empty").x,columns:getComputedStyle(e).gridTemplateColumns,stage,timeline,tools,topActions:e.querySelector(".studio-top-actions").children.length};});assert.equal(studio.background,"rgb(11, 17, 26)");assert.ok(studio.library<studio.preview);assert.ok(studio.previewBox.height>=450,JSON.stringify(studio.previewBox));assert.ok(studio.timeline.height<=110,JSON.stringify(studio.timeline));assert.ok(studio.tools.width<110,JSON.stringify(studio.tools));assert.equal(studio.topActions,5);assert.equal(await host.locator("#studio-export").isVisible(),false);const noOverlap=studio.stage.bottom<=studio.timeline.top+1;assert.ok(noOverlap,JSON.stringify({message:"Preview must not overlap timeline",stage:studio.stage,timeline:studio.timeline,preview:studio.previewBox}));assert.ok(await host.locator("#studio-track button").count()>0);assert.equal(studio.columns.split(" ").length,3);await p.screenshot({path:"reel-ux-desktop.png",fullPage:true});await host.locator("#preview").screenshot({path:"reel-ux-preview.png"});
  await p.setViewportSize({width:390,height:844});const mobile=await host.locator("#editor").evaluate(e=>({position:getComputedStyle(e.querySelector('section[aria-labelledby="preview-title"]')).position,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}));assert.equal(mobile.position,"static");assert.ok(mobile.scrollWidth<=mobile.clientWidth+1,JSON.stringify(await host.locator("#editor").evaluate(e=>({position:getComputedStyle(e.querySelector('section[aria-labelledby="preview-title"]')).position,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth,overflowers:[...e.querySelectorAll("*")].map(x=>{const r=x.getBoundingClientRect(),p=e.getBoundingClientRect();return {id:x.id,cls:x.className,width:r.width,right:r.right-p.right,left:p.left-r.left};}).filter(x=>x.right>1||x.left>1).slice(0,12)}))));
   await host.locator('.studio-mobile-nav [data-mobile-panel="preview"]').click();
    assert.equal(await host.locator("#editor").getAttribute("data-mobile-panel"),"preview");
    assert.equal(await host.locator(".studio-library").isVisible(),false);
    assert.equal(await host.locator(".studio-timeline").isVisible(),false);
    assert.equal(await host.locator(".studio-inspector").isVisible(),false);
    assert.equal(await host.locator('section[aria-labelledby="preview-title"]').isVisible(),true);
    assert.equal(await host.locator("#scenes-clear").isVisible(),false);
    assert.equal(await host.locator("#studio-export").isVisible(),false);
    assert.equal(await host.locator(".studio-utility-menu>summary").isVisible(),true);
    await p.screenshot({path:"reel-ux-mobile.png",fullPage:true});assert.equal(errors.length,0);
  // Visual evidence for the two owner-reviewed data stories, rendered by the
  // production data renderer with the shared SG CD background assets.
  const visual=await p.evaluate(async()=>{
   await document.fonts.load('700 64px "SGHNMS Bebas"');
   const {drawDataScene}=await import("/reels/engine/data-render.js"),{calendarDay}=await import("/reels/engine/data-motion.js"),{editorialFlowAt}=await import("/reels/engine/match-flow.js");
   const load=async src=>{const im=new Image();im.src=src;await im.decode();return im;},backgrounds=await Promise.all(["/assets/canva/slide-bg.png","/assets/sghnms_images/sghnms_bg.png"].map(load));
   const make=id=>{const el=document.createElement("canvas");el.id=id;el.width=1080;el.height=1920;el.style.width="270px";el.style.height="480px";document.body.append(el);return el;};
   const goals=[{seconds:260,own:2,other:1},{seconds:600,own:7,other:6},{seconds:1200,own:15,other:16},{seconds:1674,own:18,other:22},{seconds:2036,own:22,other:25},{seconds:2432,own:26,other:26},{seconds:2666,own:27,other:28},{seconds:2962,own:31,other:31},{seconds:3314,own:35,other:34},{seconds:3600,own:38,other:35}],flow={seconds:3600,goals,quality:"verified"};
   let flowPhase=.5;for(let i=0;i<=1000;i++){const q=i/1000,s=editorialFlowAt(flow,q,12);if(s.active?.kind==="deficit"){flowPhase=q;break;}}
   const loadLogo=async src=>{const image=new Image();image.src=src;await image.decode();return image;},sgLogo=await loadLogo("/assets/club-logos/overrides/1yrb3n9.png"),opponentLogo=await loadLogo("/assets/club-logos/overrides/0c4lr57.png");
   const flowModel={view:{type:"match-flow"},title:"AUFHOLJAGD NACH 4 TOREN RÜCKSTAND",scope:"league",source:"SG Analytics",generatedAt:"2026-12-01T10:00:00Z",filter:{},match:{team:"HERREN 3",opponent:"SG HÖRNERKIRCHEN/HOHENFELDE"},flow};
   drawDataScene(make("ux-flow-visual").getContext("2d",{alpha:false}),flowModel,flowPhase,{backgrounds,logos:{sg:sgLogo,opponent:opponentLogo},durationSeconds:12});
   const raw=[["2026-09-01",8,0],["2026-09-15",6,4],["2026-10-01",7,6],["2026-10-18",4,10],["2026-11-02",5,12],["2026-11-20",3,16],["2026-12-01",2,18]];
   const points=raw.map(([date,position,points])=>({date,day:calendarDay(date),position,points,teamCount:10}));
   const standing={team:"WJE 1",phaseName:"OBERLIGA",teamCount:10,points,firstDay:points[0].day,lastDay:points.at(-1).day};
   const tableModel={view:{type:"standings-line"},title:"Tabellenentwicklung",scope:"league",source:"SG Analytics",generatedAt:"2026-12-01T10:00:00Z",filter:{},standing};
   drawDataScene(make("ux-standings-visual").getContext("2d",{alpha:false}),tableModel,.72,{backgrounds});
   const currentTable=[
    ["101","TEST HSG HOLSTEIN KIEL/KRONSHAGEN",1,10,18,2,296,233,63],
    ["102","TEST TSV NORD",2,10,16,4,284,251,33],
    ["86805","SG HANDBALL NEUMÜNSTER",3,10,13,7,325,263,62],
    ["104","TEST HSG MITTE",4,10,12,8,270,258,12],
    ["105","TEST SG WEST",5,10,11,9,266,267,-1],
    ["106","TEST TSV OST",6,10,10,10,255,255,0],
    ["107","TEST HSG SÜD",7,10,8,12,248,269,-21],
    ["108","TEST SG FÖRDE",8,10,7,13,244,276,-32],
    ["109","TEST MTV NORDLICHT",9,10,6,14,239,280,-41],
    ["110","TEST HSG KÜSTE",10,10,4,16,230,289,-59],
    ["111","TEST TSV LAND",11,10,3,17,221,295,-74],
    ["112","TEST SG SÜD-WEST",12,10,2,18,218,306,-88]
   ].map(([teamId,name,position,played,points,pointsAgainst,goalsFor,goalsAgainst,goalDifference])=>({teamId,name,position,played,points,pointsAgainst,goalsFor,goalsAgainst,goalDifference}));
   const currentModel={view:{type:"standings-current",headline:"AKTUELLE TABELLE"},title:"AKTUELLE TABELLE",scope:"league",source:"SG Analytics",generatedAt:"2026-12-01T10:00:00Z",filter:{},standing:{teamId:"86805",team:"HERREN 1",phaseName:"TESTLIGA",currentTable},table:currentTable};
   drawDataScene(make("ux-current-table-visual").getContext("2d",{alpha:false}),currentModel,1,{backgrounds,logos:{sg:sgLogo}});
   return {flowPhase,currentTableRows:currentTable.length};
  });
  report.dataVisuals=visual;checkpoint();
  const edoUmlauts=await p.evaluate(async()=>{
   const {loadEdo,drawEdo}=await import("/reel-poc/shared/edo.js");await loadEdo();
   const c=document.createElement("canvas");c.width=1080;c.height=320;const x=c.getContext("2d");x.fillStyle="#20385b";x.fillRect(0,0,c.width,c.height);drawEdo(x,"ÄÖÜ äöü",540,160,120,980);
   const d=x.getImageData(0,0,c.width,c.height).data;let white=0;for(let i=0;i<d.length;i+=4)if(d[i]>250&&d[i+1]>250&&d[i+2]>250)white++;
   return {registered:document.fonts.check('120px "SGHNMS Edo"'),white};
  });assert.equal(edoUmlauts.registered,true);assert.ok(edoUmlauts.white>1000,"Patched Edo umlauts must render visible pixels");report.edoUmlauts=edoUmlauts;checkpoint();

  await p.locator("#ux-flow-visual").screenshot({path:"reel-ux-flow-countup.png"});
  await p.locator("#ux-standings-visual").screenshot({path:"reel-ux-standings.png"});
  await p.locator("#ux-current-table-visual").screenshot({path:"reel-ux-current-table.png"});
  // New data-only project: the normal editorial path is filter -> game -> count-up.
  // The selected evidence is frozen inside the scene automatically; no manual
  // snapshot/freeze action or frame-based duration is part of the standard flow.
  await p.setViewportSize({width:1280,height:900});await host.locator("#studio-projects").click();await host.locator("#new-title").fill("UX Daten");await host.locator("#start-data-reel").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("project-title")?.textContent==="UX Daten");
  assert.equal(await host.locator("#workflow-primary").textContent(),"SG-Daten auswählen");assert.equal(await host.locator("#production-data").getAttribute("open"),"");assert.equal(await host.locator("#media li").count(),0);
  const dataOrder=await host.locator("#editor").evaluate(e=>{const data=e.querySelector("#production-data"),media=e.querySelector("#production-media");return !!(data.compareDocumentPosition(media)&Node.DOCUMENT_POSITION_FOLLOWING);});assert.equal(dataOrder,true);
  await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("data-source")?.textContent.startsWith("Aktuell geladen")&&[...s.getElementById("data-team").options].some(o=>o.textContent==="MJC 2");});
  await host.locator('.studio-data-nav [data-data-tool="countup"]').click();await host.locator("#data-period").selectOption("season");await host.locator("#data-anchor").fill("2026-12-01");await host.locator("#data-anchor").dispatchEvent("change");await host.locator("#data-team").selectOption({label:"MJC 2"});
  await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.querySelectorAll("#result-countup-match option").length===3);
  assert.deepEqual(await host.locator("#result-countup-match option").allTextContents(),["2026-12-01 · MJC 2 – SG Dithmarschen Süd · 46:46","2026-10-18 · MJC 2 – TESTGEGNER B · 41:40","2026-09-20 · MJC 2 – TESTGEGNER A · 31:30"]);
  assert.equal(await host.locator("#data-freeze").isVisible(),false);assert.equal(await host.locator(".studio-tools button").count(),4);assert.equal(await host.locator("#result-countup-view").count(),0);assert.equal(await host.locator("#result-countup-seconds").inputValue(),"6");
  await host.locator("#result-countup-match").selectOption("700003");await host.locator("#result-countup-add").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.querySelectorAll("#scenes li").length===1&&!s.getElementById("preview-show").disabled;});
  assert.match(await host.locator("#scenes li").first().textContent(),/Spiel-CountUp · verifizierte Torfolge/);assert.equal(await host.locator("#data-frozen").textContent(),"Projekt ohne eingefrorenen Datenstand.");assert.equal(await host.locator("#media li").count(),0);
  await host.locator("#preview-frame").fill("179");await host.locator("#preview-show").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Vorschau bereit.");
  await host.locator("#preview").screenshot({path:"reel-ux-result-countup.png"});
  assert.ok(localRequests.some(x=>x.endsWith("/assets/club-logos/index.json")),"Club logo manifest must be loaded locally");
  assert.ok(localRequests.some(x=>x.endsWith("/assets/club-logos/overrides/1yrb3n9.png")),"SG logo must be rendered");
  assert.ok(localRequests.some(x=>x.endsWith("/assets/club-logos/overrides/0v7ucet.png")),"Opponent logo must be rendered");
  await host.locator('.studio-tools [data-primary-tool="scenes"]').click();await host.locator("#scenes li").first().locator("button.scene-primary").click();assert.equal(await host.locator("#scene-data-seconds").isVisible(),true);assert.ok(Number(await host.locator("#scene-data-seconds").inputValue())>=20);
  await host.locator("#scene-data-seconds").fill("8");await host.locator("#scene-save").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Szeneneinstellungen gespeichert.");assert.match(await host.locator("#scenes li").first().textContent(),/8 s/);
  // Multi-story engine: Intro -> result story -> standings story without manual detachment.
  await p.setViewportSize({width:1280,height:900});await host.locator("#studio-projects").click();await host.locator("#new-title").fill("UX Multi Story");await host.locator("#start-data-reel").click();
  await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("project-title")?.textContent==="UX Multi Story"&&[...s.getElementById("data-team").options].some(o=>o.textContent==="UX TEAM");});
  await host.locator('.studio-tools [data-primary-tool="create"]').click();await host.locator('.studio-create-choice[data-create-tool="bookends"]').click();await host.locator("#intro-enabled").check();await host.locator("#intro-text").fill("UX SPIELTAG");await host.locator("#intro-seconds").fill("1.5");await host.locator("#bookends-save").click();
  await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Intro und Outro als eigene Szenen gespeichert.");
  await host.locator('.studio-tools [data-primary-tool="create"]').click();await host.locator('.studio-create-choice[data-create-tool="story"]').click();await host.locator("#data-kind").selectOption("results");await host.locator("#data-period").selectOption("season");await host.locator("#data-anchor").fill("2026-12-01");await host.locator("#data-anchor").dispatchEvent("change");await host.locator("#data-team").selectOption({label:"UX TEAM"});
  const streakCard=host.locator('.studio-story-card[data-story-id="99001:wins"]');await streakCard.waitFor({state:"visible"});assert.match(await streakCard.textContent(),/2 Siege in Folge/);await streakCard.click();await host.locator("#story-seconds").fill("10");assert.equal(await host.locator("#story-adopt").isEnabled(),true);await host.locator("#story-adopt").click();
  await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent.startsWith("Thema als unabhängig eingefrorene Datenszene übernommen.")&&s.querySelectorAll("#scenes li[data-scene-id]").length===1;});
  assert.equal(await host.locator("#data-detach").isDisabled(),true,"local story snapshot must not require manual detachment");
  await host.locator("#data-kind").selectOption("standings");await p.waitForFunction(()=>[...document.querySelector("#reel-editor-host").shadowRoot.getElementById("data-team").options].some(o=>o.textContent==="UX TEAM"));await host.locator("#data-team").selectOption({label:"UX TEAM"});
  const tableCard=host.locator('.studio-story-card[data-story-id="99001:current-table:99001"]');await tableCard.waitFor({state:"visible"});assert.match(await tableCard.textContent(),/Aktuelle Tabelle/);await tableCard.click();await host.locator("#story-seconds").fill("10");assert.equal(await host.locator("#story-adopt").isEnabled(),true,"second cross-source story must stay addable");await host.locator("#story-adopt").click();
  await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent.startsWith("Thema als unabhängig eingefrorene Datenszene übernommen.")&&s.querySelectorAll("#scenes li[data-scene-id]").length===2;});
  await host.locator("#data-kind").selectOption("results");await p.waitForFunction(()=>!document.querySelector("#reel-editor-host").shadowRoot.getElementById("data-period").disabled);
  await host.locator('.studio-tools [data-primary-tool="scenes"]').click();const multiScenes=host.locator("#scenes li[data-scene-id]");assert.equal(await multiScenes.count(),2);assert.match(await multiScenes.nth(0).textContent(),/Siegesserie/);assert.match(await multiScenes.nth(1).textContent(),/Aktuelle Tabelle/);
  await multiScenes.nth(0).locator("button.scene-primary").click();assert.equal(await host.locator("#scene-data-seconds").inputValue(),"10");assert.match(await host.locator("#scene-data-fields").textContent(),/zeitlich skaliert, nicht abgeschnitten/);await host.locator("#scene-data-seconds").fill("5");await host.locator("#scene-save").click();
  await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Szeneneinstellungen gespeichert.");assert.match(await multiScenes.nth(0).textContent(),/5 s/);assert.match(await multiScenes.nth(1).textContent(),/10 s/);
  const multiTrack=await host.locator("#studio-track button").allTextContents();assert.ok(multiTrack[0].includes("Intro"));assert.ok(multiTrack.some(x=>x.includes("Siegesserie")));assert.ok(multiTrack.some(x=>x.includes("Aktuelle Tabelle")));
  // Compact desktop workbench: short viewports must keep canvas transport and timeline reachable.
  await p.setViewportSize({width:1024,height:576});assert.equal(await host.locator("#studio-export").isVisible(),true,"desktop workbench needs a persistent Export CTA");await host.locator('.studio-tools [data-primary-tool="preview"]').click();
  const compact=await host.locator("#editor").evaluate(e=>{
   const box=n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height,visible:r.width>0&&r.height>0};};
   const root=e.getRootNode(),play=root.getElementById("preview-play"),timeline=e.querySelector(".studio-timeline"),library=e.querySelector(".studio-library"),inspector=e.querySelector(".studio-inspector"),inspectorBody=e.querySelector(".studio-inspector-body"),inspectorFooter=e.querySelector(".studio-inspector-footer"),preview=e.querySelector(".preview-wrap");
   return {innerHeight,innerWidth,editor:box(e),play:box(play),timeline:box(timeline),library:box(library),preview:box(preview),inspector:box(inspector),inspectorBody:box(inspectorBody),inspectorFooter:box(inspectorFooter),bodyClient:inspectorBody.clientHeight,bodyScroll:inspectorBody.scrollHeight,bodyOverflow:getComputedStyle(inspectorBody).overflowY,pageHeight:document.documentElement.scrollHeight,pageWidth:document.documentElement.scrollWidth};
  });
  assert.ok(compact.editor.top>=-1&&compact.editor.bottom<=compact.innerHeight+1,"studio must fit short desktop viewport");
  assert.ok(compact.timeline.visible&&compact.timeline.bottom<=compact.innerHeight+1,"timeline must remain visible");
  assert.ok(compact.play.visible&&compact.play.bottom<=compact.innerHeight+1,"Reel ansehen must remain reachable without scrolling");
  assert.ok(compact.preview.height>=180,"preview must retain a useful canvas area");
  assert.ok(compact.library.width<=90,"preview mode should collapse the empty library context to an activity rail");
  assert.match(compact.bodyOverflow,/auto|scroll/);assert.ok(compact.bodyScroll>=compact.bodyClient,"inspector body must own its vertical scrolling");assert.ok(compact.inspectorFooter.visible&&compact.inspectorFooter.bottom<=compact.inspector.bottom+1,"inspector actions must stay docked inside the workbench");
  assert.ok(compact.pageHeight<=compact.innerHeight+2&&compact.pageWidth<=compact.innerWidth+2,"desktop workbench must not create page-level overflow");
  await host.locator('.studio-tools [data-primary-tool="export"]').click();
  const exportLayout=await host.locator("#editor").evaluate(e=>{
   const root=e.getRootNode(),exportStep=root.getElementById("export-step"),preview=root.getElementById("preview-step"),play=root.getElementById("preview-play"),library=e.querySelector(".studio-library"),inspector=e.querySelector(".studio-inspector");
   const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
   return {export:rect(exportStep),preview:rect(preview),exportDisplay:getComputedStyle(exportStep).display,previewDisplay:getComputedStyle(preview).display,inspectorDisplay:getComputedStyle(inspector).display,play:rect(play),library:rect(library)};
  });
  assert.equal(exportLayout.inspectorDisplay,"none","scene inspector yields the right work pane to export");
  assert.notEqual(exportLayout.exportDisplay,"none");assert.notEqual(exportLayout.previewDisplay,"none","canvas must stay visible during export");assert.ok(exportLayout.export.width>=280&&exportLayout.export.left>=exportLayout.preview.right-1,"export controls must occupy the right work pane");
  assert.ok(exportLayout.play.height>0&&exportLayout.play.bottom<=576,"player transport must stay reachable in export mode");
  assert.ok(exportLayout.library.width<=90,"export mode should not waste space on an empty library pane");
  await host.locator("#preview").screenshot({path:"reel-ux-workbench-compact.png"});
  await p.setViewportSize({width:1280,height:900});
  report.multiStory={scenes:2,intro:true,streakSeconds:5,tableSeconds:10};report.workbench={compactDesktop:true,playerPinned:true,exportInInspector:true};checkpoint();
  // Youth flow: same team-level validation path, no player identity survives.
  await host.locator("#studio-projects").click();await host.locator("#new-title").fill("UX Jugend Torverlauf");await host.locator("#start-data-reel").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("project-title")?.textContent==="UX Jugend Torverlauf");
  await host.locator('.studio-data-nav [data-data-tool="countup"]').click();await host.locator("#data-period").selectOption("season");await host.locator("#data-anchor").fill("2026-12-01");await host.locator("#data-anchor").dispatchEvent("change");await host.locator("#data-team").selectOption({label:"MJC 2"});
  await p.waitForFunction(()=>[...document.querySelector("#reel-editor-host").shadowRoot.getElementById("result-countup-match").options].some(o=>o.value==="700003"));
  assert.match(await host.locator("#result-countup-match").locator('option[value="700003"]').textContent(),/MJC 2/);await host.locator("#result-countup-match").selectOption("700003");await host.locator("#result-countup-add").click();
  await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent==="Spiel-CountUp mit echten Torzeiten und Zeitmarken hinzugefügt."&&s.querySelectorAll("#scenes li").length===1;});
  assert.match(await host.locator("#scenes li").first().textContent(),/Spiel-CountUp · verifizierte Torfolge/);assert.ok(localRequests.some(x=>x.endsWith("/sghnms_analytics/data/match-analytics/700003.json")),"Youth match detail must be verified on adoption");
  const frozenYouth=await host.locator("#editor").evaluate(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("data-frozen")?.textContent??"");assert.ok(!/Spieler|Torschütze|Aufstellung/i.test(frozenYouth));
  // Same public entry point, but no verified events: honest score-only reel.
   await host.locator("#studio-projects").click();await host.locator("#new-title").fill("UX Ergebnis ohne Torfolge");
   await host.locator("#start-data-reel").click();
   await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("project-title")?.textContent==="UX Ergebnis ohne Torfolge");
   await host.locator('.studio-data-nav [data-data-tool="countup"]').click();await host.locator("#data-period").selectOption("season");
   await host.locator("#data-anchor").fill("2026-12-01");
   await host.locator("#data-anchor").dispatchEvent("change");
   await host.locator("#data-team").selectOption({label:"MJC 2"});
   await host.locator("#result-countup-match").selectOption("700002");
   assert.match(await host.locator("#result-countup-source").textContent(),/Offizieller Endstand/);
   await host.locator("#result-countup-add").click();
   await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent?.includes("ohne Spieluhr und Torzeiten"));
   assert.match(await host.locator("#scenes li").first().textContent(),/Spiel-CountUp · nur Endstand · 6 s/);
   const savedFallback=await host.locator("#editor").evaluate(async()=>{const api=await import("/reels/storage/projects.js");const row=(await api.listProjects()).find(x=>x.title==="UX Ergebnis ohne Torfolge");return (await api.getProject(row.projectId)).project.scenes[0].dataView;});
   assert.equal(savedFallback.type,"result");assert.equal(savedFallback.snapshot.flow,undefined);assert.equal(await host.locator("#flow-add").count(),0);
   // Optional cards must be full timeline scenes, in Edo, and use seconds.
   await host.locator('.studio-tools [data-primary-tool="create"]').click();await host.locator('.studio-create-choice[data-create-tool="bookends"]').click();await host.locator("#intro-enabled").check();
   await host.locator("#outro-enabled").check();
   await host.locator("#intro-text").fill("SPIELTAG MJC 2");
   await host.locator("#outro-text").fill("BIS ZUM NÄCHSTEN SPIEL");
   await host.locator("#intro-seconds").fill("2");
   await host.locator("#outro-seconds").fill("2.5");
   await host.locator("#bookends-save").click();
   await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Intro und Outro als eigene Szenen gespeichert.");
   assert.equal(await host.locator("#scenes li").count(),3);
   assert.match(await host.locator("#scenes li").first().textContent(),/Intro.*2 s.*Edo/);
   assert.match(await host.locator("#scenes li").last().textContent(),/Outro.*2,5 s.*Edo/);
   const bookendTimeline=await host.locator("#editor").evaluate(async()=>{const api=await import("/reels/storage/projects.js"),{compileTimeline}=await import("/reels/engine/timeline.js"),r=(await api.listProjects()).find(x=>x.title==="UX Ergebnis ohne Torfolge"),p=(await api.getProject(r.projectId)).project,t=compileTimeline(p);return {total:t.totalFrames,ids:t.entries.map(e=>e.sceneId),starts:t.entries.map(e=>e.startFrame),frames:t.entries.map(e=>e.durationFrames),cover:p.cover.frame};});
   assert.deepEqual(bookendTimeline.ids,["__bookend:intro",bookendTimeline.ids[1],"__bookend:outro"]);
   assert.equal(bookendTimeline.total,315);
   assert.deepEqual(bookendTimeline.starts,[0,60,240]);
   assert.deepEqual(bookendTimeline.frames,[60,180,75]);
   assert.equal(bookendTimeline.cover,60);
   await host.locator("#preview-frame").fill("5");
   await host.locator("#preview-show").click();
   await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Vorschau bereit.");
   assert.ok(await p.evaluate(()=>document.fonts.check('400 64px "SGHNMS Edo"')),"title cards must load Edo in real browser");
   await host.locator("#preview").screenshot({path:"reel-ux-intro-edo.png"});
   await host.locator("#preview-frame").fill("309");
   await host.locator("#preview-show").click();
   await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Vorschau bereit.");
   await host.locator("#preview").screenshot({path:"reel-ux-outro-edo.png"});
   
   assert.deepEqual(await host.locator("#editor").evaluate(e=>{const r=e.getRootNode(),bookends=r.getElementById("bookends-form"),scenes=r.getElementById("scenes");return {bookendsPanel:bookends.parentElement?.id,scenesPanel:scenes.parentElement?.id,bookendsInLibrary:!!bookends.closest(".studio-library"),scenesInLibrary:!!scenes.closest(".studio-library")};}),{bookendsPanel:"studio-bookends-panel",scenesPanel:"studio-scenes-panel",bookendsInLibrary:true,scenesInLibrary:true});
   assert.equal(await host.locator("#scenes-clear").isEnabled(),true);
   await host.locator('.studio-tools [data-primary-tool="scenes"]').click();p.once("dialog",d=>d.dismiss());await host.locator("#scenes-clear").click();assert.equal(await host.locator("#scenes li").count(),3);
   p.once("dialog",d=>d.accept());await host.locator("#scenes-clear").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Alle Szenen entfernt. Medien bleiben erhalten.");
   assert.equal(await host.locator("#scenes li").count(),0);assert.equal(await host.locator("#preview-empty").isVisible(),true);assert.equal(await host.locator("#scenes-clear").isDisabled(),true);assert.equal(await host.locator("#export-zip").isDisabled(),true);
   await host.locator("#history-undo").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Änderung rückgängig gemacht.");assert.equal(await host.locator("#scenes li").count(),3);
   assert.deepEqual(nonRead,[]);assert.deepEqual(external,[]);report.complete=true;report.templateGroups=templateGroups;report.mediaFlow={imported:3,drafts:3,scenes:3,videoTrim:true,safeZone:true,nonOverlappingPreview:true,mobileNoOverflow:true,textShortcut:true,brandedDefault:true};report.dataFirst={mediaRequired:false,directResultCountup:true,seasonGames:3,durationSecondsEditable:true,opponentLogo:true,youthVerifiedFlow:true,manualFreeze:false};report.pageErrors=errors;checkpoint();console.log("REEL_UX_FLOW_RESULT",JSON.stringify(report));await c.close();
 }finally{await browser.close();}
}
main().catch(e=>{report.failure=String(e?.stack||e);checkpoint();console.error("REEL_UX_FLOW_FAILED",JSON.stringify(report));process.exitCode=1;}).finally(()=>{server.close();server.closeAllConnections?.();});
