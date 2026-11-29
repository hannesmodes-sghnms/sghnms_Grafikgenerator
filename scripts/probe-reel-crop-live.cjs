const {chromium}=require(process.env.PLAYWRIGHT_PATH);
const assert=require("node:assert/strict");
const url="https://hannesmodes-sghnms.github.io/sghnms_Grafikgenerator/reel-poc/crop/";
async function main(){
 const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox","--disable-dev-shm-usage"]});
 try{
  const page=await b.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  let r=await page.goto(url);assert.equal(r.status(),200);assert.equal(await page.locator("#lab").isVisible(),false);
  r=await page.goto(url+"?reel=true");assert.equal(r.status(),200);await page.locator("#lab").waitFor();
  console.log("BROWSER",b.version());
  const cases=[
   {name:"portrait-right",w:1200,h:800,subjects:[{x:.79,y:.48}],expect:"right"},
   {name:"portrait-left",w:1200,h:800,subjects:[{x:.18,y:.48}],expect:"left"},
   {name:"action-clutter",w:1600,h:900,subjects:[{x:.80,y:.55}],clutter:true,expect:"right"},
   {name:"team-wide",w:1600,h:900,subjects:[.10,.28,.46,.64,.82,.92].map(x=>({x,y:.52})),expect:"group"},
   {name:"tall-top",w:600,h:1600,subjects:[{x:.5,y:.18}],expect:"top"},
   {name:"uniform",w:1600,h:900,subjects:[],expect:"center"}];
  for(const c of cases){
   const image=await page.evaluate(c=>{
    const canvas=document.createElement("canvas");canvas.width=c.w;canvas.height=c.h;const x=canvas.getContext("2d");
    x.fillStyle="#a4a4a4";x.fillRect(0,0,c.w,c.h);
    if(c.clutter){for(let j=0;j<20;j++){x.fillStyle=j%2?"#111":"#eee";x.fillRect(j*c.w*.023,0,c.w*.023,c.h);}}
    for(const s of c.subjects){let px=s.x*c.w,py=s.y*c.h,sz=Math.min(c.w,c.h)*.09;x.fillStyle="#20385b";x.fillRect(px-sz,py-sz*.2,sz*2,sz*2.7);x.fillStyle="#efb58a";x.beginPath();x.arc(px,py-sz,sz*.65,0,Math.PI*2);x.fill();x.fillStyle="#cf3d48";x.fillRect(px-sz*.65,py+sz*.4,sz*1.3,sz*.5);}
    return canvas.toDataURL("image/png").split(",")[1];
   },c);
   await page.locator("#photo").setInputFiles({name:c.name+".png",mimeType:"image/png",buffer:Buffer.from(image,"base64")});
   await page.locator("#analyze").click();await page.locator("#results").waitFor({timeout:15000});
   const read=async()=>JSON.parse(await page.locator("#diagnostics").textContent());
   const d=await read(),p=d.analysis;
   const start=p.position*(1-p.fraction),end=start+p.fraction;
   const coverage=c.subjects.filter(s=>{const a=p.axis==="x"?s.x:s.y;return a>=start&&a<=end;}).length;
   console.log("CASE",JSON.stringify({name:c.name,expect:c.expect,analysis:p,defaultMode:d.selection.mode,subjectCentersCovered:coverage,subjectCount:c.subjects.length,interval:[start,end]}));
   for(const mode of ["manual","contain","blur","pan","smart"]){
    await page.locator("#mode").selectOption(mode);
    if(mode==="manual"){await page.locator("#position").fill("1000");assert.equal((await read()).selection.position,1);}
    if(mode==="pan"){await page.locator("#phase").fill("1000");assert.equal((await read()).selection.position,p.panEnd);await page.locator("#play").click();await page.waitForFunction(()=>document.getElementById("play").textContent.includes("abspielen"),{},{timeout:6000});}
    const pix=await page.locator("#preview").evaluate(c=>{const x=c.getContext("2d");return [c.width,c.height,...x.getImageData(135,240,1,1).data];});assert.deepEqual(pix.slice(0,2),[270,480]);assert.equal(pix[5],255);
   }
   await page.locator("#rating").selectOption("good");assert.equal((await read()).selection.rating,"good");
   const dl=page.waitForEvent("download");await page.locator("#report").click();const file=await dl;assert.equal(file.suggestedFilename(),"sghnms-smart-crop-report.json");
   await page.locator("#clear").click();assert.equal(await page.locator("#results").isVisible(),false);
  }
  await page.setViewportSize({width:390,height:844});
  const mobile=await page.evaluate(()=>({viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth}));
  console.log("MOBILE",JSON.stringify(mobile));console.log("JS_ERRORS",JSON.stringify(errors));assert.equal(errors.length,0);
  console.log("FINAL_RESULT UI passed; semantic cases reported separately");
 }finally{await b.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
