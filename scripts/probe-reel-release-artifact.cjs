// Static Phase 6 release artifact verification, not legal clearance or a deployment.
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const root=path.resolve("dist"),sha=b=>createHash("sha256").update(b).digest("hex");
const read=rel=>fs.readFileSync(path.resolve(root,rel)),json=rel=>JSON.parse(read(rel));
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
 const p=path.join(dir,e.name);assert.ok(!e.isSymbolicLink(),"Unexpected symlink in Pages artifact: "+p);
 return e.isDirectory()?files(p):e.isFile()?[{rel:path.relative(root,p).split(path.sep).join("/"),bytes:fs.statSync(p).size}]:[];
});}
const inventory=files(root),size=inventory.reduce((n,f)=>n+f.bytes,0),largest=inventory.reduce((a,b)=>a.bytes>=b.bytes?a:b);
assert.ok(size<1e9,"Pages artifact exceeds conservative 1 GB site size limit");
const manifest=json("manifest.json");for(const key of ["id","start_url","scope"])assert.equal(manifest[key],"./");
assert.ok(!fs.existsSync(path.join(root,"reels","manifest.json"))&&!fs.existsSync(path.join(root,"reels","sw.js")),"Unexpected second application PWA");
const requiredNotices=[
 "vendor/mediabunny/1.66.5/LICENSE","vendor/mediabunny/1.66.5/NOTICE.md",
 "vendor/reel-depth/v1/licenses/onnxruntime-LICENSE","vendor/reel-depth/v1/licenses/onnxruntime-ThirdPartyNotices.txt","vendor/reel-depth/v1/licenses/model-LICENSE","vendor/reel-depth/v1/models/depth-anything-v2-small/README.md","vendor/reel-depth/v1/NOTICE.md",
 "vendor/reel-person/v1/LICENSE","vendor/reel-person/v1/NOTICE.md",
 "vendor/sg-fonts/v2/1001fonts-edo-sz-eula.txt","assets/fonts/OFL.txt","assets/fonts/About.txt","vendor/html2canvas/LICENSE"
];
for(const f of requiredNotices)assert.ok(read(f).length>0,"Missing notice: "+f);
const noticeSources={
 "vendor/mediabunny/1.66.5/LICENSE":"third-party/mediabunny/LICENSE",
 "vendor/mediabunny/1.66.5/NOTICE.md":"third-party/mediabunny/NOTICE.md",
 "vendor/reel-depth/v1/licenses/onnxruntime-LICENSE":"third-party/onnxruntime/1.22.0/LICENSE",
 "vendor/reel-depth/v1/licenses/onnxruntime-ThirdPartyNotices.txt":"third-party/onnxruntime/1.22.0/ThirdPartyNotices.txt",
 "vendor/reel-person/v1/LICENSE":"third-party/yolox/LICENSE",
 "vendor/reel-person/v1/NOTICE.md":"third-party/yolox/NOTICE.md",
 "vendor/sg-fonts/v2/1001fonts-edo-sz-eula.txt":"third-party/edo-sz/1001fonts-edo-sz-eula.txt",
 "assets/fonts/OFL.txt":"public/assets/fonts/OFL.txt",
 "assets/fonts/About.txt":"public/assets/fonts/About.txt",
 "vendor/html2canvas/LICENSE":"node_modules/html2canvas/LICENSE"
};
for(const [target,source] of Object.entries(noticeSources))assert.equal(sha(read(target)),sha(fs.readFileSync(source)),"Distribution source mismatch: "+target);
assert.equal(sha(read("vendor/sg-fonts/v2/edosz.ttf")),"bc67cf1c852c6d4ffbb7bc8fb4cd702d293ee49bda3de12c94e3635d80a4d55b","Shared Edo SZ differs from the approved original");
assert.ok(!fs.existsSync(path.join(root,"vendor/reel-fonts/v1/edo.ttf")),"Superseded patched Edo must not be deployed");
assert.doesNotMatch(fs.readFileSync("scripts/prepare-static.js","utf8"),/patchEdoUmlauts/,"Synthetic umlaut patch must not run");
assert.match(read("vendor/mediabunny/1.66.5/NOTICE.md").toString("utf8"),/github\.com\/Vanilagy\/mediabunny\/tree\/v1\.66\.5/);
const pinned={
 "vendor/sg-fonts/v2/edosz.ttf":"bc67cf1c852c6d4ffbb7bc8fb4cd702d293ee49bda3de12c94e3635d80a4d55b",
 "vendor/mediabunny/1.66.5/mediabunny.min.mjs":"42d6f069c9a96836f97be3a93a5c4fdceb3695217e04a07bf345ae597c0dc9c4",
 "vendor/reel-person/v1/yolox_nano.onnx":"c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d",
 "vendor/reel-depth/v1/models/depth-anything-v2-small/onnx/model_quantized.onnx":"fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d"
};
for(const [f,digest] of Object.entries(pinned))assert.equal(sha(read(f)),digest,"Pinned dependency mismatch: "+f);
const ort=json("vendor/reel-depth/v1/manifest.json");assert.equal(ort.revision,"4472b7362082ad9968fee890ca0f1e5aca36b93d");assert.equal(ort.ort,"1.22.0");assert.equal(ort.runtime,"direct-ort-v3");
for(const [f,digest] of Object.entries(ort.sha256))assert.equal(sha(read("vendor/reel-depth/v1/"+f)),digest,"Runtime manifest mismatch: "+f);
const weights=inventory.filter(x=>x.rel.endsWith(".onnx")).map(x=>x.rel).sort();
assert.deepEqual(weights,Object.keys(pinned).filter(x=>x.endsWith(".onnx")).sort(),"Unexpected model weights");
const wasm=inventory.filter(x=>x.rel.endsWith(".wasm")).map(x=>x.rel).sort();
assert.deepEqual(wasm,["vendor/reel-depth/v1/runtime/ort-wasm-simd-threaded.jsep.wasm","vendor/reel-depth/v1/runtime/ort-wasm-simd-threaded.wasm"],"Unexpected WASM binary");
assert.ok(!inventory.some(x=>/(?:^|\/)(?:reel-heic|libheif|libde265)(?:\/|[._-]|$)/i.test(x.rel))&&!fs.existsSync(path.join(root,"vendor/reel-heic")),"Unapproved HEIC decoder in Pages artifact");
function checkPack(base,worker,meta,variable,notices){
 const pack=json(base+"/pack.json");assert.match(pack.version,/^[a-f0-9]{20}$/);assert.ok(pack.assets.length>0);
 const index=read(base+"/index.html").toString("utf8");assert.ok(index.includes('name="'+meta+'" content="'+pack.version+'"'),"Pack meta mismatch");
 assert.ok(read(worker).toString("utf8").includes("const "+variable+" = "+JSON.stringify(pack)+";"),"Worker pack mismatch");
 const seen=new Set();let bytes=0;
 for(const a of pack.assets){
  assert.ok(typeof a.path==="string"&&!a.path.includes("?")&&!a.path.includes("#")&&!path.isAbsolute(a.path));
  const abs=path.resolve(root,base,a.path);assert.ok(abs.startsWith(root+path.sep));const rel=path.relative(root,abs).split(path.sep).join("/");
  assert.ok(!seen.has(rel),"Duplicate pack asset: "+rel);seen.add(rel);const file=read(rel);assert.equal(file.length,a.bytes);assert.equal(sha(file),a.sha256);bytes+=a.bytes;
 }
 for(const f of notices)assert.ok(seen.has(f),"Missing offline notice: "+f);
 return {version:pack.version,assets:seen.size,bytes,paths:seen};
}
const appNotices=requiredNotices.filter(x=>x!=="vendor/html2canvas/LICENSE");
const pocNotices=appNotices.filter(x=>!x.startsWith("assets/fonts/"));
const app=checkPack("reels","sw.js","reel-app-pack","REEL_PACK",appNotices),poc=checkPack("reel-poc/offline","reel-poc/offline/sw.js","reel-pack","PACK",pocNotices);
assert.ok(![...app.paths].some(x=>/jsep|webgpu/.test(x)),"Experimental GPU runtime in CPU-only application pack");
assert.ok(![...app.paths].some(x=>x.startsWith("data/")||x.includes("match-analytics/")),"Raw data cached in application pack");
const stats=({version,assets,bytes})=>({version,assets,bytes});
console.log("REEL_RELEASE_ARTIFACT_RESULT",JSON.stringify({commit:process.env.GITHUB_SHA||null,files:inventory.length,distBytes:size,largest,app:stats(app),poc:stats(poc),noticeCount:requiredNotices.length,pinnedDependenciesVerified:Object.keys(pinned).length,onlyApprovedModelAndWasmFiles:true,nativeHEICOnly:true,rootPWA:true,packHashesVerified:true,applicationWasmOnly:true,legalClearance:false}));
