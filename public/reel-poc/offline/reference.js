import {flagEnabled} from "../encoding/core.js";
if(flagEnabled(location.search))import("./reference-core.js").then(async({prepareReference})=>{
 const {readMatches}=await import("../data/data-core.js");
 const $=id=>document.getElementById(id),canvas=$("canvas"),labels=["Pan / Querformat","Collage 1","Collage 2","Collage 3","Gruppenfoto (Smart Crop)","Porträt / Tiefe","Collage 4","Collage 5","Collage 6","Pan 2","Collage 7","Collage 8","Clip 1 (Querformat)","Clip 2 (Hochformat)"];
 const inputs=labels.map((label,i)=>{const row=document.createElement("div");row.className="slot";const l=document.createElement("label"),f=document.createElement("input");f.type="file";f.id="media-"+(i+1);f.accept=i<12?"image/*,.heic,.heif":"video/*,.mov,.mp4";l.htmlFor=f.id;l.textContent=(i+1)+". "+label;row.append(l,f);$("slots").append(row);return f;});
 const sceneLabels=[[0,"01 Pan"],[1,"02 Collage"],[3,"04 Smart Crop"],[4,"05 Parallax"],[5,"06 Collage"],[7,"08 Pan"],[8,"09 Collage"],[9,"10 Ergebnis"]];
 for(const [i,l] of sceneLabels)$("scene").add(new Option(l,i));$("scene").value="1";
 $("lab").hidden=false;$("locked").hidden=true;
 let session=null,snapshot=null,rows=[],generatedAt=null,busy=false,abort=null,url=null;
 let report={test:"local-reference-v1",userAgent:navigator.userAgent,screen:{width:screen.width,height:screen.height,pixelRatio:devicePixelRatio},hardwareConcurrency:navigator.hardwareConcurrency??null,deviceMemory:navigator.deviceMemory??null,runs:[]};
 const show=()=>{$("diagnostics").textContent=JSON.stringify(report,null,2);};
 const status=s=>{$("status").textContent=s;};
 function controls(){for(const el of [...inputs,...["data","data-file","result","device","seconds","prepare","clear"].map($)])el.disabled=busy;for(const id of ["hevc","avc","scene","phase","cover","preview-test"])$(id).disabled=busy||!session;$("cancel").disabled=!busy;show();}
 function clearVideo(){if(url)URL.revokeObjectURL(url);url=null;$("video").pause();$("video").removeAttribute("src");$("video").load();$("video").hidden=true;$("download").removeAttribute("href");$("download").hidden=true;}
 function reset(){session?.dispose();session=null;clearVideo();report={...report,preparation:null,preview:null,snapshot:null,runs:[]};canvas.getContext("2d").fillStyle="#20385b";canvas.getContext("2d").fillRect(0,0,1080,1920);controls();}
 async function task(fn){if(busy)return;busy=true;abort=new AbortController();controls();try{await fn(abort.signal);}catch(e){status(abort.signal.aborted?"Abgebrochen.":String(e.message||"Test fehlgeschlagen"));}finally{abort=null;busy=false;controls();}}
 function read(payload){const p=readMatches(payload);rows=p.matches;generatedAt=p.generatedAt;snapshot=null;$("result").replaceChildren(new Option("Ergebnis auswählen",""));for(const m of rows)$("result").add(new Option(m.team+" · "+m.opponent+" "+m.own+":"+m.other,m.id));$("snapshot").textContent=rows.length+" offizielle Ergebnisse verfügbar.";reset();}
 $("data").onclick=()=>task(async signal=>{const r=await fetch("https://hannesmodes-sghnms.github.io/sghnms_analytics/data/matches.json",{cache:"no-store",credentials:"omit",signal});if(!r.ok)throw Error("Öffentliche Daten nicht verfügbar");read(await r.json());status("Ergebnis auswählen.");});
 $("data-file").onchange=()=>task(async()=>{const f=$("data-file").files[0];if(!f)return;if(f.size>64*1024*1024)throw Error("Datenexport zu groß");try{read(JSON.parse(await f.text()));}catch{throw Error("Ungültiger öffentlicher Ergebnisexport");}status("Lokaler Ergebnisexport geladen.");});
 $("result").onchange=()=>{reset();snapshot=rows.find(m=>m.id===$("result").value)||null;$("snapshot").textContent=snapshot?"Ergebnis eingefroren · "+generatedAt:"Ergebnis auswählen";};
 for(const f of inputs)f.onchange=reset;$("device").onchange=reset;
 function preview(){session?.preview(Number($("scene").value),Number($("phase").value)/1000);}
 $("scene").onchange=$("phase").oninput=()=>{try{preview();}catch{status("Vorschau fehlgeschlagen.");}};
 $("prepare").onclick=()=>task(async signal=>{reset();if(!inputs.every(x=>x.files.length===1)||!snapshot)throw Error("Bitte alle 14 Medien und ein Ergebnis auswählen.");const media=inputs.map(x=>x.files[0]);session=await prepareReference({files:media.slice(0,12),videos:media.slice(12),match:snapshot,canvas,signal,status,device:$("device").value});report.preparation=session.preparation;report.snapshot={id:snapshot.id,own:snapshot.own,other:snapshot.other,generatedAt};preview();status("Vorbereitung abgeschlossen.");});
 $("preview-test").onclick=()=>task(async signal=>{report.preview=await session.measurePreview(signal);preview();status("Vorschau-Messung abgeschlossen.");});
 async function render(kind){await task(async signal=>{clearVideo();const seconds=Number($("seconds").value),run={kind,workload:"local-reference-"+seconds+"s",offline:!navigator.onLine,status:"running"};report.runs.push(run);$("progress").max=seconds*30;$("progress").value=0;
 try{const blob=await session.render({kind,seconds,signal,run,progress:(n,ms)=>{$("progress").value=n;const remaining=n>0?Math.round(ms/n*(seconds*30-n)/1000):0;status("Render "+n+" / "+seconds*30+" · ca. "+remaining+" s verbleibend");}});if(signal.aborted)throw new DOMException("Abgebrochen","AbortError");run.status="deterministic-output";url=URL.createObjectURL(blob);$("video").src=url;$("video").hidden=false;$("download").href=url;$("download").download="sghnms-reference-"+seconds+"s-"+kind+".mp4";$("download").hidden=false;status("Export validiert.");}catch(e){run.status=signal.aborted?"cancelled":"failed";throw e;}finally{show();}});}
 $("hevc").onclick=()=>render("hevc");$("avc").onclick=()=>render("avc");$("cancel").onclick=()=>abort?.abort();
 $("clear").onclick=()=>{reset();for(const f of inputs)f.value="";$("data-file").value="";rows=[];snapshot=null;generatedAt=null;$("result").replaceChildren(new Option("Ergebnis auswählen",""));$("snapshot").textContent="";status("Lokale Medien freigegeben.");};
 function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);}
 $("cover").onclick=()=>task(async()=>{preview();const b=await new Promise(r=>canvas.toBlob(r,"image/png"));if(!b)throw Error("PNG fehlgeschlagen");download(b,"sghnms-reference-cover.png");status("PNG erstellt.");});
 $("report").onclick=()=>download(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}),"sghnms-reference-report.json");
 window.addEventListener("pagehide",()=>{abort?.abort();session?.dispose();if(url)URL.revokeObjectURL(url);});
 controls();
}).catch(()=>{document.getElementById("locked").textContent="Referenzbenchmark konnte nicht geladen werden.";});
