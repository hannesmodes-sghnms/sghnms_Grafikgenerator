import {loadEdo,drawEdo} from "../shared/edo.js";
import {flagEnabled,FPS} from "../encoding/core.js";
import {encodeDeterministic} from "../encoding/deterministic.js";
import {reducedDimensions,fitRect} from "../encoding/photo-core.js";
import {createMotionRenderer} from "../depth/motion-renderer.js";
import {SIZE,letterbox} from "../crop/person-core.js";
import {readMatches} from "../data/data-core.js";
import {drawData} from "../data/data-render.js";
import {SCHEMA,MAX_PHOTO_BYTES,projectRecord,projectBytes,sceneCount} from "./offline-core.js";
import {saveProject,getProject,listProjects,deleteProject} from "./store.js";
import {makeBackup,readBackup,MAX_BACKUP_BYTES} from "./backup.js";
if(flagEnabled(location.search))loadEdo().then(init).catch(e=>{document.getElementById("locked").textContent="Edo nicht verfügbar: "+e.message;});
function init(){
 const $=id=>document.getElementById(id),canvas=$("canvas"),ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true}); // Stable CPU-backed compositing for repeated PNG readback in this small PoC.
 $("locked").hidden=true;$("lab").hidden=false;
 const version=document.querySelector('meta[name="reel-pack"]').content;
 let p=null,image=null,depth=null,motion=null,motionCanvas=null,busy=false,cancelled=false,videoUrl=null,matches=[],generatedAt=null;
 const report={test:"offline-poc-v1",userAgent:navigator.userAgent,version,pack:null,models:[],runs:[]};
 const status=s=>$("status").textContent=s;
 const show=()=>{$("diagnostics").textContent=JSON.stringify(report,null,2);};
 function controls(){for(const id of ["install","persist","projects","new","open","delete","title","photo","mode","strength","data","result","save","phase","png","depth","person","hevc","avc","report","backup-export","backup-import"])$(id).disabled=busy;for(const id of ["save","phase","png","depth","person","hevc","avc","backup-export"])$(id).disabled=busy||!image;for(const id of ["open","delete"])$(id).disabled=busy||!$("projects").value;$("cancel").disabled=!busy;show();}
 async function task(fn){if(busy)return;busy=true;cancelled=false;controls();try{await fn();}catch(e){status(String(e.message||e));}finally{busy=false;controls();await storage();}}
 async function storage(){try{const e=await navigator.storage.estimate(),persisted=await navigator.storage.persisted();report.storage={usage:e.usage??null,quota:e.quota??null,persisted};$("quota").textContent="Origin-Speicher: "+Math.round((e.usage||0)/1048576)+" MiB belegt / "+Math.round((e.quota||0)/1048576)+" MiB Quote · dauerhaft: "+(persisted?"ja":"nein");show();}catch{}}
 function controllerStatus(type="status"){return new Promise((resolve,reject)=>{const c=navigator.serviceWorker.controller;if(!c||!c.scriptURL.endsWith("/reel-poc/offline/sw.js"))return resolve(null);const m=new MessageChannel(),timer=setTimeout(()=>reject(Error("Offline-Status Timeout")),type==="repair"?120000:5000);m.port1.onmessage=e=>{clearTimeout(timer);m.port1.close();resolve(e.data);};c.postMessage({type},[m.port2]);});}
 async function packStatus(){try{const s=await controllerStatus();report.pack=s;$("pack").textContent=s?s.complete&&s.version===version?"Offline-Paket vollständig · "+s.assets+" Assets · "+(s.bytes/1048576).toFixed(1)+" MiB · "+s.version:"Paket unvollständig oder Versionswechsel: neu öffnen.":"Offline-Paket nicht aktiv. Online bereitstellen.";show();return s;}catch(e){$("pack").textContent=e.message;return null;}}
 $("install").onclick=()=>task(async()=>{
  if(!navigator.serviceWorker||!isSecureContext)throw Error("Service Worker nicht verfügbar");
  status("Offline-Ressourcen werden geprüft und geladen …");
  const reg=await navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"});
  const worker=reg.installing||reg.waiting;
  if(worker&&worker.state!=="activated"&&worker.state!=="installed")await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error("Paketbereitstellung Timeout")),120000);const check=()=>{if(["activated","installed","redundant"].includes(worker.state)){clearTimeout(timer);worker.removeEventListener("statechange",check);worker.state==="redundant"?reject(Error("Paketinstallation fehlgeschlagen")):resolve();}};worker.addEventListener("statechange",check);check();});
  if(reg.waiting&&reg.active){status("Update bereit. Alle alten Offline-Tabs schließen und neu öffnen.");return;}
  for(let i=0;i<60;i++){let s=await packStatus();if(s&&!s.complete&&s.version===version){const repaired=await controllerStatus("repair");if(repaired?.error)throw Error(repaired.error);s=await packStatus();}if(s?.complete&&s.version===version){status("Offline-Paket bereit.");return;}await new Promise(r=>setTimeout(r,250));}
  status("Bitte Testseite neu öffnen, um die installierte Version zu aktivieren.");
 });
 navigator.serviceWorker?.addEventListener("controllerchange",packStatus);
 $("persist").onclick=()=>task(async()=>{status(await navigator.storage.persist()?"Dauerhafter Speicher gewährt.":"Browser hat dauerhaften Speicher nicht gewährt.");});
 async function list(id){const rows=await listProjects();$("projects").replaceChildren(new Option("Projekt auswählen",""));for(const r of rows.sort((a,b)=>b.updatedAt-a.updatedAt))$("projects").add(new Option(r.title+" · "+Math.round(projectBytes(r)/1024)+" KiB",r.id));if(id)$("projects").value=id;report.projects=rows.length;controls();}
 function clearVideo(){if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=null;$("video").removeAttribute("src");$("video").hidden=true;$("download").hidden=true;}
 function resetMotion(){motion?.dispose();motion=null;motionCanvas=null;}
 function fresh(){clearVideo();resetMotion();image=depth=null;p={schema:SCHEMA,id:crypto.randomUUID(),title:"Testprojekt",photo:null,depth:null,mode:"slide",strength:100,snapshot:null};$("title").value=p.title;$("photo").value="";$("mode").value=p.mode;$("strength").value=100;$("result").value="";$("snapshot").textContent="Ohne Ergebnis";$("phase").value=0;ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);controls();}
 async function decode(blob,limit=2400){const u=URL.createObjectURL(blob);try{const img=new Image();img.src=u;await img.decode();const s=Math.min(1,limit/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement("canvas");c.width=Math.max(1,Math.round(img.naturalWidth*s));c.height=Math.max(1,Math.round(img.naturalHeight*s));c.getContext("2d").drawImage(img,0,0,c.width,c.height);return c;}finally{URL.revokeObjectURL(u);}}
 function blob(c){return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error("PNG fehlgeschlagen")),"image/png"));}
 function snapshotOption(){if(p.snapshot){const m=p.snapshot.match,id=m.id;if(![...$("result").options].some(o=>o.value===id))$("result").add(new Option(m.team+" · "+m.opponent+" "+m.own+":"+m.other+" (gespeichert)",id));$("result").value=id;}else $("result").value="";}
 function settings(){p.title=$("title").value;p.mode=$("mode").value;p.strength=Number($("strength").value);}
 function draw(phase){
  if(!image)return;settings();ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";const count=sceneCount(p),t=Math.min(.999999,Math.max(0,phase))*count;
  if(t>=1&&p.snapshot){drawData(canvas,p.snapshot.match,null,t-1);drawEdo(ctx,"SG HANDBALL",540,440,64,800);return;}
  if(depth){if(!motion){motionCanvas=document.createElement("canvas");motionCanvas.width=1080;motionCanvas.height=1920;motion=createMotionRenderer(motionCanvas,image,depth);}motion.draw(t,p.mode,p.strength,true);ctx.drawImage(motionCanvas,0,0);}
  else{const r=fitRect(image.width,image.height,1080,1920,"contain");ctx.fillStyle="#20385b";ctx.fillRect(0,0,1080,1920);ctx.drawImage(image,r.x,r.y,r.w,r.h);}
 }
 function preview(){try{draw(Number($("phase").value)/1000);}catch(e){status(e.message);}}
 $("new").onclick=()=>{fresh();status("Neues Projekt.");};
 $("projects").onchange=controls;
 $("photo").onchange=()=>task(async()=>{const f=$("photo").files[0];if(!f)return;if(f.size>MAX_PHOTO_BYTES)throw Error("Foto zu groß (32 MiB Limit)");const c=await decode(f);clearVideo();resetMotion();p.photo=new Blob([f],{type:f.type});p.depth=null;depth=null;image=c;preview();status("Foto lokal geladen.");});
 $("mode").onchange=$("strength").oninput=$("phase").oninput=preview;
 $("data").onclick=()=>task(async()=>{const r=await fetch("https://hannesmodes-sghnms.github.io/sghnms_analytics/data/matches.json",{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("Daten nicht verfügbar");const s=readMatches(await r.json());matches=s.matches;generatedAt=s.generatedAt;$("result").replaceChildren(new Option("Ohne Ergebnis",""));for(const m of matches)$("result").add(new Option(m.team+" · "+m.opponent+" "+m.own+":"+m.other,m.id));snapshotOption();status("Öffentliche Ergebnisse geladen. Auswahl bleibt eingefroren.");});
 $("result").onchange=()=>{if(p.snapshot?.match.id===$("result").value&&!matches.some(m=>m.id===$("result").value))return;const m=matches.find(m=>m.id===$("result").value);p.snapshot=m?{match:m,generatedAt}:null;$("snapshot").textContent=m?"Ergebnis eingefroren · "+generatedAt:"Ohne Ergebnis";preview();};
 $("save").onclick=()=>task(async()=>{settings();await saveProject(p);await list(p.id);status("Projekt lokal gespeichert.");});
 function adopt(r,img,d){clearVideo();resetMotion();p=r;image=img;depth=d;$("title").value=p.title;$("mode").value=p.mode;$("strength").value=p.strength;$("photo").value="";snapshotOption();$("snapshot").textContent=p.snapshot?"Gespeichertes Ergebnis · "+p.snapshot.generatedAt:"Ohne Ergebnis";$("phase").value=0;preview();}
 $("open").onclick=()=>task(async()=>{const r=await getProject($("projects").value);if(!r)throw Error("Projekt fehlt");projectRecord(r);const img=await decode(r.photo),d=r.depth?await decode(r.depth,768):null;adopt(r,img,d);status("Projekt wieder geöffnet.");});
 $("backup-export").onclick=()=>task(async()=>{settings();const b=await makeBackup(p);if(cancelled)return;download(b,"sghnms-projekt.sghp");status("Projekt-Backup erstellt.");});
 $("backup-import").onchange=()=>task(async()=>{const f=$("backup-import").files[0];try{if(!f)return;if(f.size>MAX_BACKUP_BYTES)throw Error("Backup zu groß");const r=await readBackup(f,crypto.randomUUID());const img=await decode(r.photo),d=r.depth?await decode(r.depth,768):null;if(cancelled)return;await saveProject(r);adopt(r,img,d);await list(r.id);status("Backup als neues Projekt importiert.");}finally{$("backup-import").value="";}});
 $("delete").onclick=()=>task(async()=>{const id=$("projects").value;if(!id||!confirm("Ausgewähltes lokales Projekt löschen?"))return;await deleteProject(id);if(p.id===id)fresh();await list();status("Projekt gelöscht.");});
 function modelWorker(name,data,transfer){return new Promise((resolve,reject)=>{const w=new Worker(new URL(name,import.meta.url),{type:"module"}),timer=setTimeout(()=>finish(null,Error("Modell-Zeitlimit")),90000);function finish(result,error){clearTimeout(timer);w.terminate();error?reject(error):resolve(result);}w.onmessage=({data})=>{if(data.type==="status")status(data.message);else if(data.type==="error")finish(null,Error(data.message));else if(data.type==="result")finish(data);};w.onerror=e=>finish(null,Error(e.message||"Worker-Fehler"));w.postMessage(data,transfer);});}
 $("depth").onclick=()=>task(async()=>{const s=Math.min(1,768/Math.max(image.width,image.height)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(image.width*s));c.height=Math.max(1,Math.round(image.height*s));const x=c.getContext("2d");x.drawImage(image,0,0,c.width,c.height);const pixels=x.getImageData(0,0,c.width,c.height).data.buffer;const r=await modelWorker("./depth-worker.js",{device:"wasm",width:c.width,height:c.height,pixels},[pixels]);if(cancelled)return;depth=document.createElement("canvas");depth.width=r.width;depth.height=r.height;depth.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(r.pixels),r.width,r.height),0,0);p.depth=await blob(depth);resetMotion();report.models.push({kind:"depth",offline:!navigator.onLine,loadMs:r.modelLoadMs,inferenceMs:r.inferenceMs});preview();status("Tiefenkarte lokal erstellt.");});
 $("person").onclick=()=>task(async()=>{const box=letterbox(image.width,image.height),c=document.createElement("canvas");c.width=SIZE;c.height=SIZE;const x=c.getContext("2d");x.fillStyle="rgb(114,114,114)";x.fillRect(0,0,SIZE,SIZE);x.drawImage(image,0,0,box.width,box.height);const pixels=x.getImageData(0,0,SIZE,SIZE).data.buffer,r=await modelWorker("./person-worker.js",{box,pixels},[pixels]);if(cancelled)return;report.models.push({kind:"person",offline:!navigator.onLine,count:r.boxes.length,loadMs:r.loadMs,inferenceMs:r.inferenceMs});status("Personenmodell lokal ausgeführt.");});
 function download(b,name){const u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);}
 $("png").onclick=()=>task(async()=>{draw(Number($("phase").value)/1000);download(await blob(canvas),"sghnms-offline.png");status("PNG erstellt.");});
 async function exportMp4(kind){await task(async()=>{clearVideo();settings();const seconds=sceneCount(p)*3,frames=seconds*FPS,run={kind,workload:"offline-poc-v1",offline:!navigator.onLine,hasDepth:!!depth,hasSnapshot:!!p.snapshot,status:"running"};report.runs.push(run);const start=performance.now();try{const b=await encodeDeterministic({canvas,kind,run,seconds,cancelled:()=>cancelled,draw:i=>draw(i/(frames-1)),progress:n=>status("Render "+n+" / "+frames)});run.status=run.trackValidated?"deterministic-output":"validation-warning";videoUrl=URL.createObjectURL(b);$("video").src=videoUrl;$("video").hidden=false;$("download").href=videoUrl;$("download").download="sghnms-offline-"+kind+".mp4";$("download").hidden=false;status(run.status);}catch(e){run.status=cancelled?"cancelled":"failed";throw e;}finally{run.wallMs=Math.round(performance.now()-start);}});}
 $("hevc").onclick=()=>exportMp4("hevc");$("avc").onclick=()=>exportMp4("avc");$("cancel").onclick=()=>{cancelled=true;status("Abbruch angefordert.");};
 $("report").onclick=()=>download(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}),"sghnms-offline-report.json");
 fresh();list().catch(e=>status(e.message));packStatus();storage();
}
