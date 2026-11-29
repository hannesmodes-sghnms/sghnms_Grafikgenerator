const root=process.env.PROBE_ROOT;
const {webkit}=require(root+"/playwright"),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),os=require("node:os"),assert=require("node:assert/strict"),{execFileSync}=require("node:child_process");
const ffmpeg=process.env.FFMPEG_PATH,ffprobe=process.env.FFPROBE_PATH;
assert.ok(ffmpeg&&ffprobe,"Explicit independent decoder paths required");
const dist=path.resolve("dist"),tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-av-sync-"));
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript"};
const server=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(dist,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));if(!f.startsWith(dist+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const s=fs.createReadStream(f);s.on("error",()=>{res.statusCode=404;res.end();});s.pipe(res);});
const run=(bin,args)=>execFileSync(bin,args,{timeout:120000,maxBuffer:32*1024*1024});
const ff=args=>run(ffmpeg,["-v","error","-nostdin",...args]);
function rms(pcm,start,end){let sum=0,n=0;for(let i=Math.round(start*48000);i<Math.round(end*48000);i++){const v=pcm.readInt16LE(i*2)/32768;sum+=v*v;n++;}return Math.sqrt(sum/n);}
function pixel(file,t){const raw=ff(["-ss",String(t),"-i",file,"-frames:v","1","-vf","crop=32:32:(iw-32)/2:(ih-32)/2,scale=1:1","-pix_fmt","rgb24","-f","rawvideo","-"]);assert.equal(raw.length,3);return [...raw].reduce((a,b)=>a+b,0)/3;}
async function main(){
 console.log("FFMPEG_VERSION",run(ffmpeg,["-version"]).toString().split("\n")[0]);
 console.log("FFPROBE_VERSION",run(ffprobe,["-version"]).toString().split("\n")[0]);
 const input=path.join(tmp,"synthetic-source.mp4");
 ff(["-f","lavfi","-i","color=c=black:s=640x360:r=25:d=12","-f","lavfi","-i","aevalsrc=if(between(t\\,5\\,6)\\,0.5*sin(2*PI*440*t)\\,0):s=48000:d=12","-vf","drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='gte(t,5)'","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-b:a","128k","-movflags","+faststart","-t","12",input]);
 assert.ok(pixel(input,4.9)<35);assert.ok(pixel(input,5.1)>220);
 const sourcePcm=ff(["-i",input,"-map","0:a:0","-ac","1","-ar","48000","-f","s16le","-"]);
 assert.ok(rms(sourcePcm,4.6,4.8)<.01&&rms(sourcePcm,5.2,5.8)>.15&&rms(sourcePcm,6.2,6.4)<.01);
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const origin="http://127.0.0.1:"+server.address().port,b=await webkit.launch({headless:true}),outcomes=[];
 try{
  const c=await b.newContext({acceptDownloads:true}),p=await c.newPage(),errors=[],external=[];
  p.on("pageerror",e=>errors.push(e.message));c.on("request",r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(origin+"/"))external.push(new URL(r.url()).origin);});
  console.log("PLATFORM",JSON.stringify({browser:b.version(),os:os.platform(),release:os.release(),arch:os.arch(),headless:true}));
  await p.goto(origin+"/reel-poc/mixed/?reel=true");await p.locator("#lab").waitFor();
  const png=await p.evaluate(()=>{const c=document.createElement("canvas");c.width=640;c.height=480;const x=c.getContext("2d");x.fillStyle="#dd2020";x.fillRect(0,0,640,480);return c.toDataURL("image/png").split(",")[1];});
  for(const id of ["photo-a","photo-b"])await p.locator("#"+id).setInputFiles({name:"synthetic.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
  await p.locator("#clip").setInputFiles(input);await p.locator("#inspect").click();await p.waitForFunction(()=>!document.getElementById("inspect").disabled,{},{timeout:90000});
  const read=async()=>JSON.parse(await p.locator("#result").textContent());
  assert.equal((await read()).status,"ready-to-export");assert.equal(await p.locator("#original-audio").isChecked(),false);
  for(const [id,value] of [["clip-length","270"],["clip-start","60"]])await p.locator("#"+id).evaluate((el,v)=>{el.value=v;el.dispatchEvent(new Event("input",{bubbles:true}));},value);
  assert.equal(await p.locator("#clip-length").inputValue(),"270");assert.equal(await p.locator("#clip-start").inputValue(),"60");
  await p.locator("#original-audio").check();await p.locator("#audio-fade").selectOption("0");
  for(const kind of ["hevc","avc"]){
   try{
   await p.locator("#"+kind).click();await p.waitForFunction(()=>!document.getElementById("avc").disabled,{},{timeout:180000});
   const r=(await read()).runs.at(-1);console.log("EXPORT",JSON.stringify(r));
   if(r.status==="failed"&&(r.supported===false||r.audioSupported===false)){assert.equal(await p.locator("#download").isVisible(),false);outcomes.push({kind,status:"unsupported",video:r.supported,audio:r.audioSupported});continue;}
   assert.ok(["deterministic-output","validation-warning"].includes(r.status),r.error||r.status);
   assert.equal(r.track.packetCount,450);assert.equal(r.decodedRequests,270);
   const download=p.waitForEvent("download");await p.locator("#download").click();const output=path.join(tmp,kind+".mp4");await(await download).saveAs(output);
   const data=JSON.parse(run(ffprobe,["-v","error","-count_frames","-show_streams","-of","json",output]).toString());
   const v=data.streams.find(s=>s.codec_type==="video"),a=data.streams.find(s=>s.codec_type==="audio");assert.equal(data.streams.length,2);
   const packetData=JSON.parse(run(ffprobe,["-v","error","-select_streams","a:0","-show_packets","-of","json",output]).toString()).packets;
   console.log("AUDIO_TIMESTAMPS",JSON.stringify({kind,stream:a,first:packetData.slice(0,5),last:packetData.slice(-5),packetCount:packetData.length,videoStart:v.start_time,videoDuration:v.duration}));
   assert.equal(v.codec_name,kind==="hevc"?"hevc":"h264");assert.equal(v.width,1080);assert.equal(v.height,1920);assert.equal(v.nb_read_frames,"450");assert.ok(Math.abs(Number(v.duration)-15)<.002);assert.equal(a.codec_name,"aac");
   // Separate decoding prevents the null output muxer's inter-stream buffering
   // from suppressing evidence about the actual source streams.
   ff(["-xerror","-i",output,"-map","0:v:0","-an","-f","null","-"]);
   const pcm=ff(["-xerror","-i",output,"-map","0:a:0","-vn","-ac","1","-ar","48000","-f","s16le","-"]);
   console.log("INDEPENDENT_STREAM_DECODE",JSON.stringify({kind,videoFrames:v.nb_read_frames,audioSamples:pcm.length/2}));
   // Keep the container's presentation origin; inspect both default decode and
   // timestamp-aligned PCM, including any leading AAC encoder delay.
   const aligned=ff(["-xerror","-copyts","-i",output,"-map","0:a:0","-vn","-af","aresample=48000:async=1:first_pts=0","-ac","1","-ar","48000","-f","s16le","-"]);
   function event(buf){const windows=[];for(let i=550;i<750;i++){if(rms(buf,i/100,(i+1)/100)>.05)windows.push(i);}return {onset:windows.length?windows[0]/100:null,end:windows.length?(windows.at(-1)+1)/100:null,samples:buf.length/2};}
   const events={defaultDecode:event(pcm),timestampAligned:event(aligned)};
   const pixels=[];for(const t of [5.9,5.95,6,6.05,6.1])pixels.push({t,luma:pixel(output,t)});
   console.log("DECODED_TIMING",JSON.stringify({kind,events,pixels}));
   // Independently decode all 450 video frames into mean center-pixel values,
   // rather than relying solely on seek positions. No frame interpolation.
   const rgb=ff(["-xerror","-i",output,"-map","0:v:0","-an","-vf","crop=32:32:(iw-32)/2:(ih-32)/2,scale=1:1","-fps_mode","passthrough","-pix_fmt","rgb24","-f","rawvideo","-"]);
   assert.equal(rgb.length,450*3);
   const luma=i=>(rgb[i*3]+rgb[i*3+1]+rgb[i*3+2])/3;
   const transition=Array.from({length:270},(_,i)=>i+90).find(i=>luma(i)>220);
   assert.ok(Number.isInteger(transition),"No white video event in clip");
   const eventTime=transition/30;
   console.log("FRAME_EVENT",JSON.stringify({kind,frame:transition,eventTime,expected:6,rawAudio:events.defaultDecode,timestampAligned:events.timestampAligned}));
   // Also test combined decode, with adequate output muxer queue. Collect
   // evidence first even if the combined null output path still fails.
   let combinedError=null;try{ff(["-xerror","-i",output,"-map","0:v:0","-map","0:a:0","-max_muxing_queue_size","4096","-f","null","-"]);}catch(e){combinedError=String(e.stderr||e.message);}
   console.log("COMBINED_DECODE",JSON.stringify({kind,passed:!combinedError,error:combinedError}));
   assert.equal(combinedError,null,"Combined independent decode failed");
   const levels={intro:rms(pcm,.5,2.5),before:rms(pcm,5.7,5.9),tone:rms(pcm,6.2,6.8),after:rms(pcm,7.2,7.4),outro:rms(pcm,12.5,14.5)};
   for(const k of ["intro","before","after","outro"])assert.ok(levels[k]<.02,k+" not silent");assert.ok(levels.tone>.12,"Expected source tone absent");
   const before=pixel(output,5.9),after=pixel(output,6.1);assert.ok(before<35&&after>220,"Video event not at expected time");
   const result={kind,status:"diagnostic",frames:450,duration:15,fullDecode:true,audio:"aac",expectedEventSeconds:6,videoBefore:before,videoAfter:after,rms:levels,events,presentationValidation:r.audioValidated};
   console.log("SYNC",JSON.stringify(result));
   assert.ok(Math.abs(Number(a.duration)-15)<.06,"AAC stream duration outside original tolerance");
   assert.ok(Math.abs(eventTime-6)<=1/30+.001,"Video transition more than one frame from target");
   for(const [mode,e] of Object.entries(events)){
    assert.ok(e.onset!==null&&e.end!==null,mode+" missing tone");
    assert.ok(Math.abs(e.onset-eventTime)<=.04,mode+" audio onset more than 40ms from video transition");
    assert.ok(Math.abs(e.end-7)<=.04,mode+" tone end outside tolerance");
   }
   assert.ok(Math.abs(Number(a.start_time))<=.002,"AAC presentation start not zero");
   const rawStart=Number(packetData[0].pts_time),skip=packetData[0].side_data_list?.find(x=>x.side_data_type==="Skip Samples")?.skip_samples??0;
   if(rawStart<-.002){
    assert.ok(r.audioTrack.edit,"Negative AAC packet timestamp without MP4 edit");
    assert.ok(Math.abs(rawStart+skip/Number(a.sample_rate))<=.002,"Demuxer priming skip mismatch");
    assert.ok(Math.abs(r.audioTrack.edit.mediaTime/r.audioTrack.edit.mediaScale-skip/Number(a.sample_rate))<=.002,"MP4 edit and independent skip mismatch");
   }
   assert.equal(r.audioValidated,true,"AAC presentation validation failed");
   assert.equal(r.status,"deterministic-output");outcomes.push({...result,status:"passed"});
   }catch(e){outcomes.push({kind,status:"failed",error:String(e.message||e)});console.error("CASE_FAILED",kind,e);}
  }
  assert.equal(errors.length,0);assert.equal(external.length,0);console.log("SUMMARY",JSON.stringify(outcomes));
  assert.ok(outcomes.some(x=>x.status==="passed"),"No supported video+AAC export passed; gate remains open");assert.ok(!outcomes.some(x=>x.status==="failed"),"At least one supported codec failed; see diagnostic output");await c.close();
 }finally{await b.close();server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;server.close();server.closeAllConnections?.();fs.rmSync(tmp,{recursive:true,force:true});});
