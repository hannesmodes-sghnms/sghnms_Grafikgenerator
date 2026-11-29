const root=process.env.PROBE_ROOT,engine=process.env.PROBE_BROWSER;
const pw=require(root+"/playwright"),fs=require("node:fs"),path=require("node:path"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const ffmpeg=require(root+"/@ffmpeg-installer/ffmpeg").path,ffprobe=require(root+"/@ffprobe-installer/ffprobe").path;
if(process.platform!=="win32"){fs.chmodSync(ffmpeg,0o755);fs.chmodSync(ffprobe,0o755);}
const base="https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/",tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-browser-"));
const log=(k,v)=>console.log(k,JSON.stringify(v));
async function main(){
 const b=await (engine==="firefox"?pw.firefox:engine==="webkit"?pw.webkit:pw.chromium).launch({headless:true,...(["chrome","msedge"].includes(engine)?{channel:engine}:{})});
 const outcomes=[];
 try{
  log("PLATFORM",{engine,version:b.version(),os:os.platform(),release:os.release(),arch:os.arch(),headless:true});
  const ctx=await b.newContext({viewport:{width:1280,height:900},acceptDownloads:true,timezoneId:"Europe/Berlin"}),p=await ctx.newPage(),errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  async function check(name,fn){try{const result=await fn();outcomes.push({name,status:"passed"});log("CASE",{name,status:"passed",result});}catch(e){outcomes.push({name,status:"failed"});log("CASE",{name,status:"failed",error:String(e.message||e)});}}
  const visit=async url=>{const r=await p.goto(url,{waitUntil:"domcontentloaded",timeout:30000});assert.equal(r.status(),200);};
  await check("graphics-default-and-mobile",async()=>{
   const requests=[];const track=r=>requests.push(r.url());p.on("request",track);
   try{
    await visit(base);await p.waitForFunction(()=>!document.querySelector("#generator-form button").disabled);
    assert.equal(await p.locator("#mode option").count(),6);
    await p.setViewportSize({width:390,height:844});await p.locator("#mode").selectOption("single");
    const layout=await p.evaluate(()=>({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
    assert.equal(layout.viewport,layout.scrollWidth);
    const reel=requests.filter(u=>/\/reel-poc\/|\/vendor\/(mediabunny|reel-depth|reel-person|reel-fonts)\//.test(u));assert.equal(reel.length,0);
    return {...layout,reelRequests:reel.length};
   }finally{p.off("request",track);await p.setViewportSize({width:1280,height:900});}
  });
  await check("reference-flag-and-cover",async()=>{
   const u=base+"reel-poc/instagram/";await visit(u);assert.equal(await p.locator("#lab").isVisible(),false);
   await visit(u+"?reel=true");await p.locator("#lab").waitFor();
   const cap=await p.evaluate(async()=>{
    const configs={hevc:"hvc1.1.6.L120.B0",avc:"avc1.640028"},v={};
    for(const [k,codec] of Object.entries(configs)){try{v[k]=(await VideoEncoder.isConfigSupported({codec,width:1080,height:1920,framerate:30,bitrate:5000000})).supported;}catch{v[k]=false;}}
    let aac=false;try{aac=(await AudioEncoder.isConfigSupported({codec:"mp4a.40.2",sampleRate:48000,numberOfChannels:2,bitrate:128000})).supported;}catch{}
    return {userAgent:navigator.userAgent,secure:isSecureContext,videoEncoder:typeof VideoEncoder,videoDecoder:typeof VideoDecoder,audioEncoder:typeof AudioEncoder,aac,configs:v,webgl2:!!document.createElement("canvas").getContext("webgl2"),webgpu:!!navigator.gpu,serviceWorker:!!navigator.serviceWorker,indexedDB:!!indexedDB};
   });log("CAPABILITIES",cap);
   const q=p.waitForEvent("download",{timeout:30000});await p.locator("#cover").click();const file=path.join(tmp,"cover.png");await(await q).saveAs(file);const bytes=fs.readFileSync(file);
   assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),1920);return {width:1080,height:1920,bytes:bytes.length};
  });
  await check("reference-overlay-pixels",async()=>{
   await visit(base+"reel-poc/instagram/?reel=true");await p.locator("#lab").waitFor();
   const digest=id=>p.locator(id).evaluate(async c=>{const d=c.getContext("2d").getImageData(0,0,c.width,c.height).data;return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",d)),x=>x.toString(16).padStart(2,"0")).join("");});
   const before=await digest("#preview"),control=await digest("#preview"),overlayBefore=await digest("#overlay");
   assert.equal(before,control,"Unchanged canvas pixel readback is not stable");
   await p.locator("#zone").selectOption("");
   const after=await digest("#preview"),overlayAfter=await digest("#overlay");
   log("OVERLAY_PIXELS",{before,after,overlayBefore,overlayAfter});
   assert.equal(after,before,"Preview pixels differ after zone toggle");assert.notEqual(overlayAfter,overlayBefore);
   return {samePreviewPixels:true,overlayChanged:true};
  });
  for(const kind of ["hevc","avc"]){
   await check("reference-"+kind,async()=>{
    await visit(base+"reel-poc/instagram/?reel=true");await p.locator("#lab").waitFor();
    await p.locator("#"+kind).click();await p.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:180000});
    const r=JSON.parse(await p.locator("#diagnostics").textContent()).runs.at(-1);log("EXPORT",r);
    if(r.status!=="deterministic-output"){
     assert.equal(r.status,"failed");assert.equal(await p.locator("#download").isVisible(),false);
     // Unsupported/failed is evidence, never a successful codec result.
     outcomes.push({name:"codec-"+kind,status:r.supported===false?"unsupported":"failed"});
     return {exportStatus:r.status,supported:r.supported??null,error:r.error};
    }
    const q=p.waitForEvent("download",{timeout:30000});await p.locator("#download").click();const f=path.join(tmp,kind+".mp4");await(await q).saveAs(f);
    const d=JSON.parse(execFileSync(ffprobe,["-v","error","-count_frames","-show_streams","-of","json",f],{encoding:"utf8",timeout:120000,maxBuffer:1048576}));
    const v=d.streams.find(x=>x.codec_type==="video");assert.equal(v.codec_name,kind==="hevc"?"hevc":"h264");assert.equal(v.width,1080);assert.equal(v.height,1920);assert.equal(v.nb_read_frames,"450");assert.ok(Math.abs(Number(v.duration)-15)<.002);
    execFileSync(ffmpeg,["-v","error","-xerror","-i",f,"-map","0:v:0","-f","null","-"],{timeout:120000,maxBuffer:1048576});
    const result={codec:v.codec_name,frames:v.nb_read_frames,duration:v.duration,fullDecode:true};log("INDEPENDENT",result);outcomes.push({name:"codec-"+kind,status:"passed"});return result;
   });
  }
  await check("local-person-model",async()=>{
   await visit(base+"reel-poc/crop/?reel=true");await p.locator("#lab").waitFor();
   const png=await p.evaluate(()=>{const c=document.createElement("canvas");c.width=640;c.height=480;const x=c.getContext("2d");x.fillStyle="#a4a4a4";x.fillRect(0,0,640,480);return c.toDataURL().split(",")[1];});
   await p.locator("#photo").setInputFiles({name:"synthetic.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});await p.locator("#analyze").click();await p.locator("#results").waitFor({timeout:90000});
   const r=JSON.parse(await p.locator("#diagnostics").textContent());log("MODEL",r.analysis);assert.equal(r.selection.mode,"contain");assert.equal(r.analysis.detector,"yolox-nano");assert.equal(r.analysis.personCount,0);return {timing:r.analysis.timing};
  });
  log("PAGE_ERRORS",errors);log("BROWSER_SUMMARY",outcomes);await ctx.close();
  if(errors.length||outcomes.some(x=>x.status==="failed"))process.exitCode=1;
 }finally{await b.close();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;});
