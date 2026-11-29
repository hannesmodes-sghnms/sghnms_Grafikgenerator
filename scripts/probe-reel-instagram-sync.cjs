const {webkit}=require(process.env.PROBE_ROOT+"/playwright"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const root=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-ig-sync-")),mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".ttf":"font/ttf"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);});
const run=(bin,args)=>execFileSync(bin,args,{timeout:180000,maxBuffer:32*1024*1024}),ff=args=>run("ffmpeg",["-v","error","-nostdin",...args]);
function rms(b,a,z){let sum=0,n=0;for(let i=Math.round(a*48000);i<Math.round(z*48000);i++){const v=b.readInt16LE(i*2)/32768;sum+=v*v;n++;}return Math.sqrt(sum/n);}
async function main(){
 await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port,b=await webkit.launch({headless:true});
 try{const c=await b.newContext({acceptDownloads:true}),p=await c.newPage(),errors=[],external=[];
 p.on("pageerror",e=>{errors.push(e.message);console.error("IG_SYNC_PAGE_ERROR",e.message);});p.on("console",m=>{if(m.type()==="error"||m.type()==="warning")console.log("IG_SYNC_BROWSER",m.type(),m.text());});c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(new URL(r.url()).origin);});
 await p.goto(origin+"/reel-poc/instagram/?reel=true");await p.locator("#lab").waitFor();assert.equal(await p.locator("#sync-audio").isChecked(),false);await p.locator("#sync-audio").check();
 for(const kind of ["hevc","avc"]){
  console.log("IG_SYNC_START",JSON.stringify({kind,browser:b.version(),platform:os.platform(),arch:os.arch()}));
  await p.locator("#"+kind).click();
  let active=true,reading=false;const timer=setInterval(async()=>{if(!active||reading)return;reading=true;try{const info=await p.evaluate(()=>({status:document.getElementById("status").textContent,progress:document.getElementById("progress").value,run:JSON.parse(document.getElementById("diagnostics").textContent).runs.at(-1)}));if(active)console.log("IG_SYNC_PROGRESS",JSON.stringify({kind,...info}));}catch(e){if(active)console.log("IG_SYNC_PROGRESS_ERROR",String(e.message||e));}finally{reading=false;}},10000);
  try{await p.waitForFunction(()=>!document.getElementById("hevc").disabled,{},{timeout:300000,polling:250});}
  catch(e){console.error("IG_SYNC_TIMEOUT",kind,await p.locator("#status").textContent(),await p.locator("#diagnostics").textContent());throw e;}
  finally{active=false;clearInterval(timer);}
  const r=JSON.parse(await p.locator("#diagnostics").textContent()).runs.at(-1);console.log("IG_SYNC_EXPORT",JSON.stringify(r));assert.equal(r.status,"deterministic-output",r.error);assert.equal(r.audioValidated,true);assert.equal(r.track.packetCount,450);assert.equal(r.containerFlags.moovBeforeMdat,true);
  const event=p.waitForEvent("download");await p.locator("#download").click();const d=await event,f=path.join(tmp,kind+".mp4");assert.ok(d.suggestedFilename().endsWith("aac-sync.mp4"));await d.saveAs(f);
  const v=JSON.parse(run("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",f]).toString()).streams;assert.equal(v.length,2);const video=v.find(x=>x.codec_type==="video"),audio=v.find(x=>x.codec_type==="audio");assert.equal(video.codec_name,kind==="hevc"?"hevc":"h264");assert.equal(video.nb_read_frames,"450");assert.equal(video.width,1080);assert.equal(video.height,1920);assert.equal(audio.codec_name,"aac");assert.ok(Math.abs(Number(video.duration)-15)<.002);assert.ok(Math.abs(Number(audio.start_time))<.002);
  const pixels=ff(["-xerror","-i",f,"-map","0:v:0","-an","-vf","crop=32:32:524:892,scale=1:1","-fps_mode","passthrough","-pix_fmt","rgb24","-f","rawvideo","-"]);assert.equal(pixels.length,450*3);
  const white=Array.from({length:450},(_,i)=>i).filter(i=>(pixels[i*3]+pixels[i*3+1]+pixels[i*3+2])/3>220);assert.equal(white.length,30);assert.equal(white[0],180);assert.equal(white.at(-1),209);
  const pcm=ff(["-xerror","-copyts","-i",f,"-map","0:a:0","-vn","-af","aresample=48000:async=1:first_pts=0","-ac","1","-ar","48000","-f","s16le","-"]);
  const windows=[];for(let i=550;i<750;i++)if(rms(pcm,i/100,(i+1)/100)>.05)windows.push(i);assert.ok(windows.length);assert.ok(Math.abs(windows[0]/100-6)<=.04);assert.ok(Math.abs((windows.at(-1)+1)/100-7)<=.04);assert.ok(rms(pcm,1,5)<.01&&rms(pcm,6.2,6.8)>.12&&rms(pcm,8,14)<.01);
  ff(["-xerror","-i",f,"-map","0:v:0","-map","0:a:0","-max_muxing_queue_size","4096","-f","null","-"]);
  console.log("IG_SYNC_INDEPENDENT",JSON.stringify({kind,frames:450,marker:[white[0],white.at(-1)],audio:[windows[0]/100,(windows.at(-1)+1)/100],fullDecode:true}));
 }
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log("IG_SYNC_RESULT passed");await c.close();
 }finally{await b.close();server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true});}}
main().catch(e=>{console.error("IG_SYNC_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections();fs.rmSync(tmp,{recursive:true,force:true});});