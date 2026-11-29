import {flagEnabled,FPS} from "../encoding/core.js";
import {encodeDeterministic} from "../encoding/deterministic.js";
import {resultCatalog,cacheCatalog,restoreCatalog,selectCatalog,DATA_CACHE_KEY,readFlow} from "./data-core.js";
import {drawData} from "./data-render.js";
if(flagEnabled(location.search))init();
function init(){
 const $=id=>document.getElementById(id),canvas=$("canvas");
 $("lab").hidden=false;$("locked").hidden=true;
 // Both production Pages projects share the same origin. On localhost this explicit
 // public endpoint can be read with CORS if available; no proxy or private endpoint.
 const root=new URL("https://hannesmodes-sghnms.github.io/sghnms_analytics/data/");
 let catalog=null,selected=null,frozen=null,busy=false,cancelled=false,raf=0,videoUrl=null,report=null,cached=false;
 const status=s=>$("status").textContent=s;
 const show=()=>{$("diagnostics").textContent=report?JSON.stringify(report,null,2):"";$("report").disabled=!report||busy;};
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
 function clearVideo(){if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=null;$("video").removeAttribute("src");$("video").hidden=true;$("download").hidden=true;}
 function reset(){stop();clearVideo();frozen=null;report=null;$("frozen").textContent="";canvas.getContext("2d").clearRect(0,0,canvas.width,canvas.height);show();controls();}
 function controls(){for(const id of ["refresh","scope","team","match","mode"])$(id).disabled=busy; $("preview").disabled=busy||!selected;for(const id of ["phase","play","hevc","avc"])$(id).disabled=busy||!frozen;$("cancel").disabled=!busy;show();}
 async function get(file){const r=await fetch(new URL(file,root),{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error("Öffentliche Daten HTTP "+r.status);return r.json();}
 function options({preserve=false}={}){
  const previousTeam=$("team").value,previousMatch=$("match").value,list=selectCatalog(catalog,$("scope").value);
  $("team").replaceChildren(new Option("Alle Mannschaften",""));
  for(const [id,label] of [...new Map(list.map(m=>[m.teamId,m.team])).entries()].sort((a,b)=>a[1].localeCompare(b[1],"de")))$("team").add(new Option(label,id));
  if([...$("team").options].some(o=>o.value===previousTeam))$("team").value=previousTeam;
  const filtered=selectCatalog(catalog,$("scope").value,$("team").value);
  $("match").replaceChildren();for(const m of filtered)$("match").add(new Option(m.date+" · "+m.team+" – "+m.opponent+" ("+m.own+":"+m.other+")",m.id));
  if(filtered.some(m=>m.id===previousMatch))$("match").value=previousMatch;
  select({preserve});$("source").textContent=(cached?"Lokaler letzter gültiger Datenstand · ":"Datenstand · ")+new Date(catalog.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"})+" · "+filtered.length+" abgeschlossene Spiele im Filter";
 }
 function select({preserve=false}={}){
  if(!preserve)reset();
  selected=selectCatalog(catalog,$("scope").value,$("team").value).find(m=>m.id===$("match").value)||null;
  $("mode").querySelector('[value="flow"]').disabled=!selected?.flowAllowed;
  if(!selected?.flowAllowed)$("mode").value="result";
  controls();status(preserve&&frozen?"Datenliste aktualisiert. Animation bleibt eingefroren.":selected?"Spiel ausgewählt. Animation vorbereiten.":"Keine abgeschlossenen Spiele im Filter.");
 }
 function saveCatalog(value){try{localStorage.setItem(DATA_CACHE_KEY,JSON.stringify(cacheCatalog(value)));return true;}catch{return false;}}
 function loadCatalog(){try{return restoreCatalog(JSON.parse(localStorage.getItem(DATA_CACHE_KEY)||"null"));}catch{return null;}}
 async function refresh(){
  if(busy)return;busy=true;cancelled=false;controls();status("Lade veröffentlichte Ergebnisse …");
  try{
   if(!navigator.onLine){if(!catalog)catalog=loadCatalog();if(catalog){catalog=restoreCatalog(cacheCatalog(catalog));cached=true;options({preserve:!!frozen});}throw Error("Offline");}
   const next=resultCatalog(await get("matches.json"));if(cancelled)return;
   if(catalog&&Date.parse(next.generatedAt)<Date.parse(catalog.generatedAt))throw Error("Älterer Datenstand abgelehnt");
   catalog=next;cached=false;const persisted=saveCatalog(next);options({preserve:!!frozen});
   if(!persisted)status("Daten geladen; lokales Speichern nicht möglich."+(frozen?" Animation bleibt eingefroren.":""));
  }catch(e){
   if(!catalog){catalog=loadCatalog();if(catalog){cached=true;options();}}
   status("Daten nicht verfügbar: "+String(e.message||e)+(catalog?" · Letzter gültiger Stand bleibt erhalten.":""));
  }finally{busy=false;controls();}
 }
 $("refresh").onclick=refresh;$("scope").onchange=$("team").onchange=()=>{if(catalog)options();};$("match").onchange=()=>select();$("mode").onchange=reset;
 $("preview").onclick=async()=>{
  if(busy||!selected)return;reset();busy=true;cancelled=false;controls();
  try{
   const match={...selected},mode=$("mode").value,generatedAt=catalog.generatedAt;let flow=null;
   if(mode==="flow"){status("Prüfe freigegebenen Senioren-Torverlauf …");if(!match.flowAllowed)throw Error("Nicht freigegeben");flow=readFlow(match,await get("match-analytics/"+match.id+".json"));}
   if(cancelled)return;frozen={match,flow,seconds:flow?10:6,generatedAt};report={test:"data-motion-v1",userAgent:navigator.userAgent,sourceGeneratedAt:generatedAt,matchId:match.id,scope:match.scope,mode,official:{own:match.own,other:match.other},goalCount:flow?.goals.length??null,duration:flow?.seconds??null,runs:[]};$("frozen").textContent="Animation eingefroren · "+new Date(generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"});$("phase").value="1000";drawData(canvas,match,flow,1);status("Animation bereit. Datenstand eingefroren.");
  }catch(e){status("Animation nicht verfügbar: "+String(e.message||e));}
  finally{busy=false;controls();}
 };
 $("phase").oninput=()=>{stop();if(frozen)drawData(canvas,frozen.match,frozen.flow,Number($("phase").value)/1000);};
 $("play").onclick=()=>{if(!frozen)return;stop();const start=performance.now(),p=frozen;const tick=now=>{const t=Math.min(1,(now-start)/(p.seconds*1000));$("phase").value=String(Math.round(t*1000));drawData(canvas,p.match,p.flow,t);if(t<1)raf=requestAnimationFrame(tick);else raf=0;};raf=requestAnimationFrame(tick);};
 async function exportMp4(kind){
  if(busy||!frozen)return;stop();clearVideo();busy=true;cancelled=false;controls();const p=frozen,start=performance.now(),run={kind,workload:"data-motion-v1",status:"running"};report.runs.push(run);
  try{const blob=await encodeDeterministic({canvas,kind,run,seconds:p.seconds,cancelled:()=>cancelled,draw:i=>drawData(canvas,p.match,p.flow,i/(p.seconds*FPS-1)),progress:(n)=>status("Render "+n+" / "+p.seconds*FPS)});run.status=run.trackValidated?"deterministic-output":"validation-warning";videoUrl=URL.createObjectURL(blob);$("video").src=videoUrl;$("video").hidden=false;$("download").href=videoUrl;$("download").download="sghnms-data-"+kind+".mp4";$("download").hidden=false;status(run.status);}
  catch(e){run.status=cancelled?"cancelled":"failed";run.error=String(e.message||e);status(run.error);}
  finally{run.wallMs=Math.round(performance.now()-start);busy=false;controls();}
 }
 $("hevc").onclick=()=>exportMp4("hevc");$("avc").onclick=()=>exportMp4("avc");$("cancel").onclick=()=>{cancelled=true;status("Abbruch angefordert …");};
 $("report").onclick=()=>{if(!report)return;const u=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="sghnms-data-motion-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),30000);};
 catalog=loadCatalog();if(catalog){cached=true;options();}controls();refresh();
}
