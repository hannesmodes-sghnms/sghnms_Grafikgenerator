import {flagEnabled,FPS} from "../encoding/core.js";
import {encodeDeterministic} from "../encoding/deterministic.js";
import {readMatches,readFlow} from "./data-core.js";
import {drawData} from "./data-render.js";
if(flagEnabled(location.search))init();
function init(){
 const $=id=>document.getElementById(id),canvas=$("canvas");
 $("lab").hidden=false;$("locked").hidden=true;
 // Both production Pages projects share the same origin. On localhost this explicit
 // public endpoint can be read with CORS if available; no proxy or private endpoint.
 const root=new URL("https://hannesmodes-sghnms.github.io/sghnms_analytics/data/");
 let payload=null,selected=null,frozen=null,busy=false,cancelled=false,raf=0,videoUrl=null,report=null;
 const status=s=>$("status").textContent=s;
 const show=()=>{$("diagnostics").textContent=report?JSON.stringify(report,null,2):"";$("report").disabled=!report||busy;};
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;}
 function clearVideo(){if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=null;$("video").removeAttribute("src");$("video").hidden=true;$("download").hidden=true;}
 function reset(){stop();clearVideo();frozen=null;report=null;canvas.getContext("2d").clearRect(0,0,canvas.width,canvas.height);show();controls();}
 function controls(){for(const id of ["refresh","scope","team","match","mode"])$(id).disabled=busy; $("preview").disabled=busy||!selected;for(const id of ["phase","play","hevc","avc"])$(id).disabled=busy||!frozen;$("cancel").disabled=!busy;show();}
 async function get(file){const r=await fetch(new URL(file,root),{cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error("Öffentliche Daten HTTP "+r.status);return r.json();}
 function options(){
  reset();const snapshot=readMatches(payload,$("scope").value),previous=$("team").value;
  $("team").replaceChildren(new Option("Alle Mannschaften",""));
  for(const [id,label] of [...new Map(snapshot.matches.map(m=>[m.teamId,m.team])).entries()].sort((a,b)=>a[1].localeCompare(b[1],"de")))$("team").add(new Option(label,id));
  if([...$("team").options].some(o=>o.value===previous))$("team").value=previous;
  const filtered=snapshot.matches.filter(m=>!$("team").value||m.teamId===$("team").value);
  $("match").replaceChildren();for(const m of filtered)$("match").add(new Option(m.date+" · "+m.team+" – "+m.opponent+" ("+m.own+":"+m.other+")",m.id));
  selected=filtered[0]||null;select();$("source").textContent="Datenstand: "+new Date(snapshot.generatedAt).toLocaleString("de-DE",{timeZone:"Europe/Berlin"})+" · "+snapshot.matches.length+" abgeschlossene Spiele im Filter";
 }
 function select(){
  reset();const list=readMatches(payload,$("scope").value).matches;selected=list.find(m=>m.id===$("match").value)||null;
  $("mode").querySelector('[value="flow"]').disabled=!selected?.flowAllowed;
  if(!selected?.flowAllowed)$("mode").value="result";
  controls();status(selected?"Spiel ausgewählt. Animation vorbereiten.":"Keine abgeschlossenen Spiele im Filter.");
 }
 async function refresh(){
  if(busy)return;busy=true;cancelled=false;controls();status("Lade veröffentlichte Ergebnisse …");
  try{const p=await get("matches.json");readMatches(p);if(cancelled)return;payload=p;options();}
  catch(e){status("Daten nicht verfügbar: "+String(e.message||e)+(payload?" · Letzter geladener Stand bleibt erhalten.":""));}
  finally{busy=false;controls();}
 }
 $("refresh").onclick=refresh;$("scope").onchange=$("team").onchange=()=>{if(payload)options();};$("match").onchange=select;$("mode").onchange=reset;
 $("preview").onclick=async()=>{
  if(busy||!selected)return;reset();busy=true;cancelled=false;controls();
  try{
   const match={...selected},mode=$("mode").value,generatedAt=payload.generatedAt;let flow=null;
   if(mode==="flow"){status("Prüfe freigegebenen Senioren-Torverlauf …");if(!match.flowAllowed)throw Error("Nicht freigegeben");flow=readFlow(match,await get("match-analytics/"+match.id+".json"));}
   if(cancelled)return;frozen={match,flow,seconds:flow?10:6,generatedAt};report={test:"data-motion-v1",userAgent:navigator.userAgent,sourceGeneratedAt:generatedAt,matchId:match.id,scope:match.scope,mode,official:{own:match.own,other:match.other},goalCount:flow?.goals.length??null,duration:flow?.seconds??null,runs:[]};$("phase").value="1000";drawData(canvas,match,flow,1);status("Animation bereit. Datenstand eingefroren.");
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
 controls();refresh();
}
