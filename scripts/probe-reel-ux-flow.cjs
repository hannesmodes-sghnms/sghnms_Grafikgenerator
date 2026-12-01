// First-time user UX smoke test for the integrated root Reel workflow.
const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const root=path.resolve("dist"),report={firstTime:true,complete:false};
const checkpoint=()=>fs.writeFileSync("reel-ux-flow.json",JSON.stringify(report,null,2));checkpoint();
const mime={".js":"text/javascript",".mjs":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".wasm":"application/wasm",".png":"image/png",".jpg":"image/jpeg",".ttf":"font/ttf",".woff2":"font/woff2"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");fs.createReadStream(f).pipe(res);});
async function main(){
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));const origin="http://127.0.0.1:"+server.address().port;
 const browser=await chromium.launch({channel:"chrome",headless:true,args:["--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
  const c=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true,serviceWorkers:"block"}),p=await c.newPage(),errors=[],external=[],nonRead=[];
  p.on("pageerror",e=>errors.push(String(e.message||e)));p.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(r.url());if(r.method()!=="GET")nonRead.push(r.method());});
  await c.route("**/*",route=>/^https?:/.test(route.request().url())&&new URL(route.request().url()).origin!==origin?route.abort():route.continue());
  await p.goto(origin+"/?reel=true");await p.locator("#reel-tab").click();const host=p.locator("#reel-editor-host");await host.locator("#create-project").waitFor();
  await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("status")?.textContent==="Bereit. Projekte bleiben in diesem Browser.");
  const templateGroups=await host.locator("#template optgroup").evaluateAll(gs=>gs.map(g=>({label:g.label,values:[...g.querySelectorAll("option")].map(o=>o.value)})));
  assert.deepEqual(templateGroups,[{label:"Empfohlen",values:["dynamic-sports","documentary","data-motion"]},{label:"Weitere Stile",values:["photo-collage","cinematic-parallax","editorial","product-showcase"]}]);
  const pixels=await p.evaluate(()=>["#bf0b0f","#001f44"].map((color,i)=>{const c=document.createElement("canvas");c.width=720;c.height=960;const x=c.getContext("2d");x.fillStyle=color;x.fillRect(0,0,c.width,c.height);x.fillStyle="white";x.font="700 90px sans-serif";x.fillText("SG "+(i+1),120,480);return c.toDataURL("image/png").split(",")[1];}));
  await host.locator("#template").selectOption("documentary");await host.locator("#create-project").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("project-title")?.textContent==="Neues Reel");
  assert.equal(await host.locator("#production-data").getAttribute("open"),null);assert.equal(await host.locator("#data-kind").isVisible(),false);assert.equal(await host.locator("#preview-empty").isVisible(),true);
  await host.locator("#files").setInputFiles(pixels.map((b,i)=>({name:"ux-"+i+".png",mimeType:"image/png",buffer:Buffer.from(b,"base64")})));
  await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent==="2 von 2 Dateien lokal importiert."&&!s.getElementById("draft-generate").disabled;});
  assert.equal(await host.locator("#project-title").textContent(),"Neues Reel");assert.equal(await host.locator("#production-tools").getAttribute("open"),null);assert.equal(await host.locator("#preset-name").isVisible(),false);assert.equal(await host.locator(".history-quick").isVisible(),true);assert.equal(await host.locator("#history-undo").isVisible(),true);assert.equal(await host.locator("#history-redo").isVisible(),true);assert.equal(await host.locator("#history-target").isVisible(),false);
  assert.match(await host.locator("#production-next").textContent(),/drei Entwürfe/);
  assert.deepEqual(await host.locator(".production-nav button").allTextContents(),["1 · Inhalt","2 · Entwurf","3 · Gestaltung","4 · Export","SG-Daten"]);
  const mediaOrder=await host.locator("#editor").evaluate(e=>{const a=e.querySelector("#production-media"),d=e.querySelector(".draft-panel"),data=e.querySelector("#production-data");return {mediaBeforeDraft:!!(a.compareDocumentPosition(d)&Node.DOCUMENT_POSITION_FOLLOWING),draftBeforeData:!!(d.compareDocumentPosition(data)&Node.DOCUMENT_POSITION_FOLLOWING)};});
  assert.deepEqual(mediaOrder,{mediaBeforeDraft:true,draftBeforeData:true});
  await host.locator('.production-nav button[data-jump="data-kind"]').click();assert.equal(await host.locator("#production-data").getAttribute("open"),"");assert.equal(await host.locator("#data-kind").isVisible(),true);await host.locator("#production-data summary").click();assert.equal(await host.locator("#data-kind").isVisible(),false);
  await host.locator("#draft-seconds").fill("3");await host.locator("#draft-generate").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.querySelectorAll("#draft-select option").length===3&&!s.getElementById("draft-apply").disabled;});
  assert.deepEqual(await host.locator("#draft-select option").allTextContents(),["Ausgewogen · 3 s","Kompakt · 3 s","Ruhiger · 3 s"]);
  await host.locator("#draft-select").selectOption("balanced");await host.locator("#draft-show").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent==="Entwurf: erstes Bild angezeigt."&&!s.getElementById("draft-apply").disabled;});
  await host.locator("#draft-apply").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.querySelectorAll("#scenes li").length===2&&!s.getElementById("preview-show").disabled;});
  assert.match(await host.locator("#production-next").textContent(),/Dein Reel steht/);assert.equal(await host.locator("#safe-zone").inputValue(),"reel");assert.equal(await host.locator("#safe-guide").isVisible(),true);assert.equal(await host.locator("#preview-empty").isVisible(),true);
  await host.locator("#scenes li").first().getByRole("button",{name:"Text hinzufügen",exact:true}).click();assert.equal(await host.locator("#text-form").isVisible(),true);assert.equal(await host.locator("#text-font").inputValue(),"Edo");assert.equal(await host.locator("#text-position-preset").inputValue(),"bottom");
  await host.locator("#preview-show").click();await p.waitForFunction(()=>{const s=document.querySelector("#reel-editor-host")?.shadowRoot;return s?.getElementById("status")?.textContent==="Vorschau bereit."&&!s.getElementById("preview-show").disabled;});assert.equal(await host.locator("#preview-empty").isVisible(),false);
  const preview=await host.locator("#preview").evaluate(c=>({w:c.width,h:c.height,p:[...c.getContext("2d").getImageData(540,100,1,1).data]}));assert.deepEqual([preview.w,preview.h],[1080,1920]);assert.equal(preview.p[3],255);
  const expectedBg=await p.evaluate(async()=>{const out=document.createElement("canvas");out.width=1080;out.height=1920;const x=out.getContext("2d",{alpha:false});x.fillStyle="#001f44";x.fillRect(0,0,1080,1920);for(const src of ["/assets/canva/slide-bg.png","/assets/sghnms_images/sghnms_bg.png"]){const im=new Image();im.src=src;await im.decode();const z=Math.max(1080/im.naturalWidth,1920/im.naturalHeight),w=im.naturalWidth*z,h=im.naturalHeight*z;x.drawImage(im,(1080-w)/2,(1920-h)/2,w,h);}x.fillStyle="rgba(0,20,50,.12)";x.fillRect(0,0,1080,1920);return [...x.getImageData(540,100,1,1).data];});assert.deepEqual(preview.p,expectedBg);
  const desktop=await host.locator('section[aria-labelledby="preview-title"]').evaluate(e=>({position:getComputedStyle(e).position,top:getComputedStyle(e).top}));assert.equal(desktop.position,"sticky");await p.screenshot({path:"reel-ux-desktop.png",fullPage:true});await host.locator("#preview").screenshot({path:"reel-ux-preview.png"});
  await p.setViewportSize({width:390,height:844});const mobile=await host.locator("#editor").evaluate(e=>({position:getComputedStyle(e.querySelector('section[aria-labelledby="preview-title"]')).position,scrollWidth:e.scrollWidth,clientWidth:e.clientWidth}));assert.equal(mobile.position,"static");assert.ok(mobile.scrollWidth<=mobile.clientWidth+1,JSON.stringify(mobile));
  await host.locator('.production-nav button[data-jump="preview-title"]').click();await p.screenshot({path:"reel-ux-mobile.png",fullPage:true});assert.equal(errors.length,0);
  // Visual evidence for the two owner-reviewed data stories, rendered by the
  // production data renderer with the shared SG CD background assets.
  const visual=await p.evaluate(async()=>{
   await document.fonts.load('700 64px "SGHNMS Bebas"');
   const {drawDataScene}=await import("/reels/engine/data-render.js"),{calendarDay}=await import("/reels/engine/data-motion.js"),{editorialFlowAt}=await import("/reels/engine/match-flow.js");
   const load=async src=>{const im=new Image();im.src=src;await im.decode();return im;},backgrounds=await Promise.all(["/assets/canva/slide-bg.png","/assets/sghnms_images/sghnms_bg.png"].map(load));
   const make=id=>{const el=document.createElement("canvas");el.id=id;el.width=1080;el.height=1920;el.style.width="270px";el.style.height="480px";document.body.append(el);return el;};
   const goals=[{seconds:220,own:1,other:0},{seconds:410,own:1,other:1},{seconds:610,own:1,other:2},{seconds:920,own:2,other:2},{seconds:1210,own:3,other:2},{seconds:1440,own:4,other:2},{seconds:1800,own:5,other:3},{seconds:2110,own:5,other:4},{seconds:2440,own:6,other:4},{seconds:2780,own:6,other:5},{seconds:3010,own:6,other:6},{seconds:3310,own:7,other:6},{seconds:3590,own:8,other:6}],flow={seconds:3600,goals,quality:"verified"};
   let flowPhase=.5;for(let i=0;i<=1000;i++){const q=i/1000,s=editorialFlowAt(flow,q);if(s.active?.kinds?.includes("halftime")){flowPhase=q;break;}}
   const flowModel={view:{type:"match-flow"},title:"Spielverlauf",scope:"league",source:"SG Analytics",generatedAt:"2026-12-01T10:00:00Z",filter:{},match:{team:"HERREN 1",opponent:"BEISPIEL-GEGNER"},flow};
   drawDataScene(make("ux-flow-visual").getContext("2d",{alpha:false}),flowModel,flowPhase,{backgrounds});
   const raw=[["2026-09-01",8,0],["2026-09-15",6,4],["2026-10-01",7,6],["2026-10-18",4,10],["2026-11-02",5,12],["2026-11-20",3,16],["2026-12-01",2,18]];
   const points=raw.map(([date,position,points])=>({date,day:calendarDay(date),position,points,teamCount:10}));
   const standing={team:"WJE 1",phaseName:"OBERLIGA",teamCount:10,points,firstDay:points[0].day,lastDay:points.at(-1).day};
   const tableModel={view:{type:"standings-line"},title:"Tabellenentwicklung",scope:"league",source:"SG Analytics",generatedAt:"2026-12-01T10:00:00Z",filter:{},standing};
   drawDataScene(make("ux-standings-visual").getContext("2d",{alpha:false}),tableModel,.72,{backgrounds});
   return {flowPhase};
  });
  report.dataVisuals=visual;checkpoint();
  await p.locator("#ux-flow-visual").screenshot({path:"reel-ux-flow-countup.png"});
  await p.locator("#ux-standings-visual").screenshot({path:"reel-ux-standings.png"});
  // New data-only project: no media prerequisite. A manual count proves a standalone
  // visual scene can exist and export without any photo/video.
  await p.setViewportSize({width:1280,height:900});await host.locator("#new-title").fill("UX Daten");await host.locator("#start-data-reel").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.getElementById("project-title")?.textContent==="UX Daten");
  assert.match(await host.locator("#production-next").textContent(),/SG-Daten/);assert.equal(await host.locator("#production-data").getAttribute("open"),"");assert.equal(await host.locator("#media li").count(),0);
  const dataOrder=await host.locator("#editor").evaluate(e=>{const data=e.querySelector("#production-data"),media=e.querySelector("#production-media");return !!(data.compareDocumentPosition(media)&Node.DOCUMENT_POSITION_FOLLOWING);});assert.equal(dataOrder,true);
  await host.locator("#manual-label").fill("SIEGESSERIE");await host.locator("#manual-value").fill("5");await host.locator("#manual-source").fill("UX Testdaten");await host.locator("#manual-headline").fill("FÜNF SIEGE IN FOLGE");await host.locator("#manual-add").click();await p.waitForFunction(()=>document.querySelector("#reel-editor-host")?.shadowRoot?.querySelectorAll("#scenes li").length===1);assert.equal(await host.locator("#media li").count(),0);assert.equal(await host.locator("#preview-show").isDisabled(),false);
  assert.deepEqual(nonRead,[]);assert.ok(external.every(u=>/^https:\/\/hannesmodes-sghnms\.github\.io\/sghnms_analytics\/data\//.test(u)));report.complete=true;report.templateGroups=templateGroups;report.mediaFlow={imported:2,drafts:3,scenes:2,safeZone:true,stickyPreview:true,mobileNoOverflow:true,textShortcut:true,brandedDefault:true};report.dataFirst={mediaRequired:false,manualScene:true};report.pageErrors=errors;checkpoint();console.log("REEL_UX_FLOW_RESULT",JSON.stringify(report));await c.close();
 }finally{await browser.close();}
}
main().catch(e=>{report.failure=String(e?.stack||e);checkpoint();console.error("REEL_UX_FLOW_FAILED",JSON.stringify(report));process.exitCode=1;}).finally(()=>{server.close();server.closeAllConnections?.();});
