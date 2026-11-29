const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-local-ref-")),hits=[],base="/sghnms_Grafikgenerator";
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript",".wasm":"application/wasm",".json":"application/json",".png":"image/png",".ttf":"font/ttf"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1");hits.push(u.pathname);if(!u.pathname.startsWith(base+"/"))return res.writeHead(404).end();const relative=u.pathname.slice(base.length),f=path.resolve(root,"."+relative+(relative.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");res.setHeader("Cache-Control","no-store");const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);});
async function fetchBytes(url){const r=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error("Fixture HTTP "+r.status);return Buffer.from(await r.arrayBuffer());}
const ff=args=>execFileSync("ffmpeg",["-v","error","-nostdin",...args],{timeout:180000,maxBuffer:32*1024*1024});
async function main(){
 const sample=await fetchBytes("https://raw.githubusercontent.com/scikit-image/scikit-image/v0.25.2/skimage/data/astronaut.png");
 assert.equal(createHash("sha1").update("blob "+sample.length+"\0").update(sample).digest("hex"),"834cda0012478c5edc8d43bade96d315dedeaab4");
 const payload=JSON.parse(await fetchBytes("https://hannesmodes-sghnms.github.io/sghnms_analytics/data/matches.json"));
 const m=payload.matches.find(x=>String(x.id)==="504541");assert.ok(m);
 const aggregate={generatedAt:payload.generatedAt,matches:[{id:m.id,date:m.date,ownTeamId:m.ownTeamId,ownTeam:{label:m.ownTeam?.label,name:m.ownTeam?.name},home:{id:m.home.id,name:m.home.name},away:{id:m.away.id,name:m.away.name},status:{finished:m.status.finished,live:m.status.live},result:{home:m.result.home,away:m.result.away},competition:m.competition,statsRelevant:m.statsRelevant,competitionScope:m.competitionScope}]};
 const clips=[];for(const [i,w,h,fps] of [[0,1280,720,25],[1,720,1280,60]]){const f=path.join(tmp,"clip-"+i+".mp4");ff(["-f","lavfi","-i","testsrc2=size="+w+"x"+h+":rate="+fps+":duration=4","-c:v","libx264","-preset","fast","-pix_fmt","yuv420p","-an","-movflags","+faststart",f]);clips.push(f);}
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,scope=origin+base+"/reel-poc/offline/";
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
 try{
  const c=await b.newContext({acceptDownloads:true,viewport:{width:390,height:844}}),p=await c.newPage(),errors=[],external=[],posts=[];
  p.on("pageerror",e=>errors.push(e.message));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(new URL(r.url()).origin);if(!["GET","HEAD"].includes(r.method()))posts.push(r.method());});
  await p.goto(scope+"reference.html");assert.equal(await p.locator("#lab").isVisible(),false);assert.equal(await p.locator("#slots input").count(),0);
  assert.ok(!hits.some(x=>x.includes("reference-core.js")||x.includes("/vendor/reel-depth/")));
  await p.goto(scope+"?reel=true");await p.locator("#lab").waitFor();await p.locator("#install").click();await p.waitForFunction(()=>document.getElementById("pack").textContent.startsWith("Offline-Paket vollständig")&&!document.getElementById("install").disabled,{},{timeout:150000});
  const pack=JSON.parse(await p.locator("#diagnostics").textContent()).pack;
  await p.getByRole("link",{name:"Lokalen 15-/30-Sekunden-Referenzbenchmark öffnen"}).click();await p.locator("#media-14").waitFor();
  assert.equal(await p.locator("#slots input").count(),14);assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Mobile layout overflows");
  const group=await p.evaluate(async png=>{const im=new Image();im.src="data:image/png;base64,"+png;await im.decode();const c=document.createElement("canvas");c.width=1200;c.height=640;const x=c.getContext("2d");x.fillStyle="#a4a4a4";x.fillRect(0,0,1200,640);x.drawImage(im,10,90,480,480);x.drawImage(im,710,90,480,480);return c.toDataURL("image/png").split(",")[1];},sample.toString("base64"));
  for(let i=1;i<=12;i++)await p.locator("#media-"+i).setInputFiles({name:"private-name-"+i+".png",mimeType:"image/png",buffer:i===5?Buffer.from(group,"base64"):sample});
  for(let i=0;i<2;i++)await p.locator("#media-"+(13+i)).setInputFiles(clips[i]);
  await p.locator("#data-file").setInputFiles({name:"public-matches.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(aggregate))});
  await p.locator("#result option[value='504541']").waitFor({state:"attached"});await p.locator("#result").selectOption("504541");
  await c.setOffline(true);await new Promise(r=>{server.close(r);server.closeAllConnections();});await assert.rejects(fetch(scope+"reference.html",{signal:AbortSignal.timeout(2000)}));const before=hits.length;
  await p.locator("#prepare").click();await p.waitForFunction(()=>!document.getElementById("prepare").disabled,{},{timeout:180000});
  const read=async()=>JSON.parse(await p.locator("#diagnostics").textContent());
  assert.equal(await p.locator("#status").textContent(),"Vorbereitung abgeschlossen.");const prep=(await read()).preparation;assert.equal(prep.photoInfo.length,12);assert.equal(prep.videoInfo.length,2);assert.ok(prep.modelInfo.person.count>=2);assert.equal(prep.modelInfo.person.plan.overflow,true);assert.ok(prep.modelInfo.depth.max>prep.modelInfo.depth.min);
  console.log("LOCAL_REF_PREP",JSON.stringify(prep));
  await p.locator("#preview-test").click();await p.waitForFunction(()=>!document.getElementById("preview-test").disabled,{},{timeout:60000});assert.equal((await read()).preview.samples,36);
  await p.locator("#scene").selectOption("4");const cover=p.waitForEvent("download");await p.locator("#cover").click();const dl=await cover;const png=fs.readFileSync(await dl.path());assert.equal(png.readUInt32BE(16),1080);assert.equal(png.readUInt32BE(20),1920);await p.waitForFunction(()=>!document.getElementById("cover").disabled);
  // Cancellation is explicit; no failed/aborted output exposed.
  await p.locator("#avc").click();await p.waitForFunction(()=>document.getElementById("progress").value>=8,{},{timeout:60000});await p.locator("#cancel").click();await p.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:60000});assert.equal((await read()).runs.at(-1).status,"cancelled");assert.equal(await p.locator("#download").isVisible(),false);
  for(const [seconds,mode] of [[15,"stream"],[30,"stream"],[15,"staged"]]){
   await p.locator("#video-mode").selectOption(mode);
   await p.locator("#seconds").selectOption(String(seconds));await p.locator("#avc").click();await p.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:240000});
   const run=(await read()).runs.at(-1);console.log("LOCAL_REF_EXPORT",JSON.stringify(run));assert.equal(run.status,"deterministic-output");assert.equal(run.offline,true);assert.equal(run.track.packetCount,seconds*30);assert.equal(run.videoMode,mode);assert.equal(run.stage,"complete");if(mode==="staged"){assert.equal(run.predecode.frames,90);assert.ok(run.predecode.bytes>0&&run.predecode.bytes<=64*1024*1024);assert.ok(run.predecode.ms>0);}
   const download=p.waitForEvent("download");await p.locator("#download").click();const file=path.join(tmp,seconds+".mp4");await(await download).saveAs(file);
   const v=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",file],{encoding:"utf8",timeout:180000})).streams;assert.equal(v.length,1);assert.equal(v[0].codec_name,"h264");assert.equal(v[0].width,1080);assert.equal(v[0].height,1920);assert.equal(v[0].nb_read_frames,String(seconds*30));assert.ok(Math.abs(Number(v[0].duration)-seconds)<.002);ff(["-xerror","-i",file,"-map","0:v:0","-an","-f","null","-"]);
  }
  const report=p.waitForEvent("download");await p.locator("#report").click();const reportText=fs.readFileSync(await(await report).path(),"utf8");assert.ok(!/private-name-|clip-[01]\.mp4|public-matches\.json/.test(reportText));assert.equal(JSON.parse(reportText).runs.length,4);assert.equal(JSON.parse(reportText).runs[0].error.name,"AbortError");
  await p.locator("#clear").click();assert.equal(await p.locator("#media-1").inputValue(),"");assert.equal(await p.locator("#download").isVisible(),false);assert.equal(await p.locator("#avc").isDisabled(),true);
  assert.equal(hits.length,before);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(posts,[]);
  console.log("LOCAL_REF_RESULT",JSON.stringify({passed:true,pack,offlineHits:hits.length-before,pageErrors:errors.length,externalRequests:external.length,nonReadRequests:posts.length,decodedFrames:1800,abortVerified:true,cover:[1080,1920],browser:b.version(),platform:os.platform()}));
  await c.close();
 }finally{await b.close();if(server.listening){server.close();server.closeAllConnections();}fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("LOCAL_REF_FAILED",e);process.exitCode=1;if(server.listening){server.close();server.closeAllConnections();}fs.rmSync(tmp,{recursive:true,force:true});});
