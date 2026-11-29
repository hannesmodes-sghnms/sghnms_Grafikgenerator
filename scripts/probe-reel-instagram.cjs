const root=process.env.PROBE_ROOT;
const {chromium}=require(root+"/playwright"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const ffmpeg=require(root+"/@ffmpeg-installer/ffmpeg").path,ffprobe=require(root+"/@ffprobe-installer/ffprobe").path;
fs.chmodSync(ffmpeg,0o755);fs.chmodSync(ffprobe,0o755);
const dist=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-reference-"));
const mime={".html":"text/html",".js":"text/javascript",".mjs":"text/javascript",".css":"text/css"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(dist,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(dist+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);});
async function main(){
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const p=await b.newPage({acceptDownloads:true}),errors=[];p.on("pageerror",e=>errors.push(e.message));
  const origin="http://127.0.0.1:"+server.address().port,u=origin+"/reel-poc/instagram/";
  await p.goto(u);assert.equal(await p.locator("#lab").isVisible(),false);await p.goto(u+"?reel=true");await p.locator("#lab").waitFor();
  console.log("BROWSER",b.version());
  const read=async()=>JSON.parse(await p.locator("#diagnostics").textContent());
  const preview=()=>p.locator("#preview").evaluate(c=>c.toDataURL());
  const initial=await preview();
  for(const z of ["story","feed","profile","square","","reel"]){await p.locator("#zone").selectOption(z);assert.equal(await preview(),initial);}
  async function cover(name){const d=p.waitForEvent("download");await p.locator("#cover").click();const f=path.join(tmp,name);await (await d).saveAs(f);return fs.readFileSync(f);}
  const c1=await cover("cover1.png");await p.locator("#zone").selectOption("");const c2=await cover("cover2.png");assert.deepEqual(c1,c2);
  assert.equal(c1.readUInt32BE(16),1080);assert.equal(c1.readUInt32BE(20),1920);console.log("COVER",JSON.stringify({width:1080,height:1920,bytes:c1.length,overlayIndependent:true}));
  // Probe HEVC without any silent fallback; explicit AVC selection for all reference lengths.
  await p.locator("#hevc").click();await p.waitForFunction(()=>!document.getElementById("hevc").disabled,{},{timeout:120000});
  console.log("HEVC_PROBE",JSON.stringify((await read()).runs.at(-1)));
  for(const seconds of [15,30,60,90]){
   await p.locator("#duration").selectOption(String(seconds));await p.locator("#avc").click();
   await p.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:180000});
   const r=(await read()).runs.at(-1);console.log("REFERENCE",JSON.stringify(r));assert.equal(r.status,"deterministic-output");assert.equal(r.track.packetCount,seconds*30);
   const d=p.waitForEvent("download");await p.locator("#download").click();const f=path.join(tmp,seconds+".mp4");await (await d).saveAs(f);
   const data=JSON.parse(execFileSync(ffprobe,["-v","error","-count_frames","-show_streams","-show_format","-of","json",f],{encoding:"utf8",timeout:120000,maxBuffer:1048576}));
   const v=data.streams.find(s=>s.codec_type==="video");assert.equal(v.codec_name,"h264");assert.equal(v.width,1080);assert.equal(v.height,1920);assert.equal(v.nb_read_frames,String(seconds*30));assert.equal(v.r_frame_rate,"30/1");assert.ok(Math.abs(Number(v.duration)-seconds)<.002);assert.equal(data.streams.length,1);
   execFileSync(ffmpeg,["-v","error","-xerror","-i",f,"-map","0:v:0","-f","null","-"],{timeout:120000,maxBuffer:1048576});
   console.log("INDEPENDENT",JSON.stringify({seconds,frames:v.nb_read_frames,pixelFormat:v.pix_fmt,fieldOrder:v.field_order,averageFrameRate:v.avg_frame_rate,codec:v.codec_name,fullDecode:true}));
   fs.unlinkSync(f);
  }
  console.log("JS_ERRORS",JSON.stringify(errors));assert.equal(errors.length,0);console.log("FINAL_RESULT passed");
 }finally{await b.close();server.close();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;server.close();});
