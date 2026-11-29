const {chromium}=require(process.env.PLAYWRIGHT_PATH),fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),hits=[];
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript",".wasm":"application/wasm",".ttf":"font/ttf",".json":"application/json"};
const s=http.createServer((req,res)=>{const u=new URL(req.url,"http://127.0.0.1"),f=path.resolve(root,"."+u.pathname+(u.pathname.endsWith("/")?"index.html":""));hits.push(u.pathname);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();res.setHeader("Content-Type",mime[path.extname(f)]||"application/octet-stream");const x=fs.createReadStream(f);x.on("error",()=>{res.statusCode=404;res.end();});x.pipe(res);});
async function main(){
 await new Promise(r=>s.listen(0,"127.0.0.1",r));const b=await chromium.launch({channel:"chrome",headless:true,args:["--no-sandbox"]});
 try{
 const p=await b.newPage({acceptDownloads:true}),errors=[];p.on("pageerror",e=>errors.push(e.message));const base="http://127.0.0.1:"+s.address().port+"/";
 await p.goto(base+"reel-poc/instagram/");assert.equal(await p.locator("#lab").isVisible(),false);assert.equal(hits.filter(x=>x.endsWith("/edo.ttf")).length,0);
 await p.goto(base+"reel-poc/instagram/?reel=true");await p.locator("#lab").waitFor();
 const r=await p.evaluate(async()=>{
  const {drawEdo}=await import("/reel-poc/shared/edo.js"),faces=[...document.fonts].filter(f=>f.family==="SGHNMS Edo");
  const c=document.createElement("canvas");c.width=1080;c.height=1920;const x=c.getContext("2d");x.fillStyle="#20385b";x.fillRect(0,0,1080,1920);drawEdo(x,"SG HANDBALL",540,690,100,900);const d=x.getImageData(0,560,1080,260).data;let white=0,black=0;for(let i=0;i<d.length;i+=4){if(d[i]>250&&d[i+1]>250&&d[i+2]>250)white++;if(d[i]<5&&d[i+1]<5&&d[i+2]<5)black++;}
  x.font='100px "SGHNMS Edo"';const edo=x.measureText("SG HANDBALL").width;x.font="100px Arial";const arial=x.measureText("SG HANDBALL").width;return {faces:faces.map(f=>f.status),white,black,edo,arial};
 });console.log("EDO",JSON.stringify(r));assert.deepEqual(r.faces,["loaded"]);assert.ok(r.white>1000&&r.black>1000&&Math.abs(r.edo-r.arial)>1);
 const q=p.waitForEvent("download");await p.locator("#cover").click();const dl=await q;const data=fs.readFileSync(await dl.path());assert.equal(data.readUInt32BE(16),1080);assert.equal(data.readUInt32BE(20),1920);console.log("COVER",data.length);
 const pack=JSON.parse(fs.readFileSync(path.join(root,"reel-poc/offline/pack.json")));const font=pack.assets.find(x=>x.path==="../shared/edo.ttf");assert.ok(font);assert.equal(font.sha256,createHash("sha256").update(fs.readFileSync(path.join(root,"reel-poc/shared/edo.ttf"))).digest("hex"));console.log("OFFLINE_FONT",JSON.stringify(font));assert.equal(errors.length,0);console.log("FINAL_RESULT passed");
 }finally{await b.close();s.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;s.close();});
