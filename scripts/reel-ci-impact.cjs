// Conservative changed-path classifier. Never infer test coverage from branch names.
const {execFileSync}=require("node:child_process"),fs=require("node:fs");
const keys=["application","storage","pwa","audio","graphics"];
const full=()=>Object.fromEntries(keys.map(k=>[k,true]));
const pure=new Set(["design","photo","preview","templates","drafts","edit","timeline","smart-crop","diagnostics"]);
const shared=/^(?:package(?:-lock)?\.json|scripts\/(?:prepare-|fetch-verified-asset)|public\/vendor\/|third-party\/|\.github\/workflows\/|scripts\/reel-ci-impact\.cjs|tests\/reel-ci-impact\.test\.js)/;
const dependency=/\b(?:import|export|from|fetch|Worker|URL|indexedDB|caches|serviceWorker|XMLHttpRequest|WebSocket|sendBeacon|importScripts)\b|https?:|\.wasm|\.onnx|\.ttf/i;
function classify(changes,{manual=false}={}){
 if(manual)return full();
 const out=Object.fromEntries(keys.map(k=>[k,false])),set=(...ks)=>ks.forEach(k=>out[k]=true);
 for(const {path:p,status="M",patch=""} of changes){
  if(/^docs\//.test(p)||/^(README|AGENTS|CHANGELOG|LICENSE)(?:\.[^/]+)?$/.test(p))continue;
  if(shared.test(p)){set(...keys);continue;}
  if(p==="scripts/probe-reel-foundation-app.cjs"){set("application");continue;}
  if(p==="scripts/probe-reel-foundation-storage.cjs"){set("storage");continue;}
  if(p==="scripts/probe-reel-foundation-pwa.cjs"){set("pwa");continue;}
  if(p==="scripts/probe-reel-mvp-audio.cjs"){set("audio");continue;}
  if(p==="scripts/probe-graphics-regression.cjs"){set("graphics");continue;}
  if(/^scripts\/(?:probe-reel-mvp-benchmark|summarize-reel-mvp-benchmark|probe-reel-webkit-depth-diagnostic)\.cjs$/.test(p))continue; // explicitly dispatched long diagnostics
  if(/^tests\/reel-.*\.test\.js$/.test(p))continue; // always executed by QA
  if(p==="public/reels/app.css"){set("application");if(status!=="M")set("pwa");continue;}
  if(/^public\/reels\/(?:storage\/|engine\/project\.js)/.test(p)){set("application","storage","pwa","audio");continue;}
  if(/^public\/reels\/media\//.test(p)){set("application","pwa","audio");if(p.endsWith("/import.js")||p.endsWith("/zip.js"))set("storage");continue;}
  if(/^public\/reels\/(?:app\.js|index\.html)$/.test(p)){set("application","pwa","audio");continue;}
  if(/^public\/reels\/(?:mount|entry|offline)\.js$/.test(p)){set("application","pwa","audio","graphics");continue;}
  const engine=p.match(/^public\/reels\/engine\/([a-z-]+)\.js$/);
  if(engine&&pure.has(engine[1])){
   set("application");
   if(["design","templates","drafts","edit","timeline"].includes(engine[1]))set("audio");
   if(status!=="M"||dependency.test(patch))set("pwa");
   continue;
  }
  if(engine){set("application","pwa","audio");if(status!=="M")set("storage");continue;}
  if(/^public\/reel-poc\/(?:encoding|mixed|depth|crop|shared)\//.test(p)){set("application","pwa","audio");continue;}
  if(/^public\/data\//.test(p)){set("graphics","pwa");continue;}
  if(/^public\//.test(p)){set(...keys);continue;} // new paths / root integration / assets: fail closed
  set(...keys); // unknown repository dependency
 }
 return out;
}
module.exports={classify};
if(require.main===module){
 const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024});
 const base=process.env.CI_BASE_SHA,manual=process.env.GITHUB_EVENT_NAME!=="pull_request";
 let changes=[],decision;
 if(manual)decision=full();
 else {
  if(!/^[a-f0-9]{40}$/.test(base||""))throw Error("Missing PR base SHA");
  const parts=git("diff","--name-status","--no-renames","-z",base,"HEAD","--").split("\0").filter(Boolean);
  if(parts.length%2)throw Error("Unexpected diff record");
  for(let i=0;i<parts.length;i+=2){
   const status=parts[i],p=parts[i+1];let patch="";
   if(status==="M"&&/^public\/reels\/engine\/[a-z-]+\.js$/.test(p))patch=git("diff","--unified=0",base,"HEAD","--",p).split("\n").filter(l=>/^[+-]/.test(l)&&!/^(\+\+\+|---)/.test(l)).join("\n");
   changes.push({path:p,status,patch});
  }
  decision=classify(changes);
 }
 console.log("REEL_CI_IMPACT",JSON.stringify({base:base||null,head:git("rev-parse","HEAD").trim(),manual,paths:changes.map(c=>c.path),decision}));
 if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,Object.entries(decision).map(([k,v])=>k+"="+v).join("\n")+"\n");
}
