const {chromium}=require(process.env.PLAYWRIGHT_PATH);
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{execFileSync}=require("node:child_process");
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"reel-audio-"));
const exec=(cmd,args)=>execFileSync(cmd,args,{encoding:"utf8",stdio:["ignore","pipe","pipe"],maxBuffer:32*1024*1024});
const ff=(args)=>exec("ffmpeg",["-hide_banner","-loglevel","error","-y",...args]);
const url="https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/reel-poc/mixed/?reel=true";
async function main(){
  const photoA=path.join(tmp,"a.png"),photoB=path.join(tmp,"b.png"),clip=path.join(tmp,"clip.mp4");
  ff(["-f","lavfi","-i","color=c=navy:s=540x960","-frames:v","1","-threads","1",photoA]);
  ff(["-f","lavfi","-i","color=c=red:s=540x960","-frames:v","1","-threads","1",photoB]);
  ff(["-f","lavfi","-i","testsrc2=size=640x480:rate=30:duration=4","-f","lavfi","-i","sine=frequency=880:sample_rate=48000:duration=4","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac","-ac","2","-shortest",clip]);
  const browser=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
  try{
    const page=await browser.newPage({acceptDownloads:true});
    page.on("pageerror",e=>console.log("PAGE_ERROR",e.message));
    page.on("console",m=>{if(m.type()==="error")console.log("BROWSER_ERROR",m.text());});
    const response=await page.goto(url,{waitUntil:"domcontentloaded",timeout:30000});
    console.log("LIVE",JSON.stringify({url:page.url(),status:response?.status(),browser:browser.version()}));
    await page.locator("#lab").waitFor({state:"visible",timeout:15000});
    const caps=await page.evaluate(async()=>{
      const check=async(kind,cfg)=>{try{return (await globalThis[kind].isConfigSupported(cfg)).supported;}catch(e){return String(e.message);}};
      return {secure:isSecureContext,ua:navigator.userAgent,aac:await check("AudioEncoder",{codec:"mp4a.40.2",sampleRate:48000,numberOfChannels:2,bitrate:128000}),avc:await check("VideoEncoder",{codec:"avc1.640028",width:1080,height:1920,framerate:30,bitrate:8000000}),hevc:await check("VideoEncoder",{codec:"hvc1.1.6.L120.B0",width:1080,height:1920,framerate:30,bitrate:5000000})};
    });
    console.log("CAPABILITIES",JSON.stringify(caps));
    await page.locator("#photo-a").setInputFiles(photoA);
    await page.locator("#clip").setInputFiles(clip);
    await page.locator("#photo-b").setInputFiles(photoB);
    await page.locator("#inspect").click();
    await page.waitForFunction(()=>!document.getElementById("inspect").disabled,{},{timeout:30000});
    const report=async()=>JSON.parse(await page.locator("#result").textContent());
    console.log("INSPECTION",JSON.stringify(await report()));
    if((await report()).status!=="ready-to-export")throw Error("Media inspection failed");
    await page.locator("#clip-length").fill("60");
    await page.locator("#clip-start").fill("30");
    console.log("DEFAULT_AUDIO",await page.locator("#original-audio").isChecked());
    await page.locator("#original-audio").check();
    await page.locator("#audio-volume").fill("75");
    await page.locator("#audio-fade").selectOption("0.3");
    let success=false;
    for(const kind of ["hevc","avc"]){
      await page.locator("#"+kind).click();
      await page.waitForFunction(()=>{try{const r=JSON.parse(document.getElementById("result").textContent).runs.at(-1);return r&&r.status!=="running"&&!document.getElementById("inspect").disabled;}catch{return false;}},{},{timeout:120000});
      const r=(await report()).runs.at(-1);
      console.log("RUN",JSON.stringify(r));
      if(r.status!=="deterministic-output")continue;
      const download=page.waitForEvent("download");
      await page.locator("#download").click();
      const f=path.join(tmp,kind+".mp4");await (await download).saveAs(f);
      const probe=JSON.parse(exec("ffprobe",["-v","error","-count_frames","-show_streams","-show_format","-of","json",f]));
      console.log("FFPROBE",JSON.stringify(probe.streams.map(s=>({codec:s.codec_name,type:s.codec_type,width:s.width,height:s.height,sampleRate:s.sample_rate,channels:s.channels,frames:s.nb_read_frames,duration:s.duration,start:s.start_time}))));
      ff(["-i",f,"-map","0:v","-map","0:a","-f","null","-"]);
      const pcm=execFileSync("ffmpeg",["-v","error","-i",f,"-map","0:a:0","-ac","1","-ar","48000","-f","f32le","-"],{maxBuffer:32*1024*1024});
      const rms=(a,b)=>{let sum=0,n=0;for(let i=Math.round(a*48000);i<Math.min(Math.round(b*48000),pcm.length/4);i++){const x=pcm.readFloatLE(i*4);sum+=x*x;n++;}return Math.sqrt(sum/Math.max(1,n));};
      const levels={before:rms(.5,2.5),earlyFade:rms(3.02,3.08),middle:rms(3.5,4.5),lateFade:rms(4.92,4.98),after:rms(5.5,7.5)};
      console.log("AUDIO_RMS",JSON.stringify(levels));
      const v=probe.streams.find(s=>s.codec_type==="video"),a=probe.streams.find(s=>s.codec_type==="audio");
      success=v?.nb_read_frames==="240"&&a?.codec_name==="aac"&&Math.abs(Number(a.duration)-8)<.06&&levels.middle>.005&&levels.before<.001&&levels.after<.001&&levels.earlyFade<levels.middle*.5&&levels.lateFade<levels.middle*.5;
      console.log("INDEPENDENT_VALIDATION",success);
      if(success)break;
    }
    console.log("FINAL_RESULT",success?"passed":"blocked-or-failed");
    if(!success)process.exitCode=1;
  }finally{await browser.close();}
}
main().catch(e=>{console.error("PROBE_FAILED",e);process.exitCode=1;}).finally(()=>fs.rmSync(tmp,{recursive:true,force:true}));
